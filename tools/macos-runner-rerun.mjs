#!/usr/bin/env node
/**
 * macos-runner-rerun.mjs — relance UNIQUE des jobs macOS « not acquired »
 *
 * Constat mesuré du 16 au 24/11/2026, dans ce dépôt et dans son jumeau : 7 à
 * 8 % des jobs macOS hébergés ne reçoivent aucune machine. GitHub les annule
 * sans exécuter une étape, sans runner, avec l'annotation `failure` exacte
 * `NOT_ACQUIRED`, et le run finit en `failure` (43 jobs sur 43). Une relance
 * des jobs échoués trouve une machine 6 fois sur 7. Le texte de l'annotation
 * n'est pas documenté publiquement : il est mesuré.
 *
 * Ce module décide, sans réseau, s'il faut relancer UNE fois les jobs échoués
 * d'un run du workflow CI. Le filtre est fermé : une condition fausse, une
 * donnée absente ou illisible donnent « ne pas relancer ». Conditions, dans
 * l'ordre des raisons (`REASONS`) :
 *   C-1 `workflow`   : le run est `CI`, de `.github/workflows/ci.yml`, fini.
 *                      Le filtre `workflows:` de `workflow_run` porte sur le
 *                      NOM ; le chemin écarte un homonyme.
 *   C-7 `repository` : le run vient de ce dépôt, jamais d'une bifurcation :
 *                      son `ci.yml` et ses annotations seraient ceux d'un
 *                      tiers.
 *   C-4 `attempt`    : première tentative seulement, donc une seule relance.
 *   C-2 `conclusion` : `failure` seul. Sur la période mesurée, aucun « not
 *                      acquired » n'a fini en run `cancelled` (0 sur 14 runs
 *                      CI `cancelled`, tous annulés par la concurrence). Ce
 *                      comportement de service n'est pas documenté : s'il
 *                      changeait, l'effet serait « pas de relance », c'est-
 *                      à-dire la relance à la main d'aujourd'hui.
 *   C-5 `event`      : liste FERMÉE `RERUN_EVENTS`, donc jamais
 *                      `merge_group` : l'entrée sort de la file en 30 s et sa
 *                      branche est supprimée, une relance ne servirait à rien.
 *   C-3 jobs         : la liste des jobs est complète (`jobs-incomplete`), au
 *                      moins un job n'est pas vert (`no-red-job`), et CHAQUE
 *                      job non vert, dans l'ordre de l'API, est `cancelled`
 *                      (`job-not-cancelled`), sans étape ni runner
 *                      (`job-started`), sur un libellé `macos-*`
 *                      (`job-not-macos`), et toutes ses annotations `failure`
 *                      valent exactement `NOT_ACQUIRED`, au moins une
 *                      (`annotation`). Un job peut écrire lui-même cette
 *                      annotation (`::error`) ; il ne peut pas avoir tourné
 *                      sans étape ni runner.
 *   C-6 `superseded` : le run est le plus récent de `ci.yml` sur sa branche
 *                      parmi les runs de CE dépôt (clé de tri : `id`
 *                      décroissant). Sinon la relance d'un vieux run pourrait
 *                      annuler, par `cancel-in-progress`, le run plus récent
 *                      qui porte la tête de la PR. Le filtre `branch` de l'API
 *                      rend aussi les runs des PR de bifurcations de même nom
 *                      de branche : ils n'entrent pas dans le groupe de
 *                      concurrence de ce run et ne le supplantent pas.
 *
 * Limites assumées :
 *   - une PR de ce dépôt contrôle les noms de jobs de SON run : la relance ne
 *     lui donne qu'une tentative de plus, sans privilège nouveau ;
 *   - entre cette décision et la relance, un run plus récent peut naître :
 *     l'étape d'écriture relit la tentative et la branche juste avant ;
 *   - la liste de branche n'est lue que sur sa première page, de 100 runs
 *     (`per_page=100`, le maximum de l'API ; 30 sans le paramètre) : plus de
 *     100 runs de bifurcations plus récents en font sortir ce run, qui n'est
 *     alors pas relancé (relance à la main) ;
 *   - la file de fusion n'est jamais relancée : la remise en file reste un
 *     acte humain.
 *
 * Ce fichier n'importe que des modules `node:` : le job privilégié du
 * workflow l'exécute depuis `main`, sans installer de dépendance.
 *
 * Usage : node tools/macos-runner-rerun.mjs decide <dossier>
 *   <dossier> contient run.json, jobs.json, branch-runs.json et
 *   annotations/<id>.json pour chaque job `cancelled`. GITHUB_REPOSITORY est
 *   obligatoire. Sortie : exactement deux lignes, `decision=…` et `reason=…`.
 */

import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WORKFLOW_FILE = 'macos-runner-rerun.yml';
export const CI_NAME = 'CI';
export const CI_PATH = '.github/workflows/ci.yml';
export const RERUN_EVENTS = ['pull_request', 'push', 'workflow_dispatch'];
export const NOT_ACQUIRED =
    'The job was not acquired by Runner of type hosted even after multiple attempts';
