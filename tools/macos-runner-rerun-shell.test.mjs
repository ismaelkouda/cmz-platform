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
 */
function runStep(t, jobId, stepId, responses, env = {}) {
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
const fields = [];
let path = '';
for (let i = 1; i < args.length; i++) {
  if (args[i] === '-X') method = args[++i];
  else if (args[i] === '-f' || args[i] === '-F') fields.push(args[++i]);
  else if (!path) path = args[i];
}
const key = method + ' ' + path + (fields.length ? ' ' + fields.join('&') : '');
if (args[0] !== 'api' || !(key in responses)) { console.error('gh factice : ' + key); process.exit(1); }
process.stdout.write(JSON.stringify(responses[key]) + '\\n');
`
    );
    chmodSync(gh, 0o755);
    const state = join(root, 'responses.json');
    const log = join(root, 'gh.log');
    writeFileSync(state, JSON.stringify(responses));
    writeFileSync(log, '');
    const output = join(root, 'github-output');
    writeFileSync(output, '');
    const step = real().jobs[jobId].steps.find((s) => s.id === stepId);
    assert.equal(step.shell, 'bash');
    const result = spawnSync(
        '/bin/bash',
        ['--noprofile', '--norc', '-eo', 'pipefail', '-c', step.run],
        {
            cwd: ROOT,
            encoding: 'utf8',
            env: {
                PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`,
                GH_TEST_STATE: state,
                GH_TEST_LOG: log,
                RUNNER_TEMP: root,
                GITHUB_OUTPUT: output,
                GITHUB_REPOSITORY: REPO,
                RUN_ID,
                ...env,
            },
        }
    );
    const calls = readFileSync(log, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    return { ...result, calls, root, output: readFileSync(output, 'utf8') };
}

const posts = (calls) => calls.filter((args) => args.includes('POST'));
const runResponse = (attempt, branch = 'branche-01') => ({
    [`GET ${API}/actions/runs/${RUN_ID}`]: {
        id: Number(RUN_ID),
        run_attempt: attempt,
        head_branch: branch,
    },
});
const branchResponse = (ids, branch = 'branche-01') => ({
    [`GET ${API}/actions/workflows/ci.yml/runs branch=${branch}&per_page=20`]: {
        total_count: ids.length,
        workflow_runs: ids.map((id) => ({ id })),
    },
});
const POST_KEY = `POST ${API}/actions/runs/${RUN_ID}/rerun-failed-jobs`;

test('rerun : tentative 1, run le plus récent → exactement un POST rerun-failed-jobs', (t) => {
    const result = runStep(t, 'rerun', 'rerun', {
        ...runResponse(1),
        ...branchResponse([Number(RUN_ID) - 5, Number(RUN_ID)]),
        [POST_KEY]: {},
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(posts(result.calls), [
        [
            'api',
            '-X',
            'POST',
            `${API}/actions/runs/${RUN_ID}/rerun-failed-jobs`,
        ],
    ]);
    assert.match(
        result.stdout,
        new RegExp(`^MACOS_RERUN_REQUESTED run=${RUN_ID}$`, 'm')
    );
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

const JOBS_KEY = `GET ${API}/actions/runs/${RUN_ID}/attempts/1/jobs?per_page=100`;
const annotationsKey = (id) =>
    `GET ${API}/check-runs/${id}/annotations?per_page=100`;

test('collect puis decide : annotations des seuls jobs annulés, deux lignes de sortie', (t) => {
    const jobs = {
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
    };
    const responses = {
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
        [JOBS_KEY]: jobs,
        [annotationsKey(12)]: [
            {
                annotation_level: 'failure',
                message:
                    'The job was not acquired by Runner of type hosted even after multiple attempts',
            },
        ],
        ...branchResponse([Number(RUN_ID)]),
    };
    const collected = runStep(t, 'decide', 'collect', responses);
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
    const decided = spawnSync(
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
                RUNNER_TEMP: collected.root,
                GITHUB_OUTPUT: join(collected.root, 'decide-output'),
                GITHUB_REPOSITORY: REPO,
            },
        }
    );
    assert.equal(decided.status, 0, decided.stderr);
    assert.equal(decided.stdout, 'decision=rerun\nreason=rerun\n');
    assert.equal(
        readFileSync(join(collected.root, 'decide-output'), 'utf8'),
        'decision=rerun\nreason=rerun\n'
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
