/**
 * nx-migration-qualification-guard.mjs — routage relu du job `qualification`
 * de `.github/workflows/nx-migrations.yml`
 *
 * Déplacement pur depuis `tools/check-workflow-privileges.mjs`, qui atteignait
 * le plafond de 800 lignes de `check-file-weight` : même code, même
 * importateur (`tools/nx-migration-plan.mjs`).
 */

import { AUDIT_ENTRY } from './audit-exceptions.mjs';
import { PLAN_CONDITION } from './check-workflow-privileges.mjs';
import { runtimeAssertion } from './runtime-version-workflow.mjs';

export const QUALIFICATION_CONDITION =
    "github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch' && inputs.mode == 'qualification'";

export function nxQualificationErrors(workflow) {
    const errors = [];
    const inputs = workflow.on?.workflow_dispatch?.inputs;
    const job = workflow.jobs?.qualification;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (
        !same(Object.keys(workflow.jobs ?? {}).sort(), [
            'assess',
            'calculate',
            'fixtures',
            'followup',
            'plan',
            'publish',
            'qualification',
        ])
    )
        errors.push('qualification : job supplémentaire sans routage relu');
    if (
        inputs?.mode?.default !== 'migration' ||
        inputs.mode.type !== 'choice' ||
        !same(inputs.mode.options, ['migration', 'qualification']) ||
        inputs?.candidate_sha?.type !== 'string'
    )
        errors.push('qualification : mode fermé et SHA de dispatch manquants');
    if (
        !same(job?.permissions, { contents: 'read' }) ||
        job?.if !== QUALIFICATION_CONDITION ||
        job?.needs !== undefined ||
        job?.['runs-on'] !== '${{ matrix.os }}' ||
        !same(job?.strategy?.matrix, { os: ['ubuntu-latest', 'macos-15'] }) ||
        job?.strategy?.['fail-fast'] !== false ||
        job?.['timeout-minutes'] !== 45
    )
        errors.push(
            'qualification : matrice readonly ou plafond non conformes'
        );
    if (
        job?.env?.SOURCE_SHA !== '${{ inputs.candidate_sha }}' ||
        job?.env?.TARGET !== '${{ inputs.target }}' ||
        workflow.env?.NX_CACHE_PROJECT_GRAPH !== undefined ||
        job?.env?.NX_CACHE_PROJECT_GRAPH !== undefined ||
        job?.env?.NX_SKIP_NX_CACHE !== 'true' ||
        job?.defaults?.run?.shell !== 'bash'
    )
        errors.push(
            'qualification : identité ou graphe frais déliés des entrées'
        );
    for (const name of ['publish', 'followup'])
        if (
            !workflow.jobs?.[name]?.if?.endsWith(
                " && inputs.mode != 'qualification'"
            )
        )
            errors.push(`qualification : ${name} atteignable`);
    if (workflow.jobs?.plan?.if !== PLAN_CONDITION)
        errors.push('qualification : migration atteignable');
    // Le graphe disque est requis par les enfants à exécuteur. Seules les
    // inspections calculent sans le publier ; le cache de résultats reste coupé.
    const graphInspections = [
        'NX_CACHE_PROJECT_GRAPH=false bunx nx graph --file "$RUNNER_TEMP/nx-qualification/graph.json"',
        'NX_CACHE_PROJECT_GRAPH=false bunx nx show projects --json 2>&1 | tee "$RUNNER_TEMP/nx-qualification/projects.txt"',
    ];
    const steps = job?.steps ?? [];
    const preparation = steps.find((s) => s.id === 'qualification-prepare');
    if (
        !graphInspections.every((command) =>
            preparation?.run
                ?.split('\n')
                .some((line) => line.trim() === command)
        )
    )
        errors.push('qualification : inspection du graphe sans portée locale');
    const checkout = steps.find((s) => s.uses?.startsWith('actions/checkout@'));
    if (
        checkout?.with?.ref !== '${{ github.sha }}' ||
        checkout?.with?.['fetch-depth'] !== 0 ||
        checkout?.with?.['persist-credentials'] !== false
    )
        errors.push('qualification : origine et historique non épinglés');
    const candidate = '${{ runner.temp }}/nx-qualified-candidate';
    const bunSteps = steps.filter((s) =>
        s.uses?.startsWith('oven-sh/setup-bun@')
    );
    const bunAt = steps.indexOf(bunSteps[0]);
    const candidateAt = steps.findIndex(
        (s) => s.id === 'qualification-checkout'
    );
    const prepareAt = steps.indexOf(preparation);
    const nodeSteps = steps.filter((s) =>
        s.uses?.startsWith('actions/setup-node@')
    );
    const trustedNodeAt = steps.indexOf(nodeSteps[0]);
    const candidateNodeAt = steps.indexOf(nodeSteps[1]);
    const inputAt = steps.findIndex((s) => s.id === 'qualification-input');
    const nodeCheck = 'test "$(node --version)" = "v$(cat .nvmrc)"';
    if (
        nodeSteps.length !== 2 ||
        trustedNodeAt <= steps.indexOf(checkout) ||
        trustedNodeAt + 2 !== inputAt ||
        !same(nodeSteps[0]?.with, { 'node-version-file': '.nvmrc' }) ||
        !same(steps[trustedNodeAt + 1], runtimeAssertion('node')) ||
        candidateAt < 0 ||
        candidateNodeAt !== candidateAt + 1 ||
        !same(nodeSteps[1]?.with, {
            'node-version-file': candidate + '/.nvmrc',
        }) ||
        !same(steps[candidateNodeAt + 1], {
            ...runtimeAssertion('node'),
            'working-directory': candidate,
        }) ||
        bunSteps.length !== 1 ||
        bunAt !== candidateNodeAt + 2 ||
        bunAt + 2 !== prepareAt ||
        !same(bunSteps[0]?.with, {
            'bun-version-file': candidate + '/package.json',
        }) ||
        !same(steps[bunAt + 1], {
            ...runtimeAssertion('bun', '', undefined, true),
            'working-directory': candidate,
        }) ||
        steps[candidateAt]?.run
            ?.split('\n')
            .some((line) => line.trim() === nodeCheck) ||
        steps
            .slice(0, bunAt)
            .some((s) => /\bbun\s+(?:install|i)\b/.test(s.run ?? ''))
    )
        errors.push(
            'qualification : runtime candidat non vérifié avant installation'
        );
    for (const step of steps) {
        for (const line of (step.run ?? '').split('\n').map((l) => l.trim()))
            if (
                !line.startsWith('#') &&
                line.includes('NX_CACHE_PROJECT_GRAPH') &&
                (step.id !== 'qualification-prepare' ||
                    !graphInspections.includes(line))
            )
                errors.push(
                    'qualification : cache du graphe désactivé hors inspection'
                );
        if (
            step.if !== undefined &&
            !step.uses?.startsWith('actions/upload-artifact@')
        )
            errors.push(
                'qualification : étape conditionnelle, un OS pourrait être incomplet'
            );
        if (step['continue-on-error'] !== undefined || step.env !== undefined)
            errors.push('qualification : erreur masquée ou identité remplacée');
        if (
            /\b(?:bunx\s+nx|nx)\s+migrate\b|nx-migration-plan\.mjs (?:plan|outcome|collect|assess)\b|\bgit\s+push\b|\bgh\b/.test(
                step.run ?? ''
            )
        )
            errors.push('qualification : migration ou publication interdite');
    }
    const required = {
        'qualification-input': [
            'node tools/nx-migration-qualification.mjs input "$SOURCE_SHA" "$TARGET"',
            '"$GITHUB_SERVER_URL/$GITHUB_REPOSITORY"|"$GITHUB_SERVER_URL/$GITHUB_REPOSITORY.git") ;;',
            'git cat-file -e "$SOURCE_SHA^{commit}"',
            'git for-each-ref --format=\'%(refname)\' --contains "$SOURCE_SHA" refs/remotes/origin/',
            'test -n "$(printf \'%s\\n\' "$branches" | grep -v \'^refs/remotes/origin/HEAD$\')"',
            'cp tools/nx-migration-qualification.mjs "$RUNNER_TEMP/nx-qualification-tools.mjs"',
        ],
        'qualification-checkout': [
            'git clone --no-hardlinks --no-checkout "$GITHUB_WORKSPACE" "$RUNNER_TEMP/nx-qualified-candidate"',
            'git checkout --detach "$SOURCE_SHA"',
            'test "$(git rev-parse HEAD)" = "$SOURCE_SHA"',
            'test ! -e migrations.json',
        ],
        'qualification-prepare': [
            'bun install --frozen-lockfile --ignore-scripts',
            'node "$RUNNER_TEMP/nx-qualification-tools.mjs" installed "$TARGET"',
            ...graphInspections,
            'node tools/nx-migration-plan.mjs candidates "$TARGET"',
        ],
        'qualification-material': [
            'bun run promote-library-compatibility --app backoffice-angular --library angular-material',
        ],
        'qualification-tailwind-angular': [
            'bun run promote-library-compatibility --app library-qualification-angular --library tailwind',
        ],
        'qualification-tailwind-react': [
            'bun run promote-library-compatibility --app library-qualification-react --library tailwind',
        ],
        'qualification-controls': [
            'if test "$RUNNER_OS" = Linux; then',
            'bun run bundle:metrics',
            'bun run check:bundle-metrics-freshness',
            'bun run check:bun-lock-catalog-integrity',
            'bun run check:dependabot-policy',
            'bun run check:library-setup',
            AUDIT_ENTRY,
        ],
        'qualification-bundle': [
            'git merge-base --is-ancestor "$SOURCE_SHA" HEAD',
            'git diff-tree --no-commit-id -r --name-only -z "$commit"',
            'conventions/libraries/angular/angular-material.compat.json|conventions/libraries/angular/tailwind.compat.json|conventions/libraries/react/tailwind.compat.json|apps/backoffice-angular/bundle-metrics.json) ;;',
            'git bundle create "$RUNNER_TEMP/nx-qualification/candidate.bundle" "$SOURCE_SHA..qualification/nx-$TARGET"',
            'git bundle verify "$RUNNER_TEMP/nx-qualification/candidate.bundle"',
            'printf \'%s\\n\' "$SOURCE_SHA" > "$RUNNER_TEMP/nx-qualification/base-sha.txt"',
            'shasum -a 256 candidate.bundle > candidate.bundle.sha256',
        ],
    };
    const ordered = steps.filter((s) => s.id).map((s) => s.id);
    if (!same(ordered, Object.keys(required)))
        errors.push('qualification : séquence native incomplète');
    for (const [id, commands] of Object.entries(required)) {
        const step = steps.find((s) => s.id === id);
        if (
            !commands.every((c) =>
                step?.run?.split('\n').some((l) => l.trim().includes(c))
            )
        )
            errors.push(`qualification : garde native manquante (${id})`);
        if (
            id !== 'qualification-input' &&
            id !== 'qualification-checkout' &&
            step?.['working-directory'] !==
                '${{ runner.temp }}/nx-qualified-candidate'
        )
            errors.push(`qualification : mauvais arbre candidat (${id})`);
    }
    const upload = steps.filter((s) =>
        s.uses?.startsWith('actions/upload-artifact@')
    );
    if (
        upload.length !== 1 ||
        upload[0].if !== 'always()' ||
        !same(upload[0].with, {
            name: 'nx-qualification-${{ matrix.os }}-${{ github.run_id }}-${{ github.run_attempt }}',
            path: '${{ runner.temp }}/nx-qualification',
            'if-no-files-found': 'error',
            'retention-days': 7,
        })
    )
        errors.push(
            'qualification : artefact non lié au système/run/tentative'
        );
    return errors;
}