export const GREEN = ['success', 'skipped', 'neutral'];
export const REASONS = [
    'workflow',
    'repository',
    'attempt',
    'conclusion',
    'event',
    'jobs-incomplete',
    'no-red-job',
    'job-not-cancelled',
    'job-started',
    'job-not-macos',
    'annotation',
    'superseded',
    'rerun',
];

const skip = (reason) => ({ rerun: false, reason });

function jobReason(job, annotations) {
    if (job.conclusion !== 'cancelled') return 'job-not-cancelled';
    if (
        !Array.isArray(job.steps) ||
        job.steps.length !== 0 ||
        (job.runner_name !== '' && job.runner_name !== null)
    )
        return 'job-started';
    if (
        !Array.isArray(job.labels) ||
        !job.labels.some(
            (label) => typeof label === 'string' && label.startsWith('macos-')
        )
    )
        return 'job-not-macos';
    const listed = annotations?.[job.id];
    if (!Array.isArray(listed)) return 'annotation';
    const failures = listed.filter(
        (annotation) => annotation?.annotation_level === 'failure'
    );
    if (
        failures.length === 0 ||
        !failures.every((annotation) => annotation.message === NOT_ACQUIRED)
    )
        return 'annotation';
    return null;
}

/**
 * Décide la relance d'un run, à partir des réponses REST :
 *   run        = GET …/actions/runs/{id}
 *   jobs       = GET …/actions/runs/{id}/attempts/1/jobs?per_page=100
 *   annotations = { [jobId]: GET …/check-runs/{jobId}/annotations }
 *   branchRuns = GET …/actions/workflows/ci.yml/runs?branch=…
 * Rend `{ rerun, reason }`, `reason` pris dans `REASONS`.
 */
export function decideRerun({
    repository,
    run,
    jobs,
    annotations,
    branchRuns,
}) {
    if (
        run?.name !== CI_NAME ||
        run?.path !== CI_PATH ||
        run?.status !== 'completed'
    )
        return skip('workflow');
    if (
        typeof repository !== 'string' ||
        repository === '' ||
        run.head_repository?.full_name !== repository
    )
        return skip('repository');
    if (run.run_attempt !== 1) return skip('attempt');
    if (run.conclusion !== 'failure') return skip('conclusion');
    if (!RERUN_EVENTS.includes(run.event)) return skip('event');
    const list = jobs?.jobs;
    if (
        !Array.isArray(list) ||
        jobs.total_count !== list.length ||
        list.some((job) => job?.status !== 'completed')
    )
        return skip('jobs-incomplete');
    const red = list.filter((job) => !GREEN.includes(job.conclusion));
    if (red.length === 0) return skip('no-red-job');
    for (const job of red) {
        const reason = jobReason(job, annotations);
        if (reason) return skip(reason);
    }
    const listed = branchRuns?.workflow_runs;
    if (
        typeof run.head_branch !== 'string' ||
        run.head_branch === '' ||
        !Array.isArray(listed)
    )
        return skip('superseded');
    const own = listed.filter(
        (other) => other?.head_repository?.full_name === repository
    );
    const newest = own.sort((a, b) => b.id - a.id)[0];
    if (newest?.id !== run.id) return skip('superseded');
    return { rerun: true, reason: 'rerun' };
}

const POSITIVE_ID = /^[1-9][0-9]*$/;

/** Lit le dossier écrit par l'étape `collect` ; un fichier absent lève. */
export function readDecisionInput(directory) {
    const read = (...parts) =>
        JSON.parse(readFileSync(join(directory, ...parts), 'utf8'));
    const run = read('run.json');
    const jobs = read('jobs.json');
    const branchRuns = read('branch-runs.json');
    const annotations = {};
    for (const job of Array.isArray(jobs?.jobs) ? jobs.jobs : []) {
        if (job?.conclusion !== 'cancelled') continue;
        if (!POSITIVE_ID.test(String(job.id)))
            throw new Error(`identifiant de job illisible : ${job.id}`);
        annotations[job.id] = read('annotations', `${job.id}.json`);
    }
    return { run, jobs, annotations, branchRuns };
}

/** CLI : rend le code de sortie ; n'écrit sur `out` que les deux lignes. */
export function cli(argv, env, out = process.stdout, err = process.stderr) {
    const [command, directory, ...rest] = argv;
    const repository = env.GITHUB_REPOSITORY;
    if (command !== 'decide' || !directory || rest.length) {
        err.write('usage : macos-runner-rerun.mjs decide <dossier>\n');
        return 1;
    }
    if (typeof repository !== 'string' || repository === '') {
        err.write('GITHUB_REPOSITORY est obligatoire\n');
        return 1;
    }
    let decision;
    try {
        decision = decideRerun({
            repository,
            ...readDecisionInput(directory),
        });
    } catch (error) {
        err.write(`entrée illisible : ${error.message}\n`);
        return 1;
    }
    out.write(
        `decision=${decision.rerun ? 'rerun' : 'skip'}\nreason=${decision.reason}\n`
    );
    return 0;
}

// Chemin réel : sous macOS, le dossier temporaire passe par un lien.
function invokedDirectly() {
    try {
        return (
            realpathSync(process.argv[1]) ===
            realpathSync(fileURLToPath(import.meta.url))
        );
    } catch {
        return false;
    }
}

if (invokedDirectly())
    process.exitCode = cli(process.argv.slice(2), process.env);
