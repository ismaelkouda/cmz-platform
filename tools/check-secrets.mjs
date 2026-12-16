#!/usr/bin/env node
/**
 * T4-5 — scan de secrets (gitleaks).
 *
 * Reproduit localement ce que la CI exécute (ADR-0006) : un `--no-verify`
 * local ne passe pas la forge.
 *
 * Archive épinglée, vérifiée à chaque lecture du cache sous
 * `tools/.cache/gitleaks/archives/` (gitignoré).
 *
 * Usage :
 *   bun run check:secrets              # historique de HEAD (mode CI)
 *   bun run check:secrets -- --no-git  # tree fichiers uniquement
 *   bun run check:secrets -- --protect # index / staged (option pre-commit)
 *   bun run check:secrets -- --pre-push # commits origin/main..HEAD
 *
 * Env :
 *   GITLEAKS_VERSION  si renseignée, doit correspondre à la version épinglée
 *   GITLEAKS_BIN      binaire choisi localement, interdit en CI
 */

import {
    createWriteStream,
    existsSync,
    mkdirSync,
    chmodSync,
    mkdtempSync,
    readFileSync,
    renameSync,
    rmSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { tmpdir } from 'node:os';
import { get } from 'node:https';
import { createHash } from 'node:crypto';

// Version et SHA-256 issus du checksums.txt de la release officielle.
import release from './gitleaks-release.json' with { type: 'json' };

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = release.version;
const CONFIG = join(ROOT, '.gitleaks.toml');
const CACHE_DIR = join(
    ROOT,
    'tools',
    '.cache',
    'gitleaks',
    'archives',
    VERSION
);

function platformAsset() {
    const { platform, arch } = process;
    const checksum = release.sha256[`${platform}-${arch}`];
    if (typeof checksum !== 'string' || !/^[0-9a-f]{64}$/.test(checksum)) {
        throw new Error(
            `plateforme non supportée ou empreinte absente : ${platform}/${arch}. ` +
                `En local, installez gitleaks v${VERSION} et exportez GITLEAKS_BIN.`
        );
    }
    return {
        filename: `gitleaks_${VERSION}_${platform}_${arch}.tar.gz`,
        checksum,
    };
}

function httpsGet(url) {
    return new Promise((resolve, reject) => {
        get(url, (res) => {
            if (
                res.statusCode &&
                res.statusCode >= 300 &&
                res.statusCode < 400 &&
                res.headers.location
            ) {
                res.resume();
                httpsGet(res.headers.location).then(resolve, reject);
                return;
            }
            if (res.statusCode !== 200) {
                res.resume();
                reject(new Error(`HTTP ${res.statusCode} pour ${url}`));
                return;
            }
            resolve(res);
        }).on('error', reject);
    });
}

function verifiedBytes(path, { filename, checksum }) {
    const archive = readFileSync(path);
    const actual = createHash('sha256').update(archive).digest('hex');
    if (actual !== checksum) {
        throw new Error(`empreinte SHA-256 incorrecte pour ${filename}`);
    }
    return archive;
}

async function verifiedArchive(asset) {
    const cached = join(CACHE_DIR, asset.filename);
    try {
        return verifiedBytes(cached, asset);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }

    const url = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${asset.filename}`;
    console.error(`[check:secrets] téléchargement gitleaks v${VERSION}…`);
    console.error(`  ${url}`);

    mkdirSync(CACHE_DIR, { recursive: true });
    const temp = mkdtempSync(join(CACHE_DIR, 'download-'));
    try {
        const archivePath = join(temp, asset.filename);
        await pipeline(await httpsGet(url), createWriteStream(archivePath));
        const archive = verifiedBytes(archivePath, asset);
        renameSync(archivePath, cached);
        return archive;
    } finally {
        rmSync(temp, { recursive: true, force: true });
    }
}

async function withBinary(scan) {
    const requested = process.env.GITLEAKS_VERSION;
    if (requested !== undefined && requested !== VERSION) {
        throw new Error(`aucune empreinte épinglée pour Gitleaks ${requested}`);
    }

    const local = process.env.GITLEAKS_BIN;
    if (local) {
        if (process.env.CI || process.env.GITHUB_ACTIONS) {
            throw new Error('GITLEAKS_BIN est interdit en CI');
        }
        if (!existsSync(local)) {
            throw new Error(`GITLEAKS_BIN introuvable : ${local}`);
        }
        return scan(local);
    }

    const archive = await verifiedArchive(platformAsset());
    const temp = mkdtempSync(join(tmpdir(), 'gitleaks-'));
    const bin = join(temp, 'gitleaks');
    try {
        execFileSync('tar', ['-xzf', '-', '-C', temp, 'gitleaks'], {
            input: archive,
            stdio: ['pipe', 'inherit', 'inherit'],
        });
        chmodSync(bin, 0o755);
        return scan(bin);
    } finally {
        rmSync(temp, { recursive: true, force: true });
    }
}

function parseArgs(argv) {
    const flags = new Set(argv);
    return {
        noGit: flags.has('--no-git'),
        protect: flags.has('--protect'),
        prePush: flags.has('--pre-push'),
        verbose: flags.has('--verbose') || flags.has('-v'),
    };
}

function ensureConfig() {
    if (!existsSync(CONFIG)) {
        console.error(`[check:secrets] config absente: ${CONFIG}`);
        process.exit(2);
    }
}

function run(bin, args, verbose) {
    if (verbose) {
        console.error(`[check:secrets] ${bin} ${args.join(' ')}`);
    }
    const r = spawnSync(bin, args, {
        cwd: ROOT,
        stdio: 'inherit',
        env: process.env,
    });
    if (r.error) throw new Error(`échec spawn : ${r.error.message}`);
    return r.status ?? 1;
}

function scan(bin, opts) {
    const common = ['--config', CONFIG, '--redact', '--exit-code', '1'];

    if (opts.protect) {
        return run(
            bin,
            ['protect', '--source', ROOT, '--staged', ...common],
            opts.verbose
        );
    }

    if (opts.prePush) {
        let logOpts = 'origin/main..HEAD';
        const probe = spawnSync(
            'git',
            ['rev-parse', '--verify', 'origin/main'],
            { cwd: ROOT, stdio: 'pipe' }
        );
        if (probe.status !== 0) {
            logOpts = 'HEAD~50..HEAD';
            console.error(
                `[check:secrets] origin/main absent — scan ${logOpts}`
            );
        }
        return run(
            bin,
            ['detect', '--source', ROOT, '--log-opts', logOpts, ...common],
            opts.verbose
        );
    }

    // Le scan de fichiers doit fournir des chemins relatifs aux règles ancrées.
    const args = ['detect', '--source', opts.noGit ? '.' : ROOT, ...common];
    if (opts.noGit) {
        args.push('--no-git');
    } else {
        // Gitleaks utilise --all sans log-opts. La CI vérifie le commit checkouté
        // et son historique, même si le clone contient d'autres branches.
        args.push('--log-opts', '--full-history HEAD');
    }
    return run(bin, args, opts.verbose);
}

async function main() {
    ensureConfig();
    const opts = parseArgs(process.argv.slice(2));
    process.exitCode = await withBinary((bin) => scan(bin, opts));
}

main().catch((err) => {
    console.error(`[check:secrets] ${err?.stack ?? err}`);
    process.exit(2);
});
