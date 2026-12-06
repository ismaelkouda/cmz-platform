/**
 * Règle des surcharges de sécurité (gouvernance #198), DÉRIVÉE du verrou.
 *
 * SECURITY_OVERRIDE_MINIMUMS est la source unique des minimums sûrs. Un paquet
 * qui y figure est un FORÇAGE si au moins un dépendant requis du verrou refuse
 * toute version >= minimum (la surcharge `^minimum` est alors EXIGÉE), un
 * PLANCHER sinon (tous les dépendants acceptent déjà une version sûre : la
 * surcharge est INTERDITE, Bun choisit seul une version compatible). Le
 * minimum reste vérifié sur toute résolution, à toute profondeur.
 *
 * Les plages de chaque arête requise du verrou sont aussi vérifiées avec le
 * résolveur de la promotion des bibliothèques (dependency-resolution.mjs).
 */

import semver from 'semver';

import {
    dependencyEdges,
    LockRangeError,
    resolveLockKey,
} from './library-setup/dependency-resolution.mjs';

export const SECURITY_OVERRIDE_MINIMUMS = Object.freeze({
    'brace-expansion': '5.0.12',
    'fast-uri': '4.1.5',
    nanoid: '3.3.19',
    'smol-toml': '1.8.1',
    'js-yaml': '4.3.2',
    undici: '8.12.2',
    browserslist: '4.28.8',
    qs: '6.16.0',
    'source-map-js': '1.2.2',
    'follow-redirects': '1.16.2',
});

/**
 * Retourne uniquement les consommateurs qui exigent réellement le paquet.
 * Les peerDependencies (dont les optionalPeers Bun) décrivent une capacité
 * offerte par l'hôte, pas un nœud nécessairement installé. Ce diagnostic ne
 * permet pas de conserver un plancher dont le paquet n'est pas installé.
 * Les dépendances optionnelles sont elles aussi autorisées à manquer.
 */
export function requiredLockConsumers(lock, dependencyName) {
    const consumers = [];
    for (const [workspaceName, workspace] of Object.entries(
        lock?.workspaces ?? {}
    )) {
        for (const field of ['dependencies', 'devDependencies']) {
            if (Object.hasOwn(workspace?.[field] ?? {}, dependencyName)) {
                consumers.push(`workspace:${workspaceName || '/'}`);
            }
        }
    }
    for (const [packageName, entry] of Object.entries(lock?.packages ?? {})) {
        const dependencies = Array.isArray(entry)
            ? entry[2]?.dependencies
            : undefined;
        if (dependencies && Object.hasOwn(dependencies, dependencyName)) {
            consumers.push(packageName);
        }
    }
    return [...new Set(consumers)].sort();
}

const WORKSPACE_DEPENDENCY_FIELDS = [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
];

/**
 * Plage sémantique d'une spécification du verrou, ou raison de ne pas la
 * contrôler. Un `catalog:` est remplacé par la plage du catalogue du verrou ;
 * `workspace:`, `npm:` (alias), les sources (git, fichier, lien, URL) et les
 * étiquettes (`latest`) ne sont pas des plages : elles ne bloquent rien et ne
 * sont pas vérifiées. Une valeur non textuelle ou un catalogue inconnu est un
 * verrou malformé.
 */
export function lockSpecRange(lock, name, spec) {
    if (typeof spec !== 'string') {
        return { malformed: `spécification de ${name} non textuelle` };
    }
    let value = spec;
    if (value.startsWith('catalog:')) {
        const catalogName = value.slice('catalog:'.length);
        const catalog =
            catalogName === '' || catalogName === 'default'
                ? lock?.catalog
                : lock?.catalogs?.[catalogName];
        value = catalog?.[name];
        if (typeof value !== 'string') {
            return {
                malformed: `${name}@${spec} : entrée de catalogue absente de bun.lock`,
            };
        }
    }
    if (/^(workspace|npm|file|link|git|github|https?|ssh):/.test(value)) {
        return { skip: `spécification non semver ${name}@${value}` };
    }
    if (semver.validRange(value) === null) {
        return { skip: `étiquette ou source non semver ${name}@${value}` };
    }
    return { range: value };
}

