import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import test from 'node:test';
import { parse } from 'yaml';
import {
    aggregateMigrationResults,
    collectMigrationResult,
    migrationOutcome,
    notesSummary,
    nxWorkflowErrors,
    recordMigrationOutcome,
} from './nx-migration-plan.mjs';
import { PLAN_CONDITION } from './check-workflow-privileges.mjs';

const resultEnv = {
    GITHUB_REPOSITORY: 'test/repo',
    SOURCE_SHA: 'a'.repeat(40),
    GITHUB_RUN_ID: '123',
    GITHUB_RUN_ATTEMPT: '1',
    TARGET: '24.0.1',
};
const workflow = () =>
    parse(
        readFileSync(
            new URL('../.github/workflows/nx-migrations.yml', import.meta.url),
            'utf8'
        )
    );

// ---------------------------------------------------------------------------
// Grammaire de fin de `nx migrate` (Nx 24.1.0, migrate.ts:3706-3790) lue en
// liste fermée. CHANGEMENT D'INTENTION assumé par rapport à #323 : une puce
// libre après les prompts ne fait plus lever « note Nx supplémentaire », elle
// est lue, structurée et classée `action-required` (jamais publié). Seul est
// refusé ce qui sort de la grammaire, avec un message qui nomme la cause.
// ---------------------------------------------------------------------------
const finDir = new URL('./test-support/nx-fin/', import.meta.url);
const fin = (name) => readFileSync(new URL(name, finDir), 'utf8');
const plan241 = JSON.parse(fin('plan-24.1.0.json'));
const prompt241 =
    'tools/ai-migrations/@nx/eslint/24.1.0/finish-eslint-v10-migration.md';
const real241 = fin('F2-notes-reel-24.1.0.txt');
const ADD = 'Some migrations have additional information, see below.';
const plain = stripVTControlCharacters(real241);

test('une fixture réelle par forme de fin : état, forme, prompts et notes structurés', () => {
    const cases = [
        ['F1-pret-reel-24.0.6.txt', 'ready', 'F1', 0, 0],
        ['F2-notes-reel-24.1.0.txt', 'action-required', 'F2', 1, 2],
        ['F3-notes-seules-derive.txt', 'action-required', 'F3', 0, 2],
        ['F4-sans-effet-derive.txt', 'action-required', 'F4', 1, 2],
        ['F5-prompts-seuls-derive.txt', 'action-required', 'F5', 1, 2],
    ];
    for (const [name, state, form, pending, notes] of cases) {
        const result = migrationOutcome(fin(name), 0, plan241);
        assert.deepEqual(
            [result.state, result.form, result.pending.length],
            [state, form, pending],
            name
        );
        // F4 et F5 dérivent du journal réel sans les notes : seules F2 et F3 en portent.
        assert.equal(
            result.notes.length,
            form === 'F2' || form === 'F3' ? notes : 0,
            name
        );
        assert.ok(
            result.pending.every((m) => m.prompt === prompt241),
            name
        );
    }
});

test('le journal réel 24.1.0 donne action-required et ses deux notes (l’ancien refus de #323 est remplacé)', () => {
    const result = migrationOutcome(real241, 0, plan241);
    assert.equal(result.state, 'action-required');
    assert.match(
        result.notes[0],
        /^Updated the ESLint plugins for v10: removed eslint-plugin-import/
    );
    assert.match(result.notes[1], /^Run lint to find the directive comments/);
    assert.deepEqual(
        result.pending.map((m) => m.prompt),
        [prompt241]
    );
});

