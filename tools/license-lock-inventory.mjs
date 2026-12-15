import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import semver from 'semver';
import { parseJsonc } from './check-library-setup-deps.mjs';

function isInside(root, path) {
    const fromRoot = relative(root, path);
    return (
        fromRoot !== '..' &&
        !fromRoot.startsWith(`..${sep}`) &&
        !isAbsolute(fromRoot)
    );
}

function readLock(root) {
    const lock = parseJsonc(
        readFileSync(join(root, 'bun.lock'), 'utf8'),
        'bun.lock'
    );
    if (!lock?.workspaces?.[''] || !lock?.packages) {
        throw new Error('bun.lock invalide ou sans workspace racine');
    }
    return lock;
}

function edges(metadata, includeDev) {
    const entries = new Map();
    for (const name of Object.keys(metadata.peerDependencies ?? {})) {
        entries.set(name, {
            spec: metadata.peerDependencies[name],
            optional:
                metadata.optionalPeers?.includes(name) ??
                metadata.peerDependenciesMeta?.[name]?.optional,
            peer: true,
        });
    }
    for (const [name, spec] of Object.entries(metadata.dependencies ?? {})) {
        entries.set(name, { spec, optional: false });
    }
    if (includeDev) {
        for (const [name, spec] of Object.entries(
            metadata.devDependencies ?? {}
        )) {
            if (!entries.has(name))
                entries.set(name, { spec, optional: false });
        }
    }
    for (const [name, spec] of Object.entries(
        metadata.optionalDependencies ?? {}
    )) {
        entries.set(name, { spec, optional: true });
    }
    return entries;
}

function lockedRecords(packages) {
    const byIdentity = new Map();
    for (const [locator, , metadata = {}, integrity] of Object.values(
        packages
    )) {
        const locatorSpec = locator.slice(locator.indexOf('@', 1) + 1);
        const identity = locatorSpec.startsWith('npm:')
            ? locatorSpec.slice(4)
            : locator;
        const records = byIdentity.get(identity) ?? [];
        records.push({ metadata, integrity });
        byIdentity.set(identity, records);
    }
    return byIdentity;
}

function installedManifest(root, directory, name) {
    if (!/^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(name)) {
        throw new Error(`nom de dépendance invalide : ${name}`);
    }
    const from = createRequire(join(directory, 'package.json'));
    for (const lookup of from.resolve.paths(`${name}/package.json`) ?? []) {
        const file = join(lookup, name, 'package.json');
        if (!isInside(root, file) || !existsSync(file)) continue;
        const real = realpathSync(file);
        if (!isInside(root, real))
            throw new Error(`dépendance hors workspace : ${name}`);
        return { path: real, manifest: JSON.parse(readFileSync(real, 'utf8')) };
    }
    return null;
}

function compareLockedEdges(records, identity) {
    const shapes = records.map((record) =>
        JSON.stringify(
            [...edges(record, false)].sort(([a], [b]) => a.localeCompare(b))
        )
    );
    if (new Set(shapes).size !== 1) {
        throw new Error(`relations ambiguës dans bun.lock : ${identity}`);
    }
    return edges(records[0], false);
}

function verifyResolution(lock, name, spec, manifest, peer) {
    const override = lock.overrides?.[name];
    let effective = typeof override === 'string' ? override : spec;
    if (typeof effective !== 'string')
        throw new Error(`version invalide : ${name}`);
    if (effective.startsWith('catalog:')) {
        const catalog = effective.slice('catalog:'.length);
        effective = (catalog ? lock.catalogs?.[catalog] : lock.catalog)?.[name];
        if (!effective)
            throw new Error(`version de catalogue absente : ${name}`);
    }
    let expectedName = name;
    if (effective.startsWith('npm:')) {
        const alias = effective.slice(4);
        const at = alias.lastIndexOf('@');
        expectedName = at > 0 ? alias.slice(0, at) : alias;
        effective = at > 0 ? alias.slice(at + 1) : '*';
    }
    const range = semver.validRange(effective);
    if (
        manifest.name !== expectedName ||
        (!peer && range && !semver.satisfies(manifest.version, range))
    ) {
        throw new Error(
            `résolution locale incompatible : ${name} (${effective}) → ${manifest.name}@${manifest.version}`
        );
    }
}

export function inventoryLicenses(
    directory,
    { includeDev = false, licenseOf = ({ manifest }) => manifest.license } = {}
) {
    const root = realpathSync(directory);
    const lock = readLock(root);
    const records = lockedRecords(lock.packages);
    const workspaces = new Map();
    for (const [path, metadata] of Object.entries(lock.workspaces)) {
        const absolute = realpathSync(join(root, path));
        if (!isInside(root, absolute))
            throw new Error(`workspace hors dépôt : ${path}`);
        const manifest = JSON.parse(
            readFileSync(join(absolute, 'package.json'), 'utf8')
        );
        if (manifest.name !== metadata.name) {
            throw new Error(
                `nom de workspace différent du verrou : ${path || '.'}`
            );
        }
        workspaces.set(absolute, metadata);
    }

    const visited = new Set();
    const result = new Map();

    function visit(from, dependencies, bundles = []) {
        for (const [name, { spec, optional, peer }] of dependencies) {
            const installed = installedManifest(root, from, name);
            if (!installed) {
                if (optional) continue;
                throw new Error(
                    `dépendance locale absente : ${name} (depuis ${relative(root, from) || '.'})`
                );
            }
            const { path, manifest } = installed;
            if (workspaces.has(dirname(path))) {
                if (manifest.name !== name)
                    throw new Error(`workspace inattendu pour ${name}`);
                continue;
            }
            verifyResolution(lock, name, spec, manifest, peer);
            if (visited.has(path)) continue;
            visited.add(path);
            const identity = `${manifest.name}@${manifest.version}`;
            const matches = records.get(identity);
            // Bun peut omettre des sous-paquets dont les fichiers sont inclus
            // dans l'archive verrouillée de leur parent.
            const bundled = bundles.some(
                ({ directory, names }) =>
                    (names === true || names.includes(name)) &&
                    path ===
                        join(directory, 'node_modules', name, 'package.json')
            );
            if (!matches && !bundled) {
                throw new Error(
                    `paquet installé absent de bun.lock : ${identity}`
                );
            }
            const license = licenseOf({
                identity,
                manifest,
                path,
                locked: matches ?? [],
            });
            if (result.has(identity) && result.get(identity) !== license) {
                throw new Error(`champs license divergents : ${identity}`);
            }
            result.set(identity, license);
            const names =
                manifest.bundledDependencies ?? manifest.bundleDependencies;
            const nestedBundles =
                names === true || Array.isArray(names)
                    ? [...bundles, { directory: dirname(path), names }]
                    : bundles;
            visit(
                dirname(path),
                bundled
                    ? edges(manifest, false)
                    : compareLockedEdges(
                          matches.map(({ metadata }) => metadata),
                          identity
                      ),
                nestedBundles
            );
        }
    }

    for (const [path, metadata] of workspaces) {
        visit(path, edges(metadata, includeDev));
    }

    if (result.size === 0) throw new Error('inventaire de licences vide');
    return new Map([...result].sort(([a], [b]) => a.localeCompare(b)));
}
