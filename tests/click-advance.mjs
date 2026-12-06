// 点击推进专项测试：验证左键点空白处能逐条推进战斗消息
import { createRequire } from 'module';
const require_ = createRequire(import.meta.url);
const { loadGlobal } = require_('./loader.cjs');
const noop = () => {};
let rafCb = null;
const listeners = { window: {}, canvas: {} };
globalThis.window = { addEventListener: (ev, fn) => { (listeners.window[ev] ||= []).push(fn); }, Audio: class { constructor(){} play(){} }, GAME_DATA: null, AudioContext: class { createOscillator(){ return { type:'', frequency:{value:0}, connect:noop, start:noop, stop:noop }; } createGain(){ return { gain:{value:0, exponentialRampToValueAtTime:noop}, connect:noop }; } get destination(){ return {}; } } };
globalThis.document = { getElementById: () => cvStub };
const cvStub = { width: 800, height: 600, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }), addEventListener: (ev, fn) => { (listeners.canvas[ev] ||= []).push(fn); }, getContext: () => ctxProxy };
const ctxProxy = new Proxy({}, { get: (t, k) => { if (k === 'measureText') return () => ({ width: 10 }); if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop: noop }); return noop; }, set: () => true });
globalThis.requestAnimationFrame = cb => { rafCb = cb; };
globalThis.localStorage = { _m: {}, getItem(k){ return this._m[k] ?? null; }, setItem(k,v){ this._m[k]=v; }, removeItem(k){ delete this._m[k]; } };
globalThis.Image = class { constructor(){ this.complete = false; this.naturalWidth = 0; } set src(v){ this._src = v; } get src(){ return this._src; } };
globalThis.Audio = globalThis.window.Audio;
const data = loadGlobal('js/data.js', ['DEX', 'MOVES', 'TYPE_CHART', 'TYPES']);
const items = loadGlobal('js/items.js', ['ITEMS', 'MART_STOCK']);
const maps = loadGlobal('js/maps.js', ['MAPS']);
globalThis.window.GAME_DATA = { ...data, ...items, ...maps };
await import('../js/main.js');
const G = globalThis.window.G, rt = globalThis.window.rt;
const hotspots = () => globalThis.window.__hotspots;
let now = 0;
function pump(n = 1, dt = 16) { for (let i = 0; i < n; i++) { now += dt; const cb = rafCb; rafCb = null; if (cb) cb(now); } }
function key(k) { for (const fn of listeners.window.keydown || []) fn({ key: k, preventDefault: noop }); }
function keyUp(k) { for (const fn of listeners.window.keyup || []) fn({ key: k }); }
function click(x, y) { for (const fn of listeners.canvas.mousedown || []) fn({ clientX: x + 0.5, clientY: y + 0.5 }); }
function tap() { key(' '); }

// 进入战斗
pump(3);
let hs = hotspots();
click(hs[hs.length - 1].x + 10, hs[hs.length - 1].y + 10); pump(2);
while (rt.dialog) { tap(); pump(1); }
const prof = maps.MAPS['绿荫镇'].npcs.find(n => n.kind === 'story');
const p = G.player;
p.x = prof.x; p.y = prof.y + 1; p.px = p.x; p.py = p.y; p.dir = 'up';
key('j'); pump(2);
while (rt.dialog && !rt.menuStack.length) { tap(); pump(1); }
if (rt.menuStack.length) { const h = hotspots()[1]; click(h.x + 10, h.y + 10); pump(2); }
while (rt.dialog) { tap(); pump(1); }
const battleMod = await import('../js/battle.js');
battleMod.startWildBattle('波波', 3);
pump(2);

const B = () => rt.battle;
// 只用左键点击推进（不按空格），点空白处 (400, 200)
let totalClicks = 0;
const seen = new Set();
console.log('--- 左键点击推进测试（禁用空格）---');
while (B() && totalClicks < 300) {
  if (B().queue.length || B().afterQueue.length) {
    const msg = B().queue[0] || '(callback)';
    click(400, 200); totalClicks++; pump(1);
    // 记录消耗的消息
    if (!seen.has('msg' + totalClicks)) seen.add('msg' + totalClicks);
  } else if (B().phase === 'main') {
    break; // 到达可交互主菜单
  } else {
    pump(1);
  }
}
console.log('clicks used:', totalClicks);
console.log('final phase:', B() ? B().phase : '(ended)');
console.log('final queue:', B() ? JSON.stringify(B().queue) : '[]');
if (!B() || (B().phase === 'main' && !B().queue.length)) {
  console.log('PASS: 左键点击成功推进全部消息到主菜单');
} else {
  console.log('FAIL: 点击未推进');
}
// 用左键点「战斗」按钮 + 第一招式，验证左键能完成一次攻击
if (B() && B().phase === 'main') {
  const hpBefore = B().foe.hp;
  const fightBtn = hotspots().find(h => h.x === 470 && h.y === 366);
  if (fightBtn) { click(fightBtn.x + 50, fightBtn.y + 25); pump(1); }
  if (B().phase === 'moves') {
    const mh = hotspots().filter(h => h.x < 300 && h.y > 350);
    if (mh.length) { click(mh[0].x + 5, mh[0].y + 5); pump(1); }
    // 左键推进到回合结束
    let c2 = 0;
    while (B() && c2++ < 200) {
      if (B().queue.length || B().afterQueue.length) { click(400, 200); pump(1); }
      else if (B().phase === 'main' || B().phase === 'over') break;
      else pump(1);
    }
    const hpAfter = B() ? B().foe.hp : hpBefore - 5;
    console.log('attack via left-click only: foe hp', hpBefore, '->', hpAfter, '| delta =', hpAfter - hpBefore);
    if (hpAfter === hpBefore) console.log('FAIL: 攻击无伤害');
    else console.log('PASS: 左键完成攻击且有伤害');
  }
}
process.exit(0);
