// Suivi par issue unique, module générique : planificateur pur (toutes les
// transitions, issues de tiers, doublons, issue fermée rouverte) et client
// REST avec un faux `fetch` (méthode, URL, en-têtes et corps EXACTS ; le jeton
// n'apparaît dans aucune sortie). Importé par
// check-workflow-privileges.test.mjs.
import assert from 'node:assert/strict';
import test from 'node:test';

import {
    applyIssueFollowup,
    createGithubIssuesClient,
    describeFollowupAction,
    FOLLOWUP_AUTHOR,
    MAX_PAGES,
    PAGE_SIZE,
    planIssueFollowup,
    syncIssueFollowup,
} from './issue-followup.mjs';

const LABEL = 'suivi:essai';
const TITLE = 'Titre voulu';
const BODY = 'Corps voulu\n';
// Faux jeton : chaîne unique sans aucun format de secret (gitleaks).
const TOKEN = 'faux_jeton_de_test_issue_followup';
const ENV = { GH_TOKEN: TOKEN, GITHUB_REPOSITORY: 'proprio/depot' };
const API = 'https://api.github.com/repos/proprio/depot';

const issue = (number, state = 'open', extra = {}) => ({
    number,
    state,
    title: TITLE,
    body: BODY,
    user: { login: FOLLOWUP_AUTHOR, type: 'Bot' },
    labels: [{ name: LABEL }],
    ...extra,
});
const plan = (issues, intent = 'open', extra = {}) =>
    planIssueFollowup({
        issues,
        label: LABEL,
        intent,
        title: TITLE,
        body: BODY,
        closingComment: 'Résolu.',
        ...extra,
    });
const duplicateOf = (keep) =>
    `Doublon de #${keep} : une seule issue de suivi par étiquette « ${LABEL} ».`;

test('planificateur : ouvrir ou actualiser, toutes les transitions', () => {
    // Aucune issue : créer.
    assert.deepEqual(plan([]), [
        { action: 'create', title: TITLE, body: BODY },
    ]);
    // Ouverte et identique : rien. Ouverte, corps ou titre changé : actualiser.
    assert.deepEqual(plan([issue(4)]), []);
    assert.deepEqual(plan([issue(4, 'open', { body: 'ancien' })]), [
        { action: 'update', number: 4, title: TITLE, body: BODY },
    ]);
    assert.deepEqual(plan([issue(4, 'open', { title: 'ancien' })]), [
        { action: 'update', number: 4, title: TITLE, body: BODY },
    ]);
    // Fermée : rouverte plutôt que dupliquée, actualisée si besoin.
    assert.deepEqual(plan([issue(4, 'closed')]), [
        { action: 'reopen', number: 4 },
    ]);
    assert.deepEqual(plan([issue(4, 'closed', { body: null })]), [
        { action: 'update', number: 4, title: TITLE, body: BODY },
        { action: 'reopen', number: 4 },
    ]);
    // Plusieurs fermées : la plus ancienne est rouverte, aucune création.
    assert.deepEqual(plan([issue(9, 'closed'), issue(5, 'closed')]), [
        { action: 'reopen', number: 5 },
    ]);
});

test('planificateur : fermer et ne rien faire', () => {
    assert.deepEqual(plan([issue(3), issue(1, 'closed'), issue(2)], 'close'), [
        { action: 'close', number: 2, reason: 'resolved', comment: 'Résolu.' },
        { action: 'close', number: 3, reason: 'resolved', comment: 'Résolu.' },
    ]);
    assert.deepEqual(plan([issue(1, 'closed')], 'close'), []);
    assert.deepEqual(plan([], 'close'), []);
    for (const issues of [
        [],
        [issue(1)],
        [issue(1, 'closed')],
        [issue(1), issue(2)],
    ])
        assert.deepEqual(plan(issues, 'none'), []);
});

