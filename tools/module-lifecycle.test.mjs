import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    chmod,
    copyFile,
    cp,
    lstat,
    mkdir,
    mkdtemp,
    readFile,
    rm,
    symlink,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';

import ts from 'typescript';

import {
    compositionSha256,
    loadCompositionRegistry,
} from './generator-platform/core/composition-registry.mjs';

const REPOSITORY = fileURLToPath(new URL('..', import.meta.url));
const MODULE = 'lifecycle-proof';
const QUERY_MODULE = 'lifecycle-proof-query';
const CONFIG_FILES = [
    'eslint.config.mjs',
    'tsconfig.base.json',
    'knip.json',
    'package.json',
    'bun.lock',
];

async function write(path, content) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content);
}

async function exists(path) {
    try {
        await readFile(path);
        return true;
    } catch (error) {
        if (error.code === 'EISDIR') return true;
        if (error.code === 'ENOENT') return false;
        throw error;
    }
}

async function copyLifecycleTools(root) {
    const toolDirectories = ['tools/generator-platform', 'tools/library-setup'];
    for (const directory of toolDirectories) {
        await cp(join(REPOSITORY, directory), join(root, directory), {
            recursive: true,
        });
    }

    // Les CLI lancées en sous-processus servent de points d’entrée. Les autres
    // modules suivent les imports relatifs, y compris hors des dossiers copiés.
    const registry = loadCompositionRegistry(REPOSITORY);
    const modules = new Set([
        'tools/create-module.mjs',
        'tools/retire-module.mjs',
        'tools/check-no-orphan-references.mjs',
        'tools/check-removed-module-tombstones.mjs',
        ...Object.values(registry.byKind).map(
            ({ generatorScript }) => generatorScript
        ),
    ]);
    for (const module of modules) {
        const source = join(REPOSITORY, module);
        const { importedFiles } = ts.preProcessFile(
            await readFile(source, 'utf8'),
            true,
            true
        );
        for (const { fileName } of importedFiles) {
            if (fileName.startsWith('./') || fileName.startsWith('../')) {
                modules.add(join(dirname(module), fileName));
            }
        }
        if (
            !toolDirectories.some((directory) =>
                module.startsWith(`${directory}/`)
            )
        ) {
            const target = join(root, module);
            await mkdir(dirname(target), { recursive: true });
            await copyFile(source, target);
        }
    }
}

