import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import release from './gitleaks-release.json' with { type: 'json' };

const PLATFORM = `${process.platform}-${process.arch}`;
const ASSET = `gitleaks_${release.version}_${process.platform}_${process.arch}.tar.gz`;
const TAR = execFileSync('sh', ['-c', 'command -v tar'], {
    encoding: 'utf8',
}).trim();

function fixture(t) {
    const root = mkdtempSync(join(tmpdir(), 'check-secrets-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));

    const tools = join(root, 'tools');
    const cache = join(
        tools,
        '.cache',
        'gitleaks',
        'archives',
        release.version
    );
    const temp = join(root, 'tmp');
    const shims = join(root, 'shims');
    for (const directory of [cache, temp, shims]) {
        mkdirSync(directory, { recursive: true });
    }
    copyFileSync(
        new URL('./check-secrets.mjs', import.meta.url),
        join(tools, 'check-secrets.mjs')
    );
    writeFileSync(join(root, '.gitleaks.toml'), '# Fixture du lanceur\n');

    const local = join(root, 'gitleaks');
    const scanArgs = join(root, 'scan-args');
    const scanCwd = join(root, 'scan-cwd');
    writeFileSync(
        local,
        '#!/bin/sh\nprintf "%s\n" "$@" > "$TEST_SCAN_ARGS"\necho "scanner de test"\npwd > "$TEST_SCAN_CWD"\nexit "${SCAN_STATUS:-0}"\n',
        { mode: 0o755 }
    );
    const archive = join(root, ASSET);
    execFileSync(TAR, ['-czf', archive, '-C', root, 'gitleaks']);
    const hash = createHash('sha256')
        .update(readFileSync(archive))
        .digest('hex');
    function pin(checksum) {
        writeFileSync(
            join(tools, 'gitleaks-release.json'),
            JSON.stringify({
                version: release.version,
                sha256: { [PLATFORM]: checksum },
            })
        );
    }
    pin(hash);

    const extraction = join(root, 'extraction');
    writeFileSync(
        join(shims, 'tar'),
        '#!/bin/sh\nprintf x >> "$TEST_EXTRACTION"\nexec "$TEST_TAR" "$@"\n',
        { mode: 0o755 }
    );
    const download = join(root, 'download');
    const preload = join(root, 'mock-https.mjs');
    writeFileSync(
        preload,
        `import https from 'node:https';
import { EventEmitter } from 'node:events';
import { appendFileSync, readFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { Readable } from 'node:stream';
https.get = (url, callback) => {
    appendFileSync(process.env.TEST_DOWNLOAD, url + '\\n');
    const response = Readable.from(readFileSync(process.env.TEST_ARCHIVE));
    response.statusCode = 200;
    queueMicrotask(() => callback(response));
    return new EventEmitter();
};
syncBuiltinESMExports();
`
    );

    function run(env = {}, args = ['--no-git']) {
        const result = spawnSync(
            process.execPath,
            ['--import', preload, join(tools, 'check-secrets.mjs'), ...args],
            {
                cwd: temp,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    PATH: `${shims}:${process.env.PATH}`,
                    TMPDIR: temp,
                    CI: '',
                    GITHUB_ACTIONS: '',
                    GITLEAKS_BIN: '',
                    GITLEAKS_VERSION: release.version,
                    SCAN_STATUS: '0',
                    TEST_ARCHIVE: archive,
                    TEST_DOWNLOAD: download,
                    TEST_EXTRACTION: extraction,
                    TEST_TAR: TAR,
                    TEST_SCAN_ARGS: scanArgs,
                    TEST_SCAN_CWD: scanCwd,
                    ...env,
                },
            }
        );
        assert.ifError(result.error);
        assert.deepEqual(
            readdirSync(temp),
            [],
            'le binaire temporaire a été nettoyé'
        );
        return result;
    }

    return {
        root,
        archive,
        cached: join(cache, ASSET),
        cache,
        download,
        extraction,
        local,
        pin,
        run,
        scanArgs: () => readFileSync(scanArgs, 'utf8').trimEnd().split('\n'),
        scanCwd: () => readFileSync(scanCwd, 'utf8').trimEnd(),
    };
}

function assertBlocked(
    result,
    error,
    { extraction, download },
    { fetched = false } = {}
) {
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, error);
    assert.equal(result.stdout, '');
    assert.equal(existsSync(extraction), false, 'aucune extraction');
    assert.equal(existsSync(download), fetched);
}

test('vérifie, télécharge et met en cache une archive valide, puis la réutilise', (t) => {
    const proof = fixture(t);
    const cold = proof.run();
    assert.equal(cold.status, 0, cold.stderr);
    assert.match(cold.stdout, /scanner de test/);
    assert.deepEqual(readFileSync(proof.cached), readFileSync(proof.archive));
    const warm = proof.run({ SCAN_STATUS: '1' });
    assert.equal(warm.status, 1, warm.stderr);
    assert.match(warm.stdout, /scanner de test/);
    assert.equal(readFileSync(proof.extraction, 'utf8'), 'xx');
    assert.equal(
        readFileSync(proof.download, 'utf8'),
        `https://github.com/gitleaks/gitleaks/releases/download/v${release.version}/${ASSET}\n`
    );
});

test('refuse une empreinte altérée avant extraction et ne publie rien dans le cache', (t) => {
    const proof = fixture(t);
    proof.pin('0'.repeat(64));
    assertBlocked(proof.run(), /empreinte SHA-256 incorrecte/, proof, {
        fetched: true,
    });
    assert.deepEqual(readdirSync(proof.cache), []);
});

test('refuse une archive du cache dont les octets ont changé', (t) => {
    const proof = fixture(t);
    writeFileSync(
        proof.cached,
        Buffer.concat([readFileSync(proof.archive), Buffer.from('altération')])
    );
    assertBlocked(proof.run(), /empreinte SHA-256 incorrecte/, proof);
});

test('refuse une version sans empreinte épinglée', (t) => {
    const proof = fixture(t);
    assertBlocked(
        proof.run({ GITLEAKS_VERSION: '0.0.0' }),
        /aucune empreinte épinglée/,
        proof
    );
});

test('refuse GITLEAKS_BIN en CI et conserve son usage local explicite', (t) => {
    const proof = fixture(t);
    assertBlocked(
        proof.run({ CI: 'true', GITLEAKS_BIN: proof.local }),
        /GITLEAKS_BIN est interdit en CI/,
        proof
    );
    const local = proof.run({ GITLEAKS_BIN: proof.local });
    assert.equal(local.status, 0, local.stderr);
    assert.match(local.stdout, /scanner de test/);
    assert.equal(existsSync(proof.download), false);
    assert.equal(existsSync(proof.extraction), false);
});

test('le scan standard couvre tout l’historique de HEAD et le scan de fichiers conserve son mode', (t) => {
    const proof = fixture(t);
    const history = proof.run({ CI: 'true' }, []);
    assert.equal(history.status, 0, history.stderr);
    assert.deepEqual(proof.scanArgs().slice(-2), [
        '--log-opts',
        '--full-history HEAD',
    ]);
    const files = proof.run({ CI: 'true' });
    assert.equal(files.status, 0, files.stderr);
    const args = proof.scanArgs();
    assert.deepEqual(args.slice(0, 3), ['detect', '--source', '.']);
    assert.equal(realpathSync(proof.scanCwd()), realpathSync(proof.root));
    assert.equal(args.at(-1), '--no-git');
    assert.equal(args.includes('--log-opts'), false);
});
