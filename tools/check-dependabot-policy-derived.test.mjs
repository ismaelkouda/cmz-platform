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

    // Clé dont l'identité ne correspond pas au nom de dépendance cherché :
    // refusée par le résolveur commun (clé et record incohérents).
    const badKey = structuredClone(lock);
    badKey.packages.consumer[2].dependencies = { dep: '^9.0.0' };
    badKey.packages['consumer/dep'] = record('other', '9.0.0');
    assert.match(
        lockRangePolicyErrors(pkg, badKey).join('\n'),
        /bun\.lock malformé : library dependency resolution: clé de paquet incohérente avec son record : consumer\/dep/
    );

    // Contexte parent dont le record est illisible : remonter est impossible.
    const badContext = structuredClone(lock);
    badContext.packages['x/y'] = [42, '', { dependencies: { missing: '^1' } }];
    assert.match(
        lockRangePolicyErrors(pkg, badContext).join('\n'),
        /bun\.lock malformé : library dependency resolution: record de paquet invalide : x\/y/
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

// ---------------------------------------------------------------------------
// Corrections après relecture A et B.
// ---------------------------------------------------------------------------

// Verrou écrit par Bun pour {"@isaacs/cliui": "8.0.2", "nano":
// "npm:nanoid@3.3.1"} : `bunx bun@<v> install --lockfile-only
// --ignore-scripts`, avec <v> = 1.4.3, 1.4.4 et 1.4.5 (tables `packages`
// identiques, intégrités retirées). La clé d'un alias porte le nom de l'ALIAS
// (`string-width-cjs`) alors que l'identité est le vrai paquet
// (`string-width@4.2.3`) ; ses dépendances imbriquées sont sous
// `string-width-cjs/…`, et `is-fullwidth-code-point` est hissé à la racine.
const BUN_ALIAS_PACKAGES = {
    '@isaacs/cliui': [
        '@isaacs/cliui@8.0.2',
        '',
        {
            dependencies: {
                'string-width': '^5.1.2',
                'string-width-cjs': 'npm:string-width@^4.2.0',
                'strip-ansi': '^7.0.1',
                'strip-ansi-cjs': 'npm:strip-ansi@^6.0.1',
                'wrap-ansi': '^8.1.0',
                'wrap-ansi-cjs': 'npm:wrap-ansi@^7.0.0',
            },
        },
    ],
    'ansi-regex': ['ansi-regex@6.6.0', ''],
    'ansi-styles': ['ansi-styles@6.2.3', ''],
    'color-convert': [
        'color-convert@2.0.1',
        '',
        { dependencies: { 'color-name': '~1.1.4' } },
    ],
    'color-name': ['color-name@1.1.4', ''],
    eastasianwidth: ['eastasianwidth@0.2.0', ''],
    'emoji-regex': ['emoji-regex@9.2.2', ''],
    'is-fullwidth-code-point': ['is-fullwidth-code-point@3.0.0', ''],
    nano: ['nanoid@3.3.1', '', { bin: { nanoid: 'bin/nanoid.cjs' } }],
    'string-width': [
        'string-width@5.1.2',
        '',
        {
            dependencies: {
                eastasianwidth: '^0.2.0',
                'emoji-regex': '^9.2.2',
                'strip-ansi': '^7.0.1',
            },
        },
    ],
    'string-width-cjs': [
        'string-width@4.2.3',
        '',
        {
            dependencies: {
                'emoji-regex': '^8.0.0',
                'is-fullwidth-code-point': '^3.0.0',
                'strip-ansi': '^6.0.1',
            },
        },
    ],
    'strip-ansi': [
        'strip-ansi@7.2.0',
        '',
        { dependencies: { 'ansi-regex': '^6.2.2' } },
    ],
    'strip-ansi-cjs': [
        'strip-ansi@6.0.1',
        '',
        { dependencies: { 'ansi-regex': '^5.0.1' } },
    ],
    'wrap-ansi': [
        'wrap-ansi@8.1.0',
        '',
        {
            dependencies: {
                'ansi-styles': '^6.1.0',
                'string-width': '^5.0.1',
                'strip-ansi': '^7.0.1',
            },
        },
    ],
    'wrap-ansi-cjs': [
        'wrap-ansi@7.0.0',
        '',
        {
            dependencies: {
                'ansi-styles': '^4.0.0',
                'string-width': '^4.1.0',
                'strip-ansi': '^6.0.0',
            },
        },
    ],
    'string-width-cjs/emoji-regex': ['emoji-regex@8.0.0', ''],
    'string-width-cjs/strip-ansi': [
        'strip-ansi@6.0.1',
        '',
        { dependencies: { 'ansi-regex': '^5.0.1' } },
    ],
    'strip-ansi-cjs/ansi-regex': ['ansi-regex@5.0.1', ''],
    'wrap-ansi-cjs/ansi-styles': [
        'ansi-styles@4.3.0',
        '',
        { dependencies: { 'color-convert': '^2.0.1' } },
    ],
    'wrap-ansi-cjs/string-width': [
        'string-width@4.2.3',
        '',
        {
            dependencies: {
                'emoji-regex': '^8.0.0',
                'is-fullwidth-code-point': '^3.0.0',
                'strip-ansi': '^6.0.1',
            },
        },
    ],
    'wrap-ansi-cjs/strip-ansi': [
        'strip-ansi@6.0.1',
        '',
        { dependencies: { 'ansi-regex': '^5.0.1' } },
    ],
    'string-width-cjs/strip-ansi/ansi-regex': ['ansi-regex@5.0.1', ''],
    'wrap-ansi-cjs/string-width/emoji-regex': ['emoji-regex@8.0.0', ''],
    'wrap-ansi-cjs/strip-ansi/ansi-regex': ['ansi-regex@5.0.1', ''],
};

function bunAliasLock() {
    return {
        workspaces: {
            '': {
                name: 'essai-alias',
                dependencies: {
                    '@isaacs/cliui': '8.0.2',
                    nano: 'npm:nanoid@3.3.1',
                },
            },
        },
        packages: structuredClone(BUN_ALIAS_PACKAGES),
    };
}

test('ALIAS : un verrou Bun avec alias npm: à dépendances hissées n’est pas malformé (B1)', () => {
    const lock = bunAliasLock();
    const pkg = { overrides: {} };
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    // L'alias est bien résolu, pas sauté : une dépendance imbriquée hors plage
    // sous l'alias est nommée avec la clé d'alias.
    lock.packages['string-width-cjs/emoji-regex'] = record(
        'emoji-regex',
        '9.2.2'
    );
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        'string-width-cjs -> emoji-regex@^8.0.0 : résolu en string-width-cjs/emoji-regex@9.2.2, hors plage (verrou périmé : le re-résoudre)',
    ]);
});

