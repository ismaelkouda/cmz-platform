// NGINX-FRAICHEUR, consommateur du suivi : lecture de l'état (données jamais
// interprétées), titre et corps, puis la VRAIE CLI de bout en bout contre un
// faux serveur de l'API GitHub, pour chaque état du contrôle (0 à 3, code
// absent, valeurs hostiles), avec le rejeu des six changements d'empreinte.
// Le processus de la CLI est lancé tel quel ; un module préchargé (`--import`)
// redirige seulement `https://api.github.com` vers le faux serveur. Importé
// par check-workflow-privileges.test.mjs.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { checkNginxDigest } from './generator-platform/check-nginx-digest.mjs';
import { FOLLOWUP_AUTHOR } from './issue-followup.mjs';
import {
    NGINX_FOLLOWUP_LABEL,
    NGINX_FOLLOWUP_TITLE,
    nginxFollowupBody,
    nginxFollowupState,
    redactToken,
} from './nginx-digest-followup.mjs';

const CLI = fileURLToPath(
    new URL('./nginx-digest-followup.mjs', import.meta.url)
);
// Faux jeton : chaîne unique sans aucun format de secret (gitleaks).
const TOKEN = 'faux_jeton_de_test_nginx_followup';
const RUN = {
    GITHUB_REPOSITORY: 'proprio/depot',
    GITHUB_RUN_ID: '123',
    GITHUB_RUN_ATTEMPT: '2',
};
const STALE =
    /Dependabot n'a proposé aucune PR depuis 40 h : vérifier son journal/;

test('état : codes 0 à 3, code absent et valeurs hostiles, sans jamais fermer à tort', () => {
    // Événement planifié par défaut ; `undefined` est passé tel quel.
    const state = (CODE, ...event) =>
        nginxFollowupState({
            CODE,
            GITHUB_EVENT_NAME: event.length ? event[0] : 'schedule',
        });
    assert.deepEqual(state('0'), { intent: 'close' });
    for (const event of ['workflow_dispatch', 'push', '', undefined])
        assert.equal(state('0', event).intent, 'none', String(event));
    assert.deepEqual(state('3'), {
        intent: 'none',
        reason: 'code 3 : en attente de Dependabot',
    });
    assert.deepEqual(state('1'), { intent: 'open', stale: true });
    assert.deepEqual(state('2'), {
        intent: 'open',
        stale: false,
        detail: 'code 2',
    });
    for (const absent of ['', undefined])
        assert.deepEqual(state(absent), {
            intent: 'open',
            stale: false,
            detail: 'code absent',
        });
    // Toute autre forme est une vérification impossible : jamais « à jour ».
    for (const hostile of [
        '0 ',
        ' 0',
        '00',
        '0\n',
        '01',
        '-0',
        '+0',
        '3 ',
        '1;',
        '4',
        'true',
        '$(touch x)',
        '`id`',
        '${{ 0 }}',
    ])
        assert.deepEqual(state(hostile), {
            intent: 'open',
            stale: false,
            detail: 'code invalide',
        });
});

