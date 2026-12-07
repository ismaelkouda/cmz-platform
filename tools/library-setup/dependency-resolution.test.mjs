import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
    applyDependencyOverlay,
    bunInstallArgv,
    dependencyClosureSha256,
    dependencyEdges,
    dependencyProjectionSha256,
    LockRangeError,
    resolveLockKey,
    updateRootManifest,
    validateLockEvolution,
} from './dependency-resolution.mjs';
import { materializeGitTree, readGitTree } from './git-tree.mjs';

const track = {
    catalog: 'default',
    dependency_section: 'dependencies',
    packages: { '@angular/material': '22.0.5', '@angular/cdk': '22.0.5' },
};

function git(root, ...args) {
    return execFileSync('git', ['-C', root, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
    });
}

async function init(root, files) {
    await mkdir(root);
    git(root, 'init', '-q');
    git(root, 'config', 'user.email', 'test@example.test');
    git(root, 'config', 'user.name', 'Test');
    for (const [path, content] of Object.entries(files)) {
        await writeFile(join(root, path), content);
    }
    git(root, 'add', '.');
    git(root, 'commit', '-qm', 'fixture');
}

test('mutation ciblée ajoute catalog et dépendances sans écraser une version existante', () => {
    const source = `${JSON.stringify({ dependencies: {}, devDependencies: {}, workspaces: { catalog: {}, catalogs: { tooling: {} } } }, null, 2)}\n`;
    const updated = updateRootManifest(source, track);
    const parsed = JSON.parse(updated);
    assert.equal(parsed.dependencies['@angular/material'], 'catalog:');
    assert.equal(parsed.workspaces.catalog['@angular/material'], '22.0.5');
    assert.throws(
        () => updateRootManifest(updated.replace('22.0.5', '21.0.0'), track),
        /mise à niveau globale implicite interdite/
    );
    assert.equal(updateRootManifest(updated, track), updated);
});

test('argv Bun impose scripts coupés, copies indépendantes, registre et gel', () => {
    assert.deepEqual(
        bunInstallArgv({
            frozen: true,
            registry: 'https://registry.npmjs.org',
        }),
        [
            'install',
            '--frozen-lockfile',
            '--ignore-scripts',
            '--backend=copyfile',
            '--registry=https://registry.npmjs.org',
        ]
    );
    assert.throws(
        () => bunInstallArgv({ frozen: false, registry: 'http://evil' }),
        /HTTPS/
    );
});

test('lockfile : conserve chaque record existant et n’accepte que la fermeture demandée', () => {
    const initial = JSON.stringify({
        workspaces: { '': { dependencies: {} } },
        catalog: {},
        packages: { base: ['base@1.0.0', '', {}, 'sha512-x'] },
    });
    const final = JSON.stringify({
        workspaces: {
            '': { dependencies: { '@angular/material': 'catalog:' } },
        },
        catalog: { '@angular/material': '22.0.5' },
        packages: {
            base: ['base@1.0.0', '', {}, 'sha512-x'],
            '@angular/material': [
                '@angular/material@22.0.5',
                '',
                { dependencies: { dep: '1.0.0' } },
                'sha512-y',
            ],
            dep: ['dep@1.0.0', '', {}, 'sha512-z'],
        },
    });
    const materialTrack = {
        catalog: 'default',
        dependency_section: 'dependencies',
        packages: { '@angular/material': '22.0.5' },
    };
    const result = validateLockEvolution(initial, final, materialTrack);
    assert.deepEqual(result.added, ['@angular/material', 'dep']);
    assert.throws(
        () =>
            validateLockEvolution(
                initial,
                final.replace('base@1.0.0', 'base@2.0.0'),
                materialTrack
            ),
        /préexistant modifié/
    );
    const unrelated = JSON.stringify({
        ...JSON.parse(final),
        packages: {
            ...JSON.parse(final).packages,
            surprise: ['surprise@1.0.0', '', {}, 'sha512-q'],
        },
    });
    assert.throws(
        () => validateLockEvolution(initial, unrelated, materialTrack),
        /hors fermeture : surprise/
    );
    assert.throws(
        () =>
            validateLockEvolution(
                initial,
                JSON.stringify({
                    ...JSON.parse(final),
                    overrides: { x: '1.0.0' },
                }),
                materialTrack
            ),
        /métadonnées du lockfile/
    );
});

