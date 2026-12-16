// Validation des jetons et du dépôt avec le transport fictif du client.
import assert from 'node:assert/strict';
import test from 'node:test';

import { createGithubIssuesClient } from './issue-followup.mjs';

export const LABEL = 'suivi:essai';
// Faux jeton : chaîne unique sans aucun format de secret (gitleaks).
export const TOKEN = 'faux_jeton_de_test_issue_followup';
export const ENV = { GH_TOKEN: TOKEN, GITHUB_REPOSITORY: 'proprio/depot' };
export const API = 'https://api.github.com/repos/proprio/depot';

export const LIST = (page) =>
    `${API}/issues?state=all&labels=suivi%3Aessai&creator=github-actions%5Bbot%5D&sort=created&direction=asc&per_page=100&page=${page}`;

// Faux `fetch` : enregistre chaque requête et rend les réponses données.
export function fakeFetch(responses) {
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
        { ...ENV, GH_TOKEN: null },
        { ...ENV, GH_TOKEN: 12345 },
        { ...ENV, GH_TOKEN: ` ${TOKEN}` },
        { ...ENV, GH_TOKEN: `${TOKEN}\t` },
        { ...ENV, GH_TOKEN: `${TOKEN}\r\nX-Fixture: x` },
        { ...ENV, GH_TOKEN: `${TOKEN}\0` },
        { ...ENV, GH_TOKEN: `${TOKEN}\x7f` },
        { ...ENV, GH_TOKEN: `${TOKEN}é` },
        { ...ENV, GH_TOKEN: `${TOKEN}/x` },
        { ...ENV, GH_TOKEN: `${TOKEN}.x` },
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

test('client : jeton d’installation opaque de longueur variable', async () => {
    // Assemblage de segments fictifs, dépourvus de signature JWT.
    const prefix = ['gh', 's_'].join('');
    const legacy = prefix + 'a'.repeat(36);
    const tokens = [
        legacy,
        prefix + 'fixture_' + 'test-_'.repeat(9) + '.segment.fausse-signature',
        prefix + 'fixture_' + 'test-_'.repeat(88) + '.segment.fausse-signature',
    ];
    for (const token of tokens) {
        const fake = fakeFetch([
            { status: 200, body: [] },
            new Error(`erreur du transport ${token}`),
        ]);
        const api = createGithubIssuesClient({
            env: { ...ENV, GH_TOKEN: token },
            fetch: fake.fetch,
        });
        assert.deepEqual(await api.listIssues(LABEL), []);
        assert.equal(
            fake.calls[0].init.headers.Authorization,
            `Bearer ${token}`
        );
        assert.equal(fake.calls[0].init.redirect, 'error');
        await assert.rejects(api.commentIssue(1, token), {
            message:
                'suivi : POST /issues/1/comments : corps contenant le jeton, refusé',
        });
        assert.equal(fake.calls.length, 1);
        await assert.rejects(api.listIssues(LABEL), (error) => {
            assert.equal(
                error.message,
                `suivi : GET ${LIST(1).slice(API.length)} : requête impossible`
            );
            assert.equal(error.cause, undefined);
            assert.ok(!error.stack.includes(token));
            return true;
        });
    }
});

test('client : borne historique 19/20, préfixe inclus', async () => {
    const prefix = ['gh', 's_'].join('');
    const ordinary = 'attestation_fictive_';
    const prefixed = prefix + 'x'.repeat(16);
    const fake = fakeFetch([
        { status: 200, body: [] },
        { status: 200, body: [] },
    ]);
    for (const token of [ordinary.slice(0, 19), prefixed.slice(0, 19)]) {
        assert.throws(
            () =>
                createGithubIssuesClient({
                    env: { ...ENV, GH_TOKEN: token },
                    fetch: fake.fetch,
                }),
            /^Error: suivi : jeton GH_TOKEN absent ou illisible$/
        );
        assert.equal(fake.calls.length, 0);
    }
    for (const token of [ordinary, prefixed]) {
        assert.equal(token.length, 20);
        const api = createGithubIssuesClient({
            env: { ...ENV, GH_TOKEN: token },
            fetch: fake.fetch,
        });
        assert.deepEqual(await api.listIssues(LABEL), []);
        assert.equal(
            fake.calls.at(-1).init.headers.Authorization,
            `Bearer ${token}`
        );
    }
    assert.equal(fake.calls.length, 2);
});

test('client : seuil 255/256 sans ponctuation', async () => {
    const fixture = TOKEN.repeat(8);
    const fake = fakeFetch([
        { status: 200, body: [] },
        { status: 200, body: [] },
    ]);
    for (const size of [255, 256]) {
        const token = fixture.slice(0, size);
        assert.equal(token.length, size);
        const api = createGithubIssuesClient({
            env: { ...ENV, GH_TOKEN: token },
            fetch: fake.fetch,
        });
        assert.deepEqual(await api.listIssues(LABEL), []);
        assert.equal(
            fake.calls.at(-1).init.headers.Authorization,
            `Bearer ${token}`
        );
    }
    assert.equal(fake.calls.length, 2);
});

test('client : borne des suffixes ponctués 35/36', async () => {
    const prefix = ['gh', 's_'].join('');
    for (const punctuation of ['.', '-']) {
        const short =
            prefix + 'fixture'.repeat(4) + 'x'.repeat(6) + punctuation;
        const exact = short + 'z';
        assert.equal(short.length - prefix.length, 35);
        assert.equal(exact.length - prefix.length, 36);
        const fake = fakeFetch([{ status: 200, body: [] }]);
        assert.throws(
            () =>
                createGithubIssuesClient({
                    env: { ...ENV, GH_TOKEN: short },
                    fetch: fake.fetch,
                }),
            /^Error: suivi : jeton GH_TOKEN absent ou illisible$/
        );
        assert.equal(fake.calls.length, 0);
        const api = createGithubIssuesClient({
            env: { ...ENV, GH_TOKEN: exact },
            fetch: fake.fetch,
        });
        assert.deepEqual(await api.listIssues(LABEL), []);
        assert.equal(fake.calls.length, 1);
        assert.equal(
            fake.calls[0].init.headers.Authorization,
            `Bearer ${exact}`
        );
    }
});
