// X4-config, NGINX-FRAICHEUR (b) : fraîcheur de l'empreinte de l'image nginx,
// quatre issues fermées (0, 1, 2, 3 = en attente), sans réseau (exécutable
// docker témoin). La forme du
// Dockerfile relève de (a) : check-nginx-image.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    chmodSync,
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
    NGINX_PENDING_HOURS,
    NGINX_RELAY_DIRECTORY,
} from '../nginx-relay-constants.mjs';
import {
    checkNginxDigest,
    defaultHarnessPullRequestOpen,
    writeStepOutput,
} from './check-nginx-digest.mjs';
import {
    pinnedNginxImage,
    readNginxHarnessDockerfile,
} from './check-nginx-image.mjs';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);
const dockerfile = readNginxHarnessDockerfile();
const pinned = pinnedNginxImage(dockerfile);
const inspect = (digest) => () => ({
    status: 0,
    signal: null,
    stdout: `Name:      docker.io/library/nginx:${pinned.tag}\nMediaType: application/vnd.oci.image.index.v1+json\nDigest:    ${digest}\n\nManifests:\n  Name: x\n`,
    stderr: '',
});

test('X4-config : concordance, empreinte périmée et vérification impossible', async () => {
    let seen;
    const ok = await checkNginxDigest(
        dockerfile,
        (args) => {
            seen = args;
            return inspect(pinned.digest)();
        },
        {}
    );
    assert.deepEqual(seen, [
        'buildx',
        'imagetools',
        'inspect',
        `nginx:${pinned.tag}`,
    ]);
    assert.deepEqual(ok, {
        code: 0,
        message: `CMZ_NGINX_DIGEST_OK nginx:${pinned.tag}`,
    });
    // Contre-test 1 : le tag a bougé, republié il y a longtemps, aucune PR.
    const stale = await checkNginxDigest(
        dockerfile,
        inspect(`sha256:${'0'.repeat(64)}`),
        {
            lastPushed: () => NOW - 40 * HOUR,
            harnessPullRequestOpen: () => false,
            now: NOW,
        }
    );
    assert.equal(stale.code, 1);
    assert.match(
        stale.message,
        new RegExp(`^CMZ_NGINX_DIGEST_STALE .* empreinte périmée depuis 40 h`)
    );
    // Contre-test 2 : registre en panne, délai dépassé, réponse illisible.
    const unverifiable = [
        () => ({
            status: 1,
            signal: null,
            stdout: '',
            stderr: 'registry unavailable',
        }),
        () => ({ status: null, signal: 'SIGTERM', stdout: '', stderr: '' }),
        () => ({ error: new Error('ETIMEDOUT'), status: null }),
        () => {
            throw new Error('spawn docker ENOENT');
        },
        () => ({
            status: 0,
            signal: null,
            stdout: 'pas de digest',
            stderr: '',
        }),
        () => ({
            status: 0,
            signal: null,
            stdout: `Digest: ${pinned.digest}\nDigest: sha256:${'1'.repeat(64)}\n`,
            stderr: '',
        }),
    ];
    // Un appel en échec qui imprime pourtant la bonne empreinte reste
    // « vérification impossible » : le code de sortie prime.
    unverifiable.push(() => ({
        status: 1,
        signal: null,
        stdout: `Digest: ${pinned.digest}\n`,
        stderr: 'registry error',
    }));
    for (const run of unverifiable) {
        const outcome = await checkNginxDigest(dockerfile, run, {});
        assert.equal(outcome.code, 2);
        assert.match(
            outcome.message,
            new RegExp(
                `^CMZ_NGINX_DIGEST_UNVERIFIABLE .* vérification impossible$`
            )
        );
    }
    assert.equal(
        (
            await checkNginxDigest(
                'FROM nginx:1.31-alpine\n',
                () => assert.fail('aucun appel'),
                {}
            )
        ).code,
        2
    );
});

const other = `sha256:${'0'.repeat(64)}`;
const differ = (options) =>
    checkNginxDigest(dockerfile, inspect(other), { now: NOW, ...options });
const noPullRequestRead = () => assert.fail('aucune lecture de PR');