test('planificateur : une issue de tiers, sans étiquette ou une PR n’est jamais reprise', () => {
    const strangers = [
        issue(1, 'open', { user: { login: 'quelquun', type: 'User' } }),
        issue(2, 'open', { user: { login: 'dependabot[bot]', type: 'Bot' } }),
        issue(3, 'open', { user: null }),
        issue(4, 'open', { labels: [] }),
        issue(5, 'open', { labels: [{ name: 'suivi:autre' }] }),
        issue(6, 'open', { labels: [{ name: 'suivi:essai2' }] }),
        issue(7, 'open', { labels: ['suivi:essai'] }),
        issue(8, 'open', { labels: undefined }),
        issue(9, 'open', { pull_request: { url: 'x' } }),
        issue(10, 'closed', { user: { login: 'quelquun', type: 'User' } }),
    ];
    assert.deepEqual(plan(strangers), [
        { action: 'create', title: TITLE, body: BODY },
    ]);
    assert.deepEqual(plan(strangers, 'close'), []);
    // Mélangée aux issues du suivi, une issue de tiers n'est ni gardée ni
    // fermée comme doublon.
    assert.deepEqual(plan([...strangers, issue(20), issue(30)]), [
        {
            action: 'close',
            number: 30,
            reason: 'duplicate',
            comment: duplicateOf(20),
        },
    ]);
});

// GitHub ignore la casse des étiquettes (`/labels/BUG` rend `bug`) : la même
// étiquette, écrite autrement, désigne la même issue de suivi.
test('planificateur : l’étiquette est reconnue sans la casse, comme GitHub', () => {
    for (const name of ['Suivi:Essai', 'SUIVI:ESSAI', 'suivi:essai'])
        assert.deepEqual(
            plan([issue(4, 'open', { body: 'ancien', labels: [{ name }] })]),
            [{ action: 'update', number: 4, title: TITLE, body: BODY }],
            name
        );
    assert.deepEqual(
        plan([issue(4, 'closed', { labels: [{ name: 'Suivi:ESSAI' }] })]),
        [{ action: 'reopen', number: 4 }]
    );
});

test('planificateur : doublons, la plus ancienne ouverte est gardée, les autres fermées', () => {
    assert.deepEqual(
        plan([issue(30), issue(10, 'open', { body: 'ancien' }), issue(20)]),
        [
            { action: 'update', number: 10, title: TITLE, body: BODY },
            {
                action: 'close',
                number: 20,
                reason: 'duplicate',
                comment: duplicateOf(10),
            },
            {
                action: 'close',
                number: 30,
                reason: 'duplicate',
                comment: duplicateOf(10),
            },
        ]
    );
    // Tri numérique : 9 est plus ancienne que 100.
    assert.deepEqual(plan([issue(100), issue(9)]), [
        {
            action: 'close',
            number: 100,
            reason: 'duplicate',
            comment: duplicateOf(9),
        },
    ]);
    // Une ouverte récente et une fermée ancienne : l'ouverte est gardée, la
    // fermée n'est pas rouverte.
    assert.deepEqual(plan([issue(10, 'closed'), issue(20)]), []);
});

