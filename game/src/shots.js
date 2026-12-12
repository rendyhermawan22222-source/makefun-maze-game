// Deterministic screenshot scenes (?shot=play|chart|perk|ledger&seed=N): the
// real game, staged mid-run — flood advanced, map half-charted, relics carried,
// a keeper in tow — so each screenshot shows the systems it claims.

import { PERKS } from './config.js';

function stageMidRun(game) {
  game.newRun(3); // The Kelp Galleries: 2 wardens, 7 keys, 3 gates, 6 relics
  game.perks = new Set(['boots', 'tideglass']);
  game.profile.featsDone = ['first-exit', 'keykeeper', 'greedy'];
  game.profile.metrics = { escapes: 3, keys: 21, gates: 7, banked: 14, keepers: 4, maxCarry: 5, bestReveal: 88 };
  game.profile.bestScore = 18450;
  game.profile.cleared = 5;

  // Walk the escape route part-way so the chart, trail and counters are honest.
  const path = game.district.escapePath;
  const upto = Math.floor(path.length * 0.52);
  for (let i = 0; i < upto; i += 2) {
    game.player.x = path[i][0];
    game.player.y = path[i][1];
    game.player.trail.push([path[i][0], path[i][1]]);
    game.revealAroundPlayer();
  }
  // Chart the whole escape route too: this runner scouted ahead with a keeper.
  for (let i = 0; i < path.length; i += 2) {
    game.player.x = path[i][0];
    game.player.y = path[i][1];
    game.revealAroundPlayer();
  }
  const here = path[upto];
  game.player.x = here[0];
  game.player.y = here[1];
  game.stepsInDistrict = upto + 37;
  game.timeInDistrict = 96;
  game.runStats = { keys: 17, gates: 6, sluices: 9, banked: 11, keepers: 4, escapes: 3, steps: 842, time: 512 };
  game.totalScore = 6420;
  game.keysHeld = 2;
  game.carried = 3;
  game.hearts = 3;
  game.district.keys.slice(0, 4).forEach((k) => { k.taken = true; });
  game.district.relics.slice(0, 3).forEach((r) => { r.taken = true; });
  if (game.district.sluices[0]) {
    game.district.sluices[0].closed = true;
    game.tide.recompute();
  }
  game.tide.elapsed = game.tide.secondsToFullFlood * 0.46;
  game.floodSeconds = 11;
  // A keeper in tow, wardens on patrol near their posts.
  const keeper = game.district.keepers[0];
  if (keeper) {
    keeper.state = 'following';
    keeper.x = here[0] - 1;
    keeper.y = here[1];
    keeper.trailIndex = Math.max(0, game.player.trail.length - 8);
  }
  game.say('Relic carried ×3 — worth ' + game.carriedValue() + ' banked at the shrine ahead.');
  game.screen = 'play';
}

export function stageShot(game, shot) {
  if (shot === 'play') {
    stageMidRun(game);
  } else if (shot === 'chart') {
    stageMidRun(game);
    game.screen = 'title';
  } else if (shot === 'perk') {
    stageMidRun(game);
    game.lastResult = { district: 'The Kelp Galleries', time: 141, steps: 118, reveal: 71, ledger: [] };
    game.perkChoices = [PERKS[1], PERKS[5], PERKS[8]]; // gills, satchel, tideglass
    game.screen = 'perk';
  } else if (shot === 'ledger') {
    stageMidRun(game);
    game.districtLedger = [
      { label: 'Brass key ×4', points: 100 },
      { label: 'Tide gate opened ×2', points: 120 },
      { label: 'Sluice closed against the tide ×2', points: 30 },
      { label: 'Banked 3 relics ×4', points: 1440 },
      { label: 'Lantern-keeper rescued ×2', points: 600 },
      { label: 'Relics carried out ×3', points: 720 },
      { label: 'Escaped The Kelp Galleries', points: 1000 },
      { label: 'Tide beaten by 74s', points: 296 },
      { label: 'Map revealed 71%', points: 213 },
    ];
    game.totalScore = 6420 + game.districtLedger.reduce((s, l) => s + l.points, 0);
    game.carried = 0;
    game.lastResult = {
      district: 'The Kelp Galleries', time: 141, steps: 118, reveal: 71,
      ledger: game.districtLedger.slice(),
    };
    game.newFeats = ['Greedy Diver'];
    game.profile.seasonLog = [
      { when: '2026-12-12', district: 'Cistern Row', escapes: 3, score: 18450, difficulty: 'RISING', won: false },
      { when: '2026-12-11', district: 'Brine Arcade', escapes: 2, score: 9210, difficulty: 'RISING', won: false },
    ];
    game.screen = 'results';
  }
}