test('code 3 : republication de moins de 24 h + 12 h = en attente, sans lire les PR', async () => {
    assert.equal(NGINX_PENDING_HOURS, 36);
    for (const hours of [0, 2, 24, 35.99]) {
        const outcome = await differ({
            lastPushed: () => NOW - hours * HOUR,
            harnessPullRequestOpen: noPullRequestRead,
        });
        assert.equal(outcome.code, 3, `${hours} h`);
        assert.equal(outcome.since, Math.floor(hours));
        assert.match(outcome.message, new RegExp(`^CMZ_NGINX_DIGEST_PENDING `));
    }
    // Une date dans le futur (horloges décalées) reste « en attente », jamais 1.
    assert.equal(
        (
            await differ({
                lastPushed: () => NOW + HOUR,
                harnessPullRequestOpen: noPullRequestRead,
            })
        ).code,
        3
    );
});

test('code 1 : au-delà de 36 h et sans PR ouverte sur le harnais', async () => {
    for (const hours of [36, 36.5, 40, 24 * 20]) {
        const outcome = await differ({
            lastPushed: () => NOW - hours * HOUR,
            harnessPullRequestOpen: () => false,
        });
        assert.equal(outcome.code, 1, `${hours} h`);
        assert.equal(outcome.since, Math.floor(hours));
        assert.match(outcome.message, /aucune PR ouverte/);
    }
});

test('code 3 : une PR ouverte qui touche le harnais attend, même au-delà de 36 h', async () => {
    const outcome = await differ({
        lastPushed: () => NOW - 5 * 24 * HOUR,
        harnessPullRequestOpen: () => true,
    });
    assert.equal(outcome.code, 3);
    assert.match(outcome.message, /une PR ouverte touche déjà/);
    assert.equal(outcome.since, 120);
});

test('code 2 : date, liste de PR ou réponse illisibles ne rendent jamais 1 ni 3', async () => {
    const pushed = () => NOW - 5 * 24 * HOUR;
    for (const lastPushed of [
        () => Promise.reject(new Error('HTTP 500')),
        () => Promise.resolve(Number.NaN),
        () => Promise.resolve(undefined),
        () => {
            throw new Error('réseau');
        },
    ])
        assert.equal(
            (await differ({ lastPushed, harnessPullRequestOpen: () => false }))
                .code,
            2
        );
    for (const harnessPullRequestOpen of [
        () => Promise.reject(new Error('HTTP 403')),
        () => {
            throw new Error('réseau');
        },
        () => undefined,
        () => null,
        () => 'oui',
    ])
        assert.equal(
            (await differ({ lastPushed: pushed, harnessPullRequestOpen })).code,
            2,
            String(harnessPullRequestOpen)
        );
});

test('une concordance reste 0 sans lire ni la date ni les PR', async () => {
    assert.equal(
        (
            await checkNginxDigest(dockerfile, inspect(pinned.digest), {
                lastPushed: () => assert.fail('aucune date'),
                harnessPullRequestOpen: noPullRequestRead,
            })
        ).code,
        0
    );
});

// Rejeu des changements mesurés : republication du 25/11 à 13:50, run planifié
// réel à 18:39, Dependabot le lendemain à 05:00 : « en attente », sans issue.
test('rejeu : republication 13:50, run 18:39 = en attente ; sans PR 36 h plus tard = périmé', async () => {
    const pushed = Date.UTC(2026, 10, 25, 13, 50);
    const run = (at) =>
        differ({
            now: at,
            lastPushed: () => pushed,
            harnessPullRequestOpen: () => false,
        });
    assert.equal((await run(Date.UTC(2026, 10, 25, 18, 39))).code, 3);
    assert.equal((await run(Date.UTC(2026, 10, 26, 5, 0))).code, 3);
    assert.equal((await run(Date.UTC(2026, 10, 26, 18, 39))).code, 3);
    // Dependabot n'a rien proposé : 36 h après la republication, le 27/11 à 01:50.
    assert.equal((await run(Date.UTC(2026, 10, 27, 1, 49))).code, 3);
    assert.equal((await run(Date.UTC(2026, 10, 27, 1, 50))).code, 1);
});

function withFetch(handler, body) {
    const original = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
        calls.push({ url: String(url), options });
        return handler(String(url), options);
    };
    return Promise.resolve(body(calls)).finally(() => {
        globalThis.fetch = original;
    });
}
const json = (value, status = 200) =>
    new Response(JSON.stringify(value), { status });
const env = { GITHUB_REPOSITORY: 'org/repo', GH_TOKEN: 'jeton-test' };
const pullsUrl =
    /\/repos\/org\/repo\/pulls\?state=open&per_page=100&page=(\d+)$/;

