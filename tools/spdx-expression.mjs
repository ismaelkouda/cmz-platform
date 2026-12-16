import { readFileSync } from 'node:fs';

// SPDX License List 3.28.0, identifiants officiels.
// https://github.com/spdx/license-list-data/tree/v3.28.0/json
const licenses = new Map(
    JSON.parse(
        readFileSync(
            new URL('./spdx-licenses-3.28.0.json', import.meta.url),
            'utf8'
        )
    ).map((id) => [id.toLowerCase(), id])
);
const exceptions = new Set(
    JSON.parse(
        readFileSync(
            new URL('./spdx-exceptions-3.28.0.json', import.meta.url),
            'utf8'
        )
    ).map((id) => id.toLowerCase())
);

/**
 * Toute l'expression doit avoir une syntaxe et des identifiants reconnus,
 * y compris les branches non retenues. La politique n'autorise que les
 * identifiants explicites, sans exception WITH ni clause « ou ultérieure ».
 */
export function evaluateLicense(expression, allowed) {
    if (typeof expression !== 'string' || !expression.trim()) {
        throw new Error('champ license absent');
    }
    const tokens = expression.match(/[A-Za-z0-9.-]+\+?|[()]|[^\s]/g);
    let cursor = 0;

    function consume(token) {
        if (tokens[cursor] !== token) return false;
        cursor += 1;
        return true;
    }

    function atom() {
        if (consume('(')) {
            const result = choice();
            if (!consume(')')) throw new Error('parenthèse SPDX non fermée');
            return result;
        }
        const token = tokens[cursor++] ?? '';
        const orLater = token.endsWith('+');
        const id = licenses.get(token.replace(/\+$/, '').toLowerCase());
        if (!id)
            throw new Error(`identifiant SPDX inconnu : ${token || '(vide)'}`);
        if (consume('WITH')) {
            const exception = tokens[cursor++] ?? '';
            if (!exceptions.has(exception.toLowerCase())) {
                throw new Error(
                    `exception SPDX inconnue : ${exception || '(vide)'}`
                );
            }
            return false;
        }
        return !orLater && allowed.has(id);
    }

    function conjunction() {
        let accepted = atom();
        while (consume('AND')) {
            const next = atom();
            accepted = accepted && next;
        }
        return accepted;
    }

    function choice() {
        let accepted = conjunction();
        while (consume('OR')) {
            const next = conjunction();
            accepted = accepted || next;
        }
        return accepted;
    }

    const accepted = choice();
    if (cursor !== tokens.length) {
        throw new Error(`jeton SPDX inattendu : ${tokens[cursor]}`);
    }
    return accepted;
}
