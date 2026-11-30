import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';

const workflow = () =>
    parse(
        readFileSync(
            new URL('../.github/workflows/nx-migrations.yml', import.meta.url),
            'utf8'
        )
    );

// Comportement réel du suivi : un faux `gh` (script Node) journalise ses appels
// et applique, comme le vrai, les filtres --author et --label de `issue list`.
function followup(t, issues, target = '24.1.0') {
    const root = mkdtempSync(join(tmpdir(), 'nx-followup-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'bin'));
    writeFileSync(join(root, 'issues.json'), JSON.stringify(issues));
    writeFileSync(
        join(root, 'bin', 'gh'),
        `#!${process.execPath}
const fs = require('node:fs');
const a = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_LOG, a.join(' ') + '\\n');
if (a[0] === 'issue' && a[1] === 'list') {
    const flag = (name) => a[a.indexOf(name) + 1];
    let list = JSON.parse(fs.readFileSync(process.env.FAKE_ISSUES, 'utf8'));
    if (a.includes('--author'))
        list = list.filter((i) => 'app/' + i.author.replace('[bot]', '') === flag('--author'));
    if (a.includes('--label'))
        list = list.filter((i) => i.labels.includes(flag('--label')));
    process.stdout.write(JSON.stringify(list.map(({ number, title, state }) => ({ number, title, state }))));
}
`,
        { mode: 0o755 }
    );
    const step = workflow().jobs.followup.steps[0];
    const run = spawnSync(
        '/bin/bash',
        ['-e', '-o', 'pipefail', '-c', step.run],
        {
            encoding: 'utf8',
            env: {
                PATH: `${join(root, 'bin')}:${process.env.PATH}`,
                RUNNER_TEMP: root,
                FAKE_LOG: join(root, 'calls.log'),
                FAKE_ISSUES: join(root, 'issues.json'),
                GITHUB_REPOSITORY: 'test/repo',
                GITHUB_RUN_ID: '1',
                GITHUB_RUN_ATTEMPT: '1',
                TARGET: target,
            },
        }
    );
    const log = join(root, 'calls.log');
    // La première ligne est toujours l'appel `issue list` ; le reste, ce que le suivi écrit.
    const calls = existsSync(log)
        ? readFileSync(log, 'utf8').trim().split('\n').slice(1)
        : [];
    return { run, calls };
}
const title = (v) => `Nx ${v} — instructions de migration à traiter`;
// Issue de l'automate (auteur et étiquette) ; `third` est une issue d'un tiers.
const bot = (number, version, state) => ({
    number,
    title: title(version),
    state,
    author: 'github-actions[bot]',
    labels: ['couloir:entretien'],
});
const third = (number, version, state = 'OPEN') => ({
    number,
    title: title(version),
    state,
    author: 'passant',
    labels: [],
});
const verbs = (calls) => calls.map((c) => c.split(' ').slice(0, 3).join(' '));

test('suivi : une seule issue ouverte, qui change de cible au lieu de s’accumuler (A5)', (t) => {
    // Une issue ouverte pour une AUTRE cible : on la met à jour, on n'en crée pas.
    let { run, calls } = followup(t, [bot(7, '24.0.9', 'OPEN')]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(calls.length, 1, calls.join('|'));
    assert.match(
        calls[0],
        /^issue edit 7 --repo test\/repo --title Nx 24\.1\.0 — instructions de migration à traiter --body-file /
    );
    // Aucune issue : création unique, avec étiquette et responsable.
    ({ run, calls } = followup(t, []));
    assert.equal(run.status, 0, run.stderr);
    assert.equal(calls.length, 1);
    assert.match(
        calls[0],
        /^issue create .*--label couloir:entretien --assignee ismaelkouda/
    );
    // Issue fermée de la MÊME cible : mise à jour puis réouverture.
    ({ run, calls } = followup(t, [bot(3, '24.1.0', 'CLOSED')]));
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(verbs(calls), ['issue edit 3', 'issue reopen 3']);
    // Issue fermée d'une AUTRE cible : elle reste fermée, une nouvelle est créée.
    ({ run, calls } = followup(t, [bot(2, '24.0.6', 'CLOSED')]));
    assert.equal(run.status, 0, run.stderr);
    assert.match(calls.join('|'), /^issue create /);
    assert.equal(calls.length, 1);
    // Deux issues ouvertes de la famille : ambigu, rien n'est écrit.
    ({ run, calls } = followup(t, [
        bot(1, '24.0.5', 'OPEN'),
        bot(2, '24.0.6', 'OPEN'),
    ]));
    assert.notEqual(run.status, 0);
    assert.deepEqual(calls, []);
    // Un titre voisin, hors famille, n'est jamais pris pour l'issue de suivi.
    const neighbour = followup(t, [
        { ...bot(9, '24.0.6', 'OPEN'), title: 'Nx 24.0.6 — autre sujet' },
    ]);
    assert.match(neighbour.calls.join('|'), /^issue create /);
});

test('suivi : une issue d’un tiers au bon titre n’est jamais adoptée (dépôt public)', (t) => {
    // S1 : une issue ouverte d'un tiers, titre de la famille : ignorée, création normale.
    let { run, calls } = followup(t, [third(501, '0.0.1')]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(calls.length, 1, calls.join('|'));
    assert.match(calls[0], /^issue create .*--label couloir:entretien/);
    // S2 : deux issues de tiers ne bloquent rien.
    ({ run, calls } = followup(t, [third(501, '0.0.1'), third(502, '0.0.2')]));
    assert.equal(run.status, 0, run.stderr);
    assert.match(calls.join('|'), /^issue create /);
    // Le même titre exact chez un tiers (fermé) n'est pas réouvert non plus.
    ({ run, calls } = followup(t, [third(503, '24.1.0', 'CLOSED')]));
    assert.equal(run.status, 0, run.stderr);
    assert.match(calls.join('|'), /^issue create /);
    // Chaque filtre agit SEUL : un tiers qui a l'étiquette, ou le bot sans étiquette.
    ({ run, calls } = followup(t, [
        { ...third(504, '0.0.3'), labels: ['couloir:entretien'] },
    ]));
    assert.equal(run.status, 0, run.stderr);
    assert.match(calls.join('|'), /^issue create /, 'auteur tiers étiqueté');
    ({ run, calls } = followup(t, [
        { ...bot(505, '0.0.4', 'OPEN'), labels: [] },
    ]));
    assert.equal(run.status, 0, run.stderr);
    assert.match(calls.join('|'), /^issue create /, 'bot sans étiquette');
    // Une issue du bot ET une d'un tiers : seule celle du bot est mise à jour.
    ({ run, calls } = followup(t, [
        bot(7, '24.0.9', 'OPEN'),
        third(8, '0.0.1'),
    ]));
    assert.equal(run.status, 0, run.stderr);
    assert.equal(calls.length, 1);
    assert.match(calls[0], /^issue edit 7 /);
});

test('suivi : une cible plus ancienne ne crée pas d’homonyme (dispatch vers 24.0.7)', (t) => {
    // Ouverte 24.1.0 + fermée 24.0.7 : on rouvre la fermée, on ferme l'ouverte en la liant.
    let { run, calls } = followup(
        t,
        [bot(10, '24.1.0', 'OPEN'), bot(11, '24.0.7', 'CLOSED')],
        '24.0.7'
    );
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(verbs(calls), [
        'issue edit 11',
        'issue reopen 11',
        'issue close 10',
    ]);
    assert.ok(
        calls.every((c) => !c.includes('--title')),
        'aucun renommage'
    );
    assert.match(calls[2], /--comment Remplacée par #11\.$/);
    // Même titre déjà OUVERT : seul le corps est mis à jour, rien n'est rouvert ni fermé.
    ({ run, calls } = followup(t, [bot(12, '24.0.7', 'OPEN')], '24.0.7'));
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(verbs(calls), ['issue edit 12']);
    // Deux homonymes du bot : ambigu, rien n'est écrit (pas de rouge sans fin masqué).
    ({ run, calls } = followup(
        t,
        [bot(13, '24.0.7', 'CLOSED'), bot(14, '24.0.7', 'CLOSED')],
        '24.0.7'
    ));
    assert.notEqual(run.status, 0);
    assert.deepEqual(calls, []);
    // Cible invalide : refusée avant tout appel d'écriture, même sous bash 3.2.
    ({ run, calls } = followup(t, [], '24.1; echo'));
    assert.notEqual(run.status, 0);
    assert.deepEqual(calls, []);
});
