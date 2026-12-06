import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
    classifySecurityOverrides,
    lockRangePolicyErrors,
    lockSpecRange,
    SECURITY_OVERRIDE_MINIMUMS,
    securityResolutionPolicyErrors,
} from './check-dependabot-policy.mjs';
import { parseJsonc } from './check-library-setup-deps.mjs';

// Règle dérivée : un paquet de SECURITY_OVERRIDE_MINIMUMS est un FORÇAGE si un
// dépendant REQUIS déclare une plage qui n'intersecte pas `>=minimum`, un
// PLANCHER sinon. Aucun nom de paquet n'est écrit ici : tout vient de la table.
const ENTRIES = Object.entries(SECURITY_OVERRIDE_MINIMUMS);
const [NAME, MINIMUM] = ENTRIES[0];
const [OTHER, OTHER_MINIMUM] = ENTRIES[1];
const BELOW = `<${MINIMUM}`;

function record(name, version, metadata = {}) {
    return [`${name}@${version}`, '', metadata];
}

/** Verrou où chaque paquet gouverné est installé à son minimum. */
function lockFixture({ forcing = [], overrides = {} } = {}) {
    const packages = Object.fromEntries(
        ENTRIES.map(([name, version]) => [name, record(name, version)])
    );
    // Un dépendant accepte >=minimum pour chaque PLANCHER.
    packages.accepting = record('accepting', '1.0.0', {
        dependencies: Object.fromEntries(
            ENTRIES.map(([name, version]) => [name, `^${version}`])
        ),
    });
    for (const name of forcing) {
        packages[`refusing-${name}`] = record(`refusing-${name}`, '1.0.0', {
            dependencies: {
                [name]: `<${SECURITY_OVERRIDE_MINIMUMS[name]}`,
            },
        });
    }
    return { overrides, packages, workspaces: { '': { name: 'root' } } };
}

function pkgFor(forcing, extra = {}) {
    return {
        devDependencies: {},
        overrides: {
            ...Object.fromEntries(
                forcing.map((name) => [
                    name,
                    `^${SECURITY_OVERRIDE_MINIMUMS[name]}`,
                ])
            ),
            ...extra,
        },
    };
}

function greenFixture(forcing = [NAME]) {
    const lock = lockFixture({ forcing });
    const pkg = pkgFor(forcing);
    lock.overrides = { ...pkg.overrides };
    return { pkg, lock };
}

test('DERIVEE : la fixture verte est un FORÇAGE et des PLANCHERS, sans erreur', () => {
    const { pkg, lock } = greenFixture();
    const classes = classifySecurityOverrides(lock);
    assert.equal(classes[NAME].kind, 'forcing');
    assert.deepEqual(classes[NAME].blockers, [
        `refusing-${NAME} -> ${NAME}@${BELOW}`,
    ]);
    assert.equal(classes[OTHER].kind, 'floor');
    assert.deepEqual(securityResolutionPolicyErrors(pkg, lock), []);
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
});

test('DERIVEE r1 : PLANCHER avec surcharge, rouge pour chaque paquet de la table', () => {
    for (const [name, minimum] of ENTRIES) {
        const { pkg, lock } = greenFixture([]);
        pkg.overrides[name] = `^${minimum}`;
        lock.overrides[name] = `^${minimum}`;
        const errors = securityResolutionPolicyErrors(pkg, lock);
        assert.ok(
            errors.some(
                (error) =>
                    error.startsWith(
                        `overrides.${name} doit être retiré : PLANCHER`
                    ) && error.includes(`>=${minimum}`)
            ),
            `${name}: ${errors.join(' | ')}`
        );
    }
});

test('DERIVEE r2 : FORÇAGE sans surcharge, rouge pour chaque paquet de la table', () => {
    for (const [name, minimum] of ENTRIES) {
        const { pkg, lock } = greenFixture([name]);
        delete pkg.overrides[name];
        delete lock.overrides[name];
        const errors = securityResolutionPolicyErrors(pkg, lock);
        assert.ok(
            errors.some(
                (error) =>
                    error.includes(
                        `overrides.${name} doit valoir '^${minimum}'`
                    ) &&
                    error.includes('FORÇAGE') &&
                    error.includes(`refusing-${name} -> ${name}@<${minimum}`)
            ),
            `${name}: ${errors.join(' | ')}`
        );
    }
});