async function createWorkspace(
    t,
    {
        moduleName = MODULE,
        definitionRelativePath = 'tools/generator-platform/sources/newsletter-subscribe.definition.json',
    } = {}
) {
    const root = await mkdtemp(join(tmpdir(), 'cmz-module-lifecycle-'));
    const external = await mkdtemp(join(tmpdir(), 'cmz-module-definition-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    t.after(() => rm(external, { recursive: true, force: true }));

    await mkdir(join(root, 'libs'), { recursive: true });
    await copyLifecycleTools(root);
    await symlink(
        join(REPOSITORY, 'node_modules'),
        join(root, 'node_modules'),
        'dir'
    );
    for (const file of CONFIG_FILES)
        await copyFile(join(REPOSITORY, file), join(root, file));
    await write(
        join(root, '.gitignore'),
        '/node_modules\n/.cmz/create-module-transactions/\n/.cmz/retire-module-transactions/\n'
    );
    // retire-module conserve les gates globales post-retrait. La portée réduite
    // de create-module est prouvée séparément par create-module-gates.test.
    for (const script of [
        'check-project-names.mjs',
        'check-project-targets.mjs',
        'check-declared-deps.mjs',
    ])
        await write(
            join(root, 'tools', script),
            `console.log('fixture gate ok');\n`
        );
    await write(
        join(root, 'tools/generate-status.mjs'),
        `console.log('fixture docs ok');\n`
    );

    const initialized = spawnSync('git', ['init', '--quiet'], {
        cwd: root,
        encoding: 'utf8',
    });
    assert.equal(initialized.status, 0, initialized.stderr);

    const definition = JSON.parse(
        await readFile(join(REPOSITORY, definitionRelativePath), 'utf8')
    );
    definition.feature = {
        id: moduleName,
        name: 'Lifecycle proof',
        description: 'Disposable lifecycle proof.',
    };
    const definitionPath = join(external, 'definition.json');
    await write(definitionPath, `${JSON.stringify(definition, null, 2)}\n`);

    const bin = join(root, 'bin');
    await write(
        join(root, 'tools/fake-nx-graph.mjs'),
        `import { execFileSync } from 'node:child_process';\nimport { readFileSync } from 'node:fs';\nconst base = JSON.parse(process.env.CMZ_FAKE_NX_GRAPH);\nconst paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'apps', 'libs'], { encoding: 'utf8' }).split('\\0').filter((path) => path.endsWith('/project.json'));\nconst omitted = process.env.CMZ_FAKE_NX_OMIT;\nconst names = paths.map((path) => JSON.parse(readFileSync(path, 'utf8')).name).filter((name) => name !== omitted).sort();\nconst nodes = Object.fromEntries(names.map((name) => [name, base.graph.nodes[name] || { name }]));\nconst dependencies = Object.fromEntries(names.map((name) => [name, base.graph.dependencies[name] || []]));\nprocess.stdout.write(JSON.stringify({ graph: { nodes, dependencies } }));\n`
    );
    await write(
        join(bin, 'bun'),
        [
            '#!/bin/sh',
            'if [ "$CMZ_FAKE_BUN_MODE" = "kill" ]; then kill -KILL "$PPID"; fi',
            'if [ "$CMZ_FAKE_BUN_MODE" = "fail" ]; then exit 42; fi',
            'exit 0',
        ].join('\n') + '\n'
    );
    await write(
        join(bin, 'bunx'),
        [
            '#!/bin/sh',
            'if [ "$1 $2 $3" = "nx graph --file=stdout" ]; then',
            '  node "$PWD/tools/fake-nx-graph.mjs"',
            '  exit 0',
            'fi',
            'if [ "$1 $2" = "nx run" ] || [ "$1 $2" = "nx run-many" ]; then',
            '  if [ "$CMZ_FAKE_NX_FAIL" = "true" ]; then exit 42; fi',
            '  exit 0',
            'fi',
            'if [ "$1 $2" = "prettier --check" ]; then',
            '  if [ "$CMZ_FAKE_PRETTIER_FAIL" = "true" ]; then exit 42; fi',
            '  exit 0',
            'fi',
            'exit 64',
        ].join('\n') + '\n'
    );
    await chmod(join(bin, 'bun'), 0o755);
    await chmod(join(bin, 'bunx'), 0o755);
    return { root, definitionPath, bin };
}

function execute(
    root,
    bin,
    script,
    args,
    extraEnv = {},
    { moduleName = MODULE, layers = ['application', 'data', 'domain'] } = {}
) {
    const names = layers.map((layer) => `@cmz/${moduleName}-${layer}`);
    const nodes = Object.fromEntries(names.map((name) => [name, { name }]));
    const dependencies = Object.fromEntries(names.map((name) => [name, []]));
    return spawnSync(process.execPath, [join(root, 'tools', script), ...args], {
        cwd: root,
        encoding: 'utf8',
        env: {
            ...process.env,
            PATH: `${bin}:${process.env.PATH || ''}`,
            CMZ_FAKE_NX_GRAPH: JSON.stringify({
                graph: { nodes, dependencies },
            }),
            ...extraEnv,
        },
    });
}

test('la copie du cycle de vie charge le contrôle nginx et ses imports', async (t) => {
    const { root } = await createWorkspace(t);
    const checker = pathToFileURL(
        join(root, 'tools/generator-platform/check-nginx-image.mjs')
    );
    assert.equal(
        typeof (await import(checker.href)).pinnedNginxImage,
        'function'
    );
});

test('création puis retrait réels sont inverses sans altérer les project.json générés', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const before = new Map(
        await Promise.all(
            CONFIG_FILES.map(async (file) => [
                file,
                await readFile(join(root, file)),
            ])
        )
    );

    const creation = execute(root, bin, 'create-module.mjs', [
        '--definition',
        definitionPath,
        '--allow-experimental',
    ]);
    assert.equal(creation.status, 0, creation.stderr || creation.stdout);
    for (const layer of [
        'angular-domain',
        'angular-data',
        'angular-application',
    ])
        assert.equal(
            await exists(join(root, 'libs', MODULE, layer, 'project.json')),
            true,
            `${layer}/project.json doit rester intact après la création`
        );

    const retirement = execute(root, bin, 'retire-module.mjs', [
        '--module',
        MODULE,
    ]);
    assert.equal(retirement.status, 0, retirement.stderr || retirement.stdout);
    assert.equal(await exists(join(root, 'libs', MODULE)), false);
    assert.equal(
        await exists(join(root, '.cmz/create-module-transactions', MODULE)),
        false
    );
    assert.equal(
        await exists(join(root, '.cmz/retire-module-transactions', MODULE)),
        false
    );
    for (const file of CONFIG_FILES)
        assert.deepEqual(
            await readFile(join(root, file)),
            before.get(file),
            `${file} doit être restauré octet pour octet après le cycle`
        );
    const tombstone = JSON.parse(
        await readFile(
            join(root, 'docs/architecture/removed-modules', `${MODULE}.json`),
            'utf8'
        )
    );
    assert.deepEqual(tombstone.references, []);
});

test('un SIGKILL pendant Bun laisse une transaction reprenable sans bypass', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const interrupted = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        { CMZ_FAKE_BUN_MODE: 'kill' }
    );
    assert.equal(interrupted.signal, 'SIGKILL');
    assert.equal(
        JSON.parse(
            await readFile(
                join(
                    root,
                    '.cmz/create-module-transactions',
                    MODULE,
                    'state.json'
                ),
                'utf8'
            )
        ).status,
        'configured'
    );
    assert.equal(await exists(join(root, 'libs', MODULE)), true);
    const conflictingRetirement = execute(root, bin, 'retire-module.mjs', [
        '--module',
        MODULE,
    ]);
    assert.equal(conflictingRetirement.status, 1);
    assert.match(conflictingRetirement.stderr, /création .* encore en cours/);

    const resumed = execute(root, bin, 'create-module.mjs', [
        '--resume',
        '--module',
        MODULE,
    ]);
    assert.equal(resumed.status, 0, resumed.stderr || resumed.stdout);
    assert.equal(
        await exists(join(root, '.cmz/create-module-transactions', MODULE)),
        false
    );
    assert.equal(
        await exists(join(root, 'libs', MODULE, 'angular-domain/project.json')),
        true
    );
});

