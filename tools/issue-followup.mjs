// Suivi par issue unique, GÉNÉRIQUE (décision « 1 » du propriétaire,
// 2026-12-01). Un workflow planifié dit l'état d'un contrôle par UNE issue :
// il l'ouvre, l'actualise, la rouvre ou la ferme. Toute la logique vit ici,
// en JavaScript testé, et non en shell dans le workflow : le job qui écrit se
// réduit à `node <consommateur>.mjs`, et sa garde ne vérifie que sa forme.
// Ce module ne connaît aucun contrôle particulier : le consommateur fournit
// l'étiquette, le titre, le corps et l'intention.
//
// Identité d'une issue de suivi : auteur `github-actions[bot]` (le jeton
// natif du job ; un compte humain ne peut pas porter `[` dans son nom) ET
// étiquette du suivi. Une issue d'un tiers, une issue sans l'étiquette et une
// PR (l'API des issues rend aussi les PR) ne sont jamais reprises. L'étiquette
// est comparée sans la casse, comme le fait GitHub (`/labels/BUG` rend `bug`).
// Le titre n'entre pas dans l'identité : il est actualisé comme le corps.
// L'étiquette est donc PROPRE à un suivi : deux suivis qui la partageraient
// s'adopteraient l'un l'autre. Seul un compte au moins « triage » peut poser
// cette étiquette sur l'issue d'un autre : c'est le seul moyen d'en faire
// adopter une par le suivi.
//
// Trois pièces, sans dépendance (le job n'installe rien) :
//   - planIssueFollowup : planificateur PUR, issues existantes + intention →
//     liste ordonnée d'actions ;
//   - createGithubIssuesClient : client REST de GitHub par `fetch` natif,
//     injectable. Le jeton est lu dans l'environnement (`GH_TOKEN`), reste
//     dans une fermeture et n'apparaît dans aucune sortie : les erreurs ne
//     citent que la méthode, le chemin et le statut, et un corps de requête
//     qui contiendrait le jeton est refusé avant l'envoi. La pagination est
//     bornée et fermée : au-delà, l'outil échoue au lieu de conclure ;
//   - syncIssueFollowup : lit, planifie et applique, dans cet ordre.

export const FOLLOWUP_AUTHOR = 'github-actions[bot]';
export const FOLLOWUP_INTENTS = ['open', 'close', 'none'];
export const GITHUB_API = 'https://api.github.com';
export const GITHUB_API_VERSION = '2022-11-28';
export const FOLLOWUP_USER_AGENT = 'issue-followup';
export const PAGE_SIZE = 100;
export const MAX_PAGES = 3;
export const REQUEST_TIMEOUT_MS = 30_000;
export const LABEL_COLOR = 'ededed';
// Bornes de l'API : 256 caractères de titre, 65 536 de corps.
export const TITLE_MAX = 256;
export const BODY_MAX = 65_536;

const LABEL_SHAPE = /^[a-z0-9][a-z0-9:._-]{0,49}$/;
// `propriétaire/dépôt` aux règles de GitHub ; ni `.` ni `..` comme dépôt, qui
// déplaceraient la requête hors de `/repos/…`.
const REPOSITORY_SHAPE =
    /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/(?!\.\.?$)[A-Za-z0-9_.-]{1,100}$/;
// L'en-tête Bearer reçoit un jeton opaque. Les jetons d'installation
// peuvent contenir des points et tirets, sans plafond de longueur local.
const TOKEN_SHAPE = /^(?:[A-Za-z0-9_]{20,}|ghs_[A-Za-z0-9._-]{36,})$/;
const LOGIN_SHAPE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

const fail = (message) => {
    throw new Error(`suivi : ${message}`);
};

export const isRepository = (value) =>
    typeof value === 'string' && REPOSITORY_SHAPE.test(value);

function assertLabel(label) {
    if (typeof label !== 'string' || !LABEL_SHAPE.test(label))
        fail('étiquette invalide (minuscules, chiffres, « :._- », 50 au plus)');
}

function assertText(value, name, max) {
    if (typeof value !== 'string' || value.trim() === '' || value.length > max)
        fail(`${name} vide ou de plus de ${max} caractères`);
}

function assertNumber(number) {
    if (!Number.isSafeInteger(number) || number < 1)
        fail('numéro d’issue invalide');
}

// GitHub ignore la casse des étiquettes ; `label` est déjà en minuscules.
const hasLabel = (issue, label) =>
    Array.isArray(issue?.labels) &&
    issue.labels.some(
        (item) =>
            typeof item?.name === 'string' && item.name.toLowerCase() === label
    );

