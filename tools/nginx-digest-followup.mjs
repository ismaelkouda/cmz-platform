#!/usr/bin/env node
// NGINX-FRAICHEUR, suivi de l'alerte (décision « 1 » du propriétaire,
// 2026-12-01) : seule étape de code du job `followup` de
// .github/workflows/nginx-digest-freshness.yml. Il lit l'issue du contrôle
// (check-nginx-digest.mjs) dans l'environnement, construit le titre et le
// corps, puis applique le plan du module générique issue-followup.mjs.
//
// Entrées, toutes des DONNÉES comparées à des formes fermées, jamais
// interprétées : `CODE` et `SINCE` (sorties du job de contrôle, passées par
// l'`env` exact de l'étape), `GITHUB_REPOSITORY`, `GITHUB_RUN_ID`,
// `GITHUB_RUN_ATTEMPT` et `GITHUB_EVENT_NAME` (variables natives du runner,
// que l'`env` d'un workflow ne peut pas remplacer), `GH_TOKEN` (jeton natif du
// job, lu par le client seulement).
//
//   - code 0 (à jour) : fermer l'issue, sur un run PLANIFIÉ seulement ; un
//     lancement manuel vert ne ferme rien ;
//   - code 1 (périmé) : ouvrir ou actualiser, « Dependabot n'a proposé aucune
//     PR depuis <durée> : vérifier son journal » ;
//   - code 2 (injoignable), code absent (le contrôle n'a pas pu s'exécuter)
//     ou toute autre valeur : ouvrir ou actualiser « vérification
//     impossible », JAMAIS fermer ;
//   - code 3 (EN ATTENTE de Dependabot) : ne rien faire, aucune requête.
//
// Le job ne tourne que sur `main` (`if` du job, exigé par
// check-workflow-privileges.mjs) ; sa forme est gardée par
// nginx-followup-policy.mjs. Le module n'importe que des modules sans
// dépendance : le job n'installe rien.
import { fileURLToPath } from 'node:url';

import {
    createGithubIssuesClient,
    describeFollowupAction,
    isRepository,
    syncIssueFollowup,
} from './issue-followup.mjs';
import { NGINX_PENDING_HOURS } from './nginx-relay-constants.mjs';

export const NGINX_FOLLOWUP_LABEL = 'suivi:nginx-digest';
export const NGINX_FOLLOWUP_TITLE =
    'nginx du relais : empreinte épinglée à rafraîchir';
export const NGINX_FOLLOWUP_ASSIGNEES = ['ismaelkouda'];
export const NGINX_FOLLOWUP_LABEL_DESCRIPTION =
    "Suivi automatique de la fraîcheur de l'image nginx du relais";

const SINCE_SHAPE = /^(?:0|[1-9][0-9]{0,5})$/;
const RUN_ID_SHAPE = /^[1-9][0-9]{0,19}$/;
const RUN_ATTEMPT_SHAPE = /^[1-9][0-9]{0,5}$/;

// Intention du suivi, d'après le code du contrôle et l'événement du run.
export function nginxFollowupState(env) {
    const code = env.CODE ?? '';
    if (code === '3')
        return { intent: 'none', reason: 'code 3 : en attente de Dependabot' };
    if (code === '0')
        return env.GITHUB_EVENT_NAME === 'schedule'
            ? { intent: 'close' }
            : {
                  intent: 'none',
                  reason: 'code 0 hors run planifié : la fermeture attend le prochain run planifié',
              };
    if (code === '1') return { intent: 'open', stale: true };
    return {
        intent: 'open',
        stale: false,
        detail:
            code === '2'
                ? 'code 2'
                : code === ''
                  ? 'code absent'
                  : 'code invalide',
    };
}

function runUrl(env) {
    if (!isRepository(env.GITHUB_REPOSITORY))
        throw new Error('suivi : GITHUB_REPOSITORY absent ou illisible');
    if (!RUN_ID_SHAPE.test(env.GITHUB_RUN_ID ?? ''))
        throw new Error('suivi : GITHUB_RUN_ID absent ou illisible');
    return `https://github.com/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`;
}

