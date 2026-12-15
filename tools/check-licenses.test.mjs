import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    writeFileSync,
    rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { inventoryLicenses } from './license-lock-inventory.mjs';
import { evaluateLicense } from './spdx-expression.mjs';

const permitted = new Set(['MIT', 'BSD-3-Clause', 'Apache-2.0']);

function write(root, path, value) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(value));
}

function fixture(t, { manifest, rootEdges, packages, installed = {} } = {}) {
    const root = mkdtempSync(join(tmpdir(), 'license-lock-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    write(root, 'package.json', {
        name: 'fixture',
        private: true,
        ...manifest,
    });
    write(root, 'bun.lock', {
        workspaces: { '': { name: 'fixture', ...rootEdges } },
        packages: packages ?? {},
    });
    for (const [name, data] of Object.entries(installed)) {
        write(root, `node_modules/${name}/package.json`, {
            name: name.split('/node_modules/').at(-1),
            version: '1.0.0',
            license: 'MIT',
            ...data,
        });
    }
    return root;
}

test('SPDX reconnaît la priorité de AND sur OR, les parenthèses et la casse des identifiants', () => {
    assert.equal(
        evaluateLicense('GPL-3.0-only AND MIT OR apache-2.0', permitted),
        true
    );
    assert.equal(
        evaluateLicense('GPL-3.0-only AND (MIT OR Apache-2.0)', permitted),
        false
    );
    assert.equal(evaluateLicense('(BSD-3-Clause AND MIT)', permitted), true);
    assert.equal(evaluateLicense('MIT OR GPL-3.0-only', permitted), true);
    assert.equal(evaluateLicense('(MIT AND Zlib)', permitted), false);
    assert.equal(evaluateLicense('MIT WITH LLVM-exception', permitted), false);
    assert.equal(evaluateLicense('MIT+', permitted), false);
});

test('mutants SPDX : licence manquante ou branche invalide, même si MIT suffit en OR', () => {
    for (const license of [
        undefined,
        { type: 'MIT' },
        '',
        'MIT OR made-up',
        'MIT OR (Apache-2.0',
        'MIT AND',
        'MIT, Apache-2.0',
        'MIT +',
        'MIT WITH Undefined-exception',
        'MIT OR LicenseRef-Custom',
    ]) {
        assert.throws(
            () => evaluateLicense(license, permitted),
            undefined,
            String(license)
        );
    }
});

test('le verrou distingue transitives, pairs, optionnelles et développement', (t) => {
    const root = fixture(t, {
        rootEdges: {
            dependencies: { app: '^1' },
            devDependencies: { dev: '^1' },
        },
        packages: {
            app: [
                'app@1.0.0',
                '',
                {
                    dependencies: { 'sub-package': '^1' },
                    peerDependencies: { peer: '^1', absent: '^1' },
                    optionalPeers: ['absent'],
                },
            ],
            'sub-package': ['sub-package@1.0.0', '', {}],
            peer: ['peer@1.0.0', '', {}],
            dev: ['dev@1.0.0', '', { optionalDependencies: { other: '^1' } }],
        },
        installed: { app: {}, 'sub-package': {}, peer: {}, dev: {} },
    });
    assert.deepEqual(
        [...inventoryLicenses(root).keys()],
        ['app@1.0.0', 'peer@1.0.0', 'sub-package@1.0.0']
    );
    assert.deepEqual(
        [...inventoryLicenses(root, { includeDev: true }).keys()],
        ['app@1.0.0', 'dev@1.0.0', 'peer@1.0.0', 'sub-package@1.0.0']
    );
});

test('mutant : inventaire vide', (t) => {
    assert.throws(
        () => inventoryLicenses(fixture(t)),
        /inventaire de licences vide/
    );
});

test('mutant : transitive requise manquante dans l’installation', (t) => {
    const root = fixture(t, {
        rootEdges: { dependencies: { app: '^1' } },
        packages: {
            app: ['app@1.0.0', '', { dependencies: { 'sub-package': '^1' } }],
        },
        installed: { app: {} },
    });
    assert.throws(
        () => inventoryLicenses(root),
        /dépendance locale absente : sub-package/
    );
});

test('mutant : version installée compatible mais absente du verrou', (t) => {
    const root = fixture(t, {
        rootEdges: { dependencies: { app: '^1' } },
        packages: { app: ['app@1.0.0', '', {}] },
        installed: { app: { version: '1.1.0' } },
    });
    assert.throws(
        () => inventoryLicenses(root),
        /paquet installé absent de bun.lock : app@1.1.0/
    );
});

test('les paquets embarqués sont lus sous le répertoire du parent verrouillé', (t) => {
    const root = fixture(t, {
        rootEdges: { dependencies: { app: '^1' } },
        packages: {
            app: ['app@1.0.0', '', { dependencies: { first: '^1' } }],
        },
        installed: {
            app: { bundledDependencies: ['first', 'second'] },
            'app/node_modules/first': { dependencies: { second: '^1' } },
            'app/node_modules/second': {},
        },
    });
    assert.deepEqual(
        [...inventoryLicenses(root).keys()],
        ['app@1.0.0', 'first@1.0.0', 'second@1.0.0']
    );
    write(root, 'node_modules/app/package.json', {
        name: 'app',
        version: '1.0.0',
        license: 'MIT',
    });
    assert.throws(
        () => inventoryLicenses(root),
        /paquet installé absent de bun.lock : first/
    );
});

const checkout = fileURLToPath(new URL('..', import.meta.url));
const baseline = JSON.parse(
    readFileSync(
        new URL('./fixtures/license-production-baseline.json', import.meta.url),
        'utf8'
    )
);
const lockHash = createHash('sha256')
    .update(readFileSync(join(checkout, 'bun.lock')))
    .digest('hex');
test(
    'la clôture de production conserve exactement les identités du témoin indépendant',
    {
        skip:
            lockHash !== baseline.lockSha256 &&
            'verrou postérieur à la mesure de référence',
    },
    () => {
        assert.deepEqual(
            [...inventoryLicenses(checkout).keys()].sort(),
            baseline.identities
        );
    }
);