test('PR ouverte sur le harnais : lecture des fichiers, préfixe exact, jeton, pages', async () => {
    const harness = `${NGINX_RELAY_DIRECTORY.slice(1)}/Dockerfile`;
    const filesOf = (map) => (url) => {
        const list = pullsUrl.exec(url);
        if (list)
            return json(
                list[1] === '1'
                    ? Object.keys(map).map((number) => ({
                          number: Number(number),
                      }))
                    : []
            );
        const found = /\/pulls\/(\d+)\/files\?per_page=100&page=1$/.exec(url);
        return json((map[found[1]] ?? []).map((filename) => ({ filename })));
    };
    await withFetch(
        filesOf({ 1: ['README.md'], 2: [harness] }),
        async (calls) => {
            assert.equal(await defaultHarnessPullRequestOpen(env), true);
            assert.equal(
                calls[0].options.headers.Authorization,
                'Bearer jeton-test'
            );
        }
    );
    await withFetch(filesOf({ 1: ['README.md'] }), async () => {
        assert.equal(await defaultHarnessPullRequestOpen(env), false);
    });
    // Un dossier voisin au même préfixe n'est pas le harnais.
    await withFetch(
        filesOf({
            1: [
                `${NGINX_RELAY_DIRECTORY.slice(1)}-autre/x`,
                'tools/nginx-harness/x',
            ],
        }),
        async () =>
            assert.equal(await defaultHarnessPullRequestOpen(env), false)
    );
    // Aucune PR ouverte.
    await withFetch(filesOf({}), async () =>
        assert.equal(await defaultHarnessPullRequestOpen(env), false)
    );
});

test('PR ouverte sur le harnais : toute lecture manquée lève (code 2 en amont)', async () => {
    await assert.rejects(
        defaultHarnessPullRequestOpen({}),
        /GITHUB_REPOSITORY/
    );
    await assert.rejects(
        defaultHarnessPullRequestOpen({ GITHUB_REPOSITORY: 'pas un dépôt' }),
        /GITHUB_REPOSITORY/
    );
    await withFetch(
        () => json({}, 403),
        () => assert.rejects(defaultHarnessPullRequestOpen(env), /HTTP 403/)
    );
    await withFetch(
        () => json({ message: 'objet' }),
        () => assert.rejects(defaultHarnessPullRequestOpen(env), /illisible/)
    );
    await withFetch(
        () => json([{ nom: 'sans numéro' }]),
        () => assert.rejects(defaultHarnessPullRequestOpen(env), /illisible/)
    );
    // Plus de 5 pages pleines : on ne conclut pas sur une lecture tronquée.
    const full = Array.from({ length: 100 }, (_, number) => ({
        number: number + 1,
    }));
    await withFetch(
        () => json(full),
        () =>
            assert.rejects(defaultHarnessPullRequestOpen(env), /trop de pages/)
    );
});

test('PR ouverte sur le harnais : une PR de la page 2 est lue', async () => {
    const harness = `${NGINX_RELAY_DIRECTORY.slice(1)}/Dockerfile`;
    const full = Array.from({ length: 100 }, (_, number) => ({
        number: number + 1,
    }));
    await withFetch(
        (url) => {
            const list = pullsUrl.exec(url);
            if (list) return json(list[1] === '1' ? full : [{ number: 101 }]);
            return json(
                url.includes('/pulls/101/files') ? [{ filename: harness }] : []
            );
        },
        async () => assert.equal(await defaultHarnessPullRequestOpen(env), true)
    );
});

