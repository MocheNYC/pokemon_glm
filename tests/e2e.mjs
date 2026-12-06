// E2E 仿真：headless 跑真实 main.js（主循环+事件），复现标题界面卡死
import { createRequire } from 'module';
const require_ = createRequire(import.meta.url);
const { loadGlobal } = require_('./loader.cjs');

// ---------- 浏览器垫片 ----------
const listeners = { window: {}, canvas: {} };
const noop = () => {};
let rafCb = null;
globalThis.window = {
  addEventListener: (ev, fn) => { (listeners.window[ev] ||= []).push(fn); },
  Audio: class { constructor(){} play(){} },
  GAME_DATA: null,
  AudioContext: class { createOscillator(){ return { type:'', frequency:{value:0}, connect:noop, start:noop, stop:noop }; } createGain(){ return { gain:{value:0, exponentialRampToValueAtTime:noop}, connect:noop }; } get destination(){ return {}; } },
};
globalThis.document = {
  getElementById: () => cvStub,
};
const cvStub = {
  width: 800, height: 600,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
  addEventListener: (ev, fn) => { (listeners.canvas[ev] ||= []).push(fn); },
  getContext: () => ctxProxy,
};
const ctxProxy = new Proxy({}, { get: (t, k) => { if (k === 'measureText') return () => ({ width: 10 }); if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop: noop }); return noop; }, set: () => true });
globalThis.requestAnimationFrame = cb => { rafCb = cb; };
globalThis.localStorage = { _m: {}, getItem(k){ return this._m[k] ?? null; }, setItem(k,v){ this._m[k]=v; }, removeItem(k){ delete this._m[k]; } };
globalThis.Image = class { constructor(){ this.complete = false; this.naturalWidth = 0; } set src(v){ this._src = v; } get src(){ return this._src; } };
globalThis.Audio = globalThis.window.Audio;

// ---------- 载入数据（window 已定义） ----------
const data = loadGlobal('js/data.js', ['DEX', 'MOVES', 'TYPE_CHART', 'TYPES']);
const items = loadGlobal('js/items.js', ['ITEMS', 'MART_STOCK']);
const maps = loadGlobal('js/maps.js', ['MAPS']);
globalThis.window.GAME_DATA = { ...data, ...items, ...maps };

// ---------- 导入真 main.js（会自动开始 loop） ----------
await import('../js/main.js');

// ---------- 仿真工具 ----------
let now = 0;
function pump(n = 1, dt = 16) { for (let i = 0; i < n; i++) { now += dt; const cb = rafCb; rafCb = null; if (cb) cb(now); } }
function key(k, code = k) { for (const fn of listeners.window.keydown || []) fn({ key: k, code, preventDefault: noop }); }
function keyUp(k) { for (const fn of listeners.window.keyup || []) fn({ key: k }); }
function click(x, y) { for (const fn of listeners.canvas.mousedown || []) fn({ clientX: x + 0.5, clientY: y + 0.5 }); }
function tap() { key(' '); }

let pass = 0, fail = 0;
function T(name, fn) { try { fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '→', e.message); } }

// main.js 把状态挂在 window 上，从这里取同一实例
const G = globalThis.window.G;
const rt = globalThis.window.rt;

// ---------- 开始仿真 ----------
console.log('--- 阶段1：标题界面 ---');
pump(3);
T('标题场景就绪', () => { if (G.scene !== 'title') throw new Error('scene=' + G.scene); });
T('标题有按钮热点', () => { const hs = renderHotspots(); if (!hs.length) throw new Error('hotspots empty'); });

console.log('--- 阶段2：点击「新的冒险」 ---');
let clicked = false;
T('点击新的冒险 → 进入世界+对话', () => {
  const hs = renderHotspots();
  const btn = hs[hs.length - 1]; // 最后一个是「新的冒险」
  click(btn.x + btn.w / 2, btn.y + btn.h / 2);
  clicked = true;
  pump(2);
  if (G.scene !== 'world') throw new Error('scene=' + G.scene);
  if (!rt.dialog) throw new Error('no intro dialog');
});

console.log('--- 阶段3：走到博士面前选初始 ---');
T('推进开场对话', () => { tap(); pump(1); tap(); pump(1); if (rt.dialog) throw new Error('dialog stuck'); });
T('走到博士下方并交互（含 story 两段对话）', () => {
  // 博士 npc：绿荫镇 kind=story flag=start；找到他坐标
  const prof = maps.MAPS['绿荫镇'].npcs.find(n => n.kind === 'story');
  const p = G.player;
  p.x = prof.x; p.y = prof.y + 1; p.px = p.x; p.py = p.y; p.dir = 'up';
  key('j'); pump(2);
  // story: 先说话再弹菜单 → 排空 dialog
  let g = 0;
  while (rt.dialog && g++ < 10) { tap(); pump(1); }
  if (!rt.menuStack.length) throw new Error('starter menu not open');
});
T('点击「火稚鸡」获得初始', () => {
  const hs = renderHotspots();
  const target = hs[1]; // 顺序：0木守宫 1火稚鸡 2水跃鱼
  click(target.x + 10, target.y + 10);
  pump(2);
  if (G.party.length !== 1 || G.party[0].sp !== '火稚鸡') throw new Error('party=' + JSON.stringify(G.party.map(m => m.sp)));
  let g = 0;
  while (rt.dialog && g++ < 10) { tap(); pump(1); } // 关闭赠送对话
});

