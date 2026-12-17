/** Statut du corpus sur de vrais fichiers Nx temporaires. */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveStatus } from './resolve-status.mjs';

describe('resolveStatus (Oracle de statut corpus — audit self-review 2026-08-11)', () => {
    let root;

    before(() => {
        root = mkdtempSync(join(tmpdir(), 'seos-nx-'));
        mkdirSync(join(root, 'libs/foo/domain/src/lib'), { recursive: true });
        writeFileSync(
            join(root, 'libs/foo/domain/src/lib/foo.entity.ts'),
            'export class Foo {}\n'
        );
    });

    after(() => {
        rmSync(root, { recursive: true, force: true });
    });

    it('status n/a de la paire source est toujours préservé', () => {
        const pair = { status: 'n/a', legacy: 'nope', nx: null };
        const status = resolveStatus(pair, new Set(), {
            verify: false,
            root,
        });
        assert.equal(status, 'n/a');
    });

    it('ne consulte ni le chemin historique ni les anciennes options', () => {
        const pair = {
            status: 'verified',
            get legacy() {
                assert.fail('lecture du chemin historique');
            },
            nx: 'libs/foo/domain/src/lib/foo.entity.ts',
        };
        const status = resolveStatus(pair, new Set(), {
            structuralOnly: false,
            verify: false,
            get legacyRoot() {
                assert.fail('lecture de la racine externe');
            },
            root,
        });
        assert.equal(status, 'emitted');
    });

    it('pair.nx absent (null) → pending', () => {
        const pair = {
            status: 'verified',
            legacy: 'src/presentation/pages/foo/foo.entity.ts',
            nx: null,
        };
        const status = resolveStatus(pair, new Set(), {
            verify: false,
            root,
        });
        assert.equal(status, 'pending');
    });

    it('pair.nx renseigné mais fichier absent sur disque → pending', () => {
        const pair = {
            status: 'verified',
            legacy: 'src/presentation/pages/foo/foo.entity.ts',
            nx: 'libs/foo/domain/src/lib/absent.entity.ts',
        };
        const status = resolveStatus(pair, new Set(), {
            verify: false,
            root,
        });
        assert.equal(status, 'pending');
    });

    it('fichier nx présent, --verify absent → emitted (pas de contrôle oracle)', () => {
        const pair = {
            status: 'verified',
            legacy: 'src/presentation/pages/foo/foo.entity.ts',
            nx: 'libs/foo/domain/src/lib/foo.entity.ts',
            oracle: ['@cmz/foo-domain:build'],
        };
        const status = resolveStatus(pair, new Set(), {
            verify: false,
            root,
        });
        assert.equal(status, 'emitted');
    });

    it('fichier nx présent, pas de liste oracle → emitted même sous --verify', () => {
        const pair = {
            status: 'verified',
            legacy: 'src/presentation/pages/foo/foo.entity.ts',
            nx: 'libs/foo/domain/src/lib/foo.entity.ts',
        };
        const status = resolveStatus(pair, new Set(), {
            verify: true,
            root,
        });
        assert.equal(status, 'emitted');
    });

    it('--verify + tous les oracles requis dans verifiedOracles → verified', () => {
        const pair = {
            status: 'verified',
            legacy: 'src/presentation/pages/foo/foo.entity.ts',
            nx: 'libs/foo/domain/src/lib/foo.entity.ts',
            oracle: ['@cmz/foo-domain:build', '@cmz/foo-domain:test'],
        };
        const status = resolveStatus(
            pair,
            new Set(['@cmz/foo-domain:build', '@cmz/foo-domain:test']),
            { verify: true, root }
        );
        assert.equal(status, 'verified');
    });

    it('--verify + un seul oracle requis manquant → emitted, PAS verified (pas de faux positif)', () => {
        const pair = {
            status: 'verified',
            legacy: 'src/presentation/pages/foo/foo.entity.ts',
            nx: 'libs/foo/domain/src/lib/foo.entity.ts',
            oracle: ['@cmz/foo-domain:build', '@cmz/foo-domain:test'],
        };
        const status = resolveStatus(pair, new Set(['@cmz/foo-domain:build']), {
            verify: true,
            root,
        });
        assert.equal(status, 'emitted');
    });
});