test('ALIAS : le minimum de sécurité suit l’identité d’un alias, pas son nom', () => {
    const lock = bunAliasLock();
    lock.packages.nano = record(NAME, '0.0.1');
    const errors = securityResolutionPolicyErrors(
        { devDependencies: {}, overrides: {} },
        lock
    ).join('\n');
    assert.ok(
        errors.includes(
            `${NAME}@0.0.1 (packages["nano"]) est sous le plancher sûr ${MINIMUM}`
        ),
        errors
    );
});

test('MALFORME : un même défaut atteint par plusieurs arêtes n’est dit qu’une fois (F05b)', () => {
    const { pkg, lock } = edgeFixture();
    // Le record du contexte est illisible : chacune de ses deux dépendances
    // absentes remonte vers lui et lève la même erreur.
    lock.packages.ctx = [
        42,
        '',
        { dependencies: { first: '^1.0.0', second: '^1.0.0' } },
    ];
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        'bun.lock malformé : library dependency resolution: record de paquet invalide : ctx',
    ]);
});

test('MALFORME : packages illisible, une seule erreur au lieu d’un retrait par paquet gouverné (F12a)', () => {
    const pkg = { devDependencies: {}, overrides: {} };
    for (const packages of [[], 'texte', null]) {
        const lock = { packages, workspaces: {} };
        assert.equal(securityResolutionPolicyErrors(pkg, lock).length, 1);
        assert.match(
            securityResolutionPolicyErrors(pkg, lock)[0],
            /packages doit être un objet/
        );
    }
});

