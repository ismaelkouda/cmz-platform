import { spawnSync } from 'node:child_process';

export const DIGEST_TIMEOUT_MS = 60_000;

function defaultRun(args) {
    return spawnSync('docker', args, {
        encoding: 'utf8',
        timeout: DIGEST_TIMEOUT_MS,
        env: { PATH: process.env.PATH, HOME: process.env.HOME },
    });
}

export function resolveOfficialImageDigest(image, run = defaultRun) {
    if (
        !/^(?:[a-z0-9][a-z0-9._-]*\/)*[a-z0-9][a-z0-9._-]*:[a-z0-9][a-z0-9._-]*$/.test(
            image
        )
    )
        return null;
    let result;
    try {
        result = run(['buildx', 'imagetools', 'inspect', image]);
    } catch {
        return null;
    }
    if (!result || result.error || result.signal || result.status !== 0)
        return null;
    const stdout = String(result.stdout ?? '');
    const expectedName =
        'docker.io/' + (image.includes('/') ? image : 'library/' + image);
    const names = [...stdout.matchAll(/^Name:[ \t]+(\S+)[ \t]*$/gm)];
    if (names.length !== 1 || ![image, expectedName].includes(names[0][1]))
        return null;
    const digests = [
        ...stdout.matchAll(/^Digest:\s+(sha256:[a-f0-9]{64})\s*$/gm),
    ].map((found) => found[1]);
    if (digests.length !== 1) return null;
    return digests[0];
}
