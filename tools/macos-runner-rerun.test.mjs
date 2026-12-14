import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
    CI_PATH,
    GREEN,
    NOT_ACQUIRED,
    REASONS,
    RERUN_EVENTS,
    cli,
    decideRerun,
    readDecisionInput,
} from './macos-runner-rerun.mjs';

// Texte mesuré sur 43 jobs sur 43 (non documenté publiquement). Écrit ici,
// indépendamment du module : le rejeu ne doit pas lire sa propre réponse.
const MEASURED_NOT_ACQUIRED =
    'The job was not acquired by Runner of type hosted even after multiple attempts';
const CAPACITY =
    'Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.';
const FIXTURE = JSON.parse(
    readFileSync(new URL('./macos-runner-rerun.cases.json', import.meta.url))
);

/** Reconstruit la forme REST d'un cas figé (colonnes de `FIXTURE.columns`). */
function input(entry) {
    return {
        repository: FIXTURE.repository,
        run: {
            ...entry.run,
            head_repository: { full_name: entry.run.head_repository },
        },
        jobs: {
            total_count: entry.total_count,
            jobs: entry.jobs.map(
                ([id, name, status, conclusion, labels, steps, runner]) => ({
                    id,
                    name,
                    status,
                    conclusion,
                    labels,
                    steps: Array.from({ length: steps }, () => ({})),
                    runner_name: runner,
                })
            ),
        },
        annotations: Object.fromEntries(
            Object.entries(entry.annotations).map(([id, list]) => [
                id,
                list.map(([annotation_level, message]) => ({
                    annotation_level,
                    message,
                })),
            ])
        ),
        // `branch_runs` : runs de CE dépôt ; `fork_runs` : runs de
        // bifurcations rendus par le même filtre de branche (forme REST).
        branchRuns: {
            total_count:
                entry.branch_runs.length + (entry.fork_runs ?? []).length,
            workflow_runs: [
                ...entry.branch_runs.map((id) => ({
                    id,
                    head_repository: { full_name: FIXTURE.repository },
                })),
                ...(entry.fork_runs ?? []).map(([id, full_name]) => ({
                    id,
                    head_repository: { full_name },
                })),
            ],
        },
    };
}

const expected = (entry) => ({
    rerun: entry.expected.decision === 'rerun',
    reason: entry.expected.reason,
});
const byOrigin = (origin) => FIXTURE.cases.filter((c) => c.origin === origin);
const positives = FIXTURE.cases.filter((c) => c.expected.decision === 'rerun');
// Cas de base des variantes : un cas réel relancé, à un seul job macOS.
const BASE = positives.find(
    (c) =>
        c.run.event === 'pull_request' &&
        c.jobs.filter(([, , , conclusion]) => !GREEN.includes(conclusion))
            .length === 1
);

/** Variante d'UN cas réel relancé, avec UNE seule altération. */
function variant(alter) {
    const value = input(BASE);
    alter(value);
    return decideRerun(value);
}
const redJob = (value) =>
    value.jobs.jobs.find((job) => !GREEN.includes(job.conclusion));
const skipped = (reason) => ({ rerun: false, reason });

test('texte de service : NOT_ACQUIRED est le texte mesuré, mot pour mot', () => {
    assert.equal(NOT_ACQUIRED, MEASURED_NOT_ACQUIRED);
    assert.deepEqual(GREEN, ['success', 'skipped', 'neutral']);
    assert.equal(REASONS.at(-1), 'rerun');
});

test('variantes : le cas de base est un cas réel relancé', () => {
    assert.ok(BASE, 'aucun cas réel relancé à un seul job macOS');
    assert.deepEqual(decideRerun(input(BASE)), {
        rerun: true,
        reason: 'rerun',
    });
    const red = redJob(input(BASE));
    assert.equal(red.conclusion, 'cancelled');
    assert.ok(red.labels.some((label) => label.startsWith('macos-')));
});

test("rejeu : les cas réels anonymisés rendent la décision ET la raison de l'oracle", () => {
    for (const entry of FIXTURE.cases)
        assert.deepEqual(decideRerun(input(entry)), expected(entry), entry.id);
});

