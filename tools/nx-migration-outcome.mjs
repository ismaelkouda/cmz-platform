// Grammaire de fin de `nx migrate`, lue en liste fermée (module séparé du
// plan : un module, une responsabilité, plafond de poids des fichiers).
import { stripVTControlCharacters } from 'node:util';
import { runtimeAssertion } from './runtime-version-workflow.mjs';

// Grammaire de fin de `nx migrate --runMigrations` (Nx 24.1.0,
// packages/nx/src/command-line/migrate/migrate.ts:3706-3790), lue en liste
// FERMÉE : un bloc `NX` inconnu, une forme inconnue ou un journal tronqué ne
// sont jamais `ready`, ils sont refusés par un message qui nomme la cause.
//   F1 prêt          : fin « à jour » sans prompt différé ni note
//   F2 prompts       : « Successfully finished » + prompts différés (+ notes)
//   F3 notes         : fin « à jour » + notes sans prompt différé
//   F4 sans effet    : « No changes were made » + prompts différés (+ notes)
//   F5 prompts seuls : « every entry is a prompt-only migration »
// Seule F1 donne `ready` ; F2 à F5 donnent `action-required` (jamais publié).
const NX_BLOCK = /^\s*NX\s+(\S.*?)\s*$/;
const UP_TO_DATE = ' This workspace is up to date!';
const PROMPT_HEADER =
    'Some prompt migrations were skipped. Review and apply each of the following prompt files to the workspace, in the listed order:';
const BLOCKS = [
    { kind: 'run', re: /^Running migrations from '[^']+'$/ },
    {
        kind: 'install',
        re: /^Migrations updated your dependencies, but the install was skipped$/,
    },
    {
        kind: 'finished',
        re: /^Successfully finished running migrations from '[^']+'\.( This workspace is up to date!)?$/,
    },
    {
        kind: 'nochange',
        re: /^No changes were made from running '[^']+'\.( This workspace is up to date!)?$/,
    },
    {
        kind: 'promptonly',
        re: /^No migrations from '[^']+' were applied — every entry is a prompt-only migration\. (?:Re-run with --agentic to apply them|Apply each prompt yourself)\. See next steps below\.$/,
    },
    {
        kind: 'notes',
        re: /^Some migrations have additional information, see below\.$/,
    },
];
const REFUSED = [
    [
        /^Next steps for the AI agent driving this run$/,
        'sortie inside-agent non admise',
    ],
    [
        /^Finished running migrations with uncommitted state retained/,
        'état de l’arbre retenu par Nx',
    ],
    [/^Working-tree state retained from/, 'état de l’arbre retenu par Nx'],
];