test('un journal v1 antérieur à la promotion reste reprenable par hash borné', async (t) => {
    const cases = [
        {
            moduleName: MODULE,
            definitionRelativePath:
                'tools/generator-platform/sources/newsletter-subscribe.definition.json',
            layers: ['application', 'data', 'domain'],
            historicalNote:
                'Experimental only: this registry entry still describes the frozen v1 angular-layered path. Action-request v2 has active Angular/React runtime oracles and durable flat-target publication, but promotion still requires one real N list-query + N action-request page composition and its audited composition root.',
            historicalSha256:
                '3db661e50623d2bc0ee2b28d9ecc08ae7b1d74a0303f0214879cfb6e42630dbf',
        },
        {
            moduleName: QUERY_MODULE,
            definitionRelativePath:
                'tools/generator-platform/sources/cmz-client-landing-home.definition.json',
            layers: ['data', 'domain'],
            historicalNote:
                'Experimental only: this registry entry still describes the frozen v1 angular-layered path. List-query v2 has active Angular/React runtime oracles and durable flat-target publication, but promotion still requires one real N list-query + N action-request page composition and its audited composition root.',
            historicalSha256:
                'a8a1cca2ce7e39a52db2315e7c7735fc9b84a2ded1d8538054503c18f89b434d',
        },
    ];

    for (const current of cases) {
        const { root, definitionPath, bin } = await createWorkspace(t, current);
        const executionOptions = {
            moduleName: current.moduleName,
            layers: current.layers,
        };
        const interrupted = execute(
            root,
            bin,
            'create-module.mjs',
            ['--definition', definitionPath, '--allow-experimental'],
            { CMZ_FAKE_BUN_MODE: 'kill' },
            executionOptions
        );
        assert.equal(interrupted.signal, 'SIGKILL');

        const statePath = join(
            root,
            '.cmz/create-module-transactions',
            current.moduleName,
            'state.json'
        );
        const state = JSON.parse(await readFile(statePath, 'utf8'));
        state.composition.maturityNote = current.historicalNote;
        state.compositionSha256 = compositionSha256(state.composition);
        assert.equal(state.compositionSha256, current.historicalSha256);
        await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);

        const resumed = execute(
            root,
            bin,
            'create-module.mjs',
            ['--resume', '--module', current.moduleName],
            {},
            executionOptions
        );
        assert.equal(resumed.status, 0, resumed.stderr || resumed.stdout);
        assert.equal(
            await exists(
                join(
                    root,
                    '.cmz/create-module-transactions',
                    current.moduleName
                )
            ),
            false
        );
    }
});

