# Tâches restantes — cmz-platform

> **Registre historique, pas feuille de route courante.** Ce fichier conserve
> les identifiants, audits et décisions accumulés ; ses mentions « localement »,
> « restant » ou « prochaine priorité » sont datées et peuvent être supersédées.
> Pour commencer un travail, lire d'abord
> [`PROJECT_AUTHORITY.md`](../../PROJECT_AUTHORITY.md) et la
> [feuille de route courante](./feuille-de-route.md), puis utiliser ce registre
> uniquement pour retrouver le contexte et les preuves d'un identifiant.

- **Créé :** 2026-08-05
- **Consolidation stratégique 2026-08-14** :
  [ADR-0029](../adr/0029-perimetre-capacites-plateforme-generation.md) supersède
  la promesse non bornée d'ADR-0026. Le dépôt vise une plateforme extensible
  pour applications métier data-centric, avec claims promus par la
  [matrice de capacités](./generation-platform-capability-matrix.md).
- **Refonte structurelle 2026-08-13** : réorganisation complète du document
  (ancienne structure : 13 audits Big Tech T1→T13 dans leur ordre historique,
  tableaux à cellules-paragraphes). Cette refonte ne change **aucun fait, aucun
  état, aucune donnée vérifiée** — elle reclasse les mêmes items selon la
  priorité réelle issue de
  [ADR-0026](../adr/0026-reorientation-objectif-generation-generique.md),
  désormais supersédé par ADR-0029. Tous les ids historiques (`Txx-y`, `OPS-y`,
  `ROAD-y`, `P2-*`) restent valides et cherchables — voir l'Annexe « Index de
  correspondance » en fin de fichier pour retrouver un id par sa nouvelle
  section.
- **Statut :** registre de traçabilité des travaux historiques, ouverts,
  partiels et clos. GitHub et la feuille de route courante portent l'état
  vivant.
- **Référentiel d'évaluation :** 13 audits Big Tech (Meta / Google / Amazon /
  Microsoft) — Architecte Senior / Principal Engineer. Principes : machine avant
  opinion (Shift-Left CI/CD) ; revues de jalon (Design/Architectural Review
  Board) pour les décisions humaines ; une règle non instrumentée n'est qu'une
  intention.

### Comment lire

| Colonne    | Sens                                                                                                            |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| **Id**     | Stable : `T{n}-{k}` = audit historique ; `PLAT-{k}` = programme plateforme ADR-0029 ; alias entre parenthèses   |
| **État**   | `ouvert` · `partiel` · `en cours` · `bloqué-humain` · `décision` · `différé` · `en pause` · `fait`              |
| **Crit.**  | P0 · P1 · P2 · Ops                                                                                              |
| **Effort** | S / M / L / XL                                                                                                  |
| **Classe** | voir légende ci-dessous — jugement du 2026-08-13, base = texte factuel déjà écrit dans ce fichier avant refonte |

**Légende Classe** (introduite par la refonte, consolidée par ADR-0029) :

- **ORACLE** = principes communs de vérification
  (build/lint/test/CI/architecture), implémentés par des plugins et commandes
  propres à chaque cible — priorité actuelle du dépôt.
- **PIPELINE** = fait avancer concrètement le pipeline de génération
  multi-source (Figma ou autre), au sens de
  [`conception-pipeline-figma-vers-code.md`](./conception-pipeline-figma-vers-code.md).
- **SEOS** = spécifique au raffinement du contenu Angular/SEOS lui-même
  (traductions, données legacy, RBAC métier) — toujours légitime, secondaire
  dans le cadrage élargi.
- **OPS** = hygiène de dépôt/forge toujours pertinente quel que soit l'objectif
  (CI, protection de branche, hooks, gouvernance, sécurité, licences).
- **REQUALIFIÉ** = pertinence réévaluée à l'aune d'ADR-0029, justification
  donnée en section 5.

---

## 0. Statut du projet en une page

- **Objectif réel du dépôt (ADR-0029, 2026-08-14)** : construire une plateforme
  extensible de compilation de spécifications pour applications métier
  data-centric. Une source ou cible est supportée seulement après preuve
  reproductible. SEOS/Angular reste temporairement l'**oracle industriel de
  migration** : il doit servir à prouver les compositions génériques, puis son
  archivage sera traité séparément.
- **Ce qui a été prouvé hors Angular** (POC React+TS, ROAD-3c) : le principe
  build/lint/test et certaines règles de couches peuvent être transposés. Ce POC
  hors dépôt ne prouve pas encore un renderer, une IR ou un Oracle multi-stack
  reproductible.
- **Ce qui n'est encore qu'une conception, non implémentée** : le pipeline
  Figma→code (4 couches, voir
  [`conception-pipeline-figma-vers-code.md`](./conception-pipeline-figma-vers-code.md)).
  4 critères de passage à l'implémentation définis en §7 de ce document, aucun
  engagé — trackés individuellement en §2 ci-dessous.
- **Priorité de lecture de ce fichier** : §1 (Oracle), §2 (preuve plateforme) et
  la preuve réelle PLAT-9 sont prioritaires. §3 conserve SEOS comme référentiel
  temporaire jusqu'à cette preuve ; §4 est transverse et permanent.
- **Mesure forge 2026-09-14** : `main` est protégé par 16 checks stricts, une
  approbation CODEOWNERS, l'invalidation des reviews périmées, l'approbation du
  dernier push, l'historique linéaire et l'interdiction des force-pushes et
  suppressions. Les deux relecteurs couvrent toutes les zones. Nx Cloud est
  connecté avec l'id `69cfa6ba213c8001d0f75641` et son secret CI ; le run `main`
  [#34828468339](https://github.com/ismaelkouda/cmz-platform/actions/runs/34828468339)
  a servi 41/74 tâches de lint depuis le cache distant (55,41 %), et le nightly
  [#34823198590](https://github.com/ismaelkouda/cmz-platform/actions/runs/34823198590)
  est vert. OPS-2, OPS-3/T6-4 et OPS-4 sont clos.

### Passage immédiat à une application métier réelle

**Décision opérationnelle : le backlog complet de plateforme ne bloque plus le
démarrage d'une application.** La chaîne technique est déjà prouvée par
`bun run check:application-pipeline`, mais
`examples/application-conception-proof/` reste une fixture et ne constitue pas
une spécification produit. Le prochain chemin critique part donc d'un besoin
métier explicite ; il ne consiste pas à ajouter un nouveau mécanisme générique
au socle.

| Id      | État          | Travail restant                                                                                                                                                  | Critère de sortie                                                                                                             |
| ------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `APP-1` | bloqué-humain | Écrire le brief de la vraie application : identité, utilisateurs, problème, résultat principal, premier parcours, critères d'acceptation et nature d'accès.      | Brief versionné et relu ; si le produit est public ou multi-locataire, ADR-0038 tranché avant toute implémentation associée.  |
| `APP-2` | bloqué-humain | Fournir ou approuver le contrat backend **cible** de la première tranche : opérations, authentification, entrées, sorties et erreurs.                            | Contrat canonique `target` sans champ inventé ; un analogue ou une collection Postman d'observation reste `reference`.        |
| `APP-3` | en attente    | Compiler le brief et le contrat cible en conception applicative ; fermer les inconnues, accès, permissions, navigation, états d'erreur et comportement offline.  | `bun run compile:application-design -- ... --dry-run`, puis `--apply <plan_id>` et `bun run check:application-designs`.       |
| `APP-4` | en attente    | Générer le shell Angular/PWA de l'expérience retenue ; ajouter Material, Tailwind ou une autre bibliothèque seulement si le besoin approuvé l'exige.             | `bun run create-app -- ...` directement ; `--dry-run` et `--expect-plan <plan_id>` restent facultatifs ; build et lint verts. |
| `APP-5` | en attente    | Réaliser une première page verticale, bornée par son contrat, avec ses états nominal, chargement, vide, erreur, accès refusé et offline lorsqu'ils s'appliquent. | `prepare:page-realization`, réalisation des seuls fichiers autorisés, puis `verify:page-realization` vert.                    |
| `APP-6` | en attente    | Brancher le backend réel ou un mock explicitement provisoire et couvrir le parcours accepté de bout en bout.                                                     | Test d'acceptation du parcours vert, build production vert, puis `bun run check:all`.                                         |

`APP-1` et `APP-2` sont les seuls préalables à obtenir du porteur produit avant
de lancer la première tranche. `APP-3` à `APP-6` forment ensuite le cycle de
construction. Le premier incrément est livrable lorsque `APP-6` est satisfait ;
la fermeture préalable de tous les items ORACLE, PIPELINE, SEOS et OPS de ce
document n'est pas requise.

Ne remontent dans ce chemin critique que les items déclenchés par la nature de
l'application choisie : exposition publique/multi-location (ADR-0038), données
personnelles (§4.4), déploiement réel (`OPS-8`/`T4-1`) ou besoin produit P2
explicitement inclus dans le premier parcours (§3.7). Figma, les nouvelles
cibles, le fine-tuning et la parité exhaustive du legacy restent différés tant
qu'ils ne servent pas ce parcours.

### Cartographie 13 audits ⇄ outillage déjà en place (baseline 2026-08-06)

| #   | Audit Big Tech                    | Instrumentation monorepo (déjà là)                                                                              | Score baseline |
| --- | --------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------- |
| 1   | Boundaries & dependency graph     | ESLint `@nx/enforce-module-boundaries`, `check:declared-deps`, `check:boundary-negative`, tags `scope:`/`type:` | fort           |
| 2   | API contract & schema governance  | 21 `contracts/*.md`, pair schema, mappers, mock-server domaines                                                 | partiel        |
| 3   | State & domain model              | Clean/DDD 4 couches, entities/VO, `DomainError`, facades Signal                                                 | partiel        |
| 4   | AppSec SAST/DAST                  | ESLint, CSP, `bun audit` CI, Dependabot, gitleaks (T4-5 pre-push + CI), secrets non en dur (ADR-0017)           | partiel        |
| 5   | IAM / RBAC·ABAC                   | `authGuard`, `pathsGuard`, `permissionGuard`, `authInterceptor`                                                 | partiel        |
| 6   | Supply chain & licenses           | Dependabot, overrides, `licences-tierces.md`, bun.lock, pin engines                                             | partiel        |
| 7   | Privacy & data governance         | ADR-0019 (corpus), pages légales CMS                                                                            | faible         |
| 8   | Bundle & Core Web Vitals          | budgets ADR-0016, `bundle-metrics.json`, nightly composition                                                    | partiel        |
| 9   | Telemetry & log health            | `LoggerPort` + console adapter, `GlobalErrorHandler`                                                            | partiel        |
| 10  | Fault tolerance & resilience      | `errorInterceptor`/`DomainError`, pas retry/circuit                                                             | faible         |
| 11  | Code health / zero tech debt      | `check:all`, eslint max-warnings 0, convention-profile, duplicates, weight, knip bloquant                       | fort           |
| 12  | Testing pyramid & oracle severity | Vitest, a11y axe, Playwright smoke+login+RBAC mock, corpus structural H-1/H-2                                   | partiel        |
| 13  | ADR & docs freshness              | `check:docs-freshness`, `generate:status`/`adr-index`, ADR 0001–0026                                            | fort           |

fort = machine bloquante quasi complète · partiel = outillage partiel · faible =
intention/doc peu ou pas instrumentée.

### Sources audits workspace locaux

`[audit-workspace-2026-08-02.md](./audit-workspace-2026-08-02.md)` ·
[addendum](./audit-workspace-2026-08-02-addendum.md) ·
[revue-finale](./audit-workspace-2026-08-02-revue-finale.md) ·
[08-03](./audit-workspace-2026-08-03.md) ·
[cartographie 08-04](./cartographie-modules-2026-08-04.md) · ensemble de
`docs/**`.

---

## 1. Oracle & fondations réutilisables (ORACLE) — priorité actuelle

Ces items renforcent les principes communs du socle machine
(build/lint/test/CI/architecture). Chaque cible conserve toutefois ses propres
plugins et commandes ; voir ADR-0029/0030.

### 1.1 Isolation en couches & graphe de dépendances (ex-T1)

**Attendu :** graphe de dépendances machine-vérifiable ; zéro import illégal ;
tags de couche ; test négatif prouvant que la règle fire encore.

- **T1-1** — ouvert (partiel), S, P1, alias `D/A-12`. Maintenir
  `check:boundary-negative` + `declared-deps` verts après chaque PR (déjà
  bloquant) — pas de dette structurelle.
- **T1-2** — décision (ARB), L, P2, alias `plan D3 · ROAD-4`. Scinder `shared`
  UI (historique ~351 fichiers, plan D3).
- **T1-3** — **fait** (clos ADR-0022, 2026-08-11), L, P2, alias `O-X·O-3/O-4`.
  Dette family-dup tranchée pour `report-states`/`requests` (Option B exécutée)
  ; reste non-régression pour `processing`/`finalization` (non concernés).
  Baseline `family-duplication-metrics.json` : 29,6 % → 28,1 %.
- **T1-4** — **fait**, portée domain uniquement, L, P2, alias
  `O-3 O-4, clos ADR-0022`. `libs/workflow-details/domain`
  (`@cmz/workflow-details-domain`) créé — domaine uniquement ; couche
  data/application/ui non entreprise (risque DI/RBAC, cf. ADR-0022).
- **T1-5** — **fait** (clos ADR-0022, 2026-08-10), L, **P1**, alias
  `NOUVEAU 2026-08-10, lié T1-4/T13-10`. Duplication confirmée
  `report-states`/`requests` (12 fichiers domaine dupliqués) migrée vers
  `@cmz/workflow-details-domain`. Vérifié : build/lint/test 2×4 couches +
  `workflow-details-domain` (28 tests) OK ; `backoffice-angular` 34/34 OK ;
  `ngc` 0 erreur ; `check:boundary-negative`/`check:duplicates` OK ;
  `check:pattern-nx:crud-entity` 20/20 non-régression ; corpus SEOS
  `emit-pairs --verify` 100 % verified/tranche-closed sur les 3 chaînes
  concernées.
- **T1-6** — **fait**, S, P2, alias `NOUVEAU 2026-08-10, clos 2026-08-10`.
  Duplicata trivial `GrafanaDashboardEntity`/`MapEntity` → `GrafanaLinkEntity`
  unique dans `@cmz/shared-domain`, 24 fichiers repointés. **Note** : ce
  refactor a laissé un corpus périmé, corrigé plus tard en T13-15.

### 1.2 Contrats d'API & gouvernance des schémas (ex-T2, sous-ensemble générique)

**Attendu :** schéma source de vérité ; compat breaking change gate ; DTOs
générés/validés ; mock dérivé du schéma. Le mécanisme (schéma versionné, gate
CI, contrats machine-readable) est générique ; T2-4 (correction d'un mock SEOS
précis) est classé SEOS en §3.

- **T2-1** — **partiel** (Option A exécutée 2026-08-13), M, P0, alias `P-8`.
  Schéma OpenAPI _backend réel_ toujours bloqué-humain (Options B/C du mémo —
  accès staging ou coordination équipe backend requis, hors portée d'un agent).
  **Option A livrée à la place** : schéma JSON Schema (draft 2020-12)
  rétro-ingénié depuis les 303 DTOs TypeScript existants via l'API TypeScript
  Compiler — `docs/architecture/schema/dto.schema.json` (432 `$defs`), généré
  par `tools/schema/generate-dto-schema.mjs` (`bun run generate:dto-schema`).
  **Limite assumée et documentée** (mémo `docs/architecture/memo-openapi.md` §4)
  : ce schéma hérite de toute erreur déjà présente dans les DTOs actuels et ne
  garantit **pas** la conformité avec ce que retourne le backend réel — c'est un
  filet anti-dérive interne (DTO ↔ schéma), pas une preuve de contrat externe.
  Limite de portée connue : 3 champs de `ReportLocationDto` référencent des
  types `@cmz/shared-domain` (hors périmètre `dtos/*.ts` scanné), modélisés `{}`
  non contraints et signalés en avertissement, pas silencieusement ignorés. =
  ROAD-3b/S-1 (chantier IDL-first, ne pas traiter séparément pour un schéma
  backend réel).
- **T2-2** — **fait** (2026-08-18, initialement livré 2026-08-13), L, P0, alias
  `P-9`. Gate CI de **fraîcheur schéma↔DTO** livré :
  `tools/check-dto-schema.mjs` (`bun run check:dto-schema`, branché dans
  `check:all` après `check:pair-schema`) régénère le schéma en mémoire et échoue
  si `git diff` détecte une divergence avec `dto.schema.json` committé — même
  mécanisme que `check:docs-freshness`. **Volet « mappers conformes au schéma »
  (2026-08-18)** : avant d'écrire quoi que ce soit, vérifié que
  `tsconfig.base.json` a déjà `strict: true` et que
  `tsc`/`ngc --strictTemplates` tournent déjà dans l'oracle multi-niveaux — pour
  le sens `dto → domaine` (`mapItemFromDto(dto: XxxApiDto)`), tout accès à un
  champ absent du type est déjà une erreur de compilation ; un outil comparant
  contre `dto.schema.json` (projection JSON avec pertes documentées) y serait
  plus faible, donc redondant, pas un vrai gap. Le vrai gap trouvé par
  inspection réelle des 313 mappers : le sens `domaine → dto` utilise à 75
  reprises le pattern `const params = {} as XxxApiDto;` puis des assignations
  `params.champ = ...` une à une, certaines conditionnelles
  (`if (...) { params.champ = ... }`) — le cast `as` désactive la vérification
  stricte de complétude de TypeScript, rien ne garantit statiquement qu'un champ
  `required` du DTO cible est bien assigné avant le `return`. Nouveau
  `tools/check-mapper-dto-conformity.mjs` (AST via `ts.createProgram`, même
  mécanisme que `generate-dto-schema.mjs`) : détecte ce pattern précis, vérifie
  chaque champ `required` du schéma contre les assignations inconditionnelles
  trouvées. **23 cas réels trouvés en conditions réelles**, analysés un par un
  avant tout câblage bloquant (aucun accès à `$SEOS_LEGACY_ROOT` ni à un contrat
  backend documenté dans ce sandbox pour trancher formellement) : 2 familles
  nettes — 12 fichiers `delete`/`disable`/`enable`/`find-one-filter` où un seul
  champ id-like (`uniq_id`/`id`) est systématiquement conditionnel
  (`if (validContract.uniqId) {...}`, même motif partout, probablement une garde
  défensive délibérée) ; 11 fichiers `create`/`update`/`filter` où plusieurs
  champs métier ne sont jamais assignés du tout (ex.
  `infrastructure-create.mapper.ts` n'assigne jamais
  `region_id`/`department_id`/`municipality_id`, requis par
  `InfrastructureCreateApiDto`). **Aucun des 23 mappers concernés n'a de test
  unitaire** (`.spec.ts`) dans le dépôt — aucune preuve que ce comportement soit
  testé/voulu, ni dans un sens ni dans l'autre. Câblé selon la même doctrine que
  `KNOWN_GAPS` de `check-pattern-nx-coverage.mjs` (tranché comme la seule option
  cohérente avec le reste du dépôt, pas redemandé à l'utilisateur une seconde
  fois après une première clarification déjà obtenue) : baseline figée des 23
  cas nommément listés (clé stable `fichier::fonction::DtoName`), le gate échoue
  sur tout **nouveau** cas non listé (régression bloquée dès maintenant) et sur
  toute entrée devenue stale (corrigée sans être retirée de la liste) — sans
  exiger de corriger les 23 cas existants avant une revue humaine. 5 tests
  `node:test` (fixtures isolées, `mkdtemp`) : détection réelle, cas conforme,
  cast vers type non-DTO ignoré, cast sur littéral non vide ignoré (hors
  périmètre documenté), stabilité de la clé. **Volet « breaking change = fail »
  (2026-08-18)** : nouveau `tools/check-dto-schema-breaking-changes.mjs`, diff
  sémantique entre deux révisions de `dto.schema.json` (pas juste
  présence/absence, déjà couvert par `check-dto-schema.mjs`). Doctrine de
  compatibilité standard JSON Schema/OpenAPI : BREAKING = `$defs.<Name>`
  supprimé, propriété supprimée, `type` changé, propriété devenue `required`,
  valeur `enum` supprimée, `additionalProperties` resserré à `false` ;
  COMPATIBLE = nouveau `$defs`, nouvelle propriété optionnelle, propriété
  devenue optionnelle, nouvelle valeur `enum`. Lit l'ancienne révision via
  `git show <ref>:docs/architecture/schema/dto.schema.json` (dégradation
  gracieuse si la révision n'existe pas — ex. première introduction du schéma —
  log `INFO` et sort en 0, jamais un crash). 12 tests `node:test` sur
  `diffSchemas()` isolément (chaque règle breaking et chaque règle compatible
  testée séparément, plus schéma identique = aucun écart). **Câblage CI
  (2026-08-18)** : les deux nouveaux scripts ajoutés à `check:all`
  (`package.json`), puis immédiatement vérifiés avec `tools/check-ci-wiring.mjs`
  — qui a effectivement détecté qu'ils étaient fantômes (présents dans
  `check:all`, jamais invoqués par un vrai mécanisme CI/husky), même classe de
  bug déjà rencontrée 3 fois auparavant
  (`check:pair-schema`/`check:corpus-tools` 2026-08-11,
  `check:dto-schema`/`check:pattern-nx:*` 2026-08-14). Corrigé avant tout commit
  : deux nouvelles steps dans le job `docs-freshness` de
  `.github/workflows/ci.yml`, à la suite de `check:dto-schema`. Pour
  `check:dto-schema-breaking-changes`, `fetch-depth: 0` ajouté au checkout du
  job (nécessaire pour `git show origin/<base>:...`, un clone superficiel ne
  contiendrait pas cette révision) et un step `Set schema diff base branch` qui
  calcule `origin/<base_ref>` sur `pull_request`, `HEAD~1` sur push direct —
  réplique exactement le pattern déjà éprouvé `Set NX base branch` (job oracle,
  même fichier). `check-ci-wiring.mjs` revérifié vert après ajout. YAML validé
  structurellement (`python3 -c "import yaml; yaml.safe_load(...)"`). **Limite
  explicite** : je n'ai pas pu déclencher ces steps CI moi-même (pas d'accès
  réseau GitHub Actions dans ce sandbox) — le câblage est structurellement
  correct (même mécanisme que les 3 précédents déjà confirmés par une run CI
  réelle) mais reste à confirmer par le prochain run réel, en particulier le
  calcul `origin/<base_ref>` sur une vraie PR.
- **T2-3** — ouvert, L, P1, alias `P-10`. Dériver `tools/mock-server` du schéma
  (fin maintenance manuelle multi-domaines).
- **T2-5** — **fait**, M, P2, alias `H-4-UI`. `contracts/component.contract.md`
    - `route.contract.md` (couche UI).
- **T2-6** — **fait** (2026-08-13), L, P2, alias `GVR-3`. Contrat
  machine-readable unifié pour les patterns d'archétype — voir
  [ADR-0027](../adr/0027-noyau-verbes-structurels-catalogue-ouvert-patterns.md)/[ADR-0028](../adr/0028-execution-topology-compositions-memorisees.md).
  `docs/architecture/patterns/pattern-core.schema.json` (JSON Schema draft
  2020-12) : noyau de 5 verbes structurels (Collection, Entity, Transition,
  Composite Read, Custom) + `execution_topology` (axe orthogonal ouvert). Les 3
  patterns existants migrés de façon additive (`composition` + `$schema`
  corrigé, aucune donnée historique perdue) ;
  `docs/architecture/patterns/action-request.pattern.json` créé de zéro (jamais
  eu de fichier Nx-shaped propre, `core_files_nx` dérivé de l'inspection réelle
  de `libs/authentication`, 17 fichiers/opération). Validateur
  `docs/architecture/patterns/validate-pattern-core.mjs` (sans Ajv, même
  doctrine que `validate-pair-schema.mjs`). `tools/check-pattern-nx.mjs`
  généralisé (`--files-field`, `--set`) — vérifie désormais n'importe quel
  pattern du catalogue, plus seulement `crud-entity`. **Gap connu, non traité
  ici** : `workflow-action.composition` a révélé 6 sous-graphes réels
  (`list_volet`, `list_export`, `details`, `details_permissions`,
  `details_qualification`, `tasks_actions`) contre 1 seule instance `transition`
  fourre-tout avant correction — corrigé dans ce lot. `read-only-view` révèle un
  vrai gap préexistant (`grafana-dashboard.entity.ts`/`map.entity.ts` consolidés
  en `GrafanaLinkEntity` par T1-6, templates non mis à jour) — signalé, pas
  corrigé (hors périmètre de cette migration additive). **Requalification
  2026-08-14 :** ADR-0030 classe ce contrat comme profil structurel Angular/Nx
  transitoire, et non comme IR canonique multi-stack.
- **T2-7** — **fait**, M, P1, alias `H-5`. `pair.schema.json` étendu : oracle
  structuré horodaté `{build,lint,test,…}`.
- **T2-8** — **fait** (2026-08-13), L, P1, alias `J-9a · GVR-6`. Pattern Nx
  `action-request` formalisé (voir T2-6) + jobs CI
  `check:pattern-nx:workflow-action`/`check:pattern-nx:action-request` ajoutés à
  `package.json`, branchés dans `check:all`. Couverture réelle découverte en
  vérifiant chaque module contre `scope.json` (5 modules
  `class: "workflow-action"`, pas les 2 que `validated_on` du pattern
  documentait avant ce lot) : `processing`/`requests` (déjà connus) +
  **`finalization`/`report-states` nouvellement vérifiés, 11 volets à 100 %**
  (`finalization` queues/tasks/all ; `report-states`
  approve/close/download/evaluate/reject — noms de volets métier plutôt que
  génériques, mais même structure `list_volet_core_files_nx`). **Découverte
  tranchée le 2026-08-14** : `team-organization/agents-performances` et
  `daily-goal` étaient classées `workflow-action` dans
  `docs/architecture/scope.json` par erreur — reclassées `collection`, preuve
  croisée sur 3 sources indépendantes (legacy CQRS = aucun dossier `commands*/`
  pour ces 2 entités contre présence confirmée sur `report-states`/`processing`
  ; code Nx actuel = aucune mutation, uniquement `http.get` et
  `Observable<PageResult<...>>` ; ADR-0027/0028 = forme d'un `Collection` pur,
  jamais d'un `Transition`). `daily-goal` était déjà correctement classée «
  Divers » dans l'annexe source (`analyse-du-projet-source.md`), donc l'erreur
  avait été introduite dans `scope.json` lui-même, pas héritée de l'annexe. Voir
  notes horodatées dans `scope.json`. **Généralisation livrée le 2026-08-14** :
  `check:pattern-nx-coverage.mjs` croise désormais les **4 classes**
  (`crud-entity`/`workflow-action`/`action-request`/`read-only-view`) via une
  Map `CLASS_TO_SCRIPT` à un seul point d'édition. Deux catégories d'écart
  traitées distinctement : `KNOWN_GAPS` (manques temporaires, vide actuellement)
  et `STRUCTURAL_EXCEPTIONS` (les 4 entrées `*/details` de `workflow-action` —
  couvertes par les variantes `transition`, jamais par un volet direct, donc pas
  un gap mais une limite structurelle documentée de la correspondance 1:1).
  Préalable réglé au passage : `read-only-view.pattern .json` référençait encore
  `grafana-dashboard.entity.ts`/`map.entity.ts` comme fichiers par module —
  périmé depuis la consolidation T1-6 (`GrafanaLinkEntity` unique dans
  `@cmz/shared-domain`), jamais répercuté dans le pattern ; corrigé par
  inspection directe de `monitoring`/`reporting`/`interactive-map`. Nouveau
  script `check:pattern-nx:read-only-view`, branché dans `check:all`.
  **Requalification stricte du 2026-08-16 :** le contrôle de couverture a
  détecté que `dashboard/dashboard` était bien dans le scope mais absent du
  pattern. Aucune exception n'a été ajoutée : une composition
  `compositeRead/aggregated_stats_view` et sa liste explicite de 20 artefacts
  ont été définies, puis vérifiées 20/20 contre le module réel. Résultat final :
  51 entités auditées, 47 couvertes directement, ainsi que 4 exceptions
  structurelles documentées, 0 gap réel sur la cible supportée ; les 10 entités
  `read-only-view` passent individuellement leur gate.

### 1.3 Modèle de données & gestion d'état — patterns génériques (ex-T3, sous-ensemble)

- **T3-1** — **fait** (clos 2026-08-10), M, P1, alias `OUVERT-2`. Narrowing des
  `catch` archétype d'erreur. Défaut réel trouvé : `ResourceFacade`/
  `CollectionResourceFacade` faisaient `handler.handle(err as DomainError)`
  (cast, pas conversion, sur `unknown`) — corrigé par garde
  `instanceof DomainError` + fallback `UnknownError`. Vérifié : build/lint
  72/72, `ngc --strictTemplates` 0 erreur.
- **T3-7** — **fait** (clos 2026-08-13), S, P1, alias `T12-3`. Unhandled promise
  rejection dans `SessionService.loadToken()`/`StorePathsService.load()`
  (`try/finally` sans `catch`). Corrigé par `console.error` en filet minimal
  (pas de nouveau token `LOGGER_PORT` — hors périmètre `type:application`, choix
  d'architecture non improvisé pour un correctif ponctuel). Vérifié :
  `tsc --noEmit` 0 erreur, eslint 0 warning, 11/11 tests. _(Note technique :
  cette ligne apparaissait dupliquée à l'identique deux fois dans le fichier
  d'origine — un seul item réel, dédupliqué ici.)_

### 1.4 Sécurité applicative & IAM — mécanismes génériques (ex-T4/T5, sous-ensemble)

- **T4-3** — **partiel** (2026-08-11), M, P1, alias `Big Tech gap`. SAST
  (Semgrep, pas CodeQL — gratuit sans plan GitHub Advanced Security). Job CI
  `sast` en rapport seul (`continue-on-error: true`), pas encore exécuté faute
  d'accès réseau sandbox. `check:sast` local créé, hors `check:all`. Reste :
  faire tourner sur PR réelles, trier faux positifs, repasser bloquant.
- **T5-3** — **fait**, M, P1, alias `IAM`. Tests e2e/intégration refus route
  hors path (RBAC) — mock pathsGuard + matrice WA unit + hydrate session.

### 1.5 Code health & zero tech debt — mécanismes machine (ex-T11, sous-ensemble)

- **T11-1** — **fait**, M, P1, alias `C-9 · carto #13`. knip `dead-code`
  bloquant (`continue-on-error` retiré, contrat `knip-contrat.md`).
- **T11-5** — **fait**, S, P2, alias `DT-3`. Référence `tools/eslint-rules/**`
  réparée (inputs retirés, 0 rule custom).
- **T11-7** — **fait**, S, P1, alias `J · crud · 2026-08-11`. Angle mort trouvé
  : `check:pattern-nx:crud-entity` n'était pas à 100 % (2 entités
  `coverage-areas` absentes). Corrigé + nouveau job CI bloquant
  `tools/check-pattern-nx-coverage.mjs` qui croise `scope.json` ↔
  `check:pattern-nx:crud-entity` en continu — c'est ce garde-fou permanent, pas
  la correction ponctuelle, qui est générique.

### 1.6 Matrice de tests & sévérité de l'oracle — infrastructure (ex-T12, sous-ensemble)

**Attendu :** pyramide unit → integration → e2e ; oracle multi-niveaux ;
couverture non-régression ; gate emission.

- **T12-4** — **fait** (2026-08-11), S, P1.
  [ADR-0021](../adr/0021-seuils-de-couverture-tests-par-couche.md) : seuils de
  couverture par couche (`domain` 85 %, `data` 80 %, `application` 75 %,
  `shared`/`core` 85 %, `ui` 55 %) + mécanisme de **ratchet** (plancher CI =
  première mesure réelle une fois câblé, jamais la cible tant qu'elle n'est pas
  atteinte). Constat de départ vérifié : couverture jamais mesurée avant
  (`@vitest/coverage-v8` non installé).
- **T12-5** — ouvert, M, P2, alias `C-5 C-6`. Vitest coverage + artefact + gate
  PR (mappers d'abord).
- **T12-6** — **fait**, L, P0, alias `C-7`. Playwright (ADR-0008) + smoke login
  mock (3 specs) + job CI `e2e-smoke`.
- **T12-7** — bloqué-humain, L, P0, alias `I-8 · P-11/12`. e2e réel staging
  (auth + path garde + page métier).
- **T12-8** — **fait**, M, P1, alias `M-9 · A11Y-`. a11y : axe util (gate
  critical|serious, WCAG A/AA) + specs crud-entity/WA/RO-view, exécuté en CI.
- **T12-10** — partiel, L, P1, alias `H-6`. Rejouer toutes paires corpus oracles
  durcis (H-1/H-2) + réémettre.
- **T12-11** — ouvert, M, P1, alias `CORPUS-8`. Durcir mapping oracle ↔ fichier
  nx (éviter `:test` vert sans toucher le `.ts` de la paire).
- **T12-12** — partiel, S, P1, alias `B-5`. Prouver `corpus-full` + legacy
  checkout verts en continuous sur forge.
- **T12-13** — ouvert, XL, P0, alias `PH9- · ADR-0013`. Phase 09 : cadre +
  scénarios équivalence + outillage (= ROAD-2).
- **T12-14** — ouvert, M, P1, alias `J-7`. Génération lit
  `angular-22.profile.json`.
- **T12-15** — ouvert, L, P1, alias `J-9b`. `check-semantics.mjs` porté Nx + CI.
- **T12-16** — ouvert, L, P1, alias `GVR-1`. Générateur chaînes depuis pattern
  JSON seul.
- **T12-18** — **fait** (2026-08-10), M, **P0**. `crud-entity.mjs` : champ
  `legacy` synthétique jamais résolu — corrigé.
- **T12-18b** — **fait**, S, **P0**. Défaut préexistant `pair.schema.json` —
  `properties.id.pattern` élargi pour autoriser `:` (séparateur
  `chain_id::node`).
- **T12-14** _(voir aussi T12-3, T12-25 ci-dessous — infrastructure de test du
  kernel partagé, directement réutilisable pour tout futur module quelle que
  soit la stack)_ :
    - **T12-3** — **partiel**, L, P0, alias `C-3`. Généraliser tests kernel
      `shared/` — recadré 2026-08-12 : périmètre réel ~2,5× plus petit que
      l'estimation initiale (68 fichiers testables sur 208, après lecture
      exhaustive un par un). **Avancement 2026-08-13 : P1/P2 clos (~50 fichiers,
      ~230 tests)** ; P0 = 11/13 fait (mappers wire↔domaine, facades
      `rxResource`, `browser-storage.adapter`, `session.service`,
      `store-paths.service`) ; **reste 3 fichiers P0 bloqués par un défaut
      d'écosystème, voir T12-25**.
    - **T12-25** — ouvert, M, P1, alias `T12-3, 2026-08-13`. Impossible de
      tester unitairement les composants Angular à `input.required<...>()`
      signal avec l'outillage Vitest actuel — bug d'écosystème confirmé
      (`angular/angular#54013`, `vitest-dev/vitest#8795` fermé « not planned »),
      reproduit sur un composant Angular trivial isolé hors dépôt. 6 fichiers
      concernés (`table`, `pagination`, `filter`, `field`, `grafana-embed`,
      `action-dropdown`). Décision arbitrée 2026-08-13 :
      `@analogjs/vite-plugin-angular` identifié comme voie correcte (revenir à
      `@angular/build:unit-test` casserait l'architecture package-based,
      ADR-0001). POC tenté et bloqué par l'environnement sandbox (pas de
      `bun install` possible, incompatibilité `darwin-arm64`/`linux-arm64` des
      binaires natifs déjà présents) — **doit être exécuté sur le poste de
      l'utilisateur**, étapes documentées dans l'item lui-même prêtes à l'emploi
      (`bun add -D @analogjs/vite-plugin-angular`, config `*.analog.spec.ts`).
- **T13-14** — **fait** (2026-08-11), M, **P1**, alias
  `NOUVEAU 2026-08-11, audit self-review SEOS`. L'Oracle de statut du corpus
  SEOS (`resolveStatus`, `emit-pairs.mjs`) n'avait aucun test — corrigé, extrait
  dans `tools/corpus/resolve-status.mjs` (fonction pure), 9 cas + 46 tests sur 3
  autres fichiers de logique pure jamais testés. Nouveau script
  `check:corpus-tools` ajouté à `check:all` **et** au job CI `guardrails`, avec
  `check:pair-schema` (existait mais n'était jamais exécuté par aucun gate —
  même bug : un contrôle qui existe sans jamais s'exécuter n'est qu'une
  intention).
- **T13-16** — **fait** (2026-08-11), S, **P1**, alias
  `NOUVEAU 2026-08-11, gap process ADR-0022`. `libs/workflow-details/domain`
  sans `package.json` + 2 arêtes de dépendance non déclarées — révélé par
  `check:declared-deps` (jamais lancé dans le pass d'audit ADR-0022 ni le
  self-review précédent, gap de process). Corrigé : `package.json` créé, 2
  arêtes ajoutées, `vitest` fantôme retiré. Vérifié : `check:declared-deps` → «
  scan 72 libs », 0 arête manquante/fantôme.
- **T13-17** — **fait** (2026-08-14), M, **P0**, alias
  `NOUVEAU 2026-08-14, audit Big Tech Meta/Google`. 3e récurrence de la même
  classe de bug que T13-14/T13-16 (« un script `check:*` ajouté à `check:all`
  n'est bloquant que s'il a AUSSI une step CI ou un hook husky dédié —
  `check:all` lui-même n'est jamais invoqué automatiquement ») : audit factuel
  (agent dédié, mesures reproductibles, pas d'opinion) a trouvé 4 scripts
  `check:dto-schema`/`check:pattern-nx:workflow-action`/
  `check:pattern-nx:action-request`/`check:pattern-nx:read-only-view` documentés
  « branchés dans check:all » (T2-2, T2-8, T2-8 suite) mais jamais invoqués
  individuellement en CI — donc réellement non bloquants malgré la
  documentation. `check:pattern-nx-coverage` (T11-7) manquait même de
  `check:all`. Corrigé : 5 steps CI ajoutées (`docs-freshness` pour dto-schema,
  `duplicates` pour les 4 pattern-nx). **Root cause traitée, pas seulement le
  symptôme** : nouveau script `tools/check-ci-wiring.mjs` (`check:ci-wiring`,
  dernière step du job `guardrails`) croise mécaniquement chaque
  `bun run check:x` de `check:all` avec le contenu réel de
  `.github/workflows/*.yml` et `.husky/*` — toute future addition à `check:all`
  sans step CI/husky dédiée fait désormais échouer la CI elle-même, plutôt que
  d'attendre le prochain audit manuel pour être découverte. Testé positif
  (script orphelin simulé → détecté, exit 1) et négatif. **Requalification du
  2026-08-16 :** l'état réel du dépôt compte désormais 26/26 scripts de
  `check:all` câblés, exit 0.

### 1.7 Documentation & fraîcheur ADR — mécanisme générique (ex-T13, sous-ensemble)

- **T13-1** — partiel, S, P2, alias `DT-4`. Resync cartographie/STATUS/LLM après
  push corpus (générateurs).
- **T13-18** — **fait** (2026-08-16, commit `f92c6a6`), S, P0. Revue effectuée,
  `git add -A` justifié (tous les fichiers modifiés relevaient du même lot
  PLAT-1…5F cohérent, aucun n'a été exclu arbitrairement), commit unique
  documentant l'ensemble des vérifications passées.
  `bun run check:docs-freshness` confirmé vert après commit (STATUS.md,
  README.md, LLM_CONTEXT.md, docs/architecture/etat-du-socle.md,
  docs/adr/README.md, docs/README.md — aucun diff généré résiduel).

---

## 2. Plateforme de génération (PIPELINE) — preuves avant extension

Périmètre et gates de promotion :
[`generation-platform-capability-matrix.md`](./generation-platform-capability-matrix.md),
[ADR-0029](../adr/0029-perimetre-capacites-plateforme-generation.md),
[ADR-0030](../adr/0030-ir-canonique-et-profils-cibles.md) et
[ADR-0031](../adr/0031-graphe-execution-et-manifests-composition.md). Conception
Figma, désormais source partielle différée :
[`conception-pipeline-figma-vers-code.md`](./conception-pipeline-figma-vers-code.md)
(non implémentée).

### 2.0 Programme de preuve prioritaire — nouveau cadrage

- **PLAT-1** — **fait** (2026-08-14), L, P0. Evidence model et Semantic model
  minimaux versionnés sur `action-request`, sans chemin ni concept de framework
  dans l'IR canonique. La tranche couvre 3 commandes, 14 sources SHA-256, 12
  faits, 3 inconnues et 2 décisions. Schémas, fixture, invariants
  inter-documents, 6 tests de mutation et gate CI :
  [`tools/generator-platform`](../../tools/generator-platform/README.md).
- **PLAT-2** — **fait** (2026-08-14), L, P0. Deux adaptateurs indépendants et
  fail-closed convergent sur la même observation normalisée puis la même IR :
  spécification JSON versionnée et AST TypeScript du legacy réel. Provenance
  SHA-256 séparée, inconnues explicites, décisions humaines isolées dans une
  policy neutre, égalité profonde + fixture golden + mutations testées dans
  [`tools/generator-platform`](../../tools/generator-platform/README.md).
- **PLAT-3** — **fait localement** (2026-08-14), XL, P0. Deux renderers ne
  consommant que les modèles canoniques, l'Artifact Plan et leur profil
  produisent chacun 7 fichiers : bibliothèque Angular injectable et client/hooks
  ReactJS. Les deux arbres compilent en mode strict ; manifests versionnés
  couvrant hash IR, hash plan, hash profil, responsabilité, ownership, politique
  d'écriture, hashes fichiers et hash d'arbre ; mutation d'endpoint détectée sur
  les deux cibles. Les modules générés passent aussi un Oracle runtime commun
  sur les validations, les trois commandes HTTP publiques, l'ordre de
  persistance de session et les échecs transport/session :
  [`validation-runtime-action-request.md`](./validation-runtime-action-request.md).
  Gate `check:generator-platform` déjà câblé en CI. Promotion M3 conditionnée à
  la première exécution CI verte du lot. Une seconde définition `support`, sans
  vocabulaire d'authentification ni port de session, passe le parcours
  déclaratif complet sur les deux cibles. Commande et procédure :
  [`creer-une-action-request.md`](../guides/creer-une-action-request.md).
- **PLAT-4** — **fait localement** (2026-08-14), XL, P0. Le cas réel
  `requests-details` + export est extrait par un adaptateur fail-closed vers un
  Evidence Model séparé et un Behavior Model neutre. Les renderers Angular et
  ReactJS compilent et exécutent le même Oracle d'états, permissions, branches,
  validations conditionnelles, erreurs et callback applicatif asynchrone
  attendu. Les mutants de permission, garde d'état, branche de rejet,
  `callbackType` et causalité d'écriture sont tués sur les deux cibles :
  [`validation-runtime-workflow-action.md`](./validation-runtime-workflow-action.md).
  Une définition JSON indépendante converge sur le même Behavior Model ; la
  commande `generate:workflow-action` génère Angular/ReactJS, compile
  strictement et refuse écrasement, règles ou compositions non supportées.
  Procédure :
  [`creer-un-workflow-action.md`](../guides/creer-un-workflow-action.md).
  Promotion conditionnée à une CI verte ; validation sur un second domaine réel
  encore ouverte.
- **PLAT-5** — **fait localement** (2026-08-14), L, P0. Le même Oracle tue sur
  Angular et ReactJS trois mutations structurellement valides : suppression de
  la contrainte d'égalité de confirmation, suppression de l'effet de session et
  passage de `public/none` à `authenticated/bearer`. La campagne a révélé puis
  corrigé le contrat d'authentification absent du `FetchPort` ReactJS et la
  génération inconditionnelle des ports de session. Détails et limites :
  [`validation-runtime-action-request.md`](./validation-runtime-action-request.md).
  Promotion M4 conditionnée à la première exécution CI verte du lot.
- **PLAT-5A** — **fait localement** (2026-08-16), L, P0. Un Artifact Plan
  target-neutral et déterministe décrit les responsabilités logiques communes.
  Les renderers Angular et ReactJS doivent rattacher exhaustivement chaque
  fichier au plan et refusent un plan périmé. Le manifest 1.1 enregistre
  `artifact_id`, `owner` et `write_policy`; cette tranche initiale ne produisait
  encore que `generator-owned/replace`. La lacune
  `planning.shared-artifact-plan` est retirée du contrat directeur.
- **PLAT-5B** — **fait localement** (2026-08-16), L, P0. Les deux commandes
  acceptent `--dry-run` et produisent un Change Set déterministe sans écriture.
  Une sortie absente produit des `create`; une sortie propre des `unchanged`;
  une définition évoluée des `replace`; un artefact obsolète un `delete`. Toute
  dérive d'un fichier `generator-owned` est refusée avant planification. La
  capacité `regeneration.dry-run-drift-detection` est prouvée ; l'application du
  Change Set alors encore ouverte est livrée par PLAT-5E.
- **PLAT-5C** — **fait localement** (2026-08-16), L, P0. Un contrat typé et un
  fichier `src/after-success.extension.ts` physiquement séparé sont produits
  pour `action-request` et `workflow-action`, sur Angular et ReactJS. Le fichier
  est `human-owned/preserve`; le dry-run capture son hash courant comme hash
  avant/après, refuse sa suppression et refuse toute combinaison d'ownership non
  prouvée. Un Oracle exécute une implémentation humaine instrumentée dans les
  quatre parcours. La lacune `extensions.human-owned-preservation` est retirée
  du contrat directeur ; la publication effective alors encore ouverte est
  livrée par PLAT-5E.
- **PLAT-5D** — **fait localement** (2026-08-16), M, P0. Le gate de la
  plateforme est séparé en trois niveaux explicites : core `node:test`, Angular
  Vitest + environnement zoneless jsdom + `TestBed`, et ReactJS Vitest +
  React/ReactDOM + React Testing Library. Les deux runners natifs compilent les
  arbres TypeScript fraîchement générés et leurs specs en mode strict, pas une
  copie manuelle. Angular rejoue le workflow complet et les succès/échecs RxJS
  d'`action-request`; ReactJS prouve les états réels des hooks, le refus de
  permission et l'attente d'un export asynchrone. Un renderer futur doit fournir
  son gate natif séparé : le seul Oracle neutre ne suffit pas à déclarer une
  cible supportée.
- **PLAT-5E** — **fait localement** (2026-08-16), L, P0. Les deux commandes
  acceptent désormais `--apply <change_set_id>` pour une sortie existante.
  L'identifiant lie l'écriture au dry-run effectivement revu et tout plan périmé
  est refusé. Le plan de contrôle racine possède son propre manifest ; le drift,
  les fichiers sans owner et les régénérations partielles ambiguës sont refusés.
  La plateforme prépare une arborescence sœur, y conserve les extensions
  `human-owned` octet par octet, compile les sorties, replanifie contre l'état
  vivant, puis publie avec rollback sur erreur. Un double échec conserve
  explicitement la version précédente dans un chemin de récupération. Preuves :
  évolution `action-request` sur Angular et ReactJS, application
  `workflow-action`, rejet du drift du plan de contrôle, rejet d'un fichier sans
  owner, échec de compilation avant commit, rollback injecté et ajout de ReactJS
  à une sortie Angular seule. `regeneration.existing-output` est retirée des
  lacunes du contrat directeur.
- **PLAT-5F** — **implémentation terminée localement ; promotion externe
  bloquée-humain** (2026-08-16), M, P1. La stratégie retenue est le journal de
  reprise : verrou exclusif par sortie publié atomiquement, récupération d'un
  verrou local périmé, fichiers candidats synchronisés, répertoires
  synchronisés, journal remplacé atomiquement et phases `prepared`,
  `previous-moved`, `candidate-published`. À la tentative de publication
  suivante, la plateforme restaure la version précédente si elle a été déplacée,
  ou finalise la nouvelle seulement si le manifest de contrôle, les manifests
  cibles et chaque fichier correspondent aux hashes attendus. Tout état ambigu
  échoue fermé et conserve l'arbre de secours. Les tests couvrent concurrence de
  deux créations, verrou vivant/périmé, crash simulé entre renommages, processus
  enfant réellement tué par `SIGKILL` après chacun des deux renommages,
  publication interrompue valide, contenu publié contradictoire, journal
  sur-spécifié, rollback et double échec, ainsi que l'échec du journal sur une
  première publication. **Décision fermée par ADR-0035 :** la sortie v1 est
  inactive pendant la commande et activée uniquement après succès ; les lecteurs
  externes concurrents ne sont pas supportés. APFS/macOS et ext4/Linux locaux
  sont les seuls profils admis, contrôlés par `statfs` avant écriture. Le gate
  `check:publication-durability` exerce les primitives réelles et les crashs ;
  la CI possède une matrice bloquante `macos-14`/APFS + `ubuntu-24.04`/ext4. Le
  code est séparé entre orchestration/candidats (`generation-publication.mjs`),
  transaction durable (`generation-transaction.mjs`) et contrat de stockage
  (`publication-durability.mjs`) ; chaque module et suite reste sous 800 lignes,
  sans dérogation. **Seule action restante avant promotion M3 :** obtenir la
  première exécution verte de cette matrice externe après revue/indexation et
  push ; ne pas inventer ce résultat depuis le poste local.
- **PLAT-6 — fait** (2026-08-17), M, P0. Suite à OPS-19, `ci.yml` confirmé vert
  pour la première fois sur `main`
  (`https://github.com/ismaelkouda/cmz-platform/actions/runs/32046594949`,
  commit `24729f3`, 22m14s) — condition exacte posée par PLAT-1/PLAT-3/
  PLAT-4/PLAT-5F pour la promotion M3 (et, pour la matrice de preuve §7 de
  `generation-platform-capability-matrix.md`, les critères M4 « de cette seule
  tranche »). Vérifié avant de modifier la matrice, pas supposé : (1)
  `check:generator-platform` fait partie du job `guardrails`, bloquant en tête
  de `ci.yml`, donc un run global vert l'implique nécessairement ; (2)
  `check:publication-durability` est un job matriciel `fail-fast: false` avec
  les 2 profils `ubuntu-24.04`/ext4 et `macos-14`/APFS attendus par PLAT-5F,
  tous deux dans le même workflow ; (3) le seul `continue-on-error: true` du
  fichier concerne `sast` (Semgrep, rapport seul, documenté non bloquant depuis
  son ajout) — aucun risque de faux vert masqué sur les jobs pertinents ici.
  Mise à jour de
  [`generation-platform-capability-matrix.md`](./generation-platform-capability-matrix.md)
  : §7 (matrice de preuve, 5 lignes M2→M4, note datée), §5 (Angular/ReactJS
  M2→M4), §4 (8 capacités de la tranche `action-request`/`workflow-action`
  M2→M4, `Reprise après interruption` M2→M3 pour PLAT-5F spécifiquement), §9
  (état synthétique — reformulé pour distinguer la tranche prouvée, désormais
  M3/M4, de la maturité globale de la plateforme qui reste tirée vers le bas par
  `Presentation intent neutre` (M1), les sources non encore outillées (§3,
  M0–M1) et `Repair sous contraintes` (M2, non touché faute de critère de
  promotion explicite retrouvé). **Volontairement NON promu** :
  `Presentation intent neutre` et les sources `OpenAPI`/
  `Description textuelle`/`Tests runtime` (aucun changement de code les
  concernant dans ce lot) ; le claim « plateforme générique » du §6 (second
  domaine réel PLAT-4 encore ouvert, budget d'extensions non mesuré) ; PLAT-5
  qui visait déjà M4 sur un sous-ensemble distinct des 3 mutations
  d'authentification, non re-vérifié ici spécifiquement. **Limite explicite** :
  je n'ai pas ouvert le détail job-par-job du run GitHub Actions (pas d'accès
  réseau dans ce sandbox) — la déduction « run global vert ⇒ jobs pertinents
  verts » s'appuie sur la lecture statique de `ci.yml` (dépendances `needs:`,
  absence de `continue-on-error` sur les jobs concernés), pas sur une inspection
  visuelle de chaque job individuel. Si un doute apparaît sur un job précis, le
  vérifier directement dans l'interface GitHub avant de se fier à cette
  déduction pour une décision ultérieure.
- **PLAT-4bis** — **fait** (2026-08-18), XL, P0, alias
  `second domaine workflow-action, suite PLAT-6`. **Constat déclencheur** :
  PLAT-4/PLAT-6 ne prouvent la plateforme que sur un seul cas réel
  `workflow-action` (`requests-workflow.definition.json`, cas
  `requests-details`). Les 4 modules `workflow-action` du périmètre SEOS
  (`finalization`, `processing`, `report-states`, `requests`) sont déjà
  documentés comme family-dup entre eux (même forme métier, code dupliqué — voir
  la section family-dup plus haut dans ce fichier), donc aucun n'est un second
  domaine réellement indépendant. Décision : construire un second domaine
  **synthétique, hors legacy** (comme `support-request. definition.json` l'a
  déjà fait pour `action-request`), pour prouver la généricité du **core**, pas
  dépendre du périmètre SEOS existant — en ligne avec le recadrage utilisateur
  du 2026-08-18 : « le but est la composition qui construit n'importe quel type
  app… le legacy n'est qu'un exemple de point de départ parmi d'autres (Figma,
  Stitch, idée) ». **Découverte structurelle (bloquante, non anticipée)** : une
  définition `content-moderation-workflow.definition.json` écrite à la main
  (vocabulaire `claim`/`moderate`/`remove`/`export`, états
  `submitted/under-review/ published/removed`, strictement conforme au schéma
  JSON `workflow-action-definition.schema.json` — schéma qui n'impose aucun nom
  fixe sur `permissions`/`operations[].id`) est **rejetée par le compilateur**
  dès la validation :
  `permissions must be exactly take, qualify, reject, export`. Cause identifiée
  par lecture de `tools/generator-platform/core/ workflow-action-authoring.mjs`
  : `validateWorkflowActionDefinition` compare les
  `permissions`/`operations[].id`/`steps`/`rules` de la définition à des
  **constantes en dur** (`expectedPermissions`, `expectedSteps`,
  `expectedRules`) reprenant mot pour mot le vocabulaire
  `take`/`qualify`/`export` de `requests-workflow`. Vérifié que ce n'est pas
  isolé à ce seul fichier : `workflow-action-model.mjs` (lignes 157-159) exige
  littéralement les _ids_ `take`/`qualify`/`export` dans `operationIds.has(...)`
  ; `renderers/workflow-shared.mjs` (332 lignes) code ces mêmes noms dans les
  **types TypeScript générés**, les noms de méthodes de la classe engine émise
  et les appels de ports (`this.ports.call('take', ...)`) ;
  `core/workflow-runtime-oracle.mjs` construit ses événements de test avec
  `kind: 'take'`/`'qualify'`/ `'export'` en dur. **Conclusion** : le moteur
  `workflow-action` actuel n'est pas un moteur générique paramétrable par le
  vocabulaire déclaré dans la définition — c'est un template à un seul
  vocabulaire figé, où seuls `feature.id`/`feature.name`/`feature.description`
  et `state.statuses`/`state.qualification_statuses` sont réellement variables
  (prouvé par le test existant « la commande génère une fonctionnalité renommée
  », `workflow-action.test.mjs` lignes 202-294 — qui renomme `feature` mais
  garde `take`/`qualify`/`export` identiques). **Écart documentaire** : le
  schéma JSON et le guide utilisateur (`creer-un-workflow-action.md`, « le
  contrat actuellement supporté est volontairement borné ») laissent penser que
  seule la _topologie_ (take→qualify→export, un type de décision à 2 branches,
  un export à 2 branches) est figée — pas le vocabulaire lexical exact des
  permissions et des ids d'opération. Le claim implicite de généricité du core
  (ADR-0029 §6, PLAT-1 « sans chemin ni concept de framework dans l'IR canonique
  ») est donc plus étroit que ce qui a été communiqué : l'IR est neutre
  vis-à-vis d'Angular/ReactJS (prouvé), mais pas encore vis-à-vis du
  **vocabulaire métier** d'un second domaine `workflow-action`. **Baseline de
  non-régression établi avant toute modification du core** :
  `node --test tools/generator-platform/ workflow-action.test.mjs` → 10/10 tests
  verts (vérifié localement, exécution réelle possible dans ce sandbox — `node`
  et `node_modules` disponibles, contrairement à OPS-20 qui nécessitait
  `bun`/`nx`/legacy). **Décision actée (2026-08-18)** : généraliser le moteur
  (compilateur + IR + renderer + Oracle) pour accepter un vocabulaire
  d'opérations et de permissions arbitraire, en conservant les invariants
  structurels réels (exactement 3 rôles : une transition simple sans branche,
  une transition avec 2 branches accept/reject, un export avec 2 branches
  rows/no-rows), plutôt que de redimensionner la preuve au vocabulaire existant
  ou de s'arrêter au seul constat. Séquencement retenu (principe big tech :
  jamais de refonte XL sans checkpoint écrit avant, jamais un refactor
  multi-fichiers sans garde-fou de non-régression à chaque étape) : ce constat
  d'abord (fait, checkpoint non-réversible), puis généralisation par sous-étape
  avec le test suite existant comme garde-fou après chaque fichier touché, puis
  seulement alors le second domaine `content-moderation-workflow` comme preuve
  d'acceptation. **Fichier source déjà écrit, en attente du moteur généralisé**
  :
  `tools/generator-platform/sources/ content-moderation-workflow.definition.json`.
  **Généralisation exécutée et vérifiée (2026-08-18) — 4 fichiers, un à la fois,
  baseline 10/10 revérifié après chacun.** (1)
  `core/workflow-action-authoring.mjs` : `validateWorkflowActionDefinition`
  détecte désormais les 3 rôles structurels (`entry`/`decision`/`export`) par
  forme (`kind`/`topology`/`branches.length`/`to === 'branch'`) au lieu de
  comparer aux ids littéraux `take`/`qualify`/`export` ; les `steps`/`rules`
  attendus restent indexés par rôle, pas par nom — la seule exception est
  `entry` dont les 2 premiers steps portent légitimement le nom de l'opération
  (`external_call:{id}`, `notify:{id}`, motif documenté en commentaire). (2)
  `core/workflow-action-model.mjs` : les 3 assertions littérales
  (`pending`/`in-progress` dans `state.statuses`, `pending` dans
  `qualification_statuses`, `operationIds.has('take'/'qualify'/'export')`)
  retirées — remplacées par une exigence de forme (au moins 2 statuts de chaque
  catégorie) ; la présence des 3 rôles est déjà garantie en amont par (1), qui
  s'exécute toujours avant dans `compileWorkflowActionDefinition`. (3)
  `renderers/workflow-shared.mjs` (le plus sensible — génère littéralement le
  code TypeScript émis, pas seulement une validation) : types, noms de méthodes
  de la classe `WorkflowActionEngine` et littéraux
  `command.kind`/`ports.call(...)` dérivés de `operation.id` réel via
  `camelCase()` (déjà présent dans `renderers/shared.mjs`), au lieu d'être codés
  en dur. Un piège identifié et corrigé pendant l'implémentation : nommer la
  méthode export directement `camelCase(exportOperation.id)` produirait
  `exportExport` (collision id/rôle) — nommage
  `camelCase(\`${id}-list\`)`retenu, qui reproduit exactement l'ancien nom historique`exportList`pour`requests-workflow`(donc hash du manifest golden`manifests/angular-workflow.manifest.json`inchangé, pas de régénération nécessaire — vérifié, pas supposé). **Limite explicite non levée** (décision actée avant de coder, voir plus haut) :`QualificationEditFields`/`validateEditFields`restent des champs de formulaire fixes du domaine`requests`(latitude/longitude/ placePhoto…) — un domaine qui n'utilise pas`approvalType:
  'edit'`ou`'callback'`ne les déclenche jamais, mais étendre le schéma pour des champs de formulaire arbitraires est un chantier séparé, non engagé. (4)`core/workflow-runtime-oracle.mjs`:`assertWorkflowOracle`prend désormais un second paramètre`model`obligatoire et dérive`entry`/ `decision`/`export`/leurs statuts/permissions depuis ce modèle au lieu de littéraux `pending`/`in-progress`/`approved`/`rejected`/`take`/ `qualify`/`reject`. **Défaut de conception intercepté et corrigé avant commit** : le premier essai passait le modèle *muté* à l'Oracle dans le test de mutation existant (`workflow-action.test.mjs`, « une mutation du graphe... ») — l'Oracle dérivait alors ses propres attentes depuis le modèle déjà muté, donc ne pouvait structurellement plus jamais détecter aucune mutation (cohérence toujours vraie par construction). Corrigé : l'Oracle compare le code généré depuis le modèle *muté* contre les attentes du modèle *original* — c'est cette divergence, pas une tautologie, qui doit être détectée. Trois autres appelants non couverts par le test suite initial découverts et corrigés dans la foulée (signature `assertWorkflowOracle(fn)`à un seul argument aurait planté sur`model.operations`undefined) :`after-success-extension.test.mjs`et`workflow-action-mutations.test.mjs`— ce dernier particulièrement important : sans le fix, ses 12 tests passaient déjà, mais **par un faux positif dangereux** (l'exception de`resolveRoles(undefined)`satisfaisait`assert.rejects`même sans qu'aucune mutation ne soit jamais réellement exercée par l'Oracle) — aurait laissé les 5 mutants du fichier « survivre » silencieusement à toute vraie régression future du moteur. **Preuve finale (script`tools/generator-platform/plat4bis-verify.mjs`, ad hoc, sort à trancher — garder comme fixture de régression ou retirer après ce constat) exécutée avec succès sur `content-moderation-workflow.definition.json`** : (1) compilation de la définition (domaine `content-moderation-workflow`, vocabulaire `claim`/`moderate`/`remove`/`export`, états `submitted/under-review/
  published/removed`, entièrement distinct de `requests-workflow`) ; (2) génération Angular + ReactJS, type-check strict des deux arbres réussi (`typecheckGenerated`, compilateur TypeScript réel, pas une approximation) ; (3) Oracle runtime complet passé sur les deux cibles (permission refusée, garde d'état invalide, branche accept avec champs de callback, branche reject, callback asynchrone de l'export avec timing réel vérifié, cas rows-found/no-rows/erreur réseau) ; (4) mutation du graphe (`claim.to`changé) détectée sur les deux cibles, symétrique au test de mutation existant sur`requests-workflow`. **Baseline `requests-workflow`reverifié intact après tout le chantier** :`node
  --test workflow-action.test.mjs workflow-action-mutations.test.mjs
  after-success-extension.test.mjs
  renderers.test.mjs`→ 30/30 tests verts (10+12+2+8 — chiffre exact reconstitué depuis les runs individuels, pas un seul run combiné à cause d'un timeout de la commande shell sur la suite complète du dossier`generator-platform`, non liée à ce chantier). **Décision actée (2026-08-18)** : intégrer la preuve comme fixture de non-régression permanente plutôt que la garder en script ad hoc — symétrique à `requests-workflow.definition.json`, cohérent avec l'objectif ADR-0029 (le second domaine devient une garantie automatique que toute future modification du moteur qui casserait la généricité est détectée, pas un constat ponctuel jetable). Exécuté : `plat4bis-verify.mjs`réécrit en fichier`node:test`standard (2 tests — compilation+génération+type-check strict+Oracle complet sur les deux cibles ; détection de mutation sur`claim.to`sur les deux cibles), renommé`content-moderation-workflow.test.mjs`pour être ramassé automatiquement par le glob`tools/generator-platform/_.test.mjs`déjà utilisé par`check:generator-platform:core` (`package.json`) — aucune modification de script nécessaire, l'intégration à la gate CI est immédiate. Vérifié isolément : 2/2 vert. **Trou de vérification précédent fermé** : le run combiné complet du dossier (`node
  --test
  tools/generator-platform/_.test.mjs`, ~22 fichiers, budget élargi à 580s au lieu du défaut 120s qui avait provoqué un timeout précédemment) a été exécuté en entier dans cette session → **161/161 tests verts, exit 0**, aucune régression sur les ~20 fichiers non exécutés précédemment (`action-request-_`, `behavior-graph-_`, `presentation-flow-_`, `composition-instance-_`…). PLAT-4bis est donc clos avec une vérification locale complète, sans reste conditionné à un run CI distant — la confirmation CI réelle reste une bonne pratique de clôture mais n'est plus bloquante pour affirmer que le moteur `workflow-action` est génériquement paramétrable par le vocabulaire déclaré dans la définition. **Correction post-CI (2026-08-18)** : le run CI réel (`check:generator-
  platform:angular`) a révélé un 4ᵉ appelant de `assertWorkflowOracle`non détecté par la vérification locale —`tools/generator-platform/
  stack-tests/angular/workflow-action.spec.ts`, qui compile et exécute le code généré contre un **vrai** `TestBed` Angular (`tsc`strict +`vitest`). Ce fichier appelait encore l'ancienne signature à un seul argument (`assertWorkflowOracle(fn)`), cassée par la généralisation de l'Oracle — erreur `Cannot
  read properties of undefined (reading
  'operations')`. **Cause du angle mort** : les `stack-tests/`ne sont exécutables qu'avec`bun`/une compilation Angular réelle (`check:generator-platform:angular`/`:reactjs`), indisponibles dans ce sandbox (`node`/`node_modules`seuls) — le run local 161/161 couvrait uniquement`check:generator-platform:core` (`node
  --test`), pas les deux autres sous-commandes de `check:generator-platform`. Le pendant ReactJS (`stack-tests/reactjs/workflow-action.spec.ts`) n'appelle pas `assertWorkflowOracle`(assertions manuelles indépendantes) donc n'était pas affecté. Corrigé : le spec Angular récupère désormais`computeWorkflowTargets().model`(le modèle par défaut`requests-workflow`, celui utilisé par `prepare-stack-
  tests.mjs` pour générer le code sous test) et le passe en second argument. **Leçon retenue** : la vérification locale de ce sandbox (`node
  --test`) ne couvre pas la totalité de la gate CI `check:generator-platform` — seule la CI réelle ferme cette classe de régression pour de bon ; ne pas déclarer un chantier « clos sans reste » sur la seule base d'un run local partiel de la commande composite. **Clôture CI confirmée (2026-08-18)** : run [`32136111520`](https://github.com/ismaelkouda/cmz-platform/actions/runs/32136111520/job/95707805436) vert après le correctif — `check:generator-platform` complet (`:core`+`:angular`+`:reactjs`, donc y compris la compilation et l'exécution réelles contre Angular via `TestBed`/`tsc
  --strict`) passe sur le commit `f73d5fa`. PLAT-4bis est maintenant clos avec la CI réelle comme preuve finale, pas seulement la vérification locale partielle — cohérent avec la leçon retenue ci-dessus. **Documentation de suivi resynchronisée (2026-08-18)** : détecté par relecture que `generation-platform-capability-matrix.md`(§4, §9),`validation-runtime-workflow-action.md`(avis Principal Engineer) et`conception-compositions-evolutives-patterns-memorises.md`(étape H) affirmaient encore « second domaine`workflow-action`réel encore ouvert » après la clôture réelle de PLAT-4bis — même classe de risque que les incidents T13-14/T13-16/T13-17 (documentation qui diverge du code réel), ici sur un claim de maturité plutôt qu'un script CI. Corrigé aux 3 endroits : le gap est fermé, référencé à PLAT-4bis et à la CI verte`32136111520`. **Nouveau gap distinct rendu visible par cette correction** : le claim « plateforme générique » (§6 de la matrice) exige aussi un « budget d'extensions hors modèle mesuré et non masqué par `Custom`
  » — cette mesure n'a jamais été produite dans ce dépôt, sur aucune tranche. Ce
  n'est pas un gap créé par PLAT-4bis, c'était déjà vrai avant, mais il restait
  masqué derrière le gap « second domaine » plus visible. Annoté dans la matrice
  (§9), pas encore budgété ni traité — décision de portée/méthode à trancher
  séparément avant d'engager le travail.
- **PLAT-4ter** — **décision actée : différé, non couvert par choix documenté**
  (2026-08-18), L/XL, P1, alias `topologie workflow-action, suite PLAT-4bis`.
  **Constat déclencheur** : recadrage utilisateur — reconstituer tout le legacy
  ou répéter un cas déjà couvert n'apporte rien ; la vraie preuve de généricité
  vient de challenger le moteur sur des cas **structurellement différents**, pas
  seulement un vocabulaire différent. PLAT-4bis a généralisé le vocabulaire
  (noms d'opérations/permissions/états), jamais la **topologie** (nombre et
  enchaînement des rôles structurels). Investigation menée avant tout code
  (lecture des 3 fichiers concernés, pas de supposition) :
  `core/workflow-action-model.mjs` (IR) est déjà générique, aucune contrainte de
  nombre de rôles. `core/workflow-action-authoring.mjs` (validateur) est rigide
  mais localisé : `operations.length === 3` en dur, changement mécanique et à
  faible risque si engagé. `renderers/workflow-shared.mjs` (codegen) et
  `core/workflow-runtime-oracle.mjs` (Oracle) sont le vrai point dur : gabarits
  TypeScript à emplacements fixes (une méthode `decisionMethod` unique câblée en
  dur dans un template littéral de ~200 lignes, pas une boucle sur un tableau de
  décisions) — généraliser à N décisions enchaînées est une réécriture du cœur
  du générateur de code, d'ampleur comparable à PLAT-4bis entier, pas une
  extension additive. Mémo produit avant tout engagement de code, dans le
  respect de la doctrine `backlog-llm.md` (« ces tâches ne doivent jamais
  aboutir à une décision prise par l'agent ») et du principe déjà appliqué à
  PLAT-4bis (« jamais de refonte XL sans checkpoint écrit avant ») :
  [`memo-topologie-workflow-action.md`](./memo-topologie-workflow-action.md), 3
  options présentées sans recommandation (généralisation complète à N décisions
  arbitraires, généralisation bornée à un 4ᵉ rôle nommé fixe, documentation de
  la limite sans coder maintenant). **Décision (2026-08-18, arbitrée avec le
  mandat « rigueur stricte, peu importe le temps »)** : Option C retenue — ne
  pas généraliser maintenant. Vérification factuelle avant de trancher : les 3
  définitions `workflow-action` existantes (`requests-workflow`,
  `content-moderation-workflow`, et les 4 modules SEOS family-dup
  `finalization`/`processing`/`report-states`/`requests`, déjà documentés comme
  même forme métier en §1.1) ont chacune exactement 1 décision — vérifié par
  grep sur les `.definition.json` réels (`"kind": "transition"` × 2,
  `"to": "branch"` × 1 dans chacun), pas supposé. Aucun cas réel, legacy ou
  synthétique, n'exige aujourd'hui une chaîne de décisions enchaînées dans ce
  dépôt. Raisonnement retenu : « rigueur stricte » ne signifie pas « construire
  la généralisation la plus ambitieuse possible » — ADR-0029 (§ Décision) pose
  explicitement « une source ou une cible n'est annoncée comme supportée
  qu'après satisfaction des gates » et le §6 exige la preuve avant l'extension,
  jamais l'inverse. Réécrire ~600 lignes du cœur du générateur (renderer +
  Oracle) pour un besoin non observé, avec un risque de régression réel sur
  `requests-workflow` (production) et `content-moderation-workflow` (fixture de
  non-régression déjà close), est de la sur-ingénierie spéculative — le
  contraire de la rigueur exigée, même si l'effort disponible n'est pas la
  contrainte. Documenté dans `generation-platform-capability-matrix.md` avec une
  condition de sortie explicite : rouvrir dès qu'une définition réelle exige
  factuellement plus d'une décision, pas avant. Aucune ligne de moteur modifiée.
- **PLAT-4quater** — **fait** (2026-08-18), M, P1, alias
  `budget d'extensions hors modèle, suite PLAT-4ter`. Le claim « plateforme
  générique » (§6 de `generation-platform-capability-matrix.md`) exige un «
  budget d'extensions hors modèle mesuré et non masqué par `Custom` », jamais
  produit dans ce dépôt. Inventaire exhaustif mené sur
  `tools/generator-platform/renderers/*.mjs` (les deux familles `action-request`
  et `workflow-action`), avec deux catégories exclues explicitement du compte
  pour ne pas le gonfler artificiellement : le slot `after-success` (PLAT-5C,
  typé, préservation garantie par hash) est de la composition contractuelle
  prouvée, pas un échappatoire ; le verbe `Custom` d'ADR-0027 est un mécanisme
  distinct (noyau de patterns Nx, structure de fichiers), hors périmètre du
  moteur IR/renderer visé ici. **Résultat : 1 seul échappatoire réel trouvé dans
  tout le moteur** — `QualificationEditFields` (`renderers/workflow-shared.mjs`,
  lignes 103-112 et 248-258), 8 champs métier fixes codés en dur, sans
  contrepartie dans `workflow-action-definition.schema.json`, déjà documentés en
  commentaire depuis PLAT-4bis mais jamais comptés dans un budget global. Aucun
  cas trouvé côté `action-request`
  (`angular-nx-renderer.mjs`/`react-typescript-renderer.mjs`) : tous les champs
  émis sont dérivés du modèle par interpolation, aucun littéral métier.
  **Décision sur la méthode de comptage** : liste nommée, pas de détecteur AST
  automatique — distinguer un champ métier fixe hors contrat d'un type
  d'infrastructure du moteur (`WorkflowContext`/`WorkflowPorts`, légitimement
  génériques) n'est pas un simple pattern syntaxique, et instrumenter un
  détecteur pour valider un budget à une seule entrée aurait été la même erreur
  que généraliser le moteur pour un besoin non observé (même principe que
  PLAT-4ter) — de l'instrumentation spéculative, pas de la rigueur. Documenté
  dans `generation-platform-capability-matrix.md` §4/§9 : toute future extension
  hors modèle découverte doit être ajoutée à cette liste au moment de son
  introduction, pas déduite après coup. **Le claim § 6 reste non rempli** — un
  budget mesuré à 1 n'est pas un budget nul, et le gap distinct « second domaine
  réel pour `action-request` » reste ouvert séparément.
- **PLAT-4bis-AR** — **fait** (2026-08-18), L, P1, alias
  `second domaine action-request indépendant, suite PLAT-4quater`. **Constat
  déclencheur** : après la fermeture du gap topologique `workflow-action`
  (PLAT-4ter, différé faute de cas réel) et la mesure du budget d'extensions
  (PLAT-4quater), il restait un seul point ouvert du claim « plateforme
  générique » (§6) : `action-request` n'a jamais eu de second domaine réel
  construit spécifiquement pour prouver sa généricité au sens strict —
  `support`/`authentication` partagent déjà la même forme d'exécution (documenté
  dans `generation-platform-capability-matrix.md` §4 depuis PLAT-4bis).
  **Investigation menée avant tout code** (même discipline que PLAT-4bis) :
  contrairement à `workflow-action-authoring.mjs` (gabarit à 3 rôles fixes avant
  PLAT-4bis), `action-request-authoring.mjs` n'a jamais eu de contrainte de
  nombre d'opérations ni de rôle nommé — `operations` est un tableau libre, et
  `renderers/angular-nx-renderer.mjs` boucle déjà sur
  `semantic.operations.map(...)` (une méthode par opération, nombre arbitraire).
  Preuve empirique déjà présente avant ce chantier : `authentication` (3
  opérations) et `support` (1 opération) coexistent sans aucune adaptation de
  code. **Le gap n'était donc pas structurel mais de preuve** : jamais testé sur
  un axe autre que le nombre d'opérations et le vocabulaire. Axe retenu
  (recommandation acceptée) : variation des effets/contraintes, pas juste un 3ᵉ
  cas qui ressemble aux deux premiers. **3 défauts réels de généricité trouvés
  et corrigés en construisant le second domaine** (aucun fabriqué a priori,
  chacun découvert en tentant réellement de compiler/générer/type-checker une
  définition différente, même méthode que PLAT-4bis) : (1) `effect.kind` était
  un `enum` **fermé** à 4 valeurs (`external_call`, `establish_session`,
  `request_recovery`, `reset_credential`) dans **2 schémas distincts**
  (`action-request-definition.schema.json` ET `semantic-model.schema.json`, la
  seconde duplication n'était pas anticipée) — vérifié dans le code (pas
  supposé) que seul `establish_session` a jamais un comportement réel
  (`action-request-authoring.mjs`, exige `user`+`token` en sortie ;
  `angular-nx-renderer.mjs`, déclenche la persistance de session) ;
  `request_recovery`/`reset_credential` n'étaient lus nulle part — du
  vocabulaire `authentication` figé sans raison fonctionnelle. Élargi aux deux
  schémas vers `$ref: "#/$defs/id"` (même pattern que `operation.id`),
  `external_call` (requis structurellement) et `establish_session` (comportement
  optionnel réservé) restant les seuls noms porteurs de sens. (2) Le renderer
  (`renderers/shared.mjs`, `typeName`) ne mappait que 5 des 8 primitives
  déclarées valides par le validateur (`action-request-authoring.mjs`,
  `primitiveNames`) — `date`/`datetime`/ `uuid` absents, jamais exercés par
  `authentication`/`support` (aucun champ `required` de ces deux définitions
  n'utilise un type autre que `string`, vérifié par script). Ajoutés, mappés
  vers `string` (aucun type wire natif TypeScript pour ces primitives). (3)
  `renderRequiredCheck` (nouveau, extrait de `renderValidation`) : la contrainte
  `required` générait `typeof value.champ === 'string' && value.champ.trim()...`
  **quel que soit le type déclaré du champ** — vrai seulement parce que les 10
  champs `required` existants dans `authentication`/`support` sont tous des
  `string` (vérifié exhaustivement). Un champ `required` d'un autre type
  primitif (`integer` dans le nouveau domaine) fait dégénérer l'intersection
  TypeScript en `never` dans le bloc du garde, cassant le type-check strict
  (`Property 'trim' does not exist on type 'never'`). Corrigé : la contrainte
  required est désormais dérivée du type réel du champ (retrouvé dans
  `semantic.types`), avec une vérification `undefined`/`null` pour tout type
  non-`string`. **Second domaine retenu : `inventory-adjustment`**
  (`tools/generator-platform/sources/inventory-adjustment.definition.json`),
  synthétique et hors legacy comme `support-request` l'a déjà fait pour
  `action-request` — 2 opérations (`adjust-stock`, `reconcile-count`, ni 1 comme
  `support` ni 3 comme `authentication`), `access.mode: authorized` comme mode
  natif de la définition source (pas une mutation en mémoire d'un cas `public`/
  `authenticated` existant, contrairement au test `support` déjà en place),
  effet métier personnalisé `stock_mutation`, contrainte `equals` croisée sur
  des champs `integer` (jamais vu — `reset-password` avait déjà `equals` mais
  sur des `string`), type `uuid`. Fixture de non-régression permanente :
  `tools/generator-platform/inventory-adjustment-authoring. test.mjs` (8 tests —
  compilation/schéma, absence de fuite de vocabulaire
  `authentication`/`support`, rendu correct des 3 primitives ajoutées,
  contrainte required non dégénérée, exécution Angular nominale avec
  `authorized` natif et `equals` croisé, permission runtime sur les 2
  opérations, **mutation de la contrainte `equals` qui change les deux arbres
  générés et fait disparaître le check de la validation générée** — preuve de
  détection de régression, pas seulement de compilation/exécution nominale),
  ramassé automatiquement par le glob `tools/generator-platform/*.test.mjs` déjà
  utilisé par `check:generator-platform:core` (`package.json`) — aucune
  modification de script nécessaire, `check:ci-wiring` revérifié vert.
  **Baseline de non-régression vérifiée à chaque étape** (même discipline que
  PLAT-4bis) : `action-request-authoring.test.mjs` +
  `action-request-mutations.test.mjs` + `action-request-runtime.test.mjs`
  (16/16) revérifiés verts après chacun des 3 correctifs de généricité ; suite
  complète `tools/generator-platform/*.test.mjs` (169/169, dont les 8 nouveaux)
  verte en fin de chantier — aucune régression sur
  `authentication`/`support`/`workflow-action`/ `content-moderation-workflow`.
  `eslint --max-warnings=0` et `prettier --check` propres. **Le claim «
  plateforme générique » (§6) n'a donc plus de gap connu et non traité** — les 3
  points restés ouverts après PLAT-4bis (second domaine `workflow-action`,
  budget d'extensions, second domaine `action-request`) sont chacun soit fermés
  (PLAT-4bis, PLAT-4bis-AR), soit mesurés et documentés comme différés par choix
  explicite (PLAT-4ter, PLAT-4quater) — aucun laissé simplement « non mesuré »
  ou « non su ».
- **PLAT-7** — **fait** (2026-08-19), L, P1, extension au sens ADR-0029 (preuve
  avant extension, pas un cas fermé de la liste `action-request`/
  `workflow-action`). **Déclencheur** : un vrai endpoint backend fourni par
  l'utilisateur (`/auth/v1.0/backoffice/`) enveloppe systématiquement sa réponse
  HTTP dans `{error, message, data}` (succès) ou
  `{error: true, statusCode, message}` (échec applicatif) — forme incompatible
  avec le client HTTP généré, qui typait jusqu'ici la sortie à plat
  (`this.http.post<Output>`). L'utilisateur a explicitement mandaté que
  l'adapter/générateur supporte nativement ce format (« j'exige que l'adapter
  prennent le format que je tes fourni »), puis a redirigé vers l'étude de son
  propre code legacy avant toute conception (« regarde mon travail effectué au
  niveau du legacy, ne reproduis pas la meme erreur »). **Pattern legacy
  retrouvé et vérifié dans le code réel** (pas supposé) :
  `libs/shared/data/src/lib/dtos/simple-response.dto.ts`
  (`SimpleResponseDto<T> = {error, message, data}`) +
  `libs/shared/data/src/lib/utils/unwrap-response.util.ts` (`unwrapResponse` —
  `error:true` ⇒ `ServerResponseError`, `data` absent ⇒ `UnknownError`, sinon
  `data`) ; 509 usages dans le dépôt réel. Design retenu côté générateur
  (calqué, pas réinventé) : nouveau champ optionnel `http.response_envelope`
  (`"none"` défaut | `"simple"`), le déballage s'exécute directement dans le
  client HTTP généré (`renderClient`, point le plus proche du point d'exécution
  réel de `unwrapResponse` côté legacy — le mapper/repository juste après
  l'appel réseau), pas dans une couche « mapper » séparée que le générateur n'a
  pas comme concept. Sur choix explicite de l'utilisateur (contre ma
  recommandation initiale), `statusCode` est modélisé dans le type d'erreur
  généré malgré la duplication avec le statut de transport HTTP réel. **9
  fichiers touchés**, vérifiés incrémentalement (même discipline que
  PLAT-4bis/PLAT-4bis-AR — un fichier, re-test, fichier suivant) : (1)
  `schemas/action-request-definition.schema.json` — `response_envelope` en
  `enum` optionnel sur `http`. (2) `schemas/semantic-model.schema.json` —
  `response_envelope` **requis** sur `integration` (le compilateur applique le
  défaut ; la forme canonique de l'IR reste explicite, sans valeur implicite).
  (3) `core/action-request-authoring.mjs` — applique le défaut `?? 'none'`. (4)
  `core/action-request-model.mjs` — **second chemin de compilation dupliqué, non
  anticipé**, découvert seulement parce que `adapters.test.mjs` exerce
  l'équivalence legacy/structured ; construit son propre objet `integrations`
  indépendamment de (3), même correctif requis. (5) `renderers/shared.mjs` —
  nouveau `renderResponseEnvelopeContract()` : interface `ResponseEnvelope<T>`,
  `ResponseEnvelopeError` (avec `statusCode` optionnel),
  `ResponseEnvelopeIntegrityError`, fonction `unwrapResponseEnvelope<T>()` —
  calqués terme à terme sur `unwrapResponse` legacy. (6)
  `renderers/angular-nx-renderer.mjs` — `renderClient` type la requête HTTP sur
  `ResponseEnvelope<Output>` et pipe `map(unwrapResponseEnvelope)` quand
  l'intégration le demande ; le contrat n'est émis dans le fichier généré que si
  au moins une opération l'utilise (même pattern d'inclusion conditionnelle que
  `hasSessionEffect`). (7) `renderers/react-typescript-renderer.mjs` — même
  changement sur la méthode privée `request<T>()`. **Preuve runtime, pas
  seulement compilation** : option retenue après question explicite à
  l'utilisateur (qui a choisi de faire porter la preuve par le domaine réel
  `authentication` plutôt que par un domaine synthétique séparé) — bascule des 3
  intégrations `authentication` (`login`/`forgot-password`/`reset-password`) sur
  `response_envelope: "simple"` dans la fixture golden, oracle runtime
  (`oracles/action-request-runtime-oracle.mjs`) étendu avec 2 nouveaux cas
  exécutés réellement (pas juste compilés) sur Angular ET React : succès avec
  déballage (`data.user`/`data.token` imbriqués, calqués sur la simulation
  statique fournie par l'utilisateur), erreur applicative
  (`error: true, statusCode: 400` ⇒ rejette avec le message de l'enveloppe),
  erreur d'intégrité (`data` absent malgré `error: false` ⇒ rejette comme
  `ResponseEnvelopeIntegrityError`). **Conflit réel découvert en cours de route,
  résolu par harmonisation plutôt que contournement** (sur instruction explicite
  « harmonise tout, meme principe big tech ») : basculer la fixture
  `authentication` sur `"simple"` faisait diverger `adapters.test.mjs`, qui
  recompile l'IR depuis le vrai code source Angular
  (`libs/authentication/data/src/lib/sources/{login,forgot-password, reset-password}.api.ts`
  via `adapters/legacy-typescript-adapter.mjs`) — le legacy adapter n'avait
  jamais eu la notion de `response_envelope` et produisait toujours `"none"`.
  Vérification factuelle du code de production réel (pas supposée) : les 3
  `*-response-api.dto.ts` d'`authentication` étaient **déjà** des alias
  `SimpleResponseDto<...>`, et les 3 mappers de réponse étendaient déjà
  `SimpleResponseMapper` (qui appelle déjà `unwrapResponse` en interne) — le
  pipeline legacy réel est déjà correctement enveloppé de bout en bout ; seul
  l'adapter ne le détectait pas. Corrigé à la racine, pas contourné :
  `adaptLegacyTypescript` charge désormais le fichier
  `{operation}-response-api.dto.ts` de chaque opération et une nouvelle fonction
  `extractResponseEnvelope` vérifie structurellement (AST, pas nom de fichier ni
  de type) que l'alias exporté est bien `SimpleResponseDto<...>` ou
  `MessageResponseDto` avant de produire `response_envelope: "simple"` —
  fail-closed sur toute forme non reconnue. `core/action-request-model.mjs`
  (`validateObservation`) et `sources/action-request.spec.json` (second adapter
  structuré, qui doit produire une observation identique au premier par
  construction) mis à jour en cohérence. Nombre de sources d'évidence legacy
  passé de 15 à 18 (3 nouveaux fichiers DTO de réponse comme preuve), assertion
  figée dans `adapters.test.mjs` mise à jour en conséquence — pas de valeur
  masquée. **2 fichiers stack-test vitest dupliquaient le même mock
  non-enveloppé** que l'oracle (`stack-tests/angular/action-request.spec.ts`,
  `stack-tests/reactjs/action-request.spec.ts`) — alignés sur
  `envelopedLoginResult`/`envelopedMessageResult`, même correctif que l'oracle.
  **Baseline finale vérifiée à chaque étape puis en bout de chantier** : suite
  complète `tools/generator-platform/*.test.mjs` (171/171, 169 + 2 nouveaux cas
  d'enveloppe), `validate-ir.mjs`, `check-adapters.mjs` (legacy/structured
  convergent, `evidence legacy=18/structured=2`), `render-targets.mjs`,
  `workflow-targets.mjs`, stack-tests Angular (22/22, `tsc --strictTemplates`
  propre) et ReactJS (22/22) tous verts — zéro régression sur
  `authentication`/`support`/
  `inventory-adjustment`/`workflow-action`/`content-moderation-workflow`. Golden
  fixtures (`fixtures/action-request.semantic.json`,
  `manifests/{angular-nx,react-typescript}.manifest.json`) régénérées par edits
  chirurgicaux (pas de régénération JSON.stringify large qui ré-emballe le
  formatage — leçon retenue de PLAT-4bis-AR) pour garder les diffs minimaux et
  revuables.
- **OPS-21** — **fait** (2026-08-19), S, P0. Après le push de PLAT-7 (commit
  `2f6f327`), le job CI `publication-durability (macos-apfs)` a échoué avec
  `unsupported filesystem darwin:25` — sans rapport avec PLAT-7, aucun fichier
  touché par ce chantier n'était en cause. **Cause racine** :
  `contracts/publication-durability.contract.json` fige `statfs_type: 26` pour
  le profil `macos-apfs` (runner `macos-14`), valeur enregistrée une seule fois
  lors de PLAT-5K (2026-08-16, commit `f92c6a6`) et jamais revérifiée depuis ;
  le runner `macos-14` de GitHub Actions a visiblement changé de version d'image
  entre-temps, faisant passer la valeur `statfs` réelle d'APFS de 26 à 25 — un
  détail d'implémentation macOS qui n'était pas garanti stable, pas une
  régression du dépôt. **Corrigé en ajoutant un fait, pas en affaiblissant une
  garde** (option choisie explicitement par l'utilisateur après explication en
  langage simple, sur 3 options proposées) : nouveau profil
  `{id: "macos-apfs-25", platform: "darwin", statfs_type: 25, ci_runner: "macos-14"}`
  ajouté à `filesystem_profiles` sans retirer l'entrée `26` —
  `assertSupportedPublicationFilesystem` (`core/publication-durability.mjs`)
  reste fail-closed sur toute valeur `statfs_type` non recensée, elle connaît
  simplement deux valeurs APFS vérifiées au lieu d'une. La liste figée des ids
  (`core/publication-durability.mjs` ligne ~178,
  `publication-durability.test.mjs`) mise à jour en conséquence. **Second
  correctif nécessaire, découvert en retraçant le chemin CI réel** : le workflow
  (`ci.yml`) forçait `CMZ_PUBLICATION_PROFILE: macos-apfs`, donc même après
  l'ajout du nouveau profil au contrat, le job macOS aurait échoué sur
  `expected profile macos-apfs, detected macos-apfs-25` — épingler un id de
  profil précis dans le workflow recrée exactement le problème qu'on vient de
  corriger dès que GitHub fait à nouveau évoluer l'image. Corrigé par un
  paramètre plus adapté à ce qu'on veut réellement garantir : nouveau
  `expectedPlatform` dans `assertSupportedPublicationFilesystem` (accepte
  n'importe quel profil connu de la plateforme demandée, sans figer la valeur
  `statfs_type` exacte), exposé via `--platform`/`CMZ_PUBLICATION_PLATFORM` dans
  `check-publication-durability.mjs`, câblé dans `ci.yml` pour les deux jobs de
  la matrice (`linux`/`darwin`) à la place de l'ancien
  `CMZ_PUBLICATION_PROFILE`. `expectedProfileId` reste disponible pour qui a
  besoin d'être strict sur un id précis. Revérifié :
  `publication-durability .test.mjs` + `generation-transaction.test.mjs`
  (15/15), rejeu exact de la commande CI
  (`CMZ_PUBLICATION_PLATFORM=linux node check-publication-durability.mjs`) vert,
  `eslint --max-warnings=0` et `prettier --check` propres sur tous les fichiers
  touchés.
- **OPS-22** — **fait** (2026-08-19), M, P0. Après OPS-21, un run CI déclenché
  par une PR Dependabot (`ci(deps): bump actions/checkout from 4 to 7`) échouait
  systématiquement sur 3 jobs (`oracle`, `e2e-smoke`, `corpus`) avec
  `NX Cloud: Workspace is unable to be authorized... Invalid Credentials`.
  **Investigation avant correctif** (pas de patch au cas par cas) : le token
  fonctionne correctement sur les pushes normaux de l'utilisateur (vérifié en
  comparant les runs) — GitHub n'expose simplement jamais les secrets du dépôt
  aux workflows déclenchés par `dependabot[bot]`, protection standard
  anti-exfiltration, indépendante du contenu de la branche cible. **Cause racine
  plus profonde que Dependabot lui-même** : Nx Cloud avait été activé par un
  générateur automatique (`nx generate ci-workflow`, commit `027fc51`,
  2026-08-06), pas par un besoin métier mesuré — son gain de cache réel n'a
  jamais été chiffré dans ce dépôt. Le runbook d'origine (G-7,
  `etat-du-socle.md`) supposait explicitement qu'un token manquant ne produirait
  que « du bruit 401, pas un gate CI » ; ce n'est plus vrai avec la version
  actuelle de Nx (23.1.0) — sans token, `nx` refuse totalement d'exécuter la
  commande (`Exiting run`) au lieu de dégrader vers le cache local seul, y
  compris sur `corpus-full.yml` où ce même symptôme avait déjà été noté une fois
  (OPS-14, 2026-08-17) sans être généralisé. **Décision (option choisie
  explicitement par l'utilisateur, avec le raisonnement explicité)** : ne pas
  désactiver Nx Cloud (son claim reste actif, sa valeur sur les pushes normaux
  n'est pas mise en cause) et ne pas traiter Dependabot comme un cas spécial —
  poser une règle générale, robuste à tout futur contexte sans secret : si
  `NX_CLOUD_ACCESS_TOKEN` est vide, forcer `NX_NO_CLOUD=true` (variable Nx
  officielle — désactive uniquement le cache **distant**, le cache local reste
  actif). Implémenté par une seule expression au niveau `env:` racine de
  `ci.yml`
  (`NX_NO_CLOUD: ${{ secrets.NX_CLOUD_ACCESS_TOKEN == '' && 'true' || 'false' }}`),
  héritée par tous les jobs sans duplication. Vérifié que `corpus-full.yml` et
  `nightly-integration.yml` (les deux autres workflows appelant `nx`) ne sont
  déclenchés que par `push main`/`schedule`/ `workflow_dispatch`, jamais par
  `pull_request` — non exposés au **vecteur Dependabot** spécifiquement, non
  modifiés à ce stade. YAML des 3 workflows validé
  (`python3 -c "import yaml..."`, aucune erreur de syntaxe). **Limite de ce
  raisonnement révélée par OPS-23 ci-dessous** : « pas exposé à Dependabot »
  n'impliquait pas « pas exposé du tout » — `nightly-integration.yml` ne déclare
  même pas `NX_CLOUD_ACCESS_TOKEN` dans son `env:`, donc la variable y est vide
  en permanence, schedule ou dispatch, sans qu'aucune PR ne soit en cause.
- **OPS-23** — **fait** (2026-08-20), S, P0. Un run nightly réel
  (`nightly-integration.yml`, déclenchement schedule, aucune PR/Dependabot
  impliquée) a échoué sur `bunx nx run backoffice-angular:build:development`
  avec exactement le même symptôme qu'OPS-22 :
  `NX Cloud: Workspace is unable to be authorized... Invalid Credentials`. **Ce
  que ça révèle sur le raisonnement d'OPS-22** : la vérification « déclenché
  seulement par push/schedule/dispatch, jamais pull_request » avait écarté le
  risque spécifiquement Dependabot (secrets non exposés aux PR de ce bot), mais
  avait conclu à tort que ces deux workflows étaient donc à l'abri en général.
  Erreur de portée, pas de fait : `nightly-integration.yml` ne déclare tout
  simplement jamais `NX_CLOUD_ACCESS_TOKEN` dans son `env:` (seuls `ci.yml` et
  `corpus-full.yml` le déclarent) — la variable y est vide à _chaque_ run,
  schedule comme dispatch, indépendamment de tout acteur Dependabot. Le vrai
  invariant qui compte n'est pas « qui déclenche le workflow » mais « le token
  est-il présent dans l'environnement du job qui appelle `nx` » — un integer
  plus étroit que celui vérifié en OPS-22. **Correctif** : le même fallback
  `NX_NO_CLOUD` généralisé aux 2 workflows restants, plutôt qu'un patch ciblé
  nightly. `nightly-integration.yml` reçoit désormais
  `NX_CLOUD_ACCESS_TOKEN: ${{ secrets.NX_CLOUD_ACCESS_TOKEN }}` (qu'il ne
  déclarait pas du tout avant — le token peut donc désormais être réellement
  utilisé s'il est un jour ajouté au secret store) et
  `NX_NO_CLOUD: ${{ secrets.NX_CLOUD_ACCESS_TOKEN == '' && 'true' || 'false' }}`
  au niveau `env:` racine, identique à `ci.yml`. `corpus-full.yml` reçoit le
  même `NX_NO_CLOUD` à côté du `NX_CLOUD_ACCESS_TOKEN` qu'il déclarait déjà — ce
  workflow a normalement le token disponible (push sur `main`, pas de
  restriction Dependabot), mais le fallback protège aussi contre toute autre
  cause d'absence (rotation de secret, exécution sur un fork). Décision
  explicite : ne pas traiter `nightly-integration.yml` comme un cas à part —
  même principe qu'OPS-22, l'indisponibilité d'un accélérateur de cache ne doit
  jamais faire échouer le pipeline. Vérifié : YAML des 3 workflows validé
  (`python3 -c "import yaml..."`), `prettier --check` propre (aucun changement
  de formatage nécessaire), diff minimal et proportionné (3 fichiers, uniquement
  des ajouts d'`env:`/commentaires, aucune step modifiée ou supprimée).
- **OPS-24** — **fait** (2026-08-20), S, P2. `sign-in.definition.json` +
  `sign-in.definition.annotated.md` restaient non trackés dans
  `tools/generator-platform/sources/` depuis un exercice pédagogique antérieur
  (5 écarts de schéma corrigés — `kind` absent, `output.id` manquant, `access`
  chaîne au lieu d'objet, `effects` tableau de chaînes au lieu d'objets,
  `opaque_types` non déclarés — détail complet dans le `.annotated.md`), sans
  jamais être rejoués depuis. **Rejoué réellement avant tout commit** (rien
  n'est resté sur la seule foi de l'annotation) :
  `node tools/generator-platform/generate-action-request.mjs --definition tools/generator-platform/sources/sign-in.definition.json --out /tmp/generated-sign-in --target all`
  — génération Angular + ReactJS réussie, change set et sémantique hachés.
  Sortie inspectée (`SessionPort.persist(user, token)` généré identiquement sur
  les deux cibles, cohérent avec l'effet `establish_session` déclaré ;
  `POST /sign-in` public sans en-tête d'auth, cohérent avec
  `http.authentication: "none"`). **Compilation TypeScript stricte rejouée sur
  les deux cibles générées** (`tsc --noEmit`, `strict: true`) depuis une copie
  temporaire sous le workspace (pour la résolution de modules
  `@angular/*`/`rxjs`, supprimée après) : 0 erreur Angular, 0 erreur ReactJS.
  Suite complète du moteur revérifiée après coup pour confirmer que cette
  génération ad-hoc n'a rien perturbé :
  `node --test tools/generator-platform/*.test.mjs` — 171/171 verts. **Statut
  assumé** : ce fichier n'a, contrairement aux 5 autres définitions de
  `sources/` (`support-request`, `requests-workflow`, `inventory-adjustment`,
  `content-moderation-workflow`, `action-request.spec`), aucun test dédié qui le
  charge en continu (aucun `*.test.mjs` ne le référence) — c'est un exemple
  pédagogique documentant les pièges de schéma courants (voir
  `sign-in.definition.annotated.md`), pas une fixture de contrat CI. Committé
  tel quel, sans lui inventer un rôle de gate qu'il n'a pas.
- **OPS-25** — **fait** (2026-08-21), M, P1. Run nightly `#20` a signalé une
  dérive de budget bundle (`check:docs-freshness`, chunk initial mesuré en CI à
  `855.37 kB` contre `872.78 kB` committé — écart dû à un déterminisme de build
  imparfait, pas à une régression de code). Plutôt que de rejouer une mesure
  locale pour recaler `bundle-metrics.json` sur la nouvelle valeur (fixer le
  symptôme), la cause structurelle a été traitée : les 17 modules fonctionnels
  du back-office fournissaient tous leurs repositories
  (`provideXxx(): Provider[]`, bindings domain→data) **statiquement** dans
  `app.config.ts`, alors que leurs routes UI étaient déjà `loadChildren` —
  chaque visite chargeait donc en un seul chunk initial le code métier des 17
  modules, même ceux jamais visités. POC sur `content-management` (commit
  `0c010d1`, le plus gros contributeur identifié par `source-map-explorer`, 44.7
  kB source) : `loadChildren` restructuré pour retourner un `Route[]`
  synthétique portant `providers` (résolus dans le même chunk paresseux que
  `providers/content-management.providers.ts`) et les routes réelles en
  `children` — pattern confirmé conforme à la doc officielle Angular v22
  (`angular.dev/guide/routing/loading-strategies` : `loadChildren` accepte tout
  loader async résolvant en `Routes` ; `providers` sur un `Route` crée un
  `EnvironmentInjector` de niveau route, lazy ou non). Résultat mesuré :
  `872.78 kB → 823.96 kB` (`-5.6 %`). Généralisé ensuite (commit `8fa311b`, via
  agent délégué puis contre-vérifié indépendamment — build, lint, et absence de
  duplication de chunk pour les 5 modules multi-route re-contrôlés à la main)
  aux 14 modules sans consommateur cross-module :
  `dashboard, monitoring, reporting, interactive-map, report-states, processing, requests, finalization, communication, administrative-infrastructure, settings-security, coverage-areas, team-organization, authentication`.
  **1 module non migré** : `administrative-boundary` reste statique —
  `RegionSelectFacade` (`@cmz/administrative-boundary-application`) est consommé
  hors de son propre module par `MessagingFormStore`
  (`libs/communication/ui/src/lib/stores/messaging-form.store.ts`, cascade
  région→département→commune du formulaire de messagerie) ; le rendre
  route-scoped casserait `communication/messaging` si `territorial-structures/*`
  n'a jamais été visité au préalable (`NullInjectorError` sur
  `RegionSelectRepository`) — vérifié par grep sur le repo, pas supposé.
  Résultat final mesuré : chunk initial `872.78 kB → 629.01 kB` (`-243.77 kB`,
  `-27.9 %`), marge sous le seuil d'alerte `900 kB` passée de `~1 kB` (cause de
  la dérive nightly) à `~271 kB`. `nx build backoffice-angular:build:production`
  et `nx lint --max-warnings=0` verts sur le résultat final.
- **OPS-26** — **fait** (2026-09-12), L, P1. Constaté le 2026-09-10 en marge du
  durcissement de `main` (PR #34) : **Dependabot npm ne régénérait pas
  `bun.lock` au moment du constat**. Le robot mettait à jour `package.json` mais
  ne recalculait pas le lockfile Bun sauf pour un bump trivial d'une seule
  dépendance sans mouvement d'arbre — toutes les autres PR échouent d'entrée à
  `bun install --frozen-lockfile`. Le commentaire de `.github/dependabot.yml`
  affirme toujours à tort « Dependabot ouvre une PR de mise à jour du lockfile
  racine ».
    - **Backlog existant (2026-09-10/11) : traité manuellement**, option (2) du
      mémo d'origine — bump + `bun install` + `bun run check:all` local, une PR
      dédiée par sujet, palier par palier pour les majors. Ferme #10, #11,
      #20-28 : nx 23.2.0 (PR #37, révèle et corrige au passage la suppression
      d'`overrides.svgo` devenu mort — voir commit dédié), lot patch/minor (PR
      #39), `@types/node` 22→26 (PR #40, 3 paliers, 0 impact), `jsdom` 27→30 (PR
      #41, 3 paliers, 1 impact réel — override `undici` — corrigé), `eslint`
      9→10 (PR #42, 15 erreurs de lint réelles corrigées +
      périmage/requalification des attestations de compat comme effet de bord),
      `@types/react-dom` patch (PR #45). `ci(deps:)`/`docker` restants traités
      séparément (PR #43, #44 — hors périmètre bun.lock, voir OPS-31).
    - **Réévaluation Staff 2026-09-12 — canary Bun natif prioritaire.** GitHub
      documente désormais `package-ecosystem: bun` pour Bun >= 1.1.39 et la
      prise en charge du `bun.lock` texte. Le dépôt, pourtant épinglé sur Bun
      1.3.14, utilisait encore l'updater `npm`. Bascule vers l'écosystème `bun`,
      sans changer les groupes ni la cadence, et ajout d'un garde bloquant :
      égalité stricte entre les `catalog/catalogs` de `package.json` et de
      `bun.lock`, plus formats du lockfile figés. Tests purs dédiés et câblage à
      `check:all`/`Garde-fous socle`. Le canary est accepté seulement lorsqu'une
      vraie PR bot modifie aussi `bun.lock` et passe les 16 checks sans retouche
      humaine. Risques upstream explicitement couverts : dependabot-core#12522
      (catalogues supprimés) et #15897/#15848 (version Bun embarquée/format).
    - **Validation réelle du canary (2026-09-12).** La PR #47 a été fusionnée,
      puis Dependabot Bun a ouvert dix vraies PR (#48 à #57), toutes avec
      `bun.lock`. La PR #48 est le témoin complet : un seul commit du bot,
      `package.json` + `bun.lock`, catalogues préservés, 16 checks requis + SAST
      verts, sans retouche humaine. La CI post-fusion de `main` est verte. Les
      échecs observés ailleurs sont désormais des signaux applicatifs utiles :
      #52 expose l'incompatibilité réelle de Vitest 5 et #50 a révélé une
      nouvelle signature Darwin de runner, suivie sous OPS-32.
    - **Fallback auto-réparateur réévalué et non retenu (2026-10-07).** Une
      GitHub App mono-dépôt à jeton court aurait été préférable à un PAT si une
      écriture automatisée s'était révélée indispensable, mais OPS-37 a invalidé
      ce besoin avant implémentation. Sur la vraie PR #193, la commande GitHub
      officielle `@dependabot recreate` a reproduit le lockfile, puis Bun 1.3.14
      a confirmé qu'il était déjà cohérent et l'audit high est resté vert. Le
      rouge provenait du contrôle local qui confondait override préventif et
      résolution requise. La correction porte donc sur l'oracle : aucune GitHub
      App, aucun secret, aucun workflow d'écriture et aucun code de réparation
      spécifique ne sont ajoutés. Si un futur incident démontre réellement un
      lockfile incohérent après `recreate` et régénération Bun native, une
      nouvelle décision documentée sera nécessaire ; ce plan historique ne
      constitue plus une conception retenue prête à implémenter.
- **OPS-27** — **fait** (2026-09-11), M, P1, alias `G-2 · P1-13`. Durcissement
  de la protection de `main`, appliqué et vérifié en conditions réelles (mis en
  pause le 2026-09-10, repris et terminé le 2026-09-11 sur décision explicite).
  PR #34 (gouvernance) fusionnée. `bun run protect:main` exécuté :
  `gh api repos/ismaelkouda/cmz-platform/branches/main/protection` confirme
  `protected: true`, les 16 contextes requis, `enforce_admins: true`, 1
  approbation CODEOWNERS avec `dismiss_stale_reviews` +
  `require_last_push_approval`, `required_linear_history`, force-push et
  suppression interdits. Réglages de fusion du dépôt : squash uniquement,
  `delete_branch_on_merge: true`. **Vérifié empiriquement, pas seulement
  configuré** : un push direct (commit vide de test, jamais arrivé sur `main`)
  refusé par GitHub
  (`GH006: Protected branch update failed... Changes must be made through a pull request`)
  ; la PR #45 (patch `@types/react-dom`), 17/17 checks verts, restée
  `mergeStateStatus: BLOCKED` / `reviewDecision: REVIEW_REQUIRED` jusqu'à
  l'approbation de `@soumailakouda` — la CI verte seule ne suffit plus à
  fusionner.
- **OPS-28** — **fait** (2026-09-11), M, P1, alias `OPS-25 suite`. Le job
  nightly `Oracle Tier 2 — backoffice-angular` était rouge **19 des 20 derniers
  runs** (`gh run list --workflow=nightly-integration.yml`, historique du
  2026-08-26 au 2026-09-11). Deux causes cumulées, aucun lien avec une
  régression de code :
    1. La step "Record + verify bundle-metrics.json" mesurait le dist du rebuild
       `--source-map=true` (step suivante à l'époque), pas celui du build
       production propre — un `sourceMappingURL` injecté change les octets et le
       hash de nom de chaque fichier. Corrigé : la mesure tourne maintenant
       immédiatement après "Build production", avant le rebuild sourcemap.
    2. `generate-status.mjs` (`STATUS_DATE`) et `record-bundle-metrics.mjs`
       tamponnent la date du jour à chaque régénération. `check:docs-freshness`
       fige déjà cette date sur celle commitée (mécanisme correct, existant) ;
       la step nightly, elle, faisait un `git diff --exit-code` brut après un
       `bun run generate:status` sans figer — la ligne « dernière génération »
       dérivait donc chaque nuit sans schedule reliée à un commit, même sans
       aucun octet de contenu différent. **`record-bundle-metrics.mjs` n'avait
       aucun mécanisme équivalent** pour son `measured_at`. Corrigé :
       `BUNDLE_METRICS_DATE` (même pattern que `STATUS_DATE`) ajouté à
       `record-bundle-metrics.mjs` ; nouveau
       `check:bundle-metrics-freshness.mjs` (miroir de
       `check-docs-freshness.mjs`) fige cette date avant de mesurer, tests
       `node:test` dédiés (mesure inchangée → vert, drift réel → rouge, fichier
       absent → rouge explicite). La step nightly appelle maintenant
       `bun run check:docs-freshness && bun run check:bundle-metrics-freshness`
       au lieu du `git diff` à la main.
    3. Validation du correctif par `workflow_dispatch` réel (pas seulement
       local) : le build production **n'est pas garanti bit-à-bit identique
       macOS/ubuntu-latest** — `main-*.js` identique (505 232 octets, même
       hash), mais `styles-*.css` diffère (28 549 vs 28 621 octets, hash
       différent), sans changement de code. `bundle-metrics.json` doit donc
       toujours être (re)mesuré et committé depuis un run CI réel, jamais depuis
       un poste de dev — documenté dans `record-bundle-metrics.mjs` et le
       commentaire du job. Step
       `Publier bundle-metrics.json mesuré (debug drift)` ajoutée
       (`if: failure()`) pour récupérer les octets réels sans deviner. **Drift
       réel détecté au passage** (pas seulement l'outillage) : le bundle initial
       est passé de `526.38 kB` (commit du 2026-08-30) à `534.54 kB` (mesuré en
       CI le 2026-09-11, après le bump nx 23.2.0 — cf. OPS-26/PR #37), sous le
       seuil d'avertissement `900 kB` (ADR-0016). `bundle-metrics.json` +
       `STATUS.md`/`README.md`/`LLM_CONTEXT.md`/`etat-du-socle.md` recommittés à
       jour, avec la mesure CI réelle
       (`gh run download … -n bundle-metrics-measured`), pas une mesure locale.
       `check:ci-wiring` : 40 gates (nouveau `check:bundle-metrics-freshness`
       dans `REQUIRED_STANDALONE_SCRIPTS`, ci-wiring confirme la step nightly
       qui l'appelle). **Revalidation du 2026-09-22 :** deux échecs Nightly
       successifs ont révélé une troisième cause, distincte d'OPS-28 : Tailwind
       4 conservait sa détection automatique des sources malgré les `@source`
       explicites. Des fichiers d'outillage étrangers à l'application pouvaient
       donc modifier le CSS de production et faire dériver la mesure sans
       changement d'UI. Le point d'entrée utilise désormais `source(none)` ;
       seuls les périmètres `@source` déclarés sont compilés. L'oracle
       navigateur Material/Tailwind place sa classe sentinelle dans la source de
       l'app **avant** le build, puis la nettoie, au lieu de dépendre du scan
       implicite. Les pistes Tailwind et Angular Material, seules consommatrices
       de cet oracle, ont été requalifiées intégralement. Mesure Linux
       autoritative du run `35741311471` : `521 154` octets (`521.15 kB`),
       JavaScript inchangé à `505 232` octets, CSS réduit de `28 621` à `15 230`
       octets. Le run final `35741801394` est vert sur les quatre jobs (oracle
       applicatif, intégration bibliothèques, isolation Linux et isolation
       macOS). Le Nightly retrouve ainsi sa fonction de signal : il ne dépend
       plus des noms ou contenus des fichiers d'outillage du dépôt.
       **Revalidation du 2026-09-23 après PR #91 :** la CI post-fusion
       `35831788863` est verte. Le Nightly `35836133198` a correctement détecté
       un drift réel limité au JavaScript initial : `521 154 → 521 220` octets
       au total, `main` `505 232 → 505 298` octets, CSS inchangé à `15 230`
       octets et ExcelJS inchangé à `948 323` octets. Les trois autres jobs
       Nightly sont verts. `bundle-metrics.json` a été remplacé par l'artefact
       Ubuntu `bundle-metrics-measured` du run (artifact `10739651377`), jamais
       par une mesure locale ; le build production local reproduit ensuite les
       mêmes noms de chunks et `check:bundle-metrics-freshness` repasse au vert.
       Les budgets `900kb/1mb` restent très largement respectés.
- **OPS-30** — **fait** (2026-09-11), M, P1, alias `OPS-26 suite`. `eslint` 9→10
  (ferme #11+#24, indissociables : `@eslint/js@10` exige `eslint ^10.0.0` en
  peer). Sur les 5 paquets du groupe, seul `eslint` est réellement chargé par
  `eslint.config.mjs` — `@eslint/js`, `eslint-plugin-import`,
  `eslint-plugin-jsx-a11y`, `eslint-plugin-react-hooks` sont tous dans
  l'`ignoreDependencies` de `knip.json`, jamais importés nulle part (vérifié par
  `grep` avant tout bump). `eslint-plugin-react-hooks` bumpé directement
  `5.0.0 → 7.1.1` sans palier (dormant, aucun code ne l'exerce, pas de major `6`
  stable ayant de sens à isoler).
    - `nx lint` (74 projets) : **0 impact**.
    - `check:lint-tools` (`tools/**/*.mjs`, hors périmètre `nx lint`) : **15
      erreurs réelles, 2 règles nouvellement actives.** Corrigées, pas
      désactivées : `preserve-caught-error` (13×, 9 fichiers — `throw` dans un
      `catch` sans `{ cause: error }`, corrigé partout, préserve l'erreur
      d'origine) et `no-useless-assignment` (2×, `generation-publication.mjs` —
      initialiseur `let preserveTransactionRoot = false` mort, les deux branches
      try/catch le réassignent avant lecture, initialiseur retiré).
    - **Effet de bord découvert en le vivant** : le correctif de
      `llm-execution.mjs` (sous `tools/library-setup/`) a périmé les 3
      attestations de compatibilité — `tooling-fingerprint.mjs` hache tout le
      contenu non-test de `tools/library-setup/` comme empreinte « runner », et
      cette empreinte fait partie de `verification` (cf. OPS-26/PR #37, même
      mécanisme). Cycle périmer → requalifier rejoué à l'identique (10/10
      preuves vertes), confirme que le garde ADR-0041 n'a aucun angle mort même
      pour un correctif de lint sans rapport fonctionnel avec `add-library`.
      `check:all` vert. `bun audit --audit-level=high` : 0 vulnérabilité.
- **OPS-31** — **fait** (2026-09-11), S, P2, alias `OPS-26 suite`. Bumps
  `ci(deps:)`/`docker` restants, tous périmés depuis plusieurs semaines chez
  Dependabot (`mergeStateStatus` non recalculé) :
    - `actions/checkout` v4→v7, `actions/setup-node` v4→v7,
      `actions/upload-artifact` v4→v7, `actions/setup-python` v5→v7 (ferme #5,
      #6, #7, #16) — appliqués aux 3 workflows, notes de version officielles
      relues avant application (migration ESM interne sans impact consommateur ;
      `setup-python` retire l'input `pip-install`, non utilisé ici, vérifié par
      `grep`). Preuve : run CI réel de la PR, 17/17 verts — les 4 actions
      exercées sur tous les jobs bloquants.
    - `nginx` 1.27→1.31-alpine, `oven/bun` 1.4.0→1.4.2-debian (ferme #4, #31).
      **Aucun workflow ne construit jamais `Dockerfile`** — seule vérification
      possible : build local réel. Bloqué une première fois par un backend
      Docker Desktop dégradé (accepte la connexion socket puis `EOF` immédiat
      sur `docker ps`/`buildx`/`curl --unix-socket`, process backend pourtant
      vivant) — résolu par redémarrage complet de Docker Desktop (kill des
      process `com.docker.backend` + relance), sur autorisation explicite.
    - **Bug réel trouvé en construisant, indépendant des bumps de version** : le
      build échoue sur `NX Cloud: Workspace is unable to be authorized` —
      `Dockerfile` ne définissait jamais `NX_NO_CLOUD`, contrairement aux 3
      workflows CI qui portent ce fallback depuis OPS-22/OPS-23 (2026-08-19).
      Confirmé pré-existant sur `main` (`git show main:Dockerfile`, même
      absence). Invisible depuis 3 semaines faute de tout CI qui construise
      l'image. Corrigé : `ENV NX_NO_CLOUD=true` ajouté.
    - Vérification complète en exécution réelle après correction : build image →
      run conteneur (`docker run` avec les variables `CMZ_*` documentées dans
      `Dockerfile`) → `HEALTHCHECK` passe (`Up … (healthy)`) → `curl` sur `/` →
      `200` → `env.js` inspecté dans le conteneur : substitution `envsubst`
      correcte (URLs, `enableDebug: false`, `trustedFrameOrigins` converti en
      tableau JSON) — pas une supposition, le pipeline `docker-entrypoint.sh`
      complet a tourné.
- **OPS-32** — **fait** (2026-10-07 ; première tranche locale 2026-09-12), S,
  P0, alias `OPS-21 suite`. La PR Dependabot #50 a échoué sur
  `Publication durability (macos-apfs)` avec `unsupported filesystem darwin:27`.
  Ce n'est ni Vitest ni l'updater Bun : le job s'arrête avant les tests. Preuve
  croisée : le job vert post-fusion de `main` et le job rouge #50 utilisent
  exactement le runner `macos-14-arm64`, macOS 14.8.9, image `20260831.0302.1`,
  mais exposent respectivement `statfs_type` 26 et 27. Le contrat recense donc
  explicitement le nouveau profil `macos-apfs-27` sans plage ni wildcard ; une
  fonction pure sélectionne le profil, les tests prouvent 25/26/27 acceptés et
  28 toujours rejeté. La sonde réelle de renommage atomique + fsync reste
  obligatoire après la reconnaissance du profil. Reste à obtenir la preuve CI
  sur un runner exposant effectivement la signature 27 avant de passer l'item à
  **fait**. **Continuation 2026-09-30 :** la PR #159 a fourni la première
  observation réelle de `darwin:28` (run `36786745456`, job `110129859456`). La
  comparaison avec la PR #165 est déterminante : à six minutes d'intervalle,
  deux workers différents mais portant exactement `macos-14-arm64`, macOS 14.8.9
  et l'image `20260831.0302.1` ont exposé respectivement `darwin:28` et
  `darwin:26`. La signature n'est donc pas une propriété stable de la version
  d'image. Le contrat ajoute le profil exact `macos-apfs-28`, sans plage ni
  wildcard ; les tests acceptent explicitement 25/26/27/28 et conservent 29
  comme frontière refusée. La sonde réelle de renommage atomique et `fsync`
  demeure obligatoire après sélection. OPS-32 ne passe à **fait** qu'après une
  CI verte ayant réellement sélectionné `macos-apfs-28`, et non après un rerun
  tombé sur 26. **Qualification post-rebase 2026-09-30 :** les 17 contrôles de
  la PR #159 sont verts sur le commit `bb0d5ec` (run `36791246695`). Le job
  macOS `110144400292` a exécuté avec succès la sonde réelle et les scénarios de
  récupération, mais le worker attribué exposait `darwin:26` et a donc
  sélectionné `macos-apfs`. Cette preuve ferme la non-régression du correctif,
  sans être présentée comme une preuve runtime de `macos-apfs-28` ; le statut
  **fait localement** reste volontairement inchangé. **Correction de cause
  racine engagée le 2026-10-07 :** le run post-fusion `37634891383` de la PR
  #215 a ensuite échoué sur `darwin:24`, tandis que des jobs macOS contemporains
  sélectionnaient encore des valeurs déjà recensées. La série observée
  `24/25/26/27/28` prouve que l'allowlist numérique modélisait une énumération
  Darwin instable, pas l'identité durable d'APFS. Le contrat passe en `2.0.0` et
  remplace les quatre variantes macOS par un profil sémantique unique
  `macos-apfs` : `/bin/df -P` identifie exactement la source et le point de
  montage, `/sbin/mount` doit les confirmer avec le type `apfs` et l'option
  `local`, puis la sonde réelle `rename`/`fsync` et les injections `SIGKILL`
  restent obligatoires. Les deux commandes sont invoquées sans shell, sous
  locale figée, timeout et buffer bornés. NFS, une option `local` absente, une
  sortie manquante, ambiguë ou malformée restent refusés fail-closed.
  `statfs.type` est conservé comme diagnostic sur macOS, jamais comme autorité.
  La preuve locale macOS exécute le profil réel APFS et les 20 scénarios de
  durabilité avec succès. **Preuve de clôture :** la tentative 2 du run GitHub
  `37641846846`, sur le commit `ce6f23a`, a terminé ses 17 jobs en succès. Le
  job macOS `112865029583` a sélectionné `macos-apfs` par l'identité réelle du
  montage, exécuté la sonde et validé les 20 scénarios sur `macos-14-arm64`,
  sans aucune valeur numérique Darwin déclarée dans le contrat. OPS-32 est clos
  sur preuve runtime, pas sur la seule revue du code.
- **OPS-33** — ouvert, M, P0 Ops,
  [issue #63](https://github.com/ismaelkouda/cmz-platform/issues/63). Rendre les
  attestations de compatibilité durables après une fusion squash. La PR #62 a
  réparé les matrices existantes en les ancrant sur le commit squash de #59,
  mais ce correctif ponctuel ne résout pas la cause racine :
  `verification.commit` désigne encore un SHA de branche qui disparaît lors de
  la prochaine fusion squash. La sortie attendue est une provenance stable et
  adressée par le contenu, qui survit à `branche → squash → main`, invalide
  toujours toute modification sémantique et n'accorde aucune écriture
  privilégiée aux PR non fiables. Un test d'intégration doit reproduire le cycle
  complet ; la politique squash-only, l'historique linéaire et les protections
  de `main` restent inchangés.
- **OPS-34** — **engagé localement le 2026-10-05**, S, P1 Ops. Rendre la
  détection du backend Docker du sandbox diagnostiquable et résiliente aux
  indisponibilités transitoires, sans jamais relâcher le confinement. La PR
  Dependabot #153 (`knip` 6.38.0) a échoué dans le run `36770686632`, avant
  l'exécution de Knip : `docker info` n'a pas répondu dans le délai fixe de 10 s
  et `sandboxBackendAvailable()` a réduit toute erreur au même booléen, exposé
  ensuite comme « aucun backend de confinement opérationnel pour linux ». Le
  même changement avait déjà passé la CI, le run contemporain de `main` était
  vert et le job d'isolation Linux de la PR était vert : le signal observé est
  donc un problème de disponibilité du runner, pas une incompatibilité Knip.
  Sortie attendue : distinguer au minimum binaire absent, accès/socket refusé,
  daemon indisponible et timeout ; journaliser le diagnostic utile sans secret ;
  appliquer un retry court et borné uniquement aux états transitoires ; échouer
  fermé après épuisement, sans backend non confiné de secours. Des tests purs
  doivent couvrir chaque classe d'échec et le retry, puis une CI réelle doit
  prouver que l'isolation Linux et `check:application-pipeline` restent
  bloquants. **Implémentation locale :** la sonde distingue désormais binaire
  absent, accès/socket refusé, daemon indisponible, erreur de sonde et timeout
  sans journaliser `stderr`. Seul le timeout, état transitoire démontré par les
  runs #153 et #195, est retenté avec trois budgets strictement bornés (`5 s`,
  `10 s`, `20 s`) ; les autres classes échouent immédiatement et aucune voie non
  confinée n'existe. Cinq scénarios purs couvrent les quatre diagnostics, la
  récupération au troisième essai et l'épuisement fail-closed. Reste la preuve
  CI réelle avant de passer l'item à **fait**.
- **OPS-35** — engagé localement le 2026-10-01, S, P0 Ops. Le Nightly
  `36844755579` a signalé un faux recul du bundle initial de `521,22 kB` à
  `321,85 kB`. La reproduction sans cache montre que le builder Angular produit
  en réalité `522,75 kB` : l'optimiseur a extrait environ `201,60 kB` de `main`
  vers deux liens `modulepreload`, mais `record-bundle-metrics.mjs` ne comptait
  que les balises `script` et la feuille `styles`. La correction doit compter
  `script[type=module]`, `link[rel=modulepreload]` et les styles, dédupliquer
  les chemins, exclure le script hôte `env.js`, refuser un asset initial absent
  et ajouter des tests de non-régression. La baseline finale ne sera commitée
  qu'à partir d'un build Linux CI réel, puis le Nightly devra être rejoué vert
  avant ADAPT-8e.
- **OPS-36** — **fait localement** (2026-10-06), S, P0 Ops. Le Nightly
  `37451442684`, déclenché sur le `main` fusionné exact
  `a844189659acf70781bb9d9a164a1a7e572726a2`, a isolé un seul échec : la
  baseline bundle commitée (`522 755` octets) ne reflétait pas le coût réel de
  la migration `@angular/localize`. L'artefact Ubuntu `bundle-metrics-measured`
  mesure `754 696` octets (`754,70 kB`), ExcelJS et les budgets restant
  inchangés. Cause racine : les quatre packs statiques du pont historique
  entrent désormais dans le JavaScript initial, conformément au contrat sans
  dictionnaire HTTP d'ADR-0085 ; ce n'est ni un faux positif, ni Docker, ni Nx
  Cloud. La baseline Linux exacte est acceptée sans relever les plafonds et sa
  provenance est consignée dans ADR-0016. Le défaut de processus est fermé à la
  racine : `ci.yml` construit désormais explicitement
  `backoffice-angular:build:production` sur Ubuntu et exécute
  `check:bundle-metrics-freshness` **avant fusion**. Un test de câblage exige le
  build frais et la comparaison dans la même step, dans cet ordre ; le Nightly
  reste une seconde ligne de défense. Reste à obtenir la CI de PR verte, puis à
  rejouer le Nightly après fusion avant de clore la preuve distante.
- **OPS-37** — **fait localement** (2026-10-07), S, P0 Ops, alias
  `OPS-26 suite`. Dix PR Dependabot Bun (#78, #85, #86, #102, #163, #189–#193)
  échouaient toutes sur `résolution proxy-addr absente` après la sécurisation
  `proxy-addr@^2.0.8`. L'hypothèse initiale d'un lockfile à auto-réparer était
  fausse : la commande officielle `@dependabot recreate`, appliquée à la PR
  témoin #193, a produit le nouveau SHA `d3254b6` avec le même résultat ; puis
  `bun install --lockfile-only --ignore-scripts` sous Bun 1.3.14 n'a modifié
  aucun octet et `bun audit --audit-level=high` est resté vert. Le lockfile
  recréé conserve bien l'override, mais élague `express` et `proxy-addr` :
  Express n'est qu'un peer optionnel de `@nx/react`, donc aucune dépendance
  requise n'utilise réellement `proxy-addr`. Le défaut était dans notre oracle,
  qui exigeait une résolution pour tout override, y compris préventif et absent
  du graphe. `check:dependabot-policy` accepte désormais l'absence uniquement si
  aucun `packages[*].dependencies` ni workspace (`dependencies` ou
  `devDependencies`) ne référence le paquet ; une entrée mal formée ou une
  absence avec consommateur obligatoire reste bloquante et nomme ses
  consommateurs. Les peer/optional dependencies ne créent pas de faux nœud.
  Quatre tests couvrent le cas réel, les consommateurs transitifs et workspace,
  puis l'entrée corrompue. Aucun workflow d'écriture, PAT, GitHub App ou
  `pull_request_target` n'est introduit : la voie native GitHub/Bun et la CI
  existante restent l'autorité. Reste la CI réelle de cette correction, puis la
  recréation officielle des neuf autres PR seulement après fusion.
- **PLAT-5G** — **fait localement** (2026-08-16), M, P0. La lacune
  `permissions.runtime-enforcement` est fermée dans le contrat directeur. Une
  opération `authorized` doit déclarer une liste non vide et sans doublon ; les
  autres modes ne peuvent pas porter de permission. Les deux renderers génèrent
  le même contrat `PermissionPort`/`PermissionDeniedError` et appliquent une
  sémantique « toutes requises ». Angular expose un `PERMISSION_PORT` DI
  obligatoire et diffère la vérification jusqu'à la souscription RxJS ; ReactJS
  exige le port dans `createActionRequestHooks` et vérifie à chaque exécution.
  Une permission absente produit `permission_denied` avant tout HTTP/fetch ; une
  permission présente autorise exactement un appel. Preuves : Oracle exécutable
  du gate directeur, 3 scénarios natifs TestBed, 2 scénarios natifs React
  Testing Library et 4 mutants tués (garde neutralisée ou permission remplacée
  sur les deux cibles). Limite explicite : ce garde frontend ne remplace pas
  l'autorisation backend. Il reste exactement 3 lacunes :
  `composition.persisted-instance`, `behavior.graph` et `presentation.flow`.
- **PLAT-5H** — **fait localement** (2026-08-16), M, P0. La lacune
  `composition.persisted-instance` est fermée dans le contrat directeur.
  ADR-0032 (Option C) sépare l'instance de composition persistée de la promotion
  en pattern ; PLAT-5H ne construit que le premier acte, jamais le second. Un
  nouveau module core (`core/composition-instance.mjs`) sait construire une
  enveloppe JSON versionnée et immuable (`kind: "composition-instance"`,
  `schema_version`, `instance_id`, `recorded_at`, `source`, `contract_ref`, la
  `projected_definition` exacte qui a produit le rendu, les hash d'arbre
  `manifest_tree_sha256` des deux cibles, et une intégrité
  `sha256-stable-json-v1` calculée sur l'enveloppe elle-même). L'enveloppe ne
  porte jamais de champ de promotion, d'invariants réutilisables ni
  d'identifiant de pattern — c'est vérifié explicitement par Oracle. Le cycle
  complet est exécuté réellement : écriture sur disque dans un répertoire
  temporaire, relecture depuis les octets écrits (pas une référence mémoire),
  recompilation de la `projected_definition` rechargée via
  `compileActionRequestDefinition` + les deux renderers, puis comparaison des
  `tree_sha256` régénérés contre ceux enregistrés — une régénération identique
  aux hash près est la preuve de déterminisme. Le rechargement échoue fermé dans
  quatre scénarios distincts et testés séparément : hash d'enveloppe non
  concordant (charge utile modifiée sans resigner l'intégrité), violation de
  schéma (champ requis absent), JSON tronqué/ corrompu sur disque, et
  `contract_ref` ne correspondant pas au contrat attendu ; aucun de ces cas ne
  produit de génération silencieuse. Un cinquième cas — une enveloppe validement
  resignée mais dont le hash d'arbre enregistré ne correspond plus à ce que la
  définition régénère réellement — est détecté par la comparaison de
  régénération, pas par l'intégrité seule, ce qui prouve que les deux contrôles
  sont complémentaires et non redondants. Preuves : Oracle exécutable du gate
  directeur (`probePersistedInstance` dans `check-evolvable-composition.mjs`), 8
  tests directs (`composition-instance.test.mjs`) couvrant construction,
  séparation ADR-0032, round-trip disque octet pour octet, régénération
  identique, falsification, schéma incomplet, `contract_ref` erroné et
  divergence d'arbre, et 3 mutants tués sur les gardes fail-closed du module
  core (`composition-instance-mutations.test.mjs` : hash d'intégrité neutralisé,
  vérification de `contract_ref` neutralisée, détection de divergence
  neutralisée — chacun prouvé en montrant que le module original rejette le
  scénario et que le module muté l'accepte). Limite explicite : ce mécanisme ne
  dit rien sur _où_ les instances doivent être stockées en production (registre,
  base de données, etc.) ni sur les critères de promotion en pattern — ADR-0032
  les déclare explicitement hors périmètre et dette assumée ; PLAT-5H prouve
  seulement que le cycle persist → reload → regenerate est déterministe et
  fail-closed. Il reste exactement 2 lacunes : `behavior.graph` et
  `presentation.flow`.
- **PLAT-5I** — **fait localement** (2026-08-16), M, P0. La lacune
  `behavior.graph` est fermée dans le contrat directeur. Le graphe
  `evolution.behavior_graph` (états `editing`/`submitting`/`confirmed`/
  `business-error`, 3 transitions événementielles) est désormais gouverné par un
  moteur d'exécution réel, pas par une validation de schéma. **Choix
  d'implémentation documenté :** le mécanisme `workflow-action` existant
  (`core/workflow-action-model.mjs`) a été examiné en premier — ADR-0030/0031
  l'exigent — mais rejeté comme base de réutilisation directe : c'est une state
  machine délibérément liée à un domaine fixe (opérations `take`/
  `qualify`/`export`, permissions et règles nommées en dur, validées par
  `validateWorkflowActionDefinition`), pas un moteur générique. Le réutiliser
  pour `action-request`/`support-request` aurait exigé soit de dupliquer une
  forme figée pour un domaine différent, soit d'affaiblir ses invariants — les
  deux à l'opposé de l'esprit « un seul mécanisme, pas de duplication ». Le
  patron architectural réellement réutilisé est celui déjà prouvé par
  `core/workflow-runtime-oracle.mjs` + `core/workflow-runtime-harness.mjs`
  (garde de transition fail-closed exécutée réellement en Angular DI et via un
  port de hooks React) — transposé à un graphe **générique et piloté par les
  données du contrat**, jamais par des noms d'état ou d'événement codés en dur.
  Nouveau module core `core/behavior-graph.mjs` : validation structurelle d'une
  déclaration `{ initial, nodes, edges }` (nœuds uniques, initial connu, arêtes
  sans doublon `from/event`, aucun nœud inatteignable depuis l'état initial) et
  compilation en table de transition normalisée. Deux renderers génériques
  (`renderers/behavior-graph-renderer.mjs`,
  `renderers/behavior-graph-stack-adapters.mjs`) émettent un
  `BehaviorGraphEngine` TypeScript identique pour les deux cibles — la garde
  `if (next === undefined) throw new BehaviorGraphViolation(...)` est la seule
  ligne qui décide fail-closed — plus un service Angular injectable et une
  factory de hook React, à l'image exacte de `PERMISSION_PORT`/
  `createActionRequestHooks`. **Choix de portée délibéré :** ce moteur n'est pas
  branché dans les renderers génériques `action-request` (qui servent aussi
  `login`/`forgot-password`/etc., sans graphe déclaré) : le schéma
  `action-request-definition.schema.json` a `additionalProperties: false` et ne
  porte aucun champ `behavior_graph`. Le moteur est matérialisé et exécuté
  séparément à partir de `contract.evolution.behavior_graph`, sur le même modèle
  d'isolation que `probePersistedInstance` (PLAT-5H) — sans toucher aux fichiers
  ni aux hash d'arbre `targets.angular`/`targets.react` déjà couverts par le
  manifest, donc sans risque de régression sur `composition.persisted-instance`.
  Preuve d'exécution réelle (`core/behavior-graph-runtime-oracle.mjs`, appelée
  par `probeBehaviorGraph()` dans `check-evolvable-composition.mjs`) : transpile
  et charge le moteur généré pour les deux cibles, démarre dans l'état initial
  déclaré, suit les transitions déclarées (`editing→submitting→confirmed` et
  `editing→submitting→business-error`) et prouve qu'un événement absent du
  graphe est refusé sans jamais faire progresser l'état — testé à la fois depuis
  l'état initial et depuis un état intermédiaire, dans les deux stacks. Tests
  natifs TestBed (Angular, 6/6, `stack-tests/angular/behavior-graph.spec.ts`) et
  Testing Library (ReactJS, 6/6, `stack-tests/reactjs/behavior-graph.spec.ts`),
  générés par `prepare-stack-tests.mjs` à partir des mêmes fonctions de rendu
  que l'Oracle — pas de duplication de logique. 2 mutants tués sur la garde de
  transition rendue (`behavior-graph-mutations.test.mjs`) : garde neutralisée
  (le `throw` est supprimé) et repli silencieux sur l'état initial au lieu d'un
  rejet — dans les deux cas l'Oracle catche l'absence de refus et échoue,
  prouvant que la garde est porteuse de preuve, pas un test tautologique. 12
  tests directs sur `core/behavior-graph.mjs` (validation structurelle,
  compilation, application d'événement, fail-closed sur état/événement non
  déclaré) dans `behavior-graph.test.mjs`. Validations : 126/126 tests core
  (dont 14 propres à ce lot), gate directeur PASS avec `regressions:[]` et
  `unexpectedly_implemented:[]`, `target_tree_sha256` Angular/ReactJS inchangés
  (confirmant l'absence d'effet de bord sur les renderers `action-request`
  génériques), `eslint --max-warnings=0` propre sur `core/`, `renderers/`,
  `*.mjs`, `format:check` vert, poids fichiers conforme (plafond 800 lignes,
  chaque nouveau fichier ≤ 268 lignes), `tsc --noEmit` et `vitest run` natifs
  verts sur les deux cibles (13/13 chacune, dont les 6 nouveaux tests
  `behavior-graph.spec.ts`). **Limite explicite assumée :** le moteur ne
  gouverne que le graphe déclaré par le contrat directeur pour cette composition
  (`action-request`/`support-request`) ; il n'est pas encore câblé comme
  mécanisme générique disponible à toute définition `action-request` future
  (cela exigerait d'étendre `action-request-definition.schema.json`, hors
  périmètre PLAT-5I). Il reste exactement 1 lacune : `presentation.flow`.
- **PLAT-5J** — **fait localement** (2026-08-16), M, P0. La lacune
  `presentation.flow` est fermée dans le contrat directeur — c'était la
  **dernière** lacune déclarée : `expected_gaps` passe de
  `["presentation.flow"]` à `[]`. Le wizard `evolution.presentation`
  (`kind: "wizard"`, 3 étapes ordonnées `request`→`review`→`confirmation`,
  champs propres par étape) est désormais gouverné par un moteur d'exécution
  réel, pas par une validation de schéma suivie d'une recherche de sous-chaîne
  `'confirmation'` dans le code généré (le faux-positif exact remplacé). **Choix
  d'implémentation documenté :** ADR-0030 sépare explicitement le Behavior model
  (états/opérations/transitions/graphe d'exécution) de la Presentation intent
  (vues/navigation/interactions/contenu/accessibilité) comme deux des quatre
  axes complémentaires de l'IR canonique ; le contrat directeur reflète ce
  découpage — `behavior_graph` et `presentation` sont deux clés sœurs sous
  `evolution`, avec un suivi de lacune indépendant jusqu'à ce chantier. Une
  étape de wizard n'est pas un état atteint par un événement arbitraire déclaré
  : c'est une position dans un ordre linéaire fixe et déclaré, et la progression
  est conditionnée par la complétude des champs de l'étape courante, pas par un
  vocabulaire d'événements. Réutiliser le moteur `core/behavior-graph.mjs`
  (PLAT-5I) aurait forcé les id d'étape à doubler comme noms de nœuds du graphe
  de comportement et la complétude de champ à se réexprimer comme un événement —
  un couplage artificiel de deux axes qu'ADR-0030 maintient orthogonaux.
  **presentation.flow est donc un nouveau mécanisme générique, pas une extension
  de behavior-graph**, en reproduisant strictement le même patron architectural
  (module core de validation/compilation, renderer TS générique, adaptateurs de
  stack, Oracle d'exécution réelle, mutants, tests natifs). Nouveau module core
  `core/presentation-flow.mjs` : validation structurelle d'une déclaration
  `{ kind, steps }` (id d'étape uniques, `fields` un tableau de chaînes non
  vides) et compilation en table indexée par ordre. Fonctions pures
  `isStepComplete` (un champ déclaré est complet s'il est présent et non vide
  après trim ; une étape sans champ déclaré — `review` — est toujours complète),
  `applyPresentationAdvance` (accepté seulement si la cible est exactement
  l'étape suivante déclarée ET l'étape courante est complète ; saut d'étape,
  étape inconnue, ou avance avant complétude sont tous refusés de la même façon,
  fail-closed, en renvoyant l'étape inchangée) et `applyPresentationBack`
  (retour accepté seulement d'une étape à la fois, jamais de re-vérification de
  complétude — revisiter une étape déjà remplie pour l'éditer est toujours
  permis). **Choix explicite sur le retour arrière :** ADR-0030 ne tranche pas
  si un wizard doit permettre de revenir en arrière ; le choix assumé ici est «
  oui, une étape à la fois, sans re-validation », cohérent avec l'attente
  usuelle d'un wizard (« revoir/corriger ce qui a déjà été saisi ») et testé
  comme tel des deux côtés (fail-closed sur un saut de plus d'une étape en
  arrière). Renderer générique `renderers/presentation-flow-renderer.mjs` : émet
  un `PresentationFlowEngine` TypeScript piloté uniquement par une table
  d'étapes/ordre/champs gelée, compilée depuis le contrat — jamais de nom
  d'étape ou de champ codé en dur dans le contrôle de flux. Deux gardes
  fail-closed distinctes dans `advance()` (`targetIndex !== currentIndex + 1`
  pour l'ordre, `!isCurrentStepComplete(values)` pour la complétude) et une
  garde symétrique dans `back()`. Adaptateurs
  `renderers/presentation-flow-stack-adapters.mjs` : service Angular
  injectable + factory de hook React, à l'image exacte de
  `PERMISSION_PORT`/`createActionRequestHooks` et de
  `behavior-graph-stack-adapters.mjs`. Preuve d'exécution réelle
  (`core/presentation-flow-runtime-oracle.mjs`, appelée par
  `probePresentationFlow()` dans `check-evolvable-composition.mjs`) : transpile
  et charge le moteur généré pour les deux cibles, démarre sur la première étape
  déclarée (`request`), refuse fail-closed (a) un saut vers une étape au-delà de
  la suivante immédiate, (b) une étape cible inconnue, (c) une avance avant
  complétude des champs de l'étape courante — aucun de ces trois refus ne change
  l'étape courante —, puis suit le chemin heureux déclaré jusqu'à l'étape
  terminale une fois chaque étape complétée, et prouve qu'un retour d'une étape
  est accepté tandis qu'un retour de plus d'une étape est refusé — testé dans
  les deux stacks. **Choix explicite sur le critère de progression :** la
  complétude d'une étape est définie ici comme « chaque champ déclaré par le
  contrat pour cette étape est présent et non vide (trim) dans les valeurs
  fournies » — aucune validation métier plus fine (format email, etc., déjà
  couverte par `permissions.runtime-enforcement`/`data.canonical-model`) n'est
  reprise ici ; c'est le critère minimal explicite demandé par la consigne
  PLAT-5J en l'absence d'un schéma de validation par étape dans le contrat.
  Tests natifs TestBed (Angular, 9/9,
  `stack-tests/angular/presentation-flow.spec.ts`) et Testing Library (ReactJS,
  9/9, `stack-tests/reactjs/presentation-flow.spec.ts`), générés par
  `prepare-stack-tests.mjs` à partir des mêmes fonctions de rendu que l'Oracle.
  2 mutants tués sur les gardes rendues (`presentation-flow-mutations.test.mjs`)
  : garde anti-saut d'étape neutralisée (skip-ahead accepté) et garde de
  complétude neutralisée (avance sur étape incomplète acceptée) — dans les deux
  cas l'Oracle catche l'absence de refus et échoue, prouvant que les gardes sont
  porteuses de preuve, pas un test tautologique. 20 tests directs sur
  `core/presentation-flow.mjs` (validation structurelle, compilation,
  complétude, avance/retour fail-closed) dans `presentation-flow.test.mjs`.
  Validations : 149/149 tests core (dont 23 propres à ce lot : 20 + 3 sous-tests
  de mutants), gate directeur PASS avec `regressions:[]`,
  `unexpectedly_implemented:[]` et **`actual_gaps:[]`** — `expected_gaps` du
  contrat directeur passe à `[]`, `promotion_rule.success` (« expected_gaps est
  vide et chaque invariant est vérifié par des oracles exécutables ») voit sa
  première condition satisfaite ; ce script ne déclenche, n'évalue ni ne
  documente lui-même la seconde condition ni aucune promotion —
  `contract.status` reste `"characterization"`, aucun mécanisme de promotion n'a
  été invoqué. `target_tree_sha256` Angular/ReactJS inchangés (confirmant
  l'absence d'effet de bord sur les renderers `action-request` génériques),
  `eslint --max-warnings=0` propre sur `core/`, `renderers/`, `*.mjs`,
  `format:check` vert (Prettier a reformaté 5 fichiers du lot, vérifié à nouveau
  vert après), poids fichiers conforme (plafond 800 lignes, chaque nouveau
  fichier ≤ 379 lignes), `tsc --noEmit` et `vitest run` natifs verts sur les
  deux cibles (22/22 chacune, dont les 9 nouveaux tests
  `presentation-flow.spec.ts`). Un test préexistant
  (`evolvable-composition.test.mjs`) affirmait en dur
  `decision_satisfied === false` ; mis à jour pour refléter l'état réel (`true`)
  désormais que `actual_gaps` est vide, avec un commentaire explicite que ceci
  ne constitue ni ne déclenche une promotion. **Limite explicite assumée :**
  comme PLAT-5I, ce moteur ne gouverne que le flux déclaré par le contrat
  directeur pour cette composition (`action-request`/`support-request`) ; il
  n'est pas câblé comme mécanisme générique disponible à toute définition
  `action-request` future (le schéma `action-request-definition.schema.json` n'a
  toujours aucun champ `presentation`, `additionalProperties: false` inchangé).
  Le critère de complétude par champ (présence + non-vide) est délibérément
  simple ; il ne couvre pas une validation métier par étape plus riche, qui
  resterait à spécifier dans un futur contrat si un cas réel l'exige. Il ne
  reste **aucune lacune déclarée** dans le contrat directeur
  `evolvable-composition.contract.json` à l'issue de ce chantier.
- **PLAT-5K** — **fait localement** (2026-08-16), M, P0. Ferme le seul invariant
  du contrat directeur (`invariants[5]`, sur 6) qui n'avait jamais eu d'oracle
  exécutable : « The evolution run itself does not modify core, planner,
  profiles, or renderers. » Avant ce chantier, cette affirmation n'était vraie
  que **par construction du code** : chaque `writeFile`/ `mkdir`/`rm` du
  pipeline de génération cible un répertoire obtenu via
  `mkdtemp(resolve(tmpdir(), ...))`, un fait vérifiable à la lecture mais jamais
  vérifié par un test — aucun oracle ne l'aurait détecté si un futur bug faisait
  fuir une écriture vers le vrai arbre source. **Délimitation exacte retenue
  pour « core, planner, profiles, or renderers »** : le planner
  (`core/artifact-plan.mjs`) vit dans `core/`, ce n'est donc pas un répertoire
  frère distinct — le protéger revient à protéger `core/` entier. L'ensemble
  protégé retenu est **tout l'arbre source `tools/generator-platform/`**, à
  l'exception unique du répertoire scratch gitignored `.stack-test-runtime/`
  (régénéré par un script sans rapport, `prepare-stack-tests.mjs`, jamais touché
  par une exécution d'évolution) : `core/`, `renderers/`, `profiles/`,
  `adapters/`, `schemas/`, `manifests/`, `contracts/`, `policies/`, `sources/`,
  `acceptance/`, `fixtures/`, `test-support/`, `stack-tests/`, et chaque fichier
  `.mjs`/`.json` directement sous `tools/generator-platform/` (y compris
  `check-evolvable-composition.mjs`, `render-targets.mjs`,
  `workflow-targets.mjs`, `generate-action-request.mjs`,
  `generate-workflow-action.mjs`, `validate-ir.mjs`). Ce périmètre est
  délibérément plus large que les quatre noms cités par le contrat : un bug qui
  corromprait un schéma ou une fixture serait tout aussi grave que s'il
  corrompait `core/`, et l'intention de l'invariant (« l'exécution n'altère pas
  la plateforme ») est mieux servie en ne pré-décidant pas quelle sous-zone un
  bug futur toucherait. **Nouveau module `core/run-isolation-oracle.mjs`** :
  `snapshotProtectedTree(root)` hash chaque octet de chaque fichier sous `root`
  (sha256 + taille, clé = chemin relatif) ;
  `diffProtectedTreeSnapshots(before, after)` détecte fichier modifié / ajouté /
  supprimé ; `assertRunIsolation(run, { root })` prend un instantané, exécute
  `run()` réellement, reprend un instantané, et lève une erreur listant chaque
  violation si un seul octet a changé. **Câblage dans le gate directeur** :
  `check-evolvable-composition.mjs` extrait le corps entier de
  `probeEvolvableComposition()` (calcul des cibles **et** les 5 probes existants
  — permissions, instance persistée, graphe de comportement, flux de
  présentation, sortie existante/dry-run/apply — en parallèle) dans
  `runEvolutionOnce()`, puis l'enveloppe entièrement dans
  `assertRunIsolation(runEvolutionOnce)` contre `generatorPlatformRoot` (le vrai
  `tools/generator-platform/`). Ce choix — protéger l'exécution complète, pas
  seulement un sous-probe — est déterminant : un bug pourrait fuir depuis
  n'importe quel probe futur aussi bien que depuis celui d'aujourd'hui, et
  l'invariant ne fait pas cette distinction. Le rapport du gate expose un
  nouveau champ `run_isolation: { invariant, files_checked, violated }` — non
  ajouté à `expected_supported`/`expected_gaps` : le contrat directeur n'a pas
  de slot pour les invariants eux-mêmes (seulement pour les 14 capacités
  numérotées sous `evolution.*`), et forcer un identifiant de capacité
  artificiel aurait déformé cette structure sans raison. **Preuve que l'oracle
  n'est pas une tautologie (« mutant tué » appliqué à une absence d'effet de
  bord plutôt qu'à une garde rendue)** : nouveau fichier
  `run-isolation.test.mjs`, 10 tests. Sur un arbre fixture isolé (jamais le vrai
  dépôt, construit et détruit dans `mkdtemp`) : détection d'un octet modifié,
  d'un fichier ajouté, d'un fichier supprimé, et absence de faux positif entre
  deux instantanés identiques. Le test négatif décisif : `assertRunIsolation`
  reçoit une fonction `run()` qui écrit délibérément un octet dans un fichier de
  la fixture protégée (simulant l'échec futur exact que l'invariant existe pour
  prévenir — une résolution de chemin qui fuit hors du `mkdtemp`) ; l'oracle
  doit lever, le test vérifie `assert.rejects(..., /run isolation violated/)`,
  **puis relit le fichier corrompu pour prouver que la mutation a réellement eu
  lieu** (l'oracle ne fait que détecter, jamais de rollback) — élimine la
  possibilité que le rejet vienne d'un chemin court-circuité plutôt que d'une
  vraie comparaison de hash. Un test symétrique prouve qu'une exécution qui
  n'écrit que hors de la racine protégée résout proprement (`filesChecked` > 0,
  pas de faux positif systématique). Le dernier test est l'intégration bout en
  bout : il appelle le vrai `probeEvolvableComposition()` (calcul de cibles
  réel, 5 probes réels, pas simulé) et vérifie
  `report.run_isolation.violated === false` et `files_checked > 0` contre le
  vrai `generatorPlatformRoot`. **Découverte réelle en cours de route,
  corrigée** : le premier lancement du nouvel oracle contre la suite complète a
  échoué de façon intermittente
  (`removed: core/composition-instance.mutant.self-hash-mismatch-guard-neutralis-.mjs`)
  — `composition-instance-mutations.test.mjs` (PLAT-5H) écrivait auparavant son
  mutant comme fichier frère réel dans `core/` (pour que ses imports relatifs
  résolvent), puis le supprimait dans un `finally`. Sous la parallélisation par
  défaut de `node --test`, une fenêtre de snapshot du nouvel oracle pouvait
  chevaucher cette écriture transitoire — un vrai (bien que bref et nettoyé)
  effet de bord sur l'arbre protégé, que l'oracle a correctement détecté.
  Corrigé en réécrivant `loadMutant()` : le mutant est désormais écrit dans un
  `mkdtemp` dédié, avec `generation-manifest.mjs` et `validate-ir.mjs` symlinkés
  au même chemin relatif pour que les imports du module continuent de résoudre,
  sans jamais toucher le vrai `core/`. Ce n'est pas un contournement de l'oracle
  : c'est la correction d'un vrai défaut latent qu'aucun test précédent n'aurait
  pu révéler avant ce chantier. **Validations exécutées personnellement** :
  `node --test tools/generator-platform/*.test.mjs` → **159/159** (149
  préexistants + 10 nouveaux dans `run-isolation.test.mjs`), relancé 3 fois
  consécutives sans flakiness.
  `npx eslint tools/generator-platform/renderers tools/generator-platform/core tools/generator-platform/*.mjs --max-warnings=0`
  → 0 sortie, exit 0. `node tools/run-prettier.mjs --check` → vert (2 fichiers
  reformatés par `--write` puis revérifiés).
  `node tools/check-file-weight.mjs --all` → OK (`core/run-isolation-oracle.mjs`
  145 l., `run-isolation.test.mjs` 211 l., `check-evolvable-composition.mjs` 645
  l., tous sous le plafond de 800).
  `node tools/generator-platform/check-evolvable-composition.mjs` → gate PASS,
  `regressions:[]`, `unexpectedly_implemented:[]`, `actual_gaps:[]`,
  `run_isolation.files_checked: 110`, `run_isolation.violated: false`,
  `target_tree_sha256` Angular/ReactJS **inchangés** par rapport à avant ce
  chantier (`77452f6c...b408` / `f0f8db27...091f0`), confirmant l'absence
  d'effet de bord sur les renderers `action-request` génériques. **Fichiers
  créés** : `tools/generator-platform/core/run-isolation-oracle.mjs`,
  `tools/generator-platform/run-isolation.test.mjs`. **Fichiers modifiés** :
  `tools/generator-platform/check-evolvable-composition.mjs` (extraction de
  `runEvolutionOnce()`, câblage `assertRunIsolation`, nouveau champ
  `run_isolation` dans le rapport),
  `tools/generator-platform/composition-instance-mutations.test.mjs` (correction
  du chemin d'écriture du mutant, cf. découverte ci-dessus). **Limite explicite
  assumée :** l'oracle protège l'arbre source de `tools/generator-platform/` tel
  que délimité ci-dessus ; il ne protège pas le reste du monorepo (`apps/`,
  `libs/`) — hors périmètre du contrat directeur, qui porte spécifiquement sur
  le pipeline de génération. Il ne protège pas non plus contre une corruption
  qui se répare elle-même avant la deuxième capture de hash (fenêtre de
  détection = durée de `runEvolutionOnce()`) ; c'est la même limite de principe
  que toute preuve par comparaison avant/après, partagée avec
  `generation-change-set.test.mjs` pour la préservation des extensions.
  **Conclusion sur `promotion_rule.success` (« expected_gaps est vide et chaque
  invariant est vérifié par des oracles exécutables »)** : les 2 conditions
  cumulatives sont maintenant, à ma connaissance et sur la base des preuves
  listées dans ce fichier, **toutes les deux satisfaites**. Condition 1
  (`expected_gaps` vide) : acquise depuis PLAT-5J, confirmée par ce lancement
  (`"expected_gaps": []`). Condition 2 (chaque invariant vérifié par un oracle
  exécutable) : les 6 invariants de `evolvable-composition.contract.json` →
  `invariants` ont chacun un oracle exécutable réel — invariants 1 à 5 fermés
  par PLAT-5G à PLAT-5J (`renderers.test.mjs`, `check-evolvable-composition.mjs`
  capacité `targets.renderer-separation`, `validate-ir.test.mjs`,
  `generation-change-set.test.mjs`), invariant 6 fermé par ce chantier
  (`run-isolation.test.mjs` + `assertRunIsolation` intégré au gate directeur).
  **Ce constat n'est cependant qu'une lecture locale et n'a la valeur que des
  preuves listées ici** : PLAT-5K ne déclenche, n'active ni ne câble aucun
  mécanisme de promotion. `contract.status` reste `"characterization"`
  (inchangé, vérifié par `assertContract` dans
  `check-evolvable-composition.mjs`), aucun champ du contrat JSON n'a été
  modifié, et la décision d'agir sur cette conclusion (déclencher une promotion,
  faire réviser ce constat par une revue humaine, etc.) reste explicitement hors
  périmètre de ce chantier.
- **PLAT-8** — différé, L, P1 (renommé depuis « PLAT-6 », en collision avec
  l'entrée PLAT-6 ci-dessus « fait, 2026-08-17, vérification CI » — deux
  chantiers distincts partageaient le même identifiant, corrigé le 2026-08-21).
  Ajouter Figma comme source de Presentation intent après clôture de PLAT-1 à
  PLAT-5. **Condition de déblocage désormais remplie** : PLAT-1 à PLAT-5 (K
  variantes incluses) sont tous fait/fait localement, confirmés CI verte (voir
  PLAT-6 ci-dessus et §6 promotion M4) — ce chantier peut être engagé.
- **PLAT-9** — partiel (socle local fait le 2026-09-07, preuve réelle ouverte),
  M, P1, [issue #64](https://github.com/ismaelkouda/cmz-platform/issues/64),
  alias `réalisation d'écran multi-nœuds indépendants`. **Audit préalable
  `list-query` (2026-09-15) :**
  [`audit-list-query-2026-09-15.md`](./audit-list-query-2026-09-15.md). Verdict
  Staff : infrastructure de génération solide, mais composition interdite en
  production avant correction des release blockers auth/cache, nullabilité,
  identité des modèles, validation runtime et raccordement à
  `application-design`/`page-realization`. La v1 reste `experimental`; toute
  évolution incompatible suit ADR-0039 (v2 + migrateur), sans promotion ni
  reproduction de SEOS avant satisfaction des critères de sortie de l'audit.
  **Audit préalable `action-request` (2026-09-15) :**
  [`audit-action-request-2026-09-15.md`](./audit-action-request-2026-09-15.md).
  Verdict Staff : génération déterministe et oracles isolés solides, mais statut
  `proven` insuffisant pour autoriser la production. Blockers confirmés : Bearer
  du host sur actions publiques, validation facultative et incomplète, absence
  de décodage runtime, verbes/path/media types non réalisés, succès distant
  transformé en échec local rejouable, absence d'idempotence et d'invalidation
  déclarative des queries. Toute refonte incompatible suit ADR-0039
  (`action-request` v2 + migrateur) et se lie au `backend-contract`. **C1a —
  confinement v1 fait localement le 2026-09-16 :** le registre reflète désormais
  le verdict des audits : `list-query` et `action-request` v1 sont tous deux
  `experimental`. `create-module` les refuse avant toute écriture, sauf
  consentement initial explicite `--allow-experimental`; ce consentement ne
  contourne aucun gate et n'est accepté ni en reprise ni en abandon. Les preuves
  v1 restent lisibles pour construire les migrateurs. Cette tranche ne prétend
  fermer aucun blocker runtime et ne remplace pas `list-query` 2.0. **C1b —
  audit de maintenabilité de l'automatisation fait le 2026-09-16 :**
  [`audit-maintenable-automatisation-2026-09-16.md`](./audit-maintenable-automatisation-2026-09-16.md)
  mesure le parcours `create-app → add-library → create-module` avant toute
  nouvelle abstraction. Verdict : `create-app` est conservé avec une UX à
  simplifier ; le rollback de `create-module` reste justifié mais ses gates
  doivent être bornées ; `add-library` couple à tort qualification hostile et
  application d'une recette déjà approuvée. Son périmètre direct représente au
  moins 19 496 lignes de code/tests/contrats/docs pour trois bibliothèques. La
  voie LLM compte 1 263 lignes de code/tests directs sans recette réelle. Sept
  lots `SIMPL-1…7` sont ordonnés : CI conditionnelle, retrait LLM, empreintes
  découplées, séparation qualification/application, diagnostics humains,
  simplification des commandes, puis budget obligatoire pour les compositions
  v2. Aucune garantie existante n'est supprimée avant remplacement prouvé, mais
  aucune extension du modèle actuel n'est admise. **C1c — SIMPL-1 fait le
  2026-09-16 :** les trois contextes GitHub bibliothèque restent stables et
  exécutent toujours un sélecteur Node fail-closed. Bun, l'installation et les
  preuves isolation/E2E ne tournent désormais que si le diff touche leur surface
  de risque déclarée ; `check:library-setup` reste le contrat rapide bloquant
  dans les garde-fous. La preuve profonde complète est conservée chaque nuit sur
  Linux, macOS et sur le parcours `create-app → Material → Tailwind`. Les tests
  du classifieur et de la politique YAML bloquent les faux négatifs de câblage.
  Aucune réduction de garantie de sécurité n'a été utilisée pour fermer SIMPL-1.
  **C1d — SIMPL-2 fait le 2026-09-16 :** la voie dormante `llm-then-verified`
  est absente du schéma et du cœur `add-library`; son runner, sa fixture et ses
  tests dédiés (1 312 lignes) sont supprimés. Le validateur refuse explicitement
  les anciennes recettes et rappelle qu'un fournisseur réel, un nouvel audit de
  sécurité et un nouvel ADR sont requis pour toute réintroduction. Angular
  Material, Tailwind et Transloco ont été périmés puis requalifiés par leurs
  vraies preuves isolées. SIMPL-3 est le prochain lot. **C1e — SIMPL-3 fait le
  2026-09-16 :** l'empreinte globale du dossier `tools/library-setup/` est
  remplacée par une liste fermée de sources communes et de sources propres aux
  oracles réellement requis par chaque piste. Cette liste et ses SHA-256 sont
  visibles dans l'attestation `1.2.0`; une acceptance sans surface déclarée
  échoue fermée. Les tests prouvent qu'un oracle étranger ne périme plus une
  piste indépendante et qu'une source pertinente la périme toujours. Angular
  Material, Tailwind et Transloco ont été requalifiés par le parcours réel.
  **C1f — SIMPL-4 fait localement le 2026-09-17 :** la qualification rare
  conserve recette vendeuse, confinement et oracles, mais prouve désormais un
  adaptateur plateforme distinct porté par l'attestation `1.3.0`. La CLI
  courante traverse trois modules, applique cet adaptateur dans un worktree Git
  jetable, installe sans scripts et exécute build/lint/test ciblés avant un
  fast-forward ; elle ne charge ni sandbox, ni navigateur, ni promotion. Les
  trois pistes ont été réellement requalifiées. Le harnais
  `create-app → Material → Tailwind` passe de 2 min 58 s à 1 min 44 s, environ
  42 % de temps mur en moins. **C1g — SIMPL-5 fait localement le 2026-09-17 :**
  `create-app`, `add-library` et `create-module` exposent `--explain` sans
  précondition ni écriture. Le contrat JSON fermé `1.0.0` affiche propriété,
  phases, checks, temporaires, journal, verrou et reprise. Sa gate dédiée
  exécute les trois CLI hors workspace et vérifie leur innocuité. Le runbook
  humain commun reste borné à 138 lignes par test. **C1h — SIMPL-6 fait
  localement le 2026-09-17 :** `create-app` publie directement ; `--dry-run` et
  `--expect-plan` sont des options, et le résultat JSON rend la publication
  observable. Les primitives partagées de cycle de vie ont un nom neutre sans
  migrer le stockage historique récupérable. `create-module` conserve son
  journal à trois états et son rollback, mais son chemin nominal n'exécute
  qu'une installation sans scripts, les builds/lint des projets créés et leur
  formatage. Un test prouve que les audits globaux noms, targets et dépendances
  restent directement bloquants dans la CI. **C1i — SIMPL-7 engagé localement le
  2026-09-22 :** le premier incrément de `list-query` 2.0 introduit un contrat
  fermé qui référence le `backend-contract` par identité, version et SHA-256 au
  lieu de redéclarer HTTP, auth et DTO. Le mapping wire → read model et les
  politiques cache, concurrence, annulation, retry et données obsolètes restent
  explicites. Le migrateur v1 → v2 exige les décisions non déductibles, vérifie
  la parité avec le backend, est idempotent et écrit un seul fichier sans
  écrasement, journal ni runtime propriétaire. Le contrat représente le mapping
  connu du cas actif `site-group-select` (`id → value` / `name → label`) sans le
  revendiquer encore comme oracle runtime. ADR-0047 documente la frontière. À ce
  stade restaient : compilation v2, décodage runtime, contrôleur de query,
  adaptateur host réel, second cas imbriqué puis réalisation de page. **C1j —
  compilateur v2 engagé localement le 2026-09-22 :** la définition et les octets
  backend sont résolus en un modèle d'exécution neutre séparant port, transport,
  DTO wire, read model, contrôleur et échecs. Le SHA-256 est calculé sur les
  octets réellement compilés et la migration refuse désormais toute sortie
  qu'elle ne peut pas compiler. La revue SIMPL obligatoire est consignée dans
  ADR-0048 : 1 233 lignes de production v2 cumulées, trois modules et un schéma
  ; aucun second schéma, CLI, journal ou renderer ajouté. Paramètres, modèles
  imbriqués et annulation manuelle restent bloqués jusqu'à leurs preuves
  réelles. Restent le décodage exécuté, l'adaptateur host Angular et l'oracle
  actif `site-group-select`. **C1k — renderer et oracle Angular v2 engagés
  localement le 2026-09-23 :** le code généré est compilé puis exécuté avec
  `TestBed`, le vrai `ResourceFacade` et les vrais intercepteurs
  auth/erreur/cache. Le cas actif `site-group-select` prouve DTO wire distinct,
  mapping `id → value` / `name → label`, enveloppe et types stricts, erreurs
  typées, six états, bypass cache, conservation de la dernière valeur après
  erreur et annulation latest-wins. Une query publique prouve l'absence de
  Bearer. Les tokens HTTP sont ceux du host, jamais des copies privées. ADR-0049
  mesure 1 840 lignes de production, sept modules et un schéma et documente la
  revue de simplification. Restent explicitement : (1) le second cas réel
  paramétré et imbriqué `tasks-actions-processing-type`, (2) la décision et
  l'oracle de parité React, (3) la publication durable de la sortie, puis (4) la
  réalisation d'une page composée N `list-query` + N `action-request`. La v2
  reste `experimental` jusque-là. **C1l — second oracle réel SIMPL-7 engagé
  localement le 2026-09-23 :** `tasks-actions-processing-type` passe désormais
  par le même pipeline v2. La définition lie explicitement `reportUniqId` au
  path backend `{id}` ; le renderer valide la chaîne non vide, l'encode comme un
  segment unique et décode strictement `operators` comme un tableau de valeurs
  `mtn|orange|moov`. L'oracle natif Angular couvre l'URL, le host auth/cache, le
  mapping, le rejet avant domaine, le reload et l'annulation lors d'un
  changement d'identifiant. Les capacités voisines non prouvées restent fermées.
  ADR-0050 mesure 2 231 lignes de surface v2 (+391), plus 9 lignes nettes dans
  le validateur backend existant, sans nouveau module de production. À ce stade
  restaient : (1) décision et oracle de parité React, (2) publication durable,
  puis (3) réalisation d'une page N `list-query` + N `action-request`. **C1m —
  parité React `list-query` v2 engagée localement le 2026-09-23 :** les trois
  définitions de preuve sont compilées vers six fichiers React standard et
  exécutées sous React 19. Le client ne possède ni auth, ni cache, ni
  configuration : il transmet la politique et l'`AbortSignal` à un port hôte
  explicite. Les hooks couvrent états, reload, stale data, erreurs, latest-wins
  et démontage. Les règles communes de modèles, décodage, path et validation ont
  été extraites seulement après ce second consommateur ; Angular garde son cycle
  `ResourceFacade`, React son cycle hooks. ADR-0051 mesure **2 649 lignes de
  production v2** (+418 nettes), neuf modules et un schéma, sans nouveau runtime
  propriétaire. Restent : (1) publier durablement une sortie existante, puis (2)
  réaliser une page N `list-query` + N `action-request`. La capacité reste
  `experimental` jusque-là. **C1n — publication durable `list-query` v2 engagée
  localement le 2026-09-23 :** l'unique commande `generate:list-query`
  auto-détecte v1/v2 et publie Angular/React via le moteur transactionnel
  existant. Le plan v2 lie exhaustivement les 5/6 fichiers au vrai modèle
  d'exécution ; le control plane persiste ce modèle et non un faux semantic
  model v1. Le type-check de publication résout les ports déclarés dans
  `tsconfig.base.json` mais refuse un alias inconnu. Une preuve disque couvre
  création, 13 artefacts inchangés, dry-run d'évolution sans écriture, apply par
  identifiant exact et suppression des anciens fichiers. **210 lignes nettes de
  production**, aucun nouveau module, schéma, CLI, journal, lock ou runtime ;
  ADR-0052. Reste désormais la réalisation d'une page N `list-query` + N
  `action-request`, avant toute promotion hors `experimental`. **C1o — frontière
  `action-request` v2 engagée localement le 2026-09-23 :** le schéma `2.0.0`
  référence le backend content-addressed et ne redéclare plus méthode, chemin,
  accès, auth, enveloppe ou DTO. Les mappings body/résultat et les décisions
  concurrence, retry, idempotence, invalidation et post-succès sont fermés et
  validés ensemble. Le migrateur v1 → v2 est déterministe, idempotent, sans
  écrasement et refuse dérives backend, décisions absentes, mappings inconnus ou
  ambigus. La migration `support` fournit l'avant/après versionné ; le cas actif
  `forgot-password` vérifie les hashes du vrai code Angular, ses DTO, son
  enveloppe et l'accès public, sans prétendre que le serveur est
  `verified-live`. La revue SIMPL d'ADR-0053 accepte **1 141 lignes de
  production**, deux modules exécutables et un schéma, sans renderer, runtime,
  cache, journal, verrou ni publisher. Restent pour fermer C1 : (1) compilateur
  neutre `action-request` v2, (2) host/oracle Angular, (3) parité React, (4)
  publication durable ; le plan N×N vient ensuite, conformément à l'audit de
  composition. **Direction produit ultérieure normalisée le 2026-09-23 :**
  [`vision-produit-workbench-contractuel.md`](./vision-produit-workbench-contractuel.md)
  conserve la projection d'un atelier assisté par IA : conversation de
  conception, artefacts versionnés, aperçu isolé, diff, approbation et
  publication contrôlée. Cette vision n'est ni une capacité actuelle ni un
  chantier prioritaire concurrent. `action-request` v2 étant désormais fermé,
  son ordre est : prouver le vertical slice N×N, puis seulement livrer un
  cockpit en lecture seule avant toute proposition ou écriture assistée. **C1p —
  compilateur neutre `action-request` v2 engagé localement le 2026-09-24 :** la
  définition et les octets backend sont résolus une seule fois en port métier,
  payload wire, transport, réponse wire, résultat, politiques, contrôleur et
  échecs. Le hash porte sur les octets réellement compilés ; une action publique
  omet l'auth du host. La réussite distante forme une frontière de commit : un
  effet local en échec produit `committed-with-local-error` et ne peut relancer
  que cet effet, jamais la mutation distante. La migration appelle le
  compilateur avant écriture. ADR-0054 accepte **1 777 lignes de production
  v2**, trois modules et un schéma, sans renderer, runtime, CLI, journal ou
  publication supplémentaires. Restent : (1) host/oracle Angular, (2) parité
  React, (3) publication durable, puis le plan N×N. **C1q — host/oracle Angular
  `action-request` v2 engagé localement le 2026-09-24 :** le cas actif
  `forgot-password` est rendu en six artefacts Angular ordinaires, compilé puis
  exécuté avec `TestBed`, le vrai `HttpClient`, les vrais intercepteurs
  auth/erreur et les tokens publics du host. La validation refuse les entrées
  invalides avant HTTP ; l'action publique ne transporte aucun Bearer ; payload,
  enveloppe, DTO wire et résultat sont séparés et décodés strictement. Le
  contrôleur couvre succès, erreurs typées, remise à zéro du résultat et rejet
  d'une double soumission sans perturber la requête en vol. Les formes voisines
  restent fermées. ADR-0055 mesure **2 436 lignes de production v2**, six
  modules exécutables et le schéma auteur, sans runtime, CLI, cache, journal,
  verrou ou publication supplémentaires. Restent : (1) parité React, (2)
  publication durable, puis le plan N×N. La capacité reste `experimental`. **C1r
  — parité React `action-request` v2 engagée localement le 2026-09-24 :**
  `forgot-password` est désormais rendu depuis le même modèle et le même plan
  que la cible Angular. Le client transmet service, URL, méthode, headers,
  politique `omit` et payload à un port host explicite ; il ne crée ni fetch,
  auth, Bearer ou configuration parallèle. Le hook React réel couvre validation
  avant transport, résultat, erreurs typées, statut exact et double soumission.
  Au démontage, il arrête les mises à jour React sans prétendre annuler la
  mutation distante. L'arrivée du second renderer extrait seulement modèles,
  validation, décodage et contrôle fail-closed ; transports et lifecycles
  restent séparés. ADR-0056 mesure **2 792 lignes de production v2** (+356
  nettes), huit modules exécutables et le schéma auteur, sans nouveau runtime,
  CLI, journal, verrou ou cache. Reste la publication durable avant le plan N×N.
  La capacité reste `experimental`. **C1s — publication durable `action-request`
  v2 engagée localement le 2026-09-24 :** l'unique commande
  `generate:action-request` détecte désormais v1/v2 et publie les sorties
  Angular/React v2 via le moteur transactionnel existant. Le control plane
  persiste le vrai modèle d'exécution et son plan, jamais les modèles v1. La
  preuve disque couvre création, 14 artefacts inchangés, dry-run sans écriture,
  évolution limitée aux deux contrôles et apply par identifiant exact ; les
  cibles `layered` et versions inconnues sont refusées avant écriture. **67
  lignes nettes de production** dans deux modules existants, aucun nouveau
  module, schéma, CLI, renderer, runtime, journal, verrou ou cache ; ADR-0057.
  `action-request` v2 atteint **2 859 lignes de production** et reste
  `experimental` jusqu'au vertical slice N×N, désormais prochain chantier. **C2a
  — premier `page-execution-plan` engagé localement le 2026-09-24 :** le planner
  consomme le contrat de page et les modèles v2 par URI + SHA-256, puis produit
  des instances de query/commande à états locaux indépendants. Deux queries
  réelles, dont une paramétrée, et une commande réelle sont jointes par
  backend/opération ; inputs, accès, permissions, types et hashes sont vérifiés.
  Chaque sortie reçoit un `producer_node_id` explicite et l'union canonique des
  capacités est négociable fail-closed. Replay, producteur ambigu, primitive
  absente, accès trop faible, hash périmé et invalidation non exprimable sont
  couverts. **1 141 lignes de production contractuelle** (749 cœur + 392
  schéma), aucun CLI, publisher, renderer, runtime, cache, journal, verrou ou
  dépendance ; ADR-0058. Restent C3, le composition root Angular minimal, puis
  C4, l'oracle hermétique observant deux GET et un POST. **C3 — composition root
  Angular engagé localement le 2026-09-24 :** la cible relit plan, contrat de
  page et modèles content-addressed, refuse toute dérive, matérialise chaque
  primitive v2 sous son ID de nœud puis génère uniquement le service de page,
  les providers et l'API publique. Les bindings host sont fermés et les
  capacités négociées contre une allowlist indépendante. La sortie type-checkée
  passe par la publication transactionnelle existante ; création et dry-run
  stable sont prouvés. **654 lignes de production contractuelle**, aucun
  composant UI, runtime, transport, cache, journal, verrou ou publisher ajouté ;
  ADR-0059. Reste C4, l'oracle externe hermétique observant réellement deux GET
  et un POST ainsi que les échecs partiels. **C4 — oracle externe Angular engagé
  localement le 2026-09-24 :** le préparateur natif matérialise désormais cette
  sortie C3 exacte et un spec Vitest extérieur au code généré l'instancie par
  les providers publics. Cinq scénarios observent deux GET et un POST avec URL,
  payload, auth et cache, puis panne partielle, retry ciblé, annulations
  `latest-wins`/destruction et double submit. Les politiques `none` restent
  absentes et observables : aucun retry automatique, idempotency key,
  invalidation ou effet post-succès n'est inventé. **Zéro ligne de runtime de
  production**, aucun nouveau transport, orchestrateur, cache, schéma,
  publisher, journal, verrou ou dépendance ; ADR-0060. Restent C5, le vertical
  slice représentatif avec UI/a11y, puis C6, la promotion humaine et la
  fermeture éventuelle de l'issue #64. **C5a — demande externe et baseline SEOS
  engagées localement le 2026-09-25 :** le besoin « Gestion des utilisateurs » a
  été figé avant lecture du corpus. Après comparaison et clarification, l'option
  exacte SEOS a été retenue : deux queries (`users-list`, `profiles-select`) et
  une commande (`create-user`). Un spec Angular traverse les vraies couches
  domain/data/application avec le seul réseau mocké et verrouille trois
  scénarios : GET paginé/filtres/mapping, POST réussi avec notification et
  rechargement de la liste courante, POST en échec sans rechargement ni perte de
  liste. **3/3 tests ciblés verts, zéro runtime de production ajouté.** C5 reste
  ouvert : pagination/query parameters dans `list-query` v2, invalidation
  positive nommée, composition complète puis UI/a11y et oracle externe. L'erreur
  email n'est pas typée sans enveloppe backend observée. Voir
  [`c5-entree-externe-gestion-utilisateurs-2026-09-25.md`](./c5-entree-externe-gestion-utilisateurs-2026-09-25.md).
  **C5b — page et query parameters backend-neutres engagés localement le
  2026-09-25 :** le contrat `users-list` versionne les cinq paramètres réels et
  la page imbriquée. Le modèle d'exécution `1.2.0` mappe les noms wire vers
  `currentPage`, `lastPage`, `pageSize`, `totalItems` sans vocabulaire de
  framework. Un mutant de forme Spring Data prouve que Laravel, Spring Boot,
  .NET et Django ne nécessitent aucun branchement central. Les deux renderers
  refusent encore explicitement la page : restent leurs oracles runtime, puis
  l'invalidation positive et la composition complète. ADR-0061. **C5c — page et
  query parameters Angular engagés localement le 2026-09-25 :** le renderer
  Angular réutilise `HttpClient`, `HttpParams`, les intercepteurs du host et
  `ResourceFacade`. Il valide les cinq paramètres avant HTTP, produit une page
  canonique, conserve la dernière page au reload et ne crée aucun runtime paginé
  parallèle. Un oracle externe ajoute neuf scénarios et porte la suite Angular à
  59/59 : encodage, optionnels, auth/cache, mapping, vide, erreurs, reload et
  annulation. Les champs supplémentaires de la page sont tolérés comme
  projection contractuelle ; les items restent stricts. React continue d'échouer
  fermé. Restent sa parité runtime, l'invalidation positive nommée puis la
  composition C5 complète. ADR-0062. **C5d — page et query parameters React
  engagés localement le 2026-09-25 :** le renderer React réutilise son
  `ListQueryFetchPort`, encode les paramètres wire et restitue la même page
  canonique qu'Angular. Le hook expose page et items, conserve les données sur
  reload/erreur et maintient annulation et `latest-wins`. L'oracle React natif
  ajoute 9 scénarios ; suites React 53/53 et Angular 59/59. Zéro dépendance ou
  runtime parallèle. Restent l'invalidation positive nommée puis la composition
  C5 complète. ADR-0063. **C5e — invalidation locale nommée engagée localement
  le 2026-09-25 :** la conception déclare les `load` invalidés par une action,
  le planner vérifie la cohérence `none`/`caller-declared` et refuse cible
  absente ou inconnue. Le composition root Angular encapsule la commande et
  recharge seulement la query nommée après succès distant, avec bypass du cache.
  Les oracles prouvent aussi zéro reload après erreur, aucune autre query
  touchée et aucune invalidation anticipée sur double submit. Suite Angular
  61/61, zéro dépendance ou runtime partagé. L'invalidation inter-page reste une
  proposition séparée à décider ; elle n'est pas implicitement incluse. Reste la
  composition des trois primitives C5 réelles, puis l'UI/a11y. ADR-0064. **C5f —
  composition utilisateurs réelle engagée localement le 2026-09-25 :** les
  contrats observés `profiles-select` et `create-user` rejoignent `users-list`
  dans un composition root Angular distinct. Le wire de création
  `{ error, message }` reçoit la forme explicite `status-object` au lieu d'un
  faux champ `data`. L'oracle natif conserve la preuve générique antérieure et
  couvre les deux GET authentifiés, le POST snake_case à cinq champs, le reload
  ciblé après succès, l'absence d'invalidation sur erreur/entrée invalide/double
  submit et l'annulation à la destruction. **67/67 tests Angular verts**, zéro
  dépendance, transport, cache ou bus ajouté. Restent la page Angular ordinaire,
  la permission `create`, les notifications, la fermeture/conservation du
  formulaire et l'accessibilité. ADR-0065. **C5g-0/1 — frontière visuelle et
  preuve de présentation engagées localement le 2026-09-25 :** la réalisation de
  l'UI reste confiée à un LLM, mais une référence Figma, capture ou wireframe
  n'a que l'autorité `presentation-only`. Le nouveau manifeste fermé
  `presentation-evidence` borne type, taille, média, page, états, viewport et
  SHA-256 de chaque source, toutes marquées `untrusted-content`. Le work order
  `2.0.0` lie ces ressources à son identité ; prepare/verify refusent brouillon,
  page/état étrangers, symlink, dérive et média invalide. Sans référence,
  l'absence est explicite et aucune fidélité visuelle n'est revendiquée. Zéro
  dépendance ou runtime ajouté. Restent une vraie référence C5 approuvée, la
  page Angular, permission, notifications, fermeture/conservation, a11y et
  oracle visuel. ADR-0066. **C5g-2 — plan d'exécution lié au work order engagé
  localement le 2026-09-25 :** le work order `3.0.0` reçoit optionnellement un
  `page-execution-plan` par `--execution-plan`. Il n'est accepté qu'après
  validation des chemins/hashes/identités de toutes ses primitives et
  recompilation déterministe depuis le contrat publié. `verify` rejoue la même
  preuve avant les oracles ; plan falsifié, primitive modifiée, contrat étranger
  ou symlink échouent fermés. Sans plan, `page_execution: null` interdit de
  revendiquer un raccord runtime généré. Zéro dépendance ou runtime ajouté.
  Restent la publication C5 dans une app de preuve, la référence visuelle
  approuvée, les cinq fichiers Angular, permission/notifications/a11y et oracle
  visuel. ADR-0067. **C5g-3 — application de preuve réelle engagée localement le
  2026-09-25 :** la conception approuvée `users-management-proof` publie un
  shell Angular standard, les trois modèles C5, le plan et la composition
  générée. Leur recompilation octet par octet et le work order raccordé sont
  testés. Le cas réel a révélé puis fermé l'ambiguïté page/collection :
  `data_binding.source_path` pointe explicitement `data` et doit correspondre à
  l'`items_field` de la primitive, sans heuristique backend. Compilation
  stricte, build, lint et tests verts ; zéro dépendance ou runtime ajouté.
  Restent une preuve visuelle approuvée, les cinq fichiers de page,
  notifications/a11y et oracle visuel. ADR-0068. **C5g-4 — autorisation fine de
  création engagée localement le 2026-09-26 :** chaque action déclare maintenant
  `authorization: none|required`. La permission C5 `users.create` reste séparée
  de l'accès authentifié de la page, est traçable au brief, compilée dans le
  plan et négociée par capability. La composition expose son état au futur
  bouton, mais revérifie aussi la permission à chaque souscription avant toute
  façade : refus typé, état `idle`, zéro POST et zéro invalidation. Le backend
  reste l'autorité ; aucun RBAC, store, bus, transport ou dépendance n'est
  ajouté. Restent la preuve visuelle, la réalisation des cinq fichiers, le
  provider hôte réel, notifications/a11y et oracle visuel. ADR-0069. **C5g-5 —
  proposition visuelle engagée localement le 2026-09-26 :** quatre captures
  synthétiques et figées couvrent `ready` et `create-failed` en desktop 1440 ×
  1024 et mobile 390 × 844. La création est proposée en panneau latéral desktop
  et vue plein écran mobile, sans design system ni dépendance supplémentaires.
  L'IA ne s'auto-approuve pas : aucun manifeste `presentation-evidence` n'est
  publié avant la revue humaine des octets. Le prochain lot, après approbation
  et fusion, figera les hashes dans le manifeste puis préparera le work order
  avant toute réalisation Angular. **C5g-6 — preuve visuelle approuvée et
  liaison engagées localement le 2026-09-26 :** l'approbation de la PR #114
  porte sur le commit exact fusionné. Les tailles et SHA-256 des quatre PNG ont
  été relus depuis ce commit puis publiés dans un manifeste fermé
  `presentation-evidence`, avec autorité `presentation-only`, états, viewports
  et contenu non fiable. La preuve C5 prépare désormais un work order portant
  simultanément ce manifeste et le `page-execution-plan`; elle vérifie les
  mappings état/viewport. Aucun fichier Angular n'est modifié dans ce lot.
  Restent la fusion de cette preuve, la régénération du work order, les cinq
  fichiers de page, le provider hôte, notifications/a11y et l'oracle visuel.
  **C5g-7 — page Angular réalisée et fusionnée le 2026-09-26 :** la PR #116 a
  été approuvée par Soumaila sur son commit exact, fusionnée, puis validée par
  la CI post-fusion. Les cinq fichiers bornés par le work order exécutent les
  trois primitives, la permission, le formulaire, les états partiels et les
  comportements a11y ; les tests isolés ne prouvaient toutefois pas encore le
  bootstrap réel de l'application. **C5g-8a — harnais navigateur déterministe
  fusionné le 2026-09-26 :** la PR #118 a été approuvée par Soumaila sur son
  commit exact, fusionnée, puis validée par la CI post-fusion. Le shell généré
  reçoit un point d'entrée hôte générique et fail-closed, attesté par son
  manifeste ; le harnais injecte séparément sa configuration runtime publique
  sans secret. Playwright démarre le vrai build, bloque toute API inconnue et
  couvre les états `ready` et `create-failed` en desktop/mobile avec quatre
  scénarios verts sur Chrome et le Chromium CI verrouillé. La CI réutilise le
  job E2E et ne produit les quatre PNG candidats que lorsque C5 ou son serveur
  partagé est affecté. Les images approuvées antérieures étant des wireframes,
  aucune comparaison pixel trompeuse ni auto-approbation n'est introduite.
  ADR-0070. Restent la revue des rendus réels, un nouveau work order pour les
  corrections retenues, puis la baseline Chromium bloquante et la comparaison
  comportementale finale. **C5g-8b — corrections vérifiées localement le
  2026-09-28 :** ADR-0071 arbitre puis le nouveau work order borne les
  corrections de libellés, pagination, toast, hiérarchie d'erreur et responsive
  mobile. Le bouton reste désactivé tant que l'email en conflit n'est pas
  modifié ; l'édition efface le feedback périmé. Les cinq résultats mobiles
  restent rendus : le wireframe ne peut ni affaiblir la validation serveur ni
  masquer des données. Compilation, build, lint, tests Angular zoneless et les
  quatre scénarios Playwright sont verts. La PR #119 a été approuvée par
  Soumaila sur son commit exact, fusionnée, puis validée par la CI post-fusion.
  Les PNG restent candidats. **ADAPT-1 — doctrine officielle formalisée
  localement le 2026-09-28 :** ADR-0072 et le guide
  `ui-adaptative-references-officielles.md` hiérarchisent contrats, WCAG, preuve
  de présentation, Material 3, Android Adaptive et Angular Material/CDK. C5 est
  classé liste + panneau de tâche/support, pas `list-detail` ; les classes
  décrivent la fenêtre, jamais l'appareil. Aucun seuil Android `dp` n'est copié
  en CSS et Material reste opt-in. Restent l'approbation/fusion de cette
  doctrine, une preuve `medium`, les tests de resize sans perte d'état ni
  réseau, puis la baseline Chromium calibrée sur les viewports approuvés. Le lot
  **ADAPT-2a** produit localement les candidats `medium` à `1024 × 768` et
  verrouille `799/800/801px`. Le resize d'une session remplie conserve page,
  filtre, formulaire, erreur et focus, avec égalité exacte des requêtes API
  avant/après. Aucun fichier de page ni dépendance UI n'est modifié. Restent la
  revue humaine des deux PNG, puis le mode `expanded` persistant sans focus trap
  avant toute baseline bloquante. La revue M3 rouvre aussi l'action compacte :
  comparer bouton de heading borné et FAB étendu, sans règle `create → FAB`,
  puis prouver scroll, non-recouvrement, focus, permission et safe area. Dossier
  : `c5-adapt2-preuve-medium-resize-2026-09-28.md`. **Audit de placement
  multi-fenêtre ajouté localement le 2026-09-28 :** l'analyse couvre désormais
  chaque région du scaffold, les largeurs `320` à `2560px`, les hauteurs
  compactes, zoom/reflow, orientation, contenu long et clavier virtuel. Deux
  blockers précèdent la baseline : `Appliquer/Effacer` sont masqués en compact
  et le mode `expanded` persistant n'existe pas. Restent la revue de l'audit,
  trois candidats cohérents, puis seulement le work order UI et la calibration.
  Le porteur produit a approuvé l'audit et sa séquence le 2026-09-28 ; la revue
  technique de la PR reste requise. Les choix de rendu précis de l'action
  principale et de `updated_at` seront vérifiés dans les candidats, sans bloquer
  la clôture documentaire. Dossier :
  `c5-adapt2-audit-placement-multifenetre-2026-09-28.md`. **ADAPT-3a — liaison
  de l'audit engagée localement le 2026-09-28 :** après approbation, fusion de
  la PR #121 et CI post-fusion verte sur le SHA exact, l'audit est ajouté au
  manifeste de présentation comme `design-brief` Markdown content-addressed,
  global aux viewports et sans autorité métier. Aucun fichier de page n'est
  modifié dans ADAPT-3a. **ADAPT-3b — défaut des filtres compacts corrigé
  localement le 2026-09-28 :** après approbation/fusion de la PR #122 et CI
  post-fusion verte, un scénario Playwright `390 × 844` échoue d'abord sur
  `main`, puis prouve un disclosure sans réseau, `Appliquer` et `Effacer`
  visibles et hauts de `44px`, le filtre transmis et son effacement. Le work
  order régénéré borne la réalisation aux cinq fichiers de page. Un seul DOM est
  conservé ; recherche, compteur, état `aria-expanded` et appels de composition
  sont aussi couverts en test de composant. Restent la revue/fusion, puis les
  candidats compact/medium/expanded, les décisions FAB et `updated_at`, le
  contraste et la baseline. **ADAPT-4a — candidats de composition proposés
  localement le 2026-09-28 :** après approbation/fusion de la PR #123 et CI
  post-fusion verte, trois wireframes content-addressables matérialisent le FAB
  compact étendu, le side sheet `medium` temporaire et modal, et le pane
  `expanded` persistant non modal. Le dossier impose un DOM/action uniques, la
  parité conservatrice de `updated_at`, les frontières d'autorité et les
  critères de refus de Soumaila. Aucun fichier Angular, manifeste approuvé, work
  order ou dépendance n'est modifié avant la décision produit et la revue
  technique. La disposition, le FAB compact et `updated_at` ont ensuite été
  approuvés par le porteur produit ; Soumaila a approuvé le SHA exact, fusionné
  la PR #124, et la CI post-fusion est verte. **ADAPT-4b — liaison des preuves
  engagée localement le 2026-09-28 :** le manifeste retire de son autorité
  `mobile-ready` et `desktop-create-error`, désormais contradictoires, sans
  supprimer leurs fichiers historiques. Il conserve les références compatibles
  et ajoute les trois PNG approuvés avec leurs tailles, SHA-256, états et
  viewports exacts. La preuve de publication refuse tout retour silencieux des
  références remplacées. Aucun fichier Angular, work order publié ou dépendance
  n'est modifié dans ce lot. Soumaila a ensuite approuvé le SHA exact de la PR
  #125 et l'a fusionnée ; ses 17 checks et la CI post-fusion sont verts.
  **ADAPT-5a — oracles adaptatifs engagés localement le 2026-09-28 :** six
  scénarios Playwright couvrent FAB/non-recouvrement, parité `updated_at`,
  modalité et focus, pane `expanded`, frontières largeur/hauteur, continuité,
  silence réseau et permission. Cinq reconnaissent uniquement la signature
  historique exacte comme échec attendu, sans `skip` ni `todo` ; neuf scénarios
  passent réellement. Le work order publié depuis `main` refuse ensuite la
  modification du harnais hors racine autorisée, comme attendu. Soumaila a
  approuvé le commit exact de la PR #126 et l'a fusionnée ; les 17 checks de PR
  et la CI post-fusion sont verts. **ADAPT-5b — cohérence des oracles engagée
  localement le 2026-09-28 :** la revue avant work order retire le scénario
  `desktop-create-error` devenu sans autorité en ADAPT-4b, supprime une largeur
  `520px` redondante qui contredisait le mode `medium` approuvé, et remplace
  l'inspection de `cdktrapfocus` par des preuves comportementales de confinement
  et de liberté du focus. Le harnais conserve cinq écarts attendus et huit
  succès réels. Soumaila a approuvé la PR #127 sur
  `98e8be89b57156a7ba957e5788ed8bb416542896`, l'a fusionnée dans
  `1eac9a2aa2251faa12fb1842fcb2fc8dbfe9808a`, et la CI post-fusion `36449207951`
  est verte. **ADAPT-5c — réalisation adaptative fusionnée :** le work order
  `31407ceadaaee8dbca41ee3b6cd9fed18acdbbab3e1cee6b3a48b29fb3bbe7e3` borne les
  cinq fichiers de page ; la PR #128 réalise les treize scénarios sur
  `7fbe158e21bcb5a0067c51b2770cd8739294806a`. Soumaila l'a approuvée et
  fusionnée dans `eff4d2d405e5cd884a8c5fac1557c99f2a87706e` ; les 17 checks de
  PR et la CI post-fusion `36462839705` sont verts. **ADAPT-6a — décision de
  filtrage multi-fenêtres fusionnée le 2026-09-28 :** ADR-0073 et le dossier
  `c5-adapt6-filtres-multi-fenetres-2026-09-28.md` figent un état unique
  `applied`/`draft`, un bottom sheet compact à navigation interne, un side sheet
  `medium` modal et un pane `expanded` persistant/repliable. Quinze filtres sont
  hiérarchisés en essentiels et groupes métier ; `Réinitialiser` n'émet aucun
  GET et `Appliquer` en émet au plus un. Soumaila a approuvé le SHA
  `94823549a09a8f39df0979db273c64fcdf0e1951`, l'a fusionné dans
  `0c6ff7b25eda3d407afffda27a7629174d015d87`, et la CI post-fusion `36465758895`
  est verte. **ADAPT-6b — références visuelles approuvées :** quatre PNG
  déterministes avec sources SVG couvrent sommaire et détail du même bottom
  sheet compact, side sheet `medium` et pane `expanded`. Aucun filtre absent du
  contrat C5 n'est inventé pour simuler artificiellement quinze champs. Soumaila
  a approuvé le commit exact `81dd77e3633eada14fc1940f4a0c1cb4338aec87`, la PR
  #130 a été fusionnée dans `9b1792c9afbb31c906c69af9068a6d2e498ca043`, et la CI
  post-fusion `36471376072` est verte. **ADAPT-6c — publication
  content-addressed fusionnée :** les quatre PNG et leur brief visuel stable
  entrent dans `presentation-evidence` ; les anciennes images qui montrent
  encore les filtres en ligne quittent l'autorité active sans être supprimées.
  Le brief ADAPT-2 déclare la supersession ciblée de sa section filtres et
  reçoit une nouvelle empreinte. Aucun fichier Angular, work order ou dépendance
  n'est modifié. Soumaila a approuvé le commit exact
  `2063b971e05cc77aac99848f336f1bc34709d7e1`, la PR #131 a été fusionnée dans
  `d7874331583bd9ac61f84fdf96a73d3aa617c225`, et la CI post-fusion `36498236321`
  est verte. **ADAPT-6d — oracles engagés localement :** dix scénarios
  Playwright couvrent bottom sheet compact, `draft`/`applied`, réseau,
  modalité/focus medium, pane expanded, stress géométrique de quinze champs,
  chips, resize, frontières, unicité DOM et fermeture du contrat. Ils
  reconnaissent seulement la signature inline historique exacte et donnent
  `10 passed` en 30,2 s comme échecs attendus, sans `skip` ni `todo` ; le
  passage complet du 2026-09-29 conserve les treize succès existants et termine
  à `23 passed` en 39,3 s. Le stress de densité clone des groupes uniquement
  dans le navigateur, `inert` et `aria-hidden`, sans nouveau filtre métier ni
  requête. Aucun fichier de page, work order ou dépendance n'est modifié. Le
  build production est vert mais rappelle une contrainte de réalisation :
  `page.component.scss` pèse déjà `6,47 kB` pour un plafond bloquant de `8 kB` ;
  remplacer les règles historiques sans relever ni contourner ce budget.
  Soumaila a approuvé le commit exact
  `7daea25440b2b1abce246a280793da285d2278ff`, puis a fusionné la PR #132 dans
  `6a630046195045fbe3eb841acd72bd5f895689ad` ; la CI post-fusion `36504104906`
  est verte. **ADAPT-6e — cohérence du harnais engagée localement :** une
  réalisation jetable a prouvé les dix oracles mais révélé que le harnais de
  présentation exigeait encore un `select` Profil fermé dans le DOM, en conflit
  direct avec l'oracle d'unicité. La preuve Profil est déplacée dans le
  formulaire réellement ouvert et le scénario compact attend `Réinitialiser`
  sans réseau puis `Appliquer` avec un GET unique. Le passage complet sur l'UI
  historique reste vert à `23 passed`, avec onze échecs attendus bornés par la
  signature inline exacte et douze succès réels. Aucun fichier Angular, work
  order ou dépendance n'est modifié. Soumaila a approuvé le commit exact
  `397d85d8ce28608da631e39aa1f5e7ba4e954997`, fusionné la PR #133 dans
  `4e65d8fb3fe8e14efdb1000c76f2577364198b18`, et la CI post-fusion `36530012640`
  est verte. **ADAPT-6f — réalisation fusionnée et clôture technique :** le work
  order `7db39bbe0856b8fce04f9aff6ac38ca1509b933886c35bc0fbe422561dd1d014`
  limite la modification aux cinq fichiers de page ; quatre sont modifiés.
  Bottom sheet compact, side sheet `medium`, pane `expanded`, séparation
  `draft`/`applied`, chips, resize sans réseau et unicité DOM sont prouvés par
  26 tests Angular et 23 scénarios Playwright réellement verts. Le style reste à
  `7,74 kB` sous le plafond bloquant de `8 kB`. Soumaila a approuvé la PR #134
  sur `d836886009e14b368ed48b94941c0462818b42a1`, l'a fusionnée dans
  `8a6227a7b8eacb25525e188637e91694f15fbdd2`, et les 17 contrôles de PR ainsi
  que la CI post-fusion `36534048265` sont verts. ADAPT-6 est clos techniquement
  ; restent la décision séparée de baseline Chromium prévue par ADR-0071 puis la
  revue C6 de promotion. **ADAPT-7 — accessibilité compacte avant baseline :**
  la revue visuelle valide les trois dispositions mais détecte que le sous-écran
  compact garde le nom accessible `Filtres` et ne transfère pas le focus vers
  son contrôle. ADAPT-7a ajoute deux oracles Playwright en échec attendu
  uniquement pour la signature historique exacte (`aria-label="Filtres"` sans
  `aria-labelledby`) ; le passage ciblé reste vert à `10 passed`, dont deux
  échecs attendus et huit succès réels, et le passage complet à `23 passed`,
  dont vingt-et-un succès réels. Après revue et fusion, ADAPT-7b devra
  recalculer le work order, corriger seulement la page, convertir les dix cas en
  succès réels, puis céder le chemin critique à ADAPT-8 avant la baseline
  Chromium. Une réalisation jetable a ensuite révélé qu'un scénario de
  présentation conservait un locator fondé sur le nom constant `Filtres` et
  devenait introuvable dès que le détail prenait correctement le nom `Profil`.
  **ADAPT-7a2** corrige d'abord ce harnais, avec échec attendu limité à
  `aria-label="Filtres"` sans `aria-labelledby`; aucun runtime ni work order
  n'est modifié. Soumaila a approuvé le commit
  `cedb60d4a2f640674419a51740796d4c7a572986`, fusionné par la PR #139 dans
  `bdb69077664eb589815b29f20144e8eef6ae22eb`; les 17 contrôles de PR et la CI
  post-fusion `36584337755` sont verts. **ADAPT-7b — réalisation fusionnée :**
  le work order frais
  `a9abe5a184697de6a54b71943d7f140dcbe441c367a279e2d8b20082f249278d` confine la
  correction aux fichiers de page. Seuls le template et le contrôleur sont
  modifiés pour lier le nom accessible au titre visible, cibler le premier
  contrôle à l'ouverture et restituer le focus au critère quitté. Les 10 oracles
  adaptatifs, les 23 scénarios Playwright, les 26 tests Angular, le lint, le
  build production et l'Oracle confiné sont verts. Soumaila a approuvé le commit
  exact `56a71baf4db9adbcd8ce6d0920ec1eec64f1ed30`, fusionné par la PR #140 dans
  `eb8be265e5843d196cff7bf10c6372e5f212f7de`. Les 17 contrôles de PR et la CI
  post-fusion `36591923635` sont verts. ADAPT-7 est clos. **ADAPT-8 — filtres
  progressifs Desktop/Medium :** la décision produit du 2026-09-29 conserve les
  conteneurs et l'état `draft`/`applied` d'ADAPT-6, mais demande que les
  critères du brouillon soient présentés sous forme de blocs actifs, repliables
  et supprimables dans les fenêtres `medium` et `expanded`. `Ajouter un filtre`
  ne propose que les champs contractuels encore disponibles. Les chips
  extérieures restent réservées aux valeurs réellement appliquées. Aucun
  comportement AG Grid non contractuel ni aucune dépendance de grille n'est
  adopté. ADAPT-7 est clos et la décision ADAPT-8 est fusionnée. Les six
  références Medium/Expanded zéro, un et plusieurs filtres sont approuvées :
  recherche dans la barre interne du tableau, raccourcis serveur `Profil`,
  `Rôle`, `Statut`, et panneau non modal superposé aux colonnes sans les
  redimensionner. **ADAPT-8c est fusionné :** Soumaila a approuvé le commit
  exact `c1aba98edb910f2f9149b0ee669c74809d66f468`, fusionné par la PR #144 dans
  `fe9e3e558539ef062173febfe17fcd5eb6ee2754` ; les 17 contrôles de PR et la CI
  post-fusion `36644233400` sont verts. **ADAPT-8d est fusionné :** neuf oracles
  futurs couvrent intégration au tableau, raccourcis serveur, overlays
  Medium/Expanded, blocs progressifs, brouillon, fermeture, resize et stress de
  quinze blocs. Quatre signatures historiques exactes produisent neuf échecs
  attendus sans `skip` ; les dix oracles adaptatifs existants restent dix succès
  réels. Soumaila a approuvé le commit exact
  `44e6b95ae6dc1d158b060e2e3d3438bdab5ee74c`, fusionné par la PR #167 dans
  `82a9f7cf9c267af8b6100c80f1d50a71375eca15` ; les 17 contrôles de PR et les 17
  jobs de la CI post-fusion `36826709105` sont verts. **ADAPT-8d2 est
  fusionné.** Trois oracles ADAPT-6 devenus contradictoires — modal Medium,
  panneau adjacent Expanded et fieldset groupé — sont retirés au profit des
  oracles progressifs plus forts déjà fusionnés. Les sept invariants transverses
  restants acceptent l'ancienne et la future structure sans relâcher réseau,
  brouillon, resize, frontières, unicité ou neutralité backend. Soumaila a
  approuvé le commit exact `baa9218300a4efe3e5bf827adde808dfc3fc4690`, fusionné
  par la PR #168 dans `8383a06ad8b6e45fe2968f7d8c5b83219588f8b2` ; ses 17
  contrôles sont verts. **ADAPT-8e est fusionné et ADAPT-8 est clos
  techniquement :** le runtime réalise le panneau progressif Medium/Expanded
  avec Angular Aria 22.2.1, conserve la séparation `draft`/`applied`, les
  raccourcis serveur, les frontières réseau et la neutralité backend, puis
  convertit les neuf écarts futurs en succès réels. La dépendance officielle est
  déclarée avec son usage, sans exemption Knip. Soumaila a approuvé le commit
  exact `7a894296f407dcdfc80df545448976fb5513dbfe`, fusionné par la PR #171 dans
  `b70037c51387b309752965e9a2ebf9e3c317919b` ; ses 17 contrôles et la CI
  post-fusion `36904438086` sont verts. Décision détaillée :
  [`c5-adapt8-filtres-progressifs-desktop-medium-2026-09-29.md`](./c5-adapt8-filtres-progressifs-desktop-medium-2026-09-29.md),
  ADR-0074 accepté. Dossier alors approuvé, supprimé du dépôt le 2026-10-10
  (ADR-0099) et consultable dans Git au commit `ea31ecf7` :
  `examples/users-management-proof/presentation/progressive-filter-candidates/`.
  Le porteur produit a reconfirmé explicitement l'intégralité de ce dossier le
  2026-09-30, sans changement d'octet ni d'autorité publiée. **ADAPT-10 —
  historique, géométrie retirée par ADAPT-12 ci-dessous :** la décision produit
  du 2026-09-29 remplaçait le tiroir C5 étroit, pleine hauteur et non modal en
  `expanded` par une tâche de création modale aux trois classes de fenêtre. La
  surface survole la liste sans la redimensionner ; header et footer restent
  fixes, le corps seul défile, et la taille naturelle est bornée par l'espace
  utile. Compact restait en une colonne depuis le bas, Medium utilisait une
  surface latérale droite d'une colonne, tandis qu'Expanded centrait un dialogue
  à deux colonnes au maximum avec `Email` pleine largeur. Ce centrage distingue
  la création modale du panneau de filtres latéral. L'ordre canonique est `Nom`,
  `Prénom`, `Email`, `Téléphone`, `Profil`. Un submit invalide focalise la
  première erreur sans POST ; un conflit email conserve le brouillon ; un succès
  ferme, rafraîchit exactement une fois et restitue le focus. Aucun runtime,
  work order, contrat API ou composant partagé n'est modifié dans ADAPT-10a.
  **ADAPT-10a est fusionné :** Soumaila a approuvé le commit exact
  `9057d9f142f160eb66e044b3695c67093a58733d`, fusionné par la PR #145 dans
  `0d64a41acd24373b0490871597a2e530400f0978` ; les 17 contrôles de PR et la CI
  post-fusion `36648684833` sont verts. **ADAPT-10b est validé par le porteur
  produit :** sept références déterministes couvrent les trois géométries,
  l'état vierge, le clavier compact, la soumission invalide, le conflit email et
  la soumission en cours. Un second rendu Chromium reproduit leurs empreintes
  octet par octet. Elles restent `candidate-only`, hors du manifeste actif,
  jusqu'à leur revue technique et leur publication séparée par ADAPT-10c ; aucun
  runtime, contrat API, work order ou dépendance n'est modifié. Dossier candidat
  historique, supprimé du dépôt le 2026-10-10 (ADR-0099) et consultable dans Git
  au commit `ea31ecf7` :
  `examples/users-management-proof/presentation/historical/adaptive-create-candidates/`.
  **ADAPT-10c est fusionné :** le manifeste actif publie exactement les sept PNG
  approuvés avec leurs tailles, SHA-256, viewports, usages et états de page
  résolus. La référence progressive Expanded existante reste l'unique
  `primary-layout` ; les créations ajoutent uniquement des autorités
  `responsive-layout`, `feedback` et `state-reference`. Un oracle compare les
  sept sources résolues, chemins et empreintes octet par octet et maintient les
  anciens identifiants et chemins rejetés hors du work order. Le test de
  publication C5 passe 4/4 sans modifier runtime, contrat API, work order,
  dépendance ou capture tierce non suivie. Soumaila a approuvé le commit exact
  `86d682957e4174ae0b02bca4d383119e55c50249`, puis fusionné la PR #154 dans
  `0fa59c6620944595ba48958a90096601ee6bdcf0` ; les 17 contrôles de PR et la CI
  post-fusion `36711358347` sont verts. **ADAPT-10d est engagé localement :**
  onze scénarios Playwright dédiés couvrent géométries Compact/Medium/Expanded,
  ordre et focus, validation sans POST, confirmation d'abandon, conflit email,
  mono-vol, succès, resize et reflow. Neuf écarts sont attendus uniquement sur
  leur signature historique exacte ; mono-vol et succès restent deux succès
  réels. Le harnais de présentation remplace cinq attentes devenues
  contradictoires et trois oracles de composant bornent validation, focus email
  et modalité Expanded. Le passage local donne 11/11 sur la suite dédiée (9
  attendus, 2 réels), 13/13 sur la présentation (5 attendus, 8 réels), 30/30
  côté Angular (3 attendus, 27 réels) et 44/44 sur la régression navigateur
  complète (14 attendus, 30 réels) ; lint et build production sont verts. Aucun
  runtime, contrat API, work order ou dépendance ne change. **ADAPT-10e et
  ADAPT-10f sont fusionnés :** Soumaila a approuvé le commit exact
  `aa459f27ff292eb4a3ea96f1f0abe096b1cff511`, fusionné par la PR #158 dans
  `95795b02fa1c05db69d4d9c0853c004be7a52826` ; la CI post-fusion `36738346073`
  est verte. Il a ensuite approuvé le commit exact
  `c47c5057cda0843b2831092882d3635ca95b84ab`, fusionné par la PR #159 dans
  `636feac8d982233ca54eac9045d3cf81a815171b` ; les 17 jobs de la CI post-fusion
  `36794101702` sont verts. La surface de création adaptative et son alignement
  visuel final sont réalisés ; ADAPT-10 est clos. Décision détaillée :
  [`c5-adapt10-surface-creation-adaptative-2026-09-29.md`](./c5-adapt10-surface-creation-adaptative-2026-09-29.md),
  ADR-0076 alors accepté, désormais retiré. **ADAPT-12 — correction de
  l'autorité de création :** la revue du 2026-10-03 retire ADR-0076 comme
  autorité active : sa matrice par breakpoint, ses fourchettes de largeur et son
  nombre de colonnes ne sont imposés par aucune des sources officielles
  vérifiées. ADR-0081 choisit désormais la famille de surface selon la tâche,
  puis son dimensionnement selon l'espace utile. **Implémentation locale en
  cours :** le runtime utilise un dialogue plein écran en espace étroit, un
  dialogue centré ailleurs et un reflow une/deux colonnes piloté par la largeur
  intérieure. Les 24 scénarios ciblés sont de vrais succès et conservent les
  invariants de modalité, focus, validation, réseau, brouillon, resize, zoom 200
  % et absence de scroll horizontal. L'ancienne paire visuelle et son protocole
  ont alors été archivés avec `authority: none`, puis supprimés du dépôt le
  2026-10-10 (ADR-0099) ; aucune nouvelle baseline visuelle C5 n'est publiée par
  ce lot. **DATA-VIEW-0 — décision et corpus de capacités :** le composant
  `table` de `cmz-backoffice` à
  `feat/config@f064d1d8e50190cd33e9ace096d51710d2474f2f` est retenu comme corpus
  empirique de besoins et contre-exemple architectural, jamais comme dépendance,
  autorité visuelle ou code à copier. ADR-0078 impose des capacités optionnelles
  et explicites : `list-query` garde lecture/pagination/tri/filtres,
  `action-request` garde mutation/permission/effets/invalidation, et le plan de
  page relie les nœuds sans créer une quatrième primitive `data-view`. Une
  réalisation locale est permise au premier cas ; une primitive partagée exige
  un second cas indépendant, un contrat stable et des oracles communs. Audit et
  séquence :
  [`data-view-capabilities-cmz-backoffice-2026-10-01.md`](./data-view-capabilities-cmz-backoffice-2026-10-01.md).
  **ADAPT-11a — réalisé localement le 2026-10-02 :** un HTML paramétrable et un
  script Playwright borné reconstruisent les six intentions validées en
  Medium/Expanded. Un second rendu reproduit leurs SHA-256 octet par octet ; les
  PNG conservent les dimensions d'origine et pèsent de 177 681 à 203 125 octets,
  sous le plafond de 1 Mo. Le manifeste publie un brief et les six PNG sans
  retirer les quinze autorités progressives et création déjà actives. L'oracle
  dédié vérifie en plus les sources de reproduction, l'IHDR, le poids, les
  dimensions et les hashes ; la publication C5 passe 5/5. Aucun runtime, contrat
  API, work order ou dépendance ne change. Les originaux locaux restent
  conservés jusqu'à la revue, la fusion et la CI post-fusion. **Correction
  d'autorité du 2026-10-03 :** la revue approfondie conclut que ces six images
  ne doivent plus guider un humain ou un LLM : elles mélangent des capacités
  absentes du contrat, leur variante `medium` mesure 1448 px et leur HTML de
  reproduction n'est pas une implémentation accessible. Elles sont déplacées
  sous `presentation/historical/`, retirées du manifeste actif et conservées par
  un manifeste `authority: none` validé par schéma, dimensions et hashes.
  L'oracle interdit leur republication. ADR-0083 définissait alors trois
  autorités : preuve de page, exemple générique de mise en page et archive.
  ADR-0099 la supersède le 2026-10-10 : les archives sont supprimées, Git en est
  la mémoire, et deux catégories seulement restent dans l'arbre.
  **DATA-VIEW-LAYOUT-1 — exemples génériques approuvés :** six PNG
  Medium/Expanded et cinq PNG Compact sont reconstruits de façon déterministe,
  liés par SHA-256 et publiés comme `presentation-layout-example-set` avec
  `authority: layout-guidance-only`. Ils illustrent toolbar de collection,
  recherche locale, table/rail, cartes, actions optionnelles et filtres
  progressifs sans autoriser une capacité, un endpoint ou une permission. Le
  catalogue
  [`examples/presentation/README.md`](../../examples/presentation/README.md) les
  rend découvrables ; un oracle refuse les manifestes orphelins, valide le
  schéma et exige la couverture `compact`/`medium`/`expanded`. Cette autorité
  générique ne remplace ni la preuve runtime C5 ni les nouveaux candidats de
  création exigés par ADAPT-12. **COMPOSED-LAYOUT-1 — validation humaine du
  2026-10-07 :** trois exemples composés Compact, Medium et Expanded assemblent
  le shell et la vue de données déjà approuvés. Leurs octets et SHA-256 sont
  verrouillés ; leur statut devient `approved-example`. Leur autorité reste
  strictement `layout-guidance-only` : ils ne deviennent ni preuve C5, ni
  contrat de capacités, et toute réalisation doit encore retirer les commandes
  absentes de son contrat puis fournir ses propres preuves runtime.
  **WORKSPACE-TABS-1 — décision Staff et première tranche runtime engagées
  localement le 2026-10-04 :** la barre représente de vraies vues de travail
  ouvertes, pas un historique de routes. ADR-0084 exige qu'un changement
  d'onglet rattache la même instance Angular et conserve formulaires, erreurs,
  filtres, sélection et état local. `Tableau de bord` est épinglé ; chaque autre
  vue est fermable individuellement, tandis qu'un menu secondaire regroupe les
  fermetures globales. Une `RouteReuseStrategy` sélective, la destruction
  officielle des handles, un lifecycle `active/suspended` et une capacité
  mémoire mesurée rendent cette promesse explicite et testable. Le contrat
  [`workspace-vues-vivantes-accessibilite-2026-10-04.md`](./workspace-vues-vivantes-accessibilite-2026-10-04.md)
  fixe identité, permissions, garde dirty, réseau, nettoyage, clavier Tabs,
  overflow horizontal sans `Plus (n)` permanent et quinze familles d'oracles.
  Deux PNG génériques Medium/Expanded sont publiés dans
  [`workspace-shell-layout-examples`](../../examples/presentation/workspace-shell-layout-examples/README.md)
  comme `approved-example` après validation visuelle humaine : leur autorité
  reste limitée à la disposition du shell et n'autorise aucune capacité métier
  ni preuve runtime. Le vieux couple mort
  `TabService`/`CustomRouteReuseStrategy` est remplacé par un shell réellement
  routé, un registre mémoire borné et une stratégie de handles exacts. Un test
  avec le Router réel prouve même instance et état conservé ; un second prouve
  la destruction du composant lors d'une fermeture active ; un stress de 100
  cycles confirme 100 créations, 100 destructions et zéro handle fermé résiduel.
  Le cache ne prend que le premier composant sous `workspaceRoot`, afin qu'une
  route composant enfant ne puisse jamais écraser le handle parent. Dashboard
  épinglé, fermeture MRU, confirmation dirty, limite explicite sans éviction,
  navigation clavier APG et overflow mesuré sont câblés. Angular Aria Toolbar
  est utilisée ; Tabs reste une implémentation APG locale justifiée par le
  panneau Router unique et les actions de fermeture sœurs. Tailwind porte les
  utilitaires stables du template ; le SCSS scopé conserve nesting,
  pseudo-éléments, focus partagé, scrollbar multi-moteur et mouvement réduit,
  sans double autorité de style. Deux parcours Chromium authentifiés contre le
  mock local prouvent désormais le vrai shell : instance et état Dashboard
  conservés sans GET au switch ou au resize, clavier/overflow/fermeture ; puis
  formulaire pilote dirty conservé, confirmation annulable, URL paramétrée
  exacte, destruction sans POST et focus restitué. La directive générique
  `[cmzWorkspaceDirty]` fournit le raccordement réutilisable. Avant promotion
  complète, restent le parcours humain VoiceOver/NVDA et le zoom navigateur
  multi-OS, le raccordement futur des pages polling au lifecycle, le déploiement
  dirty sur les autres formulaires et le transport backend d'un nouveau snapshot
  de droits. **WORKSPACE-TABS-2 — révocation locale engagée le 2026-10-04 :**
  chaque vue mémorise désormais le chemin réellement contrôlé par `pathsGuard`,
  sans table de mapping parallèle. Un monitor réactif compare les vues vivantes
  au snapshot `StorePathsService.paths` : une vue suspendue perdue est détruite,
  une vue active — même `dirty` — rejoint une survivante puis est détruite, et
  tout échec de sortie purge le workspace et ferme la session. Les tests
  couvrent le vrai `DetachedRouteHandle`, l'enregistrement tardif, le snapshot
  absent fail-closed, l'exception observable et le reload malgré une panne de
  stockage. Cette tranche n'invente aucun polling, WebSocket ou endpoint : la
  livraison d'un nouveau snapshot distant reste à brancher seulement lorsqu'un
  contrat backend réel le fournit. **WORKSPACE-TABS-3 — accessibilité et RTL
  réalisés localement le 2026-10-04 :** deux oracles Chromium authentifiés
  vérifient la structure Tabs et ses relations ARIA avec `axe-core`, le texte
  agrandi à `200 %`, le focus clavier visible, la navigation cyclique selon le
  sens visuel, le rail RTL suivant/précédent et le confinement du menu dans le
  viewport. Tailwind porte désormais les espacements, séparateurs et alignements
  logiques ; l'ancrage physique du menu reste une exception prouvée par sa
  géométrie RTL. Cette tranche ne revendique pas une validation lecteur d'écran
  : VoiceOver/NVDA et le zoom navigateur multi-OS restent des parcours humains
  séparés. **WORKSPACE-TABS-4 — profil mémoire production réalisé localement le
  2026-10-05 :** un target Playwright isolé du smoke PR exécute 50 cycles
  d'échauffement, 100 cycles Router mesurés puis quatre passes `1 → 8 → 1` sur
  huit pages représentatives. CDP force le GC et mesure heap, documents, nœuds
  et écouteurs ; les artefacts JSON sont publiés par le nightly. Les 100 cycles
  conservent exactement `395` nœuds et `59` écouteurs, avec `594 052` octets de
  croissance heap sous le budget `1 MiB`. Les huit vues ajoutent `4 183 476`
  octets sous le budget `8 MiB`, refusent la neuvième sans éviction et
  atteignent après échauffement un plateau de `244` nœuds/`39` écouteurs à la
  fermeture. La limite `8` est donc calibrée pour les pages actuelles, sans
  devenir une constante universelle. L'investigation a aussi corrigé le recalcul
  overflow post-rendu, la destruction/race async OpenLayers (`dispose()`
  enregistré avant le premier `await`) et la clé d'actions du mock production.
  **Parité ReactJS explicitement non acquise :** le contrat est formulé au
  niveau produit et ses scénarios navigateur seront partagés, mais ReactJS exige
  encore un adaptateur natif distinct prouvant conservation de l'instance,
  suspension des effets, destruction, réseau, sécurité, dirty et accessibilité.
  Il est interdit de traduire mécaniquement `RouteReuseStrategy` ou de déclarer
  la parité sur la seule présence du renderer React existant. **WORKSPACE-TABS-5
  — qualification de primitive React engagée le 2026-10-05 :** quatre scénarios
  natifs React 19.3 vérifient dans le runner `jsdom` la conservation du DOM et
  du state, l'indépendance de deux vues, le nettoyage puis redémarrage des
  Effects et la destruction à la fermeture. Le redémarrage démontre qu'un GET
  dans un Effect de montage violerait le contrat « aucun GET au switch » : le
  futur hôte devra prouver sa politique de données sur une application et un
  navigateur réels. La gate complète reste verte (`442` tests cœur, `69`
  Angular, `57` ReactJS). Le
  [contrat de l'adaptateur React](./workspace-react-adapter-scope-2026-10-05.md)
  fixe les oracles de sortie sans revendiquer la parité. **WORKSPACE-TABS-6 —
  première tranche d'hôte React exécutable engagée localement le 2026-10-06 :**
  une SPA Nx/Vite distincte utilise React Router `8.4.0` en mode déclaratif et
  maintient une frontière `Activity` stable par route ouverte. Le registre
  externe consommé via `useSyncExternalStore` sépare l'identité des vues du
  cycle de rendu ; le cache/déduplication de données vit au-dessus des vues
  suspendues. Trois scénarios Vitest et deux parcours Chromium prouvent même
  instance, champ non contrôlé conservé, historique précédent/suivant, zéro
  GET/POST au switch, GET initial unique, démontage au close et état local
  vierge à la réouverture. Le parcours est conditionnellement câblé dans le job
  `e2e-smoke` existant. Cette tranche ne prouve pas encore paramètres/fragments,
  permissions/révocation, dirty, capacité/mémoire, ressources longues ni
  accessibilité complète ; la parité React reste donc explicitement non acquise.
  Le manifeste de bibliothèques de l'app est gouverné avec un catalogue vide ;
  sa plateforme est recoupée avec un import AST réel du plugin Vite React
  officiel, sans faux target Nx ni reconnaissance d'un commentaire.
  **WORKSPACE-TABS-7 — contexte d'activation React exact engagé localement le
  2026-10-06 :** le chemin canonique reste l'unique identité de vue ; query
  params et fragment ne créent ni deuxième tab ni deuxième frontière `Activity`.
  Le registre conserve séparément la dernière URL exacte de chaque chemin ouvert
  et la restitue au switch. Fermer une vue détruit aussi ce contexte. Un
  quatrième scénario Vitest et un troisième parcours Chromium exigent query +
  fragment octet-stables — y compris paramètres répétés, `%2F` et `+` —, même
  instance, même état local, une seule tab et un seul GET. Cette tranche ne
  persiste rien après reload et n'autorise pas plusieurs instances d'une route
  dynamique. À ce jalon restaient permissions/révocation, dirty,
  capacité/mémoire, ressources longues et accessibilité complète avant toute
  déclaration de parité React. **WORKSPACE-TABS-8 — permission/révocation React
  engagée localement le 2026-10-06 :** le catalogue porte l'`accessPath` exact
  et un snapshot fourni par le host filtre toute vue protégée avant montage.
  Route directe interdite, révocation active ou suspendue et tentative par
  l'historique détruisent la frontière sans nouveau GET. La révocation annule
  aussi le fetch en vol et purge le cache, même si la vue était déjà fermée ;
  réautoriser puis rouvrir exige une nouvelle instance, un état local vierge et
  un nouveau GET. Neuf tests Vitest et quatre parcours Chromium passent. À cette
  tranche, le proof ne découvrait pas les droits distants et ne couvrait pas
  encore fin/changement de session, garde dirty, capacité/mémoire, ressources
  longues ni accessibilité complète ; `WORKSPACE-TABS-9` complète ensuite le
  cycle de session. **WORKSPACE-TABS-9 — cycle de session React engagé
  localement le 2026-10-06 :** session et accès sont deux snapshots externes
  immuables mais liés par `sessionKey` et `subjectKey`; les droits d'une
  ancienne incarnation échouent fermés, même pour le même sujet. Le couple
  devient la `key` native du `WorkspaceRuntime` : fin ou remplacement démontent
  donc registre, Dashboard épinglé, vues `Activity`, cache et état local sans
  synchronisation dérivée dans un Effect. Le cleanup annule le GET en vol. La
  déconnexion remplace l'URL par `/signed-out` et l'historique ne ressuscite
  rien ; un remplacement réévalue l'URL courante avec les seuls droits de la
  nouvelle session, sans politique Dashboard inventée. Seize tests Vitest, six
  parcours Chromium et trois mutants passent. À ce jalon restaient le transport
  distant du snapshot, dirty, capacité/mémoire, ressources longues et
  accessibilité complète. **WORKSPACE-TABS-10 — garde `dirty` React engagée
  localement le 2026-10-06 :** chaque page déclare explicitement son état
  modifié ; le shell n'inspecte ni DOM ni formulaire et ne fabrique aucun
  détecteur universel. Le registre externe publie chemins, vues `dirty` et
  fermeture en attente dans un snapshot immuable. Changer de tab reste
  silencieux ; fermer une vue propre la détruit, tandis qu'une vue modifiée
  exige une décision dans un `dialog` HTML natif correctement nommé et décrit.
  Annuler conserve instance, valeur et URL ; confirmer démonte la vue, oublie
  son contexte d'activation et restitue le focus à une tab survivante. Un
  listener `beforeunload` existe seulement pendant le brouillon, comme filet
  `best-effort` et jamais comme sauvegarde. Révocation et changement de session
  restent prioritaires et détruisent même une vue `dirty`; seule la fermeture
  utilisateur normale conserve le cache de données partagé. Vingt-trois tests
  Vitest, six parcours Chromium et quatre mutants `dirty` passent. À ce jalon
  restaient le transport distant du snapshot, l'adoption page par page avec un
  calcul métier de référence, la capacité et le profil mémoire React, les
  ressources longues et l'accessibilité complète ; aucune action « enregistrer
  avant fermeture » n'est inventée. **WORKSPACE-TABS-11 — capacité et profil
  mémoire React engagés localement le 2026-10-06 :** le catalogue fermé actuel
  comporte exactement Dashboard et Profil ; sa capacité explicite vaut donc `2`,
  sans copier le plafond Angular `8` ni créer de pages fictives. Le registre
  valide un entier positif sûr et refuse une nouvelle vue avant toute mutation :
  aucune éviction, URL refusée, frontière ou requête. Une route directe hors
  capacité rejoint le Dashboard et annonce le refus. Les 33 tests Vitest
  couvrent configuration, registre et host. Un target Playwright production
  isolé exécute 50 cycles d'échauffement, 100 cycles mesurés et quatre passes
  `1 → 2 → 1`; cinq campagnes observent `331 760–349 400` octets de croissance
  sous `768 KiB`, `101 592–104 188` sur le dernier quart sous `256 KiB`, et le
  plateau constant `1 document / 121 nœuds / 174 écouteurs`. Le pic à deux vues,
  environ `1,35 MiB`, reste sous `2 MiB`. Les profils JSON rejoignent le
  nightly. Ce nombre `2` qualifie uniquement ce catalogue minimal : toute
  application plus riche doit recalibrer son propre plafond. Un mutant
  supprimant la garde de capacité rend rouges trois oracles indépendants :
  registre, ouverture et route directe. À ce jalon restaient ressources longues,
  accessibilité React complète et transport distant réel des droits ; aucune
  parité totale n'était déclarée. **WORKSPACE-TABS-12 — accessibilité React
  automatisable et règle d'applicabilité des ressources engagées localement le
  2026-10-06 :** le rail visuel conserve les boutons de fermeture frères tandis
  qu'un `tablist` sémantique distinct possède explicitement les tabs par
  `aria-owns`. Chaque tab contrôle un panneau nommé ; seul le panneau visible
  rejoint le parcours clavier. Deux parcours Chromium vérifient activation
  manuelle, `Home`, `End`, flèches cycliques dans le sens visuel LTR/RTL,
  `Delete`, restitution du focus, reflow à `320` CSS px, texte à `200 %`,
  absence de troncature et géométrie RTL. axe-core ne trouve aucune violation
  sur les tags WCAG automatisables et a d'abord détecté, puis fait corriger, une
  relation `aria-required-children` critique. La politique clavier extraite est
  prouvée sur trois positions sans inventer de troisième page ; un mutant
  forçant LTR sous RTL rend l'oracle rouge. La suite atteint `36/36` tests
  Vitest et `8/8` parcours Chromium ordinaires. L'audit du catalogue réel trouve
  un GET dédupliqué et un listener `beforeunload` borné, mais aucun polling,
  timer, média, iframe, worker, abonnement distant ou calcul continu. Aucun faux
  cas runtime n'est ajouté : `Activity` fournit déjà le cleanup/restart des
  Effects, et la première vraie ressource longue devra prouver arrêt, reprise
  unique et destruction sur son contrat de page. Restent seulement, pour
  l'accessibilité complète, les parcours humains VoiceOver/NVDA et le zoom
  navigateur réel multi-OS ; transport distant des droits et ressources longues
  demeurent déclenchés par un contrat backend ou une page réels, jamais inventés
  pour fermer le backlog. Aucune parité produit totale n'est encore déclarée.
  **REACT-PLATFORM-1 — profil cible et frontière live formalisés localement le
  2026-10-06 :** ADR-0086 remplace l'ancienne stratégie de symétrie de
  bibliothèques d'ADR-0012 par un profil React natif et minimal : Nx/Vite, React
  Router déclaratif, état React local, clients générés derrière le `FetchPort`,
  Tailwind + SCSS Modules et tests Vitest/Testing Library/Playwright/axe. Les
  dépendances de query, store, formulaire, i18n ou widgets restent
  conditionnelles à un cas réel et à la qualification `add-library`; React Aria
  est un candidat, pas une installation décidée. Le document vivant
  `react-platform-profile.md` fournit à l'humain ou au LLM la hiérarchie
  d'autorité, les règles par capacité, la matrice Angular/React et les gates du
  prochain vertical slice. La politique `react-live-integration-policy.md`
  conserve les URL SEOS dans la seule configuration runtime existante, sépare PR
  hermétique, lecture live opt-in et mutations isolées, et interdit secrets, PII
  et retries dangereux. Ce lot n'installe rien, n'appelle aucun service externe
  et ne revendique aucune parité nouvelle. Prochaine tranche : produire la
  gestion des utilisateurs React de bout en bout sur serveur local déterministe,
  puis seulement mesurer la valeur marginale d'un test live lecture seule.
  **REACT-PLATFORM-2 — composition C5 React native engagée localement le
  2026-10-06 :** le manque préalable à l'application a été fermé dans le
  générateur plutôt que contourné par une page écrite à la main. Un renderer de
  composition React consomme désormais le même `page-execution-plan` adressé par
  contenu que la cible Angular, matérialise les deux `list-query` et
  l'`action-request` sous des frontières de nœuds séparées, puis expose une
  factory de hooks avec clients host explicites. Le renderer `action-request-v2`
  reste fermé par défaut sur l'auth publique ; seule la composition éprouvée
  active explicitement le mode authentifié bearer et conserve les schemes dans
  la politique transmise au `FetchPort`. La garde de permission est recalculée à
  chaque rendu et revérifiée avant POST. Après un succès distant, seule
  `users-list` est rechargée ; une panne de cette invalidation devient l'état
  d'erreur de la query sans transformer la mutation déjà commise en échec ni
  produire une promesse rejetée non observée. La suite React native atteint
  64/64 tests, dont 7 oracles C5 : GET indépendants, refus avant réseau,
  révocation de permission, POST et mapping exacts, invalidation ciblée, absence
  d'invalidation sur erreur métier, succès distant préservé si le refresh échoue
  et annulation des GET au démontage. La régression Angular reste verte à 69/69.
  Limites explicites au terme de ce lot : aucune présentation React, aucun CLI
  de publication transactionnelle React et aucun appel SEOS live ne sont alors
  revendiqués. **REACT-PLATFORM-3 — publication transactionnelle de la
  composition React engagée localement le 2026-10-06 :** le CLI de composition
  accepte désormais les cibles explicites `angular`, `reactjs` et `all` tout en
  conservant Angular par défaut pour ne pas élargir silencieusement les appels
  existants. Les host bindings Angular restent obligatoires pour `angular` et
  `all`, mais sont refusés pour React seul afin de ne pas faire passer une
  configuration Angular pour un contrat multiplateforme. Les deux renderers
  relisent les artefacts adressés par contenu ; en mode `all`, leur digest
  d'entrée et leur Artifact Plan partagé doivent être strictement identiques
  avant publication. Le publisher commun conserve Change Set, dry-run, apply lié
  à l'identifiant revu, verrou, rollback et contrôles de dérive. Les oracles
  couvrent la création React seule sans fichier Angular parasite, la
  stabilisation idempotente, le refus des configurations ambiguës et l'évolution
  atomique d'une sortie Angular existante vers `all` sans modifier les octets
  Angular. Limite explicite : ces sources React publiées ne sont pas encore
  reliées à une application C5 ni à une présentation. Prochaine tranche : créer
  un shell React C5 dédié et hermétique, y lier cette sortie par un contrat host
  explicite, puis réaliser la présentation accessible et adaptative sans copier
  le HTML Angular. **REACT-PLATFORM-4 — shell React C5 engagé localement le
  2026-10-07 :** `create-app` accepte désormais le profil fermé `react-spa` sans
  modifier son défaut `angular-pwa`. Le renderer dédié produit une SPA
  mono-stack React 19/Nx/Vite avec React Router déclaratif, contrats de pages
  target-neutral, garde d'accès fail-closed, manifeste content-addressed et
  manifeste de bibliothèques React vide. Il refuse toute politique offline autre
  que `none` au lieu d'inventer un PWA, et n'ajoute ni bibliothèque de
  query/form/store, ni UI, ni Tailwind non qualifié. Le vrai design C5 publie
  `apps/users-management-react-proof` par le plan revu ; la CI vérifie sa
  fidélité octet par octet puis exécute `tsc`, build, lint et ses tests d'accès.
  Cette tranche ferme uniquement le shell : la composition C5 publiée n'est pas
  encore reliée au host de l'application et aucune parité visuelle n'est
  revendiquée. Prochaine tranche : définir puis tester le contrat host qui relie
  le plan C5 au shell, sans importer les composants Angular. **REACT-PLATFORM-5
  — contrat host C5 React engagé localement le 2026-10-07 :** la composition
  React est désormais publiée transactionnellement dans
  `apps/users-management-react-proof` depuis le plan C5 adressé par contenu. Un
  adaptateur applicatif minimal instancie ses trois clients et ses hooks React à
  partir d'une URL `settings-api` et d'un unique port de requête appartenant au
  host. Il conserve les politiques d'authentification/cache générées, refuse les
  URL non HTTPS hors loopback, les credentials/query/fragments, les services non
  déclarés et toute sortie du chemin de base ; aucun endpoint SEOS, token,
  `Authorization`, client Angular ou bibliothèque de données n'est introduit.
  Les tests exécutent réellement les deux GET et le POST via ce port, tandis que
  la publication C5 vérifie une régénération entièrement inchangée. Un défaut de
  première publication découvert par ce cas est fermé : un Change Set relu peut
  maintenant créer une sortie dont les parents n'existent pas, avec test de
  régression et revalidation sous verrou. Limite explicite : le binding n'est
  pas encore monté dans la page visible ; aucune parité UI n'est revendiquée.
  Prochaine tranche : réaliser la présentation React accessible et adaptative en
  consommant ce contrat, sans copier le HTML Angular. Voir ADR-0087.
  **REACT-PLATFORM-6 — réalisation de page React gouvernée engagée localement le
  2026-10-07 :** avant de modifier la page visible, le pipeline de réalisation a
  été rendu explicitement dépendant du profil publié. Le work order v4 lie
  `react-spa`, l'archétype `reactjs`, les fichiers `page.tsx` / SCSS Module /
  spec / preuve et les oracles `tsc`, build, lint, test ; Angular conserve son
  chemin `angular-pwa` / `ngc`. Le baseline exclut désormais seulement les
  fichiers autorisés, pas tout le dossier : l'adaptateur `page-host*` reste
  protégé par hash et ne peut pas être ajouté à `--allow-file`. Un test de bout
  en bout prépare, publie et vérifie une réalisation React, puis tue le mutant
  qui modifie le host avant oracle. Le dry-run sur le vrai C5 a aussi exposé
  puis fermé la divergence de chemin entre le contrat source du plan et sa
  réplique dans le shell React : l'alias `published-replica` exige même page,
  mêmes bytes/SHA-256, même design et expérience publiés, puis recompile le plan
  à l'identique. Un chemin arbitraire, une réplique modifiée ou une autorité de
  design divergente reste refusé. Le vrai work order React avec plan et preuve
  de présentation est désormais calculable sans dupliquer le plan par stack.
  Limite explicite : aucune surface React visible n'est encore réalisée par ce
  lot. Prochaine tranche : préparer le work order C5 réel avec plan d'exécution
  et preuve de présentation, puis réaliser l'UI exclusivement par ce chemin.
  Voir ADR-0088. **REACT-PLATFORM-7 — couture navigateur du host engagée
  localement le 2026-10-07 :** avant la surface visuelle, le point
  d'installation manquant est rendu explicite sous
  `window.__cmzUsersManagementPageHost`. Sa forme fermée accepte uniquement la
  table `serviceBaseUrls` et le port `request`, puis réutilise sans l'affaiblir
  toute la validation URL/service d'ADR-0087. Les formes absentes, primitives,
  tableaux, incomplètes ou enrichies échouent avant le premier GET. Aucun
  endpoint d'environnement, token, `Authorization`, `fetch` de présentation ou
  abstraction cross-page n'est ajouté. La page visible et Tailwind restent hors
  de ce lot ; après revue et fusion, le work order React sera recalculé depuis
  ce host protégé. Voir ADR-0089. **REACT-PLATFORM-8 — Tailwind React qualifié
  et appliqué localement le 2026-10-07 :** la plateforme dispose désormais d'une
  recette React distincte qui utilise le plugin officiel `@tailwindcss/vite`,
  une feuille CSS à sources bornées et le thème partagé, tout en maintenant SCSS
  Modules dans un pipeline séparé. La tentative de forcer
  `@tailwindcss/vite@4.1.13` avec Vite 8 a été refusée sur son peer range ; les
  paquets Tailwind ont été alignés sur 4.3.3, compatible Vite 8. Les pistes
  Angular Material, Angular Tailwind et React Tailwind ont toutes été
  requalifiées : build production hors réseau, classe sentinelle et, côté
  Angular, cascade/rendu Material + Tailwind. Le chemin courant `add-library`
  reconnaît maintenant les apps React/Vite, consomme les targets inférées par Nx
  et inclut les fichiers créés dans le Change Set attesté. Trois défauts
  découverts par le vrai cas React sont couverts par tests de régression ; aucun
  ajout manuel n'a contourné l'oracle. Tailwind est appliqué à
  `users-management-react-proof` par handshake dry-run / plan exact /
  publication atomique, avec build, lint et tests. Cette tranche qualifie
  l'outillage et le style, pas la surface métier. Prochaine tranche : recalculer
  le work order C5 sur ce host protégé, réaliser la page React
  accessible/adaptative en ne consommant que les capacités contractuelles, puis
  produire les preuves navigateur et visuelles séparées. **REACT-PLATFORM-9 —
  surface C5 React réalisée localement le 2026-10-08 :** le work order réel lie
  désormais le contrat C5, son plan d'exécution et la preuve de présentation à
  une page React idiomatique. La surface consomme uniquement la composition et
  le host générés ; elle couvre liste, recherche, filtres brouillon/appliqués,
  rafraîchissement, pagination, permission de création, validation/focus, erreur
  serveur conservée, succès et invalidation nommée. Aucun export, tri, action de
  ligne, endpoint ou package non déclaré n'est inventé. La preuve statique
  conserve des sélecteurs JSX littéraux et l'oracle confiné est vert sur
  compilation, build, lint et tests ; 36 tests React couvrent accès, host et
  scénarios de page. Le passage à Vitest 5 a révélé une option `--runnerConfig`
  indûment injectée à React : la correction durable rend au builder Angular sa
  configuration native dans `project.json`, borne Vite React à `127.0.0.1` et
  garde le runner commun indépendant des frameworks. Les deux renderers et les
  applications existantes sont alignés avec tests de régression. Limite
  explicite : les preuves Playwright/axe, screenshots Compact/Medium/Expanded,
  focus navigateur, zoom/reflow et revue humaine AT restent la prochaine tranche
  ; aucune parité produit M4 ou lecture live SEOS n'est déclarée. Voir ADR-0090.
  **REACT-PLATFORM-10 — preuve navigateur C5 React engagée localement le
  2026-10-08 :** un harnais Playwright hermétique monte le vrai build et le vrai
  port host contre une API locale déterministe. Six scénarios de PR couvrent
  réseau exact, permissions, recherche, filtres, rafraîchissement, création,
  erreur métier, focus, axe, 320 CSS px, texte 200 % et trois géométries. Neuf
  captures sont publiées comme candidats, jamais comme baseline automatique ;
  script + style mesurent 307 145 octets sous un budget de 512 KiB. Le premier
  run a trouvé puis fait corriger une région scrollable inaccessible au clavier
  et le centrage du dialogue annulé par le reset Tailwind. Trois campagnes CDP
  de 100 cycles gardent `1 document / 372 nœuds / 169 listeners` constants et
  225–227 KiB de croissance heap ; le profil rejoint le nightly avec budgets
  512/128 KiB. Verdict honnête : M4 reste refusé. L'inspection conserve trois
  écarts Compact — chargement progressif, filtre modal à deux niveaux et FAB —
  ainsi que revue humaine, VoiceOver/NVDA et zoom multi-OS. Voir ADR-0091.
  **REACT-PLATFORM-11 — chargement progressif Compact React engagé localement le
  2026-10-08 :** le premier écart d'ADR-0091 est fermé sans modifier le runtime
  généré ni ajouter une dépendance. Compact projette les pages backend dans une
  liste sémantique accumulée, ordonnée et dédupliquée par `uniqId` ; un
  `IntersectionObserver` précharge à 150 %, avec une seule requête en vol, arrêt
  terminal, état accessible masqué et aucun loader visible nominal. Une erreur
  de page suivante conserve les cartes et exige un réessai manuel exact. Une
  génération rend inoffensives les réponses tardives ; recherche, filtre,
  rafraîchissement et création repartent de page 1. Un resize seul n'émet aucun
  GET, tandis que Medium/Expanded gardent leur pagination explicite. Cinq
  scénarios Chromium couvrent ces invariants et l'initialisation différée avec
  cleanup élimine le GET fantôme observé sous React Strict Mode. Les suites
  métier et Compact donnent `9/9`, axe/reflow `2/2`, le build propre mesure 313
  062 octets sous le budget inchangé de 512 KiB. Le harnais fixe désormais
  explicitement `NODE_ENV=production` dans `webServer.env` : il ne peut plus
  mesurer par erreur le runtime React de développement hérité du processus de
  test. La première CI Linux a ensuite détecté un minimum de page en `rem` qui
  débordait sous texte à 200 % ; la contrainte historique est retirée au lieu de
  relâcher l'oracle. Le profil CDP reste vert avec DOM/listeners constants. Le
  composant principal reste sous 800 lignes et aucun fichier généré n'est
  touché. Restent deux écarts Compact : filtre modal à deux niveaux et FAB C5,
  puis les validations humaines déjà consignées ; M4 reste donc refusé. Voir
  ADR-0092. **ADAPT-11b — engagé localement après fusion d'ADAPT-11a :** cinq
  scénarios navigateur bornent la toolbar C5, le GET unique de rafraîchissement,
  l'absence des capacités non déclarées, la non-activation des lignes et la
  géométrie panneau/rail Medium + Expanded. La référence visuelle conserve
  `Exporter` et les actions de ligne comme capacités optionnelles, mais le
  contrat C5 ne fournit aucun `action-request` correspondant : les rendre
  opérables maintenant inventerait transport, permissions et effets. Les oracles
  exigent donc `Créer`, `Rafraîchir`, `Filtres` et refusent export, colonne
  d'actions, menu, dialogue ou activation implicite. Quatre échecs attendus sont
  bornés par deux signatures historiques exactes, sans `skip`, `todo`, runtime,
  work order, contrat API ou dépendance. La passe Chromium ciblée donne `5/5` :
  quatre attendus et un succès réel ; la régression C5 complète donne `55/55`,
  avec lint, tests Angular et build production verts. **ADAPT-11c — autorité de
  réalisation formalisée le 2026-10-02 :** le guide exhaustif
  [`c5-adapt11c-autorite-accessibilite-mise-en-page-2026-10-02.md`](./c5-adapt11c-autorite-accessibilite-mise-en-page-2026-10-02.md)
  donne à un humain ou à un LLM la hiérarchie des sources, les règles
  numérotées, la matrice Compact/Medium/Expanded, le choix des primitives
  Angular, les contrats clavier/focus/ARIA, les interdictions et les oracles de
  sortie. La décision produit la plus récente remplace uniquement la disposition
  C5 « recherche à gauche » : le titre de la table est désormais à gauche, puis
  `Recherche`, `Créer`, `Rafraîchir`, `Filtres` forment le groupe droit. En
  Medium contraint, la recherche se réduit dans ses bornes puis la barre reflow
  avant qu'une action primaire soit masquée. Cette anatomie reste locale à C5 ;
  le protocole est réutilisable, pas le layout par défaut. La revue a aussi
  identifié une lacune de méthode : l'ancienne disposition avait été protégée
  jusqu'à ce que le produit propose lui-même la meilleure anatomie. Désormais,
  un humain ou LLM doit auditer proactivement chaque visuel, recommander les
  améliorations issues des sources officielles et exposer leurs compromis avant
  implémentation ; cette initiative ne vaut jamais autorisation de modifier une
  décision produit. Après fusion de cette autorité, recalculer le work order et
  réaliser uniquement les capacités C5 demandées, avec primitives Angular
  officielles avant custom et preuve build, lint, tests, Playwright,
  accessibilité, bundle et confinement. **ADAPT-11c1 — oracles engagés
  localement le 2026-10-03 :** sans toucher au runtime, au work order, aux
  contrats, dépendances ou images, la suite navigateur exige désormais le titre
  `h2` et le total backend autoritatif à gauche, puis recherche locale et groupe
  natif `Créer`, `Rafraîchir`, `Filtres` à droite. Elle refuse le faux rôle
  `toolbar`, vérifie l'ordre DOM, le nom de table, les libellés contextualisés
  et un reflow `820 × 900` sans chevauchement, débordement, disparition ni cible
  inférieure à `48 × 48 CSS px`. L'échec attendu reste fermé sur la signature
  historique exacte ; toute réalisation partielle différente échoue réellement.
  La passe ciblée donne `6/6` — cinq attendus, un réel — et la régression C5
  complète `56/56`, sans `skip` ni `todo` ; ESLint, Prettier et le diff sont
  verts. Après fusion et CI post-fusion, ADAPT-11c2 recalculera seulement alors
  le work order et réalisera le runtime borné. **ADAPT-11c2 — réalisé, approuvé,
  fusionné et vérifié le 2026-10-03 :** le work order recalculé
  `3b889daa5819ee1ce1af85d4e0120b5fee47dff84bf3a60e7065d092d3d5ac52` borne neuf
  fichiers ; le commit `6fdbd64ac8423a0bf938c492ec7b3af08cce617b` en modifie six
  autorisés et matérialise titre/total, recherche locale, groupe natif
  `Créer`/`Rafraîchir`/`Filtres`, reflow Medium et géométrie panneau/rail. Il
  conserve Tab natif sans faux `toolbar`, émet un seul GET au rafraîchissement
  et n'invente ni export, action de ligne, dialogue ou endpoint. Les preuves
  donnent `56/56` Playwright, `31/31` tests Angular, lint, build, Knip,
  Prettier, bundle et confinement verts. Soumaila a approuvé le commit exact, la
  PR #177 l'a fusionné dans `8c2129e45bfe6101421fec478729e2f631e7018a`, ses
  `17/17` contrôles et la CI post-fusion #37116794308 sont verts. ADAPT-11 est
  clos. **DATA-VIEW-1 — différé :** n'extraire un contrat ou renderer partagé
  qu'après comparaison avec une seconde fonctionnalité indépendante et preuve
  Angular + React. Aucun schéma universel ni migration du `cmz-table` n'est
  autorisé dans ADAPT-11. **PRES-AUTH-1 — autorités de présentation rejetées :**
  le 2026-09-30, le porteur produit rejette explicitement comme références
  courantes les dossiers `adaptive-candidates/` et `filter-candidates/`, ainsi
  que les quatre PNG racine `desktop-create-error`, `desktop-ready`,
  `mobile-create-error` et `mobile-ready`. Les fichiers restent versionnés comme
  historique, mais le manifeste retire les quatre dernières sources encore
  actives qui en provenaient : `compact-ready-adaptive`, `mobile-create-error`,
  `compact-filter-summary` et `compact-filter-detail`. Un oracle refuse aussi
  tout retour de ces chemins sous un nouvel identifiant. Cette correction
  n'approuve aucun nouvel octet, ne touche pas au runtime et ne retire pas
  `progressive-filter-candidates/` (retiré depuis, le 2026-10-10, par ADR-0099).
  Pour conserver l'invariant du manifeste exigeant exactement une source
  principale, la référence déjà approuvée `expanded-progressive-filter-empty`
  devient `primary-layout` ; aucune image rejetée ou nouvelle proposition non
  approuvée n'est utilisée comme solution de repli. Les anciennes propositions
  de création avaient alors été archivées sous
  `presentation/historical/adaptive-create-candidates/` avec `authority: none` ;
  ce dossier a été supprimé du dépôt le 2026-10-10 (ADR-0099) et leur validation
  passée ne leur confère aucune autorité active. **ADAPT-9 — chargement
  progressif mobile silencieux :** la décision produit du 2026-09-29 retire la
  pagination visible uniquement en fenêtre `compact` et accumule les pages
  normalisées à l'approche de la fin de la pile. Le cas nominal ne montre ni
  spinner, ni skeleton, ni texte de chargement ; l'état interne reste explicite
  et accessible. Une seule page suivante peut être en vol, les cartes sont
  ordonnées et dédupliquées par `uniqId`, les réponses obsolètes sont rejetées
  et `lastPage` arrête définitivement la sentinelle. Une erreur conserve les
  cartes, suspend l'automatisme et expose `Réessayer`. Recherche, filtre et
  création réussie repartent de la page `1` ; un resize seul n'émet aucun GET.
  `medium` et `expanded` gardent la pagination explicite. Ce lot de décision ne
  modifie ni runtime, ni `list-query`, ni backend. Soumaila a approuvé le commit
  exact `0db8669ef76ee9986911b2c333405667bc2ac8cc`, fusionné par la PR #141 dans
  `2805763217653e85d8f125568fb1b5ccd903bcfb` ; les 17 contrôles et la CI
  post-fusion `36596093253` sont verts. **ADAPT-9a — oracles fusionnés :**
  Soumaila a approuvé le commit exact
  `6ff43d2bd0cbfb925aa7d1fea1733e41389c0683`, fusionné par la PR #142 dans
  `0496bbc52692b39bbf3870b083d565b5998e8318` ; les 17 contrôles et la CI
  post-fusion `36601661429` sont verts. **ADAPT-9b — runtime réalisé et vérifié
  localement :** la projection compacte accumule et déduplique les pages, borne
  le mono-vol et les générations, arrête la sentinelle à `lastPage`, conserve
  les cartes sur erreur avec retry local, puis repart de page `1` après
  recherche, filtre ou création. `medium` et `expanded` gardent leur pagination.
  Le work order `8153714d…` passe compilation, build, lint, tests et contrôle de
  confinement sans violation. Angular donne `30 passed`, Playwright complet
  `33 passed`, et le build production reste sous l'erreur CSS à `7,89 kB`. Deux
  captures réelles documentent les 15 cartes accumulées et la frontière de
  retry. La relecture visuelle supprime le sous-titre compact, conserve la
  recherche primaire avant les filtres et réduit le FAB compact à `+`, avec nom
  accessible et tooltip ; les libellés medium/expanded restent visibles. Cette
  exception C5 ne généralise aucune règle de génération. Soumaila a approuvé le
  commit exact `fcbd60b6d360c59d107b88518e79c83dbe1c4a02`, fusionné par la PR
  #143 dans `63318d783d8dde15ec7e9ceb15b1f61f1bb7c7d1` ; la CI post-fusion
  `36615553281` est verte. ADAPT-9 est clos. Cette piste ne remplace pas ADAPT-8
  : elle constitue le chantier compact indépendant décidé après lui. Décision
  détaillée :
  [`c5-adapt9-chargement-progressif-mobile-2026-09-29.md`](./c5-adapt9-chargement-progressif-mobile-2026-09-29.md),
  ADR-0075 accepté. Le rôle métier de liste ne fige pas la forme réseau :
  tableau direct et page sont les deux variantes prouvées. Objet conteneur, map
  ou autre projection devront recevoir un discriminateur et un oracle lors d'un
  cas réel, sans heuristique liée à `data` ou au framework backend. **QUERY-1 —
  lecture objet unique à auditer :** le GET `RequestsDetailsApi.execute()`
  retourne réellement `SimpleResponseDto<RequestsDetailsItemApiDto>` puis un
  seul `RequestsDetailsEntity`. Décider, preuves comparatives à l'appui, entre
  une primitive `read-query` à cardinalités `one|many|page` et un profil
  `detail-query` mince. Refus de dupliquer transport, cache, erreurs, contrôleur
  ou renderers ; aucun objet n'est accepté par `list-query` avant cet audit.
  **Audit préalable de la composition N×N (2026-09-15) :**
  [`audit-page-composition-2026-09-15.md`](./audit-page-composition-2026-09-15.md).
  Verdict Staff : la plateforme transporte bien N `loads`, N `actions` et N
  `data_bindings` jusqu'au work order, mais ne génère, ne raccorde et ne teste
  aucune composition runtime. La fixture mixte accepte un composant vide et
  mocke les quatre oracles ; la fixture à oracles réels a zéro load et zéro
  appel backend. Blockers supplémentaires : data binding sans identité de nœud
  producteur, état global impropre aux pannes partielles, absence de
  providers/invalidation/cancellation/concurrence, et exécution du spec réalisé
  avec tout `process.env`. Le troisième élément sera un `page-execution-plan`
  target-neutral référençant les primitives v2, pas un troisième générateur
  métier. Ordre retenu : sécuriser l'oracle, stabiliser les deux primitives,
  compiler/publier le plan et son composition root, puis reproduire un vertical
  slice SEOS représentatif avant toute promotion.
  [ADR-0045](../adr/0045-realisation-ecran-multi-noeuds-independants.md). La
  chaîne app-builder n'avait été prouvée que sur une page à une seule opération
  (`application-conception-proof`, un `action-request` sans lecture).
  **Investigation avant tout code** (discipline PLAT-4bis) :
  `application-design.schema.json` modélise déjà N `loads` + N `actions` + N
  `data_bindings` en tableaux indépendants, `application-design.mjs` les valide
  déjà un par un (aucune contrainte « une composition par page »), le shell
  renderer embarque déjà l'objet `page` complet, `page-realization.mjs`
  `expectedMappings` couvre déjà toutes les catégories. Seul manque réel : le
  nœud de rôle `screen` de `core/role-production.mjs` **omettait `loads` et
  `data_bindings`** de son payload. Corrigé : `role-node.schema.json` →
  `schema_version` `1.1.0`, payload gagne `load_ids` + `data_binding_ids`
  (requis) ; `role-production.mjs` les émet triés ; nouvel invariant dans
  `application-design.mjs` — tout `data_binding.operation_ref` doit correspondre
  à l'opération d'un `load` ou d'une `action` backend de la page. Preuves de
  non-régression : `multi-node-screen.test.mjs` (4 tests : nœud de rôle `1.1.0`,
  page mixte réalisée + 4 oracles mockés, data_binding orphelin refusé à la
  conception, réalisation sans sélecteur du data_binding refusée),
  `multi-node-screen-mutations.test.mjs` (2 mutants tués : retrait de
  `load_ids`/`data_binding_ids` du payload → `producePageRoleNode` lève),
  `role-archetype.test.mjs` mis à jour. Suite core 291/291. **Preuve à oracle
  réel** : à produire en reproduisant un périmètre SEOS représentatif uniquement
  avec les contrats génériques : un `list-query` autonome, un `action-request`
  autonome, puis une page composée de N `list-query` + N `action-request` et de
  leurs `data_bindings` indépendants. Les oracles doivent exercer le mock HTTP,
  lint, build, `ngc` strict et les tests, y compris erreurs partielles,
  chargements concurrents, permissions et retry. La capacité repose pour
  l'instant sur `multi-node-screen.test.mjs` + les 2 mutants ; elle ne sera pas
  considérée prouvée en réel avant la fermeture de l'issue #64. Aucun sélecteur,
  adaptateur ou branche métier propre à SEOS n'est admis dans le moteur. SEOS
  reste actif comme oracle de migration jusque-là ; son retrait de la CI et son
  archivage nécessiteront un changement séparé après revue humaine. **C0 — fait,
  relu et fusionné par PR #66 le 2026-09-15 :** les quatre oracles de
  `verify:page-realization` sont désormais lancés par un runner externe dans un
  candidat jetable. L'environnement est allowlisté, `node_modules` est en
  lecture seule, le vrai dépôt n'est pas inscriptible et le réseau externe est
  coupé ; seule la boucle locale liée à `127.0.0.1` est ouverte pour Vitest. Les
  mutants hostiles passent sur les backends macOS et Docker, et
  `check:application-pipeline` est vert avec `ngc`, build, lint et test
  réellement confinés. Preuve et limites :
  [`securisation-page-realization-2026-09-15.md`](./securisation-page-realization-2026-09-15.md).
  **Limite explicite** : nœuds indépendants seulement — aucune arête, aucune
  précondition inter-nœuds, aucune livraison asynchrone (relève du lot graphe
  d'exécution typé, ADR-0031, non engagé). Un `load` reste comportemental (pas
  de sélecteur `data-cmz-id` exigé). Condition de sortie pour rouvrir le lot
  graphe typé : un cas réel où un nœud dépend du succès d'un autre (« Déposer un
  signalement » : charger les catégories puis soumettre).

#### JEV — expérimentation de jugements étroits

- **JEV-0 — fait :** la preuve de composition préalable est close ; JEV ne
  bloque ni ne remplace le générateur déterministe.
- **JEV-1 — décision formalisée :** ADR-0079 accepte seulement un POC
  provider-neutral en replay/shadow. Aucun appel live n'entre dans la CI, le
  runtime produit, une permission, une approbation ou une publication.
- **JEV-2 — différé, gate de valeur non franchi :** ADR-0079 définit une
  expérimentation sûre mais ne démontre pas un besoin marginal face aux schémas,
  au LLM généraliste et à la revue humaine déjà présents. ADR-0080 interdit de
  construire le harnais tant qu'une famille de décisions étroites, récurrentes
  et coûteuses n'est pas observée avec une baseline.
- **JEV-VIS — hypothèse recentrée, non décidée :** l'angle mort légitime est la
  fidélité sémantique d'une interface produite par un LLM depuis Figma, une
  capture ou un wireframe. JEV ne voit pas les images : il pourrait seulement
  arbitrer en shadow des constats structurés produits par des extracteurs et un
  observateur multimodal. Comparer obligatoirement revue humaine, juge
  multimodal direct et variante avec JEV ; abandonner JEV sans gain marginal.
- **JEV-CODE — seconde piste, non décidée :** évaluer séparément la pertinence
  des primitives/outils employés et les risques contextuels KISS, DRY, YAGNI,
  SRP, OCP, LSP, ISP et DIP. L'entrée doit relier work order, diff borné,
  versions, règles officielles applicables, preuves de gates et journal factuel
  des outils. Aucun score SOLID global, aucune lecture web live, aucune chaîne
  de pensée conservée. Comparer reviewer de code outillé avec et sans JEV.
  Analyse :
  [`evaluation-qualite-interface-generee-jev-ci-2026-10-03.md`](./evaluation-qualite-interface-generee-jev-ci-2026-10-03.md).
- **JEV-VIS-PAIR-1 — réalisé localement le 2026-10-03 :** un plan
  provider-neutral relie le cas comparable `medium-create-invalid` à sa
  référence approuvée, au scénario Playwright exact et au viewport `1024 × 768`.
  Le scénario produit maintenant `medium-create-invalid.actual.png`; le
  collecteur CI refuse référence ou scénario périmé, hash, dimensions ou
  viewport divergents, capture absente ou dupliquée, puis publie un bundle avec
  provenance et environnement de rendu. Le statut reste obligatoirement
  `captured-unreviewed`, l'autorité de revue reste humaine et aucun score,
  verdict ou appel JEV n'existe. Les trois tests hostiles dédiés et la suite
  generator-platform complète passent (`421/421`). Ce pilote ne généralise pas
  encore la comparaison : chaque état supplémentaire exigera une équivalence
  métier explicite entre référence et scénario runtime. La PR #181 a été
  approuvée et fusionnée par `soumailakouda`, avec les 17 contrôles CI verts. Le
  lot est clos.
- **JEV-VIS-PAIR-2 — réalisé localement le 2026-10-03, suspendu :** le protocole
  `users-management-proof.visual-review.json` lie maintenant chaque critère à
  une source, un mode de preuve `deterministic|human|hybrid`, une question
  atomique et une politique sans score global. Le même scénario Playwright que
  la capture produit des faits d'accessibilité, de feedback et de géométrie ; le
  collecteur les valide, bloque toute preuve manquante ou déterministe en échec
  et laisse seulement les trois jugements réellement visuels en `pending`. Les
  politiques locales sont hashées et les contrats plan/bundle passent en
  `2.0.0`. Aucun client ou appel JEV n'est ajouté. **Suspendu par ADAPT-12 :**
  cette paire dépend de la référence `medium-create-invalid`, désormais
  historique, et d'un critère géométrique issu d'ADR-0076. Ne pas publier cette
  baseline ni demander son jugement humain avant la nouvelle autorité visuelle
  régie par ADR-0081. Les mécanismes provider-neutral, la séparation des preuves
  et la politique sans score restent réutilisables ; seule la paire C5 et sa
  géométrie doivent être remplacées.
- **JEV-3 — conditionnel à la réouverture :** préenregistrer le guide, les
  strates, la taille, les splits, les métriques et les seuils ; constituer des
  demandes ou diffs français synthétiques/assainis ; produire les étiquettes
  avant toute sortie JEV et arbitrer les désaccords.
- **JEV-4 — conditionnel :** exécuter seulement la campagne épinglée autorisée
  et mesurer signal additionnel, calibration, faux négatifs critiques,
  répétabilité, résistance aux injections, indisponibilité, latence et coût.
- **JEV-5 — décision séparée :** publier le rapport et les fixtures replay, puis
  accepter le rejet, une poursuite bornée ou une proposition de promotion par un
  nouvel ADR. Aucune intégration de production n'est actuellement décidée.

Décision détaillée :
[`ADR-0079`](../adr/0079-jev-evaluateur-probabiliste-replay-shadow.md) et gate
d'admission général
[`ADR-0080`](../adr/0080-prouver-la-valeur-avant-nouvelle-automatisation.md).

### 2.1 Preuves empiriques déjà produites

- **ROAD-3c** — **fait** (2026-08-12), M, P2, alias `React POC 2026-08-12`. POC
  transposition multi-stack : `libs`-équivalent React+TS pour
  `settings-security/users` construit hors dépôt (scratch, jamais copié dans
  `libs/`), Oracle réel exécuté (`tsc --noEmit`, `eslint --max-warnings=0`,
  `vitest run`) → 0 erreur, 25/25 tests, domain 100 % statements. **Portée de la
  preuve :** les principes de vérification se transposent à React. Aucun code
  ajouté au dépôt : ce résultat ne compte pas comme renderer reproductible ni
  comme preuve de l'IR multi-stack d'ADR-0030.
- **ROAD-3d** — **fait**, M, P2, alias `2026-08-12`. Échantillonnage du corpus
  pour mesurer le taux de règles métier non déductibles d'un legacy : 8/44
  chaînes → 37 % mécanique / 37 % déductible avec contexte / 25 % non
  déductible. Cf.
  [`echantillonnage-regles-non-deductibles.md`](./echantillonnage-regles-non-deductibles.md).
  Sert de base de calibrage à ROAD-3e et de contraste au 100 % structurel de la
  couche 3 Figma (§2.4 du document de conception).
- **ROAD-3e** — **fait** (conception + test manuel), M, P2, alias `2026-08-12`.
  Propositions de garde-fou pour génération LLM+Oracle semi-autonome (registre
  de motifs à risque + arrêt sur absence de preuve, calqué sur Google
  arXiv:2504.09691). Cf.
  [`propositions-automatisation-seos.md`](./propositions-automatisation-seos.md),
  testé sur 2 cas réels dans
  [`test-e2e-oracle-punt-check.md`](./test-e2e-oracle-punt-check.md). **Non
  branché en pipeline exécutable** — préalable identifié en ROAD-3f.
- **ROAD-3g** — **en pause** (pas abandonné), M, P2, alias `2026-08-11`. POC
  mobile natif (Kotlin/Swift), même module de preuve que ROAD-3c
  (`settings-security/users`). Bloqué par l'allowlist réseau du sandbox
  d'exécution (`repo1.maven.org`, `release-assets.githubusercontent.com`,
  `download.swift.org` tous `blocked-by-allowlist`) — raison d'environnement,
  pas désaccord de fond. Reprise conditionnée à accès réseau débloqué ou machine
  du porteur de projet. Bloc A (principes transposés, sur papier) valide — cf.
  `docs/seos/principes-transferables-multi-plateforme.md` et
  `docs/seos/poc-mobile-bloque-acces-sandbox.md`.

### 2.2 Préalable identifié : découplage DI (déjà exécuté)

- **ROAD-3a** — **fait, Q-1…Q-8 clos** (2026-08-12), L, P1, alias `Q-1…Q-8`.
  Chantier Q (découpler la DI Angular des ports `shared-domain`/
  `shared-application`) — cf.
  [`strategie-cross-stack-revue.md`](./strategie-cross-stack-revue.md) §3,
  formalisé par [ADR-0024](../adr/0024-decouplage-di-ports-shared.md) et
  [ADR-0025](../adr/0025-perimetre-purete-framework-domaine.md). 8 ports mesurés
  (`LoggerPort`, `NavigationPort`, `StoragePort`, `TrustedOriginPort`,
  `ExcelExportPort`, `ConfirmDialogPort`, `NotificationPort`, `TranslationPort`)
  sont des interfaces pures avec `InjectionToken` colocalisé. Garde statique
  bloquant en CI (`tools/check-framework-purity.mjs`, job `guardrails`) : 0
  import `@angular/*` dans les 19 libs `type:domain`/`type:constants` (1068
  fichiers). Test destructif Q-8 : retrait physique réversible des paquets
  `@angular/*` du store bun, `tsc --noEmit` des 19 libs → 0 échec.
- **ROAD-3b** — ouvert, L, P1, alias `S-1…S-7, = T2-1`. Chantier S (IDL-first :
  OpenAPI → DTO générés, tokens de design en JSON plutôt qu'en CSS Angular).
  **Recoupe directement T2-1/T2-2/T2-3 (§1.2) — ne pas traiter séparément**, S-1
  = T2-1.

### 2.3 Adaptateur Figma — différé après la matrice web 2×2

- **ROAD-3f** — différé, XL, P1, alias `2026-08-12, bloqué-accès pour couche 1`.
  Conception d'un pipeline de génération ex nihilo depuis une maquette Figma
  (extraction MCP+Code Connect → suggestion de pattern → spec métier humaine
  courte → G-V-R). Cf.
  [`conception-pipeline-figma-vers-code.md`](./conception-pipeline-figma-vers-code.md).
  **Non implémenté et non prioritaire avant PLAT-1…PLAT-5.** Nécessite ensuite
  un accès Figma réel (fichier + Figma desktop
    - bibliothèque Code Connect configurée) pour la première validation.

    Les 4 critères de passage à l'implémentation (§7 du document de conception),
    à éprouver **dans cet ordre**, chacun avec un test réel :

    1. **Couche 1 seule** — accès réel au MCP Figma (maquette réelle + Figma
       desktop pour `get_variable_defs`) ; vérifier sur un écran connu que
       l'extraction n'invente aucun composant absent de Code Connect. **Non
       engagé — bloqué sur l'accès Figma du porteur de projet.**
    2. **Couche 2 seule** — tester la table de décision heuristique (§3.2 du
       document) sur les 4 patterns déjà validés (`crud-entity`,
       `workflow-action`, `read-only-view`, `action-request`), en redessinant
       leurs structures existantes. **Non engagé.**
    3. **Couche 3** — valider le format de spec courte (§3.3) sur un cas réel
       avec le porteur de projet, mesurer le temps réel vs écriture manuelle.
       **Non engagé.**
    4. **Couche 4** — déjà partiellement éprouvée
       (`test-e2e-oracle-punt-check.md`, = ROAD-3e) ; étendre le motif R-3
       (composant/logique non résolu depuis Figma) et re-tester. **Partiel** via
       ROAD-3e.

---

## 3. Golden reference SEOS/Angular (SEOS) — produit et preuve sémantique

Ces items raffinent le contenu du cas d'usage SEOS→Angular spécifiquement
(traductions, données legacy, RBAC métier, budgets bundle Angular). Le travail
reste nécessaire pour livrer ce cas d'usage et alimenter la Phase 09. Il ne doit
pas être sacrifié à des POC non reproductibles ; voir ADR-0029.

### 3.1 Contrats & données SEOS spécifiques

- **T2-4** — **fait** (2026-08-11), S, P2, alias `DT-2 · 2026-08-11`. Domaine
  mock `reporting` manquant — en réalité `reporting`/`monitoring`/
  `interactive-map` appellent le même endpoint réel
  `GET {SETTINGS_API_URL}/variables`. Fichier renommé
  (`dashboard-variables.mjs`) avec inventaire champ→module en commentaire, pas
  de second handler (aurait dupliqué la logique).

### 3.2 Modèle de données & RBAC SEOS spécifiques

- **T3-2** — **fait** (2026-08-11), S, P0, alias `OPS-7 · I-7`. Format réel
  `CurrentUser.paths` confirmé par l'utilisateur (JSON réel d'un
  `POST /auth/login` staging) = chemins absolus avec slash. `pathsGuard`
  corrigé. **A révélé T3-2b, non résolu.**
- **T3-2b** — ouvert, L, P0, alias `T3-2, 2026-08-11`. Désalignement quasi total
  entre les segments `app.routes.ts` (Angular) et les chemins réels
  `CurrentUser.paths` du backend — ne casse pas la sécurité (fail-closed déjà en
  vigueur) mais rend la quasi-totalité des routes protégées **inaccessibles à
  tout utilisateur réel**, silencieusement. **Décision produit requise**
  (renommer les segments Angular ou mapping explicite segment↔path) — nécessite
  autorité produit, pas une correction technique unilatérale.
- **T3-3** — **fait** (2026-08-11), M, P1, alias `C-4`.
  `settings-security/domain` avait 0 spec sur 15 VO et 7 entities (8,21 %
  statements). 34 fichiers `.spec.ts` ajoutés → 97,94 % statements / 91,42 %
  branches / 96,2 % functions (95 tests, 37 fichiers).
- **T3-4** — fait, S, P1, alias `DT-6`. Risque `provideDevPermissions()` :
  preuve exclusion prod.
- **T3-5** — partiel, M, P2, alias `domaine`. Invariants filtre/période
  (`InvalidPeriodError`) : matrix tests croisée modules RO + WA.
- **T3-6** — **fait** (2026-08-10), S, P1, alias
  `NOUVEAU 2026-08-10, clos 2026-08-10`. Comportement
  `reportStatesDetailsPermissionsReject`/`requestsDetailsPermissionsReject`
  confirmé intentionnel (pas un bug) ; cas croisé de test ajouté + commentaire
  anti-régression.
- **T5-1** — bloqué-humain, L, P0, alias `I-8 · C-8 · P-12`. e2e authN : login,
  token sur requête, 401 → logout.
- **T5-2** — ouvert, M, P0, alias `I-7`. Matrix tests `pathsGuard` × formats
  `paths` réels (après T3-2).
- **T5-4** — partiel, M, P2, alias `I-7 doc`. Document/ADR matrice permission
  legacy ↔ monorepo.
- **T5-5** — **fait** (2026-08-10, commit `1bb564a`), M, **P0**, alias
  `NOUVEAU 2026-08-10, clos 2026-08-10`. `pathsGuard` était limité aux 4 modules
  workflow-action — 24 segments de route CRUD restants ont reçu
  `canActivate: [pathsGuard]` (total 28/28). Erreur d'arithmétique dans la
  spécification d'origine (23/27 au lieu de 24/28) trouvée et corrigée. **Note
  process** : ce commit a utilisé `--no-verify` (problème d'environnement
  documenté, pas de contenu) — pratique interdite depuis.

### 3.3 Performance, observabilité, résilience — spécifiques à l'app Angular

- **T8-1** — **fait localement** (2026-10-06), S, P1, alias `P-7`. La baseline
  Linux est vérifiée en PR après un build production frais ; tout delta réel
  bloque désormais la fusion au lieu d'attendre le Nightly. Preuve distante
  finale suivie par OPS-36.
- **T8-2** — partiel, M, P1, alias `P-5`. Composition bundle publiée +
  réutilisable (source-map-explorer artefact CI).
- **T8-3** — ouvert, L, P1, alias `P-6`. Découper chunk commun (CDK, OL,
  date-fns…) marge ≥ 150 kB.
- **T8-4** — décision, S, P2, alias `CI-3`. Nightly composition : passer de
  `continue-on-error` à bloquant si signal stable.
- **T8-5** — ouvert, M, P2, alias `Big Tech gap`. Lighthouse/CWV (LCP CLS INP)
  lab en nightly.
- **T8-6** — partiel, S, P2, alias `ADR-0016`. Budgets lazy chunks (ExcelJS/ OL
  déjà lazy — documenter plafonds séparés).
- **T9-1** — décision, M, P1, alias `P-3`. Choisir + câbler collecteur
  (Sentry/OTel) + DSN + CSP `connect-src`. Mémo produit :
  `docs/architecture/memo-telemetrie.md` (état `LoggerPort`/
  `ConsoleLoggerAdapter`, aucune sortie réseau — décision réservée à un humain).
- **T9-2** — partiel, S, P1, alias `P-2`. Brancher `GlobalErrorHandler` +
  `LoggerPort` sur le collecteur.
- **T9-3** — ouvert, M, P1, alias `P-4`. Correlation-id HTTP (auth/error
  interceptors) ↔ télémétrie.
- **T9-4** — partiel, S, P2, alias `P-1`. Docs d'usage LoggerPort (niveaux,
  redaction PII).
- **T9-5** — différé, M, P2, alias `SRE`. SLO front basiques (error rate, auth
  fail rate) + alerte.
- **T10-1** — ouvert, M, P1, alias `Big Tech gap`. Politique HTTP : timeout
  explicite par API_URL + retry idempotent GET.
- **T10-2** — ouvert, M, P1, alias `Big Tech gap`. Mode dégradé UI quand API
  0/5xx (empty states documentés + tests).
- **T10-3** — ouvert, M, P2, alias `Big Tech gap`. Circuit/backoff pour boucles
  facade `resource` (éviter storm).
- **T10-4** — ouvert, M, P1, alias `croise T12`. Smoke « back offline » : auth +
  pages clés restent safe.
- **T10-5** — **fait** (même revue que T4-6, 2026-08-11), S, P2. Runbook
  `docs/architecture/runbook-csp-grafana.md` — comportement fail-closed déjà
  correct dans le code, seulement documenté en commentaires dispersés avant ce
  jour.

### 3.4 Qualité de code — corrections ponctuelles SEOS (ex-T11, sous-ensemble)

- **I18N-NATIVE-1** — partiel, M, P2 (2026-10-04). Angular a migré de Transloco
  vers `@angular/localize` (ADR-0085) : zéro dictionnaire HTTP, générateur de
  shell natif, preuve de bijection des 1 869 clés historiques,
  `ngc`/tests/builds verts. Coût transitoire mesuré : le catalogue historique
  compilé porte le bundle initial brut Linux de 522,76 à 754,70 kB, sous le
  seuil de warning de 900 kB. Travail restant non bloquant : quand une surface
  historique est réellement remaniée, remplacer ses appels dynamiques par
  `i18n`/`$localize`, vérifier que ses messages retombent dans ses chunks lazy,
  puis retirer les clés devenues mortes. Ne pas créer un découpage de catalogue
  spéculatif avant une mesure par route ; seuil de réévaluation : budget 900 kB
  approché ou deuxième locale produit approuvée.

- **T11-2** — fait, S, P2, alias `CI-2`. `check:i18n` local aligné sur CI
  bloquante (retrait `--warn-only`).
- **T11-3** — **fait** (2026-08-11), M, P2. Purge clés i18n orphelines : 255
  signalées → 200 faux positifs confirmés (construction dynamique) + 55 clés
  confirmées mortes par grep exhaustif, supprimées. Flag `--list-unused` ajouté
  à `tools/check-i18n.mjs` pour pouvoir les nommer (auparavant, seul un compte
  était affiché).
- **T11-4** — ouvert, M, P2, alias `K-6`. Union littérale clés i18n (tsc).
- **T11-6** — **fait**, S, P2, alias `F-6, clos 2026-08-10`. Plafond poids
  fichiers : `ALLOWLIST_LIGNES` confirmée vide (0 exemption silencieuse). Le
  vrai défaut trouvé : le message d'erreur du script recommandait lui-même
  `--no-verify`, à l'exact opposé de la règle « jamais contourner pre-commit » —
  retiré.
- **T11-8** — ouvert, M, P1, alias
  `NOUVEAU 2026-08-10, précisé après vérification HttpCacheStore`. Pattern
  `entityCache = new Map()` non borné, dupliqué indépendamment dans 67 fichiers
  mapper. Nuancé après vérification croisée avec `HttpCacheStore` : pas une
  fuite permanente stricte (`SessionService.clear()` recharge la page), mais
  croissance non bornée pendant une session active longue, jamais mesurée. Mémo
  produit : `docs/architecture/politique-cache-mappers.md` (conception
  `CachedEntityMapper`/LRU proposée, aucun mapper modifié — décision de
  migration réservée à un humain).
- **T11-9** — **fait** (2026-08-10), S, P2, alias
  `NOUVEAU 2026-08-10, clos 2026-08-10`. 3 composants dérogeant à la convention
  Signal Forms migrés (dont fusion parent+enfant sur instruction explicite «
  jamais de `ReactiveFormsModule` »).
  `grep -rl "ReactiveFormsModule" libs/ apps/` → 0 import réel restant.

### 3.5 Tests spécifiques aux modules SEOS (ex-T12, sous-ensemble)

- **T12-1** — **fait**, L, P0, alias `C-2`. Target `test` + suites
  dashboard/monitoring/reporting/interactive-map (mappers + filtres +
  presenter).
- **T12-2** — **fait**, S, P0, alias `C-5a`. Specs orphelines settings-security
  (domain/app/ui) câblées dans `project.json`.
- **T12-9** — ouvert, L, P2, alias `K-9`. Revue WCAG AA `shared-ui`.
- **T12-17** — partiel, L, P1, alias `L-CORE · L-UI`. Specs unit restantes
  `core` + `shared-ui` composants.
- **T12-19** — **fait** (2026-08-10), S, P1. 4 use-cases sur 6 sans test dans
  `report-states/application` — 4 specs ajoutées.
- **T12-20** — **fait** (2026-08-10), S, P1, alias
  `NOUVEAU 2026-08-10, découvert en produisant P1-1, clos 2026-08-10`.
  `RequestsDetailsMapper` sans test unitaire — découvert en produisant le mémo
  P1-1, son équivalent `ReportStatesDetailsMapper` avait, lui, un test.
- **T12-21** — **fait** (2026-08-10), S, P2. Code mort public confirmé
  (`isReportStatesDetailsQualificationState`) — supprimé.
- **T12-22** — **fait** (2026-08-10), S, P1. Même classe de fuite i18n que
  T13-10, préfixe différent : `report-states-details-status-label.constant.ts`
  empruntait `REQUESTS.ALL.FILTER.STATUS_*` pour 6 des 7 statuts.
- **T12-23** — **fait**, S, P2, alias
  `NOUVEAU 2026-08-10, découvert en exécutant P2-1`. `[formField]` (Signal
  Forms) interdit l'attribut natif `maxlength` — découvert en migrant
  `tasks-actions-processing-form-dialog.component.ts`.
- **T12-24** — **fait** (2026-08-10), S, P2, alias
  `NOUVEAU 2026-08-10, découvert en traitant T12-21, clos 2026-08-10`. Autres
  type-guards d'énum morts, même famille que T12-21
  (`isReportStatesDetailsStatus`, `isProcessingDetailsState`,
  `isProcessingDetailsProcessingState`) — supprimés.
- **T13-12** — **fait** (2026-08-11), S, P2, alias
  `lié T12-3/T12-5, clos 2026-08-11`. `@cmz/workflow-details-domain` sous le
  seuil ADR-0021 : 71,3 % → 96,5 % statements.
- **T13-13** — **fait** (2026-08-11), S, P2. Catch-block validation UI jamais
  testé — specs créées pour les deux dialogs (report-states/ requests), 3 cas
  chacun.
- **T13-15** — **fait** (2026-08-11), M, **P1**, alias
  `NOUVEAU 2026-08-11, même classe que T1-5/ADR-0022`. Corpus
  `monitoring`/`reporting`/`interactive-map` périmé depuis T1-6 (nœuds corpus
  pointaient encore vers les 3 anciens chemins d'entités supprimées). Corrigé,
  100 % verified/tranche-closed après régénération.
- **OPS-16** — ouvert, M, P1, alias `réflexion 2026-08-17, suite OPS-15`.
  **Détection de dérive automatique du corpus vs legacy, avant que le gate casse
  en silence.** Constat : le même problème (chemins `legacy` périmés dans
  `corpus/*.pairs.jsonl` suite à une restructuration du dépôt legacy source)
  s'est produit deux fois pour les mêmes modules (`monitoring`/`reporting`) —
  une première fois sous T13-15 (2026-08-11), une seconde fois découverte le
  2026-08-17 (OPS-15) — et les deux fois, la découverte n'a eu lieu qu'en
  lançant `bun run corpus:full` manuellement, jamais via une alerte proactive.
  Coût direct : 61 chemins cassés d'un coup à corriger via un agent dédié
  (OPS-15), plutôt qu'une dérive détectée et corrigée au fil de l'eau. Root
  cause structurelle (pas un bug de code, une absence d'observabilité) : rien ne
  surveille si le contenu du legacy au SHA pinné (`legacy.lock.json`) a divergé
  de ce que le corpus déclare, entre deux exécutions de `corpus-full.yml` (qui
  ne tourne que sur push `main` + déclenchement manuel, jamais en continu).
  Justification de la priorité (P1, pas différé) : ADR-0029 (ligne 76) tranche
  explicitement que « SEOS/Angular reste le golden reference, le terrain de
  mesure ... Il n'est ni abandonné ni relégué derrière des POC spéculatifs » —
  le corpus n'est donc pas un vestige à déprioriser, c'est le seul étalon de
  fidélité de migration dont dispose le projet aujourd'hui (voir aussi ADR-0019
  : le corpus est un index de correspondances traçables, pas un jeu
  d'apprentissage — mais cet usage-là reste actif et voulu). Le vrai défaut
  n'est pas « faut-il le garder » mais « pourquoi le découvre-t-on en mode
  pompier ». Piste de solution (non implémentée, à trancher/budgéter) : (1) job
  CI léger et régulier (hebdomadaire, ou déclenché à chaque modification de
  `legacy.lock.json`) qui compare uniquement l'existence des chemins `legacy`
  déclarés contre le contenu réel du legacy au SHA pinné — sans lancer tout
  `corpus:full` (donc sans dépendance à Nx Cloud/build/lint/test), juste un
  diagnostic rapide de dérive de chemins, sur le modèle du script
  `resolve-status.mjs` déjà existant ; (2) séparer plus nettement le gate
  structurel (`corpus:ci`/`--structural-only`, ADR-0015, déjà non-bloquant sur
  le legacy) du gate de fidélité historique (`corpus:full`/`--verify`, dépendant
  d'une source externe qui peut dériver hors du contrôle de ce dépôt) dans la
  fréquence d'exécution et le niveau de criticité attendu. Aucune action
  entreprise sur ce point au-delà de cette documentation — décision
  explicitement laissée au porteur du projet, par cohérence avec la façon dont
  ADR-0019 a traité une question similaire (« reste ouverte et n'est pas
  tranchée ici »).
- **OPS-20** — **fait** (2026-08-18), S, P1, alias
  `audit 2026-08-17, suite PLAT-6`. **`corpus-full.yml` ne persiste jamais son
  résultat dans le dépôt.** Distinct d'OPS-16 (dérive du contenu legacy) : ici
  le problème existe même sans aucune dérive. `emit-pairs.mjs`, via
  `corpus:full`, écrit `corpus/*.pairs.jsonl` dans le working tree du runner
  GitHub Actions — confirmé en lisant `.github/workflows/corpus-full.yml` en
  entier : aucun step `git commit`/`git push`, aucun `actions/upload-artifact`,
  aucun mécanisme de rapatriement quel qu'il soit après le step
  `Corpus full (--verify, sans --structural-only)`. Concrètement : le run vert
  obtenu après OPS-17/OPS-18 (`monitoring`/`reporting` à
  `verified/applicable=100%`, `blocked=0`) a recalculé des
  `corpus/monitoring.pairs.jsonl` et `corpus/reporting.pairs.jsonl` corrects
  **dans l'éphémère du runner**, puis les a jetés à la fin du job. Les fichiers
  réellement committés sur `main` restent ceux d'OPS-18 (édités à la main via le
  générateur, jamais réellement passés par une exécution de `emit-pairs.mjs` que
  j'aurais pu observer moi-même — `bun`/`nx` absents de mon sandbox tout du long
  d'OPS-15 à OPS-18). Rien n'indique une divergence fonctionnelle actuelle (le
  run CI confirme que le générateur produit les bons chemins), mais rien ne le
  garantit non plus au niveau octet — `verified_at`, ordre des clés, ou un champ
  additionnel du générateur que je n'aurais pas anticipé pourraient différer
  entre ma version committée à la main et une vraie sortie de `emit-pairs.mjs`.
  Ce même défaut vaut pour les 18 modules, pas seulement
  `monitoring`/`reporting` — aucun des `corpus/*.pairs.jsonl` committés n'a
  jamais été garanti identique à une sortie CI réelle depuis la création de ce
  workflow. **Décision utilisateur** : « approche big tech ». Traduit en choix
  concret entre les deux options posées (commit-back automatique vs fail loud) :
  un run CI ne doit jamais pousser silencieusement sur `main` sans revue
  humaine/PR, même pour un artefact dérivé — c'est le principe qui prime chez
  les éditeurs qui traitent le contenu généré comme une source à revoir, pas
  comme un cache à rafraîchir en arrière-plan (le risque inverse : un bug du
  générateur commit-back silencieusement une régression business dans le corpus,
  jamais vue par personne). Retenu : **fail loud sur divergence**, pas de
  commit-back automatique. **Première implémentation invalidée le jour même par
  le premier run réel.** `git diff --exit-code --stat -- corpus/` a échoué sur
  les **18 modules** (1507 insertions/1507 suppressions, symétrique) — pas
  seulement `monitoring`/`reporting`. Diagnostic avant de conclure à une vraie
  divergence : `oracle_report.ran_at` (et tout `*.at` imbriqué) est horodaté
  avec `new Date().toISOString()` à **chaque** appel de `buildOracleReport()`
  (`tools/corpus/oracle-report.mjs`, « evidence horodatée » par conception,
  ligne 2 du commentaire du fichier) — un diff texte brut divergerait donc à
  _chaque_ exécution future, même sans aucun changement fonctionnel réel. Le
  gate tel qu'écrit initialement aurait donc bloqué `corpus-full.yml`
  indéfiniment, sur un faux positif structurel, pas sur la vraie dérive qu'il
  visait à détecter. Corrigé : `tools/corpus/check-corpus-committed.mjs`
  (nouveau script, ~190 lignes) remplace le `git diff` brut. Il compare
  `git show HEAD:<fichier>` (version committée) au fichier régénéré dans le
  working tree, **paire par paire** (indexées par `id`), après avoir retiré
  récursivement toute clé `ran_at`/`at` de chaque objet JSON — pas un diff
  texte. Exposé via `bun run check:corpus-committed` (`package.json`), appelé
  par `corpus-full.yml` après `corpus:full`. **Vérifié par test empirique local,
  pas seulement par lecture du code** : (1) contre `HEAD` inchangé → `OK`, 18
  fichiers ; (2) modification volontaire d'un `id` de paire
  (`dash-legacy-entity` → `...-TEST`) → détecté correctement (`paire disparue` +
  `paire nouvelle`), exit 1 ; (3) tous les `ran_at`/`at` du fichier réécrits à
  un horodatage différent (simulant un vrai run `corpus:full`, rien d'autre
  changé) → `OK`, aucun faux positif, exit 0. Les 3 cas couvrent exactement le
  défaut trouvé et sa correction. `node --check` (syntaxe) +
  `node tools/run-prettier.mjs --check`/`--write` (formatage) +
  `python3 -c "import yaml; yaml.safe_load(...)"` (YAML de `corpus-full.yml`) +
  `python3 -c "import json; json.load(...)"` (`package.json`) tous verts.
  **Limite explicite reconnue avant le fait suivant** : les 3 tests ci-dessus
  ont été faits avec `node` seul, jamais dans les conditions exactes du job CI —
  un vrai run CI a immédiatement invalidé cette seconde version aussi.
  **Deuxième itération, le jour même.** Le premier run CI réel de
  `check:corpus-committed` a échoué sur **1507/1507 paires — la totalité du
  corpus, tous les 18 modules**, y compris des modules jamais touchés par une
  édition manuelle (`report-states`, `processing`…), stables depuis longtemps.
  Ce taux de 100% (pas un sous-ensemble ciblé) indiquait un second défaut
  structurel du comparateur, pas une vraie divergence de contenu — confirmé en
  isolant le premier diff affiché (`report-states.approve.list-item-props`) :
  seul son champ `verified_at` (`"2026-08-11"`) aurait changé. Root cause :
  `emit- pairs.mjs` fixe `verified_at = today` (`ranAt.slice(0, 10)`, la date du
  jour d'exécution) pour **toute** paire `status: "verified"` — la
  quasi-totalité du corpus — à chaque run. Ce champ vit à la racine de la paire,
  pas dans `oracle_report`, donc la première version du script (qui n'excluait
  que `ran_at`/`at`) ne le voyait pas. Corrigé : `verified_at` ajouté à
  `VOLATILE_KEYS` dans `check-corpus-committed.mjs`. Avant de considérer le
  correctif complet, recherche exhaustive de toute autre clé du même type :
  script Python listant toutes les clés (récursif, tous niveaux) réellement
  présentes dans les 18 `corpus/*.pairs.jsonl` actuels — 47 clés distinctes
  recensées. Seule `legacy_ref.date` restait à vérifier (autre candidat
  plausible « date ») : tracée jusqu'à `legacy.lock.json#date`
  (`loadLegacyRef()`, `emit-pairs.mjs`) — fixe tant que le pin legacy ne change
  pas, pas un horodatage d'exécution, donc légitimement comparable, non exclue.
  Re-vérifié empiriquement après ce second correctif : (1) contre `HEAD`
  inchangé → `OK` ; (2) `verified_at`+`ran_at`+`at` réécrits sur **les 18
  fichiers simultanément** (reproduction exacte du scénario du run CI, rien
  d'autre changé) → `OK`, exit 0, aucun faux positif ; (3) modification
  volontaire d'un `id` de paire → toujours détectée correctement, exit 1 (la
  détection réelle n'a pas été cassée en élargissant l'exclusion).
  `node --check` + `node tools/run-prettier.mjs --check` verts. **Limite
  explicite, inchangée** : toujours pas de vraie exécution de
  `bun run corpus:full` suivie de ce step dans les conditions exactes de
  `corpus-full.yml` — seulement des simulations `node` locales, aussi proches
  que possible du scénario réel observé. Un troisième champ volatil non anticipé
  reste possible ; seul un nouveau run CI réel le confirmera ou l'infirmera. Si
  ce step réussit au prochain run, cela confirmera que le JSONL édité à la main
  depuis OPS-18 est fonctionnellement identique (hors horodatage) à la sortie
  réelle du générateur corrigé par OPS-17. **Troisième itération (2026-08-17,
  même jour) — root cause réelle, pas un champ volatil.** Diagnostic temporaire
  ajouté à `corpus-full.yml` (`git diff --stat` + `git diff -U5` brut sur
  `corpus/shared.pairs.jsonl`, avant tout filtrage — commit `1dbbc89`, retiré
  après diagnostic) plutôt que deviner un 4e candidat sans preuve. Le diff CI
  réel obtenu montre, pour **chaque** paire des 18 fichiers :
  `"oracle_report":{"mode":"structural-only", ...}` (côté committé,
  `verified_at:"2026-08-10"`) vs `"oracle_report":{"mode":"full", ...}` (côté
  régénéré par le run, `verified_at:"2026-08-17"`). Root cause confirmée par
  lecture croisée de `package.json` (`corpus:ci` = `--structural-only`, utilisé
  par `ci.yml` ; `corpus:full` = sans `--structural-only`, utilisé par
  `corpus-full.yml`) et `git log --oneline -- corpus/shared.pairs.jsonl` (5
  commits, tous via `corpus:ci`/édition manuelle — jamais un commit généré par
  une exécution réelle de `corpus:full`). **Ce n'est pas un artefact volatil
  comme `ran_at`/`verified_at`** : `oracle_report.mode` porte un signal réel
  (sous quel régime la paire a été vérifiée — avec ou sans correspondance
  legacy). L'ajouter à `VOLATILE_KEYS` masquerait une vraie question de fond
  plutôt que de la résoudre. **Question posée à l'utilisateur avant toute
  action** : `corpus-full.yml` doit-il vraiment tourner en mode `full` ? Réponse
  tranchée par relecture d'ADR-0015 et ADR-0029 : **oui, sans ambiguïté**.
  ADR-0015 §Décision point 4 : « Correspondance legacy : uniquement via
  `--verify` **sans** `--structural-only` (job `corpus-full`) ». ADR-0029 : «
  SEOS/Angular reste le **golden reference** ». Le mode `full` de
  `corpus-full.yml` est la seule vérification de correspondance legacy qui
  existe dans tout le dépôt — la réexaminer reviendrait à contredire ces deux
  ADR sans justification nouvelle. Conclusion : **le mode `full` est correct et
  volontaire ; le vrai défaut est que `corpus/*.pairs.jsonl` committé sur `main`
  n'a jamais reflété une exécution réelle de `corpus:full` depuis la création du
  corpus** — confirmé par l'historique git complet du fichier (aucun des 5
  commits touchant `shared.pairs.jsonl` ne provient d'un run `corpus:full` réel,
  cohérent avec l'absence documentée de tout mécanisme de commit-back dans
  `corpus-full.yml`, cf. plus haut dans cette même entrée). **Reste à faire (non
  trivial, hors capacité de mon sandbox actuel)** : régénérer les 18
  `corpus/*.pairs.jsonl` en mode `full` réel (nécessite
  `bun`/`nx`/`SEOS_LEGACY_ROOT`, absents de mon environnement d'exécution) et
  les committer, pour que le corpus committé corresponde enfin à ce que
  `corpus-full.yml` vérifie réellement. Option retenue et exécutée (commit
  `47a4abd`) : publication de `corpus/*.pairs.jsonl` régénéré via
  `actions/upload-artifact` dans `corpus-full.yml` quand
  `check:corpus-committed` échoue
  (`if: failure() && steps.check_corpus.outcome == 'failure'`) — étape
  diagnostique temporaire retirée dans le même commit. **Quatrième itération
  (2026-08-18) — clôture.** Run CI suivant (déclenché par `47a4abd`) a échoué
  comme attendu sur `check:corpus-committed` (même signature 1507/1507,
  cohérente avec le diagnostic — le corpus committé restait encore en
  `structural-only` à ce stade), et a publié l'artefact
  `corpus-full-regenerated-47a4abd8f3ca0e17bcb2d4355621184560c433bb` comme
  prévu. Utilisateur a téléchargé et fourni l'accès au dossier extrait. Avant de
  committer aveuglément, vérification programmatique complète (Python,
  comparaison paire par paire par `id`) : (1) même nombre de lignes par fichier
  (1507 total, 18/18 fichiers identiques en compte) — aucune perte de paire ;
  (2) mêmes 1507 `id` exactement des deux côtés (`old_ids == new_ids` sur chaque
  fichier) ; (3) distribution des `status` : `n/a` 922→924, `verified` 585→583,
  seulement **2 changements** de statut sur 1507 paires —
  `monitoring.shell.rov-section-enum` et `reporting.shell.rov-section-enum`,
  tous deux `verified → n/a`, avec `notes` confirmant « Enum section — pas de
  contrepartie legacy (design absent, confirmé par recherche exhaustive OPS-15)
  » — cohérent avec la requalification déjà actée sous OPS-18, pas une
  régression. (4) tous les fichiers de l'artefact confirmés `"mode": "full"`
  (18/18). Aucun signal de régression détecté : copie des 18 fichiers effectuée
  (`cp corpus-full-regenerated-.../*.pairs.jsonl corpus/`), JSON revalidé ligne
  par ligne sur les 18 fichiers après copie. Committé (`e78be02`). **Clôture
  confirmée (2026-08-18).** Commit du corpus régénéré a mécaniquement fait
  dériver `check:docs-freshness` (E-5/P1-9) — attendu et correct, pas un nouveau
  bug : les 2 changements de statut (`verified→n/a`) déplacent les compteurs
  agrégés dans `STATUS.md`/`LLM_CONTEXT.md` (585→583 correspondances, 922→924
  décisions `n/a`, couverture fichiers 914→918, 33.5%→33.6%). Corrigé via
  `bun run generate:status` exécuté par l'utilisateur en local (commit
  `e0d66d6`), pas de valeurs éditées à la main. **Run CI `corpus-full.yml`
  suivant (déclenché par `e0d66d6`, run
  [32126888570](https://github.com/ismaelkouda/cmz-platform/actions/runs/32126888570))
  : `Success`, 22m0s au total (job `corpus-full` : 19m47s).
  `bun run check:corpus-committed` passe au vert pour la première fois** —
  preuve CI réelle, indépendante de toute simulation locale, que le corpus
  committé sur `main` correspond enfin à la sortie réelle de `corpus:full`.
  Boucle des 4 itérations OPS-20 close : (1) `git diff` brut → faux positif
  `ran_at`/`at` ; (2) `verified_at` manqué → faux positif ; (3) root cause
  réelle `oracle_report.mode` structural-only/full, tranchée non-négociable par
  ADR-0015/ADR-0029, corpus jamais régénéré en mode `full` depuis sa création ;
  (4) régénération réelle via artefact CI + vérification programmatique paire
  par paire + commit + confirmation CI verte end-to-end.

### 3.6 Documentation & ADR spécifiques SEOS (ex-T13, sous-ensemble)

- **T13-2** — partiel, S, P2, alias `ROAD-1`. Clôturer ou corriger Phase 06
  feuille-de-route (largement fait en pratique).
- **T13-3** — ouvert, M, P2, alias `OUVERT-1 · GVR-5`. Cadrage IA local
  documenté (skills, MCP Nx, Web Codegen Scorer).
- **T13-4** — partiel, M, P1, alias `CORPUS-1`. Finaliser commit des 10 JSONL
  corpus + coverage générée.
- **T13-5** — ouvert, L, P1, alias `CORPUS-2`. Meta 12/12 ou règle écrite « hors
  scorecard IR » pour modules crud.
- **T13-7** — bloqué-humain, M, P1, alias `OPS-5`. Revue humaine ton des ~320
  traductions auto.
- **T13-8** — partiel, S, P2, alias `GVR-8`. Documenter `corpus:all`/ `emit-all`
  dans guides.
- **T13-9** — différé, S, P2, alias `ADR-0015`. ADR-0015 option : `oracle.mode`
  dans JSONL.
- **T13-10** — **fait** (2026-08-10), S, **P1**, alias
  `NOUVEAU 2026-08-10, clos 2026-08-10`. Fuite i18n confirmée : `report-states`
  (fiche « details ») utilisait le namespace `REQUESTS.DETAILS.*` au lieu de
  `REPORT_STATES.DETAILS.*`. Grep exhaustif a trouvé 15 fichiers (pas 10 comme
  le constat d'origine, 5 manquants dont 2 `.spec.ts`).
- **T13-11** — **fait** (2026-08-10), S, P2. Convention DI incohérente non
  documentée — 2 erreurs factuelles dans le constat initial corrigées après
  vérification (66 `@Injectable()` réels, pas 41 ; 555 `@Service()`, pas 554).
  Section ajoutée dans `LLM_CONTEXT.md` §2 avec la règle et les chiffres
  corrigés.

### 3.7 Backlog produit P2 (hors score IR, non bloquants Meta)

Ce sont des items produit purs, listés ici sans détail individuel car le fichier
source ne les détaille pas ligne à ligne (table synthétique) :

| Id           | Module                        | Tâche                                                     | Origine                |
| ------------ | ----------------------------- | --------------------------------------------------------- | ---------------------- |
| P2-WA-1      | workflow-action               | Parité ManagementDialog (tabs/photos/map/sweet-alert)     | processing/requests    |
| P2-WA-2      | processing                    | Operators multi-select                                    | processing             |
| P2-WA-3      | processing tasks/actions      | Sweet-alert + radio-card operator                         | processing             |
| P2-WA-4      | processing                    | Tranche D presenters UI + export Playwright               | processing             |
| P2-REQ-1     | requests                      | OSM link, mutations inline, chatbot UX                    | requests               |
| P2-MAP-1     | interactive-map               | Clusters/tuiles/geojson/filtres (= SIG P2)                | interactive-map · DT-1 |
| P2-INFRA-1…3 | administrative-infrastructure | Carte position, cascade geo, export listes                | admin-infra            |
| P2-COV-1…3   | coverage-areas                | Historique shared, GeoJSON preview, Excel                 | coverage-areas         |
| P2-CMS-1…2   | content-management            | Rich-text, preview média                                  | content-management     |
| P2-TEAM-1…3  | team-organization             | participants assign, free participants, arbre permissions | team-organization      |
| P2-BOUND-1   | administrative-boundary       | Smoke navigateur cascade/delete                           | admin-boundary         |
| P2-MON-1     | monitoring→dashboard          | Retrofit Grafana SVG                                      | monitoring             |

Tous **ouverts**, non détaillés individuellement dans le fichier source.

---

## 4. Hygiène opérationnelle permanente (OPS)

Pertinente quel que soit l'objectif du dépôt — CI, protection de branche, hooks,
gouvernance, sécurité, licences.

### 4.1 Préalable forge / ARB

- **OPS-2** — **fait** (2026-09-14), S, P1 Ops, alias `G-2`. L'API de la forge
  confirme que `main` applique exactement les 16 checks stricts versionnés,
  `enforce_admins`, une approbation CODEOWNERS, `dismiss_stale_reviews`,
  `require_last_push_approval`, l'historique linéaire, la résolution des
  conversations et l'interdiction des force-pushes/suppressions. Voir OPS-27
  pour la preuve empirique du refus de push direct et du blocage sans review.
- **OPS-3** — **fait** (2026-09-14), S, P1 Ops, alias `G-7 · T6-4`. Workspace Nx
  Cloud connecté (`nxCloudId` `69cfa6ba213c8001d0f75641`), secret GitHub
  `NX_CLOUD_ACCESS_TOKEN` présent et effectivement injecté masqué. Le CI `main`
  [#34828468339](https://github.com/ismaelkouda/cmz-platform/actions/runs/34828468339)
  est vert et prouve des `[remote cache]` réels : 41/74 tâches de lint, soit
  55,41 %. Le nightly
  [#34823198590](https://github.com/ismaelkouda/cmz-platform/actions/runs/34823198590)
  est vert. Les trois workflows Nx conservent le fallback sûr `NX_NO_CLOUD=true`
  lorsque le secret est absent. _(= T6-4, même item, deux ids historiques.)_
- **OPS-4** — **fait** (2026-09-14), S, P1, alias `P1-13`. `@ismaelkouda` et
  `@soumailakouda` couvrent chaque zone de `CODEOWNERS` ; `@soumailakouda`
  dispose de la permission `write` et les PR qui exigent son second regard lui
  sont assignées avec une demande de review, afin de déclencher les
  notifications GitHub.
- **OPS-8** — ouvert, S, P1 Ops, alias `carto #6`. `nginx -t` réel conf + CSP.
  _(recoupe T4-1, même sujet.)_
- **OPS-9** — **fait localement** (2026-08-16), M, P0 Ops. Cause racine isolée
  sous Node `22.22.3` : ce n'était ni TypeScript, ni le code applicatif, ni Nx
  Cloud. Le cache compilateur persistant optionnel d'Angular ouvrait
  `angular-compiler.db` avec le binding natif LMDB `3.5.4` sur macOS arm64 ; le
  processus Node terminait en `SIGABRT`
  (`pointer being freed was not allocated`, pile native `EnvWrap::open`). Le
  message esbuild `all goroutines are asleep - deadlock` observé ensuite était
  secondaire à la disparition du processus hôte. Un cache existant mis en
  quarantaine puis une base neuve ont reproduit le même crash : l'hypothèse
  d'une simple corruption de cache est donc réfutée. Correctif minimal dans
  `apps/backoffice-angular/project.json` : `cli.cache.enabled=false` désactive
  seulement ce cache Angular pour cette application ; le cache de tâches Nx
  reste actif. Preuves sans `CI=true`, sans Nx Cloud et sans cache Nx : builds
  `development` et `production` verts, `ngc --noEmit` vert et suite officielle
  `@angular/build:unit-test` verte (14 fichiers, 57 tests). Le build production
  reste dans le budget initial (`872.64 kB` pour une limite d'avertissement à
  `900 kB`).
- **OPS-10** — **fait localement** (2026-08-16), S, P0 Ops. Node `22.22.3` était
  disponible via NVM et a été explicitement activé conformément à `.nvmrc`.
  `bun run check:engines` est vert, puis `bun install --frozen-lockfile` a
  terminé avec succès. Les gates rejoués dans ce runtime conforme sont verts :
  plateforme de génération (94 tests core + 4 Angular + 5 ReactJS), Oracle des
  targets (72 bibliothèques), `ngc`, tests Angular et deux builds d'OPS-9. Le
  dépôt conserve son contrôle fail-closed : un shell parent qui n'active pas
  `.nvmrc` et reste en `22.21.0` sera toujours refusé ; il doit exécuter
  `nvm use` avant Bun. Au passage, `check:targets` a été rendu compatible avec
  les deux sorties réelles de `nx show projects` (noms ligne par ligne ou
  tableau JSON compact), supprimant un faux négatif de 144 violations sans
  affaiblir l'oracle.
- **OPS-11** — **fait localement, à revoir/committer séparément** (2026-08-16),
  S, P0 Ops. `format:check` signalait exactement **29 fichiers** suivis, et non
  99 : 4 fichiers application/tests, 16 `project.json` de
  dashboard/interactive-map/monitoring/reporting, 2 specs dashboard, `nx.json`
  et 6 outils Node. Le formatage Prettier mécanique produit 64 insertions/133
  suppressions sans changement intentionnel de comportement. Preuves après
  réécriture : `format:check` vert, `git diff --check` vert et `check:all`
  complet vert. Ne pas mélanger ce lot au prochain changement de capacité de la
  plateforme.
- **OPS-1** — **fait** (2026-08-16), M, P0 Ops, alias `P0-N1`. Push
  `feature/plat-5-generator-platform` (109 commits, PLAT-5G→5K inclus) effectué
  avec succès (`git push origin feature/plat-5-generator-platform`, gitleaks 0
  leak). `main` a également reçu ces commits directement (push précédent).
  Première CI réelle observée : **run #39**
  (`https://github.com/ismaelkouda/cmz-platform/actions/runs/31975317345`,
  commit `ebd6df1`, déclenchée par le push direct sur `main`) — **statut global
  rouge à l'observation initiale**, 3 causes distinctes identifiées et
  documentées séparément sous **OPS-12** ci-dessous. Aucune des 3 causes n'est
  liée au contenu de PLAT-5G→5K (tests, gate directeur, oracle d'exécution) : ce
  sont des défauts de câblage CI préexistants et une dette de sécurité
  transitive, découverts seulement maintenant faute d'exécution CI antérieure
  sur ce lot. **Limite explicite :** je n'ai pas personnellement inspecté chaque
  job de la matrice `check:publication-durability` (`macos-14`/APFS +
  `ubuntu-24.04`/ext4) attendue par PLAT-5F — seul le statut global de la run a
  été rapporté, d'abord comme vert puis corrigé en rouge par l'utilisateur avec
  les logs exacts des 3 échecs. La promotion PLAT-5F → M3 reste donc **non
  confirmée** tant qu'une run CI verte n'a pas été observée après correction
  d'OPS-12.
- **OPS-12** — **partiel** (2026-08-16), M, P0 Ops. Trois causes distinctes de
  rouge sur la run CI #39, aucune liée au contenu PLAT-5G→5K :
    - **OPS-12a — fait.** `check:dto-schema` (ajouté au job `docs-freshness` par
      T13-17/OPS le 2026-08-14) importe `typescript` via
      `tools/schema/generate-dto-schema.mjs`, mais ce job était conçu Node pur
      (`check:docs-freshness` ne lit que `project.json`/corpus, sans dépendance
      npm) — jamais de `bun install`, donc `ERR_MODULE_NOT_FOUND 'typescript'`
      dès la première exécution réelle du step. Aucune run CI n'avait encore
      exercé ce chemin avant #39, d'où l'angle mort resté invisible. Corrigé :
      `oven-sh/setup-bun@v2` + `bun install --frozen-lockfile` ajoutés au job
      `docs-freshness` dans `.github/workflows/ci.yml`, avant le step
      `check:dto-schema`. Vérifié **localement** avec `node_modules` déjà
      installé (le sandbox ne peut pas exécuter `bun`, seulement `node`/`npx`) :
      `node tools/check-dto-schema.mjs` → `OK` (432 définitions, 303 DTOs, 3
      avertissements de portée non bloquants déjà documentés en T2-1). YAML
      validé structurellement (`python3 -c "import yaml; yaml.safe_load(...)"`),
      mais **le job CI complet avec `bun install` réel n'a pas été rejoué par
      moi** — à confirmer par la prochaine run CI.
    - **OPS-12b — fait.** `bun run check:dead-code` (knip) échouait avec «
      Unlisted binaries (1) : `semgrep` — `package.json` » : `semgrep` apparaît
      dans le script `check:sast` de `package.json` mais est un outil Python
      installé via `pip install semgrep==1.172.0` dans un job CI séparé
      (`sast`), jamais un binaire npm/bun — faux-positif de détection knip, pas
      un vrai défaut. Corrigé : ajout de `"ignoreBinaries": ["semgrep"]` à
      `knip.json`, champ de premier niveau confirmé dans le code source de
      `knip@6.31.0` (`ConfigurationChief.js`, valeur par défaut `[]`). **Limite
      explicite : je n'ai pas pu exécuter `knip` en entier dans ce sandbox**
      (`RangeError: Array buffer allocation failed` dans le parseur
      `oxc-parser`, contrainte mémoire de l'environnement, sans rapport avec la
      modification) — la correction est structurellement correcte et validée par
      lecture du schéma/code source de l'outil, mais pas par une exécution
      réelle réussie ; à confirmer par la prochaine run CI.
    - **OPS-12c — fait** (2026-08-17). `bun audit --audit-level=high` remontait
      4 vulnérabilités high dans des dépendances transitives (confirmé deux fois
      par l'utilisateur en CI réelle, `bun` absent du sandbox d'exécution
      local). L'utilisateur a lancé `bun update` de son côté : n'a bumpé que des
      dépendances directes proches de leur plage déjà satisfaite
      (`@commitlint/cli`, `@typescript-eslint/utils`, `lint-staged`,
      `angular-eslint`) sans toucher aux 3 paquets vulnérables — attendu,
      `bun update` respecte les plages semver déclarées par les paquets parents
      et ne peut pas les forcer au-delà. **2 CVE sur 3 corrigées par `overrides`
      ciblé dans `package.json`**, versions vérifiées individuellement sur le
      registre npm avant écriture (pas de supposition), puis `bun.lock` régénéré
      côté utilisateur (`bun install` sans `--frozen-lockfile`) et poussé
      (commit `d4af5e7`). **Confirmé résolu par une exécution CI réelle** (log
      `bun audit` collé par l'utilisateur le 2026-08-17 après push) : `nanoid`
      et `js-yaml` n'apparaissent plus dans le rapport, seule l'exception
      `image-size` documentée ci-dessous subsiste :
        - `nanoid` `<3.3.18` (via `postcss` — boucle infinie si `size=0`,
          [GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8))
          → `overrides["nanoid"] = "3.3.18"`, dernière version publiée de la
          ligne 3.x (dist-tag `legacy`, confirmée existante sur le registre).
        - `js-yaml` `>=4.0.0 <4.3.1` (via `eslint`/`@eslint/eslintrc`,
          `@commitlint/cli`/`cosmiconfig`,
          `@nx/js`/`babel-plugin-macros`/`cosmiconfig`,
          `@nx/angular`/`@nx/rspack`/`postcss-loader`/`cosmiconfig`,
          `@nx/web`/`@nx/webpack`/`postcss-loader`/`cosmiconfig` —
          CVE-2026-59870, consommation CPU quadratique en résolution `!!omap`) →
          `overrides["js-yaml"] = "4.3.1"`, version publiée 2026-07-31 (plus
          d'un mois après `4.3.0`, cohérent avec un correctif de sécurité),
          confirmée existante sur le registre.
        - **Historique clos le 2026-10-04 — `image-size` `<=2.0.2`, exception
          alors assumée et documentée.** Vérification sur le registre npm :
          **`image-size@2.0.2` est la dernière version publiée** ; aucun
          correctif n'est disponible en amont à ce jour. Une première tentative
          d'`overrides["image-size"] = "2.0.3"` a été écrite par erreur (version
          inventée sans vérification préalable), détectée et corrigée avant tout
          commit en revérifiant le registre. Un `overrides` vers `2.0.2` (seule
          version existante) serait sans effet — toujours la version vulnérable.
          Investigation de l'usage réel : `image-size` n'est jamais une
          dépendance directe — c'est une dépendance optionnelle transitive de
          `less` (`optionalDependencies` de `less@4.5.1`), lui-même déclaré
          uniquement comme `peerDependency` **optionnelle** de `@angular/build`,
          `@nx/webpack` et `vite`. **Aucun fichier `.less` n'existe dans `apps/`
          ni `libs/`** (`find … -iname "*.less"` vide) — le projet est
          exclusivement Tailwind/CSS. `less` est physiquement présent dans
          `node_modules/.bun/` (résolu par le lockfile car peer dep optionnelle
          listée) mais son code, et donc celui d'`image-size`, n'est jamais
          chargé à l'exécution : le parseur ICNS/JXL/HEIF vulnérable ne
          s'exécute que si `less` traite un fichier `.less`, ce qui n'arrive
          jamais dans ce dépôt. Tentative de neutralisation via `overrides`
          explorée et abandonnée : la documentation officielle Bun
          (`bun.com/docs/pm/overrides`, section Limitations) confirme
          explicitement que Bun ne supporte pas la forme pnpm `"pkg@"`
          (sélecteur vide) ni `"-"` (suppression de dépendance) — toute
          tentative de ce type est silencieusement ignorée avec un
          avertissement, donc inefficace. **Risque résiduel accepté et
          documenté** : CVSS 8.7 (DoS/disponibilité uniquement, pas de RCE ni
          fuite de données — `AV:N/AC:L … VC:N/VI:N/VA:H`), EPSS 0.43% (34ᵉ
          percentile, faible probabilité d'exploitation), déclenchable
          uniquement en traitant un buffer ICNS/JXL/HEIF malveillant via `less`,
          jamais invoqué dans ce dépôt. **Post-régénération du lockfile
          (2026-08-17)** : le rapport CI confirmé liste désormais 2 lignes pour
          cette même CVE au lieu d'1 (`@angular/build › less › image-size` et
          une deuxième ligne mentionnant
          `workspace:@cmz/administrative-boundary-data › vitest`). Vérifié dans
          `bun.lock` : une seule version d'`image-size` est verrouillée
          (`0.5.5`, uniquement via `less@4.5.1`) — `vitest@4.1.10` n'a aucune
          dépendance vers `less` ni `image-size` dans son arbre
          (`node_modules/.bun/` confirme une seule installation physique du
          paquet). La deuxième ligne est un artefact d'affichage de `bun audit`
          (regroupement par workspace consommateur dans le graphe partagé du
          lockfile), pas une seconde occurrence réelle du paquet ni une CVE
          distincte. Le risque documenté ci-dessus reste inchangé et s'applique
          identiquement à la version verrouillée `0.5.5` — l'advisory
          GHSA-w3rx-r6r6-pgpr ne déclare aucune plage de version affectée
          structurée (« Affected versions: Unknown » sur la page GitHub), seul
          le texte « through 2.0.2 » la mentionne dans sa description, cohérent
          avec une couverture de toute la ligne 0.x/2.x tant qu'aucun correctif
          n'est publié. À rouvrir si `less` cesse d'être une dépendance dormante
          (ajout d'un fichier `.less`) ou si les mainteneurs d'`image-size`
          publient un correctif. **Révision staff du 2026-10-04 : exception
          supprimée, pas prolongée.** Les avis ont depuis été structurés avec un
          correctif disponible. Une mise à jour ciblée de `less` `4.5.1` vers
          `4.9.1` remplace sa dépendance historique `image-size` par
          `probe-image-size`; `image-size` n'est donc plus résolu dans
          `bun.lock`. Less reste uniquement une peer optionnelle dormante des
          outils Angular/Vite : aucun fichier `.less`, aucune dépendance racine
          et aucun override ne l'activent dans ce dépôt. Les deux `--ignore` ont
          été retirés de `ci.yml` et de l'auto-réparation;
          `bun audit --audit-level=high` redevient strict, sans exception. La
          gate `check:image-size-security` interdit toute résolution de
          `image-size`, y compris sous une clé de lockfile imbriquée, ainsi que
          tout usage Less non formalisé. Si Less devient réellement nécessaire,
          son adoption devra être explicite, documentée et revue.
    - **OPS-12e — fait** (2026-08-17). `bun audit` (sans `--audit-level`, donc
      incluant `moderate`/`low`, non bloquant en CI qui ne filtre que `high`)
      remonte 13 vulnérabilités sur 6 paquets supplémentaires. Analysés un par
      un avant toute action, avec la même discipline que OPS-12c (CVSS/EPSS,
      chemin de dépendance réel, vérification registre npm avant écriture) :
        - `postcss` `<=8.5.22` (chemin direct + via `@angular/build`,
          `@tailwindcss/postcss`, `@nx/angular`/`@nx/webpack`,
          `@nx/web`/`@nx/webpack` — CVE-2026-69153, correctif incomplet d'un CVE
          antérieur permettant la lecture arbitraire de fichiers `.map` via
          `sourceMappingURL` quand `from` n'est pas fourni ; CVSS 6.3,
          confidentialité faible uniquement) →
          `overrides["postcss"] = "8.5.23"`, version patchée officielle publiée
          par les mainteneurs, confirmée existante sur le registre, compatible
          avec toutes les plages `^8.x` déclarées par les consommateurs (aucun
          saut majeur).
        - `undici` `<6.28.0` (via `@angular/cli` › `pacote` ›
          `@npmcli/run-script` › `node-gyp` — build-time uniquement, jamais en
          runtime) — désynchronisation de réponse HTTP via
          `interceptors.retry()` (CVE-2026-16728, CVSS 4.8, nécessite un
          upstream malveillant/défaillant et un proxy qui relaie
          `Content-Length` sans le recalculer — inapplicable au profil d'usage
          réel mais corrigé par prudence) → `overrides["undici"] = "6.28.0"`,
          patch officiel dans la ligne 6.x elle-même (pas de saut majeur),
          confirmé existant sur le registre.
        - `@hono/node-server` `<1.19.15` et `hono` `<4.12.34` (chemin unique :
          `@angular/cli` › `@modelcontextprotocol/sdk` — cette paire n'est
          qu'une dépendance transitive de l'outil CLI Angular utilisé en
          local/CI, jamais chargée dans le code applicatif servi aux
          utilisateurs) — plusieurs CVE moderate/low (ReDoS CORS, fuite
          cross-utilisateur du cache SSR `memo()`, désynchronisation proxy,
          ReDoS middleware langue) →
          `overrides["@hono/node-server"] = "1.19.15"` et
          `overrides["hono"] = "4.12.34"`, versions patchées confirmées
          existantes sur le registre, compatibles avec les plages
          `^1.19.9`/`^4.11.4` déclarées par `@modelcontextprotocol/sdk@1.29.0`
          (aucun saut majeur).
        - `uuid` `<11.1.1` (via `workspace:@cmz/shared-browser` › `exceljs` —
          `exceljs@4.4.0` déclare `"uuid": "^8.3.0"`, et `8.3.2` est la dernière
          version publiée de la ligne 8.x ; aucun correctif n'existe dans cette
          plage, le patch minimum `11.1.1` casserait la contrainte semver
          déclarée par `exceljs`) — **exception assumée et documentée, pas
          d'`overrides` écrit.** CVE-2026-41907 (CVSS 6.3, intégrité faible) :
          absence de vérification de bornes dans les méthodes
          `v3()`/`v5()`/`v6()` de l'API `uuid` quand un buffer de sortie est
          fourni explicitement par l'appelant. Vérifié indépendamment
          (`grep -rn "require('uuid')" node_modules/exceljs/lib`, confirmant une
          note d'audit antérieure du 2026-08-03) : un seul point d'appel dans
          `exceljs`, `cf-rule-ext-xform.js`, qui utilise exclusivement `v4()`
          sans buffer — hors du périmètre exact de cette CVE. Risque résiduel
          jugé négligeable. À rouvrir si `exceljs` publie une version compatible
          `uuid >=11.1.1`, ou si un usage direct de `uuid` avec buffer apparaît
          ailleurs dans le code.
        - `esbuild` `>=0.27.3 <0.28.1` — **correction du diagnostic initial du
          2026-08-17** : la première analyse n'avait vérifié que la résolution
          top-level (`esbuild@0.28.1` via `@angular/build`, hors plage
          vulnérable) et avait conclu à un faux positif. Après régénération
          réelle de `bun.lock` par l'utilisateur (`bun install`), `bun audit` a
          persisté à signaler ce paquet — vérification approfondie du lockfile
          (`grep -o '"esbuild@[0-9.]*"' bun.lock`) révèle en fait **deux
          résolutions distinctes coexistant dans le graphe** : `esbuild@0.28.1`
          au niveau `@angular/build` (version exacte, hors plage vulnérable) et
          `esbuild@0.27.7` sous `vite@7.3.5` (`"esbuild": "^0.27.0"`), cette
          dernière bien `>=0.27.3 <0.28.1` — dans la plage vulnérable. Ce
          n'était donc pas un faux positif : un vrai second exemplaire
          vulnérable existe, manqué par la première analyse faute d'avoir
          vérifié l'exhaustivité des résolutions imbriquées avant de conclure.
          **Exception assumée, pas d'`overrides` écrit** : en semver `0.x`,
          `^0.27.0` se comporte comme un verrou strict sur la ligne `0.27.x`
          (pas d'extension au `0.28.x`) ; aucune version `0.27.x` publiée
          n'atteint `0.28.1`, donc aucune version compatible avec la contrainte
          déclarée par `vite@7.3.5` n'existe hors de la plage vulnérable — un
          `overrides` forcé à `0.28.x` violerait cette contrainte et risquerait
          de casser la résolution de `vite`. Risque résiduel jugé négligeable :
          GHSA-g7r4-m6w7-qqqr (severity low, CVSS 2.5, `AV:L/AC:H/PR:L`)
          concerne un traversal de chemin dans le dev server
          `esbuild --servedir` via des backslashes, **exclusivement exploitable
          sous Windows** (`path.Clean()` de Go est POSIX-only), et nécessite
          déjà des privilèges locaux ; ce dépôt exécute sa CI sur
          `ubuntu-24.04`/`macos-14` uniquement (matrice
          `check:publication-durability`) et n'expose jamais ce dev server en
          production. À rouvrir si `vite` publie une version majeure compatible
          `esbuild
            > =0.28.1`, ou si une matrice CI Windows est introduite. Toutes les versions `overrides` ci-dessus vérifiées existantes sur le registre npm (`curl
            > https://registry.npmjs.org/<pkg>`+ inspection`versions.keys()`) avant écriture dans `package.json`. **`bun.lock`non régénéré dans ce commit** — même limite structurelle que OPS-12c :`bun`absent du sandbox d'exécution. Nécessite`bun
            > install`(sans`--frozen-lockfile`) côté utilisateur avant que ces `overrides` prennent effet et que la CI (`bun
            > install --frozen-lockfile`) ne les valide.
    - **OPS-14 — fait** (2026-08-17). `bun run corpus:full` (job
      `corpus-full.yml`, déclenché manuellement après OPS-13/13b) échouait sur
      les 18 modules du corpus, chacun avec le même motif :
      `NX Cloud: Workspace is unable to be authorized. Exiting run. / Invalid Credentials (Nx Cloud ID)`,
      précédant tout essai réel de `build`/`lint`/`test`. Root cause identifiée
      par lecture directe de `.github/workflows/corpus-full.yml` et comparaison
      avec `ci.yml` : `nx.json` déclare un `nxCloudId`
      (`69cfa6ba213c8001d0f75641`), et `ci.yml` injecte le secret
      `NX_CLOUD_ACCESS_TOKEN` en variable d'environnement (ligne 28) pour
      authentifier chaque appel `nx`, mais `corpus-full.yml` ne l'a jamais fait
      — oubli distinct de la régression `check:dto-schema` d'OPS-12a, sur un
      autre workflow. Aggravé par `tools/corpus/module-gate.mjs` (`runMany()`) :
      le gate H-2 traite tout échec du process `bunx nx run-many` comme un échec
      de build/lint/test, sans distinguer un refus d'authentification Nx Cloud
      (bruit réseau, dégradable selon le commentaire de `ci.yml` lui-même : «
      Sans claim + secret : bruit 401 / pas de remote cache — acceptable
      temporairement ») d'un vrai échec de code — et Nx CLI lui-même n'a pas
      dégradé gracieusement ici : le message « Exiting run » confirme que
      l'absence de token a arrêté l'exécution entière, pas seulement désactivé
      le cache distant. Fix : ajout de
      `env: NX_CLOUD_ACCESS_TOKEN: ${{ secrets.NX_CLOUD_ACCESS_TOKEN }}` à
      `corpus-full.yml`, identique à `ci.yml`, avec un commentaire expliquant
      pourquoi ce workflow y est plus sensible que `ci.yml` (jobs indépendants
      côté `ci.yml`, gate agrégé fail-closed côté `module-gate.mjs`). Confirmé
      avec l'utilisateur que le secret `NX_CLOUD_ACCESS_TOKEN` existe déjà dans
      les settings GitHub Actions du repo — le fix n'a donc pas nécessité de
      créer/réclamer un nouveau workspace Nx Cloud, seulement de propager le
      secret déjà valide au workflow qui en manquait. Vérification avant commit
      : YAML validé (`python3 -c "import yaml; yaml.safe_load(...)"`), clé
      `NX_CLOUD_ACCESS_TOKEN` bien présente dans le bloc `env` parsé,
      `node tools/run-prettier.mjs --check` vert. **Limite explicite** : je n'ai
      pas pu déclencher `corpus-full.yml` moi-même (pas d'accès réseau GitHub
      Actions dans ce sandbox) — le fix est structurellement correct (même
      mécanisme que `ci.yml`, secret confirmé existant par l'utilisateur) mais
      reste à confirmer par le prochain run réel, qui devra alors atteindre les
      étapes `build`/`lint`/`test` de chaque module et échouer ou réussir sur
      leur mérite réel, pas sur un refus d'authentification en amont.
    - **OPS-15 — fait** (2026-08-17). Confirmation par le run réel : OPS-14 a
      résolu l'authentification Nx Cloud, `corpus:full` a atteint
      build/lint/test sur les 18 modules — 16/18 ont réussi. 2 échecs réels,
      distincts, restants : `monitoring` et `reporting`, chacun avec plusieurs
      traceurs à `verified/applicable=29%` (`blocked` élevé), sous le seuil
      `≥80%` requis par `resolveStatus()`/`printReport` pour `corpus-ready`.
      Root cause : les champs `legacy` de 27/43 paires (`monitoring`) et 34/49
      paires (`reporting`) pointaient vers des chemins qui n'existent plus dans
      le dépôt legacy au SHA pinné `cb15bf80fa072e12e9d4fce4b9236abe6ac78058` —
      même classe de problème que **T13-12** (2026-08-11, déjà résolu une fois
      pour ces mêmes 2 modules — signe que le legacy source a probablement été
      restructuré une seconde fois côté GitLab, avant que ce SHA précis ne soit
      re-figé ; cause exacte non élucidée, non supposée). Vérifié
      personnellement avant toute délégation : clone réel du legacy au SHA pinné
      (`git clone --filter=blob:none --depth=1` + `git fetch`/`checkout` du SHA
      exact), comparaison chemin par chemin — confirmé que `report-states`
      (module qui avait réussi) a 0/187 chemin manquant contre ce même clone,
      éliminant l'hypothèse d'une divergence globale de miroir ; le problème est
      bien localisé à `monitoring`/`reporting`. Délégué à un agent (protocole
      identique PLAT-5H..5K) avec consigne explicite : ne jamais fabriquer de
      correspondance sans preuve, documenter plutôt que deviner en cas
      d'incertitude, aucun `git add`/commit. L'agent a retracé chaque chemin
      manquant contre son propre clone du même SHA et corrigé uniquement le
      champ `legacy` de chaque paire concernée (3 motifs de divergence
      identifiés : sous-dossier par entité supprimé côté legacy — ex.
      `application/services/node/node.facade.ts` →
      `application/services/node.facade.ts` ; renommage de pattern architectural
      — `application/queries/<x>.query.ts` →
      `application/queries-bus/<x>.bus.ts` ; renommage de fichier —
      `domain/repositories/<x>.repository.ts` →
      `domain/repositories/<x>-repository.interface.ts`,
      `<x>-response-api.dto.ts` → `<x>-response.dto.ts`, composants déplacés
      sous `pages/<x>-page/`). 2 gaps non résolus, documentés plutôt que devinés
      : `monitoring.shell.rov-section-enum` et
      `reporting.shell.rov-section-enum` pointent vers
      `domain/enums/node/node.enum.ts`, introuvable sous quelque nom que ce soit
      dans les arborescences `monitoring`/`reporting` du clone (confirmé par une
      recherche exhaustive `find -iname "*enum*"` sur tout le legacy : aucun
      fichier enum n'existe dans ces deux modules à ce SHA — ce n'est pas un
      renommage caché). **Revue staff indépendante effectuée avant ce commit**
      (pas seulement confiance au rapport de l'agent) :
        - `git diff` : nombre de paires identique avant/après sur les 2 fichiers
          (51 chacun), et comparaison programmatique confirmant qu'aucun champ
          autre que `legacy` n'a changé (30 changements sur monitoring, 34 sur
          reporting, 0 diff résiduel après normalisation de ce seul champ).
        - Chaque nouveau chemin `legacy` re-testé indépendamment contre mon
          propre clone (distinct de celui de l'agent) : 1 seul chemin manquant
          par module, exactement les 2 gaps `node.enum.ts` documentés — aucune
          régression, aucune correspondance fantaisiste introduite.
        - Recalcul manuel du taux `verified/applicable` par traceur
          (réimplémentation de la logique de `resolveStatus.mjs`) : tous les
          traceurs `monitoring`/`reporting` atteignent désormais ≥92%
          (`module.shell`, à cause du gap enum persistant) ou 100% (les 4 autres
          traceurs par module) — au-dessus du seuil `≥80%` requis, donc les deux
          modules devraient passer le gate `corpus-ready` au prochain run.
        - `node tools/run-prettier.mjs --check`,
          `node tools/check-file-weight.mjs`, validité JSON ligne par ligne des
          2 fichiers : tous verts. **Limite explicite** : je n'ai pas pu
          exécuter `bun run corpus:full` moi-même (ni l'agent — `bunx`/`bun`
          absents des deux sandboxes), donc ni moi ni l'agent n'avons vu le gate
          H-2 (build/lint/test) tourner après cette correction — seule la
          logique de résolution des chemins `legacy` a été vérifiée directement
          (2 fois, indépendamment). Le gap `node.enum.ts` reste ouvert : à
          investiguer si le fichier a été supprimé délibérément côté legacy
          (auquel cas la paire correspondante devrait être requalifiée `n/a`
          plutôt que rester `blocked`) ou s'il a été déplacé sous un nom non
          trouvé par la recherche.
    - **OPS-17 — fait** (2026-08-17). Un run `corpus:full` frais (déclenché via
      « Run workflow », pas un re-run — écarté comme cause après vérification du
      log complet) a montré `monitoring`/`reporting` retombés **exactement** sur
      les chiffres pré-OPS-15 (`blocked=5`, `29%`/`46%`/`23%`), alors que le
      commit OPS-15 était vérifié correct et présent sur `HEAD` trois fois de
      suite. Root cause réelle, distincte d'OPS-15 : `emit-pairs.mjs`
      **régénère** `corpus/{monitoring,reporting}.pairs.jsonl` à chaque
      exécution depuis les templates de chemins codés dans
      `tools/corpus/read-only-view-nodes.mjs`/`read-only-view.mjs` — le
      correctif OPS-15 avait édité le fichier `.pairs.jsonl` **de sortie**
      directement, un fichier entièrement écrasé à chaque run par le générateur
      qui, lui, n'avait jamais été corrigé. Chaque run CI « frais » régénérait
      donc fidèlement les mêmes chemins périmés — ce n'était pas un problème de
      cache ni de re-run, mais un fix appliqué à un artefact dérivé plutôt qu'à
      sa source. Diagnostic : clone legacy frais au pin exact (nouvelle
      instance, sans réutiliser aucun clone précédent) comparé champ par champ
      aux templates de `read-only-view-nodes.mjs`/`-shared.mjs` — a mis en
      évidence non seulement les 3 motifs déjà identifiés par OPS-15 (toujours
      présents dans le générateur, jamais corrigés là-bas) mais aussi 2 bugs
      supplémentaires jamais vus par OPS-15 car invisibles au niveau JSONL : (1)
      le nœud `module.shell` sans `chain.section` hardcodait
      `legacyFolder: 'node'` pour **tous** les modules, y compris `reporting`
      qui n'a pas de section `node` — `reporting.module.shell` pointait donc
      plusieurs nœuds vers des chemins monitoring inexistants côté reporting ;
      (2) plusieurs convention irrégulières propres au legacy
      (repository/mapper/ api/facade en dossier plat, sans sous-dossier de
      section — sauf `*.repository.impl.ts` qui reste au pluriel `legacyFolder`,
      pas singulier `legacyFlat` ; DTO en sous-dossier `facadeKebab`, pas
      `legacyFolder` ; `reporting.route.ts` singulier vs `monitoring.routes.ts`
      pluriel ; page components sous `pages/<facadeKebab>-page/`). Correctif :
      ajout d'un champ `legacyFlat` dédié (stem plat, distinct de `legacyFolder`
      et de `facadeKebab`) à `MONITORING_SECTIONS`/`REPORTING_SECTIONS`
      (`read-only-view-shared.mjs`), correction du fallback de contexte
      `module.shell` pour qu'il dérive du module courant plutôt que de hardcoder
      `'node'` (`read-only-view.mjs`), et récriture de 11 templates de chemins
      dans `read-only-view-nodes.mjs` pour refléter exactement l'arborescence
      constatée. **Vérification indépendante avant commit** : script autonome
      important les fonctions réelles de production (`expandReadOnlyViewChain`,
      pas une réimplémentation) et testant `existsAt` contre le clone legacy
      frais pour les 9 chaînes `monitoring`/`reporting` — 0 `blocked` inattendu
      sur les 4 traceurs `*.view` par module (100%) et 1 seul `blocked` par
      module sur `module.shell` (92%), dans les deux cas l'unique gap déjà
      documenté `rov-section-enum` (confirmé encore absent sur ce nouveau clone)
      — aucune régression, aucun nouveau gap. Vérification symétrique côté `nx`
      : les 2×15 chemins `nx` de sortie existent tous dans le monorepo.
      `node --check` (syntaxe) + `node tools/run-prettier.mjs --check`/`--write`
      (formatage) verts sur les 3 fichiers modifiés. **Limite explicite** :
      comme pour OPS-14/OPS-15, ni `bun`/`bunx` ni `nx` ne sont disponibles dans
      ce sandbox — je n'ai pas pu exécuter `emit-pairs.mjs` réellement (il
      appelle `assertModuleGate()`, qui invoque `bunx nx`, de façon
      inconditionnelle dès `--verify` ou écriture). Le fichier
      `corpus/{monitoring,reporting}.pairs.jsonl` committé reste donc celui
      d'OPS-15 (partiellement correct, mais pas identique à ce que le générateur
      corrigé produirait, et ne couvrant pas du tout `module.shell` qu'OPS-15
      n'avait pas touché) — il sera régénéré et écrasé automatiquement par le
      prochain `corpus:full` réel, qui est désormais le générateur corrigé. Cela
      doit être confirmé par un run CI frais (« Run workflow », pas re-run)
      montrant `monitoring`/`reporting` passer `corpus-ready` (`≥80%`).
    - **OPS-18 — fait** (2026-08-17). Confirmation par le run réel post-OPS-17 :
      `monitoring`/`reporting` atteignent bien `corpus-ready` sur les 9 traceurs
      comme prévu par la vérification indépendante (4 traceurs `*.view` à 100%,
      `module.shell` à 92% dans les deux modules, `blocked=1` = le seul gap
      `rov-section-enum` déjà documenté). Les deux modules restent néanmoins en
      `❌ Échec` dans le log car `emit-pairs.mjs --verify` exige
      `tranche-closed` (100%) sur toutes les chaînes du module, pas seulement
      `corpus-ready`. Ce gap unique par module
      (`{monitoring,reporting}.shell.rov-section-enum` →
      `domain/enums/node/node.enum.ts`) est une absence de design légitime côté
      legacy, pas un renommage caché — confirmé par recherche exhaustive
      `find -iname "*enum*"` sur tout l'arbre legacy lors d'OPS-15 : des enums
      existent pour d'autres modules (`finalization`, `requests`,
      `coverage-areas`…) mais jamais pour `monitoring`/`reporting`. Décision
      utilisateur (AskUserQuestion, option recommandée retenue) : requalifier ce
      nœud en `n/a` plutôt que de le laisser indéfiniment `blocked` — même
      traitement que les autres nœuds `*-query-legacy`/`module-routes-legacy`
      déjà `n/a` dans le même pattern read-only-view. Correctif :
      `statusOverride: 'n/a'` ajouté au nœud `rov-section-enum` dans
      `read-only-view-nodes.mjs`, avec commentaire explicite sur la
      justification (l'artefact Nx `${module}-section.enum.ts` reste réel —
      unification `MonitoringSection`/`ReportingSection` — seule la
      correspondance legacy est déclarée absente par décision). Vérifié via le
      même script indépendant (fonctions de production réelles, pas de
      réimplémentation) contre le clone legacy frais : `blocked=0` sur les 9
      chaînes des deux modules, `module.shell` passe de `n/a=2` à `n/a=3` (12/12
      `exists`) — 100% attendu sur `verified/applicable`, débloquant
      `tranche-closed`. `node --check`
        - `node tools/run-prettier.mjs --check` verts. **Limite explicite** :
          même limite qu'OPS-17 — pas de `bun`/`nx` dans ce sandbox, donc pas
          d'exécution réelle d'`emit-pairs.mjs` ni de régénération du JSONL
          committé ; à confirmer par un prochain run CI frais montrant
          `monitoring`/`reporting` en `tranche-closed` (100%) sur les 9
          traceurs, plus aucun `❌ Échec`.
    - **OPS-19 — fait** (2026-08-17). En creusant l'objectif plateforme
      (composition depuis n'importe quelle source — legacy n'étant qu'un exemple
      — vers n'importe quelle stack), tentative de constater la promotion M2→M3
      de PLAT-3/PLAT-4 (`generation-platform-capability-matrix.md` §4/§7 posait
      déjà « Promotion M3 conditionnée à la première exécution CI verte du lot
      »). Utilisateur d'abord confirmé « ci.yml est vert », puis — questionné
      sur le lien exact du run par prudence (leçon de l'épisode #39/OPS-12 : un
      statut « vert » déjà rapporté à tort une fois) — a vérifié et corrigé :
      **`ci.yml` n'a pas de `workflow_dispatch`, seulement `push`/`pull_request`
      sur `main`, et échoue systématiquement depuis au moins le run #47** (56
      runs listés, tous rouges y compris le dernier push `73adb74`/OPS-18,
      21m42s). Aucune promotion M3 ne pouvait donc être actée — écarté avant
      toute modification de la matrice de capacités. Root cause, 2 causes
      indépendantes dans 2 jobs distincts :
        1. `security-audit` (`bun audit --audit-level=high`) :
           `image-size <=2.0.2` (2 avisos high, DoS via boucles infinies
           ICNS/JXL/HEIF) — déjà documenté comme exception acceptée depuis
           OPS-12e (CVSS 8.7 mais code jamais exécuté, `less` n'a aucun fichier
           `.less` dans ce dépôt, `overrides` structurellement inefficace côté
           Bun pour neutraliser une dépendance transitive). **Cette exception
           n'avait jamais été reportée dans le gate CI lui-même** — seulement
           documentée en prose — donc le job échouait silencieusement depuis
           OPS-12e sans qu'aucun run `ci.yml` vert n'ait jamais été observé
           depuis. Vérifié sur le registre npm que `2.0.2` reste la dernière
           version publiée (`dist-tags.latest`, aucun correctif disponible).
           Vérifié la doc Bun officielle (`bun.com/docs/pm/cli/audit`, version
           documentée = 1.3.14, identique à celle de CI) : `--ignore <GHSA-id>`
           existe, répétable, agit sur le code de sortie. Corrigé :
           `--ignore GHSA-w3rx-r6r6-pgpr --ignore GHSA-5p2g-fcmc-qvqq` ajoutés à
           l'étape `bun audit` de `ci.yml`, avec commentaire expliquant pourquoi
           (renvoie aussi vers le risque déjà documenté OPS-12e plutôt que de le
           dupliquer). **Mesure historique retirée le 2026-10-04** : voir la
           révision OPS-12c ci-dessus; la CI n'ignore plus aucun avis
           high/critical et protège désormais l'absence de `image-size` avec
           `check:image-size-security`.
        2. `check:licenses` (`node tools/check-licenses.mjs`, qui invoque
           `npx license-checker-rseidelsohn`) :
           `npm error code EOVERRIDE — Override for postcss@catalog: conflicts with direct dependency`.
           Root cause trouvée dans `package.json` : `postcss` est déclaré deux
           fois — comme dépendance directe du catalog Bun workspace
           (`workspaces.catalog.postcss`, `8.5.22`) **et** dans
           `overrides.postcss` (`8.5.23`, ajouté par OPS-12e pour corriger
           CVE-2026-69153 sans avoir vérifié que `postcss` était déjà
           catalog-résolu). `bun install` tolère silencieusement ce doublon,
           mais `npm` (invoqué via `npx` par `check-licenses.mjs`) le rejette
           explicitement — c'est une régression introduite par OPS-12e
           elle-même, jamais détectée faute de `ci.yml` vert depuis. Corrigé à
           la source plutôt qu'en contournant le symptôme : version du catalog
           relevée à `8.5.23` (la version déjà patchée), entrée dupliquée
           retirée d'`overrides` — `postcss` n'a plus qu'une seule déclaration
           de version dans tout `package.json`. Vérifié programmatiquement
           (script Python) qu'aucun autre paquet ne partage ce même risque :
           intersection vide entre les clés d'`overrides` et celles de tous les
           catalogs (`catalog` + `catalogs.tooling`). `bun.lock` déjà verrouillé
           sur `postcss@8.5.23` (résolu par l'ancien override avant suppression)
           — pas de régénération de lockfile nécessaire pour ce changement
           précis. Vérifié : `python3 -c "import json; json.load(...)"` (JSON
           valide)
        - `python3 -c "import yaml; yaml.safe_load(...)"` (YAML valide) +
          `node tools/run-prettier.mjs --check` verts sur `package.json` et
          `ci.yml`. **Limite explicite** : je n'ai ni `bun` ni accès réseau
          GitHub Actions dans ce sandbox — je n'ai pas pu exécuter `bun audit`
          moi-même pour confirmer que `--ignore` avec ces 2 GHSA IDs exacts
          ramène bien le code de sortie à 0, ni rejouer `check:licenses`
          réellement. Les deux causes sont corrigées sur la base d'une lecture
          directe des messages d'erreur et de la documentation officielle Bun,
          pas d'une exécution locale — à confirmer par le prochain run CI réel.
          Il est possible (mais non confirmé) que d'autres jobs de `ci.yml`
          échouent aussi pour des raisons encore non vues, puisqu'aucun run vert
          n'a permis de vérifier les jobs suivants dans l'ordre — à réévaluer si
          le prochain run échoue ailleurs.

### 4.2 Sécurité applicative & chaîne d'approvisionnement (ex-T4/T6, sous-ensemble générique)

- **T4-1** — ouvert, S, P1, alias `OPS-8`. `nginx -t` + vérif CSP réelle en
  image Docker. _(doublon fonctionnel avec OPS-8 — même sujet, deux entrées
  distinctes dans le fichier source, non fusionnées pour ne pas perdre la trace
  des deux ids.)_
- **T4-2** — partiel, S, P1, alias `CI-4`. Pipeline Dependabot : absorber PR
  sécu, maintenir `bun audit --high` = 0. L'override racine `js-yaml@4.3.2` est
  matérialisé dans le lockfile. **2026-09-10** : l'override `svgo@4.1.0` et sa
  preuve exécutable `check:security-overrides` (+ test + step CI) ont été
  retirés — `@nx/react@23.2.0` a supprimé `@svgr/webpack` de ses dépendances
  (confirmé registre npm : deps 23.1.0 → 23.2.0), le dépôt n'a aucun build
  webpack (`@angular/build` esbuild uniquement), donc `@svgr/plugin-svgo` /
  `postcss-svgo` / `svgo` ont entièrement quitté l'arbre (`grep svgo bun.lock` =
  0, `bun audit` = 0 vuln). **2026-09-30** : cinq nouveaux avis high Axios
  (GHSA-c29m-xwm3-cm6r, GHSA-mghh-pgcx-3jjj, GHSA-x97p-jq2g-jp4f,
  GHSA-3pq3-5fj3-cg6v, GHSA-542g-h47m-68v8) ont invalidé l'override exact
  1.19.0. Correction durable : alertes + Dependabot Security Updates activés au
  niveau du dépôt ; override remplacé par `axios@^1.20.0` pour conserver le
  plancher corrigé tout en autorisant l'auto-mise à jour 1.x du lockfile ; tous
  les autres overrides de sécurité exacts suivent désormais la même règle de
  plancher caret dans leur majeure. `check:dependabot-policy` interdit le retour
  aux pins exacts, vérifie chaque résolution et l'absence de dépendance Axios
  directe artificielle, puis s'auto-invalide lorsque Nx accepte nativement la
  version sûre. Le canary local confirme que Bun 1.3.14 ne fournit pas encore
  `bun audit fix` (la commande n'expose que l'audit). Deuxième limite vérifiée,
  et non supposée : le Dependency Graph officiel ne liste pas encore Bun et le
  SBOM GitHub du dépôt ne voit pas Axios dans `bun.lock` ; les Security Updates
  seules ne garantissent donc pas le déclenchement. Le fallback quotidien
  `security-overrides-repair.yml` parse l'audit, refuse toute vulnérabilité hors
  overrides, exécute le même update transitif que Dependabot Bun sans lifecycle
  scripts, restaure `package.json` octet par octet, ne publie que `bun.lock`,
  ouvre une PR assignée à Soumaila puis déclenche explicitement la CI complète.
  Le job de calcul reste en lecture seule ; les droits
  `contents/pull-requests/ actions: write` n'existent que dans le job de
  publication après revalidation. Aucun PAT permanent et aucun nouvel ignore
  d'audit. Le même audit final a détecté `GHSA-ff3f-86qr-9cv3` sur
  `@angular/router@22.0.7` (DoS SSR, CVSS 8.2, correctif officiel 22.2.0) : la
  dépendance directe a été traitée séparément par une montée atomique de toute
  la famille Angular framework/tooling vers 22.2.0 et Material/CDK vers 22.2.1,
  sans ignore. Les trois pistes Transloco, Material et Tailwind ont été remises
  en `candidate`, puis requalifiées par leurs vrais oracles contre la nouvelle
  version ; la dérive réelle du schematic Material (`Material Icons` devenu
  `Material Symbols Outlined`) a été détectée avant adaptation de la recette.
  Retour d'exploitation des PR empilées #160/#161 : avec `dismiss_stale_reviews`
  et `require_last_push_approval`, la personne qui fusionne une PR enfant dans
  la branche de la PR parente devient l'auteur du dernier push et ne peut plus
  être son unique approbateur valide. Dans une équipe à deux, l'auteur de la PR
  parente fusionne donc la PR enfant après sa revue ; le reviewer approuve
  ensuite la PR parente sur son nouveau HEAD et après la CI. Sinon, un troisième
  reviewer indépendant est requis. Aucun contournement administrateur de la
  protection de `main` n'est autorisé. Voir OPS-26 (Dependabot Bun natif +
  lockfile régénéré). **2026-10-06 — récidive couverte sans masquer l'audit :**
  le run post-fusion de `main` a reçu deux avis absents du run PR précédent :
  `proxy-addr@2.0.7` (critical, GHSA-jqcg-44mw-7w3h, corrigé en 2.0.8) via
  `@nx/react → express`, et `source-map-js@1.2.1` (high, GHSA-68fv-2mgg-jv7q,
  corrigé en 1.2.2) via les chaînes CSS/build/test. Les overrides `^2.0.8` et
  `^1.2.2` ont été ajoutés comme gouvernance explicite : la réparation
  quotidienne saura désormais régénérer `bun.lock` si ces transitives
  redeviennent vulnérables. `check:dependabot-policy` impose maintenant les
  planchers de sécurité des onze overrides, leur matérialisation exacte dans le
  lockfile, une résolution au-dessus du minimum et l'absence de dépendance
  directe artificielle. Une régression ne peut donc plus se cacher derrière une
  plage caret syntaxiquement valide mais trop basse. Les deux anciennes
  exceptions `image-size`, déjà déclarées retirées le 2026-10-04, ont aussi été
  supprimées du réparateur où elles subsistaient par erreur : la liste de
  production est vide et un test le verrouille.

    La passe complète, au-delà du seuil bloquant, a également corrigé sans saut
    de majeure les avis modérés `fast-uri` (`^4.1.5`, résolu 4.2.1), `smol-toml`
    (`^1.8.1`, résolu 1.9.0) et `qs` (`^6.16.0`). Il reste un seul avis modéré
    visible, jamais ignoré : `uuid@8.3.2`, imposé par `exceljs@4.4.0`, qui est
    encore la dernière version publiée et déclare `uuid@^8.3.0`. Le code ExcelJS
    réellement embarqué appelle uniquement `uuid.v4()` sans argument buffer,
    alors que GHSA-w5hq-g745-h8pq concerne les variantes v3/v5/v6 avec buffer.
    Forcer `uuid@11` contre la contrainte de l'amont serait une fausse
    correction susceptible de casser ExcelJS. **Reste à surveiller :** adopter
    la première version ExcelJS compatible avec `uuid>=11.1.1`, ou qualifier un
    remplaçant, puis retirer ce risque ; aucun override incompatible et aucun
    ignore ne sont autorisés entre-temps.

    **2026-12-06 — addendum à la gouvernance #198 : règle des surcharges
    dérivée du verrou.** Mesure sur le verrou de `main` : sept des dix
    surcharges de sécurité (`nanoid`, `smol-toml`, `js-yaml`, `browserslist`,
    `qs`, `source-map-js`, `follow-redirects`) étaient des PLANCHERS, c'est-à-dire
    que tous leurs dépendants requis acceptaient déjà une version au-dessus du
    minimum. Elles ne protégeaient rien, mais figeaient une version : le verrou
    est resté sous la plage de `postcss -> source-map-js ^1.2.4` sans qu'aucun
    contrôle ne le voie. Décision du propriétaire (« A ») : retirer ces sept
    surcharges. La règle est désormais DÉRIVÉE par `check:dependabot-policy`
    (`tools/security-override-policy.mjs`), sans liste écrite à la main :
    `SECURITY_OVERRIDE_MINIMUMS` reste la source unique des minimums ; un
    paquet de cette table est un FORÇAGE si et seulement si au moins un
    dépendant requis du verrou (dépendances et dépendances optionnelles, pas
    les pairs) déclare une plage qui n'intersecte pas `>=minimum` ; la
    surcharge `^minimum` est alors EXIGÉE. Sinon c'est un PLANCHER et la
    surcharge est INTERDITE (l'outil demande de la retirer) : le jour où un
    amont accepte la version sûre, l'outil réclame lui-même le retrait. Il reste
    trois FORÇAGES (`brace-expansion` : minimatch 3 et 5 ; `fast-uri` : ajv 8 ;
    `undici` : nx épingle 7.30.1) plus `vite: "$vite"`, qui n'est pas une
    surcharge de sécurité. Le minimum reste vérifié sur toute résolution, à
    toute profondeur, avec ou sans surcharge. Le même outil vérifie que chaque
    arête requise du verrou est résolue dans sa plage, avec le résolveur de la
    promotion des bibliothèques (`resolveLockKey`, `dependencyEdges`) : sont
    tolérées les seules arêtes qu'une surcharge gouvernée explique, par ARÊTE et
    non par paquet. Vers un FORÇAGE, seule l'arête dont la plage exclut le
    minimum (l'un des dépendants qui refusent) est tolérée ; toute autre arête
    vers ce paquet doit satisfaire sa plage. Hors de la table, seule la forme
    native `"$<nom>"` (alignement sur la dépendance directe, `vite: "$vite"`)
    est admise et tolère ses arêtes ; toute autre surcharge hors de
    `SECURITY_OVERRIDE_MINIMUMS` est REFUSÉE (correctif de sécurité : inscrire
    le paquet dans la table ; sinon : retirer la surcharge), car un plancher
    figé hors de la table recréerait la classe de défaut que cette règle
    supprime. Le champ `resolutions` de `package.json` est interdit : Bun le lit
    aussi, une seule source, `overrides`. Les spécifications non semver (`workspace:`,
    `npm:`, git, fichier, lien, URL, étiquettes) ne sont pas des plages et sont
    ignorées ; `catalog:` est résolu par les catalogues du verrou. La réparation
    quotidienne couvre aussi les planchers (`bun update <nom> --lockfile-only`)
    et ne laisse jamais une surcharge ajoutée par Bun, `package.json` étant
    restauré octet par octet. Deux restes ont été corrigés dans le verrou :
    `fstream -> mkdirp ">=0.5 0"` résolu à tort en 3.0.1 (`Bun.semver.satisfies`
    accepte 3.0.1 pour cette plage dans Bun 1.4.3, version qui écrit ce
    verrou, et la refuse à partir de Bun 1.4.4, comme `semver` ; la ligne
    imbriquée a été retirée à la main, Bun 1.4.3 ne la retire pas seul), et
    `knip -> smol-toml ^1.9.1` figé à 1.9.0 par la surcharge.

    **Changement de classe : voulu.** Quand un paquet change de classe (un
    amont qui accepte enfin la version sûre le rend PLANCHER, ou en épingle un
    qui le rend FORÇAGE), les PR automatiques (Dependabot, migrations Nx)
    restent ROUGES tant qu'un commit humain n'a pas ajouté ou retiré la
    surcharge dans `package.json` : l'outil le demande par son message, et
    aucun robot ne modifie cette gouvernance seul. Les clés d'un verrou Bun
    sont des chemins de noms de dépendance, alias `npm:` compris
    (`string-width-cjs/emoji-regex`) : le résolveur remonte les contextes par
    segment de nom de dépendance, et non par nom d'identité.

    **2026-12-08 — quatrième FORÇAGE : `unzipper` (GHSA-2756-j7rr-9464).**
    L'avis (Zip Slip, gravité haute, `unzipper` <= 0.12.3, corrigé en 0.12.4)
    arrive par `exceljs` 4.4.0, sa dernière version, qui exige
    `unzipper ^0.10.11` : aucune version corrigée dans cette plage.
    `unzipper: '0.12.5'` entre dans `SECURITY_OVERRIDE_MINIMUMS`. La règle
    dérivée le classe FORÇAGE (`exceljs -> unzipper@^0.10.11` n'intersecte pas
    `>=0.12.5`) et exige la surcharge `^0.12.5` ; c'est la seule arête vers
    `unzipper` tolérée hors plage. Exposition : le produit n'embarque pas
    `unzipper`, car le build navigateur prend `exceljs/dist/exceljs.min.js`, en
    écriture seule. Dans `exceljs`, `unzipper` ne sert qu'au lecteur en flux
    (`stream.xlsx.WorkbookReader`, `unzip.Parse`), que le dépôt n'appelle pas,
    et le code vulnérable (`Extract`) n'y est pas utilisé. Il reste donc quatre
    FORÇAGES. Le jour où `exceljs` acceptera `unzipper >=0.12.5`, l'outil
    demandera le retrait de la surcharge.

- **T4-4** — différé, M, P2, alias `Big Tech gap`. DAST minimal staging (OWASP
  ZAP baseline ou équivalent) post-I-8.
- **T4-5** — fait, S, P1, alias `Big Tech gap`. Secret scanning pre-push + CI
  (gitleaks v8.24.3 piné, `check:secrets`).
- **T4-6** — **fait** (2026-08-11), S, P2. Revue configs `frame-src` Grafana —
  confirmé fail-closed par construction (CSP réseau + `TrustedOriginPort`
  applicatif). Doc périmée corrigée au passage (le commentaire affirmait
  `SafeUrlPipe` « non résolu » alors que le correctif existait déjà). Runbook
  créé (voir aussi T10-5, même revue).
- **T6-1** — décision, M, P1, alias `OPS-6`. Revue juridique
  `licences-tierces.md` + `LICENSE` + régime SEOS/corpus.
- **T6-2** — **fait**, S, P2, alias `2026-08-11`. Job CI inventaire licences
  automatisé (`tools/check-licenses.mjs`), gate production 100 % permissive.
  Découverte en l'écrivant : `licences-tierces.md` était déjà périmé (axe-core
  MPL-2.0 ajouté 2026-08-04, jamais reporté) — corrigé.
- **T6-3** — ouvert, M, P2, alias `Big Tech gap`. Générer SBOM cyclonedx/spdx en
  CI artifact.
- **T6-4** — **fait** (2026-09-14), S, P1, alias `OPS-3`. _(= OPS-3, voir
  §4.1.)_

### 4.3 IAM/RBAC — mécanisme générique (ex-T5, sous-ensemble)

_(T5-1 à T5-5 sont spécifiques au RBAC SEOS et déjà classés en §3.2 — T5-3 est
le seul mécanisme suffisamment générique pour figurer en §1.4.)_

### 4.4 Confidentialité & protection des données (ex-T7, générique par nature)

- **T7-1** — décision, M, P1, alias `CORPUS-6 · P1-N6`. Cadrage réglementaire
  données perso. Mémo produit : `docs/architecture/memo-donnees-personnelles.md`
  (inventaire factuel des champs personnels dans les 4 modules workflow, aucune
  politique de rétention proposée — décision réservée à un humain).
- **T7-2** — ouvert, M, P1, alias `ADR-0019`. Politique : le corpus JSONL ne
  doit jamais emporter PII (hash/path only) — contrôle machine.
- **T7-3** — ouvert, M, P1, alias `T9 croisé`. Politique logs (LoggerPort) : pas
  de PII en clair, scrub intercepteurs.
- **T7-4** — décision, M, P2, alias `CORPUS-5`. Durabilité/rétention archive
  corpus de recherche.
- **T7-5** — décision, S, P2, alias `K-11`. ADR mono-langue vs multi-locale
  (i18n données affichées).

---

## 5. Items requalifiés / écartés (REQUALIFIÉ)

Ces items ne sont pas supprimés — leur pertinence a été réévaluée à l'aune
d'ADR-0029, avec justification explicite.

- **T13-6** — état **différé** (inchangé), XL, P2, alias
  `ADR-0019, annoté 2026-08-12`. « Si stratégie ML : nouvel ADR + schéma contenu
  — interdit d'improviser. » **Requalifié** : l'obstacle juridique qui bloquait
  l'Option B d'ADR-0019 est levé par
  [ADR-0023](../adr/0023-titularite-des-droits-sur-le-legacy.md), mais la
  question technique préalable a été tranchée entre-temps par le POC few-shot
  (`poc-few-shot-legacy-nx.md`) puis l'échantillonnage (ROAD-3d, §2.1) :
  l'ambition retenue est une génération LLM+Oracle **avec garde-fou et revue
  humaine** (ROAD-3e), jamais une génération autonome sans supervision. Le
  chantier fine-tuning proprement dit (N-2/N-3/N-5, distinct de ROAD-3e) **reste
  interdit d'improviser** — même logique de rejet que celle qui a écarté
  l'hypothèse d'un volume de données suffisant pour faire émerger une
  information absente de l'input (cf. §2.4 du document de conception pipeline
  Figma, qui généralise cette même conclusion à toute source visuelle). Non
  clos, mais sa légitimité dans le cadrage actuel est jugée **basse** : ce n'est
  pas la voie retenue pour avancer sur l'objectif générique.

Aucun autre item du fichier source ne contredit directement ADR-0029 — le reste
du backlog (SEOS, opérationnel, Oracle) reste pertinent, seulement reclassé par
priorité en §1–§4.

---

## Fermetures (ne pas re-ouvrir sans régression mesurée)

Mécanisme conservé tel quel — ids d'un schéma de nommage antérieur (lettres
A–P), différent du schéma `Txx-y` actuel. Certains servent encore d'alias dans
la colonne Alias des tableaux ci-dessus (ex. `D/A-12` pour T1-1, `C-2` pour
T12-1). Ne pas rouvrir sans preuve de régression mesurée :

A- · B-1…B-4,B-6…B-8 · D- · E- · F-1…F-6 · G-3…G-6,G-8 · H-1…H-3 + pattern
family-dupe (id pattern **H-4** ≠ H-4-UI contracts) · I-1…I-7,I-9…I-15 ·
J-1…J-6,J-8,J-10…J-12 · K-1…K-4 · M-1…M-8 (52/52) · N-1,N-4,N-6,N-7 ·
O-1,O-2,O-5,O-6 · P-1/P-2 code paths · Meta IR 8/8 12/12 · crud-entity 100 %
pattern · i18n 0 manquante + CI bloquante · security-audit bloquant.

**Items `Txx-y`/`OPS-y`/`ROAD-y` à l'état `fait` au 2026-08-13** (ne pas rouvrir
sans régression mesurée) : T1-3, T1-4, T1-5, T1-6, T2-4, T2-5, T2-7, T3-1, T3-3,
T3-4, T3-6, T3-7, T4-5, T4-6, T5-3, T5-5, T6-2, T10-5, T11-1, T11-3, T11-5,
T11-6, T11-7, T11-9, T12-1, T12-2, T12-4, T12-6, T12-8, T12-18, T12-18b, T12-19,
T12-20, T12-21, T12-22, T12-23, T12-24, T13-10, T13-11, T13-12, T13-13, T13-14,
T13-15, T13-16, ROAD-3a, ROAD-3c, ROAD-3d.

---

## Séquencement Big Tech (Shift-Left)

Conservé tel quel du fichier source (référence historique de planning par
semaine, antérieure à cette refonte — reflète l'état au moment où il a été
écrit, pas nécessairement l'ordre de priorité recommandé aujourd'hui, qui est
désormais §1 → §2 → §3 → §4 de ce document) :

```
Immédiat   OPS-1 push/PR (quand Actions OK)
           T12-2 settings-security → fait
           T6-4 / OPS-3 Nx Cloud → fait
           T3-2 / OPS-7 paths (staging) quand accès
           T11-2 check:i18n local = CI → fait

Semaine 1  T12-1 tests RO-view → fait (16× test + mappers/filtres/presenter)
           T12-8 a11y CI → fait (gate critical|serious + 3 archétypes)
           T2-5 contracts UI · T2-7 pair oracle schema → fait
           T11-1 knip → fait (bloquant CI)

Semaine 2  T12-6 Playwright + smoke mock → fait (CI e2e-smoke)
           T5-3 e2e refus pathsGuard mock → fait (7 e2e verts)
           T2-1 OpenAPI (porteur)
           T12-12 corpus-full forge
           T12-10 re-emit corpus

Semaine 3  T9-1…T9-3 télémétrie
           T8-1…T8-3 bundle
           T10-1…T10-2 résilience HTTP
           T4-5 secrets gitleaks → fait
           T4-3 SAST (CodeQL/Semgrep)

Semaine 4+ T5/T12 e2e réel · T12-13 Phase 09
           T2-2…T2-3 schema→DTO→mock
           T7 privacy machine
           P2 métier par priority produit
```

**Revues de jalon (ARB/Design Review) requises pour :** T1-2/T1-3, T2-1, T7-1,
T9-1, T12-4, T13-6, factorisation O, multi-stack ROAD-3.

---

## Controverses documentaires (ne pas re-ouvrir faux)

| Sujet                                      | Verdict 2026-08-05                                                                                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0-N1 « 482 non commis »                   | Périmé comme bloc unique ; **OPS-1** reste (push 36 + dirty)                                                                                                     |
| security/i18n non bloquants                | **Fermé** 2026-08-04                                                                                                                                             |
| daily-goal hors scope                      | **Fermé** 52/52                                                                                                                                                  |
| H-4                                        | pattern family-dupe ✅ vs **T2-5** contracts UI ✅                                                                                                               |
| Chantier L                                 | scope ✅ vs tests shared = **T12-3**                                                                                                                             |
| CODEOWNERS « fait »                        | **Fermé** 2026-09-14 : zonage + second regard `@soumailakouda` effectifs                                                                                         |
| « 2,2 % tests »                            | Périmé ; unit RO-view ✅ · e2e smoke mock ✅ · staging = T12-7                                                                                                   |
| Corpus `verified` = comportement           | **T12-11** encore vrai risque                                                                                                                                    |
| Corpus 18/18 modules couverts (2026-08-10) | **Volume seulement.** 7 modules crud-entity sur 18 ont un `legacy` synthétique non vérifié — **T12-18**. Ne pas rapporter « corpus complet » sans cette réserve. |

---

## Actualisation

```bash
bun run generate:status
find libs -name '*.spec.ts' | sed 's|libs/\([^/]*\)/.*|\1|' | sort | uniq -c
rg -n 'continue-on-error' .github/workflows/*.yml
node tools/check-duplicate-files.mjs && node tools/check-duplicate-files.mjs --family
git rev-list --count origin/main..HEAD
# revues Big Tech : ce fichier §§ 1-4
```

---

## Annexe — Index de correspondance ancien id → nouvelle section

Table de recherche rapide : chaque id historique pointe vers sa nouvelle section
dans ce document.

| Id               | Nouvelle section | Id      | Nouvelle section |
| ---------------- | ---------------- | ------- | ---------------- |
| OPS-1            | §4.1             | T7-5    | §4.4             |
| OPS-2            | §4.1             | T8-1    | §3.3             |
| OPS-3 (=T6-4)    | §4.1             | T8-2    | §3.3             |
| OPS-4            | §4.1             | T8-3    | §3.3             |
| OPS-5 (=T13-7)   | §3.6             | T8-4    | §3.3             |
| OPS-6 (=T6-1)    | §4.2             | T8-5    | §3.3             |
| OPS-7 (=T3-2)    | §3.2             | T8-6    | §3.3             |
| OPS-8 (≈T4-1)    | §4.1             | T9-1    | §3.3             |
| OPS-9            | §4.1             | OPS-10  | §4.1             |
| T13-18           | §1.7             | —       | —                |
| P2-* (toutes)    | §3.7             | T9-2    | §3.3             |
| ROAD-1 (=T13-2)  | §3.6             | T9-3    | §3.3             |
| ROAD-2 (=T12-13) | §1.6             | T9-4    | §3.3             |
| ROAD-3 (chapeau) | §2               | T9-5    | §3.3             |
| ROAD-3a          | §2.2             | T10-1   | §3.3             |
| ROAD-3b (=T2-1)  | §2.2 / §1.2      | T10-2   | §3.3             |
| ROAD-3c          | §2.1             | T10-3   | §3.3             |
| ROAD-3d          | §2.1             | T10-4   | §3.3             |
| ROAD-3e          | §2.1             | T10-5   | §3.3             |
| ROAD-3f          | §2.3             | T11-1   | §1.5             |
| ROAD-3g          | §2.1             | T11-2   | §3.4             |
| ROAD-4 (=T1-2)   | §1.1             | T11-3   | §3.4             |
| T1-1             | §1.1             | T11-4   | §3.4             |
| T1-2             | §1.1             | T11-5   | §1.5             |
| T1-3             | §1.1             | T11-6   | §3.4             |
| T1-4             | §1.1             | T11-7   | §1.5             |
| T1-5             | §1.1             | T11-8   | §3.4             |
| T1-6             | §1.1             | T11-9   | §3.4             |
| T2-1             | §1.2             | T12-1   | §3.5             |
| T2-2             | §1.2             | T12-2   | §3.5             |
| T2-3             | §1.2             | T12-3   | §1.6             |
| T2-4             | §3.1             | T12-4   | §1.6             |
| T2-5             | §1.2             | T12-5   | §1.6             |
| T2-6             | §1.2             | T12-6   | §1.6             |
| T2-7             | §1.2             | T12-7   | §1.6             |
| T2-8             | §1.2             | T12-8   | §1.6             |
| T3-1             | §1.3             | T12-9   | §3.5             |
| T3-2             | §3.2             | T12-10  | §1.6             |
| T3-2b            | §3.2             | T12-11  | §1.6             |
| T3-3             | §3.2             | T12-12  | §1.6             |
| T3-4             | §3.2             | T12-13  | §1.6             |
| T3-5             | §3.2             | T12-14  | §1.6             |
| T3-6             | §3.2             | T12-15  | §1.6             |
| T3-7             | §1.3             | T12-16  | §1.6             |
| T4-1             | §4.2             | T12-17  | §3.5             |
| T4-2             | §4.2             | T12-18  | §1.6             |
| T4-3             | §1.4             | T12-18b | §1.6             |
| T4-4             | §4.2             | T12-19  | §3.5             |
| T4-5             | §4.2             | T12-20  | §3.5             |
| T4-6             | §4.2             | T12-21  | §3.5             |
| T5-1             | §3.2             | T12-22  | §3.5             |
| T5-2             | §3.2             | T12-23  | §3.5             |
| T5-3             | §1.4             | T12-24  | §3.5             |
| T5-4             | §3.2             | T12-25  | §1.6             |
| T5-5             | §3.2             | T13-1   | §1.7             |
| T6-1             | §4.2             | T13-2   | §3.6             |
| T6-2             | §4.2             | T13-3   | §3.6             |
| T6-3             | §4.2             | T13-4   | §3.6             |
| T6-4             | §4.2             | T13-5   | §3.6             |
| T7-1             | §4.4             | T13-6   | §5               |
| T7-2             | §4.4             | T13-7   | §3.6             |
| T7-3             | §4.4             | T13-8   | §3.6             |
| T7-4             | §4.4             | T13-9   | §3.6             |
| —                | —                | T13-10  | §3.6             |
| —                | —                | T13-11  | §3.6             |
| —                | —                | T13-12  | §3.5             |
| —                | —                | T13-13  | §3.5             |
| —                | —                | T13-14  | §1.6             |
| —                | —                | T13-15  | §3.5             |
| —                | —                | T13-16  | §1.6             |

---

## Index

| Doc                                                                                                                    | Rôle                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Ce fichier                                                                                                             | Backlog machine + ARB, consolidé par ADR-0029 (preuve plateforme + golden reference SEOS) |
| [`etat-du-socle.md`](./etat-du-socle.md)                                                                               | 2 points ouverts historiques + renvoi                                                     |
| [`STATUS.md`](../../STATUS.md)                                                                                         | Chiffres générés                                                                          |
| [`LLM_CONTEXT.md`](../../LLM_CONTEXT.md)                                                                               | Directives agents                                                                         |
| [`../adr/0029-perimetre-capacites-plateforme-generation.md`](../adr/0029-perimetre-capacites-plateforme-generation.md) | ADR de cadrage courant                                                                    |
| [`generation-platform-capability-matrix.md`](./generation-platform-capability-matrix.md)                               | Claims, niveaux de maturité et matrice de preuve                                          |
| [`conception-pipeline-figma-vers-code.md`](./conception-pipeline-figma-vers-code.md)                                   | Conception détaillée du pipeline §2 (non implémentée)                                     |
| Audits 08-02→08-04                                                                                                     | Historique ; ce document prime si date conflict                                           |

---

_Clôture d'un item = commande/PR, jamais déclaration seule. Si un « fait »
regresse à la mesure, le reclasser ici avec date._

## 2026-10-17 — CI-UPDATES-01 : planchers limités aux paquets installés

Décision du propriétaire du 2026-10-17 :
un override de sécurité dont le paquet est absent de `packages` dans
`bun.lock` doit être refusé et nommé par `check:dependabot-policy`.
Cette décision remplace la tolérance des planchers préventifs décrite
dans OPS-37 ci-dessus ; l'entrée historique est conservée.
Le calcul repose sur les clés exactes du verrou, sans exception Axios.
Le plancher `proxy-addr` est retiré ; celui d'Axios reste à l'étape 1,
car Nx 23.2.1 le requiert encore. Preuves : `bun run check:dependabot-policy`
exerce les règles de présence, de minimum et les diagnostics de verrou
incohérent ; `node --test tools/generator-platform/application-workspace.test.mjs`
exerce B1/B2 et son oracle indépendant des écarts du graphe source.

Conséquence d'exploitation : une PR Dependabot qui rend un plancher dormant
reste rouge, avec un message qui nomme le plancher à retirer. Aucun commit
n'est poussé sur sa branche. Le retrait se fait dans une PR de remplacement
qui porte la mise à jour, comme l'étape 2 prévue pour Nx 23.3.0 après fusion
de l'étape 1. La généralisation du retrait des planchers redondants reste
hors périmètre.

## 2026-10-18 — CI-UPDATES-01 : Nx 23.3.0 et trois pistes requalifiées

L'étape 2 suit la fusion de la PR #260, sur la base `5fd2613a`.
La migration native porte `nx` et les huit paquets `@nx/*` installés de
23.2.1 à 23.3.0. Elle ajoute `.vitest` à `.gitignore`.
Nx ne consomme plus Axios : son override et son plancher sont retirés
ensemble après contrôle de son absence du graphe verrouillé.
La règle de refus des planchers dormants de l'étape 1 reste appliquée.

Le propriétaire a exécuté les trois qualifications natives avec
`bun run promote-library-compatibility --app <application> --library <bibliothèque>` :
`backoffice-angular` / `angular-material`, `library-qualification-angular` /
`tailwind`, puis `library-qualification-react` / `tailwind`.
Les trois fiches sont `verified`, avec des attestations calculées par le
promoteur et `tested_versions.nx` à 23.3.0. Les versions restent Node 22.22.3,
Bun 1.3.14, Angular 22.2.0, Material/CDK 22.2.1, React 19.3.0 et Tailwind 4.3.3.
Les attestations Angular sont liées aux commits `71409c46` et `5bd2bdb7` ;
celle de React est liée à `9027dfe4`. Les recettes, preuves requises et
contrôles de compatibilité sont inchangés.

La première qualification React a refusé un défaut déjà présent avant la
migration : `vite/postcss@8.5.29` exige `nanoid@^3.3.19`, alors que le verrou
résolvait 3.3.18. Après décision du propriétaire, seuls l'override et le
plancher nanoid passent à 3.3.19 ; Bun régénère le record verrouillé à 3.3.20.
L'installation figée native avec `--ignore-scripts --force` réconcilie les
liens existants ; la qualification React suivante aboutit. Aucun test ni
contrôle n'est assoupli pour franchir ce refus. `bun audit --audit-level=high`
sur ce verrou termine avec le code 0, sans avis high/critical.

La validation finale exige le parcours Q4 global strict et une contre-preuve
qui périme volontairement la version Nx attestée sur copie, puis restaure
les octets et retrouve le vert.
La généralisation des écarts du graphe source est un lot distinct autorisé
après fusion de cette étape ; aucune exception générale n'est ajoutée ici.

## 2026-10-18 — SOURCE-PEERS-01 : écarts optionnels du graphe source

La qualification des écarts de pairs optionnels ne dépend plus du nom
`@nx/vitest` ou `vitest`. Elle examine les `peerDependencies` de chaque
record du verrou source. Une exception exige un nom présent dans
`optionalPeers`, une plage semver valide, un enfant installé et une version
semver hors de cette plage, avec `includePrerelease: true`.
Un override propre reste prioritaire et conserve la raison `override` ;
une propriété héritée ne devient pas un override.

La fermeture refuse toute autorisation qui ne correspond pas à une arête
admissible de la source. Parent, champ, nom, demande, résolution, raison,
version effective et empreintes des deux records doivent correspondre.
Les records candidats restent liés aux octets de la source approuvée.
Un pair requis, une dépendance ordinaire ou une dépendance optionnelle
ne bénéficie pas de cette règle.

Preuves ciblées : `node --test tools/generator-platform/application-workspace-source-peers.test.mjs tools/generator-platform/application-workspace.test.mjs`
passe 76 tests, sans échec ni test ignoré, sur copie indépendante.
Le nouvel ensemble utilise l'oracle B1/B2 existant sans le modifier :
identités arbitraires et scoped, enfant imbriqué et repli racine, plusieurs
pairs, absence, préversion, priorité des overrides et falsifications.
Le cas T-2 conserve sa régression Vitest et exige aussi les identités génériques.

La lecture des champs d'identité ne réclame pas d'intégrité pour remonter
un contexte workspace ou ignorer une version non semver en collecte.
Les tests couvrent un workspace sans empreinte, avec un consommateur
imbriqué non atteint dont le pair est absent, satisfait ou hors plage.
Un contexte incohérent reste refusé. L'intégrité de l'enfant dont l'écart
est consommé reste exigée ; son absence fait toujours échouer la fermeture.

Les trois profils `angular-pwa`, `react-spa` et leur combinaison produisent
les mêmes fermetures et les mêmes octets de `bun.lock` avec le code de base
et le code proposé. Aucun écart optionnel n'est actuellement nécessaire
dans ces trois profils ; leurs trois écarts d'override restent identiques.
Aucune dépendance, version, recette ou fiche de compatibilité n'est modifiée.

Quatre contre-preuves sur copie réintroduisent séparément un filtre Vitest,
l'acceptation d'un pair requis, l'ignorance des empreintes et le lecteur
d'identité strict dans la remontée d'un contexte workspace.
Chacune fait échouer les tests attendus. Après chaque restauration exacte,
les 43 tests du nouvel ensemble repassent, sans échec ni test ignoré.
Le formateur de diagnostic STOP de la fixture reste inchangé.

## 2026-10-18 — PROOF-SPLIT-01 : contrôleur de preuve réparti par responsabilité

Le point d'entrée `tools/generator-platform/check-external-application-shells.mjs`
passe de 800 à 220 lignes. Il garde `parseArgs`, `main`, la garde CLI et
ses cinq exports publics. Les neuf fonctions de session/exécution résident
dans `proof-support/external-application-runtime.mjs` (264 lignes) ; les
six fonctions de vérification dans `external-application-checks.mjs`
(363 lignes). Aucun support n'importe le point d'entrée.

Comparaison ponctuelle contre la base `75a2aea9` : les 17 corps de fonction,
gabarits et indentation compris, sont identiques octet pour octet.
Paramètres et caractère async sont inchangés ; les déclarations ont les
mêmes jetons, hors modificateurs d'export internes et présentation.
Seule la signature de `record` est repliée par Prettier après ajout
d'`export`. `RENDER_NODE`, son commentaire et la garde CLI restent identiques.
Les 71 liaisons d'import sont vérifiées vers les mêmes modules ou les
fonctions déplacées attendues ; les 38 anciennes liaisons sont conservées.
ESLint natif vérifie aussi, module par module, que les identifiants libres
sont liés, avec la configuration du dépôt et `no-undef` forcé : aucun
message sur les trois modules. Aucun nom global n'est autorisé à la main.

Les tests dédiés protègent les cinq exports appelables et l'import seul
depuis un dossier hors checkout, sans session ni fichier créé.
Un troisième test dédié impose ce contrôle natif des trois modules,
sans correctif automatique, cache ni directive de désactivation locale.
Les tests existants gardent leurs imports publics. Les 36 tests ciblés
passent sans échec ni test ignoré. Aucun test existant n'est modifié.

Quatre défauts volontaires sur copie sont détectés : export auxiliaire,
bootstrap à l'import, chemin Node du rendu remplacé par celui d'exécution
et retrait de l'import `CMZ` encore utilisé par `main`.
Chaque restauration exacte retrouve le vert. Le mutant d'import vérifie
l'absence de fichier avant son refus de code de sortie. La comparaison AST
est aussi réfutée par une altération du chemin Node dans `confinedNode`.
Sa vérification native des liaisons échoue au retrait de `CMZ`, puis
repasse après restauration exacte. Le nouveau test avait d'abord échoué
sur cet import manquant, avant sa réparation.

CLI, ordre des preuves, confinement, installations figées, mutations,
restaurations, rapports texte/STOP et mention T19–T28 non qualifiés sont
conservés. La CI réelle garde le même point d'entrée et la preuve native
sur les trois profils. Générateurs/rendus, fixture, versions, verrou,
politiques, attestations et workflows restent inchangés.

## 2026-10-18 — NO-UNDEF-01 : liaisons des outils contrôlées par le lint global

La configuration racine active la règle native ESLint `no-undef` au niveau
erreur, avec `typeof: true`, pour `tools/**/*.mjs`. Les préréglages,
autres règles et exclusions restent inchangés. La commande existante
`check:lint-tools` conserve ses trois exclusions : `tools/seos/**`,
`tools/mock-server/**` et `tools/corpus/**`. Ce lot ne revendique donc
pas une couverture de ces dossiers par cette commande.

Un test de `tools/check-ci-wiring.test.mjs` charge la configuration racine
réelle, sans imposer lui-même la règle. Il vérifie deux chemins d'outils
existants, hors des trois modules de la preuve externe et hors exclusions.
Chaque chemin doit être pris en compte. Le cas Node valide ne produit
aucun message ; l'identifiant non lié, direct ou derrière `typeof`,
produit exactement une erreur `no-undef` de sévérité 2. Une erreur fatale,
un fichier ignoré ou un autre diagnostic ne peut pas satisfaire ce test.
Les douze tests antérieurs et le contrôle local des trois modules de
preuve externe restent inchangés.

Sur copie indépendante, le nouveau test échoue d'abord sans le bloc,
puis les treize tests passent après son ajout, sans test ignoré.
La même fixture fictive, au même chemin et avec les mêmes octets,
est acceptée par la commande réelle sans le bloc et refusée avec lui,
pour une seule erreur `no-undef`. Après retrait de la fixture, le lint
repasse. Une contre-épreuve à partir des fichiers finaux retire seulement
le bloc et confirme aussi l'acceptation de cette même fixture.

Trois mutations isolées retirent le bloc, désactivent `typeof`, puis
restreignent la règle aux trois anciens modules de preuve. Chacune fait
échouer le nouveau test pour le diagnostic attendu. Après chaque
restauration exacte, les treize tests repassent, sans test ignoré.
Aucun script package, workflow, verrou ni générateur n'est modifié.

## 2026-10-20 — ANGULAR-SEC-01 : correctif de sécurité et mesure Linux

Le catalogue Angular passe à 22.2.3 pour corriger l'avis du routeur
`GHSA-62vg-58rm-qff7`. Deux autres familles ont été corrigées après les
audits bloquants : `follow-redirects` 1.16.1 couvre
`GHSA-q3jh-wrc6-jgq8` et `GHSA-8r9p-f939-6h3c` ; Vite 8.3.4 couvre
`GHSA-587h-7wmj-h5pm`. Il s'agit de quatre avis dans trois familles.
Les résolutions du verrou proviennent de Bun 1.3.14 ; les installations
figées avec `--force` ont réconcilié les liens installés. Aucun budget
ni contrôle de sécurité n'a été abaissé.

Le propriétaire a réellement exécuté les promotions Material Angular
et Tailwind Angular. Material/CDK et framework sont qualifiés en 22.2.3,
avec leurs cinq preuves ; Tailwind 4.3.3 l'est sur Angular 22.2.3 avec
ses quatre preuves. Les attestations sont conservées dans leurs matrices.
La qualification Tailwind React reste inchangée et vérifiable.

L'override `follow-redirects` et son minimum sont fixés à 1.16.1.
L'override `vite: ^8.3.4` retire la copie vulnérable 8.3.0 de
`@angular/build`, en réutilisant la version déjà présente à la racine.
Cet override devra être retiré dès qu'un `@angular/build` stable exige
Vite >= 8.3.3 ; ce retrait nécessitera une résolution et ses preuves.
Aucune version de prépublication Angular n'est adoptée.

Deux parcours indépendants sur copies isolées du commit
`272c0f0527ab90e1a09443bb2fa48c85e6f4fd6d` ont chacun passé 35 contrôles
et deux audits. Trois commandes restent explicitement exclues de ces
parcours : installation figée, C6 produit réel et pipeline produit réel.
Les contre-preuves natives refusent l'ancienne matrice Material,
`follow-redirects` 1.16.0 et Vite imbriqué 8.3.0, puis repassent après
restauration exacte. Le rouge Material vérifie les versions fournisseur
22.2.3 contre 22.2.1, distinctes de l'ancien framework 22.2.0.
La contre-preuve Vite utilise l'audit, celle de `follow-redirects`
la politique racine. Les octets suivis sont restaurés après chaque essai.

La métrique provient du build production Ubuntu du
[Nightly 39517195263](https://github.com/ismaelkouda/cmz-platform/actions/runs/39517195263),
déclenché une seule fois par `workflow_dispatch` sur ce commit, le
20 octobre à 23:46:39 UTC. Trois jobs sont verts. Le seul échec bloquant
est la fraîcheur de la métrique dans l'Oracle : les six tests de
`docs-freshness` et les budgets passent. L'artefact
`bundle-metrics-measured`, id 12308194052, appartient à ce run et à ce
HEAD. Son zip a pour SHA-256 et digest GitHub :
`cecfa8b6a0ace281a5b6938322881218b19caeef57b60ba5ec53053c5a38c235`.
Son unique fichier, copié octet pour octet, a pour SHA-256 :
`10f606b6740543e2f97ac35a7719e51c4ddd98208f24fd5d9e1961a3849fa44b`.
L'initial passe de 754 765 à 752 768 octets, soit 1 997 octets de moins.
ExcelJS reste à 943 657 octets ; les budgets 900kb/1mb sont conservés.
`measured_at` reste au 2026-10-06, date figée par le contrôle de fraîcheur,
et ne prétend pas dater ce nouveau build. Aucun baseline macOS n'est pris.

La contre-preuve Vite a confirmé une limite :
`securityResolutionPolicyErrors` lit seulement l'enregistrement racine
d'un override. L'intégrité catalogue et l'installation figée acceptent
aussi ce verrou incohérent. Seul l'audit détecte cette copie imbriquée
grâce à l'avis connu. Le verrou actuel comporte onze identités couvertes
par des overrides, toutes conformes, d'après le relevé de Claude.
Le propriétaire a décidé un report court nommé **NESTED-OVERRIDES-01** :
premier lot après la fusion d'ANGULAR-SEC-01, avant la série Dependabot,
puis les traitements séparés de #267/#268 et V5-TIMEOUT-01. Ce lot devra
couvrir toutes les copies identifiées par `nom@version`, sans confondre
`@nx/vite` avec `vite`, et démontrer le refus des copies contradictoires.
Cette limite n'est pas corrigée dans ANGULAR-SEC-01.

Au moment de ce commit, la CI de PR, sa fraîcheur bundle après
remplacement, la revue humaine, la fusion et la CI de main ne sont pas
encore obtenues.

## 2026-10-21 — NESTED-OVERRIDES-01 : vérifier chaque copie sous override

Après la fusion d'ANGULAR-SEC-01 sur
`c979affd609425bc87f67048d585184981f4034f`, la politique de résolution
ne regardait encore que la copie racine de chaque paquet.
`securityResolutionPolicyErrors`, dans
`tools/check-dependabot-policy.mjs`, énumère maintenant toutes les
entrées du verrou dont l'identité `nom@version` porte exactement le nom
du paquet gouverné, quelle que soit la version.
Chaque copie doit respecter l'override et, s'il existe, le minimum sûr.
Une copie uniquement imbriquée compte comme une présence ; une dernière
copie contradictoire ne peut plus être masquée par une première valide.

L'identité enregistrée fait foi, y compris sous une autre clé.
Les paquets `@nx/vite`, `@tailwindcss/vite` et `@zkochan/js-yaml`
ne sont pas pris pour `vite` ou `js-yaml`.
Les diagnostics racine existants restent identiques ; un diagnostic
imbriqué précise sa clé, par exemple :
`vite@8.3.0 (packages["@angular/build/vite"]) ne respecte pas ^8.3.4`.
Les refus d'absence, d'override manquant, de dépendance directe
artificielle et de racine malformée sont conservés.
Aucun minimum Vite, changement de version, de dépendance, de verrou,
de matrice, de workflow ou de métrique n'est ajouté.

Dix tests sont ajoutés sans modifier les anciennes assertions.
Avant la correction, les deux suites de politique et réparation donnent
49 tests, 41 réussites et 8 échecs d'assertion attendus.
Avec la correction, les 49 tests passent, sans test ignoré ni annulé.
Sur la même copie isolée, trois régressions volontaires repassent au rouge :
politique racine seule, 8 échecs ; comparaison par suffixe, 3 échecs ;
première copie seulement, 6 échecs.
Les ensembles exacts correspondent au relevé indépendant de Claude.
Après chaque restauration exacte, les 49 tests repassent au vert.
La CLI réelle accepte le verrou actuel, refuse la copie authentique
`vite@8.3.0` réintroduite sous `@angular/build/vite` avec l'override
`^8.3.4` conservé, puis accepte le verrou restauré.
Cette preuve ne dépend pas d'un avis réseau.
Les dix contrôles et leurs restaurations sont archivés localement
avec le manifeste SHA-256
`33745bd328e33f237e96f00813899c25e77ba0299f6a0359f334e229067171be`.

La fonction reste pure et ne remplace pas un validateur structurel complet
du verrou Bun. Une entrée imbriquée qui n'est pas un tableau, ou dont
l'identité n'est pas une chaîne exploitable, ne permet pas d'identifier
son paquet et reste hors de cette correction. La racine malformée reste
contrôlée. Aucun résolveur d'alias ou de protocole n'est revendiqué.

Au moment de cet ajout, le parcours Q4 sur les trois fichiers finaux,
sa reproduction indépendante, la CI de PR, la revue humaine, la fusion
et la CI de main restent à obtenir. Les preuves décrites ci-dessus sont
les tests courts sur copie ; elles ne remplacent pas ces étapes.

## 2026-10-22 — FLAKE-GIT-AUTOMAINT-01 D2 : configurer Git avant le premier commit

Sur la base `7740514c3f9cf6437f648213413920e488a28837`, la fabrique
commune `tools/generator-platform/page-realization.fixture.mjs` appelle
maintenant `initFixtureRepo(root)` avant la configuration d’identité,
l’indexation et le premier commit. Les profils `angular-pwa` et
`react-spa` passent par cette même fabrique.
Le helper existant persiste `gc.autoDetach=false` et
`maintenance.autoDetach=false` dans la seule configuration locale.
Il ne désactive ni `gc.auto` ni `maintenance.auto`.
Son code exécutable est inchangé ; son commentaire conserve le diagnostic
historique de library-setup et distingue le constat plus limité de D1.

D1 a observé une maintenance détachée après retour du commit sur Git
2.55.0, avec un seuil volontairement abaissé dans une fixture possédée.
Le helper la maintenait en avant-plan. Les petites fixtures réelles
observées ne franchissaient pas ce seuil. La cause et le processus auteur
des deux `ENOTEMPTY` historiques de page-realization-v5 restent inconnus.
Cette correction adopte le mécanisme éprouvé sans prétendre reproduire
ou éliminer définitivement ces incidents. Un nouvel échec impose une
analyse ; aucun retry de nettoyage ou assouplissement de test n’est ajouté.

Le nouveau `page-realization.fixture.test.mjs` vérifie le premier commit
réel pour les deux profils. Chaque cas lance un enfant Node ordinaire
dans ses propres répertoires temporaires, avec un modèle Git synthétique.
Le vrai crochet pre-commit vérifie les deux réglages locaux et l’absence
de désactivation de la maintenance avant d’autoriser ce commit.
Un témoin obligatoire prouve son exécution ; un crochet non propagé ne
peut pas donner un faux vert. Les crochets et la configuration Git de
l’atelier et de sa copie restent identiques avant et après les essais.
Le parent attend l’arrêt des processus possédés puis retire ses racines,
même si la fabrique échoue avant de retourner la sienne.
Les sorties des enfants restent en mémoire ; seuls des codes fermés et
des comptages sont publiés, sans valeurs d’environnement réelles.

La preuve courte sur copie indépendante comporte cinq états :
deux cas verts, remplacement par init brut donnant deux rouges,
restauration donnant deux verts, helper déplacé après le premier commit
donnant deux rouges, puis restauration donnant deux verts.
Les deux mutations échouent au vrai pre-commit pour
`HOOK_REJECTED / D2_FIRST_COMMIT_MUST_BE_PROTECTED`, sans erreur d’import,
timeout, test ignoré ou annulé. Chaque cas retire sa racine, y compris
les échecs avant retour ; les octets source et copie sont restaurés.
Les six admissions A et les rapports filtrés sont archivés avec le
manifeste SHA-256
`0b4d12dab4794a175fef919d908fd8af937d25c2b1d624fd4a39a6714c490c7d`.
L’arrêt préalable de C-138 sur un chemin ajv racine inexistant est conservé
séparément ; aucun test n’avait été lancé. C-139 corrige ce pilote,
sans changer les tests ni leurs attendus, et termine ce parcours.

Le câblage existant `tools/generator-platform/*.test.mjs` inclut le
nouveau test sans modifier package.json ou les workflows.
Les tests v5 existants, les autres initialisations Git, les dépendances,
le verrou, les qualifications et les protections restent inchangés.
Au moment de cet ajout, le double Q4 sur les quatre fichiers finaux,
la CI de PR, la revue humaine, la fusion et la CI de main restent
à obtenir. La preuve courte ne remplace pas ces étapes.

## 2026-10-22 — DEPENDABOT-TS7-268 : justifier les exclusions par les pairs réels

La proposition TypeScript 7 de la PR #268 ne peut pas être intégrée avec les
contrats de pairs actuels. La configuration Dependabot exclut seulement `7.x`
pour le nom exact `typescript`. Les mises à jour 6.x restent proposées ; les
autres majeures ne sont pas déclarées compatibles par cette seule règle.

`tools/check-dependabot-policy.mjs` vérifie la justification des plages exclues
contre les pairs réellement déclarés dans `bun.lock`, y compris les copies
imbriquées. Une exclusion sans pair pertinent, une plage ou un pair mal formé et
une forme de configuration non admise sont refusés. Le contrôle ne fixe ni un
nom de bibliothèque ni une majeure dans son algorithme. Si les pairs ne
justifient plus une exclusion, il demande sa correction. Il ne prétend pas que
le workflow de réparation des overrides de sécurité retire automatiquement cette
exclusion Dependabot.

La preuve ciblée sur copie comporte 33 oracles natifs : syntaxe, moteur,
frontières synthétiques SemVer, 49 tests de politique et CLI, puis dix mutations
de données et deux mutations du garde. Les douze rouges portent sur leurs causes
attendues ; les douze restaurations retrouvent le vert. Le garde ignorant les
copies imbriquées provoque un test rouge, celui toujours justifié cinq tests
précis rouges. Aucun test n’est modifié. Manifeste des rapports ciblés :
`d71b7e0819880d78a86ae7f47a79a7597bfa79a6c8972b1410590a6cecd47cac`.

Une copie neuve et physiquement indépendante a ensuite servi au format canonique
complet, au YAML, au lint natif sans avertissement ni suppression, aux 61 tests
de politique et réparation, et au vrai CLI. Une erreur de format volontaire et
un symbole non défini sont détectés pour leur cause exacte ; les deux
restaurations retrouvent le vert et les octets initiaux. Les onze oracles
passent ; les 61 tests n’ont aucun saut, annulation ou todo. Manifeste des
rapports de qualification :
`5031fe2b0446d8749013e50049296b4b334da3531aa3f305babc670b0515d6b3`.

Les admissions sont publiées avant acquittement, sous verrou commun. La
qualification garde cinq critères bloquants et des groupes enfants possédés. Les
sorties brutes et l’environnement réel ne sont pas archivés. Le contrôle
indépendant a vérifié les 81 475 entrées de la copie et de la source, leurs
modes, liens et empreintes, sans inode partagé. Les anciennes traces de sonde
restent conservées ; elles ne sont pas des preuves nouvelles.

Les dépendances et le verrou, les workflows, les applications et les protections
GitHub restent inchangés. Au moment de cet ajout, le double Q4 sur les quatre
fichiers finaux, la CI de PR, la revue humaine, la fusion et la CI de main
restent à obtenir. Les preuves ciblées ne remplacent pas ces étapes.
