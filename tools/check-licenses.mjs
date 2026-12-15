#!/usr/bin/env node

import { fileURLToPath } from 'node:url';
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
]);

function violations(inventory, scope, production) {
    const result = [];
    for (const [name, expression] of inventory) {
        if (scope === 'dépôt (dev+prod)' && production.has(name)) continue;
        try {
            const permissive = evaluateLicense(expression, PERMISSIVE);
            const devException =
                scope === 'dépôt (dev+prod)' &&
                DEV_ONLY_EXCEPTIONS.get(
                    name.slice(0, name.lastIndexOf('@'))
                ) === expression;
            if (permissive || devException) continue;
            result.push(`${name} — ${expression} (${scope})`);
        } catch (error) {
            result.push(`${name} — ${error.message} (${scope})`);
        }
    }
    return result;
}

try {
    const production = inventoryLicenses(root);
    const full = inventoryLicenses(root, { includeDev: true });
    const failures = [
        ...violations(production, 'production', production),
        ...violations(full, 'dépôt (dev+prod)', production),
    ];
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