test('empreinte de dépendance ignore les paquets indépendants mais couvre transitives et peers requis', () => {
    const manifest = JSON.stringify({
        dependencies: { target: 'catalog:' },
        devDependencies: {},
        workspaces: { catalog: { target: '1.0.0' } },
    });
    const source = {
        workspaces: { '': { dependencies: { target: 'catalog:' } } },
        catalog: { target: '1.0.0' },
        packages: {
            target: [
                'target@1.0.0',
                '',
                {
                    dependencies: { child: '1.0.0' },
                    peerDependencies: {
                        peer: '^2.0.0',
                        optional: '^3.0.0',
                    },
                    optionalPeers: ['optional'],
                },
                'sha512-target',
            ],
            child: ['child@1.0.0', '', {}, 'sha512-child'],
            peer: ['peer@2.1.0', '', {}, 'sha512-peer'],
        },
    };
    const targetTrack = {
        catalog: 'default',
        dependency_section: 'dependencies',
        packages: { target: '1.0.0' },
    };
    const baseline = dependencyClosureSha256(
        manifest,
        JSON.stringify(source),
        targetTrack
    );
    const independent = structuredClone(source);
    independent.packages.unrelated = [
        'unrelated@9.0.0',
        '',
        {},
        'sha512-unrelated',
    ];
    assert.equal(
        dependencyClosureSha256(
            manifest,
            JSON.stringify(independent),
            targetTrack
        ),
        baseline
    );
    const changed = structuredClone(source);
    changed.packages.child[3] = 'sha512-changed';
    assert.notEqual(
        dependencyClosureSha256(manifest, JSON.stringify(changed), targetTrack),
        baseline
    );
    const missing = structuredClone(source);
    delete missing.packages.peer;
    assert.throws(
        () =>
            dependencyClosureSha256(
                manifest,
                JSON.stringify(missing),
                targetTrack
            ),
        /dépendance requise absente peer/
    );
});

test('projection initiale ne dépend que des entrées du paquet cible', () => {
    const manifest = JSON.stringify({
        dependencies: { existing: '1.0.0' },
        workspaces: { catalog: {} },
    });
    const lock = {
        workspaces: { '': { dependencies: { existing: '1.0.0' } } },
        catalog: {},
        packages: {
            existing: ['existing@1.0.0', '', {}, 'sha512-existing'],
        },
    };
    const targetTrack = {
        catalog: 'default',
        dependency_section: 'dependencies',
        packages: { target: '1.0.0' },
    };
    const baseline = dependencyProjectionSha256(
        manifest,
        JSON.stringify(lock),
        targetTrack
    );
    lock.packages.unrelated = ['unrelated@1.0.0', '', {}, 'sha512-unrelated'];
    assert.equal(
        dependencyProjectionSha256(manifest, JSON.stringify(lock), targetTrack),
        baseline
    );
    lock.packages.target = ['target@1.0.0', '', {}, 'sha512-target'];
    assert.notEqual(
        dependencyProjectionSha256(manifest, JSON.stringify(lock), targetTrack),
        baseline
    );
});

test('le contrôle consomme le vrai bun.lock JSONC du dépôt', async () => {
    const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
    const lock = await readFile(join(repositoryRoot, 'bun.lock'), 'utf8');
    const result = validateLockEvolution(lock, lock, {
        catalog: 'default',
        dependency_section: 'dependencies',
        packages: {},
    });
    assert.deepEqual(result.added, []);
});

