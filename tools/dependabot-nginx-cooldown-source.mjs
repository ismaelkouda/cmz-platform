// NGINX-FRAICHEUR : forme du scalaire `default-days` dans le TEXTE de
// `.github/dependabot.yml`. Le service lit ce fichier avec Psych (YAML 1.1,
// Ruby) et dependabot-core lève un TypeError si la valeur n'est pas un
// Integer (updater/lib/dependabot/job/cooldown_definition.rb:46-48 @198c21e0).
// L'analyseur `yaml` du dépôt (YAML 1.2) lit 0 pour `0.0`, `0.`, `.0`, `0e0`,
// `0o0`, `!!int 0`, `&a 0`, `"0"`... que Psych lit autrement. La garde exige
// donc le scalaire BRUT `0`, exactement, et rien d'autre (décision « A »).
import { isMap, isScalar, parseDocument } from 'yaml';

import { NGINX_RELAY_DIRECTORY } from './nginx-relay-constants.mjs';

export function nginxCooldownSourceErrors(source) {
    const document = parseDocument(String(source));
    if (document.errors.length > 0)
        return [`dependabot.yml illisible : ${document.errors[0].message}`];
    const updates = document.get('updates');
    const entries = (updates?.items ?? []).filter(
        (entry) =>
            isMap(entry) &&
            entry.get('package-ecosystem') === 'docker' &&
            entry.get('directory') === NGINX_RELAY_DIRECTORY
    );
    if (entries.length !== 1) return [];
    const cooldown = entries[0].get('cooldown', true);
    const days = isMap(cooldown) ? cooldown.get('default-days', true) : null;
    if (!isScalar(days)) return [];
    const raw = String(days.source ?? days.value);
    if (
        days.type === 'PLAIN' &&
        days.tag === undefined &&
        days.anchor === undefined &&
        raw === '0'
    )
        return [];
    return [
        `'${NGINX_RELAY_DIRECTORY}' : cooldown.default-days doit s'écrire exactement \`0\` (scalaire brut, sans tag, ancre ni guillemets) ; trouvé \`${raw}\` : Psych (le YAML du service) lit \`0.0\`, \`0e0\` ou \`0o0\` autrement que le garde, et dependabot-core refuse tout ce qui n'est pas un entier`,
    ];
}
