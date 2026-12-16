import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

import {
    ALLOWED_JOB_WRITES,
    ALLOWED_SECRET_HANDOVERS,
    REVIEWED_EVENTS,
    WORKFLOW_RUN_CONTRACTS,
    WORKFLOW_RUN_FILES,
    checkWorkflows,
    eventViolations,
    permissionViolations,
    secretViolations,
} from './check-workflow-privileges.mjs';
import { RERUN_EVENTS, WORKFLOW_FILE } from './macos-runner-rerun.mjs';
import {
    contractDifference,
    rerunWorkflow,
    rerunWorkflowErrors,
} from './macos-runner-rerun-workflow.mjs';
import { CI_WORKFLOW, ciActionVersions } from './runtime-version-workflow.mjs';
import { copyFixtureModules } from './test-support/copy-fixture-modules.mjs';

// Le nom du fichier vient du module, pas d'une chaîne recopiée.
const FILE = WORKFLOW_FILE;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WORKFLOWS = join(ROOT, '.github', 'workflows');
const REAL = readFileSync(join(WORKFLOWS, FILE), 'utf8');
const real = () => parseYaml(REAL);
const WRITES = { [FILE]: ALLOWED_JOB_WRITES[FILE] };
// ci.yml est la source des versions d'actions du contrat : il accompagne le
// fichier, et passe lui-même le garde avec ses seules remises relues.
const CI = readFileSync(join(WORKFLOWS, CI_WORKFLOW), 'utf8');
const { versions: VERSIONS } = ciActionVersions(parseYaml(CI), 'relance');
const CHECKOUT = VERSIONS['actions/checkout'];
const SETUP_NODE = VERSIONS['actions/setup-node'];
const OPTIONS = {
    writes: WRITES,
    handovers: { [CI_WORKFLOW]: ALLOWED_SECRET_HANDOVERS[CI_WORKFLOW] },
};
const withCi = (entries, ci = CI) =>
    checkWorkflows([...entries, { file: CI_WORKFLOW, content: ci }], OPTIONS);

/** Applique UNE forme fautive au vrai fichier et rend les violations. */
function violations(mutate, file = FILE) {
    const workflow = real();
    mutate(workflow);
    return withCi([{ file, content: stringifyYaml(workflow) }]);
}
const ofText = (content, file = FILE) => withCi([{ file, content }]);
const contract = (path) =>
    `${FILE} : contrat exact modifié en \`${path}\` ; le fichier doit égaler rerunWorkflow() (tools/macos-runner-rerun-workflow.mjs).`;

/** Chaque message attendu est présent, et rien d'autre. */
function assertExactly(actual, expected, label = 'violations') {
    // Toujours un message chaîne : Node 26 refuse un message `undefined`
    // explicite et l'échec deviendrait une TypeError sans diff.
    assert.deepEqual([...actual].sort(), [...expected].sort(), label);
}

// ─── Contrôles positifs et listes fermées ───────────────────────────────────

test('positif : tous les vrais workflows passent, dont la relance et l’alignement', () => {
    const workflows = readdirSync(WORKFLOWS)
        .filter((file) => /\.ya?ml$/.test(file))
        .sort()
        .map((file) => ({
            file,
            content: readFileSync(join(WORKFLOWS, file), 'utf8'),
        }));
    assert.equal(FILE, 'macos-runner-rerun.yml');
    assert.ok(workflows.some(({ file }) => file === FILE));
    assert.deepEqual(checkWorkflows(workflows), []);
    assert.equal(contractDifference(real(), rerunWorkflow(VERSIONS)), null);
    assert.deepEqual(rerunWorkflowErrors(FILE, real(), parseYaml(CI)), []);
});

test('G1 : REVIEWED_EVENTS reste fermé, sans workflow_run', () => {
    assert.deepEqual(REVIEWED_EVENTS, [
        'merge_group',
        'pull_request',
        'push',
        'schedule',
        'workflow_dispatch',
    ]);
});

test('G4 : l’écriture relue du fichier est actions seule, sous workflow_run seul', () => {
    assert.deepEqual(ALLOWED_JOB_WRITES[FILE], {
        events: ['workflow_run'],
        jobs: { rerun: ['actions'] },
    });
});