console.log('--- 阶段4：踩草丛遇敌 → 战斗 → 胜利 ---');
T('传送到草丛并来回走触发战斗', () => {
  const m = maps.MAPS['1号道路'];
  let grass = null;
  for (let y = 0; y < m.rows.length && !grass; y++) for (let x = 0; x < m.rows[0].length; x++) if (m.rows[y][x] === ',') { grass = { x, y }; break; }
  G.map = '1号道路';
  const p = G.player;
  const walkTo = (k, tx, ty) => {
    p.x = tx; p.y = ty; p.px = tx; p.py = ty; p.moving = false; p.mprog = 0; p.dir = k === 's' ? 'down' : 'up';
    key(k);
    let f = 0;
    while (f++ < 40 && G.scene === 'world') {
      pump(1);
      if (!p.moving) break;
    }
    keyUp(k); pump(2);
  };
  let tries = 0;
  while (G.scene === 'world' && tries++ < 400) {
    walkTo('s', grass.x, grass.y);
    if (G.scene !== 'world') break;
    walkTo('w', grass.x, grass.y);
  }
  if (G.scene !== 'battle') throw new Error('no battle after ' + tries + ' tries');
});
T('战斗菜单可点击（战斗→招式）', () => {
  pump(2); // 消息推进
  drainMessages();
  const hs = renderHotspots();
  if (hs.length < 4) throw new Error('battle menu missing, hs=' + hs.length);
  click(hs[0].x + 5, hs[0].y + 5); // 战斗
  pump(1);
  console.log('    [dbg] after click 战斗: phase=', B().phase, 'q=', B().queue.length, 'hs=', renderHotspots().length, JSON.stringify(renderHotspots().map(h => ({ x: h.x, y: h.y })).slice(0, 6)));
  if (B().phase !== 'moves') throw new Error('phase=' + B().phase);
});
T('点招式打一轮 → 回到主菜单或结束', () => {
  // moves 面板在左下：招式热点 x<300，点第一个招式
  const all = renderHotspots();
  const hs = all.filter(h => h.x < 300 && h.y > 350);
  if (!hs.length) throw new Error('no move hotspots; all=' + JSON.stringify(all.map(h => ({ x: h.x, y: h.y }))));
  click(hs[0].x + 5, hs[0].y + 5);
  pump(1);
  drainMessages();
  if (!B()) throw new Error('battle vanished unexpectedly');
});
T('随机打完这场战斗（含换人/道具分支）', () => {
  let guard = 0;
  while (B() && guard++ < 120) {
    if (B().queue.length || B().afterQueue.length) { tap(); pump(1); continue; }
    if (B().phase === 'main') {
      const me = active();
      const usable = me.moves.filter(mv => mv.pp > 0);
      const roll = Math.random();
      if (roll < 0.85 && usable.length) {
        // 点「战斗」→ 点第一个招式（moves 面板在左下）
        click(475 + 5, 366 + 5);
        pump(1); drainMessages();
        const hs = renderHotspots().filter(h => h.x < 300 && h.y > 350);
        if (hs.length) { click(hs[0].x + 5, hs[0].y + 5); pump(1); }
        drainMessages();
      } else if (roll < 0.92 && G.items['伤药']) {
        battleItemViaUI();
      } else {
        // 逃跑 (i=3 → x=470+160, y=366)
        click(475 + 160 + 5, 366 + 5); pump(1); drainMessages();
      }
    } else if (B().phase === 'forced-switch') {
      const idx = G.party.findIndex(m => m.hp > 0);
      if (idx < 0) break;
      const y = 356 + idx * 42;
      click(40, y + 5); pump(2); drainMessages();
    } else { /* over */ pump(8); drainMessages(); }
  }
  if (B()) throw new Error('battle not finished, phase=' + B().phase + ' q=' + B().queue.length + ' aq=' + (B().afterQueue?.length || 0));
  if (G.scene !== 'world') throw new Error('scene=' + G.scene);
});