export function parseMigrationEnd(raw) {
    const lines = stripVTControlCharacters(raw).split('\n');
    const blocks = [];
    for (const [index, line] of lines.entries()) {
        const title = NX_BLOCK.exec(line)?.[1];
        if (title === undefined) continue;
        const refused = REFUSED.find(([re]) => re.test(title));
        if (refused) throw new Error(`fin Nx refusée : ${refused[1]}`);
        const known = BLOCKS.find((b) => b.re.test(title));
        if (!known) throw new Error(`bloc NX inconnu : ${title}`);
        blocks.push({ kind: known.kind, title, index });
    }
    for (const [i, block] of blocks.entries())
        block.body = lines.slice(
            block.index + 1,
            i + 1 < blocks.length ? blocks[i + 1].index : undefined
        );
    const sequence = blocks.map((b) => b.kind).join(' ');
    const shape =
        /^(?:run )?(?:install )?(?:finished|nochange|promptonly)(?: notes)?$/;
    if (!blocks.length || !shape.test(sequence))
        throw new Error(
            `fin native absente ou dans un ordre inconnu : ${sequence || 'aucun bloc'}`
        );
    const completion = blocks.find((b) =>
        ['finished', 'nochange', 'promptonly'].includes(b.kind)
    );
    // Le corps des fins est FERMÉ jusqu'au dernier octet : seules les lignes
    // vides et le décompte natif y sont admis. Un texte libre ou une coupure
    // ne passent jamais pour une fin prête.
    const CLOSED = {
        install: /^Run "bun install" to install the updated dependencies\.$/,
        completion: /^\d+ [A-Za-z ]+(?:, \d+ [A-Za-z ]+)*\.$/,
    };
    for (const [block, allowed] of [
        [completion, CLOSED.completion],
        [blocks.find((b) => b.kind === 'install'), CLOSED.install],
    ]) {
        const stray = block?.body.find(
            (l) => l.trim() && !allowed.test(l.trim())
        );
        if (stray !== undefined)
            throw new Error(
                `texte hors grammaire après « ${block.title} » : ${stray.trim().slice(0, 80)}`
            );
    }
    const upToDate = completion.title.endsWith(UP_TO_DATE);
    const tally = [
        ...completion.body
            .join('\n')
            .matchAll(/\b(\d+) prompt migrations? skipped\b/g),
    ];
    if (tally.length > 1) throw new Error('décomptes de prompts multiples');
    const tallied = tally.length ? Number(tally[0][1]) : 0;
    const prompts = [];
    const notes = [];
    const section = blocks.find((b) => b.kind === 'notes');
    if (section) {
        const bullets = [];
        for (const line of section.body.map((l) => l.trimEnd())) {
            if (!line.trim()) continue;
            if (line.startsWith('- ')) bullets.push([line.slice(2)]);
            else if (bullets.length) bullets.at(-1).push(line);
            else throw new Error('ligne de notes Nx hors puce');
        }
        if (!bullets.length) throw new Error('notes Nx vides');
        for (const [i, bullet] of bullets.entries()) {
            if (bullet[0] !== PROMPT_HEADER) {
                notes.push(bullet.join('\n'));
                continue;
            }
            if (i !== 0) throw new Error('en-tête des prompts hors tête');
            for (const line of bullet.slice(1)) {
                const path = /^ {2}- (tools\/ai-migrations\/\S+\.md)$/.exec(
                    line
                )?.[1];
                if (!path) throw new Error('chemin de prompt Nx non reconnu');
                prompts.push(path);
            }
        }
    }
    if (new Set(prompts).size !== prompts.length)
        throw new Error('prompts différés dupliqués');
    if (!prompts.length && tallied)
        throw new Error('plan et prompts différés incohérents');
    if (prompts.length && !tallied)
        throw new Error('plan et prompts différés incohérents');
    if (prompts.length && upToDate)
        throw new Error('« à jour » annoncé avec des prompts différés');
    if (completion.kind === 'promptonly' && !prompts.length)
        throw new Error('fin « prompts seuls » sans prompt différé');
    if (!section && !upToDate)
        throw new Error('fin sans mention « à jour » ni instruction');
    if (section && !prompts.length && !upToDate)
        throw new Error('notes sans prompt ni mention « à jour »');
    let form = 'F1';
    if (prompts.length)
        form =
            completion.kind === 'promptonly'
                ? 'F5'
                : completion.kind === 'nochange'
                  ? 'F4'
                  : 'F2';
    else if (section) form = 'F3';
    return { form, prompts, notes, tallied };
}

// Un diagnostic n'est jamais un candidat publiable. Les commandes Git/Nx restent
// dans le YAML ; ce module ne lit/copie que leurs pièces et leurs états.
export function migrationOutcome(raw, exitCode, plan) {
    if (exitCode !== 0 || !Array.isArray(plan.migrations))
        throw new Error('fin Nx ou plan invalide');
    const { form, prompts, notes, tallied } = parseMigrationEnd(raw);
    if (form === 'F1') return { state: 'ready', form, pending: [], notes };
    const pending = prompts.flatMap((path) =>
        plan.migrations.filter((m) => m.prompt === path)
    );
    if (
        pending.length !== tallied ||
        prompts.some((path) => !pending.some((m) => m.prompt === path))
    )
        throw new Error('plan et prompts différés incohérents');
    return {
        state: 'action-required',
        form,
        pending: pending.map((m) => {
            const remaining = { ...m };
            delete remaining.implementation;
            delete remaining.factory;
            return remaining;
        }),
        notes,
    };
}

// Contenu EXACT du job hermétique : une liste fermée d'étapes, jamais une liste
// noire (aucun `plan`, `nx migrate`, `uses` local, `if` ou `continue-on-error` ajouté).
export function fixturesJob(versions) {
    return {
        if: "github.event_name == 'pull_request'",
        name: 'Grammaire de fin Nx sur journaux réels (PR hermétique)',
        'runs-on': 'ubuntu-24.04',
        'timeout-minutes': 15,
        steps: [
            {
                uses: versions['actions/checkout'],
                with: {
                    ref: '${{ github.event.pull_request.head.sha }}',
                    'persist-credentials': false,
                },
            },
            {
                uses: versions['actions/setup-node'],
                with: { 'node-version-file': '.nvmrc' },
            },
            runtimeAssertion('node'),
            {
                uses: versions['oven-sh/setup-bun'],
                with: { 'bun-version-file': 'package.json' },
            },
            {
                ...runtimeAssertion('bun'),
                // Même forme que les jobs de calcul : le runtime Node est aussi vérifié.
                run:
                    runtimeAssertion('node').run +
                    runtimeAssertion('bun').run.replace(
                        'set -euo pipefail\n',
                        ''
                    ),
            },
            { run: 'bun install --frozen-lockfile --ignore-scripts' },
            {
                name: 'Fixtures réelles, formes fautives et gardes du workflow',
                run: 'node --test tools/nx-migration-plan.test.mjs tools/nx-migration-outcome.test.mjs tools/nx-migration-followup.test.mjs',
            },
        ],
    };
}
