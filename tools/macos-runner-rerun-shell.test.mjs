// Vrai shell des étapes du workflow de relance (lot DP-1) : le script de
// chaque étape est lu dans le VRAI fichier et exécuté par bash, avec un
// `gh` factice placé dans PATH. Les formes fautives du même workflow sont
// dans check-workflow-privileges-rerun.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    chmodSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml } from 'yaml';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const real = () =>
    parseYaml(
        readFileSync(
            join(ROOT, '.github', 'workflows', 'macos-runner-rerun.yml'),
            'utf8'
        )
    );

// ─── Vrai shell des étapes, avec un faux `gh` dans PATH ─────────────────────

const RUN_ID = '4242';
const REPO = 'owner/repo';
const API = `repos/${REPO}`;

/**
 * Exécute le VRAI script d'une étape du VRAI workflow, comme le fait GitHub
 * (`bash --noprofile --norc -eo pipefail`), avec un `gh` factice qui
 * journalise ses arguments et rend les réponses données (absente = échec).
 * Le faux `gh` imite `gh api` (gh 2.97.0, `gh api --help`) là où le script en
 * dépend : `-f` envoie la chaîne telle quelle ; `-F` lit le fichier nommé par
 * une valeur `@<chemin>` (il le note dans `requests[].reads`, sans le lire)
 * et remplace `{owner}`, `{repo}`, `{branch}` ; le corps de la réponse sort
 * sans saut de ligne final, et `--silent` le tait.
 * Une liste `workflow_runs` suit la pagination de l'API, mesurée le
 * 2026-12-07 sur `GET …/actions/workflows/ci.yml/runs?branch=…` : 30 runs
 * sans `per_page`, 100 au plus (101 et 200 rendent 100), les plus récents
 * d'abord, `total_count` compté sur toutes les pages. Sa réponse est donc
 * donnée en entier, indexée sans `per_page` : c'est le faux `gh` qui coupe la
 * page. Un `per_page` illisible ou répété n'est pas imité : échec.
 */
