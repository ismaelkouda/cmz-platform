// NGINX-FRAICHEUR, garde du workflow de fraîcheur, suite : lecture FERMÉE du
// texte YAML (message nommé, jamais d'exception), versions des actions lues
// dans ci.yml (une montée Dependabot de tous les workflows reste verte), et
// branchement dans la CLI check-workflow-privileges. Les formes elles-mêmes
// sont dans nginx-followup-policy.test.mjs. Importé par
// check-workflow-privileges.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    cpSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml } from 'yaml';

import { NGINX_FRESHNESS_WORKFLOW } from './check-workflow-privileges.mjs';
import {
    ciActionVersions,
    nginxFollowupContentErrors,
} from './nginx-followup-policy.mjs';
import { NGINX_FRESHNESS_CRON } from './nginx-relay-constants.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (file) =>
    readFileSync(join(ROOT, '.github/workflows', file), 'utf8');
const source = () => read(NGINX_FRESHNESS_WORKFLOW);
const ciSource = () => read('ci.yml');
const { versions: VERSIONS } = ciActionVersions(parseYaml(ciSource()));
const CHECKOUT = VERSIONS['actions/checkout'];
const SETUP_NODE = VERSIONS['actions/setup-node'];
const F = `${NGINX_FRESHNESS_WORKFLOW} : `;
const P = `${F}jobs.followup`;
const C = `${F}jobs.freshness`;
const show = (value) => JSON.stringify(value);
// La CLI lit ci.yml et le workflow nginx sous forme de texte.
const contentErrors = (nginx, ci = ciSource()) =>
    nginxFollowupContentErrors([
        { file: 'ci.yml', content: ci },
        { file: NGINX_FRESHNESS_WORKFLOW, content: nginx },
    ]);
const replaceOnce = (text, from, to) => {
    assert.equal(text.split(from).length, 2, `ancre unique : ${from}`);
    return text.replace(from, to);
};

// Lecture fermée du texte : jamais d'exception, toujours un message nommé.
test('nginx : YAML lu de façon fermée (document, clé en double, avertissement, directive)', () => {
    const text = source();
    const last = '        run: node tools/nginx-digest-followup.mjs\n';
    const cases = [
        // B M16 à M19, M48 : clés en double, second document.
        [
            replaceOnce(text, last, `${last}        run: node tools/x.mjs\n`),
            ['YAML invalide (DUPLICATE_KEY)'],
        ],
        [
            replaceOnce(
                text,
                '\n  followup:\n',
                '\n  followup:\n    name: x\n  followup:\n'
            ),
            ['YAML invalide (DUPLICATE_KEY)'],
        ],
        [
            replaceOnce(text, '\non:\n', '\non:\n  workflow_dispatch:\non:\n'),
            ['YAML invalide (DUPLICATE_KEY)'],
        ],
        [
            `${text}---\nname: autre\n`,
            ['un seul document YAML attendu, trouvé 2'],
        ],
        ['', ['un seul document YAML attendu, trouvé 0']],
        // B M41 : étiquette YAML inconnue ; B M23 : directive %YAML 1.1.
        [
            replaceOnce(
                text,
                'timeout-minutes: 10\n    permissions:\n      contents: read\n      issues: write',
                'timeout-minutes: !evil 10\n    permissions:\n      contents: read\n      issues: write'
            ),
            ['avertissement YAML refusé (TAG_RESOLVE_FAILED)'],
        ],
        [
            `%YAML 1.1\n---\n${text}`,
            [
                'directive %YAML refusée : la version de YAML est celle de GitHub',
            ],
        ],
    ];
    for (const [content, expected] of cases)
        assert.deepEqual(
            contentErrors(content),
            expected.map((error) => `${F}${error}`)
        );
    // Erreur de syntaxe : nommée par son code.
    const broken = contentErrors(`${text}\njobs: [\n`);
    assert.equal(broken.length >= 1, true);
    assert.ok(
        broken.every((error) =>
            /^nginx-digest-freshness\.yml : YAML invalide \([A-Z_]+\)$/.test(
                error
            )
        ),
        broken.join('\n')
    );
    // Formes équivalentes admises (B M20 ancre, M37 0x0A, M38 False).
    assert.deepEqual(
        contentErrors(
            replaceOnce(
                text,
                'timeout-minutes: 10\n    permissions:\n      contents: read\n      issues: write',
                'timeout-minutes: 0x0A\n    permissions:\n      contents: read\n      issues: write'
            )
        ),
        []
    );
    assert.deepEqual(nginxFollowupContentErrors([]), [`${F}workflow absent`]);
    assert.deepEqual(
        nginxFollowupContentErrors([
            { file: NGINX_FRESHNESS_WORKFLOW, content: text },
        ]),
        [
            `${F}ci.yml : une seule version de actions/checkout attendue (source des versions du workflow nginx), trouvé []`,
            `${F}ci.yml : une seule version de actions/setup-node attendue (source des versions du workflow nginx), trouvé []`,
        ]
    );
    assert.deepEqual(contentErrors(text, 'jobs: ['), [
        `${F}ci.yml illisible : versions des actions inconnues`,
    ]);
});