export function nginxFollowupBody(state, env) {
    if (!RUN_ATTEMPT_SHAPE.test(env.GITHUB_RUN_ATTEMPT ?? ''))
        throw new Error('suivi : GITHUB_RUN_ATTEMPT absent ou illisible');
    const since = SINCE_SHAPE.test(env.SINCE ?? '')
        ? `${env.SINCE} h`
        : `plus de ${NGINX_PENDING_HOURS} h`;
    const cause = state.stale
        ? `CMZ_NGINX_DIGEST_STALE : l'empreinte épinglée n'est plus celle du tag au registre, republié il y a ${since}. Dependabot n'a proposé aucune PR depuis ${since} : vérifier son journal (Insights, Dependency graph, Dependabot).`
        : `CMZ_NGINX_DIGEST_UNVERIFIABLE : le contrôle n'a pas pu conclure (${state.detail}). Une vérification impossible n'est jamais lue comme « à jour ».`;
    return [
        "La vérification quotidienne de fraîcheur de l'image nginx du relais est rouge.",
        '',
        `Run : ${runUrl(env)}`,
        `Tentative : ${env.GITHUB_RUN_ATTEMPT}. Cause : ${cause}`,
        '',
        `[Conduite pour le relais](https://github.com/${env.GITHUB_REPOSITORY}/blob/main/docs/architecture/external-application-creation.md#relais-de-même-origine-et-configuration-dexécution--x4-config)`,
        '1. Une PR Dependabot « build(docker): bump nginx » est ouverte : la relire et la faire fusionner.',
        '2. Aucune PR : lire le journal de Dependabot pour ce dossier avant toute action ; si le robot ne peut pas proposer la mise à jour, soumettre une PR qui actualise le digest d’index du Dockerfile du harnais.',
        "Cette issue se ferme seule au prochain run planifié vert sur main, à code 0 ; elle est rouverte au prochain écart. Une republication récente, ou une PR ouverte, donne l'état « en attente » : ni issue ni fermeture.",
        '',
    ].join('\n');
}

// Un passage du suivi ; `fetch` injectable pour les tests. Rend les lignes
// à afficher.
export async function runNginxFollowup({ env = process.env, fetch } = {}) {
    const state = nginxFollowupState(env);
    if (state.intent === 'none')
        return [`suivi nginx : rien à faire (${state.reason})`];
    const options = {
        label: NGINX_FOLLOWUP_LABEL,
        labelDescription: NGINX_FOLLOWUP_LABEL_DESCRIPTION,
        assignees: NGINX_FOLLOWUP_ASSIGNEES,
        intent: state.intent,
        ...(state.intent === 'open'
            ? {
                  title: NGINX_FOLLOWUP_TITLE,
                  body: nginxFollowupBody(state, env),
              }
            : {
                  closingComment: `Empreinte à jour au run planifié ${runUrl(env)} : issue fermée.`,
              }),
    };
    const client = createGithubIssuesClient({ env, fetch });
    const plan = await syncIssueFollowup(client, options);
    if (plan.length === 0) return ['suivi nginx : rien à changer'];
    return plan.map((step) => `suivi nginx : ${describeFollowupAction(step)}`);
}

// Aucune sortie ne porte le jeton : les messages du client n'en contiennent
// pas, et toute occurrence est masquée en dernier recours.
export function redactToken(text, env = process.env) {
    const token = env.GH_TOKEN;
    const value = String(text);
    return typeof token === 'string' && token.length >= 8
        ? value.replaceAll(token, '***')
        : value;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    try {
        for (const line of await runNginxFollowup())
            console.log(redactToken(line));
    } catch (error) {
        console.error(
            `✖ ${redactToken(error?.message ?? 'erreur inattendue')}`
        );
        process.exitCode = 1;
    }
}