test('sortie d’étape : code et durée sont écrits dans GITHUB_OUTPUT, et nulle part sans lui', () => {
    const root = mkdtempSync(join(tmpdir(), 'nginx-output-'));
    try {
        const path = join(root, 'output');
        writeFileSync(path, 'autre=1\n');
        writeStepOutput({ code: 1, since: 40 }, { GITHUB_OUTPUT: path });
        writeStepOutput({ code: 2 }, { GITHUB_OUTPUT: path });
        writeStepOutput({ code: 3, since: 2 }, { GITHUB_OUTPUT: path });
        // Seuls des entiers passent : jamais de texte dans une sortie d'étape.
        for (const since of [Number.NaN, -1, 1.5, '1\ncode=0', null])
            writeStepOutput({ code: 2, since }, { GITHUB_OUTPUT: path });
        assert.equal(
            readFileSync(path, 'utf8'),
            'autre=1\ncode=1\nsince=40\ncode=2\ncode=3\nsince=2\n' +
                'code=2\n'.repeat(5)
        );
        assert.doesNotThrow(() => writeStepOutput({ code: 1 }, {}));
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// La CLI réelle, copiée SANS node_modules : le workflow n'installe rien. Un
// docker témoin rend l'empreinte du registre, un `fetch` témoin (--import) rend
// Docker Hub et l'API GitHub.
test('CLI : rc 0 (à jour), 1 (périmé), 2 (illisible), 0 et code=3 (en attente), sans aucune dépendance installée', (t) => {
    const source = fileURLToPath(new URL('../../', import.meta.url));
    const root = mkdtempSync(join(tmpdir(), 'nginx-cli-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const copy = (path) => {
        const target = join(root, 'repo', path);
        spawnSync('mkdir', ['-p', join(target, '..')]);
        writeFileSync(target, readFileSync(join(source, path)));
    };
    for (const path of [
        'tools/generator-platform/check-nginx-digest.mjs',
        'tools/generator-platform/check-nginx-image.mjs',
        'tools/nginx-relay-constants.mjs',
        'tools/official-image-digest.mjs',
        'tools/generator-platform/nginx-harness/Dockerfile',
    ])
        copy(path);
    writeFileSync(join(root, 'repo', 'package.json'), '{"type":"module"}\n');
    const bin = join(root, 'bin');
    spawnSync('mkdir', ['-p', bin]);
    const docker = join(bin, 'docker');
    writeFileSync(
        docker,
        `#!${process.execPath}\nconst fs = require('node:fs');\nconst here = ${JSON.stringify(bin)};\nconsole.log('Name: docker.io/library/nginx:' + ${JSON.stringify(pinned.tag)});\nconsole.log('Digest:    ' + fs.readFileSync(here + '/digest', 'utf8'));\nprocess.exit(Number(fs.readFileSync(here + '/rc', 'utf8')));\n`
    );
    chmodSync(docker, 0o755);
    const stub = join(root, 'fetch-stub.mjs');
    writeFileSync(
        stub,
        `globalThis.fetch = async (url) => {
  url = String(url);
  const json = (v) => new Response(JSON.stringify(v));
  if (url.startsWith('https://hub.docker.com/')) return json({ tag_last_pushed: process.env.TEST_PUSHED });
  if (url.includes('/files?')) return json(JSON.parse(process.env.TEST_FILES ?? '[]'));
  return json(JSON.parse(process.env.TEST_PULLS ?? '[]'));
};\n`
    );
    const out = join(root, 'output');
    const run = ({ TEST_DIGEST = other, TEST_DOCKER_RC = '0', ...extra }) => {
        writeFileSync(out, '');
        writeFileSync(join(bin, 'digest'), TEST_DIGEST);
        writeFileSync(join(bin, 'rc'), TEST_DOCKER_RC);
        const done = spawnSync(
            process.execPath,
            [
                '--import',
                stub,
                'tools/generator-platform/check-nginx-digest.mjs',
            ],
            {
                cwd: join(root, 'repo'),
                encoding: 'utf8',
                env: {
                    PATH: `${bin}:${process.env.PATH}`,
                    HOME: process.env.HOME,
                    GITHUB_OUTPUT: out,
                    GITHUB_REPOSITORY: 'org/repo',
                    ...extra,
                },
            }
        );
        return {
            rc: done.status,
            output: readFileSync(out, 'utf8'),
            stderr: done.stderr,
            stdout: done.stdout,
        };
    };
    const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString();
    assert.deepEqual(
        [
            run({ TEST_DIGEST: pinned.digest }).rc,
            run({ TEST_DIGEST: pinned.digest }).output,
        ],
        [0, 'code=0\n']
    );
    const pending = run({ TEST_PUSHED: ago(2) });
    assert.deepEqual([pending.rc, pending.output], [0, 'code=3\nsince=2\n']);
    assert.match(pending.stdout, /PENDING/);
    const stale = run({ TEST_PUSHED: ago(40) });
    assert.deepEqual([stale.rc, stale.output], [1, 'code=1\nsince=40\n']);
    const proposed = run({
        TEST_PUSHED: ago(40),
        TEST_PULLS: '[{"number":9}]',
        TEST_FILES: `[{"filename":"${NGINX_RELAY_DIRECTORY.slice(1)}/Dockerfile"}]`,
    });
    assert.deepEqual([proposed.rc, proposed.output], [0, 'code=3\nsince=40\n']);
    const unreadable = run({ TEST_PUSHED: 'pas une date' });
    assert.deepEqual([unreadable.rc, unreadable.output], [2, 'code=2\n']);
    const dockerDown = run({ TEST_DOCKER_RC: '1' });
    assert.deepEqual([dockerDown.rc, dockerDown.output], [2, 'code=2\n']);
});