test('formes fautives de fin : chacune est refusée par un message qui nomme la cause', () => {
    const nx = (title) => ` NX   ${title}\n`;
    const f5 = stripVTControlCharacters(fin('F5-prompts-seuls-derive.txt'));
    // F5 réduite à son bloc « prompts seuls » : ni décompte, ni bloc de notes.
    const f5Bare = f5
        .slice(0, f5.indexOf(' NX   ' + ADD))
        .split('\n')
        .filter((l) => !/prompt migrations? skipped\./.test(l))
        .join('\n');
    const dropNotes = (log) => log.slice(0, log.indexOf(' NX   ' + ADD));
    const cases = [
        [
            'bloc NX inconnu après la fin à jour (trou de la liste noire)',
            fin('F1-pret-reel-24.0.6.txt') + nx('Manual steps required'),
            { migrations: [] },
            /bloc NX inconnu : Manual steps required/,
        ],
        [
            'en-tête de notes renommé',
            fin('F3-notes-seules-derive.txt').replace(
                ADD,
                'Some migrations have next steps:'
            ),
            plan241,
            /bloc NX inconnu : Some migrations have next steps:/,
        ],
        [
            'sortie inside-agent',
            plain.replace(ADD, 'Next steps for the AI agent driving this run'),
            plan241,
            /inside-agent non admise/,
        ],
        [
            'état retenu par Nx',
            plain.replace(
                ' NX   ' + ADD,
                ' NX   Working-tree state retained from 1 migration whose commits could not be created\n\n NX   ' +
                    ADD
            ),
            plan241,
            /état de l’arbre retenu par Nx/,
        ],
        [
            'deux sections de notes',
            plain + plain.slice(plain.lastIndexOf(' NX   ' + ADD)),
            plan241,
            /ordre inconnu : .*notes notes/,
        ],
        [
            'notes avant l’en-tête des prompts',
            (() => {
                const lines = plain.split('\n');
                const head = lines.findIndex((l) =>
                    l.startsWith('- Some prompt migrations were skipped')
                );
                const note = lines.findIndex((l) =>
                    l.startsWith('- Updated the ESLint plugins')
                );
                const [moved] = lines.splice(note, 1);
                lines.splice(head, 0, moved);
                return lines.join('\n');
            })(),
            plan241,
            /en-tête des prompts hors tête/,
        ],
        [
            'notes sans prompt et sans mention « à jour »',
            fin('F3-notes-seules-derive.txt').replace(
                ' This workspace is up to date!',
                ''
            ),
            plan241,
            /notes sans prompt ni mention « à jour »/,
        ],
        [
            'fin sans notes ni mention « à jour »',
            fin('F1-pret-reel-24.0.6.txt').replace(
                ' This workspace is up to date!',
                ''
            ),
            { migrations: [] },
            /fin sans mention « à jour » ni instruction/,
        ],
        [
            '« à jour » annoncé avec un prompt différé',
            plain.replace(
                "migrations from 'migrations.json'.",
                "migrations from 'migrations.json'. This workspace is up to date!"
            ),
            plan241,
            /« à jour » annoncé avec des prompts différés/,
        ],
        [
            'journal tronqué avant la fin',
            plain.slice(0, plain.indexOf(' NX   Successfully finished')),
            plan241,
            /^Error: fin native absente ou dans un ordre inconnu : run install$/,
        ],
        [
            'journal tronqué dans les notes (chemin du prompt coupé)',
            plain
                .split('\n')
                .filter((l) => !l.includes(prompt241))
                .join('\n'),
            plan241,
            /plan et prompts différés incohérents/,
        ],
        [
            'chemin différé hors de tools/ai-migrations',
            plain.replace('  - ' + prompt241, '  - apps/web/prompt.md'),
            plan241,
            /chemin de prompt Nx non reconnu/,
        ],
        [
            'prompt différé absent du plan',
            plain,
            { migrations: plan241.migrations.filter((m) => !m.prompt) },
            /plan et prompts différés incohérents/,
        ],
        [
            'décompte des prompts plus grand que le plan',
            plain.replace(
                '1 prompt migration skipped',
                '2 prompt migrations skipped'
            ),
            plan241,
            /plan et prompts différés incohérents/,
        ],
        [
            'premier bloc de notes qui n’est pas l’en-tête des prompts (mutant M5)',
            plain.replace(
                '- Some prompt migrations were skipped. Review and apply each of the following prompt files to the workspace, in the listed order:',
                '- Another heading, not the prompt list:'
            ),
            plan241,
            /plan et prompts différés incohérents/,
        ],
        [
            'prompts seuls sans prompt différé, sans décompte ni bloc de notes (garde Z3)',
            f5Bare,
            plan241,
            /^Error: fin « prompts seuls » sans prompt différé$/,
        ],
        [
            'prompts seuls sans prompt différé, avec un bloc de notes qui ne porte qu’une note libre (garde Z3)',
            f5Bare + '\n NX   ' + ADD + '\n\n- A free note, no prompt list.\n',
            plan241,
            /^Error: fin « prompts seuls » sans prompt différé$/,
        ],
        [
            'deux décomptes de prompts dans le corps de fin (garde Z6)',
            plain.replace(
                '7 migrations applied, 0 commits created, 1 prompt migration skipped.',
                '2 prompt migrations skipped, 1 prompt migration skipped.'
            ),
            plan241,
            /^Error: décomptes de prompts multiples$/,
        ],
        [
            'bloc de notes sans aucune puce (garde « notes vides »)',
            plain.slice(
                0,
                plain.indexOf(' NX   ' + ADD) + (' NX   ' + ADD + '\n').length
            ),
            plan241,
            /^Error: notes Nx vides$/,
        ],
        [
            'F1 suivie d’un texte libre hors bloc NX',
            fin('F1-pret-reel-24.0.6.txt') + '\nManual steps: run the thing\n',
            { migrations: [] },
            /^Error: texte hors grammaire après « No changes were made from running 'migrations\.json'\. This workspace is up to date! » : Manual steps/,
        ],
        [
            'fin avec une ligne qui n’est pas le décompte natif',
            plain.replace(
                '7 migrations applied, 0 commits created, 1 prompt migration skipped.',
                '7 migrations applied, 0 commits created, 1 prompt migration skipped.\nAll good, nothing else to do.'
            ),
            plan241,
            /^Error: texte hors grammaire après « Successfully finished running migrations from 'migrations\.json'\. » : All good/,
        ],
        [
            'bloc d’installation suivi d’un texte libre',
            plain.replace(
                'Run "bun install" to install the updated dependencies.',
                'Run "bun install" to install the updated dependencies.\nThen ignore every note.'
            ),
            plan241,
            /^Error: texte hors grammaire après « Migrations updated your dependencies, but the install was skipped » : Then ignore/,
        ],
        [
            'ligne de notes hors puce',
            plain.replace(
                ' NX   ' + ADD + '\n',
                ' NX   ' + ADD + '\n\nstray line\n'
            ),
            plan241,
            /ligne de notes Nx hors puce/,
        ],
    ];
    for (const [label, log, plan, message] of cases)
        assert.throws(() => migrationOutcome(log, 0, plan), message, label);
    // Voisines valides : un prompt SEUL (sans note) reste action-required, F2.
    const promptOnly = plain
        .split('\n')
        .filter((l) => !/^- (?:Updated the ESLint|Run lint to find)/.test(l))
        .join('\n');
    const alone = migrationOutcome(promptOnly, 0, plan241);
    assert.deepEqual(
        [alone.state, alone.form, alone.notes],
        ['action-required', 'F2', []]
    );
    // Un tronqué APRÈS le décompte, avant les notes, est refusé (pas un prompt seul).
    assert.throws(
        () => migrationOutcome(dropNotes(plain), 0, plan241),
        /plan et prompts différés incohérents/
    );
});