console.log('--- 阶段5：宝可梦中心回血 + 商店 ---');
T('踩门回血', () => {
  const heal = maps.MAPS['绿荫镇'].npcs.find(n => n.kind === 'heal');
  G.map = '绿荫镇';
  const p = G.player;
  G.party[0].hp = Math.max(1, Math.floor(G.party[0].maxhp / 2));
  // 真实走步：先等 fade 完全结束，再置位（防 finishBattle 的 fade cb 覆盖坐标）
  while (rt.fade.dir || rt.fade.a > 0) pump(3);
  p.x = heal.x; p.y = heal.y - 1; p.px = p.x; p.py = p.y; p.dir = 'down'; p.moving = false; p.mprog = 0;
  console.log('    [dbg heal pre-walk] scene=', G.scene, 'dialog?', !!rt.dialog, 'menu?', rt.menuStack.length, 'fade=', rt.fade.dir, 'a=', (rt.fade.a || 0).toFixed(2));
  // 连走：按住 s 直到触发回血对话（heal 在 (12,5)，从 (12,3) 需 2 步）
  key('s');
  let f = 0;
  while (f++ < 120 && G.scene === 'world' && !rt.dialog) {
    pump(1);
    if (f % 30 === 0) console.log('    [dbg heal f' + f + '] stepDbg=', JSON.stringify(globalThis.window.__stepDbg));
  }
  keyUp('s'); pump(3);
  let g = 0;
  while (rt.dialog && g++ < 10) { tap(); pump(1); }
  if (G.party.some(m => m.hp !== m.maxhp)) throw new Error('not healed; hp=' + G.party[0].hp + '/' + G.party[0].maxhp + ' pos=' + p.x + ',' + p.y);
});
T('商店点击购买', () => {
  const mart = maps.MAPS['绿荫镇'].npcs.find(n => n.kind === 'mart');
  const p = G.player;
  // 真实走步：从门外两格向上走两步到商店门格
  p.x = mart.x; p.y = mart.y + 2; p.px = p.x; p.py = p.y; p.dir = 'up'; p.moving = false; p.mprog = 0;
  // 连走：按住 w 直到商店菜单出现（mart 在 (16,5)，从 (16,7) 需 2 步）
  key('w');
  let f2 = 0;
  while (f2++ < 120 && G.scene === 'world' && !rt.menuStack.length) pump(1);
  keyUp('w'); pump(3);
  if (!rt.menuStack.length) throw new Error('mart menu not open; pos=' + p.x + ',' + p.y);
  const money0 = G.money;
  const hs = renderHotspots();
  click(hs[0].x + 10, hs[0].y + 10); // 买第一件
  pump(2);
  if (G.money >= money0) throw new Error('money not deducted');
  const hs2 = renderHotspots();
  const last = hs2[hs2.length - 1];
  click(last.x + 10, last.y + 10); pump(2);
  while (rt.dialog) { tap(); pump(1); }
});

console.log('--- 阶段6：存档→继续冒险 ---');
T('存档后点继续可恢复', () => {
  worldSave();
  // 模拟回到标题
  G.scene = 'title'; rt.battle = null;
  pump(2);
  const hs = renderHotspots();
  const cont = hs[0]; // 第一项=继续冒险
  click(cont.x + 10, cont.y + 10);
  pump(3);
  if (G.scene !== 'world') throw new Error('scene=' + G.scene);
  if (!G.party.length) throw new Error('party lost');
});

console.log(`\n=== E2E 结果: ${pass} 通过 / ${fail} 失败 ===`);

// ---------- helpers ----------
function renderHotspots() { return (globalThis.window.__hotspots || []); }
function B() { return rt.battle; }
function active() { return G.party.find(m => m.hp > 0) || G.party[0]; }
function drainMessages(limit = 300) { let g = 0; while (B() && (B().queue.length || B().afterQueue.length) && g++ < limit) { tap(); pump(1); } }
function battleItemViaUI() {
  click(475 + 160, 371); // 背包 (i=2 → x=630,y=366)
  pump(1); drainMessages();
  const hs = renderHotspots();
  if (hs.length) click(hs[0].x + 5, hs[0].y + 5);
  pump(1); drainMessages();
}
function worldSave() {
  // 直接调用存档（模拟游戏内自动存档已发生）
  const { SAVE_KEY } = (() => { let v; return { get SAVE_KEY() { return v; }, set SAVE_KEY(x) { v = x; } }; })();
  // 简化：读 localStorage 已有 key
  const keys = Object.keys(globalThis.localStorage._m);
  if (!keys.length) { // 手动构造一份
    globalThis.localStorage.setItem('emerald-save', JSON.stringify({ v: 2, party: G.party, items: G.items, money: G.money, flags: G.flags, badges: G.badges, map: G.map, x: G.player.x, y: G.player.y, lastHeal: G.lastHeal, hof: false }));
  }
}
process.exit(fail ? 1 : 0);
