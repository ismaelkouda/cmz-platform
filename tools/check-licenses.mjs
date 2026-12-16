#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { inventoryLicenses } from './license-lock-inventory.mjs';
import { evaluateLicense } from './spdx-expression.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

const PERMISSIVE = new Set([
    'MIT',
    'Apache-2.0',
    'BSD-2-Clause',
    'BSD-3-Clause',
    'ISC',
    '0BSD',
    'CC0-1.0',
    'Unlicense',
    'Zlib',
    'CC-BY-4.0',
    'MIT-0',
    'BlueOak-1.0.0',
    'Python-2.0',
]);

// Exceptions nominatives réservées aux paquets hors clôture de production.
const DEV_ONLY_EXCEPTIONS = new Map([
    // OFL-1.1 — fichiers WOFF2 des deux preuves de reflow React C5.
    ['@fontsource/dejavu-sans', 'OFL-1.1'],
    // Axe est utilisé exclusivement dans les tests d'accessibilité.
    ['axe-core', 'MPL-2.0'],
    // Transformateur CSS de Vite/Tailwind, utilisé à la compilation.
    ['lightningcss', 'MPL-2.0'],
]);

// Le manifeste publié omet license. Le LICENSE MIT de cette archive et du
// commit flatiron/union b69c2c0eb95d48b49e72182e53c1788efa195cc0 est identique.
const UNION_ARCHIVE =
    'sha512-N6uOhuW6zO95P3Mel2I2zMsbsanvvtgn6jVqJv4vbVcz/JN0OkL9suomjQGmWtxJQXOCqUJvquc1sMeNz/IwlA==';
const UNION_LICENSE_SHA256 =
    'ce5a6467d5e685e6c6ce90ea94dd5764ce16aa5b0332803c1f0411e6cc682d36';

function licenseOfPackage({ identity, manifest, path, locked }) {
    if (identity !== 'union@0.5.0' || manifest.license !== undefined)
        return manifest.license;
    if (
        locked.length === 0 ||
        locked.some(({ integrity }) => integrity !== UNION_ARCHIVE)
    )
        throw new Error('union@0.5.0 : intégrité de l’archive non reconnue');
    const licenseFile = join(dirname(path), 'LICENSE');
    if (
        !lstatSync(licenseFile, { throwIfNoEntry: false })?.isFile() ||
        createHash('sha256').update(readFileSync(licenseFile)).digest('hex') !==
            UNION_LICENSE_SHA256
    )
        throw new Error(
            'union@0.5.0 : empreinte du fichier LICENSE non reconnue'
        );
    return 'MIT';
}

export function checkLicenses(directory, allowed = PERMISSIVE) {
    const lightningBinaries = new Set();
    function licenseOf(info) {
        if (info.manifest.name === 'lightningcss') {
            const optional = info.manifest.optionalDependencies ?? {};
            if (
                info.locked.length === 0 ||
                info.locked.some(
                    ({ metadata }) =>
                        !isDeepStrictEqual(
                            metadata.optionalDependencies ?? {},
                            optional
                        )
                )
            )
                throw new Error(
                    `${info.identity} : binaires optionnels différents du verrou`
                );
            for (const [name, version] of Object.entries(optional)) {
                if (name.startsWith('lightningcss-'))
                    lightningBinaries.add(`${name}@${version}`);
            }
        }
        return licenseOfPackage(info);
    }

    const full = inventoryLicenses(directory, { includeDev: true, licenseOf });
    const production = inventoryLicenses(directory, { licenseOf });
    const failures = [];
    for (const [identity, expression] of full) {
        const prod = production.has(identity);
        const scope = prod ? 'production' : 'dépôt (dev+prod)';
        const name = identity.slice(0, identity.lastIndexOf('@'));
        const lightning =
            name === 'lightningcss' || lightningBinaries.has(identity);
        try {
            if (prod && lightning)
                throw new Error('Lightning CSS réservé à la compilation');
            const permissive = evaluateLicense(expression, allowed);
            const exception =
                !prod &&
                (DEV_ONLY_EXCEPTIONS.get(name) === expression ||
                    (lightningBinaries.has(identity) &&
                        expression === 'MPL-2.0'));
            if (!permissive && !exception)
                failures.push(`${identity} — ${expression} (${scope})`);
        } catch (error) {
            failures.push(`${identity} — ${error.message} (${scope})`);
        }
    }
    return { production, full, failures };
}

if (
    process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    try {
        const { production, full, failures } = checkLicenses(root);
        console.log(
            `[check:licenses] ${production.size} en production, ${full.size} dans le dépôt.`
        );
        for (const failure of failures) console.error(`✖ ${failure}`);
        if (failures.length > 0) process.exitCode = 1;
        else console.log('✔ Licences conformes.');
    } catch (error) {
        console.error(`✖ Inventaire illisible : ${error.message}`);
        process.exitCode = 1;
    }
}