test('rejeu : totaux confrontés à F28 et aux cas ajoutés (K9, R1)', () => {
    const tally = (cases) => {
        const counts = {};
        for (const entry of cases) {
            const { reason } = decideRerun(input(entry));
            counts[reason] = (counts[reason] ?? 0) + 1;
        }
        return counts;
    };
    const simulation = byOrigin('simulation');
    assert.equal(simulation.length, 163);
    // F28 (analyse du 2026-11-24) et correction de §3.5 de la conception.
    assert.deepEqual(tally(simulation.filter((c) => c.lot === 'a')), {
        rerun: 7,
        'job-not-cancelled': 57,
        event: 2,
        workflow: 11,
    });
    assert.deepEqual(tally(simulation.filter((c) => c.lot === 'b')), {
        rerun: 10,
        'job-not-cancelled': 45,
        workflow: 31,
    });
    assert.deepEqual(tally(byOrigin('K9')), { attempt: 1, conclusion: 2 });
    const r1 = byOrigin('R1');
    assert.ok(r1.length >= 2 && r1.length <= 3, String(r1.length));
    assert.deepEqual(tally(r1), { conclusion: r1.length });
    // B-4 : runs de bifurcations homonymes plus récents (liste réelle).
    assert.deepEqual(tally(byOrigin('B4')), { rerun: 1 });
    const total = 166 + r1.length + 1;
    assert.equal(FIXTURE.cases.length, total);
    assert.equal(new Set(FIXTURE.cases.map((c) => c.id)).size, total);
});

test('C-1 workflow : nom, chemin ou statut différents refusés', () => {
    for (const [field, value] of [
        ['name', 'Nx — migrations natives'],
        ['name', 'ci'],
        ['path', '.github/workflows/ci-copy.yml'],
        ['path', undefined],
        ['status', 'in_progress'],
    ])
        assert.deepEqual(
            variant((v) => {
                v.run[field] = value;
            }),
            skipped('workflow'),
            `${field}=${value}`
        );
    assert.deepEqual(
        decideRerun({ repository: FIXTURE.repository }),
        skipped('workflow')
    );
    assert.equal(CI_PATH, '.github/workflows/ci.yml');
});

test('C-7 repository : bifurcation ou dépôt absent refusés', () => {
    assert.deepEqual(
        variant((v) => {
            v.run.head_repository.full_name = 'fork/repo';
        }),
        skipped('repository')
    );
    assert.deepEqual(
        variant((v) => {
            v.run.head_repository = null;
        }),
        skipped('repository')
    );
    for (const repository of ['', undefined])
        assert.deepEqual(
            variant((v) => {
                v.repository = repository;
            }),
            skipped('repository')
        );
});

test('C-4 attempt : la tentative 2 réelle et les tentatives 2 et 3 refusées', () => {
    const [real] = byOrigin('K9').filter((c) => c.run.run_attempt === 2);
    assert.ok(real, 'cas réel X-1 absent');
    assert.deepEqual(decideRerun(input(real)), skipped('attempt'));
    for (const attempt of [2, 3, 0, '1'])
        assert.deepEqual(
            variant((v) => {
                v.run.run_attempt = attempt;
            }),
            skipped('attempt'),
            String(attempt)
        );
});

test('C-2 conclusion : run cancelled refusé, réels (K9, R1) et variante', () => {
    const cancelled = FIXTURE.cases.filter(
        (c) => c.run.conclusion === 'cancelled'
    );
    assert.ok(cancelled.length >= 4, String(cancelled.length));
    for (const entry of cancelled)
        assert.deepEqual(
            decideRerun(input(entry)),
            skipped('conclusion'),
            entry.id
        );
    for (const conclusion of ['cancelled', 'timed_out', 'success', null])
        assert.deepEqual(
            variant((v) => {
                v.run.conclusion = conclusion;
            }),
            skipped('conclusion'),
            String(conclusion)
        );
});

test('C-5 event : liste fermée, merge_group et événements non relus refusés', () => {
    assert.deepEqual(RERUN_EVENTS, [
        'pull_request',
        'push',
        'workflow_dispatch',
    ]);
    const queue = FIXTURE.cases.filter((c) => c.run.event === 'merge_group');
    assert.equal(queue.length, 2);
    for (const entry of queue)
        assert.deepEqual(decideRerun(input(entry)), skipped('event'), entry.id);
    for (const event of [
        'merge_group',
        'schedule',
        'pull_request_target',
        'workflow_run',
        undefined,
    ])
        assert.deepEqual(
            variant((v) => {
                v.run.event = event;
            }),
            skipped('event'),
            String(event)
        );
    for (const event of RERUN_EVENTS)
        assert.deepEqual(
            variant((v) => {
                v.run.event = event;
            }),
            { rerun: true, reason: 'rerun' },
            event
        );
});

