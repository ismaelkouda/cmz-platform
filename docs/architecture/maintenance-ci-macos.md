# Relance des jobs macOS de la CI

La CI du dépôt (`.github/workflows/ci.yml`) tourne sur les PR vers `main`, les
push sur `main` et les déclenchements manuels. Un job macOS que GitHub n'a pas
attribué à un runner peut porter l'annotation exacte « The job was not acquired
by Runner of type hosted even after multiple attempts ». Dans ce seul cas, le
workflow `macos-runner-rerun.yml` demande une fois `Re-run failed jobs` pour la
première tentative du run CI. Son journal porte alors
`MACOS_RERUN_REQUESTED run=<numéro>`.

La relance automatique n'a pas lieu si le run provient d'un fork, si son
événement n'est pas `pull_request`, `push` ou `workflow_dispatch`, si le run a
déjà été tenté plusieurs fois, si un autre job a réellement échoué, si les
données du run sont absentes ou illisibles, ou si un run plus récent du même
dépôt existe sur la branche. Elle ne s'applique pas aux autres workflows, ni à
la file de fusion. La liste de branche lue par l'outil est limitée à sa première
page de 100 runs : si plus de 100 runs de forks plus récents masquent le run du
dépôt, l'outil s'abstient.

En cas d'absence de relance automatique :

- **Run supplanté** : ne relancez **pas** l'ancien run. Avec la concurrence de
  la CI (`cancel-in-progress: true`), sa relance pourrait annuler le run plus
  récent. Examinez ce dernier et traitez son éventuel échec.
- **Run d'un fork ou d'un autre workflow** : si le seul problème est l'absence
  de runner, relancez une fois les jobs échoués depuis la page du run. Pour une
  entrée de file de fusion, remettez la PR en file par la procédure de revue.
- **Première tentative déjà relancée** : si la nouvelle tentative échoue encore
  uniquement faute de runner, une relance manuelle peut être tentée au plus une
  fois par heure, trois fois au total ; au-delà, faites diagnostiquer le
  service.
- **Job arrivé au délai maximal** : relancez manuellement une fois. Pour tout
  autre échec, lisez le journal du job et corrigez sa cause.

Le filtre précis et ses raisons sont dans `tools/macos-runner-rerun.mjs` ; le
contrat du workflow est dans `tools/macos-runner-rerun-workflow.mjs`.