// Versions des actions : ci.yml est la source unique. Une montée de
// Dependabot (écosystème github-actions) change tous les workflows à la fois :
// elle doit rester verte ; une version propre au workflow nginx est refusée.
test('nginx : versions des actions lues dans ci.yml, montée Dependabot verte', () => {
    const bump = (text, from, to) => text.split(from).join(to);
    const next = (version) =>
        version.replace(
            /@([a-f0-9])[a-f0-9]{39}$/,
            (_, first) => `@${(first === '0' ? '1' : '0').repeat(40)}`
        );
    assert.notEqual(next(CHECKOUT), CHECKOUT);
    for (const action of [CHECKOUT, SETUP_NODE]) {
        // Tous les workflows montent ensemble : admis.
        assert.deepEqual(
            contentErrors(
                bump(source(), action, next(action)),
                bump(ciSource(), action, next(action))
            ),
            [],
            action
        );
    }
    assert.deepEqual(
        contentErrors(
            bump(
                bump(source(), CHECKOUT, next(CHECKOUT)),
                SETUP_NODE,
                next(SETUP_NODE)
            ),
            bump(
                bump(ciSource(), CHECKOUT, next(CHECKOUT)),
                SETUP_NODE,
                next(SETUP_NODE)
            )
        ),
        []
    );
    // Le workflow nginx seul change de version : refusé, aux deux jobs.
    assert.deepEqual(contentErrors(bump(source(), CHECKOUT, next(CHECKOUT))), [
        `${C}.steps[0].uses : ${show(CHECKOUT)} attendu, trouvé ${show(next(CHECKOUT))}`,
        `${P}.steps[0].uses : ${show(CHECKOUT)} attendu, trouvé ${show(next(CHECKOUT))}`,
    ]);
    // Autre SHA du seul workflow nginx, action tierce : refusés.
    const sha = 'actions/checkout@0123456789abcdef0123456789abcdef01234567';
    assert.deepEqual(contentErrors(bump(source(), CHECKOUT, sha)).length, 2);
    assert.deepEqual(
        contentErrors(bump(source(), SETUP_NODE, 'tiers/setup-node@v7')),
        [
            `${C}.steps[1].uses : ${show(SETUP_NODE)} attendu, trouvé "tiers/setup-node@v7"`,
            `${P}.steps[1].uses : ${show(SETUP_NODE)} attendu, trouvé "tiers/setup-node@v7"`,
        ]
    );
    // ci.yml avec deux versions de la même action : la source est ambiguë.
    const ci = ciSource();
    const first = ci.indexOf(CHECKOUT);
    const ambiguous =
        ci.slice(0, first) + next(CHECKOUT) + ci.slice(first + CHECKOUT.length);
    assert.deepEqual(contentErrors(source(), ambiguous), [
        `${F}ci.yml : une seule version de actions/checkout attendue (source des versions du workflow nginx), trouvé ${show([CHECKOUT, next(CHECKOUT)].sort())}`,
    ]);
    assert.deepEqual(ciActionVersions(null).errors.length, 2);
});

