/** Le statut dépend des fichiers Nx locaux et des oracles exécutés. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * @typedef {{
 *   id: string; legacy: string; nx: string | null; chain_id: string; node: string;
 *   pattern: string; module: string; volet?: string; layer: string; status: string;
 *   oracle?: string[];
 * }} CorpusPairLike
 */

/** @param {string | null} root @param {string | null} rel */
export function existsAt(root, rel) {
    if (!root || !rel) return false;
    return existsSync(join(root, rel));
}

/**
 * @param {CorpusPairLike} pair
 * @param {Set<string>} verifiedOracles
 * @param {{ verify: boolean; root: string }} opts
 * @returns {'n/a' | 'pending' | 'emitted' | 'verified'}
 */
export function resolveStatus(pair, verifiedOracles, opts) {
    const { verify, root } = opts;

    if (pair.status === 'n/a') {
        return 'n/a';
    }

    const nxOk = existsAt(root, pair.nx);
    if (!nxOk) {
        return 'pending';
    }

    if (!verify || !pair.oracle?.length) {
        return 'emitted';
    }

    const allOk = pair.oracle.every((o) => verifiedOracles.has(o));
    return allOk ? 'verified' : 'emitted';
}
