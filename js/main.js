// ==================== 主入口：装配所有模块 + 主循环 ====================
import { G, rt, VIEW_W, VIEW_H, clamp, say, openMenu, advanceDialog, injectData, data } from './core.js';
import * as world from './world.js';
import * as battle from './battle.js';
import * as render from './render.js';

// ---------- 数据注入 ----------
injectData(window.GAME_DATA);

// ---------- 输入 ----------
let keys = {};
const mouse = { x: -1, y: -1 };
const hotspots = { list: [] };
window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true; keys[e.key] = true;
  if (e.key === ' ' || e.key === 'Enter') advanceTap();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; keys[e.key] = false; });
window.addEventListener('blur', () => { keys = {}; });   // 失焦清键，防回来自动滑行
const cv = document.getElementById('cv');
cv.addEventListener('mousemove', e => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (VIEW_W / r.width);
  mouse.y = (e.clientY - r.top) * (VIEW_H / r.height);
});
cv.addEventListener('mousedown', e => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (VIEW_W / r.width);
  mouse.y = (e.clientY - r.top) * (VIEW_H / r.height);
  for (let i = hotspots.list.length - 1; i >= 0; i--) {
    const h = hotspots.list[i];
    if (mouse.x >= h.x && mouse.x <= h.x + h.w && mouse.y >= h.y && mouse.y <= h.y + h.h) { h.on(); return; }
  }
  advanceTap();
});
function advanceTap() {
  if (rt.dialog) { advanceDialog(); return; }
  battle.tapAdvance();
}

// ---------- 音频 ----------
function playCry(id) {
  try { const a = new Audio(`sprites/cries/${id}.ogg`); a.volume = 0.4; a.play().catch(() => {}); } catch (e) {}
}
function sfx(freq, dur = 0.08, type = 'square', vol = 0.15) {
  try {
    const ac = sfx.ctx || (sfx.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
  } catch (e) {}
}

// ---------- 装配钩子（world 层与 battle 层的互相调用集中在此） ----------
const hooks = {
  startWild: (sp, lvl) => battle.startWildBattle(sp, lvl),
  triggerTrainer: n => {
    if (G.scene !== 'world' || rt.dialog) return;
    const intro = n.intro || ['来对战吧！'];
    const lines = n.kind === 'rival' ? [...intro] : [...(n.pre || []), ...intro];
    say(lines, () => battle.startTrainerBattle(n));
  },
  openStarter: () => openMenu([
    { label: '木守宫（草）', on: () => world.giveStarter('木守宫') },
    { label: '火稚鸡（火）', on: () => world.giveStarter('火稚鸡') },
    { label: '水跃鱼（水）', on: () => world.giveStarter('水跃鱼') },
  ], { title: '选择你的初始宝可梦' }),
  playCry, sfx,
  fadeTransition: cb => world.fadeTo(cb),
  onHallOfFame: () => {},
};
battle.setBattleHooks(hooks);

// ---------- 战斗 UI 回调（render → battle 桥接） ----------
battle.setBattleUI({
  menuChoice: i => {
    if (i === 0) rt.battle.phase = 'moves';
    else if (i === 1) rt.battle.phase = 'party';
    else if (i === 2) rt.battle.phase = 'bag';
    else battle.tryRun();
  },
  onMove: name => battle.battleTurn(name),
  onItem: name => battle.battleItem(name),
  onSwitch: i => battle.battleSwitch(i),
  onForcedSwitch: i => { battle.battleSwitch(i); battle.checkFaints(); },
});

// ---------- 音频钩子等已含于 hooks，另需 ctx 引用给主循环淡入淡出 ----------
const ctxLast = cv.getContext('2d');

// ---------- 主循环（异常防护：任何帧错误不断链） ----------
let last = 0;
let watchdog = { t: 0, lastSig: '' };
let errorMsg = null;
function loop(t) {
  try { step(t); }
  catch (e) { errorMsg = e.message; console.error('[frame]', e); }
  finally { requestAnimationFrame(loop); }
}
function step(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  hotspots.list.length = 0;
  world.updateFade(dt);
  if (G.scene === 'world' && !rt.dialog && !rt.menuStack.length && !rt.fade.dir) {
    world.updatePlayer(dt, keys, hooks);
    window.__stepDbg = { scene: G.scene, keysS: !!keys['s'], moving: G.player.moving, pos: G.player.x + ',' + G.player.y, tile: (data().MAPS[G.map].rows[G.player.y] || [])[G.player.x], dialog: !!rt.dialog };
  }
  if (rt.battle) {
    rt.battle.animT += dt; rt.battle.shake = Math.max(0, rt.battle.shake - dt * 30);
    // 战斗看门狗：卡在非交互态 → 拉回主菜单
    const b = rt.battle;
    const idle = !b.queue.length && !b.afterQueue.length
      && !['main', 'moves', 'bag', 'party', 'forced-switch', 'over'].includes(b.phase);
    if (idle) {
      const sig = b.queue.length + ':' + b.queue[0];
      if (watchdog.lastSig === sig) watchdog.t += dt; else { watchdog.lastSig = sig; watchdog.t = 0; }
      if (watchdog.t > 0.4) { b.phase = 'main'; watchdog.t = 0; watchdog.lastSig = ''; }
    } else { watchdog.lastSig = ''; watchdog.t = 0; }
  }
  // 绘制
  if (G.scene === 'title') {
    const opts = [];
    if (localStorage.getItem(world.SAVE_KEY)) opts.push(['继续冒险', () => { if (world.loadGame()) world.fadeTo(() => { G.scene = 'world'; }); else world.newGame(); }]);
    opts.push(['新的冒险', () => world.newGame()]);
    render.drawTitle(opts);
  }
  else if (G.hof) { render.drawWorld(); render.drawHof(); }
  else if (G.scene === 'battle' && rt.battle) { render.drawWorld(); render.drawBattle(); }
  else if (G.scene === 'world') render.drawWorld();
  if (rt.fade.dir || rt.fade.a > 0) { ctxLast.fillStyle = `rgba(10,10,20,${clamp(rt.fade.a, 0, 1)})`; ctxLast.fillRect(0, 0, VIEW_W, VIEW_H); }
  if (errorMsg) render.drawErrorBar(errorMsg);
}

// ---------- 启动 ----------
render.loadSprites();
render.initRender(cv, hotspots, mouse); // 容器引用，永不变
window.__renderProbe = () => render.__ctxReady();
requestAnimationFrame(loop);

// 暴露给测试
window.G = G; window.rt = rt; window.__keys = keys; window.__hotspots = hotspots.list;
