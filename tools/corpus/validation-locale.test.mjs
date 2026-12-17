import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    copyFileSync,
    mkdtempSync,
    mkdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

function run(script, args = [], env = {}) {
    return spawnSync(process.execPath, ['--trace-env', script, ...args], {
        encoding: 'utf8',
        env,
    });
}

test('la validation locale ignore une racine externe même définie', () => {
    for (const [file, args] of [
        ['check-legacy-lock.mjs', []],
        ['emit-pairs.mjs', ['processing', '--report', '--dry-run']],
    ]) {
        const path = fileURLToPath(new URL(file, import.meta.url));
        const plain = run(path, args);
        assert.equal(plain.status, 0, plain.stderr);
        const other = run(path, args, { SEOS_LEGACY_ROOT: path });
        assert.equal(other.status, 0, other.stderr);
        assert.equal(other.stdout, plain.stdout);
        assert.doesNotMatch(other.stderr, /SEOS_LEGACY_ROOT/);
        assert.doesNotMatch(plain.stderr, /SEOS_LEGACY_ROOT/);
        if (args.length) {
            assert.match(other.stdout, /structural-only/);
            assert.match(other.stdout, /Legacy ref: [a-f0-9]{12}/);
            assert.doesNotMatch(other.stdout, /Legacy root|100% verified/);
        }
    }
});

test('le verrou local reste obligatoire avec sa provenance et son SHA', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'corpus-lock-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const script = join(root, 'tools/corpus/check-legacy-lock.mjs');
    mkdirSync(join(root, 'tools/corpus'), { recursive: true });
    copyFileSync(new URL('./check-legacy-lock.mjs', import.meta.url), script);
    const lock = join(root, 'legacy.lock.json');
    const valid = {
        repo: 'fixture',
        date: '2026-12-17',
        commit: 'a'.repeat(40),
    };
    assert.equal(run(script).status, 1);
    for (const value of [
        '{',
        JSON.stringify({ ...valid, repo: '' }),
        JSON.stringify({ ...valid, date: '' }),
        JSON.stringify({ ...valid, commit: 'abcd' }),
    ]) {
        writeFileSync(lock, value);
        assert.equal(run(script).status, 1);
    }
    writeFileSync(lock, JSON.stringify(valid));
    assert.equal(run(script).status, 0);
});
