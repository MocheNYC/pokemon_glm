// 模块化引擎回归测试（ESM 直接 import）
import { G, rt, say, advanceDialog, openMenu, closeMenu, makeMon, calcStats, expNext, activeMon, injectData } from '../js/core.js';
import * as world from '../js/world.js';
import * as battle from '../js/battle.js';
import { createRequire } from 'module';
const require_ = createRequire(import.meta.url);
const { loadGlobal } = require_('./loader.cjs');

// 浏览器环境垫片
const noop = () => {};
globalThis.window = { addEventListener: noop, Audio: class { constructor(){} play(){} }, GAME_DATA: null };
globalThis.document = { getElementById: () => ({ getContext: () => new Proxy({}, { get: () => noop }), addEventListener: noop, width: 800, height: 600, style: {} }) };
globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop };
globalThis.Image = class { constructor() {} };
globalThis.Audio = globalThis.window.Audio;
globalThis.requestAnimationFrame = noop;
globalThis.location = { href: 'http://x/' };

const data = loadGlobal('js/data.js', ['DEX', 'MOVES', 'TYPE_CHART', 'TYPES']);
const items = loadGlobal('js/items.js', ['ITEMS', 'MART_STOCK']);
const maps = loadGlobal('js/maps.js', ['MAPS']);
injectData({ ...data, ...items, ...maps });

// battle 钩子
battle.setBattleHooks({ playCry: noop, sfx: noop, fadeTransition: cb => cb(), onHallOfFame: noop });
battle.setBattleUI({ menuChoice: noop, onMove: noop, onItem: noop, onSwitch: noop, onForcedSwitch: noop });

let pass = 0, fail = 0;
function T(name, fn) { try { fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '→', e.message); } }
const B = () => rt.battle;
function drain(limit = 3000) { let g = 0; while (B() && (B().queue.length || B().afterQueue.length) && g++ < limit) battle.advanceBattle(); }

console.log('--- 基础 ---');
T('新游戏+初始宝可梦', () => { world.newGame(); world.giveStarter('火稚鸡'); if (G.party.length !== 1) throw new Error(G.party.length); });
T('expNext(5)=100', () => { if (expNext(5) !== 100) throw new Error(); });
T('对话推进', () => { say(['a', 'b']); advanceDialog(); advanceDialog(); if (rt.dialog) throw new Error('dialog alive'); });

console.log('--- 野生战斗 ---');
T('启动+跑完整回合', () => {
  battle.startWildBattle('波波', 3); drain();
  battle.battleTurn(activeMon().moves[0].name); drain();
  if (!B() || B().phase !== 'main') throw new Error(B() ? B().phase : 'null');
});
T('击败→经验', () => {
  const mon = activeMon(); const l0 = mon.lvl;
  B().foe.hp = 0; battle.checkFaints(); drain();
  if (mon.lvl <= l0 && !mon.xp && B()) throw new Error('no exp');
});
console.log('--- 升级进化 ---');
T('Lv16 进化', () => {
  const mon = activeMon();
  mon.lvl = 16; mon.xp = expNext(16);
  battle.startWildBattle('绿毛虫', 2);
  B().foe.hp = 0; battle.checkFaints(); drain();
  if (!['森林蜥蜴', '力壮鸡', '沼跃鱼'].includes(mon.sp)) throw new Error(mon.sp);
});
console.log('--- 捕捉/训练师 ---');
T('捕捉', () => {
  battle.startWildBattle('皮卡丘', 5);
  G.items['精灵球'] = 5; B().foe.hp = 1;
  battle.tryCatch('精灵球'); drain();
});
T('训练师连战→flag', () => {
  battle.startTrainerBattle({ name: '测', kind: 'trainer', flag: 't1', money: 100, party: [['波波', 4], ['小拉达', 5]], sight: 3, dir: 'down', x: 1, y: 1 });
  drain();
  B().foes.forEach(f => f.hp = 0);
  let g = 0;
  do { battle.checkFaints(); drain(); } while (B() && B().foe.hp <= 0 && g++ < 10);
  const f = rt.fade; if (f.cb) { f.a = 1; f.cb(); f.cb = null; }
  if (G.flags['t1'] !== true) throw new Error('flag=' + G.flags['t1']);
});
console.log('--- 地图/克制 ---');
T('8 张地图', () => { if (Object.keys(maps.MAPS).length !== 8) throw new Error(); });
T('电对水 2 倍', () => {
  // typeEff 内嵌于 battle，不导出——用战斗行为验证即可；此处校验表数据
  if ((data.TYPE_CHART['电']['水']) !== 2) throw new Error();
});
T('格斗对幽灵 0', () => { if (data.TYPE_CHART['格斗']['幽灵'] !== 0) throw new Error(); });

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