test('G5 : WORKFLOW_RUN_FILES dérive des contrats, et chaque fichier réel est sous contrat', () => {
    assert.deepEqual(WORKFLOW_RUN_FILES, Object.keys(WORKFLOW_RUN_CONTRACTS));
    assert.deepEqual(WORKFLOW_RUN_FILES, [
        FILE,
        'runtime-version-alignment.yml',
    ]);
    for (const file of WORKFLOW_RUN_FILES) {
        const workflow = parseYaml(readFileSync(join(WORKFLOWS, file), 'utf8'));
        assert.deepEqual(
            WORKFLOW_RUN_CONTRACTS[file](file, workflow, parseYaml(CI)),
            [],
            file
        );
        workflow.name += ' (modifié)';
        assert.deepEqual(
            WORKFLOW_RUN_CONTRACTS[file](file, workflow, parseYaml(CI)).length,
            1,
            file
        );
        const reported = checkWorkflows(
            [
                { file, content: stringifyYaml(workflow) },
                { file: CI_WORKFLOW, content: CI },
            ],
            {
                writes: { [file]: ALLOWED_JOB_WRITES[file] },
                handovers: OPTIONS.handovers,
            }
        );
        assert.ok(
            reported.some((v) => v.includes('contrat exact modifié en `name`')),
            `${file} : ${reported.join(' | ')}`
        );
    }
});

// Lecture fermée du fichier sous contrat :
// `yaml` lit `!inconnu` comme une chaîne avec un simple avertissement, et
// GitHub pourrait refuser le fichier alors que le contrat serait égal.
test('L1 : le fichier sous contrat est relu de façon fermée (étiquette inconnue, directive %YAML)', () => {
    for (const [label, content, error] of [
        [
            'étiquette inconnue',
            REAL.replace(/^name: /m, 'name: !inconnu '),
            'avertissement YAML refusé (TAG_RESOLVE_FAILED)',
        ],
        [
            'directive %YAML',
            `%YAML 1.2\n---\n${REAL}`,
            'directive %YAML refusée : la version de YAML est celle de GitHub',
        ],
    ]) {
        assert.notEqual(content, REAL, label);
        assertExactly(ofText(content), [`${FILE} : ${error}`], label);
    }
});

// A-4 : une clé héritée d'Object.prototype n'est pas un contrat (le filtre
// `.ya?ml` de la CLI l'écarte aussi ; checkWorkflows est exporté). Le fichier
// a sa propre entrée d'écritures, pour n'observer que la recherche du contrat.
test('L2 : seules les clés propres de WORKFLOW_RUN_CONTRACTS désignent un contrat', () => {
    for (const file of ['toString', 'constructor', 'hasOwnProperty'])
        assert.deepEqual(
            checkWorkflows([{ file, content: 'on: push\njobs: {}\n' }], {
                writes: { [file]: { events: ['push'], jobs: {} } },
                handovers: {},
            }),
            [],
            file
        );
});

test('P3 (fichier) : une clé héritée ne crée aucune autorisation de fichier', () => {
    const workflow = {
        on: 'push',
        permissions: {},
        jobs: { a: { permissions: { contents: 'read' } } },
    };
    for (const file of [
        'toString',
        'constructor',
        'hasOwnProperty',
        '__proto__',
    ])
        assert.deepEqual(
            permissionViolations(file, workflow, ALLOWED_JOB_WRITES),
            [],
            file
        );
});

test('P3 (job cité) : une clé héritée absente est signalée', () => {
    const workflow = {
        on: 'push',
        permissions: {},
        jobs: { a: { permissions: { contents: 'read' } } },
    };
    for (const id of ['toString', 'constructor', 'hasOwnProperty', '__proto__'])
        assert.deepEqual(
            permissionViolations('p3.yml', workflow, {
                'p3.yml': { events: ['push'], jobs: { [id]: ['contents'] } },
            }),
            [
                `p3.yml : ALLOWED_JOB_WRITES cite le job \`${id}\`, absent du workflow.`,
            ],
            id
        );
});

test('P3 (secret) : une entrée de remise héritée ne vaut pas autorisation', () => {
    const inherited = Object.create({
        toString: { job: { step: { VARIABLE: 'SECRET' } } },
    });
    assert.deepEqual(secretViolations('toString', { jobs: {} }, inherited), []);
});

