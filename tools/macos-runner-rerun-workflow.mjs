/**
 * macos-runner-rerun-workflow.mjs — contrat EXACT de
 * `.github/workflows/macos-runner-rerun.yml`
 *
 * `workflow_run` donne au workflow un jeton du dépôt de base, quel que soit
 * le run qui l'a déclenché, et `github.ref` y vaut toujours `main` : la garde
 * `github.ref == 'refs/heads/main'` n'y protège rien. La protection est donc
 * ce contrat : le fichier lu doit égaler `rerunWorkflow()`, clé pour clé et
 * dans le même ordre. `check-workflow-privileges` l'applique par
 * `WORKFLOW_RUN_CONTRACTS`.
 *
 * Forme imposée :
 *   - `decide`, en lecture (`actions`, `checks`, `contents`), extrait `main`
 *     sans garder le jeton, lit l'API et n'exécute qu'un fichier du dépôt,
 *     `tools/macos-runner-rerun.mjs`, sans installer de dépendance ;
 *   - `rerun`, avec `actions: write` seul, n'exécute aucun code du dépôt : ni
 *     checkout, ni action, ni `node`. Une étape `gh` relit la tentative et la
 *     branche, puis demande `rerun-failed-jobs` ; une tentative illisible ou
 *     absente fait sauter la relance (`test "$attempt" != 1`, jamais `-gt`) ;
 *     le POST est `--silent`, pour que `MACOS_RERUN_REQUESTED` sorte sur sa
 *     propre ligne du journal ;
 *   - le nom de branche (donnée de la PR) passe à `gh` par `-f`, chaîne
 *     transmise telle quelle : `-F` lirait le fichier d'une branche nommée
 *     `@<chemin>` et l'enverrait à l'API ;
 *   - « run supplanté » ne compte que les runs de CE dépôt : la liste
 *     `?branch=` de l'API rend aussi les runs des PR de bifurcations de même
 *     nom de branche, qui n'entrent pas dans le groupe de concurrence. Elle
 *     est lue sur une page de 100 runs, le maximum de l'API (30 sans
 *     `per_page`) ;
 *   - une seule valeur de l'événement entre dans les scripts,
 *     `github.event.workflow_run.id`, par `env`, vérifiée numérique par
 *     `if ! [[ … ]]; then exit 1; fi` (forme du workflow d'alignement : un
 *     `[[ … ]]` nu n'arrête pas `set -e` sous bash 3).
 *
 * Les versions de `actions/checkout` et `actions/setup-node` ne sont pas
 * écrites ici : elles sont lues dans ci.yml par `ciActionVersions`
 * (runtime-version-workflow.mjs). Une montée de
 * Dependabot, qui touche tous les workflows à la fois, reste verte ; une
 * montée du seul fichier de relance, une action tierce ou un ci.yml qui
 * emploie deux versions d'une même action restent refusés.
 *
 * Ce fichier n'est jamais exécuté par le workflow : il est lu par le garde.
 */

import { RERUN_EVENTS } from './macos-runner-rerun.mjs';
import {
    ciActionVersions,
    expr,
    runtimeAssertion,
} from './runtime-version-workflow.mjs';

export const RERUN_WORKFLOW_NAME =
    'Relance unique des jobs macOS non attribués';
const EVENT = 'github.event.workflow_run';
// Un objet neuf par étape : YAML n'écrit ni ancre ni alias.
const runEnv = () => ({
    GH_TOKEN: expr('github.token'),
    RUN_ID: expr(EVENT + '.id'),
});
const BRANCH_RUNS =
    'gh api -X GET "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs" -f branch="$branch" -F per_page=100';
const script = (lines) => lines.join('\n') + '\n';

export const COLLECT = script([
    'set -euo pipefail',
    'if ! [[ "$RUN_ID" =~ ^[1-9][0-9]*$ ]]; then exit 1; fi',
    'dir="$RUNNER_TEMP/macos-rerun"',
    'mkdir -p "$dir/annotations"',
    'gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID" > "$dir/run.json"',
    'gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID/attempts/1/jobs?per_page=100" > "$dir/jobs.json"',
    'jq -r \'.jobs[] | select(.conclusion == "cancelled") | .id\' "$dir/jobs.json" > "$dir/cancelled"',
    'while IFS= read -r job; do',
    '  if ! [[ "$job" =~ ^[1-9][0-9]*$ ]]; then exit 1; fi',
    '  gh api "repos/$GITHUB_REPOSITORY/check-runs/$job/annotations?per_page=100" > "$dir/annotations/$job.json"',
    'done < "$dir/cancelled"',
    'branch="$(jq -r \'.head_branch // ""\' "$dir/run.json")"',
    'if test -n "$branch"; then',
    '  ' + BRANCH_RUNS + ' > "$dir/branch-runs.json"',
    'else',
    '  echo \'{"total_count":0,"workflow_runs":[]}\' > "$dir/branch-runs.json"',
    'fi',
]);

export const DECIDE = script([
    'set -euo pipefail',
    'node tools/macos-runner-rerun.mjs decide "$RUNNER_TEMP/macos-rerun" | tee -a "$GITHUB_OUTPUT"',
]);