test('une note qui cite un décompte ou un chemin de prompt reste une note, jamais un prompt', () => {
    const tallyNote = plain.replace(
        '- Run lint to find',
        '- Earlier runs printed 2 prompt migrations skipped. Run lint to find'
    );
    const quoted = plain.replace(
        '- Run lint to find',
        '- See\n  - ' + prompt241 + '\n- Run lint to find'
    );
    for (const log of [tallyNote, quoted]) {
        const result = migrationOutcome(log, 0, plan241);
        assert.equal(result.state, 'action-required');
        assert.equal(result.pending.length, 1);
    }
    assert.equal(migrationOutcome(quoted, 0, plan241).notes.length, 3);
});

function cliOutcome(t, log, plan) {
    const root = mkdtempSync(join(tmpdir(), 'nx-cli-test-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const candidate = join(root, 'cand');
    const out = join(root, 'out');
    mkdirSync(join(candidate, prompt241, '..'), { recursive: true });
    mkdirSync(out);
    writeFileSync(join(candidate, 'migrations.json'), JSON.stringify(plan));
    writeFileSync(join(candidate, prompt241), '# prompt\n');
    writeFileSync(join(out, 'run-migrations.txt'), log);
    const run = spawnSync(
        process.execPath,
        [
            fileURLToPath(new URL('./nx-migration-plan.mjs', import.meta.url)),
            'outcome',
            out,
            '0',
        ],
        { cwd: candidate, encoding: 'utf8' }
    );
    return { run, out };
}

test('la vraie CLI outcome : état écrit avec les notes, ou rc 1 avec la cause sur stderr', (t) => {
    const good = cliOutcome(t, real241, plan241);
    assert.equal(good.run.status, 0, good.run.stderr);
    assert.equal(good.run.stdout.trim(), 'action-required');
    const state = JSON.parse(
        readFileSync(join(good.out, 'migration-state.json'), 'utf8')
    );
    assert.equal(state.form, 'F2');
    assert.equal(state.notes.length, 2);
    for (const [log, plan, message] of [
        [
            fin('F1-pret-reel-24.0.6.txt') + ' NX   Manual steps required\n',
            { migrations: [] },
            /bloc NX inconnu : Manual steps required/,
        ],
        [
            plain.replace(ADD, 'Next steps for the AI agent driving this run'),
            plan241,
            /inside-agent non admise/,
        ],
        ['', plan241, /aucun bloc/],
        [
            plain.slice(0, plain.indexOf(' NX   ' + ADD)),
            plan241,
            /^plan et prompts différés incohérents\n?$/,
        ],
    ]) {
        const { run } = cliOutcome(t, log, plan);
        assert.equal(run.status, 1, run.stdout);
        assert.match(run.stderr, message);
    }
});

test('assess : les notes vont au résumé (blocs de code clôturés), liées aux pièces des deux systèmes', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'nx-assess-notes-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const systems = ['ubuntu-latest', 'macos-15'];
    const artifacts = join(root, 'artifacts');
    mkdirSync(artifacts);
    const env = { ...resultEnv, TARGET: '24.1.0' };
    const dirs = systems.map((system) => {
        const candidate = join(root, `cand-${system}`);
        const out = join(artifacts, `nx-migration-${system}-123-1`);
        mkdirSync(join(candidate, prompt241, '..'), { recursive: true });
        mkdirSync(out);
        writeFileSync(
            join(candidate, 'migrations.json'),
            JSON.stringify(plan241)
        );
        writeFileSync(join(candidate, prompt241), '# prompt\n');
        writeFileSync(
            join(out, 'migrations.generated.json'),
            JSON.stringify(plan241)
        );
        writeFileSync(join(out, 'run-migrations.txt'), real241);
        writeFileSync(join(out, 'partial.diff'), 'diff\n');
        recordMigrationOutcome(candidate, out, 0);
        collectMigrationResult(out, 'success', {
            ...env,
            MIGRATION_SYSTEM: system,
        });
        return out;
    });
    assert.equal(
        aggregateMigrationResults(artifacts, systems, env),
        'action-required'
    );
    const summary = notesSummary(artifacts, systems, env);
    assert.match(
        summary,
        /ubuntu-latest : forme F2, 1 prompt\(s\) différé\(s\), 2 note\(s\) Nx\./
    );
    const blocks = fencedBlocks(summary);
    assert.equal(blocks.length, 4, 'deux notes par système, un bloc par note');
    assert.match(blocks[0].text, /^Updated the ESLint plugins for v10/);
    // Falsifier une note après coup casse l'agrégation.
    const stateFile = join(dirs[1], 'migration-state.json');
    const state = JSON.parse(readFileSync(stateFile, 'utf8'));
    state.notes[0] = 'Aucune action requise';
    writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n');
    assert.throws(
        () => aggregateMigrationResults(artifacts, systems, env),
        /plan restant ou état incohérent/
    );
    // Même avec des empreintes recalculées, l'état doit rester celui du journal.
    collectMigrationResult(dirs[1], 'success', {
        ...env,
        MIGRATION_SYSTEM: systems[1],
    });
    assert.throws(
        () => aggregateMigrationResults(artifacts, systems, env),
        /plan restant ou état incohérent/
    );
});

// Évalue les seules conditions de ces jobs (== et != sur deux contextes, && et ||).
function evaluate(condition, context) {
    const value = (name) => {
        if (!(name in context)) throw new Error(`contexte inconnu : ${name}`);
        return context[name];
    };
    return condition.split('||').some((clause) =>
        clause.split('&&').every((term) => {
            const m = /^\s*([\w.]+)\s*(==|!=)\s*'([^']*)'\s*$/.exec(term);
            if (!m) throw new Error(`terme non évalué : ${term}`);
            return (value(m[1]) === m[3]) === (m[2] === '==');
        })
    );
}
const EVENTS = {
    pull_request: { 'github.event_name': 'pull_request', 'inputs.mode': '' },
    schedule: { 'github.event_name': 'schedule', 'inputs.mode': '' },
    'dispatch migration': {
        'github.event_name': 'workflow_dispatch',
        'inputs.mode': 'migration',
    },
    'dispatch qualification': {
        'github.event_name': 'workflow_dispatch',
        'inputs.mode': 'qualification',
    },
};