test('corps : durée, cause et run, toute donnée hors forme écartée', () => {
    const body = (extra) =>
        nginxFollowupBody(nginxFollowupState(extra), { ...RUN, ...extra });
    const stale = body({ CODE: '1', SINCE: '40' });
    assert.match(stale, STALE);
    assert.match(stale, /republié il y a 40 h/);
    assert.ok(stale.includes('CMZ_NGINX_DIGEST_STALE'));
    assert.ok(
        stale.includes(
            'Run : https://github.com/proprio/depot/actions/runs/123\nTentative : 2. Cause : '
        )
    );
    assert.ok(stale.endsWith('ni issue ni fermeture.\n'));
    // Durée absente ou hors forme : le texte reste vrai, la donnée n'y passe pas.
    for (const SINCE of [
        '',
        undefined,
        '-1',
        '1.5',
        '01',
        '1234567',
        '4 h',
        '$(id)',
    ])
        assert.match(
            body({ CODE: '1', SINCE }),
            /aucune PR depuis plus de 36 h : vérifier son journal/
        );
    assert.match(body({ CODE: '1', SINCE: '0' }), /depuis 0 h :/);
    assert.match(body({ CODE: '1', SINCE: '999999' }), /depuis 999999 h :/);
    const unverifiable = body({ CODE: '2' });
    assert.ok(unverifiable.includes('CMZ_NGINX_DIGEST_UNVERIFIABLE'));
    assert.match(unverifiable, /n'a pas pu conclure \(code 2\)/);
    assert.match(body({ CODE: '$(id)' }), /\(code invalide\)/);
    assert.ok(!body({ CODE: '$(id)' }).includes('$(id)'));
    for (const [name, value] of [
        ['GITHUB_REPOSITORY', 'a/b/c'],
        ['GITHUB_RUN_ID', '12a'],
        ['GITHUB_RUN_ID', ''],
        ['GITHUB_RUN_ATTEMPT', '0'],
        ['GITHUB_RUN_ATTEMPT', undefined],
    ])
        assert.throws(
            () => body({ CODE: '1', [name]: value }),
            new RegExp(`^Error: suivi : ${name} absent ou illisible$`)
        );
});

// Le job de suivi n'installe rien : le graphe des imports de la CLI, DÉRIVÉ de
// ses sources, ne contient que des modules du dépôt et des modules `node:`.
// La CLI tourne depuis une copie de ce seul graphe, sans node_modules.
test('sans installation : la CLI ne charge que des modules sans dépendance', (t) => {
    const tools = dirname(CLI);
    const files = new Set();
    const external = new Set();
    const visit = (file) => {
        if (files.has(file)) return;
        files.add(file);
        const source = readFileSync(file, 'utf8');
        for (const [, spec] of source.matchAll(
            /(?:\bfrom\s+|^import\s+)'([^']+)'/gm
        ))
            if (spec.startsWith('.')) visit(resolve(dirname(file), spec));
            else if (!spec.startsWith('node:')) external.add(spec);
    };
    visit(CLI);
    assert.deepEqual([...external], []);
    assert.deepEqual([...files].map((file) => relative(tools, file)).sort(), [
        'issue-followup.mjs',
        'nginx-digest-followup.mjs',
        'nginx-relay-constants.mjs',
    ]);
    // Chemin réel : la CLI ne se lance que si argv[1] est son propre chemin.
    const root = realpathSync(
        mkdtempSync(join(tmpdir(), 'nginx-followup-nu-'))
    );
    t.after(() => rmSync(root, { recursive: true, force: true }));
    for (const file of files) {
        const target = join(root, 'tools', relative(tools, file));
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(file, target);
    }
    const result = spawnSync(
        process.execPath,
        [join(root, 'tools', relative(tools, CLI))],
        {
            cwd: root,
            encoding: 'utf8',
            env: { PATH: process.env.PATH, CODE: '3' },
        }
    );
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
        result.stdout,
        'suivi nginx : rien à faire (code 3 : en attente de Dependabot)\n'
    );
    assert.equal(existsSync(join(root, 'node_modules')), false);
});

test('masquage : le jeton est remplacé dans toute ligne affichée', () => {
    const env = { GH_TOKEN: TOKEN };
    assert.equal(redactToken(`a ${TOKEN} b ${TOKEN}`, env), 'a *** b ***');
    assert.equal(redactToken('rien', env), 'rien');
    assert.equal(redactToken('abc', { GH_TOKEN: '' }), 'abc');
    assert.equal(redactToken('abc', {}), 'abc');
});

