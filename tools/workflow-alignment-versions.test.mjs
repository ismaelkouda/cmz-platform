import { ciActionVersions } from './ci-action-versions.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import {
    ALLOWED_JOB_WRITES,
    WORKFLOW_RUN_CONTRACTS,
} from './check-workflow-privileges.mjs';
import {
    alignmentWorkflow,
    runtimeWorkflowErrors,
} from './runtime-version-workflow.mjs';

const file = 'runtime-version-alignment.yml';
const read = (name) =>
    readFileSync(
        new URL('../.github/workflows/' + name, import.meta.url),
        'utf8'
    );
const bump = (source) =>
    source.replace(
        /(actions\/(?:checkout|setup-node)@)([a-f0-9])[a-f0-9]{39}/g,
        (_, action, first) => action + (first === '0' ? '1' : '0').repeat(40)
    );

test('V1-alignement : le garde prend les versions du ci.yml fourni', () => {
    const source = read(file);
    const ci = read('ci.yml');
    const bumped = parse(bump(source));
    assert.notDeepEqual(bumped, parse(source));
    const contract = WORKFLOW_RUN_CONTRACTS[file];
    assert.deepEqual(contract(file, bumped, parse(bump(ci))), []);
    assert.match(
        contract(file, bumped, parse(ci)).join('\n'),
        /contrat exact modifié/
    );
});

test('V1-alignement : la politique runtime prend les versions du ci.yml fourni', () => {
    const ci = read('ci.yml');
    const source = read(file);
    const errors = (ciSource) =>
        runtimeWorkflowErrors([
            { file, workflow: parse(bump(source)) },
            { file: 'ci.yml', workflow: parse(ciSource) },
        ]).filter((error) => error.startsWith(file + ':'));
    assert.deepEqual(errors(bump(ci)), []);
    assert.match(
        errors(ci).join('\n'),
        /contrat main\/readonly\/write\/artefact modifié/
    );
});

test('B309 : privilèges et étapes réellement fermés, aucun checkout candidat dans publish-bundle', () => {
    const ci = parse(
        readFileSync(
            new URL('../.github/workflows/ci.yml', import.meta.url),
            'utf8'
        )
    );
    const alignment = alignmentWorkflow(
        ciActionVersions(ci, 'de l’alignement').versions
    );
    const errors = (value) =>
        runtimeWorkflowErrors([
            { file: 'runtime-version-alignment.yml', workflow: value },
            { file: 'ci.yml', workflow: ci },
        ]);
    assert.deepEqual(errors(alignment), []);
    assert.deepEqual(alignment.jobs['prepare-bundle'].permissions, {
        contents: 'read',
        actions: 'read',
        'pull-requests': 'read',
    });
    assert.deepEqual(alignment.jobs['publish-bundle'].permissions, {
        contents: 'write',
        actions: 'write',
        'pull-requests': 'read',
    });
    for (const mutate of [
        (w) => {
            w.jobs['prepare-bundle'].permissions.contents = 'write';
        },
        (w) => {
            w.jobs['publish-bundle'].permissions.issues = 'write';
        },
        (w) => {
            w.jobs['publish-bundle'].if = '${{ true }}';
        },
        (w) => {
            w.jobs['publish-bundle'].steps[0].with.ref =
                '${{ github.event.workflow_run.head_sha }}';
        },
        (w) => {
            w.jobs['publish-bundle'].steps.at(-1).run =
                'node candidate/tools/bundle-metrics-proposal.mjs publish';
        },
        (w) => {
            w.jobs['publish-bundle'].steps.at(-2).run = 'bun install';
        },
        (w) => {
            w.jobs['prepare-bundle'].if =
                "${{ github.ref == 'refs/heads/main' }}";
        },
    ]) {
        const bad = structuredClone(alignment);
        mutate(bad);
        assert.ok(errors(bad).length > 0);
    }
    assert.deepEqual(
        ALLOWED_JOB_WRITES['runtime-version-alignment.yml'].jobs[
            'publish-bundle'
        ],
        ['actions', 'contents']
    );
});