test('DERIVEE r2 : le FORÇAGE bloqué par une optionnelle ou un workspace est reconnu', () => {
    const lock = lockFixture();
    lock.packages.optional = record('optional', '1.0.0', {
        optionalDependencies: { [NAME]: BELOW },
    });
    assert.equal(classifySecurityOverrides(lock)[NAME].kind, 'forcing');

    for (const field of [
        'dependencies',
        'devDependencies',
        'optionalDependencies',
    ]) {
        const viaWorkspace = lockFixture();
        viaWorkspace.workspaces['apps/x'] = {
            name: 'x',
            [field]: { [NAME]: BELOW },
        };
        assert.equal(
            classifySecurityOverrides(viaWorkspace)[NAME].kind,
            'forcing',
            field
        );
    }
});

test('DERIVEE r3 : un pair qui refuse le minimum est ignoré (PLANCHER)', () => {
    const lock = lockFixture();
    lock.packages.host = record('host', '1.0.0', {
        peerDependencies: { [NAME]: BELOW },
        optionalPeers: [NAME],
    });
    assert.equal(classifySecurityOverrides(lock)[NAME].kind, 'floor');
    const edges = lockRangePolicyErrors(pkgFor([]), lock);
    assert.deepEqual(edges, []);
});

test('DERIVEE r4 : résolution sous le minimum, à toute profondeur, avec ou sans surcharge', () => {
    for (const forcing of [[NAME], []]) {
        const { pkg, lock } = greenFixture(forcing);
        lock.packages[`deep/er/${NAME}`] = record(NAME, '0.0.1');
        const errors = securityResolutionPolicyErrors(pkg, lock).join('\n');
        assert.ok(
            errors.includes(
                `${NAME}@0.0.1 (packages["deep/er/${NAME}"]) est sous le plancher sûr ${MINIMUM}`
            ),
            `${forcing.length}: ${errors}`
        );
    }
});

test('DERIVEE r4 : une version invalide sans surcharge reste nommée, sans doublon', () => {
    const { pkg, lock } = greenFixture([]);
    lock.packages[NAME] = [42];
    assert.deepEqual(
        securityResolutionPolicyErrors(pkg, lock).filter((error) =>
            error.includes(NAME)
        ),
        [`résolution ${NAME} absente ou invalide dans bun.lock (42)`]
    );
});

test('DERIVEE r5 : un verrou qui matérialise encore une surcharge absente de package.json est rouge', () => {
    const { pkg, lock } = greenFixture([]);
    lock.overrides[NAME] = `^${MINIMUM}`;
    assert.deepEqual(securityResolutionPolicyErrors(pkg, lock), [
        `bun.lock matérialise encore overrides.${NAME}, absent de package.json : re-résoudre le verrou`,
    ]);
});

test('DERIVEE r6 : PLANCHER sans surcharge et FORÇAGE avec surcharge, verts', () => {
    const { pkg, lock } = greenFixture([]);
    assert.deepEqual(securityResolutionPolicyErrors(pkg, lock), []);
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    assert.deepEqual(Object.keys(pkg.overrides), []);
});

function edgeFixture() {
    const { pkg, lock } = greenFixture([NAME]);
    lock.packages.consumer = record('consumer', '1.0.0', {
        dependencies: { dep: '^2.0.0' },
    });
    lock.packages.dep = record('dep', '2.1.0');
    return { pkg, lock };
}

test('ARETES : une arête résolue dans sa plage est verte', () => {
    const { pkg, lock } = edgeFixture();
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
});

test('ARETES r7 : une arête hors plage, non tolérée, est rouge et nommée', () => {
    const { pkg, lock } = edgeFixture();
    lock.packages.dep = record('dep', '1.9.0');
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        'consumer -> dep@^2.0.0 : résolu en dep@1.9.0, hors plage (verrou périmé : le re-résoudre)',
    ]);
});

test('ARETES r7 : une arête hors plage vers un PLANCHER n’est pas tolérée', () => {
    const { pkg, lock } = greenFixture([NAME]);
    lock.packages.consumer = record('consumer', '1.0.0', {
        dependencies: {
            [OTHER]: `^${Number(OTHER_MINIMUM.split('.')[0]) + 1}.0.0`,
        },
    });
    const errors = lockRangePolicyErrors(pkg, lock);
    assert.equal(errors.length, 1);
    assert.match(errors[0], new RegExp(`^consumer -> ${OTHER}@\\^`));
});

