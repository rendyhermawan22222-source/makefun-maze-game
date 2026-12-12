// TIDEMARK LABYRINTH — every tuning number, district, perk and feat in one place.
// The twelve flooded districts of the drowned city of Vesskar: each is a seeded
// maze with its own size, warden count, brass keys, tide gates, sluices, relics
// and lantern-keepers to rescue before the tide takes the corridors.

export const VIEW_W = 1280;
export const VIEW_H = 480;
export const HUD_LEFT_W = 252;
export const HUD_RIGHT_W = 252;
export const MAZE_X = HUD_LEFT_W;
export const MAZE_W = VIEW_W - HUD_LEFT_W - HUD_RIGHT_W; // 776
export const MAZE_H = VIEW_H;

export const COLORS = {
  ink: '#e8f1ec',
  dim: '#8fb3a8',
  deep: '#06222b',
  panel: '#0a2e3a',
  panelEdge: '#175263',
  stone: '#1d4a57',
  stoneTop: '#2c6a7a',
  floor: '#0d3542',
  floorAlt: '#0f3d4c',
  water: '#1b7fa8',
  waterDeep: '#0f5d86',
  brass: '#e9b44c',
  brassBright: '#ffd97a',
  coral: '#ff7a59',
  mint: '#7fe3b1',
  violet: '#b79cff',
  danger: '#ff5470',
};

// name, cols, rows (odd), wardens, keys, gates, sluices, relics, keepers, tide seconds to full flood
export const DISTRICTS = [
  { name: 'Saltmarket Steps',   cols: 25, rows: 15, wardens: 1, keys: 5, gates: 2, sluices: 2, relics: 4, keepers: 1, tide: 105, hue: 190 },
  { name: 'Brine Arcade',       cols: 27, rows: 15, wardens: 1, keys: 6, gates: 2, sluices: 2, relics: 5, keepers: 1, tide: 102, hue: 184 },
  { name: 'Cistern Row',        cols: 27, rows: 17, wardens: 2, keys: 6, gates: 3, sluices: 2, relics: 5, keepers: 2, tide: 100, hue: 198 },
  { name: 'The Kelp Galleries', cols: 29, rows: 17, wardens: 2, keys: 7, gates: 3, sluices: 3, relics: 6, keepers: 2, tide: 97, hue: 160 },
  { name: 'Anchorwright Yard',  cols: 29, rows: 19, wardens: 2, keys: 7, gates: 3, sluices: 3, relics: 6, keepers: 2, tide: 94, hue: 205 },
  { name: 'Glasshouse Sump',    cols: 31, rows: 19, wardens: 3, keys: 8, gates: 3, sluices: 3, relics: 6, keepers: 2, tide: 91, hue: 145 },
  { name: 'Bellfoundry Deep',   cols: 31, rows: 19, wardens: 3, keys: 8, gates: 4, sluices: 3, relics: 7, keepers: 3, tide: 88, hue: 28 },
  { name: 'The Undertow Vaults',cols: 33, rows: 19, wardens: 3, keys: 9, gates: 4, sluices: 4, relics: 7, keepers: 3, tide: 85, hue: 215 },
  { name: 'Mothlight Cloister', cols: 33, rows: 21, wardens: 4, keys: 9, gates: 4, sluices: 4, relics: 8, keepers: 3, tide: 82, hue: 262 },
  { name: 'The Drowned Exchange',cols: 35, rows: 21, wardens: 4, keys: 10, gates: 4, sluices: 4, relics: 8, keepers: 3, tide: 79, hue: 45 },
  { name: 'Widow’s Stair',      cols: 35, rows: 21, wardens: 5, keys: 10, gates: 5, sluices: 5, relics: 9, keepers: 4, tide: 76, hue: 330 },
  { name: 'The Tidemark Heart', cols: 37, rows: 21, wardens: 6, keys: 11, gates: 5, sluices: 5, relics: 10, keepers: 4, tide: 72, hue: 175 },
];

export const TOTALS = DISTRICTS.reduce((t, d) => ({
  keys: t.keys + d.keys, gates: t.gates + d.gates, sluices: t.sluices + d.sluices,
  relics: t.relics + d.relics, keepers: t.keepers + d.keepers, wardens: t.wardens + d.wardens,
}), { keys: 0, gates: 0, sluices: 0, relics: 0, keepers: 0, wardens: 0 });