test('lockfile : résout une dépendance dans le contexte Bun de son ancêtre exact', () => {
    const initial = JSON.stringify({
        workspaces: { '': { dependencies: {} } },
        catalog: {},
        packages: {
            '@emnapi/wasi-threads': [
                '@emnapi/wasi-threads@1.0.4',
                '',
                {},
                'sha512-old',
            ],
            'unrelated/@emnapi/wasi-threads': [
                '@emnapi/wasi-threads@1.2.2',
                '',
                {},
                'sha512-unrelated',
            ],
        },
    });
    const final = JSON.stringify({
        workspaces: {
            '': {
                dependencies: { '@tailwindcss/oxide-wasm32-wasi': 'catalog:' },
            },
        },
        catalog: { '@tailwindcss/oxide-wasm32-wasi': '4.1.13' },
        packages: {
            ...JSON.parse(initial).packages,
            '@tailwindcss/oxide-wasm32-wasi': [
                '@tailwindcss/oxide-wasm32-wasi@4.1.13',
                '',
                { dependencies: { '@emnapi/core': '^1.4.5' } },
                'sha512-root',
            ],
            '@tailwindcss/oxide-wasm32-wasi/@emnapi/core': [
                '@emnapi/core@1.11.2',
                '',
                { dependencies: { '@emnapi/wasi-threads': '1.2.2' } },
                'sha512-core',
            ],
            '@tailwindcss/oxide-wasm32-wasi/@emnapi/wasi-threads': [
                '@emnapi/wasi-threads@1.2.2',
                '',
                {},
                'sha512-contextual',
            ],
        },
    });
    const result = validateLockEvolution(initial, final, {
        catalog: 'default',
        dependency_section: 'dependencies',
        packages: { '@tailwindcss/oxide-wasm32-wasi': '4.1.13' },
    });
    assert.deepEqual(result.added, [
        '@tailwindcss/oxide-wasm32-wasi',
        '@tailwindcss/oxide-wasm32-wasi/@emnapi/core',
        '@tailwindcss/oxide-wasm32-wasi/@emnapi/wasi-threads',
    ]);
    assert.ok(
        result.reachable.includes(
            '@tailwindcss/oxide-wasm32-wasi/@emnapi/wasi-threads'
        )
    );
    assert.ok(!result.reachable.includes('unrelated/@emnapi/wasi-threads'));
});