export const RERUN = script([
    'set -euo pipefail',
    'if ! [[ "$RUN_ID" =~ ^[1-9][0-9]*$ ]]; then exit 1; fi',
    'gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID" > "$RUNNER_TEMP/macos-rerun-run.json"',
    'attempt="$(jq -r \'.run_attempt\' "$RUNNER_TEMP/macos-rerun-run.json")"',
    'branch="$(jq -r \'.head_branch // ""\' "$RUNNER_TEMP/macos-rerun-run.json")"',
    'if test "$attempt" != 1; then echo "MACOS_RERUN_SKIPPED run=$RUN_ID reason=attempt"; exit 0; fi',
    'if test -z "$branch"; then echo "MACOS_RERUN_SKIPPED run=$RUN_ID reason=superseded"; exit 0; fi',
    BRANCH_RUNS + ' > "$RUNNER_TEMP/macos-rerun-branch.json"',
    'latest="$(jq -r --arg repo "$GITHUB_REPOSITORY" \'[.workflow_runs[] | select(.head_repository.full_name == $repo) | .id] | max // 0\' "$RUNNER_TEMP/macos-rerun-branch.json")"',
    'if test "$latest" != "$RUN_ID"; then echo "MACOS_RERUN_SKIPPED run=$RUN_ID reason=superseded"; exit 0; fi',
    'gh api -X POST "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID/rerun-failed-jobs" --silent',
    'echo "MACOS_RERUN_REQUESTED run=$RUN_ID"',
]);

/** Condition du job `decide`, écrite à partir de la liste du module. */
export function decideCondition(events = RERUN_EVENTS) {
    return [
        `${EVENT}.conclusion == 'failure'`,
        `${EVENT}.head_repository.full_name == github.repository`,
        '(' +
            events.map((event) => `${EVENT}.event == '${event}'`).join(' || ') +
            ')',
    ].join(' && ');
}

/** Forme exacte du workflow ; `versions` vient de `ciActionVersions`. */
export function rerunWorkflow(versions, events = RERUN_EVENTS) {
    return {
        name: RERUN_WORKFLOW_NAME,
        on: { workflow_run: { workflows: ['CI'], types: ['completed'] } },
        concurrency: {
            group: 'macos-runner-rerun-' + expr(EVENT + '.id'),
            'cancel-in-progress': false,
        },
        permissions: {},
        jobs: {
            decide: {
                name: 'Décider la relance (lecture seule)',
                if: decideCondition(events),
                'runs-on': 'ubuntu-latest',
                'timeout-minutes': 5,
                permissions: {
                    actions: 'read',
                    checks: 'read',
                    contents: 'read',
                },
                outputs: { decision: expr('steps.decide.outputs.decision') },
                steps: [
                    {
                        uses: versions['actions/checkout'],
                        with: {
                            ref: expr('github.sha'),
                            'persist-credentials': false,
                            'fetch-depth': 1,
                        },
                    },
                    {
                        uses: versions['actions/setup-node'],
                        with: { 'node-version-file': '.nvmrc' },
                    },
                    runtimeAssertion('node'),
                    {
                        id: 'collect',
                        name: 'Lire le run, ses jobs et leurs annotations',
                        env: runEnv(),
                        shell: 'bash',
                        run: COLLECT,
                    },
                    {
                        id: 'decide',
                        name: 'Décider sans réseau',
                        shell: 'bash',
                        run: DECIDE,
                    },
                ],
            },
            rerun: {
                name: 'Relancer une fois les jobs non attribués',
                needs: 'decide',
                if: "github.ref == 'refs/heads/main' && needs.decide.outputs.decision == 'rerun'",
                'runs-on': 'ubuntu-latest',
                'timeout-minutes': 5,
                permissions: { actions: 'write' },
                steps: [
                    {
                        id: 'rerun',
                        name: 'Relancer les jobs échoués, une seule fois',
                        env: runEnv(),
                        shell: 'bash',
                        run: RERUN,
                    },
                ],
            },
        },
    };
}

function isMapping(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Premier chemin où `actual` diffère de `expected` (clés comprises, dans
 * l'ordre), ou `null` s'ils sont égaux.
 */
export function contractDifference(actual, expected, path = '') {
    const here = path || '(racine)';
    if (Array.isArray(expected)) {
        if (!Array.isArray(actual) || actual.length !== expected.length)
            return here;
        for (const [index, item] of expected.entries()) {
            const found = contractDifference(
                actual[index],
                item,
                `${path}[${index}]`
            );
            if (found) return found;
        }
        return null;
    }
    if (isMapping(expected)) {
        if (!isMapping(actual)) return here;
        const keys = Object.keys(expected);
        const seen = Object.keys(actual);
        for (let index = 0; index < Math.max(keys.length, seen.length); index++)
            if (keys[index] !== seen[index]) {
                const key = keys[index] ?? seen[index];
                return path ? `${path}.${key}` : key;
            }
        for (const key of keys) {
            const found = contractDifference(
                actual[key],
                expected[key],
                path ? `${path}.${key}` : key
            );
            if (found) return found;
        }
        return null;
    }
    return Object.is(actual, expected) ? null : here;
}

/** Contrat d'égalité exacte : un message qui nomme le premier écart. */
export function exactContractErrors(file, workflow, expected, origin) {
    const difference = contractDifference(workflow, expected);
    return difference === null
        ? []
        : [
              `${file} : contrat exact modifié en \`${difference}\` ; le fichier doit égaler ${origin}.`,
          ];
}

/**
 * Contrat du fichier de relance. `ci` est ci.yml lu (ou `null` s'il manque) :
 * sans une version unique de chaque action, le contrat est refusé.
 */
export function rerunWorkflowErrors(file, workflow, ci) {
    const { versions, errors } = ciActionVersions(ci, 'du workflow de relance');
    if (errors.length) return errors.map((error) => `${file} : ${error}`);
    return exactContractErrors(
        file,
        workflow,
        rerunWorkflow(versions),
        'rerunWorkflow() (tools/macos-runner-rerun-workflow.mjs)'
    );
}