test('planificateur : pur, et toute entrée illisible est refusée', () => {
    const input = [issue(2), issue(1, 'closed', { body: 'x' })];
    const before = structuredClone(input);
    const first = plan(input);
    assert.deepEqual(plan(input), first);
    assert.deepEqual(input, before, 'entrée non modifiée');
    const refused = [
        [{ issues: null }, /liste d’issues illisible/],
        [{ issues: [null] }, /issue illisible/],
        [{ issues: [{ ...issue(1), number: '1' }] }, /numéro d’issue invalide/],
        [{ issues: [{ ...issue(1), number: 0 }] }, /numéro d’issue invalide/],
        [{ issues: [{ ...issue(1), number: 1.5 }] }, /numéro d’issue invalide/],
        [{ issues: [{ ...issue(1), state: 'OPEN' }] }, /#1 : état illisible/],
        [{ issues: [issue(1), issue(1, 'closed')] }, /#1 listée deux fois/],
        [{ label: 'Suivi' }, /étiquette invalide/],
        [{ label: 'a,b' }, /étiquette invalide/],
        [{ label: '' }, /étiquette invalide/],
        [{ intent: 'reopen' }, /intention inconnue/],
        [{ title: '' }, /titre vide/],
        [{ title: ' ' }, /titre vide/],
        [{ title: 'x'.repeat(257) }, /titre vide ou de plus de 256/],
        [{ body: undefined }, /corps vide/],
        [{ body: 'x'.repeat(65_537) }, /corps vide ou de plus de 65536/],
    ];
    for (const [extra, message] of refused)
        assert.throws(() => plan([issue(1)], 'open', extra), message);
    assert.throws(
        () => plan([issue(1)], 'close', { closingComment: '' }),
        /commentaire de fermeture vide/
    );
    // Bornes admises.
    assert.deepEqual(plan([], 'open', { title: 'x'.repeat(256) }).length, 1);
    assert.deepEqual(plan([], 'open', { body: 'x'.repeat(65_536) }).length, 1);
});

test('description des actions pour le journal', () => {
    assert.deepEqual(
        [
            { action: 'create' },
            { action: 'update', number: 1 },
            { action: 'reopen', number: 2 },
            { action: 'close', number: 3, reason: 'duplicate' },
            { action: 'close', number: 4, reason: 'resolved' },
        ].map(describeFollowupAction),
        [
            'créer une issue',
            'actualiser #1',
            'rouvrir #2',
            'fermer #3 (doublon)',
            'fermer #4 (résolue)',
        ]
    );
});

// Faux `fetch` : enregistre chaque requête et rend les réponses données.
function fakeFetch(responses) {
    const calls = [];
    const fetch = async (url, init) => {
        calls.push({ url, init });
        const next = responses.shift();
        if (next === undefined) throw new Error('requête inattendue');
        if (next instanceof Error) throw next;
        return {
            status: next.status,
            json: async () => {
                if (next.body instanceof Error) throw next.body;
                return next.body;
            },
        };
    };
    return { fetch, calls };
}
const HEADERS = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${TOKEN}`,
    'User-Agent': 'issue-followup',
    'X-GitHub-Api-Version': '2022-11-28',
};
const JSON_HEADERS = { ...HEADERS, 'Content-Type': 'application/json' };
// Requête observée, réduite à ce qui doit être EXACT.
const seen = ({ url, init }) => {
    assert.equal(init.redirect, 'error');
    assert.ok(init.signal instanceof AbortSignal);
    assert.deepEqual(
        Object.keys(init).sort(),
        [
            'method',
            'headers',
            'redirect',
            'signal',
            ...(init.body === undefined ? [] : ['body']),
        ].sort()
    );
    return {
        method: init.method,
        url,
        headers: init.headers,
        ...(init.body === undefined ? {} : { body: JSON.parse(init.body) }),
    };
};
const LIST = (page) =>
    `${API}/issues?state=all&labels=suivi%3Aessai&creator=github-actions%5Bbot%5D&sort=created&direction=asc&per_page=100&page=${page}`;
const client = (responses) => {
    const fake = fakeFetch(responses);
    return {
        ...fake,
        client: createGithubIssuesClient({ env: ENV, fetch: fake.fetch }),
    };
};

test('client : jeton et dépôt lus dans l’environnement, refusés s’ils manquent', () => {
    const fetch = async () => {
        throw new Error('aucune requête attendue');
    };
    for (const env of [
        {},
        { GITHUB_REPOSITORY: 'proprio/depot' },
        { ...ENV, GH_TOKEN: '' },
        { ...ENV, GH_TOKEN: 'court' },
        { ...ENV, GH_TOKEN: `${TOKEN}\n` },
        { ...ENV, GH_TOKEN: `${TOKEN} x` },
    ])
        assert.throws(
            () => createGithubIssuesClient({ env, fetch }),
            /^Error: suivi : jeton GH_TOKEN absent ou illisible$/
        );
    for (const repository of [
        undefined,
        '',
        'proprio',
        'proprio/depot/x',
        '../x/y',
        '../x',
        './x',
        'proprio/..',
        'proprio/.',
        '-proprio/depot',
        'proprio/dé',
        'a b/c',
        'proprio/depot\n',
    ])
        assert.throws(
            () =>
                createGithubIssuesClient({
                    env: { ...ENV, GITHUB_REPOSITORY: repository },
                    fetch,
                }),
            /^Error: suivi : GITHUB_REPOSITORY absent ou illisible$/
        );
    // Formes réelles admises.
    for (const repository of ['proprio/depot', 'a/.github', 'a/b.c_d-e'])
        assert.ok(
            createGithubIssuesClient({
                env: { ...ENV, GITHUB_REPOSITORY: repository },
                fetch,
            })
        );
});

test('client : liste paginée, requêtes exactes, pagination bornée et fermée', async () => {
    const full = Array.from({ length: PAGE_SIZE }, (_, i) => issue(i + 1));
    let fake = client([
        { status: 200, body: full },
        { status: 200, body: [issue(101)] },
    ]);
    assert.equal((await fake.client.listIssues(LABEL)).length, 101);
    assert.deepEqual(fake.calls.map(seen), [
        { method: 'GET', url: LIST(1), headers: HEADERS },
        { method: 'GET', url: LIST(2), headers: HEADERS },
    ]);
    // Page vide après une page pleine : fin normale.
    fake = client([
        { status: 200, body: full },
        { status: 200, body: [] },
    ]);
    assert.equal((await fake.client.listIssues(LABEL)).length, 100);
    // MAX_PAGES pages pleines : l'outil échoue au lieu de conclure, sans
    // demander une page de plus.
    fake = client(
        Array.from({ length: MAX_PAGES + 1 }, () => ({
            status: 200,
            body: full,
        }))
    );
    await assert.rejects(
        fake.client.listIssues(LABEL),
        /^Error: suivi : 3 pages pleines de 100 issues : pagination bornée dépassée, l'outil échoue au lieu de conclure$/
    );
    assert.equal(fake.calls.length, MAX_PAGES);
    // Réponses illisibles.
    for (const body of [{}, null, 'x', [...full, issue(999)]]) {
        fake = client([{ status: 200, body }]);
        await assert.rejects(
            fake.client.listIssues(LABEL),
            /^Error: suivi : GET \/issues\?.*page=1 : page illisible$/
        );
    }
    fake = client([{ status: 200, body: new Error('json') }]);
    await assert.rejects(
        fake.client.listIssues(LABEL),
        /^Error: suivi : GET \/issues\?.*page=1 : réponse illisible$/
    );
    for (const status of [301, 304, 401, 403, 404, 500, 201]) {
        fake = client([{ status, body: [] }]);
        await assert.rejects(
            fake.client.listIssues(LABEL),
            new RegExp(
                `^Error: suivi : GET /issues\\?.*page=1 : HTTP ${status}$`
            )
        );
    }
    fake = client([new TypeError(`fetch failed ${TOKEN}`)]);
    await assert.rejects(
        fake.client.listIssues(LABEL),
        /^Error: suivi : GET \/issues\?.*page=1 : requête impossible$/
    );
    await assert.rejects(
        client([]).client.listIssues('Mauvaise'),
        /étiquette invalide/
    );
});

test('client : étiquette, création, mise à jour et commentaire, requêtes exactes', async () => {
    const fake = client([
        { status: 200, body: { name: LABEL } },
        { status: 404, body: {} },
        { status: 201, body: { name: LABEL } },
        { status: 201, body: issue(7) },
        { status: 200, body: issue(7) },
        { status: 201, body: {} },
    ]);
    assert.equal(await fake.client.ensureLabel(LABEL, 'Description'), false);
    assert.equal(await fake.client.ensureLabel(LABEL, 'Description'), true);
    assert.deepEqual(
        await fake.client.createIssue({
            title: TITLE,
            body: BODY,
            labels: [LABEL],
            assignees: ['quelquun'],
        }),
        issue(7)
    );
    await fake.client.updateIssue(7, {
        state: 'closed',
        state_reason: 'completed',
    });
    await fake.client.commentIssue(7, 'Commentaire');
    assert.deepEqual(fake.calls.map(seen), [
        { method: 'GET', url: `${API}/labels/suivi%3Aessai`, headers: HEADERS },
        { method: 'GET', url: `${API}/labels/suivi%3Aessai`, headers: HEADERS },
        {
            method: 'POST',
            url: `${API}/labels`,
            headers: JSON_HEADERS,
            body: { name: LABEL, color: 'ededed', description: 'Description' },
        },
        {
            method: 'POST',
            url: `${API}/issues`,
            headers: JSON_HEADERS,
            body: {
                title: TITLE,
                body: BODY,
                labels: [LABEL],
                assignees: ['quelquun'],
            },
        },
        {
            method: 'PATCH',
            url: `${API}/issues/7`,
            headers: JSON_HEADERS,
            body: { state: 'closed', state_reason: 'completed' },
        },
        {
            method: 'POST',
            url: `${API}/issues/7/comments`,
            headers: JSON_HEADERS,
            body: { body: 'Commentaire' },
        },
    ]);
    // Statuts inattendus.
    for (const [call, status, message] of [
        [
            (c) => c.ensureLabel(LABEL, 'D'),
            500,
            /GET \/labels\/suivi%3Aessai : HTTP 500$/,
        ],
        [(c) => c.createIssue({}), 200, /POST \/issues : HTTP 200$/],
        [(c) => c.updateIssue(7, {}), 201, /PATCH \/issues\/7 : HTTP 201$/],
        [
            (c) => c.commentIssue(7, 'x'),
            200,
            /POST \/issues\/7\/comments : HTTP 200$/,
        ],
    ])
        await assert.rejects(
            call(client([{ status, body: {} }]).client),
            message
        );
    const twice = client([
        { status: 404, body: {} },
        { status: 422, body: {} },
    ]);
    await assert.rejects(
        twice.client.ensureLabel(LABEL, 'D'),
        /POST \/labels : HTTP 422$/
    );
    for (const number of [0, -1, 1.5, '7', NaN])
        await assert.rejects(
            client([]).client.updateIssue(number, {}),
            /numéro d’issue invalide/
        );
    await assert.rejects(
        client([]).client.ensureLabel(LABEL, 'x'.repeat(101)),
        /description d’étiquette vide ou de plus de 100/
    );
});

test('client : le jeton n’apparaît dans aucune sortie ni aucun corps envoyé', async () => {
    // Un corps qui contiendrait le jeton est refusé AVANT l'envoi.
    for (const call of [
        (c) => c.createIssue({ title: TITLE, body: `x ${TOKEN} y` }),
        (c) => c.updateIssue(1, { title: TOKEN }),
        (c) => c.commentIssue(1, `${TOKEN}`),
        (c) => c.ensureLabel(LABEL, `d ${TOKEN}`.slice(0, 100)),
    ]) {
        const fake = client([
            { status: 404, body: {} },
            { status: 201, body: {} },
        ]);
        const error = await call(fake.client).then(
            () => assert.fail('refus attendu'),
            (caught) => caught
        );
        assert.match(error.message, /corps contenant le jeton, refusé$/);
        assert.ok(!error.message.includes(TOKEN));
        assert.ok(
            fake.calls.every(({ init }) => init.body === undefined),
            'aucun corps envoyé'
        );
    }
    // Aucun message d'erreur ne porte le jeton, même quand l'erreur réseau
    // le contient ; l'objet client ne l'expose pas.
    const errors = [];
    for (const response of [
        new Error(`échec ${TOKEN}`),
        { status: 500, body: {} },
        { status: 200, body: new Error(TOKEN) },
        { status: 200, body: { message: TOKEN } },
    ])
        await client([response])
            .client.listIssues(LABEL)
            .catch((error) => errors.push(error));
    assert.equal(errors.length, 4);
    for (const error of errors) {
        assert.ok(!String(error.message).includes(TOKEN));
        assert.ok(!String(error.stack).includes(TOKEN));
        assert.equal(error.cause, undefined);
    }
    const bare = client([]).client;
    assert.ok(!JSON.stringify(bare).includes(TOKEN));
    assert.deepEqual(Object.keys(bare).sort(), [
        'commentIssue',
        'createIssue',
        'ensureLabel',
        'listIssues',
        'updateIssue',
    ]);
});

test('exécution d’un plan : ordre des requêtes, étiquette exigée à la création', async () => {
    const options = {
        label: LABEL,
        labelDescription: 'Description',
        assignees: ['quelquun'],
    };
    let fake = client([
        { status: 404, body: {} },
        { status: 201, body: {} },
        { status: 201, body: issue(7) },
    ]);
    await applyIssueFollowup(
        fake.client,
        [{ action: 'create', title: TITLE, body: BODY }],
        options
    );
    assert.deepEqual(
        fake.calls.map(({ url, init }) => `${init.method} ${url}`),
        [
            `GET ${API}/labels/suivi%3Aessai`,
            `POST ${API}/labels`,
            `POST ${API}/issues`,
        ]
    );
    // L'étiquette part dans la MÊME requête que la création (corps exact
    // vérifié par « requêtes exactes ») ; rendue sous une autre casse, elle est
    // bien la nôtre.
    fake = client([
        { status: 200, body: {} },
        {
            status: 201,
            body: issue(7, 'open', { labels: [{ name: 'SUIVI:Essai' }] }),
        },
    ]);
    await applyIssueFollowup(
        fake.client,
        [{ action: 'create', title: TITLE, body: BODY }],
        options
    );
    assert.equal(JSON.parse(fake.calls[1].init.body).labels[0], LABEL);
    // Étiquette ignorée par l'API (droit insuffisant) : l'issue créée est
    // REFERMÉE aussitôt, avec un commentaire, puis le run échoue. Aucune issue
    // sans étiquette ne reste ouverte.
    for (const created of [
        issue(7, 'open', { labels: [] }),
        issue(7, 'open', { labels: [{ name: 'autre' }] }),
        issue(7, 'open', { labels: undefined }),
    ]) {
        fake = client([
            { status: 200, body: {} },
            { status: 201, body: created },
            { status: 201, body: {} },
            { status: 200, body: {} },
        ]);
        await assert.rejects(
            applyIssueFollowup(
                fake.client,
                [{ action: 'create', title: TITLE, body: BODY }],
                options
            ),
            /^Error: suivi : l'issue créée #7 ne portait pas l'étiquette « suivi:essai » : refermée aussitôt \(le suivi ne la retrouverait pas\)$/
        );
        assert.deepEqual(fake.calls.slice(2).map(seen), [
            {
                method: 'POST',
                url: `${API}/issues/7/comments`,
                headers: JSON_HEADERS,
                body: {
                    body: "Créée sans l'étiquette « suivi:essai » : le suivi ne la retrouverait pas. Refermée aussitôt.",
                },
            },
            {
                method: 'PATCH',
                url: `${API}/issues/7`,
                headers: JSON_HEADERS,
                body: { state: 'closed', state_reason: 'not_planned' },
            },
        ]);
    }
    // Réponse de création illisible : échec, sans autre requête.
    for (const created of [
        { labels: [{ name: LABEL }] },
        null,
        { number: 0 },
    ]) {
        fake = client([
            { status: 200, body: {} },
            { status: 201, body: created },
        ]);
        await assert.rejects(
            applyIssueFollowup(
                fake.client,
                [{ action: 'create', title: TITLE, body: BODY }],
                options
            ),
            /^Error: suivi : issue créée illisible$/
        );
        assert.equal(fake.calls.length, 2);
    }
    fake = client([
        { status: 200, body: {} },
        { status: 200, body: {} },
        { status: 201, body: {} },
        { status: 200, body: {} },
        { status: 201, body: {} },
        { status: 200, body: {} },
    ]);
    await applyIssueFollowup(
        fake.client,
        [
            { action: 'update', number: 10, title: TITLE, body: BODY },
            { action: 'reopen', number: 10 },
            { action: 'close', number: 20, reason: 'duplicate', comment: 'D' },
            { action: 'close', number: 30, reason: 'resolved', comment: 'R' },
        ],
        options
    );
    assert.deepEqual(fake.calls.map(seen), [
        {
            method: 'PATCH',
            url: `${API}/issues/10`,
            headers: JSON_HEADERS,
            body: { title: TITLE, body: BODY },
        },
        {
            method: 'PATCH',
            url: `${API}/issues/10`,
            headers: JSON_HEADERS,
            body: { state: 'open' },
        },
        {
            method: 'POST',
            url: `${API}/issues/20/comments`,
            headers: JSON_HEADERS,
            body: { body: 'D' },
        },
        {
            method: 'PATCH',
            url: `${API}/issues/20`,
            headers: JSON_HEADERS,
            body: { state: 'closed', state_reason: 'duplicate' },
        },
        {
            method: 'POST',
            url: `${API}/issues/30/comments`,
            headers: JSON_HEADERS,
            body: { body: 'R' },
        },
        {
            method: 'PATCH',
            url: `${API}/issues/30`,
            headers: JSON_HEADERS,
            body: { state: 'closed', state_reason: 'completed' },
        },
    ]);
    // Arrêt à la première erreur : rien après.
    fake = client([{ status: 500, body: {} }]);
    await assert.rejects(
        applyIssueFollowup(
            fake.client,
            [
                { action: 'reopen', number: 10 },
                {
                    action: 'close',
                    number: 20,
                    reason: 'resolved',
                    comment: 'R',
                },
            ],
            options
        ),
        /PATCH \/issues\/10 : HTTP 500$/
    );
    assert.equal(fake.calls.length, 1);
    await assert.rejects(
        applyIssueFollowup(
            client([]).client,
            [{ action: 'delete', number: 1 }],
            options
        ),
        /action inconnue/
    );
    for (const assignees of ['quelquun', ['a b'], [''], ['-x'], [1]])
        await assert.rejects(
            applyIssueFollowup(client([]).client, [], {
                ...options,
                assignees,
            }),
            /assignés invalides/
        );
});

test('synchronisation : lit, planifie, applique ; « rien » ne fait aucune requête', async () => {
    const options = {
        label: LABEL,
        labelDescription: 'Description',
        assignees: [],
        title: TITLE,
        body: BODY,
    };
    let fake = client([]);
    assert.deepEqual(
        await syncIssueFollowup(fake.client, { ...options, intent: 'none' }),
        []
    );
    assert.equal(fake.calls.length, 0);
    fake = client([
        {
            status: 200,
            body: [
                issue(3, 'closed', { body: 'ancien' }),
                issue(1, 'open', { user: { login: 'quelquun' } }),
            ],
        },
        { status: 200, body: {} },
        { status: 200, body: {} },
    ]);
    assert.deepEqual(
        await syncIssueFollowup(fake.client, { ...options, intent: 'open' }),
        [
            { action: 'update', number: 3, title: TITLE, body: BODY },
            { action: 'reopen', number: 3 },
        ]
    );
    assert.deepEqual(
        fake.calls.map(({ url, init }) => `${init.method} ${url}`),
        [`GET ${LIST(1)}`, `PATCH ${API}/issues/3`, `PATCH ${API}/issues/3`]
    );
});
