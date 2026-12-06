// 模块化引擎卡死压力测试
import { G, rt, activeMon, injectData } from '../js/core.js';
import * as world from '../js/world.js';
import * as battle from '../js/battle.js';
import { createRequire } from 'module';
const require_ = createRequire(import.meta.url);
const { loadGlobal } = require_('./loader.cjs');

const noop = () => {};
globalThis.window = { addEventListener: noop, Audio: class { constructor(){} play(){} }, GAME_DATA: null };
globalThis.document = { getElementById: () => ({ getContext: () => new Proxy({}, { get: () => noop }), addEventListener: noop, width: 800, height: 600, style: {} }) };
globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop };
globalThis.Image = class { constructor() {} };
globalThis.Audio = globalThis.window.Audio;
globalThis.requestAnimationFrame = noop;

const data = loadGlobal('js/data.js', ['DEX', 'MOVES', 'TYPE_CHART', 'TYPES']);
const items = loadGlobal('js/items.js', ['ITEMS', 'MART_STOCK']);
const maps = loadGlobal('js/maps.js', ['MAPS']);
injectData({ ...data, ...items, ...maps });
battle.setBattleHooks({ playCry: noop, sfx: noop, fadeTransition: cb => cb(), onHallOfFame: noop });
battle.setBattleUI({ menuChoice: noop, onMove: noop, onItem: noop, onSwitch: noop, onForcedSwitch: noop });

const B = () => rt.battle;
const ri2 = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const drain = (limit = 4000) => { let g = 0; while (B() && (B().queue.length || B().afterQueue.length) && g++ < limit) battle.advanceBattle(); };

world.newGame(); world.giveStarter('火稚鸡');
G.party[0].lvl = 20;

const names = Object.keys(data.DEX);
let stuck = 0, done = 0;
for (let i = 0; i < 300; i++) {
  const kind = i % 3 === 0 ? 'trainer' : 'wild';
  if (kind === 'wild') battle.startWildBattle(names[ri2(0, names.length - 1)], G.party[0].lvl + ri2(-2, 2));
  else {
    const team = [names[ri2(0, names.length - 1)], names[ri2(0, names.length - 1)], names[ri2(0, names.length - 1)]];
    battle.startTrainerBattle({ name: '压' + i, kind: 'trainer', flag: 'p' + i, money: 100, party: team.map(sp => [sp, 18]), sight: 3, dir: 'down', x: 1, y: 1 });
  }
  G.items['伤药'] = 5; G.items['精灵球'] = 5;
  let steps = 0, stuckFlag = false;
  while (B() && steps++ < 500) {
    const b = B();
    if (b.queue.length || b.afterQueue.length) { battle.advanceBattle(); continue; }
    if (b.phase === 'over') break;
    if (b.phase === 'main') {
      const roll = Math.random();
      const me = activeMon();
      const usable = me.moves.filter(mv => mv.pp > 0);
      if (roll < 0.7 && usable.length) battle.battleTurn(usable[0].name);
      else if (roll < 0.8) { const c = G.party.map((m, j) => [m, j]).filter(([m, j]) => m.hp > 0 && m !== me); if (c.length) battle.battleSwitch(c[0][1]); else if (usable.length) battle.battleTurn(usable[0].name); }
      else if (roll < 0.9 && G.items['伤药']) battle.battleItem('伤药');
      else if (roll < 0.95 && kind === 'wild' && G.items['精灵球']) battle.tryCatch('精灵球');
      else battle.tryRun();
      continue;
    }
    if (b.phase === 'forced-switch') {
      const c = G.party.map((m, j) => [m, j]).filter(([m]) => m.hp > 0);
      if (!c.length) break;
      battle.battleSwitch(c[0][1]); battle.checkFaints();
      continue;
    }
    const me = activeMon();
    const usable = me.moves.filter(mv => mv.pp > 0);
    if (usable.length) battle.battleTurn(usable[0].name); else break;
  }
  if (steps >= 500 && B()) {
    const b = B();
    const s = !b.queue.length && !b.afterQueue.length && b.phase !== 'main' && b.phase !== 'over';
    if (s) { stuck++; console.log(`STUCK #${i} ${kind} phase=${b.phase}`); if (stuck >= 5) break; }
    else done++;
  } else done++;
  if (i % 20 === 19) for (const m of G.party) { m.hp = m.maxhp; m.ail = null; }
}
console.log(`\n${done} 场正常, ${stuck} 场卡死`);
process.exit(stuck ? 1 : 0);