/**
 * Arêtes REQUISES du verrou (dépendances et dépendances optionnelles des
 * paquets ; dépendances, devDependencies et optionnelles des workspaces).
 * Les pairs sont exclus : ils décrivent une capacité de l'hôte, pas un nœud
 * installé. `parentKey` est le contexte de résolution du résolveur commun.
 */
function* requiredLockEdges(lock, errors) {
    for (const [workspaceKey, workspace] of Object.entries(
        lock?.workspaces ?? {}
    )) {
        const parentKey =
            workspaceKey !== '' &&
            typeof workspace?.name === 'string' &&
            lock?.packages?.[workspace.name]
                ? workspace.name
                : '';
        for (const field of WORKSPACE_DEPENDENCY_FIELDS) {
            for (const [name, spec] of Object.entries(
                workspace?.[field] ?? {}
            )) {
                yield {
                    from: `workspace:${workspaceKey || '/'}`,
                    parentKey,
                    name,
                    spec,
                    optional: field === 'optionalDependencies',
                };
            }
        }
    }
    for (const [key, record] of Object.entries(lock?.packages ?? {})) {
        if (!Array.isArray(record)) {
            errors.push(`bun.lock packages[${key}] : record mal formé`);
            continue;
        }
        for (const edge of dependencyEdges(record)) {
            if (edge.kind === 'peerDependencies') continue;
            yield { from: key, parentKey: key, ...edge };
        }
    }
}

/**
 * Classe chaque paquet de SECURITY_OVERRIDE_MINIMUMS selon le verrou :
 * FORÇAGE si au moins un dépendant requis déclare une plage qui n'intersecte
 * pas `>=minimum` (la surcharge est la seule façon d'obtenir une version sûre),
 * PLANCHER sinon (tous les dépendants acceptent déjà une version sûre : Bun
 * choisit seul, une surcharge ne ferait que figer une version).
 */
export function classifySecurityOverrides(lock) {
    const blockers = Object.fromEntries(
        Object.keys(SECURITY_OVERRIDE_MINIMUMS).map((name) => [name, []])
    );
    const ignored = [];
    for (const edge of requiredLockEdges(lock, ignored)) {
        if (!Object.hasOwn(blockers, edge.name)) continue;
        const resolved = lockSpecRange(lock, edge.name, edge.spec);
        if (!resolved.range) continue;
        const minimum = SECURITY_OVERRIDE_MINIMUMS[edge.name];
        if (!semver.intersects(resolved.range, `>=${minimum}`)) {
            blockers[edge.name].push(
                `${edge.from} -> ${edge.name}@${resolved.range}`
            );
        }
    }
    return Object.fromEntries(
        Object.entries(blockers).map(([name, list]) => [
            name,
            {
                kind: list.length > 0 ? 'forcing' : 'floor',
                blockers: list.sort(),
            },
        ])
    );
}

/**
 * Chaque arête requise du verrou doit être résolue à une version qui satisfait
 * sa plage, avec le résolveur de la promotion des bibliothèques. Sont tolérées
 * les seules arêtes vers un paquet dont la surcharge est gouvernée ailleurs :
 * un FORÇAGE de sécurité (dérivé du verrou) ou une surcharge non sécuritaire
 * déclarée (`vite: "$vite"`). Aucune liste à la main.
 */
