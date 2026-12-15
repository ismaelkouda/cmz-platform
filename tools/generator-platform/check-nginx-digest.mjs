#!/usr/bin/env node
// X4-config, NGINX-FRAICHEUR (b) : fraîcheur de l'empreinte de l'image nginx
// du relais. Dependabot (écosystème docker, tous les jours à 05:00 UTC, délai
// de réserve `cooldown` de 0 jour pour nginx : décision du propriétaire du
// 2026-11-30) met lui-même à jour cette empreinte, même à tag inchangé : PR
// #13 du 2026-11-16, et dependabot-core
// docker/lib/dependabot/docker/update_checker.rb (@198c21e0). Il en est la
// source primaire ; ce script n'est que son chien de garde. Il tourne chaque
// jour dans .github/workflows/nginx-digest-freshness.yml, et jamais dans la CI
// des PR : une republication par Docker Hub ne rougit plus main ni les PR. Il
// voit ce que Dependabot laisse passer : index multi-arch changé à manifestes
// identiques, suppression expérimentale des PR d'empreinte, registre muet.
// Il compare l'empreinte épinglée, lue par le seul analyseur
// (check-nginx-image.mjs), à celle du tag dans le registre, avec quatre issues
// fermées :
//   0 : concordance ;
//   1 : empreinte périmée : écart, republication plus ancienne que
//       NGINX_PENDING_HOURS, et aucune PR ouverte sur le dossier du harnais ;
//   2 : vérification impossible (registre injoignable, délai, réponse
//       illisible, date ou liste de PR illisible) ;
//   3 : EN ATTENTE : écart, mais le tag a été republié il y a moins de
//       NGINX_PENDING_HOURS (24 h de cadence de Dependabot + 12 h de retard
//       mesuré des runs planifiés ; `tag_last_pushed`, la date que lit
//       Dependabot), OU une PR ouverte touche déjà le dossier du harnais. Le
//       processus sort 0 (job vert) : le suivi n'ouvre ni ne ferme rien.
// Jamais de vert par défaut : un code 2 ne masque pas un écart, et seul le
// code 0 ferme l'alerte.
//
// Aucune lecture de `dependabot.yml` ici : la garde `check:dependabot-policy`
// impose en CI le cron quotidien et le délai de 0 jour dont la tolérance
// dépend (nginx-relay-constants.mjs). Le contrôle n'importe que des modules
// sans dépendance : le workflow ne lance aucune installation.
//
// Sortie d'étape : `code=<0|1|2|3>` (et `since=<heures>` si la date est
// connue) est écrit dans `$GITHUB_OUTPUT` AVANT la fin du processus, pour que
// le suivi distingue 1 de 2 : un job qui échoue sort `failure` dans les deux
// cas. Une sortie absente (le script n'a pas pu s'exécuter) n'est jamais lue
// comme « à jour ».
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
    NGINX_PENDING_HOURS,
    NGINX_RELAY_DIRECTORY,
} from '../nginx-relay-constants.mjs';
import {
    pinnedNginxImage,
    readNginxHarnessDockerfile,
} from './check-nginx-image.mjs';

export const DIGEST_TIMEOUT_MS = 60_000;
const HOUR_MS = 60 * 60 * 1000;
const API_PAGE = 100;
const API_MAX_PAGES = 5;
const HARNESS_PREFIX = `${NGINX_RELAY_DIRECTORY.slice(1)}/`;

function defaultRun(args) {
    return spawnSync('docker', args, {
        encoding: 'utf8',
        timeout: DIGEST_TIMEOUT_MS,
        env: { PATH: process.env.PATH, HOME: process.env.HOME },
    });
}

