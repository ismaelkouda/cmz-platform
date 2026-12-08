import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export const CI_WORKFLOW = 'ci.yml';
export const VERSIONED_ACTIONS = [
    'actions/checkout',
    'actions/setup-node',
    'actions/upload-artifact',
    'actions/download-artifact',
    'oven-sh/setup-bun',
];

function actionUses(workflow) {
    return Object.values(workflow?.jobs ?? {}).flatMap((job) =>
        (Array.isArray(job?.steps) ? job.steps : [])
            .map((step) => step?.uses)
            .filter((uses) => typeof uses === 'string')
    );
}

export function ciActionVersions(ci, consumer, actions = VERSIONED_ACTIONS) {
    const versions = {};
    const errors = [];
    const uses = actionUses(ci);
    for (const action of actions) {
        const found = [
            ...new Set(uses.filter((ref) => ref.startsWith(action + '@'))),
        ].sort();
        if (found.length === 1 && found[0].length > action.length + 1)
            versions[action] = found[0];
        else
            errors.push(
                `${CI_WORKFLOW} : une seule version de ${action} attendue (source des versions ${consumer}), trouvé ${JSON.stringify(found)}`
            );
    }
    return { versions, errors };
}

export function readCiActionVersions(consumer) {
    const ci = parse(
        readFileSync(
            new URL('../.github/workflows/' + CI_WORKFLOW, import.meta.url),
            'utf8'
        )
    );
    return ciActionVersions(ci, consumer);
}

function workflowActionVersionErrors(entries, ci) {
    const { versions, errors } = ciActionVersions(ci, 'des workflows');
    for (const { file, workflow } of entries) {
        for (const uses of new Set(actionUses(workflow))) {
            const action = uses.split('@')[0];
            if (Object.hasOwn(versions, action) && versions[action] !== uses)
                errors.push(
                    `${file} : ${uses}, version de ci.yml attendue : ${versions[action]}`
                );
        }
    }
    return errors;
}

export function workflowActionVersionContentErrors(workflows) {
    const entries = workflows.flatMap(({ file, content }) => {
        try {
            return [{ file, workflow: parse(content) }];
        } catch {
            return []; // Le garde des workflows fournit le diagnostic YAML.
        }
    });
    return workflowActionVersionErrors(
        entries,
        entries.find(({ file }) => file === CI_WORKFLOW)?.workflow
    );
}
