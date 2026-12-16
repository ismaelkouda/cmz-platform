// NGINX-FRAICHEUR : constantes partagées entre la garde Dependabot
// (dependabot-nginx-relay-policy.mjs, qui lit le YAML) et le contrôle de
// fraîcheur exécuté dans le workflow planifié (check-nginx-digest.mjs). Ce
// module n'importe RIEN : le workflow n'installe aucune dépendance, le contrôle
// ne lit plus `dependabot.yml` à l'exécution.
export const NGINX_RELAY_DIRECTORY = '/tools/generator-platform/nginx-harness';

// Cron du workflow quotidien de fraîcheur (.github/workflows/
// nginx-digest-freshness.yml), seule source : la garde de forme du workflow
// (nginx-followup-policy.mjs) l'exige à l'identique, et la politique
// Dependabot (nginxRelayPolicyErrors) vérifie que ce cron quotidien passe au
// moins NGINX_FRESHNESS_DELAY_MINUTES après celui de Dependabot.
export const NGINX_FRESHNESS_WORKFLOW = 'nginx-digest-freshness.yml';
export const NGINX_FRESHNESS_CRON = '17 8 * * *';

// Cadence de Dependabot pour cette entrée : un passage par jour (cron
// quotidien) et aucun délai de réserve (`cooldown.default-days: 0`). La garde
// (nginxRelayPolicyErrors) refuse toute autre cadence et tout autre délai : la
// tolérance ci-dessous n'est donc écrite qu'ici, et cohérente avec le fichier
// au moment de la CI.
export const NGINX_DEPENDABOT_CADENCE_HOURS = 24;
// Retard mesuré des runs planifiés de GitHub Actions (8 à 12 h sur les runs
// réels du 22 au 29/11/2026) : la fraîcheur n'est pas lue à l'heure du cron.
export const NGINX_SCHEDULE_LAG_HOURS = 12;
// Une republication plus récente que cette durée peut ne pas avoir eu son
// passage de Dependabot : l'écart est « en attente », pas « périmé ».
export const NGINX_PENDING_HOURS =
    NGINX_DEPENDABOT_CADENCE_HOURS + NGINX_SCHEDULE_LAG_HOURS;