test('une dérive du registre bloque la reprise mais jamais l’abandon sûr', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const interrupted = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        { CMZ_FAKE_BUN_MODE: 'kill' }
    );
    assert.equal(interrupted.signal, 'SIGKILL');
    const registryPath = join(
        root,
        'tools/generator-platform/composition-registry.json'
    );
    const registry = JSON.parse(await readFile(registryPath, 'utf8'));
    registry.compositions
        .find(({ kind }) => kind === 'action-request')
        .evidence.reverse();
    await writeFile(registryPath, `${JSON.stringify(registry, null, 2)}\n`);

    const resumed = execute(root, bin, 'create-module.mjs', [
        '--resume',
        '--module',
        MODULE,
    ]);
    assert.equal(resumed.status, 1);
    assert.match(resumed.stderr, /Journal de création invalide/);
    assert.equal(await exists(join(root, 'libs', MODULE)), true);

    const aborted = execute(root, bin, 'create-module.mjs', [
        '--abort',
        '--module',
        MODULE,
    ]);
    assert.equal(aborted.status, 0, aborted.stderr || aborted.stdout);
    assert.equal(await exists(join(root, 'libs', MODULE)), false);
    assert.equal(
        await exists(join(root, '.cmz/create-module-transactions', MODULE)),
        false
    );
});

test('un gate Nx en échec restaure sortie, configurations et lockfile', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const before = new Map(
        await Promise.all(
            CONFIG_FILES.map(async (file) => [
                file,
                await readFile(join(root, file)),
            ])
        )
    );
    const result = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        { CMZ_FAKE_NX_FAIL: 'true' }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Workspace restauré automatiquement/);
    assert.equal(await exists(join(root, 'libs', MODULE)), false);
    assert.equal(
        await exists(join(root, '.cmz/create-module-transactions', MODULE)),
        false
    );
    for (const file of CONFIG_FILES)
        assert.deepEqual(await readFile(join(root, file)), before.get(file));
});

test('une dérive du graphe global est différée à la CI sans élargir la validation locale', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const result = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        { CMZ_FAKE_NX_OMIT: `@cmz/${MODULE}-data` }
    );
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.equal(await exists(join(root, 'libs', MODULE)), true);
    assert.equal(
        await exists(join(root, '.cmz/create-module-transactions', MODULE)),
        false
    );
});

test('un échec Prettier annule sortie, configurations et lockfile', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const before = new Map(
        await Promise.all(
            CONFIG_FILES.map(async (file) => [
                file,
                await readFile(join(root, file)),
            ])
        )
    );
    const result = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        { CMZ_FAKE_PRETTIER_FAIL: 'true' }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /prettier --check/);
    assert.equal(await exists(join(root, 'libs', MODULE)), false);
    for (const file of CONFIG_FILES)
        assert.deepEqual(await readFile(join(root, file)), before.get(file));
});

test('un tombstone interdit toute recréation implicite', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    await write(
        join(root, 'docs/architecture/removed-modules', `${MODULE}.json`),
        '{"version":1,"module":"lifecycle-proof","references":[]}\n'
    );
    const result = execute(root, bin, 'create-module.mjs', [
        '--definition',
        definitionPath,
        '--allow-experimental',
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /tombstone de retrait/);
    assert.equal(await exists(join(root, 'libs', MODULE)), false);
});