test('jobs-incomplete : total_count ou statut incomplets refusés', () => {
    for (const alter of [
        (v) => {
            v.jobs.total_count += 1;
        },
        (v) => {
            v.jobs.jobs[0].status = 'in_progress';
        },
        (v) => {
            v.jobs = { total_count: 0 };
        },
        (v) => {
            v.jobs = undefined;
        },
    ])
        assert.deepEqual(variant(alter), skipped('jobs-incomplete'));
});

test('no-red-job : run failure sans job non vert refusé', () => {
    assert.deepEqual(
        variant((v) => {
            for (const job of v.jobs.jobs)
                if (!GREEN.includes(job.conclusion)) job.conclusion = 'success';
        }),
        skipped('no-red-job')
    );
});

test("C-3 tous les jobs : un job non vert qui n'est pas « not acquired » suffit à refuser", () => {
    // Cas réels mixtes : un job macOS non attribué ET un vrai rouge.
    const mixed = FIXTURE.cases.filter(
        (c) =>
            c.run.name === 'CI' &&
            c.jobs.some(
                ([id, , , conclusion, labels, steps, runner]) =>
                    conclusion === 'cancelled' &&
                    labels.some((label) => label.startsWith('macos-')) &&
                    steps === 0 &&
                    runner === '' &&
                    (c.annotations[id] ?? []).some(
                        ([level, message]) =>
                            level === 'failure' &&
                            message === MEASURED_NOT_ACQUIRED
                    )
            ) &&
            c.jobs.some(([, , , conclusion]) => conclusion === 'failure')
    );
    assert.equal(mixed.length, 15);
    for (const entry of mixed)
        assert.deepEqual(
            decideRerun(input(entry)),
            skipped('job-not-cancelled'),
            entry.id
        );
    // Variante : le vrai rouge vient APRÈS le job non attribué dans l'API.
    assert.deepEqual(
        variant((v) => {
            v.jobs.jobs.push({
                ...v.jobs.jobs.find((job) => job.conclusion === 'success'),
                id: 999999,
                conclusion: 'failure',
            });
            v.jobs.total_count += 1;
        }),
        skipped('job-not-cancelled')
    );
});

test('job-not-cancelled : job macOS failure à 0 étape refusé', () => {
    assert.deepEqual(
        variant((v) => {
            redJob(v).conclusion = 'failure';
        }),
        skipped('job-not-cancelled')
    );
    assert.deepEqual(
        variant((v) => {
            redJob(v).conclusion = 'timed_out';
        }),
        skipped('job-not-cancelled')
    );
});

test('job-started : annotation falsifiée par un job qui a tourné refusée', () => {
    for (const alter of [
        (job) => {
            job.steps = [{}, {}, {}];
            job.runner_name = 'GitHub Actions 1000001439';
        },
        (job) => {
            job.runner_name = 'GitHub Actions 1000001439';
        },
        (job) => {
            job.steps = [{}];
        },
        (job) => {
            job.steps = undefined;
        },
        (job) => {
            job.runner_name = undefined;
        },
    ])
        assert.deepEqual(
            variant((v) => alter(redJob(v))),
            skipped('job-started')
        );
    assert.deepEqual(
        variant((v) => {
            redJob(v).runner_name = null;
        }),
        { rerun: true, reason: 'rerun' }
    );
});

test('job-not-macos : job Linux annulé sans machine refusé', () => {
    for (const labels of [['ubuntu-latest'], ['ubuntu-24.04'], [], undefined])
        assert.deepEqual(
            variant((v) => {
                redJob(v).labels = labels;
            }),
            skipped('job-not-macos'),
            String(labels)
        );
});

// M5 : un runner macOS hébergé porte un libellé qui COMMENCE par `macos-`.
// Un libellé proche (sans tiret, auto-hébergé, préfixé, autre casse) n'en est
// pas un ; les profils hébergés, eux, gardent la relance.
test('job-not-macos (M5) : libellés proches refusés, profils hébergés gardés', () => {
    for (const [label, decision] of [
        ['macos', skipped('job-not-macos')],
        ['self-hosted-macos', skipped('job-not-macos')],
        ['xmacos-15', skipped('job-not-macos')],
        ['macOS', skipped('job-not-macos')],
        ['macos-15', { rerun: true, reason: 'rerun' }],
        ['macos-26', { rerun: true, reason: 'rerun' }],
        ['macos-latest', { rerun: true, reason: 'rerun' }],
        ['macos-15-xlarge', { rerun: true, reason: 'rerun' }],
    ])
        assert.deepEqual(
            variant((v) => {
                redJob(v).labels = [label];
            }),
            decision,
            label
        );
});