// Date de dernière publication du tag, `tag_last_pushed` de Docker Hub : celle
// que lit Dependabot (docker/lib/dependabot/docker/update_checker.rb:536
// @198c21e0), sans délai appliqué quand elle manque.
async function defaultLastPushed(tag) {
    const response = await fetch(
        `https://hub.docker.com/v2/namespaces/library/repositories/nginx/tags/${encodeURIComponent(tag)}`,
        { signal: AbortSignal.timeout(DIGEST_TIMEOUT_MS) }
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return Date.parse((await response.json()).tag_last_pushed);
}

async function githubPages(path, env) {
    const headers = { Accept: 'application/vnd.github+json' };
    const token = env.GH_TOKEN ?? env.GITHUB_TOKEN;
    if (token) headers.Authorization = `Bearer ${token}`;
    const items = [];
    for (let page = 1; page <= API_MAX_PAGES; page++) {
        const response = await fetch(
            `https://api.github.com/${path}${path.includes('?') ? '&' : '?'}per_page=${API_PAGE}&page=${page}`,
            { headers, signal: AbortSignal.timeout(DIGEST_TIMEOUT_MS) }
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const batch = await response.json();
        if (!Array.isArray(batch)) throw new Error('réponse illisible');
        items.push(...batch);
        if (batch.length < API_PAGE) return items;
    }
    throw new Error('trop de pages');
}

// Une PR OUVERTE touche-t-elle le dossier du harnais ? Lecture seule de
// l'API (jeton `pull-requests: read` du job). Toute erreur lève : le contrôle
// rend alors 2, jamais « périmé » ni « en attente » sur une lecture manquée.
export async function defaultHarnessPullRequestOpen(env = process.env) {
    const repository = env.GITHUB_REPOSITORY;
    if (!/^[\w.-]+\/[\w.-]+$/.test(repository ?? ''))
        throw new Error('GITHUB_REPOSITORY absent');
    const pulls = await githubPages(
        `repos/${repository}/pulls?state=open`,
        env
    );
    for (const pull of pulls) {
        if (!Number.isInteger(pull?.number)) throw new Error('PR illisible');
        const files = await githubPages(
            `repos/${repository}/pulls/${pull.number}/files`,
            env
        );
        if (
            files.some((file) =>
                String(file?.filename).startsWith(HARNESS_PREFIX)
            )
        )
            return true;
    }
    return false;
}

// `lastPushed(tag)` : instant en ms de la dernière publication du tag, lu
// seulement quand l'empreinte diffère. `harnessPullRequestOpen()` : vrai si
// une PR ouverte touche le dossier du harnais, lu seulement quand la
// republication est plus ancienne que NGINX_PENDING_HOURS. `now` : instant de
// la comparaison.
export async function checkNginxDigest(
    dockerfile,
    run = defaultRun,
    {
        lastPushed = defaultLastPushed,
        harnessPullRequestOpen = defaultHarnessPullRequestOpen,
        now = Date.now(),
    } = {}
) {
    const pinned = pinnedNginxImage(dockerfile);
    if (!pinned)
        return {
            code: 2,
            message: `CMZ_NGINX_DIGEST_UNVERIFIABLE image non épinglée par tag et empreinte`,
        };
    const image = `nginx:${pinned.tag}`;
    const unverifiable = {
        code: 2,
        message: `CMZ_NGINX_DIGEST_UNVERIFIABLE ${image} : vérification impossible`,
    };
    let result;
    try {
        result = run(['buildx', 'imagetools', 'inspect', image]);
    } catch {
        return unverifiable;
    }
    if (!result || result.error || result.signal || result.status !== 0)
        return unverifiable;
    const digests = [
        ...String(result.stdout ?? '').matchAll(
            /^Digest:\s+(sha256:[a-f0-9]{64})\s*$/gm
        ),
    ].map((found) => found[1]);
    if (digests.length !== 1) return unverifiable;
    if (digests[0] === pinned.digest)
        return { code: 0, message: `CMZ_NGINX_DIGEST_OK ${image}` };
    let pushed;
    try {
        pushed = await lastPushed(pinned.tag);
    } catch {
        return unverifiable;
    }
    if (!Number.isFinite(pushed)) return unverifiable;
    const hours = Math.max(0, Math.floor((now - pushed) / HOUR_MS));
    if (now - pushed < NGINX_PENDING_HOURS * HOUR_MS)
        return {
            code: 3,
            since: hours,
            message: `CMZ_NGINX_DIGEST_PENDING ${image} : empreinte différente, republication il y a ${hours} h (moins de ${NGINX_PENDING_HOURS} h) : Dependabot n'a pas encore pu passer`,
        };
    let proposed;
    try {
        proposed = await harnessPullRequestOpen();
    } catch {
        return unverifiable;
    }
    if (proposed === true)
        return {
            code: 3,
            since: hours,
            message: `CMZ_NGINX_DIGEST_PENDING ${image} : empreinte différente, une PR ouverte touche déjà ${NGINX_RELAY_DIRECTORY}`,
        };
    if (proposed !== false) return unverifiable;
    return {
        code: 1,
        since: hours,
        message: `CMZ_NGINX_DIGEST_STALE ${image} : empreinte périmée depuis ${hours} h, aucune PR ouverte sur ${NGINX_RELAY_DIRECTORY}`,
    };
}

// Écrit `code=<n>` (et `since=<heures>`) dans le fichier de sorties d'étape de
// GitHub Actions. Les deux valeurs sont des entiers : rien d'autre n'y passe.
export function writeStepOutput({ code, since }, env = process.env) {
    if (!env.GITHUB_OUTPUT) return;
    let text = `code=${code}\n`;
    if (Number.isInteger(since) && since >= 0) text += `since=${since}\n`;
    appendFileSync(env.GITHUB_OUTPUT, text);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    let outcome;
    try {
        outcome = await checkNginxDigest(readNginxHarnessDockerfile());
    } catch {
        outcome = {
            code: 2,
            message: `CMZ_NGINX_DIGEST_UNVERIFIABLE erreur inattendue`,
        };
    }
    (outcome.code === 0 || outcome.code === 3 ? console.log : console.error)(
        outcome.message
    );
    writeStepOutput(outcome);
    // 3 (en attente) sort 0 : le job reste vert, le suivi ne bouge pas.
    process.exitCode = outcome.code === 3 ? 0 : outcome.code;
}
