// X4-config, NGINX-FRAICHEUR : l'image nginx du relais extérieur a une seule
// source, le Dockerfile du harnais réduit à `FROM`, suivi par l'écosystème
// `docker` dans un groupe dédié. Dependabot met à jour son empreinte même à
// tag inchangé (PR #13 du 2026-11-16 ; dependabot-core,
// docker/lib/dependabot/docker/update_checker.rb:244-285 @5838e62c) : il est
// la source primaire. Il passe tous les jours à heure fixe UTC (`daily` ne
// couvre que du lundi au vendredi, doc « Dependabot options reference »).
//
// Délai de réserve : sans clé `cooldown`, Dependabot applique 3 jours par
// défaut, et chaque republication du tag les remet à zéro (journaux d'af des 21,
// 22, 24, 25, 26, 27 et 28/11/2026 : « Skipping tag 1.31-alpine due to
// cooldown period » ; Dependabot n'a ouvert que la PR #41, le 23/11). La
// décision du propriétaire (2026-11-30) est 0 jour pour nginx : l'entrée DOIT
// porter exactement `cooldown: { default-days: 0 }`, et rien d'autre (une clé
// `include`, `exclude` ou `semver-*` changerait l'ensemble concerné).
// Forme : la garde lit aussi le TEXTE du scalaire (nginxCooldownSourceErrors) et
// exige `0` brut ; `0.0`, `0e0`, `0o0`... sont refusés.
// Tolérance du contrôle de fraîcheur : constante unique de
// nginx-relay-constants.mjs (cadence quotidienne de Dependabot + retard des
// runs planifiés), valable parce que la garde impose ici un cron quotidien et
// un délai de 0 jour. Le contrôle ne lit plus ce fichier à l'exécution.
//
// Le workflow de fraîcheur (le chien de garde quotidien) passe au moins
// NGINX_FRESHNESS_DELAY_MINUTES après Dependabot. Cette marge n'évite PAS une
// alerte avant la PR : une republication entre le passage de Dependabot et le
// run est « en attente » (code 3, ni issue ni fermeture) pendant
// NGINX_PENDING_HOURS, ou tant qu'une PR ouverte touche le dossier du harnais.
//
// Module séparé de check-dependabot-policy.mjs, qui le réexporte, pour garder
// celui-ci sous le plafond de lignes de check-file-weight.mjs.
import {
    NGINX_DEPENDABOT_CADENCE_HOURS,
    NGINX_PENDING_HOURS,
    NGINX_RELAY_DIRECTORY,
    NGINX_SCHEDULE_LAG_HOURS,
} from './nginx-relay-constants.mjs';
import { nginxCooldownSourceErrors } from './dependabot-nginx-cooldown-source.mjs';

export {
    NGINX_DEPENDABOT_CADENCE_HOURS,
    NGINX_PENDING_HOURS,
    NGINX_RELAY_DIRECTORY,
    NGINX_SCHEDULE_LAG_HOURS,
};
export const NGINX_RELAY_GROUP = 'nginx-relay';
export const NGINX_FRESHNESS_DELAY_MINUTES = 120;
export const NGINX_COOLDOWN_DAYS = 0;
const DAILY_CRON = /^([1-5]?[0-9]) (1?[0-9]|2[0-3]) \* \* \*$/;

// Minute UTC du jour d'un cron quotidien `M H * * *`, sinon `null`.
function dailyCronMinute(cron) {
    const found = DAILY_CRON.exec(typeof cron === 'string' ? cron : '');
    return found ? Number(found[2]) * 60 + Number(found[1]) : null;
}

const relayEntries = (config) =>
    (config?.updates ?? []).filter(
        (update) =>
            update?.['package-ecosystem'] === 'docker' &&
            update?.directory === NGINX_RELAY_DIRECTORY
    );