test('annotation : texte, niveau et unicité exacts', () => {
    const withAnnotations = (list) =>
        variant((v) => {
            v.annotations[redJob(v).id] = list;
        });
    const failure = (message) => ({ annotation_level: 'failure', message });
    const notice = (message) => ({ annotation_level: 'notice', message });
    for (const list of [
        [failure(MEASURED_NOT_ACQUIRED.replace('hosted', 'self-hosted'))],
        [failure(MEASURED_NOT_ACQUIRED + ' ')],
        [failure(MEASURED_NOT_ACQUIRED.toUpperCase())],
        [failure(MEASURED_NOT_ACQUIRED.slice(0, 40))],
        [notice(MEASURED_NOT_ACQUIRED), notice(CAPACITY)],
        [notice(CAPACITY)],
        [
            failure(
                'Canceling since a higher priority waiting request for CI-<groupe> exists'
            ),
            notice(CAPACITY),
        ],
        [
            failure(MEASURED_NOT_ACQUIRED),
            failure('The operation was canceled.'),
        ],
        [],
        undefined,
    ])
        assert.deepEqual(
            withAnnotations(list),
            skipped('annotation'),
            JSON.stringify(list)
        );
    assert.deepEqual(
        withAnnotations([failure(MEASURED_NOT_ACQUIRED), notice(CAPACITY)]),
        { rerun: true, reason: 'rerun' }
    );
});

test('C-6 superseded : run plus récent, run absent ou branche vide refusés ; tri par id', () => {
    const runs = (v, ids) => {
        v.branchRuns = {
            workflow_runs: ids.map((id) => ({
                id,
                head_repository: { full_name: FIXTURE.repository },
            })),
        };
    };
    for (const alter of [
        (v) => runs(v, [v.run.id + 1, v.run.id]),
        // L'ordre de l'API ne fait pas foi : la clé de tri est l'id.
        (v) => runs(v, [v.run.id, v.run.id + 1]),
        (v) => runs(v, [v.run.id - 1]),
        (v) => runs(v, []),
        (v) => {
            v.branchRuns = undefined;
        },
        (v) => {
            v.run.head_branch = '';
        },
        (v) => {
            v.run.head_branch = undefined;
        },
    ])
        assert.deepEqual(variant(alter), skipped('superseded'));
    assert.deepEqual(
        variant((v) => runs(v, [v.run.id - 2, v.run.id, v.run.id - 1])),
        { rerun: true, reason: 'rerun' }
    );
});

test('C-6 (B-4) : seuls les runs de ce dépôt supplantent ; une bifurcation homonyme, non', () => {
    // Cas réel anonymisé : run relancé, liste de branche réelle avec trois
    // runs de bifurcations plus récents.
    const [real] = byOrigin('B4');
    assert.ok(real?.fork_runs.every(([id]) => id > real.run.id));
    assert.deepEqual(decideRerun(input(real)), {
        rerun: true,
        reason: 'rerun',
    });
    const runs = (v, list) => {
        v.branchRuns = {
            workflow_runs: list.map(([id, full_name]) => ({
                id,
                head_repository:
                    full_name === undefined ? undefined : { full_name },
            })),
        };
    };
    const own = FIXTURE.repository;
    for (const [label, list, decision] of [
        [
            'bifurcation plus récente',
            (id) => [
                [id + 1, 'fork/repo'],
                [id, own],
            ],
            true,
        ],
        [
            'dépôt de tête absent',
            (id) => [
                [id + 1, undefined],
                [id, own],
            ],
            true,
        ],
        [
            'dépôt de tête nul',
            (id) => [
                [id + 1, null],
                [id, own],
            ],
            true,
        ],
        [
            'bifurcation et run du dépôt plus récents',
            (id) => [
                [id + 1, 'fork/repo'],
                [id + 2, own],
                [id, own],
            ],
            false,
        ],
        [
            'seulement la bifurcation',
            (id) => [
                [id + 1, 'fork/repo'],
                [id, 'fork/repo'],
            ],
            false,
        ],
    ])
        assert.deepEqual(
            variant((v) => runs(v, list(v.run.id))),
            decision ? { rerun: true, reason: 'rerun' } : skipped('superseded'),
            label
        );
});