test('W5 : la condition de decide est écrite à partir de RERUN_EVENTS', () => {
    const condition = rerunWorkflow(VERSIONS).jobs.decide.if;
    const events = [
        ...condition.matchAll(/workflow_run\.event == '([a-z_]+)'/g),
    ].map(([, event]) => event);
    assert.deepEqual(events, RERUN_EVENTS);
    assert.notEqual(
        rerunWorkflow(VERSIONS, ['push']).jobs.decide.if,
        condition
    );
    assert.deepEqual(
        [
            ...rerunWorkflow(VERSIONS, ['push']).jobs.decide.if.matchAll(
                /event == '([a-z_]+)'/g
            ),
        ].map(([, event]) => event),
        ['push']
    );
});

// A-1 (V9) : la condition réelle de `decide` est comparée à une chaîne
// exacte, écrite ici. `… || true` ajouté au contrat ET au YAML garderait
// chaque clause et la liste d'événements (W5), mais ouvrirait `decide` à
// toute fin de CI, bifurcations comprises.
const DECIDE_IF =
    "github.event.workflow_run.conclusion == 'failure' && github.event.workflow_run.head_repository.full_name == github.repository && (github.event.workflow_run.event == 'pull_request' || github.event.workflow_run.event == 'push' || github.event.workflow_run.event == 'workflow_dispatch')";

test('W6 : chaque borne de decide est présente et son retrait est refusé', () => {
    assert.equal(real().jobs.decide.if, DECIDE_IF);
    const clauses = [
        "github.event.workflow_run.conclusion == 'failure'",
        'github.event.workflow_run.head_repository.full_name == github.repository',
        ...RERUN_EVENTS.map(
            (event) => `github.event.workflow_run.event == '${event}'`
        ),
    ];
    const condition = real().jobs.decide.if;
    for (const clause of clauses) {
        assert.ok(condition.includes(clause), clause);
        assertExactly(
            violations((w) => {
                w.jobs.decide.if = w.jobs.decide.if.replace(clause, 'true');
            }),
            [contract('jobs.decide.if')],
            clause
        );
    }
});

// M9 : la concurrence est PAR RUN CI, et un run de ce workflow n'est jamais
// annulé par un autre. Le même run CI peut déclencher ce workflow plusieurs
// fois sous le même `workflow_run.id` (fin de chaque tentative, livraison en
// double, relance manuelle de ce workflow) : avec `false`, ces runs passent
// l'un après l'autre, et le second relit la tentative (C-4) puis ne fait
// rien ; avec `true`, le second annulerait le premier, au besoin entre sa
// relecture et son POST (relance faite sans `MACOS_RERUN_REQUESTED` au
// journal). Le groupe porte l'id du run : sous `workflow_run`, `github.ref`
// vaut toujours `main`, et un groupe commun ferait remplacer les runs en
// attente d'autres runs CI, dont la décision serait perdue.
test('W7 : concurrence par run CI, jamais annulée en cours', () => {
    assert.deepEqual(real().concurrency, {
        group: 'macos-runner-rerun-${{ github.event.workflow_run.id }}',
        'cancel-in-progress': false,
    });
});

// ─── Versions d'actions : lues dans ci.yml ──────────────────────────────

const next = (uses) =>
    uses.replace(/@[a-f0-9]{40}$/, (pin) =>
        pin === '@' + 'f'.repeat(40)
            ? '@' + 'e'.repeat(40)
            : '@' + 'f'.repeat(40)
    );
/** Montée Dependabot de checkout ET setup-node dans un texte de workflow. */
const bump = (text) =>
    text
        .split(CHECKOUT)
        .join(next(CHECKOUT))
        .split(SETUP_NODE)
        .join(next(SETUP_NODE));
const uses = (from, to) => {
    assert.equal(REAL.split(`uses: ${from}`).length, 2, from);
    return REAL.replace(`uses: ${from}`, `uses: ${to}`);
};
// ci.yml qui emploie deux versions de checkout : la source est ambiguë.
const AMBIGUOUS_CI =
    CI.slice(0, CI.indexOf(CHECKOUT)) +
    next(CHECKOUT) +
    CI.slice(CI.indexOf(CHECKOUT) + CHECKOUT.length);
const sourceError = (action, found) =>
    `${FILE} : ${CI_WORKFLOW} : une seule version de ${action} attendue (source des versions du workflow de relance), trouvé ${JSON.stringify(found)}`;