// Délai de réserve de l'entrée du relais, en jours entiers : la valeur de
// `cooldown.default-days`, seule clé admise. `null` si la clé est absente,
// mal formée ou accompagnée d'une autre (le défaut de 3 jours de Dependabot
// n'est jamais supposé).
export function nginxCooldownDays(config) {
    const entries = relayEntries(config);
    if (entries.length !== 1) return null;
    const cooldown = entries[0].cooldown;
    if (
        cooldown === null ||
        typeof cooldown !== 'object' ||
        Array.isArray(cooldown) ||
        Object.keys(cooldown).join() !== 'default-days'
    )
        return null;
    const days = cooldown['default-days'];
    return Number.isInteger(days) && days >= 0 ? days : null;
}

// `source` : texte brut de dependabot.yml (la CLI le fournit toujours) ; il sert
// à exiger le scalaire brut `0`, que l'analyse en objet ne peut pas voir.
export function nginxRelayPolicyErrors(config, freshnessWorkflow, source) {
    const entries = relayEntries(config);
    if (entries.length !== 1)
        return [
            `attendu exactement un update Dependabot docker pour '${NGINX_RELAY_DIRECTORY}', trouvé ${entries.length}`,
        ];
    const errors = [];
    const patterns = entries[0].groups?.[NGINX_RELAY_GROUP]?.patterns;
    if (!Array.isArray(patterns) || !patterns.includes('nginx'))
        errors.push(
            `le groupe '${NGINX_RELAY_GROUP}' doit couvrir l'image 'nginx' de '${NGINX_RELAY_DIRECTORY}'`
        );
    const groupNames = Object.keys(entries[0].groups ?? {});
    if (
        groupNames.includes('minor-and-patch') &&
        groupNames.indexOf(NGINX_RELAY_GROUP) >
            groupNames.indexOf('minor-and-patch')
    )
        errors.push(
            `le groupe '${NGINX_RELAY_GROUP}' doit précéder 'minor-and-patch' dans '${NGINX_RELAY_DIRECTORY}'`
        );
    const schedule = entries[0].schedule ?? {};
    const dependabotAt = dailyCronMinute(schedule.cronjob);
    if (
        schedule.interval !== 'cron' ||
        dependabotAt === null ||
        schedule.timezone !== 'UTC'
    )
        errors.push(
            `'${NGINX_RELAY_DIRECTORY}' : schedule attendu { interval: 'cron', cronjob: 'M H * * *', timezone: 'UTC' }, tous les jours à heure fixe ; trouvé ${JSON.stringify(schedule)} ('weekly', 'monthly', et 'daily' qui saute le week-end, laissent des jours sans mise à jour)`
        );
    if (nginxCooldownDays(config) !== NGINX_COOLDOWN_DAYS)
        errors.push(
            `'${NGINX_RELAY_DIRECTORY}' : cooldown attendu { default-days: ${NGINX_COOLDOWN_DAYS} } dans cette entrée, sans autre clé ; trouvé ${JSON.stringify(entries[0].cooldown ?? null)} (sans cette clé, Dependabot applique 3 jours par défaut et ne propose jamais la mise à jour tant que le tag est republié plus vite)`
        );
    if (typeof source === 'string')
        errors.push(...nginxCooldownSourceErrors(source));
    const crons =
        freshnessWorkflow?.on?.schedule ?? freshnessWorkflow?.true?.schedule;
    const freshnessAt =
        Array.isArray(crons) && crons.length === 1
            ? dailyCronMinute(crons[0]?.cron)
            : null;
    if (freshnessAt === null)
        errors.push(
            'workflow de fraîcheur nginx : un seul cron quotidien `M H * * *` attendu'
        );
    else if (
        dependabotAt !== null &&
        freshnessAt - dependabotAt < NGINX_FRESHNESS_DELAY_MINUTES
    )
        errors.push(
            `workflow de fraîcheur nginx : il doit passer au moins ${NGINX_FRESHNESS_DELAY_MINUTES} min après Dependabot, le même jour UTC (Dependabot ${schedule.cronjob}, fraîcheur ${crons[0].cron})`
        );
    return errors;
}