export function lockRangePolicyErrors(pkg, lock) {
    const errors = [];
    if (
        !lock?.packages ||
        typeof lock.packages !== 'object' ||
        Array.isArray(lock.packages)
    ) {
        return [
            'bun.lock : packages doit être un objet pour vérifier les plages',
        ];
    }
    const overrides = pkg?.overrides ?? {};
    const classes = classifySecurityOverrides(lock);
    const tolerated = new Set([
        ...Object.entries(classes)
            .filter(([, entry]) => entry.kind === 'forcing')
            .map(([name]) => name),
        ...Object.keys(overrides).filter(
            (name) => !Object.hasOwn(SECURITY_OVERRIDE_MINIMUMS, name)
        ),
    ]);
    for (const edge of requiredLockEdges(lock, errors)) {
        const resolved = lockSpecRange(lock, edge.name, edge.spec);
        if (resolved.malformed) {
            errors.push(`bun.lock ${edge.from} : ${resolved.malformed}`);
            continue;
        }
        if (resolved.skip) continue;
        try {
            const key = resolveLockKey(
                lock.packages,
                edge.parentKey,
                edge.name,
                resolved.range
            );
            if (key === null && !edge.optional) {
                errors.push(
                    `${edge.from} : dépendance requise ${edge.name}@${resolved.range} absente de bun.lock`
                );
            }
        } catch (error) {
            if (error instanceof LockRangeError) {
                if (!tolerated.has(edge.name)) {
                    errors.push(
                        `${edge.from} -> ${edge.name}@${resolved.range} : résolu en ${error.key}@${error.version}, hors plage (verrou périmé : le re-résoudre)`
                    );
                }
            } else {
                errors.push(`bun.lock malformé : ${error.message}`);
            }
        }
    }
    return errors;
}

/**
 * Vérifie les planchers des paquets installés et leur résolution sûre.
 * Un paquet absent sans consommateur requis impose de retirer les entrées
 * encore présentes ; avec un consommateur requis, le verrou est incohérent.
 */