// --- Surcharges hors de la table (B2, A R1, B R1) -------------------------

const FOREIGN = 'fixture-foreign';

function foreignFixture(range, installed) {
    const { pkg, lock } = greenFixture([NAME]);
    lock.packages[FOREIGN] = record(FOREIGN, installed);
    lock.packages.needs = record('needs', '1.0.0', {
        dependencies: { [FOREIGN]: '^4.0.0' },
    });
    pkg.overrides[FOREIGN] = range;
    lock.overrides[FOREIGN] = range;
    return { pkg, lock };
}

test('HORS TABLE : une surcharge caret inventée ne tait plus le contrôle des plages (F15b, F15c)', () => {
    for (const range of ['^2.6.9', '^0.2.1']) {
        const { pkg, lock } = foreignFixture(range, range.slice(1));
        // Le contrôle des plages parle : l'arête n'est pas tolérée.
        assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
            `needs -> ${FOREIGN}@^4.0.0 : résolu en ${FOREIGN}@${range.slice(1)}, hors plage (verrou périmé : le re-résoudre)`,
        ]);
        // Et la surcharge elle-même est refusée avec la consigne.
        const errors = securityResolutionPolicyErrors(pkg, lock);
        assert.ok(
            errors.some(
                (error) =>
                    error.startsWith(
                        `overrides.${FOREIGN} : surcharge hors SECURITY_OVERRIDE_MINIMUMS refusée`
                    ) &&
                    error.includes(
                        `inscrire ${FOREIGN} dans SECURITY_OVERRIDE_MINIMUMS ; sinon : retirer la surcharge`
                    )
            ),
            errors.join(' | ')
        );
    }
});

test('HORS TABLE : un plancher figé hors table est refusé même sans arête fautive (F16)', () => {
    const { pkg, lock } = foreignFixture('^4.0.0', '4.1.0');
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    assert.match(
        securityResolutionPolicyErrors(pkg, lock).join('\n'),
        /overrides\.fixture-foreign : surcharge hors SECURITY_OVERRIDE_MINIMUMS refusée/
    );
});

test('HORS TABLE : exacte, objet, sélecteur ou tilde sont refusés, seul "$<nom>" est admis', () => {
    for (const value of ['4.0.0', '~4.0.0', { '.': '^4.0.0' }, '*']) {
        const { pkg, lock } = foreignFixture('^4.0.0', '4.1.0');
        pkg.overrides[FOREIGN] = value;
        assert.ok(
            securityResolutionPolicyErrors(pkg, lock).some((error) =>
                error.startsWith(
                    `overrides.${FOREIGN} : surcharge hors SECURITY_OVERRIDE_MINIMUMS refusée`
                )
            ),
            JSON.stringify(value)
        );
    }
    const { pkg, lock } = foreignFixture('^4.0.0', '4.1.0');
    pkg.devDependencies = { [FOREIGN]: '^4.0.0' };
    pkg.overrides[FOREIGN] = `$${FOREIGN}`;
    assert.deepEqual(securityResolutionPolicyErrors(pkg, lock), []);
});

// --- Champ resolutions (B R2) ----------------------------------------------

test('RESOLUTIONS : le champ resolutions de package.json est interdit (F10a)', () => {
    const { pkg, lock } = greenFixture();
    pkg.resolutions = { [OTHER]: OTHER_MINIMUM };
    assert.deepEqual(securityResolutionPolicyErrors(pkg, lock), [
        'package.json resolutions est interdit : Bun lit aussi `resolutions` ; une seule source, `overrides`',
    ]);
    pkg.resolutions = {};
    assert.equal(securityResolutionPolicyErrors(pkg, lock).length, 1);
});