test('V1 : versions lues dans ci.yml ; montée uniforme verte, isolée, tierce ou ambiguë refusée', () => {
    assert.match(CHECKOUT, /^actions\/checkout@[a-f0-9]{40}$/);
    assert.match(SETUP_NODE, /^actions\/setup-node@[a-f0-9]{40}$/);
    // Montée Dependabot, qui touche tous les workflows à la fois : verte.
    assert.notEqual(bump(REAL), REAL);
    assertExactly(withCi([{ file: FILE, content: bump(REAL) }], bump(CI)), []);
    // Montée du seul fichier de relance, ou du seul ci.yml : refusée.
    assertExactly(withCi([{ file: FILE, content: bump(REAL) }]), [
        contract('jobs.decide.steps[0].uses'),
    ]);
    assertExactly(withCi([{ file: FILE, content: REAL }], bump(CI)), [
        contract('jobs.decide.steps[0].uses'),
    ]);
    // Action tierce à la place d'une action native : refusée.
    for (const [content, path] of [
        [uses(CHECKOUT, 'evil/checkout@v7'), 'jobs.decide.steps[0].uses'],
        [uses(SETUP_NODE, 'tiers/setup-node@v7'), 'jobs.decide.steps[1].uses'],
    ])
        assertExactly(
            withCi([{ file: FILE, content }]),
            [contract(path)],
            path
        );
    // ci.yml qui emploie deux versions d'une même action, ou absent : refusé.
    assertExactly(withCi([{ file: FILE, content: REAL }], AMBIGUOUS_CI), [
        sourceError('actions/checkout', [CHECKOUT, next(CHECKOUT)].sort()),
    ]);
    assertExactly(
        checkWorkflows([{ file: FILE, content: REAL }], {
            writes: WRITES,
            handovers: {},
        }),
        [
            sourceError('actions/checkout', []),
            sourceError('actions/setup-node', []),
        ]
    );
});

// La vraie CLI, sur une copie des modules qu'elle importe et qu'elle lit.
test('V2 : la vraie CLI suit ci.yml (montée uniforme verte ; isolée, tierce ou ambiguë rouges)', async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'macos-rerun-versions-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const entrypoint = 'tools/check-workflow-privileges.mjs';
    await copyFixtureModules(ROOT, root, [entrypoint]);
    for (const file of ['Dockerfile', 'package.json', '.nvmrc'])
        copyFileSync(join(ROOT, file), join(root, file));
    symlinkSync(join(ROOT, 'node_modules'), join(root, 'node_modules'));
    const copied = join(root, '.github', 'workflows');
    mkdirSync(copied, { recursive: true });
    const files = readdirSync(WORKFLOWS);
    const write = (file, content) => writeFileSync(join(copied, file), content);
    const original = (file) => readFileSync(join(WORKFLOWS, file), 'utf8');
    const runCli = () =>
        spawnSync(process.execPath, [entrypoint], {
            cwd: root,
            encoding: 'utf8',
        });
    for (const [label, apply, status, line] of [
        ['inchangé', null, 0],
        [
            'montée uniforme de checkout et setup-node',
            () => {
                for (const file of files) write(file, bump(original(file)));
            },
            0,
        ],
        [
            'montée du seul fichier de relance',
            () => write(FILE, bump(REAL)),
            1,
            contract('jobs.decide.steps[0].uses'),
        ],
        [
            'action tierce',
            () => write(FILE, uses(CHECKOUT, 'evil/checkout@v7')),
            1,
            contract('jobs.decide.steps[0].uses'),
        ],
        [
            'ci.yml à deux versions de checkout',
            () => write(CI_WORKFLOW, AMBIGUOUS_CI),
            1,
            sourceError('actions/checkout', [CHECKOUT, next(CHECKOUT)].sort()),
        ],
    ]) {
        for (const file of files) write(file, original(file));
        apply?.();
        const result = runCli();
        assert.equal(result.status, status, `${label}\n${result.stderr}`);
        if (line)
            assert.ok(
                result.stderr.includes(`  - ${line}\n`),
                `${label}\n${result.stderr}`
            );
        assert.doesNotMatch(result.stderr, /\n\s+at /, label);
    }
    for (const file of files) write(file, original(file));
    // Mutant : sans un import transitif, la CLI doit rester rouge.
    rmSync(join(root, 'tools/generator-platform/check-nginx-image.mjs'));
    const withoutImport = runCli();
    assert.equal(withoutImport.status, 1);
    assert.match(
        withoutImport.stderr,
        /ERR_MODULE_NOT_FOUND.*check-nginx-image\.mjs/
    );
});

