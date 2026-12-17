# Outil corpus SEOS

Émet les manifests `corpus/*.pairs.jsonl` — paires annotées legacy → Nx.

## Usage

```bash
# Émettre processing.pairs.jsonl (scan filesystem)
node tools/corpus/emit-pairs.mjs processing

# Rapport sans écriture
node tools/corpus/emit-pairs.mjs processing --report --dry-run

# Émettre + vérifier (Tier 1 oracle)
node tools/corpus/emit-pairs.mjs processing --verify
node tools/corpus/emit-pairs.mjs requests --verify

# Ou via package.json
bun run corpus:processing
bun run corpus:requests

# CI local — structural-only (ADR-0015, sans legacy)
bun run corpus:ci

# Valider le format des métadonnées de provenance
bun run check:legacy-lock
```

## Portée

La validation examine les fichiers du dépôt et exécute les contrôles Nx
déclarés. Elle ne télécharge aucune application d’origine. La référence dans
[`legacy.lock.json`](../../legacy.lock.json) indique la provenance de l’index.

Les commandes de maintenance explicites `bun run legacy:pin` et
`bun run corpus:sync-pattern` utilisent encore `SEOS_LEGACY_ROOT`.
Elles sont indépendantes de la validation.

## Fichiers

| Fichier             | Rôle                                                         |
| ------------------- | ------------------------------------------------------------ |
| `chains.mjs`        | Définition `chain_id` + liste de nœuds IR                    |
| `mapping.mjs` + `mapping-helpers.mjs` + `mapping-nodes-*.mjs` | Règles legacy→Nx par nœud (façade + packs ≤800 l.) |
| `read-only-view.mjs` + `read-only-view-shared.mjs` + `read-only-view-nodes.mjs` | Famille ROV (chaînes / sections / nœuds) |
| `oracle-levels.mjs` | H-1 — empile `:test` (behavioral) sur `:build` si target Vitest |
| `module-gate.mjs`   | H-2/H-3 — build/lint/test + no byte-identical cross-module   |
| `emit-pairs.mjs`    | Générateur + vérificateur                                    |

## Spec

[`docs/architecture/corpus/README.md`](../../docs/architecture/corpus/README.md)