function readIssues(issues) {
    if (!Array.isArray(issues)) fail('liste d’issues illisible');
    const seen = new Set();
    for (const issue of issues) {
        if (issue === null || typeof issue !== 'object')
            fail('issue illisible');
        assertNumber(issue.number);
        if (issue.state !== 'open' && issue.state !== 'closed')
            fail(`issue #${issue.number} : état illisible`);
        if (seen.has(issue.number))
            fail(`issue #${issue.number} listée deux fois`);
        seen.add(issue.number);
    }
    return issues;
}

// Planificateur PUR : aucune lecture, aucune écriture, aucune horloge.
// Entrées : `issues` (réponse brute de l'API), `label`, `intent` ('open' :
// ouvrir ou actualiser ; 'close' : fermer ; 'none' : ne rien faire), `title`
// et `body` voulus (pour 'open'), `closingComment` (pour 'close').
// Sortie : actions ordonnées, chacune
//   { action: 'create', title, body }
//   { action: 'update', number, title, body }
//   { action: 'reopen', number }
//   { action: 'close', number, reason: 'duplicate' | 'resolved', comment }
export function planIssueFollowup({
    issues,
    label,
    intent,
    title,
    body,
    closingComment,
}) {
    assertLabel(label);
    if (!FOLLOWUP_INTENTS.includes(intent)) fail('intention inconnue');
    const tracked = readIssues(issues)
        .filter(
            (issue) =>
                !Object.hasOwn(issue, 'pull_request') &&
                issue.user?.login === FOLLOWUP_AUTHOR &&
                hasLabel(issue, label)
        )
        .sort((a, b) => a.number - b.number);
    const open = tracked.filter((issue) => issue.state === 'open');
    if (intent === 'none') return [];
    if (intent === 'close') {
        assertText(closingComment, 'commentaire de fermeture', BODY_MAX);
        return open.map((issue) => ({
            action: 'close',
            number: issue.number,
            reason: 'resolved',
            comment: closingComment,
        }));
    }
    assertText(title, 'titre', TITLE_MAX);
    assertText(body, 'corps', BODY_MAX);
    // La plus ancienne ouverte est gardée ; sans issue ouverte, la plus
    // ancienne fermée est rouverte plutôt que dupliquée.
    const keep = open[0] ?? tracked[0];
    if (!keep) return [{ action: 'create', title, body }];
    const actions = [];
    if (keep.title !== title || keep.body !== body)
        actions.push({ action: 'update', number: keep.number, title, body });
    if (keep.state === 'closed')
        actions.push({ action: 'reopen', number: keep.number });
    for (const duplicate of open.slice(1))
        actions.push({
            action: 'close',
            number: duplicate.number,
            reason: 'duplicate',
            comment: `Doublon de #${keep.number} : une seule issue de suivi par étiquette « ${label} ».`,
        });
    return actions;
}

export function describeFollowupAction(step) {
    if (step.action === 'create') return 'créer une issue';
    if (step.action === 'update') return `actualiser #${step.number}`;
    if (step.action === 'reopen') return `rouvrir #${step.number}`;
    return `fermer #${step.number} (${step.reason === 'duplicate' ? 'doublon' : 'résolue'})`;
}