// ─── Formes fautives (§6.13) : chacune refusée par SA règle ─────────────────

test('F1 : pull_request_target ajouté', () => {
    assertExactly(
        violations((w) => {
            w.on.pull_request_target = null;
        }),
        [
            `${FILE} : événement \`pull_request_target\` non relu ; ce garde ne vaut que pour merge_group, pull_request, push, schedule, workflow_dispatch.`,
            `${FILE} : écritures relues pour les événements workflow_run ; le workflow se déclenche sur pull_request_target, workflow_run.`,
            contract('on.pull_request_target'),
        ]
    );
});

test('F2 : workflow_dispatch ou schedule ajouté', () => {
    for (const [event, value] of [
        ['workflow_dispatch', null],
        ['schedule', [{ cron: '0 0 * * *' }]],
    ])
        assertExactly(
            violations((w) => {
                w.on[event] = value;
            }),
            [
                `${FILE} : écritures relues pour les événements workflow_run ; le workflow se déclenche sur ${[event, 'workflow_run'].sort().join(', ')}.`,
                contract(`on.${event}`),
            ],
            event
        );
});

test('F3 : autre workflow suivi ou type requested', () => {
    assertExactly(
        violations((w) => {
            w.on.workflow_run.workflows.push('Nx — migrations natives');
        }),
        [contract('on.workflow_run.workflows')]
    );
    assertExactly(
        violations((w) => {
            w.on.workflow_run.types.push('requested');
        }),
        [contract('on.workflow_run.types')]
    );
});

test('F4 : rerun reçoit contents ou pull-requests en écriture', () => {
    for (const scope of ['contents', 'pull-requests'])
        assertExactly(
            violations((w) => {
                w.jobs.rerun.permissions[scope] = 'write';
            }),
            [
                `${FILE} › rerun : écriture non relue (${scope}) ; l'ajouter à ALLOWED_JOB_WRITES après revue.`,
                contract(`jobs.rerun.permissions.${scope}`),
            ],
            scope
        );
});

test('F5 : rerun perd actions: write', () => {
    assertExactly(
        violations((w) => {
            w.jobs.rerun.permissions.actions = 'read';
        }),
        [
            `${FILE} › rerun : ALLOWED_JOB_WRITES liste actions que le job ne demande plus.`,
            contract('jobs.rerun.permissions.actions'),
        ]
    );
});

test('F6 : decide ou la racine reçoivent une écriture', () => {
    assertExactly(
        violations((w) => {
            w.jobs.decide.permissions.actions = 'write';
        }),
        [
            `${FILE} › decide : écriture non relue (actions) ; l'ajouter à ALLOWED_JOB_WRITES après revue.`,
            `${FILE} › decide : un job qui écrit doit porter \`if: github.ref == 'refs/heads/main' && …\`, sans \`||\` ; sinon un lancement depuis une autre ref écrit avec le code de cette ref.`,
            contract('jobs.decide.permissions.actions'),
        ]
    );
    assertExactly(
        violations((w) => {
            w.permissions = 'write-all';
        }),
        [
            `${FILE} : \`permissions: write-all\` au niveau racine ; déclarer chaque périmètre explicitement.`,
            contract('permissions'),
        ]
    );
    assertExactly(
        violations((w) => {
            w.permissions = { actions: 'write' };
        }),
        [
            `${FILE} : écriture \`actions\` accordée à tous les jobs ; la déclarer sur le seul job qui en a besoin.`,
            contract('permissions.actions'),
        ]
    );
});

test('F7 : checkout du code de la PR (head_sha, head_branch)', () => {
    for (const field of ['head_sha', 'head_branch'])
        assertExactly(
            violations((w) => {
                w.jobs.decide.steps[0].with.ref = `\${{ github.event.workflow_run.${field} }}`;
            }),
            [contract('jobs.decide.steps[0].with.ref')],
            field
        );
});

test('F8 : jeton gardé par le checkout (persist-credentials vrai ou absent)', () => {
    assertExactly(
        violations((w) => {
            w.jobs.decide.steps[0].with['persist-credentials'] = true;
        }),
        [contract('jobs.decide.steps[0].with.persist-credentials')]
    );
    assertExactly(
        violations((w) => {
            delete w.jobs.decide.steps[0].with['persist-credentials'];
        }),
        [contract('jobs.decide.steps[0].with.persist-credentials')]
    );
});