test('un tombstone lien symbolique cassé interdit aussi la recréation', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const tombstone = join(
        root,
        'docs/architecture/removed-modules',
        `${MODULE}.json`
    );
    await mkdir(dirname(tombstone), { recursive: true });
    await symlink(join(root, 'cible-absente'), tombstone);
    const result = execute(root, bin, 'create-module.mjs', [
        '--definition',
        definitionPath,
        '--allow-experimental',
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /tombstone de retrait/);
    assert.equal((await lstat(tombstone)).isSymbolicLink(), true);
});

test('une sortie lien symbolique cassé n’est jamais considérée absente', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const output = join(root, 'libs', MODULE);
    await symlink(join(root, 'cible-absente'), output, 'dir');
    const result = execute(root, bin, 'create-module.mjs', [
        '--definition',
        definitionPath,
        '--allow-experimental',
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /libs\/lifecycle-proof existe déjà/);
    assert.equal((await lstat(output)).isSymbolicLink(), true);
    assert.equal(
        await exists(join(root, '.cmz/create-module-transactions', MODULE)),
        false
    );
});

test('les compositions expérimentales sont refusées sans consentement explicite avant toute écriture', async (t) => {
    for (const kind of ['action-request', 'list-query']) {
        const { root, definitionPath, bin } = await createWorkspace(t);
        if (kind === 'list-query') {
            const definition = JSON.parse(
                await readFile(definitionPath, 'utf8')
            );
            definition.kind = kind;
            await write(
                definitionPath,
                `${JSON.stringify(definition, null, 2)}\n`
            );
        }
        const result = execute(root, bin, 'create-module.mjs', [
            '--definition',
            definitionPath,
        ]);
        assert.equal(result.status, 1);
        assert.match(result.stderr, new RegExp(`composition "${kind}"`));
        assert.match(result.stderr, /expérimentale et interdite par défaut/);
        assert.match(result.stderr, /--allow-experimental/);
        assert.equal(await exists(join(root, 'libs', MODULE)), false);
        assert.equal(await exists(join(root, '.cmz')), false);
    }
});

test('le consentement expérimental ne peut pas être ajouté à une reprise', async (t) => {
    const { root, bin } = await createWorkspace(t);
    const result = execute(root, bin, 'create-module.mjs', [
        '--resume',
        '--module',
        MODULE,
        '--allow-experimental',
    ]);
    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /--resume et --abort sont exclusifs.*--allow-experimental/
    );
    assert.equal(await exists(join(root, '.cmz')), false);
});

test('le dry-run de création ne crée ni sortie ni stockage transactionnel', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const result = execute(root, bin, 'create-module.mjs', [
        '--definition',
        definitionPath,
        '--dry-run',
        '--allow-experimental',
    ]);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.equal(await exists(join(root, 'libs', MODULE)), false);
    assert.equal(await exists(join(root, '.cmz')), false);
});

/**
 * Périmètre restreint (2026-08-30) : preuve que le cycle de vie
 * create-module/retire-module n'est pas spécifique à `action-request` —
 * `list-query` (verbe "query"/List simple, tools/generator-platform/core/
 * list-query-authoring.mjs) est reconnu par la même table de dispatch
 * (COMPOSITION_KINDS, tools/create-module.mjs) et le même mécanisme de
 * retrait générique (tools/retire-module.mjs ne connaît aucun composition
 * kind — il ne fait que scanner le graphe Nx et le tag scope:<module>,
 * peu importe qui les a produits). Module dédié (2 couches domain/data,
 * pas 3) pour ne pas dépendre d'un `-application` que list-query n'émet
 * jamais.
 */