// ─── CLI ────────────────────────────────────────────────────────────────────

/** Écrit un cas sous la forme exacte du shell `collect`. */
function writeShellInput(directory, entry) {
    const value = input(entry);
    mkdirSync(join(directory, 'annotations'), { recursive: true });
    writeFileSync(join(directory, 'run.json'), JSON.stringify(value.run));
    writeFileSync(join(directory, 'jobs.json'), JSON.stringify(value.jobs));
    writeFileSync(
        join(directory, 'branch-runs.json'),
        JSON.stringify(value.branchRuns)
    );
    for (const job of value.jobs.jobs)
        if (job.conclusion === 'cancelled')
            writeFileSync(
                join(directory, 'annotations', `${job.id}.json`),
                JSON.stringify(value.annotations[job.id] ?? [])
            );
    return value;
}

const OUTPUT_LINE = /^(decision=(rerun|skip)|reason=[a-z-]+)$/;

test('CLI seule, sans node_modules : décide rerun et skip, deux lignes constantes', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'macos-rerun-cli-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    // Le module seul, hors du dépôt : il ne peut importer que `node:`.
    const alone = join(root, 'macos-runner-rerun.mjs');
    copyFileSync(
        fileURLToPath(new URL('./macos-runner-rerun.mjs', import.meta.url)),
        alone
    );
    const skipCase = FIXTURE.cases.find(
        (c) => c.expected.reason === 'job-not-cancelled'
    );
    for (const [name, entry, decision] of [
        ['rerun', BASE, 'decision=rerun\nreason=rerun\n'],
        [
            'skip',
            skipCase,
            `decision=skip\nreason=${skipCase.expected.reason}\n`,
        ],
    ]) {
        const directory = join(root, name);
        writeShellInput(directory, entry);
        const result = spawnSync(
            process.execPath,
            [alone, 'decide', directory],
            {
                cwd: root,
                encoding: 'utf8',
                env: {
                    PATH: process.env.PATH,
                    GITHUB_REPOSITORY: FIXTURE.repository,
                },
            }
        );
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout, decision);
        const lines = result.stdout.trimEnd().split('\n');
        assert.equal(lines.length, 2);
        for (const line of lines) assert.match(line, OUTPUT_LINE);
        assert.ok(REASONS.includes(lines[1].slice('reason='.length)));
    }
});

test('CLI : fichier manquant, dossier ou dépôt absents → sortie 1, rien sur stdout', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'macos-rerun-cli-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const directory = join(root, 'case');
    const value = writeShellInput(directory, BASE);
    const capture = () => {
        const out = [];
        const err = [];
        return {
            out: { write: (text) => out.push(text) },
            err: { write: (text) => err.push(text) },
            text: () => out.join(''),
            errors: () => err.join(''),
        };
    };
    const env = { GITHUB_REPOSITORY: FIXTURE.repository };
    const ok = capture();
    assert.equal(cli(['decide', directory], env, ok.out, ok.err), 0);
    assert.equal(ok.text(), 'decision=rerun\nreason=rerun\n');
    // Le fichier d'annotations du job macOS annulé disparaît : erreur, pas « skip ».
    rmSync(join(directory, 'annotations', `${redJob(value).id}.json`));
    assert.throws(() => readDecisionInput(directory), /ENOENT/);
    for (const [argv, environment] of [
        [['decide', directory], env],
        [['decide', join(root, 'absent')], env],
        [['decide'], env],
        [['decide', directory, 'extra'], env],
        [['other', directory], env],
        [['decide', directory], {}],
    ]) {
        const io = capture();
        assert.equal(cli(argv, environment, io.out, io.err), 1, argv.join(' '));
        assert.equal(io.text(), '');
        assert.notEqual(io.errors(), '');
    }
    // Pur : sans annotations pour ce job, la décision est `annotation`.
    assert.deepEqual(
        decideRerun({ ...value, annotations: {} }),
        skipped('annotation')
    );
});

test('lecture : un identifiant de job non numérique lève avant toute lecture d’annotation', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'macos-rerun-cli-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const value = writeShellInput(root, BASE);
    redJob(value).id = '../run';
    writeFileSync(join(root, 'jobs.json'), JSON.stringify(value.jobs));
    assert.throws(
        () => readDecisionInput(root),
        /identifiant de job illisible/
    );
});
