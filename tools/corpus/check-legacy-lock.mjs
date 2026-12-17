#!/usr/bin/env node
// Contrôle local du verrou de provenance, sans comparaison avec un dépôt externe.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const LOCK_PATH = join(ROOT, 'legacy.lock.json');

const REQUIRED = ['repo', 'commit', 'date'];

if (!existsSync(LOCK_PATH)) {
    console.error('FAIL  legacy.lock.json absent — ADR-0014 / audit B-3');
    process.exit(1);
}

let lock;
try {
    lock = JSON.parse(readFileSync(LOCK_PATH, 'utf8'));
} catch {
    console.error('FAIL  legacy.lock.json — JSON invalide');
    process.exit(1);
}

const missing = REQUIRED.filter(
    (k) => !lock[k] || String(lock[k]).trim() === ''
);
if (missing.length) {
    console.error(
        'FAIL  legacy.lock.json — champs manquants: ' + missing.join(', ')
    );
    process.exit(1);
}

if (!/^[0-9a-f]{40}$/i.test(lock.commit)) {
    console.error(
        'FAIL  legacy.lock.json#commit doit etre un SHA40, recu: ' + lock.commit
    );
    process.exit(1);
}

console.log(
    'OK  legacy.lock.json — ' +
        lock.commit.slice(0, 12) +
        ' (' +
        lock.date +
        ') ← ' +
        lock.repo
);