test('F9 : code du dépôt dans rerun (checkout, action, node, bun)', () => {
    assertExactly(
        violations((w) => {
            w.jobs.rerun.steps.unshift({ uses: 'actions/checkout@v7' });
        }),
        [contract('jobs.rerun.steps')]
    );
    assertExactly(
        violations((w) => {
            w.jobs.rerun.steps[0] = {
                ...w.jobs.rerun.steps[0],
                uses: 'some/action@v1',
            };
        }),
        [contract('jobs.rerun.steps[0].uses')]
    );
    for (const line of [
        'node tools/macos-runner-rerun.mjs decide x',
        'bun install',
    ])
        assertExactly(
            violations((w) => {
                w.jobs.rerun.steps[0].run += line + '\n';
            }),
            [contract('jobs.rerun.steps[0].run')],
            line
        );
});

test('F10 : installation ou cache dans decide', () => {
    for (const step of [
        { run: 'bun install --frozen-lockfile' },
        { uses: 'actions/cache@v5', with: { path: 'node_modules', key: 'x' } },
    ])
        assertExactly(
            violations((w) => {
                w.jobs.decide.steps.splice(3, 0, step);
            }),
            [contract('jobs.decide.steps')],
            JSON.stringify(step)
        );
});

test('F11 : donnée de la PR écrite dans un script', () => {
    assertExactly(
        violations((w) => {
            w.jobs.decide.steps[3].run +=
                'echo "${{ github.event.workflow_run.head_branch }}"\n';
        }),
        [contract('jobs.decide.steps[3].run')]
    );
    assertExactly(
        violations((w) => {
            w.jobs.rerun.steps[0].run +=
                'echo "${{ github.event.workflow_run.display_title }}"\n';
        }),
        [contract('jobs.rerun.steps[0].run')]
    );
});

test('F12 : if de rerun sans la ref main en tête, ou avec ||', () => {
    for (const condition of [
        "needs.decide.outputs.decision == 'rerun'",
        "github.ref == 'refs/heads/main' && needs.decide.outputs.decision == 'rerun' || always()",
    ])
        assertExactly(
            violations((w) => {
                w.jobs.rerun.if = condition;
            }),
            [
                `${FILE} › rerun : un job qui écrit doit porter \`if: github.ref == 'refs/heads/main' && …\`, sans \`||\` ; sinon un lancement depuis une autre ref écrit avec le code de cette ref.`,
                contract('jobs.rerun.if'),
            ],
            condition
        );
});

test('F13 : if de rerun sans la décision', () => {
    assertExactly(
        violations((w) => {
            w.jobs.rerun.if = "github.ref == 'refs/heads/main'";
        }),
        [contract('jobs.rerun.if')]
    );
});

test('F14 : un secret à la place du jeton natif', () => {
    assertExactly(
        violations((w) => {
            w.jobs.rerun.steps[0].env.GH_TOKEN = '${{ secrets.GITHUB_TOKEN }}';
        }),
        [
            `${FILE} › jobs.rerun.steps.0.env.GH_TOKEN : usage du contexte \`secrets\` non reconnu ; seule la forme \`\${{ github.ref == 'refs/heads/main' && secrets.NOM || '' }}\` remet un secret.`,
            contract('jobs.rerun.steps[0].env.GH_TOKEN'),
        ]
    );
    assertExactly(
        violations((w) => {
            w.jobs.rerun.steps[0].env.GH_TOKEN =
                "${{ github.ref == 'refs/heads/main' && secrets.PAT || '' }}";
        }),
        [
            `${FILE} › rerun › rerun › GH_TOKEN › PAT : remise de secret non relue ; l'ajouter à ALLOWED_SECRET_HANDOVERS après revue.`,
            contract('jobs.rerun.steps[0].env.GH_TOKEN'),
        ]
    );
});

test('F15 : un troisième job', () => {
    assertExactly(
        violations((w) => {
            w.jobs.extra = {
                'runs-on': 'ubuntu-latest',
                permissions: { contents: 'read' },
                steps: [{ run: 'echo ok' }],
            };
        }),
        [contract('jobs.extra')]
    );
});