test('RESOLUTIONS : un verrou qui matérialise resolutions conseille de retirer resolutions (F10b)', () => {
    const { pkg, lock } = greenFixture([]);
    pkg.resolutions = { [OTHER]: OTHER_MINIMUM };
    lock.overrides[OTHER] = OTHER_MINIMUM;
    const errors = securityResolutionPolicyErrors(pkg, lock);
    assert.ok(
        errors.some(
            (error) =>
                error.includes(`resolutions.${OTHER}`) &&
                error.includes('retirer resolutions')
        ),
        errors.join(' | ')
    );
    assert.ok(
        !errors.some((error) =>
            error.endsWith('absent de package.json : re-résoudre le verrou')
        )
    );
});

// --- Tolérance par arête (A A2) --------------------------------------------

test('ARETES A2 : vers un FORÇAGE, seule l’arête qui refuse le minimum est tolérée', () => {
    const { pkg, lock } = greenFixture([NAME]);
    // Un autre dépendant accepte le minimum mais exige PLUS que le verrou.
    lock.packages.demanding = record('demanding', '1.0.0', {
        dependencies: { [NAME]: `>${MINIMUM}` },
    });
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        `demanding -> ${NAME}@>${MINIMUM} : résolu en ${NAME}@${MINIMUM}, hors plage (verrou périmé : le re-résoudre)`,
    ]);
    // L'arête qui refuse le minimum reste tolérée (fixture verte).
    delete lock.packages.demanding;
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
});

// --- Trous de test de B R3 --------------------------------------------------

test('CLASSE R3 : un dépendant qui épingle EXACTEMENT le minimum ne rend pas un FORÇAGE (borne)', () => {
    const lock = lockFixture();
    lock.packages.exact = record('exact', '1.0.0', {
        dependencies: { [NAME]: MINIMUM },
    });
    assert.equal(classifySecurityOverrides(lock)[NAME].kind, 'floor');
    lock.packages.below = record('below', '1.0.0', {
        dependencies: { [NAME]: `<${MINIMUM}` },
    });
    assert.equal(classifySecurityOverrides(lock)[NAME].kind, 'forcing');
});

test('PREVERSION R3 : politique pré-version du résolveur partagé (includePrerelease true, #262)', () => {
    const { pkg, lock } = edgeFixture();
    // Dans la plage : acceptée, comme le résolveur partagé l'accepte pour les
    // pairs (#262). Plus souple que Bun, qui ne produit pas un tel verrou.
    lock.packages.dep = record('dep', '2.2.0-beta.1');
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    // Hors de la plage : refusée, pré-version ou non.
    lock.packages.dep = record('dep', '3.0.0-beta.1');
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        'consumer -> dep@^2.0.0 : résolu en dep@3.0.0-beta.1, hors plage (verrou périmé : le re-résoudre)',
    ]);
});

test('CONTEXTE R3 : un workspace nommé résout dans son propre contexte avant la racine', () => {
    const { pkg, lock } = edgeFixture();
    lock.workspaces['libs/a'] = {
        name: 'lib-a',
        dependencies: { dep: '^3.0.0' },
    };
    lock.packages['lib-a'] = ['lib-a@workspace:libs/a'];
    lock.packages['lib-a/dep'] = record('dep', '3.1.0');
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), []);
    lock.packages['lib-a/dep'] = record('dep', '1.0.0');
    assert.deepEqual(lockRangePolicyErrors(pkg, lock), [
        'workspace:libs/a -> dep@^3.0.0 : résolu en lib-a/dep@1.0.0, hors plage (verrou périmé : le re-résoudre)',
    ]);
});

test('OBJET R3 : un objet dans lock.overrides ne matérialise pas une surcharge de chaîne', () => {
    const { pkg, lock } = greenFixture([NAME]);
    lock.overrides[NAME] = { '.': `^${MINIMUM}` };
    assert.ok(
        securityResolutionPolicyErrors(pkg, lock).includes(
            `bun.lock ne matérialise pas exactement overrides.${NAME}`
        )
    );
});
