// NGINX-FRAICHEUR, garde du workflow quotidien de fraîcheur
// (.github/workflows/nginx-digest-freshness.yml). Décision « 1 » du
// propriétaire (2026-12-01) : la logique du suivi est sortie du shell
// (tools/nginx-digest-followup.mjs, tools/issue-followup.mjs). Cette garde ne
// vérifie que la FORME, sans analyser aucun script, et elle couvre TOUT le
// workflow (relecteurs A et B, 2026-12-01) : le workflow analysé doit être
// ÉGAL, clé par clé et valeur par valeur, à nginxWorkflowShape(). Chaque écart
// est nommé par son chemin ; une expression `${{ }}` dans un `run` a son
// message propre.
//
// Ce que la forme exacte ferme, entre autres :
//   - racine : ni `env` ni `defaults` (ils atteindraient le job qui écrit),
//     `concurrency` exact (deux runs simultanés ouvriraient deux issues),
//     `on` exact : `workflow_dispatch` sans entrée et le cron de
//     NGINX_FRESHNESS_CRON (nginx-relay-constants.mjs), source unique que la
//     politique Dependabot compare aussi au cron de Dependabot ;
//   - job `freshness` : ses étapes exactes, `check` en DERNIÈRE (une étape
//     avant elle pourrait forger `code=0`, une étape après elle ferait fermer
//     l'issue sur un run rouge) ;
//   - job `followup` : droits `contents: read` et `issues: write`, runner,
//     condition, étapes et `env` exacts.
// La 3e étape de chaque job est la vérification du runtime que
// runtime-version-workflow.mjs impose après tout `setup-node` : elle est
// comparée à runtimeAssertion('node'), sa source unique. Les versions de
// `actions/checkout` et `actions/setup-node` sont lues dans ci.yml par
// ciActionVersions (runtime-version-workflow.mjs, une seule version par
// action), source unique : une montée de Dependabot, qui touche tous les
// workflows à la fois, reste verte.
//
// Le texte YAML est lu document par document (workflowSource,
// check-workflow-privileges.mjs) : un second document, une erreur (clé en
// double comprise), un avertissement (étiquette YAML inconnue) ou une
// directive `%YAML` sont refusés par un message nommé, jamais par une
// exception.
//
// check-workflow-privileges.mjs ne charge ce module que dans sa CLI (import
// dynamique) : les copies d'outils des tests de nx-migration-plan n'en
// dépendent pas.
import { parse as parseYaml } from 'yaml';

import {
    NGINX_FRESHNESS_WORKFLOW,
    workflowSource,
} from './check-workflow-privileges.mjs';
import { NGINX_FRESHNESS_CRON } from './nginx-relay-constants.mjs';
import {
    CI_WORKFLOW,
    ciActionVersions as versionsFromCi,
    runtimeAssertion,
} from './runtime-version-workflow.mjs';

export const NGINX_FOLLOWUP_CONDITION =
    "github.ref == 'refs/heads/main' && !cancelled()";
export const NGINX_FOLLOWUP_RUN = 'node tools/nginx-digest-followup.mjs';
export const NGINX_CHECK_RUN =
    'node tools/generator-platform/check-nginx-digest.mjs';
const TOKEN = '${{ github.token }}';

const isMapping = (value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value);
const show = (value) => JSON.stringify(value) ?? 'rien';

// Version de chaque action dans ci.yml : `{ 'actions/checkout':
// 'actions/checkout@v7', … }`, ou une erreur si ci.yml en emploie plusieurs
// (ou aucune).
export const ciActionVersions = (ci) => versionsFromCi(ci, 'du workflow nginx');