test('ARETES r8 : une arête hors plage vers un FORÇAGE est tolérée', () => {
    const { pkg, lock } = greenFixture([NAME]);
    // refusing-NAME exige <minimum, le verrou résout à minimum : hors plage.
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    // Si la surcharge disparaît, le FORÇAGE n'est plus atteignable côté
    // package.json, mais l'arête reste tolérée : c'est securityResolutionPolicyErrors
    // qui exige la surcharge.
    delete pkg.overrides[NAME];
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    assert.ok(
        securityResolutionPolicyErrors(pkg, lock).some((error) =>
            error.includes(`overrides.${NAME} doit valoir`)
        )
    );
});

test('ARETES r8 : une surcharge non sécuritaire déclarée (vite) tolère ses arêtes, un autre paquet non', () => {
    const { pkg, lock } = edgeFixture();
    lock.packages.vite = record('vite', '8.4.0');
    lock.packages.builder = record('builder', '1.0.0', {
        dependencies: { vite: '8.3.5' },
    });
    assert.match(
        lockRangePolicyErrors(pkg, lock).join('\n'),
        /builder -> vite@8\.3\.5/
    );
    pkg.overrides.vite = '$vite';
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
});

test('ARETES r9 : un pair hors plage est ignoré, une dépendance requise absente est rouge', () => {
    const { pkg, lock } = edgeFixture();
    lock.packages.consumer[2].peerDependencies = {
        dep: '^9.0.0',
        nowhere: '^1',
    };
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    lock.packages.consumer[2].dependencies.nowhere = '^1.0.0';
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        'consumer : dépendance requise nowhere@^1.0.0 absente de bun.lock',
    ]);
    // Une dépendance optionnelle absente est permise.
    delete lock.packages.consumer[2].dependencies.nowhere;
    lock.packages.consumer[2].optionalDependencies = { nowhere: '^1.0.0' };
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
});

test('ARETES r10 : une arête de workspace hors plage est rouge, y compris dans un workspace nommé', () => {
    const { pkg, lock } = edgeFixture();
    lock.workspaces['libs/a'] = {
        name: 'lib-a',
        devDependencies: { dep: '^3.0.0' },
    };
    lock.packages['lib-a'] = ['lib-a@workspace:libs/a'];
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        'workspace:libs/a -> dep@^3.0.0 : résolu en dep@2.1.0, hors plage (verrou périmé : le re-résoudre)',
    ]);
});

test('ARETES r11 : la résolution suit les contextes imbriqués du verrou', () => {
    const { pkg, lock } = edgeFixture();
    lock.packages.dep = record('dep', '1.0.0');
    lock.packages['consumer/dep'] = record('dep', '2.5.0');
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
});

test('SPECS : chaque spécification non semver est traitée explicitement', () => {
    const lock = {
        catalog: { cat: '^1.0.0' },
        catalogs: { tooling: { tool: '2.0.0' } },
    };
    const cases = [
        ['workspace:*', 'skip'],
        ['workspace:^1.0.0', 'skip'],
        ['npm:other@^1.0.0', 'skip'],
        ['git+https://example.invalid/r.git#main', 'skip'],
        ['github:owner/repo', 'skip'],
        ['owner/repo', 'skip'],
        ['file:../local', 'skip'],
        ['link:../local', 'skip'],
        ['https://example.invalid/pkg.tgz', 'skip'],
        ['latest', 'skip'],
        ['next', 'skip'],
        ['^1.2.3', 'range'],
        ['*', 'range'],
    ];
    for (const [spec, expected] of cases) {
        const result = lockSpecRange(lock, 'p', spec);
        assert.ok(
            Object.hasOwn(result, expected),
            `${spec}: ${JSON.stringify(result)}`
        );
        assert.equal(Object.hasOwn(result, 'malformed'), false, spec);
    }
    assert.deepEqual(lockSpecRange(lock, 'cat', 'catalog:'), {
        range: '^1.0.0',
    });
    assert.deepEqual(lockSpecRange(lock, 'cat', 'catalog:default'), {
        range: '^1.0.0',
    });
    assert.deepEqual(lockSpecRange(lock, 'tool', 'catalog:tooling'), {
        range: '2.0.0',
    });
    assert.ok(lockSpecRange(lock, 'ghost', 'catalog:').malformed);
    assert.ok(lockSpecRange(lock, 'cat', 'catalog:inconnu').malformed);
    assert.ok(lockSpecRange(lock, 'p', 42).malformed);
});

