import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    existsSync,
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

test('le journal réel 24.1.0 donne action-required et ses deux notes, plus « note Nx supplémentaire »', () => {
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
            /ordre inconnu : (?:run )?install|ordre inconnu : run$|aucun bloc|ordre inconnu/,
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
            'prompts seuls sans prompt différé',
            fin('F5-prompts-seuls-derive.txt')
                .split('\n')
                .filter(
                    (l) =>
                        !l.includes(prompt241) &&
                        !l.includes('Some prompt migrations were skipped')
                )
                .join('\n'),
            plan241,
            /plan et prompts différés incohérents|notes Nx vides|sans prompt/,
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
            /plan et prompts différés incohérents|ordre inconnu|prompts/,
        ],
    ]) {
        const { run } = cliOutcome(t, log, plan);
        assert.equal(run.status, 1, run.stdout);
        assert.match(run.stderr, message);
    }
});

test('assess : les notes vont au résumé (bloc indenté), liées aux pièces des deux systèmes', (t) => {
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
    assert.match(summary, /^ {4}Updated the ESLint plugins for v10/m);
    for (const line of summary.split('\n'))
        assert.ok(
            line === '' ||
                /^(?:ubuntu-latest|macos-15) : /.test(line) ||
                line.startsWith('    '),
            line
        );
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

test('CI de PR hermétique : aucun calcul « dernière version » sur pull_request, fixtures obligatoires', () => {
    const w = workflow();
    assert.deepEqual(nxWorkflowErrors(w), []);
    assert.ok(!w.jobs.plan.if.includes("event_name == 'pull_request'"));
    assert.match(w.jobs.plan.if, /github\.event_name != 'pull_request'/);
    assert.equal(w.jobs.fixtures.if, "github.event_name == 'pull_request'");
    for (const [label, mutate] of [
        [
            'plan atteignable depuis une PR',
            (m) => {
                m.jobs.plan.if = "inputs.mode != 'qualification'";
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
            'fixtures qui calculent la dernière version',
            (m) => {
                m.jobs.fixtures.steps.at(-1).run =
                    'node tools/nx-migration-plan.mjs plan --selectors "$X"';
            },
        ],
        [
            'fixtures sans le test de l’outil',
            (m) => {
                m.jobs.fixtures.steps.at(-1).run = 'true';
            },
        ],
        [
            'fixtures avec un secret',
            (m) => {
                m.jobs.fixtures.env = { T: '${{ secrets.X }}' };
            },
        ],
    ]) {
        const m = structuredClone(w);
        mutate(m);
        assert.ok(nxWorkflowErrors(m).length > 0, label);
    }
});

// Comportement réel du suivi : un faux `gh` journalise ses appels (le vrai jq tourne).
function followup(t, issues, target = '24.1.0') {
    const root = mkdtempSync(join(tmpdir(), 'nx-followup-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'bin'));
    writeFileSync(join(root, 'issues.json'), JSON.stringify(issues));
    writeFileSync(
        join(root, 'bin', 'gh'),
        '#!/bin/bash\nprintf \'%s\\n\' "$*" >> "$FAKE_LOG"\nif [ "$1 $2" = "issue list" ]; then cat "$FAKE_ISSUES"; fi\n',
        { mode: 0o755 }
    );
    const step = workflow().jobs.followup.steps[0];
    const run = spawnSync(
        '/bin/bash',
        ['-e', '-o', 'pipefail', '-c', step.run],
        {
            encoding: 'utf8',
            env: {
                PATH: `${join(root, 'bin')}:${process.env.PATH}`,
                RUNNER_TEMP: root,
                FAKE_LOG: join(root, 'calls.log'),
                FAKE_ISSUES: join(root, 'issues.json'),
                GITHUB_REPOSITORY: 'test/repo',
                GITHUB_RUN_ID: '1',
                GITHUB_RUN_ATTEMPT: '1',
                TARGET: target,
            },
        }
    );
    const log = join(root, 'calls.log');
    // La première ligne est toujours l'appel `issue list` ; le reste, ce que le suivi écrit.
    const calls = existsSync(log)
        ? readFileSync(log, 'utf8').trim().split('\n').slice(1)
        : [];
    return { run, calls };
}
const title = (v) => `Nx ${v} — instructions de migration à traiter`;

test('suivi : une seule issue ouverte, qui change de cible au lieu de s’accumuler (A5)', (t) => {
    // Une issue ouverte pour une AUTRE cible : on la met à jour, on n'en crée pas.
    let { run, calls } = followup(t, [
        {
            number: 7,
            title: title('24.1.0'.replace('1.0', '0.9')),
            state: 'OPEN',
        },
    ]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(calls.length, 1, calls.join('|'));
    assert.match(
        calls[0],
        /^issue edit 7 --repo test\/repo --title Nx 24\.1\.0 — instructions de migration à traiter --body-file /
    );
    // Aucune issue : création unique, avec étiquette et responsable.
    ({ run, calls } = followup(t, []));
    assert.equal(run.status, 0, run.stderr);
    assert.equal(calls.length, 1);
    assert.match(
        calls[0],
        /^issue create .*--label couloir:entretien --assignee ismaelkouda/
    );
    // Issue fermée de la MÊME cible : mise à jour puis réouverture.
    ({ run, calls } = followup(t, [
        { number: 3, title: title('24.1.0'), state: 'CLOSED' },
    ]));
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(
        calls.map((c) => c.split(' ').slice(0, 3).join(' ')),
        ['issue edit 3', 'issue reopen 3']
    );
    // Issue fermée d'une AUTRE cible : elle reste fermée, une nouvelle est créée.
    ({ run, calls } = followup(t, [
        { number: 2, title: title('24.0.6'), state: 'CLOSED' },
    ]));
    assert.equal(run.status, 0, run.stderr);
    assert.match(calls.join('|'), /^issue create /);
    assert.equal(calls.length, 1);
    // Deux issues ouvertes de la famille : ambigu, rien n'est écrit.
    ({ run, calls } = followup(t, [
        { number: 1, title: title('24.0.5'), state: 'OPEN' },
        { number: 2, title: title('24.0.6'), state: 'OPEN' },
    ]));
    assert.notEqual(run.status, 0);
    assert.deepEqual(calls, []);
    // Un titre voisin, hors famille, n'est jamais pris pour l'issue de suivi.
    const neighbour = followup(t, [
        { number: 9, title: 'Nx 24.0.6 — autre sujet', state: 'OPEN' },
    ]);
    assert.match(neighbour.calls.join('|'), /^issue create /);
});