export function securityResolutionPolicyErrors(pkg, lock) {
    const errors = [];
    const overrides = pkg?.overrides ?? {};
    const classes = classifySecurityOverrides(lock);

    const names = new Set([
        ...Object.keys(SECURITY_OVERRIDE_MINIMUMS),
        ...Object.keys(overrides),
    ]);
    for (const name of names) {
        const minimum = Object.hasOwn(SECURITY_OVERRIDE_MINIMUMS, name)
            ? SECURITY_OVERRIDE_MINIMUMS[name]
            : undefined;
        const hasOverride = Object.hasOwn(overrides, name);
        const requiredConsumers = requiredLockConsumers(lock, name);
        const prefix = `${name}@`;
        // Les identités font foi ; garder aussi la racine pour diagnostiquer
        // son entrée malformée, même si une copie imbriquée est conforme.
        const resolutions = Object.entries(lock?.packages ?? {}).filter(
            ([key, entry]) =>
                key === name ||
                (Array.isArray(entry) &&
                    typeof entry[0] === 'string' &&
                    entry[0].startsWith(prefix))
        );
        if (resolutions.length === 0) {
            if (requiredConsumers.length > 0) {
                errors.push(
                    `bun.lock incohérent : ${name} absent de packages, requis par: ${requiredConsumers.join(', ')}`
                );
            } else {
                const obsolete = [
                    ...(hasOverride ? [`overrides.${name}`] : []),
                    ...(minimum ? [`SECURITY_OVERRIDE_MINIMUMS.${name}`] : []),
                ];
                errors.push(
                    `${obsolete.join(' et ')} ${obsolete.length > 1 ? 'doivent être retirés' : 'doit être retiré'} : paquet absent de packages dans bun.lock`
                );
            }
            continue;
        }
        if (minimum) {
            const { kind, blockers } = classes[name];
            const expectedRange = `^${minimum}`;
            if (kind === 'floor' && hasOverride) {
                errors.push(
                    `overrides.${name} doit être retiré : PLANCHER, tous les dépendants requis du verrou acceptent déjà >=${minimum} ; Bun choisit seul une version compatible et le minimum reste vérifié par cet outil (une surcharge ne ferait que figer une version)`
                );
            }
            if (kind === 'forcing' && overrides[name] !== expectedRange) {
                errors.push(
                    `overrides.${name} doit valoir '${expectedRange}' (FORÇAGE : un dépendant requis refuse toute version >=${minimum}, ${blockers.slice(0, 3).join(', ')}), trouvé ${String(overrides[name])}`
                );
            }
            const directFields = [
                'dependencies',
                'devDependencies',
                'optionalDependencies',
            ].filter((field) => Object.hasOwn(pkg?.[field] ?? {}, name));
            if (directFields.length > 0) {
                errors.push(
                    `${name} est gouverné comme dépendance transitive et ne doit pas devenir une dépendance directe artificielle (${directFields.join(', ')})`
                );
            }
            // Le minimum de sécurité est vérifié sur toute résolution, à toute
            // profondeur, avec ou sans surcharge.
            for (const [key, entry] of resolutions) {
                const identity = entry?.[0];
                const version =
                    typeof identity === 'string' && identity.startsWith(prefix)
                        ? identity.slice(prefix.length)
                        : undefined;
                const location =
                    key === name ? '' : ` (packages[${JSON.stringify(key)}])`;
                if (!semver.valid(version)) {
                    if (!hasOverride) {
                        errors.push(
                            `résolution ${name}${location} absente ou invalide dans bun.lock (${String(identity)})`
                        );
                    }
                } else if (semver.lt(version, minimum)) {
                    errors.push(
                        `${name}@${version}${location} est sous le plancher sûr ${minimum}`
                    );
                }
            }
            if (kind === 'floor' && hasOverride) continue;
        }
        if (!hasOverride) continue;
        const direct = [
            'dependencies',
            'devDependencies',
            'optionalDependencies',
        ].filter((field) => Object.hasOwn(pkg?.[field] ?? {}, name));
        if (direct.length > 1) {
            errors.push(
                `dépendance directe ${name} ambiguë : ${direct.join(', ')}`
            );
            continue;
        }
        const directRange =
            direct.length === 1 ? pkg[direct[0]][name] : undefined;
        let range = overrides[name];
        if (typeof range === 'string' && range.startsWith('$')) {
            if (direct.length !== 1 || range !== '$' + name) {
                errors.push(
                    `overrides.${name} : référence à la dépendance directe du même nom exigée`
                );
                continue;
            }
            range = directRange;
        } else if (direct.length === 1 && range !== directRange) {
            errors.push(
                `overrides.${name} doit reprendre exactement ${direct[0]}.${name} ou sa référence native`
            );
            continue;
        }
        if (
            typeof range !== 'string' ||
            !range.startsWith('^') ||
            !semver.validRange(range)
        ) {
            errors.push(
                `overrides.${name} doit être un plancher caret auto-actualisable, trouvé ${String(range)}`
            );
            continue;
        }
        if (lock?.overrides?.[name] !== range) {
            errors.push(
                `bun.lock ne matérialise pas exactement overrides.${name}`
            );
        }

        for (const [key, entry] of resolutions) {
            const lockedIdentity = entry?.[0];
            const lockedVersion =
                typeof lockedIdentity === 'string' &&
                lockedIdentity.startsWith(prefix)
                    ? lockedIdentity.slice(prefix.length)
                    : undefined;
            const location =
                key === name ? '' : ` (packages[${JSON.stringify(key)}])`;
            if (!semver.valid(lockedVersion)) {
                errors.push(
                    `résolution ${name}${location} absente ou invalide dans bun.lock (${String(lockedIdentity)}), requise par: ${requiredConsumers.join(', ') || 'entrée présente mal formée'}`
                );
            } else if (!semver.satisfies(lockedVersion, range)) {
                errors.push(
                    `${name}@${lockedVersion}${location} ne respecte pas ${range}`
                );
            }
        }
    }

    for (const name of Object.keys(lock?.overrides ?? {})) {
        if (!Object.hasOwn(overrides, name)) {
            errors.push(
                `bun.lock matérialise encore overrides.${name}, absent de package.json : re-résoudre le verrou`
            );
        }
    }

    return errors;
}