// Forme exacte du workflow, construite depuis les sources uniques.
export function nginxWorkflowShape(versions) {
    const steps = () => [
        {
            uses: versions['actions/checkout'],
            with: { 'persist-credentials': false },
        },
        {
            uses: versions['actions/setup-node'],
            with: { 'node-version-file': '.nvmrc' },
        },
        runtimeAssertion('node'),
    ];
    return {
        name: "Fraîcheur de l'image nginx du relais",
        on: {
            schedule: [{ cron: NGINX_FRESHNESS_CRON }],
            workflow_dispatch: null,
        },
        permissions: { contents: 'read' },
        concurrency: {
            group: 'nginx-digest-freshness',
            'cancel-in-progress': false,
        },
        jobs: {
            freshness: {
                name: 'Empreinte nginx contre le registre',
                'runs-on': 'ubuntu-24.04',
                'timeout-minutes': 10,
                permissions: { contents: 'read', 'pull-requests': 'read' },
                outputs: {
                    code: '${{ steps.check.outputs.code }}',
                    since: '${{ steps.check.outputs.since }}',
                },
                steps: [
                    ...steps(),
                    {
                        name: 'Empreinte épinglée contre son tag au registre',
                        id: 'check',
                        env: { GH_TOKEN: TOKEN },
                        run: NGINX_CHECK_RUN,
                    },
                ],
            },
            followup: {
                name: 'Issue unique de suivi (main seulement)',
                needs: ['freshness'],
                if: NGINX_FOLLOWUP_CONDITION,
                'runs-on': 'ubuntu-24.04',
                'timeout-minutes': 10,
                permissions: { contents: 'read', issues: 'write' },
                steps: [
                    ...steps(),
                    {
                        name: "Ouvrir, actualiser ou fermer l'issue unique",
                        env: {
                            GH_TOKEN: TOKEN,
                            CODE: '${{ needs.freshness.outputs.code }}',
                            SINCE: '${{ needs.freshness.outputs.since }}',
                        },
                        run: NGINX_FOLLOWUP_RUN,
                    },
                ],
            },
        },
    };
}

const child = (path, key) => (path ? `${path}.${key}` : key);
const where = (path) => path || 'racine';

// Écarts entre `actual` et `expected`, nommés par leur chemin : clé non
// admise, clé manquante, nombre d'éléments, valeur. Aucune lecture du texte
// des scripts : un `run` est une valeur comme une autre, comparée à
// l'identique ; seule une expression `${{ }}` y reçoit un message propre.
export function exactShapeErrors(actual, expected, path = '') {
    if (isMapping(expected)) {
        if (!isMapping(actual)) return [`${where(path)} : objet attendu`];
        const errors = [];
        for (const key of Object.keys(actual))
            if (!Object.hasOwn(expected, key))
                errors.push(`${where(path)} : clé non admise « ${key} »`);
        for (const key of Object.keys(expected))
            if (!Object.hasOwn(actual, key))
                errors.push(`${where(path)} : clé manquante « ${key} »`);
            else
                errors.push(
                    ...exactShapeErrors(
                        actual[key],
                        expected[key],
                        child(path, key)
                    )
                );
        return errors;
    }
    if (Array.isArray(expected)) {
        if (!Array.isArray(actual)) return [`${where(path)} : liste attendue`];
        if (actual.length !== expected.length)
            return [
                `${where(path)} : ${actual.length} éléments, ${expected.length} attendus`,
            ];
        return expected.flatMap((item, index) =>
            exactShapeErrors(actual[index], item, `${path}[${index}]`)
        );
    }
    if (
        path.endsWith('.run') &&
        typeof actual === 'string' &&
        actual.includes('${{')
    )
        return [`${path} : expression \${{ }} interdite dans un run`];
    return actual === expected
        ? []
        : [
              `${where(path)} : ${show(expected)} attendu, trouvé ${show(actual)}`,
          ];
}

export function nginxFollowupErrors(workflow, versions) {
    return exactShapeErrors(workflow, nginxWorkflowShape(versions)).map(
        (error) => `${NGINX_FRESHNESS_WORKFLOW} : ${error}`
    );
}

// Point d'entrée de la CLI check-workflow-privileges : `workflows` est la
// liste { file, content } qu'elle a lue (dont ci.yml, source des versions).
export function nginxFollowupContentErrors(workflows) {
    const prefix = (error) => `${NGINX_FRESHNESS_WORKFLOW} : ${error}`;
    const entry = workflows.find(
        ({ file }) => file === NGINX_FRESHNESS_WORKFLOW
    );
    if (!entry) return [prefix('workflow absent')];
    const source = workflowSource(entry.content);
    if (source.errors) return source.errors.map(prefix);
    const ci = workflows.find(({ file }) => file === CI_WORKFLOW);
    let ciWorkflow;
    try {
        ciWorkflow = parseYaml(ci?.content ?? '');
    } catch {
        return [
            prefix(`${CI_WORKFLOW} illisible : versions des actions inconnues`),
        ];
    }
    const { versions, errors } = ciActionVersions(ciWorkflow);
    if (errors.length) return errors.map(prefix);
    return nginxFollowupErrors(source.workflow, versions);
}