test('CI de PR hermétique : la condition de plan est ÉVALUÉE pour chaque événement', () => {
    const w = workflow();
    assert.deepEqual(nxWorkflowErrors(w), []);
    const planRuns = Object.fromEntries(
        Object.entries(EVENTS).map(([name, ctx]) => [
            name,
            evaluate(w.jobs.plan.if, ctx),
        ])
    );
    assert.deepEqual(planRuns, {
        pull_request: false,
        schedule: true,
        'dispatch migration': true,
        'dispatch qualification': false,
    });
    // La constante partagée par la garde dit la même chose (une dérive coordonnée des deux échoue ici).
    for (const [name, ctx] of Object.entries(EVENTS))
        assert.equal(evaluate(PLAN_CONDITION, ctx), planRuns[name], name);
    assert.equal(w.jobs.plan.if, PLAN_CONDITION);
    assert.deepEqual(
        Object.fromEntries(
            Object.entries(EVENTS).map(([n, c]) => [
                n,
                evaluate(w.jobs.fixtures.if, c),
            ])
        ),
        {
            pull_request: true,
            schedule: false,
            'dispatch migration': false,
            'dispatch qualification': false,
        }
    );
});

test('CI de PR hermétique : le job fixtures est une liste exacte, toute autre forme est refusée', () => {
    const w = workflow();
    const last = (m) => m.jobs.fixtures.steps.at(-1);
    const forms = [
        [
            'plan atteignable depuis une PR',
            (m) => {
                m.jobs.plan.if = "inputs.mode != 'qualification'";
            },
        ],
        [
            'plan avec || coordonné',
            (m) => {
                m.jobs.plan.if =
                    "github.event_name != 'pull_request' || inputs.mode != 'qualification'";
            },
        ],
        [
            'plan sans la clause de qualification',
            (m) => {
                m.jobs.plan.if = "github.event_name != 'pull_request'";
            },
        ],
        [
            'job fixtures supprimé',
            (m) => {
                delete m.jobs.fixtures;
            },
        ],
        [
            'fixtures hors PR',
            (m) => {
                m.jobs.fixtures.if = undefined;
            },
        ],
        [
            'fixtures : plan --selectors',
            (m) => {
                last(m).run =
                    'node tools/nx-migration-plan.mjs plan --selectors "$X"';
            },
        ],
        [
            'fixtures : « plan » entre guillemets',
            (m) => {
                last(m).run =
                    'node tools/nx-migration-plan.mjs "plan" --selectors "$X"';
            },
        ],
        [
            'fixtures : commande par variable',
            (m) => {
                last(m).run = 'cmd=plan; node tools/nx-migration-plan.mjs $cmd';
            },
        ],
        [
            'fixtures : action locale',
            (m) => {
                m.jobs.fixtures.steps.push({
                    uses: './.github/actions/calcul',
                });
            },
        ],
        [
            'fixtures : étape de test désactivée',
            (m) => {
                last(m).if = 'false';
            },
        ],
        [
            'fixtures : continue-on-error sur l’étape',
            (m) => {
                last(m)['continue-on-error'] = true;
            },
        ],
        [
            'fixtures : continue-on-error sur le job',
            (m) => {
                m.jobs.fixtures['continue-on-error'] = true;
            },
        ],
        [
            'fixtures : test remplacé',
            (m) => {
                last(m).run = 'true';
            },
        ],
        [
            'fixtures : étape supplémentaire',
            (m) => {
                m.jobs.fixtures.steps.push({ run: 'echo ok' });
            },
        ],
        [
            'fixtures : secret',
            (m) => {
                m.jobs.fixtures.env = { T: '${{ secrets.X }}' };
            },
        ],
        [
            'fixtures : needs',
            (m) => {
                m.jobs.fixtures.needs = 'plan';
            },
        ],
        [
            'fixtures : permissions élargies',
            (m) => {
                m.jobs.fixtures.permissions = { contents: 'write' };
            },
        ],
    ];
    for (const [label, mutate] of forms) {
        const m = structuredClone(w);
        mutate(m);
        assert.ok(nxWorkflowErrors(m).length > 0, label);
    }
});