export const DIFFICULTIES = [
  { id: 'calm',    name: 'CALM TIDE',  tideMul: 0.7,  wardenMul: 0.8,  scoreMul: 1,   blurb: 'Slow water, sleepy wardens' },
  { id: 'rising',  name: 'RISING',     tideMul: 1.0,  wardenMul: 1.0,  scoreMul: 1.5, blurb: 'The city as it drowned' },
  { id: 'deluge',  name: 'DELUGE',     tideMul: 1.45, wardenMul: 1.25, scoreMul: 2.25, blurb: 'Run, or learn to swim' },
];

export const PERKS = [
  { id: 'boots',   name: 'Eelskin Boots',   icon: '»', blurb: '+12% run speed, dry or flooded' },
  { id: 'gills',   name: 'Borrowed Gills',  icon: '≈', blurb: '+60% breath under the flood' },
  { id: 'lantern', name: 'Wide Lantern',    icon: '✦', blurb: 'Light and map reveal reach farther' },
  { id: 'magnet',  name: 'Brass Magnet',    icon: '◎', blurb: 'Keys and relics drift to you' },
  { id: 'sluice',  name: 'Sluice Mastery',  icon: '⊞', blurb: 'Closing a sluice also drains 6s of tide' },
  { id: 'satchel', name: 'Deep Satchel',    icon: '▣', blurb: 'Carried relics multiply score +1 more' },
  { id: 'heart',   name: 'Second Lantern',  icon: '♥', blurb: '+1 lantern heart, refilled now' },
  { id: 'quiet',   name: 'Muffled Steps',   icon: '·', blurb: 'Wardens notice you 40% later' },
  { id: 'tideglass', name: 'Tideglass',     icon: '◐', blurb: 'See the flood front 8 cells ahead' },
];

export const FEATS = [
  { id: 'first-exit',  name: 'First Dry Footing',  goal: 'Escape 1 district',        target: 1,  metric: 'escapes' },
  { id: 'keykeeper',   name: 'Keykeeper',          goal: 'Collect 25 brass keys',    target: 25, metric: 'keys' },
  { id: 'gatecrasher', name: 'Gatecrasher',        goal: 'Open 12 tide gates',       target: 12, metric: 'gates' },
  { id: 'sluicehand',  name: 'Sluicehand',         goal: 'Work 20 sluice gates',     target: 20, metric: 'sluices' },
  { id: 'relicbank',   name: 'Relic Banker',       goal: 'Bank 30 relics at shrines',target: 30, metric: 'banked' },
  { id: 'greedy',      name: 'Greedy Diver',       goal: 'Carry 5 relics at once',   target: 5,  metric: 'maxCarry' },
  { id: 'rescuer',     name: 'Lantern Shepherd',   goal: 'Rescue 10 keepers',        target: 10, metric: 'keepers' },
  { id: 'dryrun',      name: 'Never Wet',          goal: 'Escape with 0 flood seconds', target: 1, metric: 'dryRuns' },
  { id: 'swift',       name: 'Beat the Tide',      goal: 'Escape under 60 seconds',  target: 1,  metric: 'swiftRuns' },
  { id: 'cartographer',name: 'Cartographer',       goal: 'Reveal 95% of a district', target: 95, metric: 'bestReveal' },
  { id: 'warden-dodger',name: 'Warden Dodger',     goal: 'Escape 6 districts',       target: 6,  metric: 'escapes' },
  { id: 'heart-city',  name: 'Heart of Vesskar',   goal: 'Clear all 12 districts',   target: 12, metric: 'escapes' },
];

export const SCORE = {
  key: 25, gate: 60, sluice: 15, keeper: 300, shrineBankPerRelic: 120,
  escapeBase: 1000, timeBonusPerSecondLeft: 4, dryBonus: 250, revealPerPercent: 3,
};

export const PLAYER = {
  speedCellsPerSecond: 4.3,
  floodedSpeedMul: 0.45,
  breathSeconds: 7,
  hearts: 3,
  lanternRadiusCells: 4.2,
  revealRadiusCells: 3.4,
};

export const WARDEN = {
  patrolCellsPerSecond: 2.1,
  chaseCellsPerSecond: 3.6,
  sightCells: 6.5,
  catchCells: 0.55,
};