test('overlay clos remplace uniquement package.json et bun.lock puis revérifie le tree', async (t) => {
    const root = await mkdtemp(join(tmpdir(), 'cmz-overlay-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const repo = join(root, 'repo');
    const workspace = join(root, 'workspace');
    await mkdir(workspace);
    await init(repo, {
        'package.json': '{}\n',
        'bun.lock': '{"packages":{}}\n',
        keep: 'same',
    });
    const tree = readGitTree(repo);
    materializeGitTree(tree, workspace);
    const manifest = '{"name":"final"}\n';
    const lock = '{"packages":{"x":["x@1.0.0"]}}\n';
    const inventory = applyDependencyOverlay(tree, workspace, {
        'package.json': manifest,
        'bun.lock': lock,
    });
    assert.deepEqual(
        inventory.map(({ path }) => path),
        ['package.json', 'bun.lock']
    );
    assert.equal(
        await readFile(join(workspace, 'package.json'), 'utf8'),
        manifest
    );
    assert.equal(await readFile(join(workspace, 'keep'), 'utf8'), 'same');
    await writeFile(join(workspace, 'keep'), 'drift');
    assert.throws(
        () =>
            applyDependencyOverlay(tree, workspace, {
                'package.json': manifest,
                'bun.lock': lock,
            }),
        /OID différent du tree/
    );
});

test('résolveur exporté : arêtes typées, plage violée distincte d un verrou malformé', () => {
    const record = [
        'parent@1.0.0',
        '',
        {
            dependencies: { a: '^1.0.0' },
            optionalDependencies: { b: '^2.0.0' },
            peerDependencies: { c: '^3.0.0' },
            optionalPeers: ['c'],
        },
    ];
    assert.deepEqual(dependencyEdges(record), [
        { name: 'a', spec: '^1.0.0', optional: false, kind: 'dependencies' },
        {
            name: 'b',
            spec: '^2.0.0',
            optional: true,
            kind: 'optionalDependencies',
        },
        { name: 'c', spec: '^3.0.0', optional: true, kind: 'peerDependencies' },
    ]);
    assert.deepEqual(dependencyEdges(['x@1.0.0']), []);

    const packages = {
        parent: record,
        a: ['a@1.5.0'],
        'parent/b': ['b@2.1.0'],
    };
    assert.equal(resolveLockKey(packages, 'parent', 'a', '^1.0.0'), 'a');
    assert.equal(resolveLockKey(packages, 'parent', 'b', '^2.0.0'), 'parent/b');
    assert.equal(resolveLockKey(packages, 'parent', 'absent', '^1.0.0'), null);
    assert.throws(
        () => resolveLockKey(packages, 'parent', 'a', '^2.0.0'),
        (error) =>
            error instanceof LockRangeError &&
            error.key === 'a' &&
            error.version === '1.5.0' &&
            error.message ===
                'library dependency resolution: a@1.5.0 ne satisfait pas a@^2.0.0'
    );
    assert.throws(
        () => resolveLockKey({ 'x/a': ['b@1.0.0'] }, 'x', 'a', '^1.0.0'),
        (error) =>
            !(error instanceof LockRangeError) &&
            /incohérente/.test(error.message)
    );
});

test('résolveur exporté : une clé est un chemin de noms de dépendance (alias npm:, portées)', () => {
    // Disposition écrite par Bun pour un alias à dépendances hissées : la clé
    // `string-width-cjs` a pour identité `string-width@4.2.3`.
    const packages = {
        'is-fullwidth-code-point': ['is-fullwidth-code-point@3.0.0'],
        'string-width-cjs': ['string-width@4.2.3'],
        'string-width-cjs/emoji-regex': ['emoji-regex@8.0.0'],
        '@scope/outer': ['@scope/outer@1.0.0'],
        '@scope/outer/@scope/inner': ['@scope/inner@2.0.0'],
        '@scope/inner': ['@scope/inner@1.0.0'],
        '@scope/outer/leaf': ['leaf@1.0.0'],
        'other-alias': ['real@1.0.0'],
    };
    // Dépendance hissée à la racine, vue depuis le contexte d'un alias.
    assert.equal(
        resolveLockKey(
            packages,
            'string-width-cjs',
            'is-fullwidth-code-point',
            '^3.0.0'
        ),
        'is-fullwidth-code-point'
    );
    assert.equal(
        resolveLockKey(packages, 'string-width-cjs', 'emoji-regex', '^8.0.0'),
        'string-width-cjs/emoji-regex'
    );
    // Contexte scopé : la portée `@scope/nom` reste un seul segment.
    assert.equal(
        resolveLockKey(packages, '@scope/outer', '@scope/inner', '^2.0.0'),
        '@scope/outer/@scope/inner'
    );
    assert.throws(
        () =>
            resolveLockKey(packages, '@scope/outer', '@scope/inner', '^1.0.0'),
        (error) =>
            error instanceof LockRangeError &&
            error.key === '@scope/outer/@scope/inner'
    );
    // Remontée depuis un contexte scopé imbriqué : le parent est
    // `@scope/outer`, pas `@scope/outer/@scope`.
    assert.equal(
        resolveLockKey(packages, '@scope/outer/@scope/inner', 'leaf', '^1.0.0'),
        '@scope/outer/leaf'
    );
    // Un vrai verrou malformé reste refusé : record de contexte illisible.
    assert.throws(
        () =>
            resolveLockKey({ 'bad/ctx': [42] }, 'bad/ctx', 'missing', '^1.0.0'),
        /record de paquet invalide : bad\/ctx/
    );
});

test('résolveur exporté : politique pré-version historique (includePrerelease true, #262)', () => {
    // Plus souple que Bun, qui refuse 1.1.0-beta.1 pour ^1.0.0 ; Bun ne
    // produit pas un tel verrou. Hors de la plage, la pré-version reste refusée.
    const packages = { dep: ['dep@1.1.0-beta.1'] };
    assert.equal(resolveLockKey(packages, '', 'dep', '^1.0.0'), 'dep');
    assert.equal(resolveLockKey(packages, '', 'dep', '^1.1.0-beta.0'), 'dep');
    assert.throws(
        () => resolveLockKey(packages, '', 'dep', '^2.0.0'),
        LockRangeError
    );
});
