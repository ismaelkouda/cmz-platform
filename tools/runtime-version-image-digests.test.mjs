import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import semver from 'semver';
import {
    alignmentPlan,
    checkPlan,
    identityOf,
    SOURCE_PATHS,
    versions,
} from './runtime-version-policy.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = Object.fromEntries(
    SOURCE_PATHS.map((file) => [file, readFileSync(join(root, file), 'utf8')])
);
const repo = 'fixture/repo';
const main = 'a'.repeat(40);
const pr = {
    number: 1,
    state: 'open',
    mergeable: true,
    user: { login: 'dependabot[bot]' },
    base: { sha: main, ref: 'main', repo: { full_name: repo } },
    head: {
        sha: 'b'.repeat(40),
        ref: 'dependabot/docker/runtime-next',
        repo: { full_name: repo },
    },
};
const identity = identityOf(pr, repo, main);
const current = versions(base);
const version = semver.inc(current.bunSource, 'patch');
const ref = `oven/bun:${version}-debian`;
const official = 'sha256:' + '8'.repeat(64);
const wrong = 'sha256:' + '9'.repeat(64);
const source = {
    ...base,
    'package.json': base['package.json'].replace(
        '"packageManager": "bun@' + current.bunSource + '"',
        '"packageManager": "bun@' + version + '"'
    ),
};
function propose(candidate, resolveDigest) {
    const paths = SOURCE_PATHS.filter((path) => candidate[path] !== base[path]);
    return alignmentPlan(
        base,
        candidate,
        identity,
        paths,
        undefined,
        resolveDigest
    );
}

test('alignement épinglé dans les deux sens, digest concurrent et retrait refusés', () => {
    const resolveDigest = (image) => {
        assert.equal(image, ref);
        return official;
    };
    const plan = propose(source, resolveDigest);
    assert.equal(plan.editPath, 'Dockerfile');
    assert.ok(plan.postFiles.Dockerfile.includes(ref + '@' + official));
    assert.deepEqual(
        checkPlan(plan, base, repo, main, undefined, resolveDigest),
        plan
    );
    assert.throws(
        () => checkPlan(plan, base, repo, main, undefined, () => wrong),
        /plan altéré/
    );
    const from = {
        ...base,
        Dockerfile: base.Dockerfile.replace(
            'oven/bun:' +
                current.bunImage +
                '-debian@' +
                current.imageDigests.bunImage,
            ref + '@' + official
        ),
    };
    assert.notEqual(from.Dockerfile, base.Dockerfile);
    assert.equal(propose(from, resolveDigest).editPath, 'package.json');
    const stale = {
        ...from,
        Dockerfile: from.Dockerfile.replace(official, wrong),
    };
    const before = structuredClone(stale);
    assert.throws(
        () => propose(stale, resolveDigest),
        /empreinte différente du tag officiel/
    );
    assert.deepEqual(stale, before);
    assert.throws(
        () => propose(from, () => null),
        /empreinte officielle introuvable/
    );
    const unpinned = {
        ...from,
        Dockerfile: from.Dockerfile.replace('@' + official, ''),
    };
    assert.throws(
        () => propose(unpinned, resolveDigest),
        /empreinte supprimée/
    );
});

test('la vraie CLI refuse une résolution en échec, sans écrire de plan ni de source', (t) => {
    const directory = mkdtempSync(join(tmpdir(), 'runtime-digest-'));
    t.after(() => rmSync(directory, { recursive: true, force: true }));
    const candidate = join(directory, 'candidate');
    mkdirSync(candidate);
    for (const [file, contents] of Object.entries(source))
        writeFileSync(join(candidate, file), contents);
    writeFileSync(join(directory, 'pr.json'), JSON.stringify(pr));
    writeFileSync(
        join(directory, 'files.json'),
        JSON.stringify([{ filename: 'package.json' }])
    );
    writeFileSync(join(directory, 'docker'), '#!/bin/sh\nexit 12\n', {
        mode: 0o755,
    });
    const plan = join(directory, 'plan.json');
    const result = spawnSync(
        process.execPath,
        [
            join(root, 'tools/runtime-version-policy.mjs'),
            'propose',
            directory,
            plan,
        ],
        {
            env: {
                ...process.env,
                PATH: directory + ':' + process.env.PATH,
                GITHUB_REPOSITORY: repo,
                RUNTIME_MAIN_SHA: main,
            },
            encoding: 'utf8',
        }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /empreinte officielle introuvable/);
    assert.equal(existsSync(plan), false);
    for (const [file, contents] of Object.entries(source)) {
        assert.equal(readFileSync(join(candidate, file), 'utf8'), contents);
    }
});

test('une republication du même tag reste une PR d’image sans modification de runtime', () => {
    const candidate = {
        ...base,
        Dockerfile: base.Dockerfile.replace(
            current.imageDigests.bunImage,
            official
        ),
    };
    assert.notEqual(candidate.Dockerfile, base.Dockerfile);
    assert.equal(
        propose(candidate, (image) => {
            assert.equal(image, `oven/bun:${current.bunImage}-debian`);
            return official;
        }),
        null
    );
    assert.throws(
        () => propose(candidate, () => wrong),
        /empreinte différente du tag officiel/
    );
});
