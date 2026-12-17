import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml } from 'yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const WORKFLOWS = join(ROOT, '.github/workflows');
const scripts = JSON.parse(
    readFileSync(join(ROOT, 'package.json'), 'utf8')
).scripts;

function workflow(name) {
    return parseYaml(readFileSync(join(WORKFLOWS, name), 'utf8'));
}

// Examiner chaque définition, y compris les scripts appelés via plusieurs
// alias. Les vérifications locales par module peuvent couvrir toutes les tranches.
function retiredCommand(command) {
    return /\b(?:corpus:full|legacy:checkout|checkout-legacy\.mjs|LEGACY_CHECKOUT_TOKEN|SEOS_LEGACY_ROOT)\b/.test(
        command
    );
}

describe('politique CI corpus conditionnelle', () => {
    it('produit toujours le contexte requis et conditionne seulement la passe profonde', () => {
        const job = workflow('ci.yml').jobs.corpus;
        assert.equal(job.name, 'Corpus SEOS — structural-only');
        assert.equal(job.if, undefined);
        const contract = job.steps.find(
            (step) => step.run === 'node tools/corpus/check-corpus-contract.mjs'
        );
        const impact = job.steps.find((step) =>
            step.run?.includes('ci-impact.mjs')
        );
        const deep = job.steps.find((step) => step.run === 'bun run corpus:ci');
        assert.ok(contract, 'contrat rapide absent');
        assert.equal(
            contract.if,
            undefined,
            'contrat rapide devenu conditionnel'
        );
        assert.ok(impact, 'sélecteur de profondeur absent');
        assert.equal(impact.if, undefined, 'sélecteur devenu conditionnel');
        assert.ok(deep, 'passe profonde absente');
        assert.equal(deep.env?.CORPUS_STRUCTURAL_ONLY, '1');
        assert.match(
            scripts['corpus:ci'],
            /^CORPUS_STRUCTURAL_ONLY=1 node tools\/corpus\/emit-all\.mjs --verify --structural-only$/
        );
        assert.equal(deep.if, "steps.corpus-impact.outputs.deep == 'true'");
        for (const step of job.steps.filter(
            (candidate) =>
                candidate.uses?.startsWith('oven-sh/setup-bun@') ||
                candidate.run?.includes('bun install --frozen-lockfile')
        )) {
            assert.equal(step.if, "steps.corpus-impact.outputs.deep == 'true'");
        }
    });

    it('refuse le retour de la comparaison historique, même dans un workflow renommé', () => {
        const retired = readdirSync(WORKFLOWS)
            .filter((name) => /\.ya?ml$/.test(name))
            .filter((name) => {
                const parsed = workflow(name);
                return (
                    /^corpus-full\.ya?ml$/.test(name) ||
                    Object.hasOwn(parsed.jobs, 'corpus-full') ||
                    retiredCommand(JSON.stringify(parsed))
                );
            });
        assert.deepEqual(retired, [], 'preuve historique active en CI');
        for (const [name, command] of Object.entries(scripts)) {
            assert.equal(retiredCommand(name), false, name);
            assert.equal(retiredCommand(command), false, name);
        }
    });

    it('distingue les commandes retirées des contrôles locaux par module', () => {
        assert.equal(retiredCommand('bun run corpus:processing:full'), false);
        assert.equal(retiredCommand(scripts['corpus:processing:full']), false);
        assert.equal(retiredCommand('bun run corpus:full'), true);
        assert.equal(retiredCommand('bun run legacy:checkout'), true);
        assert.equal(
            retiredCommand('node tools/corpus/checkout-legacy.mjs'),
            true
        );
    });
});