test('création puis retrait réels sont inverses pour list-query (2 couches, pas 3)', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t, {
        moduleName: QUERY_MODULE,
        definitionRelativePath:
            'tools/generator-platform/sources/cmz-client-landing-home.definition.json',
    });
    const before = new Map(
        await Promise.all(
            CONFIG_FILES.map(async (file) => [
                file,
                await readFile(join(root, file)),
            ])
        )
    );

    const creation = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        {},
        { moduleName: QUERY_MODULE, layers: ['data', 'domain'] }
    );
    assert.equal(creation.status, 0, creation.stderr || creation.stdout);
    for (const layer of ['angular-domain', 'angular-data'])
        assert.equal(
            await exists(
                join(root, 'libs', QUERY_MODULE, layer, 'project.json')
            ),
            true,
            `${layer}/project.json doit rester intact après la création`
        );
    assert.equal(
        await exists(join(root, 'libs', QUERY_MODULE, 'angular-application')),
        false,
        'list-query ne doit jamais produire de couche application'
    );

    const retirement = execute(
        root,
        bin,
        'retire-module.mjs',
        ['--module', QUERY_MODULE],
        {},
        { moduleName: QUERY_MODULE, layers: ['data', 'domain'] }
    );
    assert.equal(retirement.status, 0, retirement.stderr || retirement.stdout);
    assert.equal(await exists(join(root, 'libs', QUERY_MODULE)), false);
    assert.equal(
        await exists(
            join(root, '.cmz/create-module-transactions', QUERY_MODULE)
        ),
        false
    );
    assert.equal(
        await exists(
            join(root, '.cmz/retire-module-transactions', QUERY_MODULE)
        ),
        false
    );
    for (const file of CONFIG_FILES)
        assert.deepEqual(
            await readFile(join(root, file)),
            before.get(file),
            `${file} doit être restauré octet pour octet après le cycle`
        );
    const tombstone = JSON.parse(
        await readFile(
            join(
                root,
                'docs/architecture/removed-modules',
                `${QUERY_MODULE}.json`
            ),
            'utf8'
        )
    );
    assert.deepEqual(tombstone.references, []);
});

test('refuse un definition.kind non reconnu avant toute écriture', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t, {
        moduleName: QUERY_MODULE,
        definitionRelativePath:
            'tools/generator-platform/sources/cmz-client-landing-home.definition.json',
    });
    const definition = JSON.parse(await readFile(definitionPath, 'utf8'));
    definition.kind = 'unknown-future-kind';
    await write(definitionPath, `${JSON.stringify(definition, null, 2)}\n`);
    const result = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        {},
        { moduleName: QUERY_MODULE, layers: ['data', 'domain'] }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /kind "unknown-future-kind" non reconnu/);
    assert.equal(await exists(join(root, 'libs', QUERY_MODULE)), false);
    assert.equal(await exists(join(root, '.cmz')), false);
});

test('le générateur lit un snapshot immuable journalisé, jamais la définition externe', async (t) => {
    const { root, definitionPath, bin } = await createWorkspace(t);
    const probePath = join(root, 'definition-probe.json');
    const expected = await readFile(definitionPath, 'utf8');
    await write(
        join(root, 'tools/generator-platform/generate-action-request.mjs'),
        [
            "import { readFileSync, writeFileSync } from 'node:fs';",
            "const index = process.argv.indexOf('--definition');",
            'const path = process.argv[index + 1];',
            "writeFileSync(process.env.CMZ_DEFINITION_PROBE, JSON.stringify({ path, content: readFileSync(path, 'utf8') }));",
            'process.exit(42);',
        ].join('\n') + '\n'
    );
    const result = execute(
        root,
        bin,
        'create-module.mjs',
        ['--definition', definitionPath, '--allow-experimental'],
        { CMZ_DEFINITION_PROBE: probePath }
    );
    assert.equal(result.status, 1);
    const observed = JSON.parse(await readFile(probePath, 'utf8'));
    assert.equal(observed.content, expected);
    assert.match(
        observed.path,
        /\.cmz\/create-module-transactions\/lifecycle-proof\/definition\.snapshot\.json$/
    );
    assert.notEqual(observed.path, definitionPath);
    assert.equal(await exists(join(root, 'libs', MODULE)), false);
    assert.equal(
        await exists(join(root, '.cmz/create-module-transactions', MODULE)),
        false
    );
});
