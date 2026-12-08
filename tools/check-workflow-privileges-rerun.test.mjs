import { ciActionVersions } from './ci-action-versions.mjs';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

import {
    ALLOWED_JOB_WRITES,
    REVIEWED_EVENTS,
    WORKFLOW_RUN_CONTRACTS,
    WORKFLOW_RUN_FILES,
    checkWorkflows,
    eventViolations,
} from './check-workflow-privileges.mjs';
import { RERUN_EVENTS, WORKFLOW_FILE } from './macos-runner-rerun.mjs';
import {
    contractDifference,
    rerunWorkflow,
    rerunWorkflowErrors,
} from './macos-runner-rerun-workflow.mjs';

// Le nom du fichier vient du module, pas d'une chaîne recopiée.
const FILE = WORKFLOW_FILE;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WORKFLOWS = join(ROOT, '.github', 'workflows');
const REAL = readFileSync(join(WORKFLOWS, FILE), 'utf8');
const real = () => parseYaml(REAL);
const WRITES = { [FILE]: ALLOWED_JOB_WRITES[FILE] };

/** Applique UNE forme fautive au vrai fichier et rend les violations. */
const CI_SOURCE = readFileSync(
    new URL('../.github/workflows/ci.yml', import.meta.url),
    'utf8'
);
const CI = parseYaml(CI_SOURCE);
const { versions: ACTION_VERSIONS } = ciActionVersions(CI, 'de la relance');
const ciEntry = {
    file: 'ci.yml',
    content: stringifyYaml({
        on: { push: { branches: ['main'] } },
        permissions: { contents: 'read' },
        jobs: {
            versions: {
                steps: Object.values(ACTION_VERSIONS).map((uses) => ({ uses })),
            },
        },
    }),
};

function violations(mutate, file = FILE) {
    const workflow = real();
    mutate(workflow);
    return checkWorkflows(
        [{ file, content: stringifyYaml(workflow) }, ciEntry],
        {
            writes: WRITES,
            handovers: {},
        }
    );
}
const ofText = (content, file = FILE) =>
    checkWorkflows([{ file, content }, ciEntry], {
        writes: WRITES,
        handovers: {},
    });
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
    assert.equal(
        contractDifference(real(), rerunWorkflow(ACTION_VERSIONS)),
        null
    );
    assert.deepEqual(rerunWorkflowErrors(FILE, real(), CI), []);
});

test('G1 : REVIEWED_EVENTS reste fermé, sans workflow_run', () => {
    assert.deepEqual(REVIEWED_EVENTS, [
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
            WORKFLOW_RUN_CONTRACTS[file](file, workflow, CI),
            [],
            file
        );
        workflow.name += ' (modifié)';
        assert.deepEqual(
            WORKFLOW_RUN_CONTRACTS[file](file, workflow, CI).length,
            1,
            file
        );
        const reported = checkWorkflows(
            [{ file, content: stringifyYaml(workflow) }, ciEntry],
            { writes: { [file]: ALLOWED_JOB_WRITES[file] }, handovers: {} }
        );
        assert.ok(
            reported.some((v) => v.includes('contrat exact modifié en `name`')),
            `${file} : ${reported.join(' | ')}`
        );
    }
});

test('W5 : la condition de decide est écrite à partir de RERUN_EVENTS', () => {
    const condition = rerunWorkflow(ACTION_VERSIONS).jobs.decide.if;
    const events = [
        ...condition.matchAll(/workflow_run\.event == '([a-z_]+)'/g),
    ].map(([, event]) => event);
    assert.deepEqual(events, RERUN_EVENTS);
    assert.notEqual(
        rerunWorkflow(ACTION_VERSIONS, ['push']).jobs.decide.if,
        condition
    );
    assert.deepEqual(
        [
            ...rerunWorkflow(ACTION_VERSIONS, ['push']).jobs.decide.if.matchAll(
                /event == '([a-z_]+)'/g
            ),
        ].map(([, event]) => event),
        ['push']
    );
});

// ─── Formes fautives (§6.13) : chacune refusée par SA règle ─────────────────

test('F1 : pull_request_target ajouté', () => {
    assertExactly(
        violations((w) => {
            w.on.pull_request_target = null;
        }),
        [
            `${FILE} : événement \`pull_request_target\` non relu ; ce garde ne vaut que pour pull_request, push, schedule, workflow_dispatch.`,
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
            `${other} : événement \`workflow_run\` non relu ; ce garde ne vaut que pour pull_request, push, schedule, workflow_dispatch.`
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