test('F16 : rerun relance tout le run au lieu des jobs échoués', () => {
    assertExactly(
        violations((w) => {
            w.jobs.rerun.steps[0].run = w.jobs.rerun.steps[0].run.replace(
                '/rerun-failed-jobs"',
                '/rerun"'
            );
        }),
        [contract('jobs.rerun.steps[0].run')]
    );
});

test('F17 : autres écritures YAML (liste, chaîne, clé citée, true, alias)', () => {
    const replaceOn = (text) => REAL.replace(/^on:\n(?: {2}.*\n)+/m, text);
    const readOnly =
        '    permissions:\n      actions: read\n      checks: read\n      contents: read\n';
    const write = '    permissions:\n      actions: write\n';
    assert.ok(REAL.includes(readOnly) && REAL.includes(write));
    for (const [label, content, expected] of [
        ['liste', replaceOn('on: [workflow_run]\n'), [contract('on')]],
        ['chaîne', replaceOn('on: workflow_run\n'), [contract('on')]],
        [
            'clé citée',
            replaceOn(
                '"on":\n  workflow_run:\n    workflows: [CI]\n    types: [completed, requested]\n'
            ),
            [contract('on.workflow_run.types')],
        ],
        [
            'clé true',
            replaceOn(
                'true:\n  workflow_run:\n    workflows: [CI]\n    types: [completed]\n'
            ),
            [contract('on')],
        ],
        [
            // L'alias est résolu par `yaml` avant les règles : rerun hérite
            // des droits en lecture de decide et ne peut plus relancer.
            'ancre et alias',
            REAL.replace(
                readOnly,
                readOnly.replace('permissions:', 'permissions: &p')
            ).replace(write, '    permissions: *p\n'),
            [
                `${FILE} › rerun : ALLOWED_JOB_WRITES liste actions que le job ne demande plus.`,
                contract('jobs.rerun.permissions.checks'),
            ],
        ],
    ]) {
        assert.notEqual(content, REAL, label);
        assertExactly(ofText(content), expected, label);
    }
    // Contrôles : la même forme valide, sous une clé citée ou avec un alias
    // d'env, reste acceptée (objet identique après lecture).
    assert.deepEqual(ofText(REAL.replace(/^on:$/m, '"on":')), []);
    const env =
        '        env:\n          GH_TOKEN: ${{ github.token }}\n          RUN_ID: ${{ github.event.workflow_run.id }}\n';
    assert.equal(REAL.split(env).length, 3);
    const [head, middle, tail] = REAL.split(env);
    assert.deepEqual(
        ofText(
            head +
                env.replace('env:', 'env: &e') +
                middle +
                '        env: *e\n' +
                tail
        ),
        []
    );
});

test('F18 : workflow_run refusé dans tout autre fichier réel et dans f.yml', () => {
    const others = readdirSync(WORKFLOWS)
        .filter((file) => /\.ya?ml$/.test(file))
        .filter((file) => !WORKFLOW_RUN_FILES.includes(file));
    assert.ok(others.length >= 4, others.join(', '));
    for (const file of [...others, 'f.yml']) {
        const workflow =
            file === 'f.yml'
                ? { on: { push: null } }
                : parseYaml(readFileSync(join(WORKFLOWS, file), 'utf8'));
        const on = workflow.on;
        workflow.on = {
            ...(on !== null && typeof on === 'object' && !Array.isArray(on)
                ? on
                : { push: null }),
            workflow_run: { workflows: ['CI'], types: ['completed'] },
        };
        assert.ok(
            eventViolations(file, workflow).some((v) =>
                v.startsWith(`${file} : événement \`workflow_run\` non relu`)
            ),
            file
        );
    }
});

test('F19 : le bon contenu sous un autre nom, et l’original disparu', () => {
    const other = `x-${FILE}`;
    const reported = ofText(REAL, other);
    assert.ok(
        reported.includes(
            `${other} : événement \`workflow_run\` non relu ; ce garde ne vaut que pour merge_group, pull_request, push, schedule, workflow_dispatch.`
        ),
        reported.join(' | ')
    );
    assert.ok(
        reported.includes(
            `${other} › rerun : écriture non relue (actions) ; l'ajouter à ALLOWED_JOB_WRITES après revue.`
        )
    );
    assert.ok(
        reported.includes(`${FILE} : cité par ce garde mais introuvable.`)
    );
});