test('SPECS : aucune spécification non semver ne bloque ni ne fait échouer le contrôle des arêtes', () => {
    const { pkg, lock } = edgeFixture();
    const specs = {
        a: 'workspace:*',
        b: 'npm:real@^1.0.0',
        c: 'git+ssh://git@example.invalid/r.git',
        d: 'owner/repo',
        e: 'latest',
        f: 'file:../x',
        [NAME]: 'workspace:*',
    };
    lock.packages.odd = record('odd', '1.0.0', { dependencies: specs });
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    assert.equal(classifySecurityOverrides(lock)[NAME].kind, 'forcing');
    const floorLock = lockFixture();
    floorLock.packages.odd = record('odd', '1.0.0', { dependencies: specs });
    assert.equal(classifySecurityOverrides(floorLock)[NAME].kind, 'floor');
});

test('SPECS : un catalog: résolu par le verrou bloque ou accepte comme une plage', () => {
    const lock = lockFixture();
    lock.catalog = { [NAME]: BELOW };
    lock.workspaces['apps/c'] = {
        name: 'c',
        dependencies: { [NAME]: 'catalog:' },
    };
    assert.equal(classifySecurityOverrides(lock)[NAME].kind, 'forcing');
    lock.catalog = { [NAME]: `^${MINIMUM}` };
    assert.equal(classifySecurityOverrides(lock)[NAME].kind, 'floor');
});

test('MALFORME : verrou, record, clé et spécification incohérents sont rouges et nommés', () => {
    const { pkg, lock } = edgeFixture();
    assert.match(
        lockRangePolicyErrors(pkg, { packages: [] })[0],
        /packages doit être un objet/
    );
    assert.match(
        lockRangePolicyErrors(pkg, {})[0],
        /packages doit être un objet/
    );

    const badRecord = structuredClone(lock);
    badRecord.packages.broken = 'pas-un-tableau';
    assert.ok(
        lockRangePolicyErrors(pkg, badRecord).includes(
            'bun.lock packages[broken] : record mal formé'
        )
    );

    const badKey = structuredClone(lock);
    badKey.packages['wrong/dep'] = record('other', '1.0.0');
    badKey.packages.consumer[2].dependencies = { dep: '^9.0.0' };
    badKey.packages['consumer/dep'] = record('dep', '9.0.0');
    // Une clé dont l'identité ne correspond pas à son dernier segment est
    // refusée par le résolveur commun quand elle sert de contexte.
    badKey.packages['wrong/dep'][2] = { dependencies: { dep: '^1' } };
    assert.match(
        lockRangePolicyErrors(pkg, badKey).join('\n'),
        /bun\.lock malformé : library dependency resolution: clé de paquet incohérente/
    );

    const badSpec = structuredClone(lock);
    badSpec.packages.consumer[2].dependencies = { dep: 42 };
    assert.deepEqual(lockRangePolicyErrors(pkg, badSpec), [
        'bun.lock consumer : spécification de dep non textuelle',
    ]);

    const noCatalog = structuredClone(lock);
    noCatalog.workspaces['apps/c'] = {
        name: 'c',
        dependencies: { x: 'catalog:' },
    };
    assert.match(
        lockRangePolicyErrors(pkg, noCatalog).join('\n'),
        /entrée de catalogue absente/
    );
});

test('REEL : le package.json et le bun.lock du dépôt respectent la règle dérivée', () => {
    const root = new URL('../', import.meta.url);
    const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
    const lock = parseJsonc(
        readFileSync(new URL('bun.lock', root), 'utf8'),
        'bun.lock'
    );
    assert.deepEqual(securityResolutionPolicyErrors(pkg, lock), []);
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    const classes = classifySecurityOverrides(lock);
    for (const [name, { kind }] of Object.entries(classes)) {
        assert.equal(
            Object.hasOwn(pkg.overrides, name),
            kind === 'forcing',
            name
        );
    }
});