// Faux serveur de l'API REST : issues, étiquettes, commentaires. Comme
// GitHub, il ignore la casse des étiquettes (`/labels/BUG` rend `bug`) et
// applique leur nom existant. Une étiquette inexistante est ignorée à la
// création (« silently dropped ») : la CLI doit la créer d'abord.
// `dropLabels` simule un droit insuffisant : toute étiquette est ignorée.
function fakeGithub(t) {
    const labels = new Map();
    const state = {
        issues: [],
        labels: {
            add: (name) => labels.set(name.toLowerCase(), name),
            has: (name) => labels.has(String(name).toLowerCase()),
            get: (name) => labels.get(String(name).toLowerCase()),
        },
        requests: [],
        fail: null,
        dropLabels: false,
    };
    const sameLabel = (a, b) => a.toLowerCase() === String(b).toLowerCase();
    const server = createServer(async (req, res) => {
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const url = new URL(req.url, 'http://local');
        state.requests.push({
            method: req.method,
            path: url.pathname + url.search,
            authorization: req.headers.authorization,
            body: raw,
        });
        const send = (status, value = {}) => {
            res.writeHead(status, { 'content-type': 'application/json' });
            res.end(JSON.stringify(value));
        };
        if (req.headers.authorization !== `Bearer ${TOKEN}`)
            return send(401, { message: 'Bad credentials' });
        const base = '/repos/proprio/depot';
        const path = url.pathname.slice(base.length);
        if (!url.pathname.startsWith(base)) return send(404);
        if (state.fail && state.fail(req.method, path)) return send(500);
        // Le filtre `creator` n'est volontairement PAS appliqué ici : le tri
        // par auteur du planificateur est ainsi prouvé de bout en bout.
        if (req.method === 'GET' && path === '/issues') {
            const label = url.searchParams.get('labels');
            const page = Number(url.searchParams.get('page'));
            const size = Number(url.searchParams.get('per_page'));
            const found = state.issues
                .filter(
                    (issue) =>
                        issue.labels.some(({ name }) =>
                            sameLabel(name, label)
                        ) &&
                        (url.searchParams.get('state') === 'all' ||
                            issue.state === 'open')
                )
                .sort((a, b) => a.number - b.number);
            return send(200, found.slice((page - 1) * size, page * size));
        }
        const label = /^\/labels\/([^/]+)$/.exec(path);
        if (req.method === 'GET' && label)
            return state.labels.has(decodeURIComponent(label[1]))
                ? send(200, {
                      name: state.labels.get(decodeURIComponent(label[1])),
                  })
                : send(404, { message: 'Not Found' });
        if (req.method === 'POST' && path === '/labels') {
            if (state.labels.has(JSON.parse(raw).name))
                return send(422, { message: 'already_exists' });
            state.labels.add(JSON.parse(raw).name);
            return send(201, JSON.parse(raw));
        }
        if (req.method === 'POST' && path === '/issues') {
            const input = JSON.parse(raw);
            const created = {
                number: Math.max(0, ...state.issues.map((i) => i.number)) + 1,
                title: input.title,
                body: input.body,
                state: 'open',
                user: { login: FOLLOWUP_AUTHOR, type: 'Bot' },
                labels: state.dropLabels
                    ? []
                    : input.labels
                          .filter((name) => state.labels.has(name))
                          .map((name) => ({ name: state.labels.get(name) })),
                assignees: input.assignees.map((login) => ({ login })),
                comments: [],
            };
            state.issues.push(created);
            return send(201, created);
        }
        const one = /^\/issues\/(\d+)(\/comments)?$/.exec(path);
        const issue =
            one && state.issues.find((i) => i.number === Number(one[1]));
        if (issue && one[2] && req.method === 'POST') {
            issue.comments.push(JSON.parse(raw).body);
            return send(201, {});
        }
        if (issue && !one[2] && req.method === 'PATCH') {
            Object.assign(issue, JSON.parse(raw));
            return send(200, issue);
        }
        return send(404, { message: 'Not Found' });
    });
    const root = mkdtempSync(join(tmpdir(), 'nginx-followup-e2e-'));
    const preload = join(root, 'rediriger-api.mjs');
    writeFileSync(
        preload,
        `const target = process.env.FOLLOWUP_TEST_SERVER;
const real = globalThis.fetch;
globalThis.fetch = (url, init) => {
    const text = String(url);
    if (!text.startsWith('https://api.github.com/')) throw new Error('hôte hors API');
    return real(target + text.slice('https://api.github.com'.length), init);
};
`
    );
    t.after(() => {
        server.close();
        rmSync(root, { recursive: true, force: true });
    });
    const listening = new Promise((resolve) =>
        server.listen(0, '127.0.0.1', resolve)
    );
    // Un passage de la VRAIE CLI, avec un environnement explicite (jamais
    // celui du poste : aucun vrai jeton ne peut y passer).
    const run = async ({ code, since, event = 'schedule', env = {} } = {}) => {
        await listening;
        const before = state.requests.length;
        const child = spawn(
            process.execPath,
            ['--import', pathToFileURL(preload).href, CLI],
            {
                cwd: root,
                env: {
                    PATH: process.env.PATH,
                    FOLLOWUP_TEST_SERVER: `http://127.0.0.1:${server.address().port}`,
                    GH_TOKEN: TOKEN,
                    ...RUN,
                    GITHUB_EVENT_NAME: event,
                    ...(code === undefined ? {} : { CODE: code }),
                    ...(since === undefined ? {} : { SINCE: since }),
                    ...env,
                },
            }
        );
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk) => (stdout += chunk));
        child.stderr.on('data', (chunk) => (stderr += chunk));
        const status = await new Promise((resolve) =>
            child.on('close', resolve)
        );
        for (const output of [stdout, stderr])
            assert.ok(!output.includes(TOKEN), 'jeton absent des sorties');
        const requests = state.requests.slice(before);
        for (const request of requests) {
            assert.equal(request.authorization, `Bearer ${TOKEN}`);
            assert.ok(!request.body.includes(TOKEN), 'jeton absent des corps');
        }
        return {
            status,
            stdout,
            stderr,
            calls: requests.map(
                ({ method, path }) => `${method} ${path.split('?')[0]}`
            ),
        };
    };
    const seed = (number, issueState, extra = {}) =>
        state.issues.push({
            number,
            title: NGINX_FOLLOWUP_TITLE,
            body: 'ancien',
            state: issueState,
            user: { login: FOLLOWUP_AUTHOR, type: 'Bot' },
            labels: [{ name: NGINX_FOLLOWUP_LABEL }],
            assignees: [],
            comments: [],
            ...extra,
        });
    return { state, run, seed, root };
}