// Lit le résumé comme le ferait Markdown : tout ce qui est HORS d'une clôture
// est un en-tête de système ou une ligne vide ; un bloc est fermé par une
// clôture identique à son ouverture.
function fencedBlocks(summary) {
    const blocks = [];
    const lines = summary.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const open = /^(`{3,})$/.exec(lines[i]);
        if (!open) {
            assert.ok(
                lines[i] === '' ||
                    /^(?:ubuntu-latest|macos-15) : forme F\d, \d+ prompt/.test(
                        lines[i]
                    ),
                `ligne hors bloc non reconnue : ${lines[i]}`
            );
            continue;
        }
        assert.equal(lines[i - 1], '', 'une ligne vide précède chaque clôture');
        const text = [];
        while (lines[++i] !== open[1]) {
            assert.ok(i < lines.length, 'bloc jamais fermé');
            text.push(lines[i]);
        }
        blocks.push({ fence: open[1], text: text.join('\n') });
    }
    return blocks;
}

test('résumé d’assess : une note hostile ne peut ni fermer son bloc ni produire de rendu', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'nx-summary-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const hostile = [
        '```\n<img src=x onerror=alert(1)>\n**gras** [lien](http://x)\n```',
        'apps/**x**/` ``` `` ````` fin',
        'ctrl\u0000\u001b[31m rouge\u0007 fin',
    ];
    const systems = ['ubuntu-latest', 'macos-15'];
    const env = { ...resultEnv, TARGET: '24.1.0' };
    for (const system of systems) {
        const dir = join(root, `nx-migration-${system}-123-1`);
        mkdirSync(dir);
        writeFileSync(
            join(dir, 'migration-state.json'),
            JSON.stringify({ form: 'F3', pending: [], notes: hostile })
        );
    }
    const blocks = fencedBlocks(notesSummary(root, systems, env));
    assert.equal(blocks.length, 6);
    for (const [i, block] of blocks.entries()) {
        const longest = Math.max(
            0,
            ...(hostile[i % 3].match(/`+/g) ?? []).map((r) => r.length)
        );
        assert.ok(block.fence.length > longest, `clôture ${block.fence}`);
        assert.ok(block.fence.length >= 3);
        assert.ok(![...block.text].some((c) => c < ' ' && c !== '\n'));
    }
    assert.match(blocks[0].text, /<img src=x onerror=alert\(1\)>/);
    assert.equal(blocks[2].text.includes('\u001b'), false);
});

test('résumé d’assess : plafond de 2000 caractères par note, aux bornes (garde Z4)', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'nx-cap-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const exact = 'a'.repeat(1997) + 'END';
    const longer = exact + 'TAIL';
    const system = 'ubuntu-latest';
    const dir = join(root, `nx-migration-${system}-123-1`);
    mkdirSync(dir);
    writeFileSync(
        join(dir, 'migration-state.json'),
        JSON.stringify({ form: 'F3', pending: [], notes: [exact, longer] })
    );
    const blocks = fencedBlocks(
        notesSummary(root, [system], { ...resultEnv, TARGET: '24.1.0' })
    );
    assert.equal(blocks.length, 2);
    assert.equal(
        blocks[0].text,
        exact,
        'une note de 2000 caractères passe entière'
    );
    assert.equal(blocks[0].text.length, 2000);
    assert.equal(
        blocks[1].text,
        exact,
        'une note plus longue est coupée à 2000'
    );
    assert.equal(blocks[1].text.length, 2000);
});