// La CLI réelle, sur une copie du dépôt réduite à ce qu'elle lit : la garde de
// forme y est bien branchée (import dynamique dans sa fonction `main`), et un
// YAML illisible y donne un message nommé, sans exception.
test('nginx : la CLI check-workflow-privileges branche la garde, sans exception', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'nginx-followup-cli-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'tools/generator-platform'), { recursive: true });
    mkdirSync(join(root, '.github/workflows'), { recursive: true });
    for (const file of [
        'check-workflow-privileges.mjs',
        'ci-action-versions.mjs',
        'macos-runner-rerun-workflow.mjs',
        'macos-runner-rerun.mjs',
        'nginx-followup-policy.mjs',
        'nginx-relay-constants.mjs',
        'audit-exceptions.mjs',
        'runtime-version-workflow.mjs',
        'runtime-version-policy.mjs',
        'official-image-digest.mjs',
        'generator-platform/check-nginx-image.mjs',
    ])
        copyFileSync(join(ROOT, 'tools', file), join(root, 'tools', file));
    const files = readdirSync(join(ROOT, '.github/workflows'));
    const restore = () => {
        for (const file of files)
            copyFileSync(
                join(ROOT, '.github/workflows', file),
                join(root, '.github/workflows', file)
            );
    };
    restore();
    for (const file of ['package.json', '.nvmrc', 'Dockerfile'])
        copyFileSync(join(ROOT, file), join(root, file));
    for (const name of ['semver', 'yaml']) {
        const pkg = fileURLToPath(import.meta.resolve(`${name}/package.json`));
        cpSync(join(pkg, '..'), join(root, 'node_modules', name), {
            recursive: true,
        });
    }
    const cli = () =>
        spawnSync(process.execPath, ['tools/check-workflow-privileges.mjs'], {
            cwd: root,
            encoding: 'utf8',
        });
    const target = join(root, '.github/workflows', NGINX_FRESHNESS_WORKFLOW);
    let result = cli();
    assert.equal(result.status, 0, result.stderr);
    const last = '        run: node tools/nginx-digest-followup.mjs\n';
    for (const [content, line] of [
        [
            replaceOnce(source(), last, `        shell: bash\n${last}`),
            `${P}.steps[3] : clé non admise « shell »`,
        ],
        [
            replaceOnce(
                source(),
                last,
                `${last}        run: node tools/x.mjs\n`
            ),
            `${F}YAML invalide (DUPLICATE_KEY)`,
        ],
        [
            `${source()}---\nname: autre\n`,
            `${F}un seul document YAML attendu, trouvé 2`,
        ],
        [
            replaceOnce(source(), "cron: '17 8 * * *'", "cron: '0 0 31 2 *'"),
            `${F}on.schedule[0].cron : ${show(NGINX_FRESHNESS_CRON)} attendu, trouvé "0 0 31 2 *"`,
        ],
    ]) {
        writeFileSync(target, content);
        result = cli();
        assert.equal(result.status, 1, line);
        assert.ok(result.stderr.includes(`  - ${line}\n`), result.stderr);
        assert.doesNotMatch(
            result.stderr,
            /\n\s+at /,
            'aucune pile d’exception'
        );
    }
    // Montée Dependabot de checkout dans TOUS les workflows : verte.
    restore();
    const next = CHECKOUT.replace(/@v(\d+)$/, (_, n) => `@v${Number(n) + 1}`);
    for (const file of files) {
        const path = join(root, '.github/workflows', file);
        writeFileSync(
            path,
            readFileSync(path, 'utf8').split(CHECKOUT).join(next)
        );
    }
    result = cli();
    assert.equal(result.status, 0, result.stderr);
});