// Client REST de GitHub. `fetch` et `baseUrl` sont injectables pour les
// tests ; le jeton et le dépôt sont lus dans `env`, jamais exposés.
export function createGithubIssuesClient({
    env = process.env,
    fetch: fetchImpl = globalThis.fetch,
    baseUrl = GITHUB_API,
} = {}) {
    const token = env.GH_TOKEN;
    if (typeof token !== 'string' || !TOKEN_SHAPE.test(token))
        fail('jeton GH_TOKEN absent ou illisible');
    const repository = env.GITHUB_REPOSITORY;
    if (!isRepository(repository))
        fail('GITHUB_REPOSITORY absent ou illisible');

    async function request(method, path, { body, expect }) {
        const init = {
            method,
            headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${token}`,
                'User-Agent': FOLLOWUP_USER_AGENT,
                'X-GitHub-Api-Version': GITHUB_API_VERSION,
            },
            redirect: 'error',
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        };
        if (body !== undefined) {
            const text = JSON.stringify(body);
            if (text.includes(token))
                fail(`${method} ${path} : corps contenant le jeton, refusé`);
            init.headers['Content-Type'] = 'application/json';
            init.body = text;
        }
        let response;
        try {
            response = await fetchImpl(
                `${baseUrl}/repos/${repository}${path}`,
                init
            );
        } catch {
            fail(`${method} ${path} : requête impossible`);
        }
        if (!expect.includes(response?.status))
            fail(`${method} ${path} : HTTP ${response?.status}`);
        return response;
    }

    async function json(response, method, path) {
        try {
            return await response.json();
        } catch {
            return fail(`${method} ${path} : réponse illisible`);
        }
    }

    return {
        async listIssues(label) {
            assertLabel(label);
            const issues = [];
            for (let page = 1; page <= MAX_PAGES; page++) {
                const query = new URLSearchParams({
                    state: 'all',
                    labels: label,
                    creator: FOLLOWUP_AUTHOR,
                    sort: 'created',
                    direction: 'asc',
                    per_page: String(PAGE_SIZE),
                    page: String(page),
                });
                const path = `/issues?${query}`;
                const response = await request('GET', path, { expect: [200] });
                const batch = await json(response, 'GET', path);
                if (!Array.isArray(batch) || batch.length > PAGE_SIZE)
                    fail(`GET ${path} : page illisible`);
                issues.push(...batch);
                if (batch.length < PAGE_SIZE) return issues;
            }
            return fail(
                `${MAX_PAGES} pages pleines de ${PAGE_SIZE} issues : pagination bornée dépassée, l'outil échoue au lieu de conclure`
            );
        },
        // Vrai si l'étiquette a dû être créée.
        async ensureLabel(label, description) {
            assertLabel(label);
            assertText(description, 'description d’étiquette', 100);
            const found = await request(
                'GET',
                `/labels/${encodeURIComponent(label)}`,
                { expect: [200, 404] }
            );
            if (found.status === 200) return false;
            await request('POST', '/labels', {
                body: { name: label, color: LABEL_COLOR, description },
                expect: [201],
            });
            return true;
        },
        async createIssue({ title, body, labels, assignees }) {
            const response = await request('POST', '/issues', {
                body: { title, body, labels, assignees },
                expect: [201],
            });
            return json(response, 'POST', '/issues');
        },
        async updateIssue(number, fields) {
            assertNumber(number);
            await request('PATCH', `/issues/${number}`, {
                body: fields,
                expect: [200],
            });
        },
        async commentIssue(number, body) {
            assertNumber(number);
            await request('POST', `/issues/${number}/comments`, {
                body: { body },
                expect: [201],
            });
        },
    };
}

// Applique un plan, dans son ordre ; s'arrête à la première erreur (le run
// suivant repart de l'état réel). Création ATOMIQUE : l'issue est créée avec
// son étiquette dans la même requête. Si l'API rend une issue sans
// l'étiquette (droit insuffisant : « silently dropped », doc « Create an
// issue »), le suivi ne la retrouverait jamais : elle est refermée aussitôt
// (`not_planned`, avec un commentaire), puis le run échoue pour le signaler.
// Aucune issue sans étiquette ne reste ouverte ; tant que le droit manque,
// chaque run rouge recrée et referme une issue, et reste rouge.
export async function applyIssueFollowup(
    client,
    plan,
    { label, labelDescription, assignees = [] }
) {
    assertLabel(label);
    if (
        !Array.isArray(assignees) ||
        !assignees.every(
            (login) => typeof login === 'string' && LOGIN_SHAPE.test(login)
        )
    )
        fail('assignés invalides');
    for (const step of plan) {
        if (step.action === 'create') {
            await client.ensureLabel(label, labelDescription);
            const created = await client.createIssue({
                title: step.title,
                body: step.body,
                labels: [label],
                assignees,
            });
            if (!Number.isSafeInteger(created?.number) || created.number < 1)
                fail('issue créée illisible');
            if (!hasLabel(created, label)) {
                await client.commentIssue(
                    created.number,
                    `Créée sans l'étiquette « ${label} » : le suivi ne la retrouverait pas. Refermée aussitôt.`
                );
                await client.updateIssue(created.number, {
                    state: 'closed',
                    state_reason: 'not_planned',
                });
                fail(
                    `l'issue créée #${created.number} ne portait pas l'étiquette « ${label} » : refermée aussitôt (le suivi ne la retrouverait pas)`
                );
            }
        } else if (step.action === 'update') {
            await client.updateIssue(step.number, {
                title: step.title,
                body: step.body,
            });
        } else if (step.action === 'reopen') {
            await client.updateIssue(step.number, { state: 'open' });
        } else if (step.action === 'close') {
            await client.commentIssue(step.number, step.comment);
            await client.updateIssue(step.number, {
                state: 'closed',
                state_reason:
                    step.reason === 'duplicate' ? 'duplicate' : 'completed',
            });
        } else fail('action inconnue');
    }
}

// Lit les issues de l'étiquette, planifie, applique ; rend le plan appliqué.
// L'intention 'none' ne fait aucune requête.
export async function syncIssueFollowup(client, options) {
    if (options.intent === 'none') return [];
    const issues = await client.listIssues(options.label);
    const plan = planIssueFollowup({ ...options, issues });
    await applyIssueFollowup(client, plan, options);
    return plan;
}