test('CLI de bout en bout : créer, actualiser, distinguer 1 et 2, fermer sur un run planifié, rouvrir', async (t) => {
    const { state, run } = fakeGithub(t);
    // Code 1 sans issue : l'étiquette est créée, puis l'issue.
    let result = await run({ code: '1', since: '40' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'suivi nginx : créer une issue\n');
    assert.deepEqual(result.calls, [
        'GET /repos/proprio/depot/issues',
        'GET /repos/proprio/depot/labels/suivi%3Anginx-digest',
        'POST /repos/proprio/depot/labels',
        'POST /repos/proprio/depot/issues',
    ]);
    const [created] = state.issues;
    assert.equal(created.title, NGINX_FOLLOWUP_TITLE);
    assert.deepEqual(created.labels, [{ name: NGINX_FOLLOWUP_LABEL }]);
    assert.deepEqual(created.assignees, [{ login: 'ismaelkouda' }]);
    assert.match(created.body, STALE);
    assert.match(created.body, /actions\/runs\/123/);
    // Même état : même corps, rien à changer. Nouvelle durée : actualiser.
    result = await run({ code: '1', since: '40' });
    assert.equal(result.stdout, 'suivi nginx : rien à changer\n');
    assert.deepEqual(result.calls, ['GET /repos/proprio/depot/issues']);
    result = await run({ code: '1', since: '' });
    assert.equal(result.stdout, 'suivi nginx : actualiser #1\n');
    assert.match(created.body, /depuis plus de 36 h/);
    // Code 2, code absent, code invalide : même issue, « vérification
    // impossible », jamais fermée.
    for (const [code, detail] of [
        ['2', 'code 2'],
        [undefined, 'code absent'],
        ['', 'code absent'],
        ['0 ', 'code invalide'],
    ]) {
        result = await run({ code });
        assert.equal(result.status, 0, result.stderr);
        assert.ok(created.body.includes('CMZ_NGINX_DIGEST_UNVERIFIABLE'));
        assert.ok(created.body.includes(`(${detail})`), detail);
        assert.equal(created.state, 'open');
    }
    // Code 3, ou code 0 hors run planifié : aucune requête.
    for (const attempt of [
        { code: '3', since: '5' },
        { code: '0', event: 'workflow_dispatch' },
        { code: '0', event: 'push' },
    ]) {
        result = await run(attempt);
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /^suivi nginx : rien à faire \(code [03]/);
        assert.deepEqual(result.calls, [], JSON.stringify(attempt));
    }
    assert.equal(created.state, 'open');
    // Code 0 sur un run planifié : commentaire puis fermeture « completed ».
    result = await run({ code: '0' });
    assert.equal(result.stdout, 'suivi nginx : fermer #1 (résolue)\n');
    assert.deepEqual(result.calls, [
        'GET /repos/proprio/depot/issues',
        'POST /repos/proprio/depot/issues/1/comments',
        'PATCH /repos/proprio/depot/issues/1',
    ]);
    assert.deepEqual(
        [created.state, created.state_reason],
        ['closed', 'completed']
    );
    assert.equal(
        created.comments.at(-1),
        'Empreinte à jour au run planifié https://github.com/proprio/depot/actions/runs/123 : issue fermée.'
    );
    // Code 0 de nouveau : rien d'ouvert, rien à fermer.
    result = await run({ code: '0' });
    assert.equal(result.stdout, 'suivi nginx : rien à changer\n');
    // Écart suivant : la même issue est actualisée et rouverte, pas recréée.
    result = await run({ code: '1', since: '50' });
    assert.equal(
        result.stdout,
        'suivi nginx : actualiser #1\nsuivi nginx : rouvrir #1\n'
    );
    assert.equal(state.issues.length, 1);
    assert.equal(created.state, 'open');
    assert.match(created.body, /depuis 50 h/);
});

test('CLI de bout en bout : doublons fermés, issues de tiers et PR jamais touchées', async (t) => {
    const { state, run, seed } = fakeGithub(t);
    // Issue humaine étiquetée, issue du robot sans étiquette (comme #38), PR
    // du robot étiquetée : aucune n'est reprise.
    seed(1, 'open', { user: { login: 'quelquun', type: 'User' } });
    seed(2, 'open', { labels: [] });
    seed(3, 'open', { pull_request: { url: 'x' } });
    state.labels.add(NGINX_FOLLOWUP_LABEL);
    let result = await run({ code: '1', since: '40' });
    assert.equal(result.stdout, 'suivi nginx : créer une issue\n');
    assert.equal(state.issues.length, 4);
    for (const number of [1, 2, 3]) {
        const stranger = state.issues.find((i) => i.number === number);
        assert.deepEqual(
            [stranger.state, stranger.body, stranger.comments],
            ['open', 'ancien', []]
        );
    }
    // Doublons : la plus ancienne ouverte est gardée, les autres fermées.
    seed(9, 'open');
    seed(7, 'closed');
    result = await run({ code: '2' });
    assert.equal(
        result.stdout,
        'suivi nginx : actualiser #4\nsuivi nginx : fermer #9 (doublon)\n'
    );
    const duplicate = state.issues.find((i) => i.number === 9);
    assert.deepEqual(
        [duplicate.state, duplicate.state_reason, duplicate.comments],
        [
            'closed',
            'duplicate',
            [
                'Doublon de #4 : une seule issue de suivi par étiquette « suivi:nginx-digest ».',
            ],
        ]
    );
    assert.equal(state.issues.find((i) => i.number === 7).state, 'closed');
    // Fermeture planifiée : seules les issues du suivi.
    result = await run({ code: '0' });
    assert.equal(result.stdout, 'suivi nginx : fermer #4 (résolue)\n');
    for (const number of [1, 2, 3])
        assert.equal(
            state.issues.find((i) => i.number === number).state,
            'open'
        );
});

// GitHub ignore la casse des étiquettes (B R2) : une étiquette existante sous
// une autre casse désigne la même issue ; aucune issue de plus.
test('CLI de bout en bout : étiquette sous une autre casse, reprise sans doublon', async (t) => {
    const { state, run, seed } = fakeGithub(t);
    state.labels.add('Suivi:Nginx-Digest');
    let result = await run({ code: '1', since: '40' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'suivi nginx : créer une issue\n');
    assert.deepEqual(state.issues[0].labels, [{ name: 'Suivi:Nginx-Digest' }]);
    result = await run({ code: '1', since: '41' });
    assert.equal(result.stdout, 'suivi nginx : actualiser #1\n');
    // Issue existante portant l'étiquette dans une autre casse : reprise.
    seed(5, 'open', { labels: [{ name: 'SUIVI:NGINX-DIGEST' }] });
    result = await run({ code: '0' });
    assert.equal(
        result.stdout,
        'suivi nginx : fermer #1 (résolue)\nsuivi nginx : fermer #5 (résolue)\n'
    );
    assert.equal(state.issues.length, 2);
});

// Création atomique (A2) : l'étiquette part dans la requête de création. Si
// l'API l'ignore (droit insuffisant), l'issue créée est refermée aussitôt :
// aucune issue sans étiquette ne reste ouverte, chaque run reste rouge.
test('CLI de bout en bout : étiquette ignorée par l’API, issue refermée, aucune ouverte', async (t) => {
    const { state, run } = fakeGithub(t);
    state.dropLabels = true;
    for (let attempt = 1; attempt <= 3; attempt++) {
        const result = await run({ code: '1', since: '40' });
        assert.equal(result.status, 1);
        assert.equal(
            result.stderr,
            `✖ suivi : l'issue créée #${attempt} ne portait pas l'étiquette « suivi:nginx-digest » : refermée aussitôt (le suivi ne la retrouverait pas)\n`
        );
        const body = JSON.parse(
            state.requests.find(
                ({ method, path }) =>
                    method === 'POST' && path === '/repos/proprio/depot/issues'
            ).body
        );
        assert.deepEqual(body.labels, [NGINX_FOLLOWUP_LABEL]);
    }
    assert.deepEqual(
        state.issues.map((i) => [i.number, i.state, i.state_reason]),
        [
            [1, 'closed', 'not_planned'],
            [2, 'closed', 'not_planned'],
            [3, 'closed', 'not_planned'],
        ]
    );
});

test('CLI de bout en bout : erreurs fermées, jeton jamais affiché, données jamais exécutées', async (t) => {
    const { state, run, root } = fakeGithub(t);
    // Liste en erreur : rc 1, message sans jeton, aucune écriture.
    state.fail = (method, path) => method === 'GET' && path === '/issues';
    let result = await run({ code: '1', since: '40' });
    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /^✖ suivi : GET \/issues\?state=all&labels=suivi%3Anginx-digest&creator=github-actions%5Bbot%5D&sort=created&direction=asc&per_page=100&page=1 : HTTP 500\n$/
    );
    assert.equal(result.stdout, '');
    // Jeton absent ou refusé : rc 1, sans requête ou refus 401, rien d'écrit.
    state.fail = null;
    result = await run({ code: '1', env: { GH_TOKEN: '' } });
    assert.equal(result.status, 1);
    assert.equal(
        result.stderr,
        '✖ suivi : jeton GH_TOKEN absent ou illisible\n'
    );
    assert.deepEqual(result.calls, []);
    // Un code 3 n'a besoin ni du jeton ni du dépôt.
    result = await run({
        code: '3',
        env: { GH_TOKEN: '', GITHUB_REPOSITORY: '' },
    });
    assert.equal(result.status, 0);
    // Création dont l'étiquette serait ignorée : rc 1 (sinon un doublon par run).
    state.fail = (method, path) => method === 'POST' && path === '/labels';
    result = await run({ code: '1', since: '40' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /POST \/labels : HTTP 500/);
    assert.equal(state.issues.length, 0);
    state.fail = null;
    // CODE et SINCE hostiles : jamais exécutés, jamais recopiés.
    const marker = join(root, 'injecte');
    for (const hostile of [
        `$(touch ${marker})`,
        `\`touch ${marker}\``,
        `1; touch ${marker}`,
        `"; touch ${marker}; "`,
        `\nEOF\ntouch ${marker}\n`,
        '${{ github.token }}',
    ]) {
        result = await run({ code: hostile, since: hostile });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(existsSync(marker), false, hostile);
        assert.ok(!state.issues[0].body.includes(hostile.trim()), hostile);
        assert.ok(state.issues[0].body.includes('(code invalide)'));
    }
    assert.deepEqual(readdirSync(root).sort(), ['rediriger-api.mjs']);
});

// Les six changements d'empreinte lus dans l'historique d'af (début de
// l'empreinte). Republication à 13:50, run planifié réel à 18:39, Dependabot le
// lendemain à 05:00 : code 3, aucune requête ; la PR fusionnée, le run suivant
// est à code 0 et ne trouve rien à fermer.
const CHAIN = [
    '713fc2e',
    'fed7e14',
    '1bb9390',
    '0563c36',
    'fb46585',
    'b50897d',
    '7fc0fb4',
];
const full = (prefix) =>
    `sha256:${prefix}${'0'.repeat(64 - 7 - 7)}${prefix}`.slice(0, 71);

test('rejeu des six changements d’empreinte : en attente puis à jour, sans issue', async (t) => {
    const { state, run } = fakeGithub(t);
    const republished = Date.UTC(2026, 10, 25, 13, 50);
    const at = (day, hour, minute) => Date.UTC(2026, 10, day, hour, minute);
    assert.match(full('7fc0fb4'), /^sha256:[a-f0-9]{64}$/);
    const image = 'nginx:1.31-alpine';
    const control = (pinned, published, now) =>
        checkNginxDigest(
            `FROM ${image}@${full(pinned)}\n`,
            () => ({
                status: 0,
                signal: null,
                stdout: `Name: docker.io/library/${image}\nDigest:    ${full(published)}\n`,
                stderr: '',
            }),
            {
                lastPushed: () => republished,
                harnessPullRequestOpen: () => false,
                now,
            }
        );
    const writes = () =>
        state.requests.filter(({ method }) => method !== 'GET').length;
    for (let index = 1; index < CHAIN.length; index++) {
        const [pinned, published] = [CHAIN[index - 1], CHAIN[index]];
        for (const now of [at(25, 18, 39), at(26, 18, 39)]) {
            const pending = await control(pinned, published, now);
            assert.equal(pending.code, 3, `${pinned} -> ${published}`);
            const result = await run({
                code: String(pending.code),
                since: String(pending.since),
            });
            assert.deepEqual(result.calls, [], 'en attente : aucune requête');
        }
        const fresh = await control(published, published, at(27, 18, 39));
        assert.equal(fresh.code, 0);
        assert.equal((await run({ code: '0' })).status, 0);
    }
    assert.deepEqual(
        [state.issues.length, writes()],
        [0, 0],
        'six changements, aucune issue ni écriture'
    );
    // Dependabot muet : 36 h après la republication, sans PR, l'alerte s'ouvre
    // (code 1), s'actualise, puis se ferme à la fusion.
    const silent = await control(CHAIN[0], CHAIN[1], at(27, 1, 50));
    assert.equal(silent.code, 1);
    await run({ code: '1', since: String(silent.since) });
    await run({ code: '1', since: '60' });
    assert.equal(state.issues.length, 1);
    assert.match(state.issues[0].body, /depuis 60 h/);
    await run({ code: '0' });
    assert.deepEqual(
        [state.issues[0].state, state.issues[0].comments.length],
        ['closed', 1]
    );
});
