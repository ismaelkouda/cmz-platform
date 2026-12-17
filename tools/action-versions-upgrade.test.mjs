import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    cpSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const workflows = '.github/workflows';
const bump = (text) =>
    text.replace(
        /^(\s*(?:-\s+)?uses:\s*[\w.-]+\/[\w./-]+@)([a-f0-9])[a-f0-9]{39}(?=\s|$)/gm,
        (_, prefix, first) => prefix + (first === '0' ? '1' : '0').repeat(40)
    );

function run(cwd, args, expected) {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, args, {
        env,
        cwd,
        encoding: 'utf8',
        timeout: 45_000,
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.equal(result.status, expected, args.join(' ') + '\n' + output);
    return output;
}

test('une montée uniforme des actions passe les portes, une montée isolée échoue', (t) => {
    const fixture = mkdtempSync(join(tmpdir(), 'ci-action-versions-'));
    t.after(() => rmSync(fixture, { recursive: true, force: true }));
    for (const name of [
        '.github',
        '.husky',
        '.nvmrc',
        'package.json',
        'tools',
        'Dockerfile',
    ])
        if (name !== 'Dockerfile' || hasDockerfile)
            cpSync(join(root, name), join(fixture, name), { recursive: true });
    symlinkSync(
        join(root, 'node_modules'),
        join(fixture, 'node_modules'),
        'dir'
    );

    const paths = readdirSync(join(fixture, workflows))
        .filter((file) => /\.ya?ml$/.test(file))
        .map((file) => join(fixture, workflows, file));
    const original = new Map(
        paths.map((path) => [path, readFileSync(path, 'utf8')])
    );
    const nx = join(fixture, workflows, 'nx-migrations.yml');
    assert.notEqual(bump(original.get(nx)), original.get(nx));

    const checkNx = [
        '--input-type=module',
        '--eval',
        `import { readFileSync } from 'node:fs';
         import { parse } from 'yaml';
         import { nxWorkflowErrors } from './tools/nx-migration-plan.mjs';
         const errors = nxWorkflowErrors(parse(readFileSync('.github/workflows/nx-migrations.yml', 'utf8')));
         if (errors.length) { console.error(errors.join('\\n')); process.exitCode = 1; }`,
    ];
    for (const [path, text] of original) writeFileSync(path, bump(text));
    run(fixture, ['tools/check-ci-wiring.mjs'], 0);
    run(fixture, ['tools/check-branch-protection-contexts.mjs'], 0);
    run(fixture, ['--test', 'tools/library-ci-policy.test.mjs'], 0);
    run(fixture, ['tools/check-workflow-privileges.mjs'], 0);
    run(fixture, checkNx, 0);

    // Isoler la modification à un seul fichier à partir du témoin initial.
    for (const [path, text] of original) writeFileSync(path, text);
    writeFileSync(nx, bump(original.get(nx)));
    assert.match(
        run(fixture, checkNx, 1),
        /job fixtures différent|action non relue/
    );
    assert.match(
        run(fixture, ['tools/check-workflow-privileges.mjs'], 1),
        /nx-migrations\.yml.*version de ci.yml attendue/
    );
    writeFileSync(nx, original.get(nx));
    const nightly = join(fixture, workflows, 'nightly-integration.yml');
    writeFileSync(nightly, bump(original.get(nightly)));
    assert.match(
        run(fixture, ['--test', 'tools/library-ci-policy.test.mjs'], 1),
        /version nightly attendue/
    );
    writeFileSync(nightly, original.get(nightly));
    verifyExactContract(fixture, original);
});

const hasDockerfile = true;

function verifyExactContract(fixture, original) {
    const path = join(fixture, workflows, 'runtime-version-alignment.yml');
    writeFileSync(path, bump(original.get(path)));
    assert.match(
        run(fixture, ['tools/check-ci-wiring.mjs'], 1),
        /runtime-version-alignment\.yml: contrat/
    );
    assert.match(
        run(fixture, ['tools/check-workflow-privileges.mjs'], 1),
        /runtime-version-alignment\.yml.*contrat/
    );
}