function runStep(t, jobId, stepId, responses, env = {}, cwd = ROOT) {
    const root = mkdtempSync(join(tmpdir(), 'macos-rerun-shell-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const bin = join(root, 'bin');
    const gh = join(bin, 'gh');
    mkdirSync(bin);
    writeFileSync(
        gh,
        `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.GH_TEST_LOG, JSON.stringify(args) + '\\n');
const responses = JSON.parse(fs.readFileSync(process.env.GH_TEST_STATE, 'utf8'));
let method = 'GET';
let path = '';
let silent = false;
const sent = [];
const reads = [];
for (let i = 1; i < args.length; i++) {
  if (args[i] === '-X') method = args[++i];
  else if (args[i] === '--silent') silent = true;
  else if (args[i] === '-f' || args[i] === '-F') {
    const typed = args[i] === '-F';
    const field = args[++i];
    const key = field.slice(0, field.indexOf('='));
    let value = field.slice(field.indexOf('=') + 1);
    if (typed && value.startsWith('@')) {
      reads.push(value.slice(1));
      value = '<contenu de ' + value.slice(1) + '>';
    } else if (typed && /^[{](owner|repo|branch)[}]$/.test(value))
      value = '<' + value + ' du dépôt courant>';
    sent.push(key + '=' + value);
  } else if (!path) path = args[i];
}
fs.appendFileSync(process.env.GH_TEST_REQUESTS, JSON.stringify({ method, path, sent, reads }) + '\\n');
const page = sent.filter((field) => field.startsWith('per_page='));
const fields = sent.filter((field) => !field.startsWith('per_page='));
const key = method + ' ' + path + (fields.length ? ' ' + fields.join('&') : '');
if (args[0] !== 'api' || !(key in responses)) { console.error('gh factice : ' + key); process.exit(1); }
let body = responses[key];
if (Array.isArray(body?.workflow_runs)) {
  const asked = page.length ? page[0].slice('per_page='.length) : '30';
  if (page.length > 1 || !/^[1-9][0-9]*$/.test(asked)) { console.error('gh factice : per_page non imité ' + page.join('&')); process.exit(1); }
  const runs = [...body.workflow_runs].sort((a, b) => b.id - a.id);
  body = { ...body, total_count: runs.length, workflow_runs: runs.slice(0, Math.min(Number(asked), 100)) };
}
if (!silent) process.stdout.write(JSON.stringify(body));
`
    );
    chmodSync(gh, 0o755);
    const state = join(root, 'responses.json');
    const log = join(root, 'gh.log');
    const requestLog = join(root, 'gh-requests.log');
    writeFileSync(state, JSON.stringify(responses));
    writeFileSync(log, '');
    writeFileSync(requestLog, '');
    const output = join(root, 'github-output');
    writeFileSync(output, '');
    const step = real().jobs[jobId].steps.find((s) => s.id === stepId);
    assert.equal(step.shell, 'bash');
    const result = spawnSync(
        '/bin/bash',
        ['--noprofile', '--norc', '-eo', 'pipefail', '-c', step.run],
        {
            cwd,
            encoding: 'utf8',
            env: {
                PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`,
                GH_TEST_STATE: state,
                GH_TEST_LOG: log,
                GH_TEST_REQUESTS: requestLog,
                RUNNER_TEMP: root,
                GITHUB_OUTPUT: output,
                GITHUB_REPOSITORY: REPO,
                RUN_ID,
                ...env,
            },
        }
    );
    const lines = (file) =>
        readFileSync(file, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map((line) => JSON.parse(line));
    return {
        ...result,
        calls: lines(log),
        requests: lines(requestLog),
        root,
        output: readFileSync(output, 'utf8'),
    };
}

const posts = (calls) => calls.filter((args) => args.includes('POST'));
const runResponse = (attempt, branch = 'branche-01') => ({
    [`GET ${API}/actions/runs/${RUN_ID}`]: {
        id: Number(RUN_ID),
        run_attempt: attempt,
        head_branch: branch,
    },
});
// Runs de ci.yml de CE dépôt sur la branche (forme REST : `head_repository`).
const own = (id) => ({ id, head_repository: { full_name: REPO } });
// Run d'une PR de bifurcation de même nom de branche.
const fork = (id) => ({ id, head_repository: { full_name: 'fork-01/repo' } });
// Liste de branche donnée EN ENTIER, sans `per_page` : le faux `gh` en coupe
// la page comme l'API.
const branchList = (runs, branch = 'branche-01') => ({
    [`GET ${API}/actions/workflows/ci.yml/runs branch=${branch}`]: {
        total_count: runs.length,
        workflow_runs: runs,
    },
});
const branchResponse = (ids, branch) => branchList(ids.map(own), branch);
const POST_KEY = `POST ${API}/actions/runs/${RUN_ID}/rerun-failed-jobs`;
const JOBS_KEY = `GET ${API}/actions/runs/${RUN_ID}/attempts/1/jobs?per_page=100`;

test('rerun : tentative 1, run le plus récent → exactement un POST rerun-failed-jobs', (t) => {
    const result = runStep(t, 'rerun', 'rerun', {
        ...runResponse(1),
        ...branchResponse([Number(RUN_ID) - 5, Number(RUN_ID)]),
        [POST_KEY]: {},
    });
    assert.equal(result.status, 0, result.stderr);
    // B-5 : le corps de la réponse au POST (`{}`, sans saut de ligne) ne doit
    // pas coller au marqueur : la ligne `MACOS_RERUN_REQUESTED` est seule.
    assert.equal(result.stdout, `MACOS_RERUN_REQUESTED run=${RUN_ID}\n`);
    assert.deepEqual(posts(result.calls), [
        [
            'api',
            '-X',
            'POST',
            `${API}/actions/runs/${RUN_ID}/rerun-failed-jobs`,
            '--silent',
        ],
    ]);
});

test('rerun : tentative 2 relue → aucun POST, MACOS_RERUN_SKIPPED', (t) => {
    const result = runStep(t, 'rerun', 'rerun', {
        ...runResponse(2),
        ...branchResponse([Number(RUN_ID)]),
        [POST_KEY]: {},
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(posts(result.calls), []);
    assert.equal(result.calls.length, 1);
    assert.match(result.stdout, /MACOS_RERUN_SKIPPED run=4242 reason=attempt/);
});

test('rerun (A2) : run supplanté relu au moment d’écrire → aucun POST', (t) => {
    for (const [ids, branch] of [
        [[Number(RUN_ID), Number(RUN_ID) + 1], 'branche-01'],
        [[], 'branche-01'],
        [[Number(RUN_ID)], ''],
    ]) {
        const result = runStep(t, 'rerun', 'rerun', {
            ...runResponse(1, branch),
            ...branchResponse(ids, branch),
            [POST_KEY]: {},
        });
        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(posts(result.calls), [], JSON.stringify(ids));
        assert.match(
            result.stdout,
            /MACOS_RERUN_SKIPPED run=4242 reason=superseded/
        );
    }
});

// M2 : une tentative illisible ou absente fait sauter la relance. Sous
// `test "$attempt" -gt 1`, `null` ou `deux` rendraient une erreur de `test`
// dans le `if`, que `set -e` n'arrête pas : le POST partirait.
test('rerun (M2) : tentative illisible ou absente → relance sautée, aucun POST', (t) => {
    for (const attempt of [undefined, null, 'deux', '', 0, '1a']) {
        const run = { id: Number(RUN_ID), head_branch: 'branche-01' };
        if (attempt !== undefined) run.run_attempt = attempt;
        const result = runStep(t, 'rerun', 'rerun', {
            [`GET ${API}/actions/runs/${RUN_ID}`]: run,
            ...branchResponse([Number(RUN_ID)]),
            [POST_KEY]: {},
        });
        assert.deepEqual(posts(result.calls), [], String(attempt));
        assert.equal(result.status, 0, result.stderr);
        assert.equal(
            result.stdout,
            `MACOS_RERUN_SKIPPED run=${RUN_ID} reason=attempt\n`,
            String(attempt)
        );
    }
});

// B-4 : la liste `?branch=` rend aussi les runs des PR de bifurcations de
// même nom de branche ; ils ne supplantent pas le run de ce dépôt.
test('rerun (B-4) : un run plus récent d’une bifurcation de même branche ne supplante pas', (t) => {
    const id = Number(RUN_ID);
    for (const [runs, requested] of [
        [[fork(id + 1), own(id)], true],
        [[{ id: id + 1, head_repository: null }, own(id)], true],
        [[fork(id + 1), own(id + 2), own(id)], false],
        [[fork(id + 1)], false],
    ]) {
        const result = runStep(t, 'rerun', 'rerun', {
            ...runResponse(1),
            ...branchList(runs),
            [POST_KEY]: {},
        });
        const label = JSON.stringify(runs);
        assert.equal(posts(result.calls).length, requested ? 1 : 0, label);
        assert.equal(result.status, 0, result.stderr);
        assert.equal(
            result.stdout,
            requested
                ? `MACOS_RERUN_REQUESTED run=${RUN_ID}\n`
                : `MACOS_RERUN_SKIPPED run=${RUN_ID} reason=superseded\n`,
            label
        );
    }
});

// Sonde de branche hostile (plan A ; 8 noms du relecteur B, tous valides pour
// `git check-ref-format --branch`). Le nom de branche est une donnée de la PR :
// il passe à `gh` par `-f`, comme UNE chaîne, sans être lu comme un chemin.
// Sous `-F`, `@/etc/passwd` ferait lire ce fichier par gh et l'enverrait à
// l'API (`gh api --help` : « if the value starts with @ … read »).
const HOSTILE_BRANCHES = [
    '$(touch${IFS}PWN1)',
    '`touch${IFS}PWN2`',
    'x";touch${IFS}PWN3;"',
    '@/etc/passwd',
    'a&per_page=1&event=push',
    "';touch${IFS}PWN4;'",
    '$GH_TOKEN',
    'feat/$(id)',
];
const TOKEN = 'JETON-FACTICE-DE-TEST';

test('collect et rerun : branche hostile transmise par -f, telle quelle, sans lecture de fichier ni injection', (t) => {
    for (const branch of HOSTILE_BRANCHES) {
        const run = { id: Number(RUN_ID), run_attempt: 1, head_branch: branch };
        for (const [jobId, stepId, extra, post] of [
            [
                'decide',
                'collect',
                { [JOBS_KEY]: { total_count: 0, jobs: [] } },
                0,
            ],
            ['rerun', 'rerun', { [POST_KEY]: {} }, 1],
        ]) {
            const cwd = mkdtempSync(join(tmpdir(), 'macos-rerun-cwd-'));
            t.after(() => rmSync(cwd, { recursive: true, force: true }));
            const result = runStep(
                t,
                jobId,
                stepId,
                {
                    [`GET ${API}/actions/runs/${RUN_ID}`]: run,
                    ...branchResponse([Number(RUN_ID)], branch),
                    ...extra,
                },
                { GH_TOKEN: TOKEN },
                cwd
            );
            const label = `${stepId} ${branch}`;
            // La cause portée par `-f` : gh ne lit aucun fichier nommé par la
            // branche, et l'API reçoit la chaîne telle quelle.
            assert.deepEqual(
                result.requests.flatMap((request) => request.reads),
                [],
                `${label} : gh lirait un fichier`
            );
            const listing = result.requests.filter((request) =>
                request.path.endsWith('/actions/workflows/ci.yml/runs')
            );
            assert.deepEqual(
                listing.map((request) => request.sent),
                [[`branch=${branch}`, 'per_page=100']],
                label
            );
            const argv = result.calls.find((args) =>
                args.includes(`branch=${branch}`)
            );
            // Épingle de `-f` : elle tombe la première sous `-F`, dès la
            // première branche (sans `@`) ; son message nomme donc la cause.
            assert.equal(
                argv[argv.indexOf(`branch=${branch}`) - 1],
                '-f',
                `${label} : gh -F lirait un fichier désigné par la branche`
            );
            assert.equal(result.status, 0, `${label}\n${result.stderr}`);
            assert.equal(posts(result.calls).length, post, label);
            assert.ok(!JSON.stringify(result.calls).includes(TOKEN), label);
            for (const directory of [cwd, result.root])
                assert.deepEqual(
                    readdirSync(directory).filter((f) => f.startsWith('PWN')),
                    [],
                    label
                );
        }
    }
});

test('rerun : RUN_ID non numérique ou vide → échec sans aucun appel', (t) => {
    for (const value of ['1; touch injected', '', '0', '12a']) {
        const result = runStep(
            t,
            'rerun',
            'rerun',
            {
                ...runResponse(1),
                ...branchResponse([Number(RUN_ID)]),
                [POST_KEY]: {},
            },
            { RUN_ID: value }
        );
        assert.notEqual(result.status, 0, value);
        assert.deepEqual(result.calls, [], value);
        assert.equal(existsSync(join(ROOT, 'injected')), false);
    }
});

test('rerun : une lecture en échec → échec sans POST', (t) => {
    for (const responses of [
        { ...branchResponse([Number(RUN_ID)]), [POST_KEY]: {} },
        { ...runResponse(1), [POST_KEY]: {} },
    ]) {
        const result = runStep(t, 'rerun', 'rerun', responses);
        assert.notEqual(result.status, 0);
        assert.deepEqual(posts(result.calls), []);
    }
});

const annotationsKey = (id) =>
    `GET ${API}/check-runs/${id}/annotations?per_page=100`;

// Run CI rouge dont le seul job non vert est un macOS « not acquired » : la
// décision ne dépend plus que de la liste de branche, à ajouter.
const notAcquired = () => ({
    [`GET ${API}/actions/runs/${RUN_ID}`]: {
        id: Number(RUN_ID),
        name: 'CI',
        path: '.github/workflows/ci.yml',
        status: 'completed',
        conclusion: 'failure',
        event: 'pull_request',
        run_attempt: 1,
        head_branch: 'branche-01',
        head_repository: { full_name: REPO },
    },
    [JOBS_KEY]: {
        total_count: 3,
        jobs: [
            {
                id: 11,
                status: 'completed',
                conclusion: 'success',
                labels: ['ubuntu-latest'],
                steps: [{}],
                runner_name: 'r',
            },
            {
                id: 12,
                status: 'completed',
                conclusion: 'cancelled',
                labels: ['macos-15'],
                steps: [],
                runner_name: '',
            },
            {
                id: 13,
                status: 'completed',
                conclusion: 'skipped',
                labels: [],
                steps: [],
                runner_name: null,
            },
        ],
    },
    [annotationsKey(12)]: [
        {
            annotation_level: 'failure',
            message:
                'The job was not acquired by Runner of type hosted even after multiple attempts',
        },
    ],
});

/** Vrai script de `decide`, sur ce que `collect` a écrit sous `root`. */
function decideStep(root) {
    return spawnSync(
        '/bin/bash',
        [
            '--noprofile',
            '--norc',
            '-eo',
            'pipefail',
            '-c',
            real().jobs.decide.steps[4].run,
        ],
        {
            cwd: ROOT,
            encoding: 'utf8',
            env: {
                PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
                RUNNER_TEMP: root,
                GITHUB_OUTPUT: join(root, 'decide-output'),
                GITHUB_REPOSITORY: REPO,
            },
        }
    );
}

test('collect puis decide : annotations des seuls jobs annulés, deux lignes de sortie', (t) => {
    const collected = runStep(t, 'decide', 'collect', {
        ...notAcquired(),
        ...branchResponse([Number(RUN_ID)]),
    });
    assert.equal(collected.status, 0, collected.stderr);
    assert.deepEqual(
        collected.calls.map(
            (args) => args.filter((a) => a.startsWith('repos/'))[0]
        ),
        [
            `${API}/actions/runs/${RUN_ID}`,
            `${API}/actions/runs/${RUN_ID}/attempts/1/jobs?per_page=100`,
            `${API}/check-runs/12/annotations?per_page=100`,
            `${API}/actions/workflows/ci.yml/runs`,
        ]
    );
    const directory = join(collected.root, 'macos-rerun');
    assert.deepEqual(readdirSync(join(directory, 'annotations')), ['12.json']);
    // La décision lit ce que collect a écrit, avec le vrai script de decide.
    const decided = decideStep(collected.root);
    assert.equal(decided.status, 0, decided.stderr);
    assert.equal(decided.stdout, 'decision=rerun\nreason=rerun\n');
    assert.equal(
        readFileSync(join(collected.root, 'decide-output'), 'utf8'),
        'decision=rerun\nreason=rerun\n'
    );
});

// P2 : la liste de branche est lue sur une page de 100 runs (`per_page=100`,
// le maximum de l'API). `n` runs de bifurcations plus récents que le run de
// ce dépôt le placent en position n + 1 de la liste : 21 dépassent l'ancienne
// page de 20, 99 le défaut de 30 sans `per_page`. Le run est quand même
// trouvé par `decide` et relancé par `rerun`.
const behindForks = (n) => [
    own(Number(RUN_ID)),
    ...Array.from({ length: n }, (_, index) =>
        fork(Number(RUN_ID) + 1 + index)
    ),
];
/** Vrai collect puis vrai decide, puis vrai rerun, sur la même liste. */
function collectDecideRerun(t, runs) {
    const collected = runStep(t, 'decide', 'collect', {
        ...notAcquired(),
        ...branchList(runs),
    });
    assert.equal(collected.status, 0, collected.stderr);
    const decided = decideStep(collected.root);
    assert.equal(decided.status, 0, decided.stderr);
    const rerun = runStep(t, 'rerun', 'rerun', {
        ...runResponse(1),
        ...branchList(runs),
        [POST_KEY]: {},
    });
    assert.equal(rerun.status, 0, rerun.stderr);
    return { decided: decided.stdout, rerun };
}

test('collect, decide et rerun (P2) : 21 ou 99 runs de bifurcations plus récents → run trouvé et relancé', (t) => {
    for (const n of [21, 99]) {
        const { decided, rerun } = collectDecideRerun(t, behindForks(n));
        assert.equal(
            decided,
            'decision=rerun\nreason=rerun\n',
            `${n} : decide`
        );
        assert.equal(posts(rerun.calls).length, 1, `${n} : rerun`);
        assert.equal(
            rerun.stdout,
            `MACOS_RERUN_REQUESTED run=${RUN_ID}\n`,
            `${n} : rerun`
        );
    }
});

// Borne restante, écrite dans l'en-tête du module : au-delà de 100 runs de
// bifurcations plus récents, le run sort de la page et n'est pas relancé
// (relance à la main). Ce cas prouve aussi que le faux `gh` coupe la page.
test('collect, decide et rerun (P2, borne) : 100 runs de bifurcations plus récents → run hors page, pas de relance', (t) => {
    const { decided, rerun } = collectDecideRerun(t, behindForks(100));
    assert.equal(decided, 'decision=skip\nreason=superseded\n');
    assert.deepEqual(posts(rerun.calls), []);
    assert.equal(
        rerun.stdout,
        `MACOS_RERUN_SKIPPED run=${RUN_ID} reason=superseded\n`
    );
});

test('collect : identifiant de job ou RUN_ID non numériques → arrêt', (t) => {
    const responses = {
        [`GET ${API}/actions/runs/${RUN_ID}`]: { id: 1, head_branch: '' },
        [JOBS_KEY]: {
            total_count: 1,
            jobs: [{ id: '12; touch injected', conclusion: 'cancelled' }],
        },
    };
    const result = runStep(t, 'decide', 'collect', responses);
    assert.notEqual(result.status, 0);
    assert.equal(
        result.calls.filter((args) =>
            args.some((a) => a.includes('check-runs'))
        ).length,
        0
    );
    const invalid = runStep(t, 'decide', 'collect', responses, { RUN_ID: '' });
    assert.notEqual(invalid.status, 0);
    assert.deepEqual(invalid.calls, []);
    assert.equal(existsSync(join(ROOT, 'injected')), false);
});

test('collect : branche vide → liste vide écrite, sans lecture de branche', (t) => {
    const result = runStep(t, 'decide', 'collect', {
        [`GET ${API}/actions/runs/${RUN_ID}`]: { id: 1, head_branch: '' },
        [JOBS_KEY]: { total_count: 0, jobs: [] },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.calls.length, 2);
    assert.deepEqual(
        JSON.parse(
            readFileSync(
                join(result.root, 'macos-rerun', 'branch-runs.json'),
                'utf8'
            )
        ),
        { total_count: 0, workflow_runs: [] }
    );
});
