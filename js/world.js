// ==================== 世界层：地图/移动/NPC/商店/存档 ====================
import { G, rt, TILE, VIEW_W, VIEW_H, clamp, ri, DIRS, say, openMenu, closeMenu, makeMon, activeMon, data } from './core.js';

const { MAPS, MART_STOCK, ITEMS } = { get MAPS() { return data().MAPS }, get MART_STOCK() { return data().MART_STOCK }, get ITEMS() { return data().ITEMS } };

// 简化：直接引用（注入后调用时才取值）
function D() { return data(); }
export const SOLID_TILES = 'TWRHCSX';

export function curMap() { return D().MAPS[G.map]; }
export function tileAt(x, y) {
  const m = curMap();
  if (!m) return 'T';
  if (y < 0 || x < 0 || y >= m.rows.length || x >= m.rows[0].length) return 'T';
  return m.rows[y][x];
}
export function isSolidTile(t) { return SOLID_TILES.includes(t); }
export function tileWalkable(x, y) {
  if (isSolidTile(tileAt(x, y))) return false;
  const n = npcBlockingAt(x, y);
  return !n;
}
function npcActive(n) {
  if (n.kind === 'guard' && G.flags[n.needFlag]) return false;
  if (n.gone && G.flags[n.gone]) return false;
  return true;
}
function npcBlockingAt(x, y) {
  return curMap().npcs.find(n => n.kind !== 'heal' && n.kind !== 'mart' && npcActive(n) && n.x === x && n.y === y);
}
export function mapNPCs() { return curMap().npcs.filter(npcActive); }

// ---------- 场景切换 ----------
export function fadeTo(cb) { rt.fade = { a: 0, dir: 1, cb }; }
export function updateFade(dt) {
  const f = rt.fade;
  if (!f.dir) return;
  f.a += f.dir * dt * 4;
  if (f.a >= 1 && f.dir > 0) { f.a = 1; f.dir = -1; if (f.cb) { f.cb(); f.cb = null; } }
  else if (f.a <= 0 && f.dir < 0) { f.a = 0; f.dir = 0; }
}
export function warpTo(mapName, tx, ty) {
  fadeTo(() => {
    G.map = mapName; G.player.x = tx; G.player.y = ty;
    G.player.px = tx; G.player.py = ty; G.player.moving = false;
    saveGame();
  });
}

// ---------- 移动 ----------
export function updatePlayer(dt, keys, hooks) {
  const p = G.player;
  if (rt.dialog || rt.menuStack.length) return;
  if (p.moving) {
    p.mprog += dt * 5.5;
    if (p.mprog >= 1) {
      p.mprog = 0; p.moving = false; p.px = p.x; p.py = p.y; p.frame = (p.frame + 1) % 3;
      onStepArrive(hooks);
      if (G.scene === 'world') checkTrainerSight(hooks);
    } else {
      const [dx, dy] = DIRS[p.dir] || [0, 0];
      p.px = p.x - dx * (1 - p.mprog); p.py = p.y - dy * (1 - p.mprog);
    }
    return;
  }
  let d = null;
  if (keys['w'] || keys['ArrowUp']) d = 'up';
  else if (keys['s'] || keys['ArrowDown']) d = 'down';
  else if (keys['a'] || keys['ArrowLeft']) d = 'left';
  else if (keys['d'] || keys['ArrowRight']) d = 'right';
  if (d) {
    const [dx, dy] = DIRS[d];
    p.dir = d;
    if (tileWalkable(p.x + dx, p.y + dy)) {
      p.x += dx; p.y += dy; p.moving = true; p.mprog = 0;
    }
  }
  if ((keys['j'] || keys['e']) && !rt.dialog && !rt.battle) {
    keys['j'] = false; keys['e'] = false;
    interact(hooks);
  }
}
function onStepArrive(hooks) {
  const p = G.player, m = curMap();
  const t = tileAt(p.x, p.y);
  for (const w of (m.warps || [])) {
    if (w.x === p.x && w.y === p.y) { warpTo(w.to, w.tx, w.ty); return; }
  }
  const n = m.npcs.find(n => n.x === p.x && n.y === p.y && (n.kind === 'heal' || n.kind === 'mart'));
  if (n) { npcAction(n, hooks); return; }
  if ((t === ',' || t === 'c') && m.encounters && Math.random() < 0.13) {
    const pool = m.encounters.pool, total = pool.reduce((s, e) => s + e[1], 0);
    let r = Math.random() * total, sp = pool[0][0];
    for (const e of pool) { r -= e[1]; if (r <= 0) { sp = e[0]; break; } }
    hooks.startWild(sp, ri(m.encounters.lvl[0], m.encounters.lvl[1]));
  }
}
export function checkTrainerSight(hooks) {
  const p = G.player, m = curMap();
  for (const n of m.npcs) {
    if (!['trainer', 'gymleader', 'elite', 'champion', 'rival'].includes(n.kind)) continue;
    if (G.flags[n.flag]) continue;
    if (n.cond && !G.flags[n.cond]) continue;
    const [dx, dy] = DIRS[n.dir];
    for (let i = 1; i <= (n.sight || 3); i++) {
      const sx = n.x + dx * i, sy = n.y + dy * i;
      if (sx === p.x && sy === p.y) { hooks.triggerTrainer(n); return; }
      if (isSolidTile(tileAt(sx, sy))) break;
    }
  }
}
function interact(hooks) {
  const p = G.player, [dx, dy] = DIRS[p.dir];
  const tx = p.x + dx, ty = p.y + dy;
  const n = curMap().npcs.find(n => n.x === tx && n.y === ty && npcActive(n));
  if (n) { npcAction(n, hooks); return; }
  if (tileAt(tx, ty) === 'S') say(['告示牌：' + (curMap().signText || '愿你的旅程一路顺风。')]);
}
function npcAction(n, hooks) {
  if (n.kind === 'heal') {
    say(n.dialog || ['欢迎光临！'], () => {
      for (const m of G.party) { m.hp = m.maxhp; m.ail = null; m.ailTurns = 0; for (const mv of m.moves) mv.pp = D().MOVES[mv.name].pp; }
      G.lastHeal = { map: G.map, x: G.player.x, y: G.player.y };
      say(['♪ 叮铃铃～', '宝可梦已全部回复！'], saveGame);
    });
  } else if (n.kind === 'mart') {
    openMart(n);
  } else if (n.kind === 'story') {
    if (n.flag && !G.flags[n.flag]) {
      say(n.dialog, () => {
        if (n.flag === 'starter') hooks.openStarter();
        else { G.flags[n.flag] = true; saveGame(); }
      });
    } else say([n.done || '加油哦，训练师！']);
  } else if (n.kind === 'npc') {
    say(n.dialog);
  } else if (n.kind === 'guard') {
    say(n.blockDialog || ['这里目前还不能通过。']);
  } else {
    hooks.triggerTrainer(n);
  }
}

// ---------- 商店 ----------
let currentMart = null;
function resolveStock(mart) {
  let s = mart && mart.stock;
  if (typeof s === 'string') {
    const named = D().MART_STOCK[s] || D().MART_STOCK[G.map];
    s = Array.isArray(named) ? named : null;
  }
  if (!Array.isArray(s)) s = D().MART_STOCK[G.map] || ['伤药', '精灵球'];
  return s.filter(k => D().ITEMS[k]);
}
export function openMart(mart) {
  currentMart = mart;
  const stock = resolveStock(mart);
  openMenu(stock.map(name => {
    const it = D().ITEMS[name];
    return { label: `${name} — ¥${it.price}`, sub: it.desc || '', on: () => buyItem(name) };
  }).concat([{ label: '离开', on: () => { closeMenu(); say(['欢迎再次光临！']); } }]), { title: `友好商店（持有 ¥${G.money}）` });
}
function buyItem(name) {
  const it = D().ITEMS[name];
  if (G.money < it.price) { say(['钱不够呢……']); return; }
  G.money -= it.price;
  G.items[name] = (G.items[name] || 0) + 1;
  saveGame();
  rt.menuStack.pop();
  if (currentMart) openMart(currentMart);
}

// ---------- 存档 ----------
export const SAVE_KEY = 'emerald-save';
export const SAVE_VERSION = 2;
export function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: SAVE_VERSION,
      party: G.party, items: G.items, money: G.money, flags: G.flags, badges: G.badges,
      map: G.map, x: G.player.x, y: G.player.y, lastHeal: G.lastHeal, hof: G.hof,
    }));
  } catch (e) {}
}
export function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!s || !s.party || !s.party.length) return false;
    if (!D().MAPS[s.map]) { s.map = '绿荫镇'; s.x = 8; s.y = 9; }
    const rows = D().MAPS[s.map].rows;
    s.x = clamp(s.x | 0, 0, rows[0].length - 1); s.y = clamp(s.y | 0, 0, rows.length - 1);
    Object.assign(G, {
      party: s.party, items: s.items || {}, money: s.money ?? 3000, flags: s.flags || {}, badges: s.badges || 0,
      map: s.map, lastHeal: s.lastHeal || { map: s.map, x: s.x, y: s.y }, hof: s.hof || false,
    });
    for (const m of G.party) { m.stages = m.stages || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }; m.ail = null; m.ailTurns = 0; }
    G.scene = 'world';
    G.player.x = s.x; G.player.y = s.y; G.player.px = s.x; G.player.py = s.y;
    G.player.moving = false; G.player.mprog = 0;
    return true;
  } catch (e) { return false; }
}
export function newGame() {
  localStorage.removeItem(SAVE_KEY);
  G.party = []; G.box = []; G.items = { '伤药': 2, '精灵球': 5 }; G.money = 3000; G.flags = {}; G.badges = 0;
  G.map = '绿荫镇'; G.player = { x: 8, y: 9, px: 8, py: 9, dir: 'down', moving: false, mprog: 0, frame: 0 };
  G.lastHeal = { map: '绿荫镇', x: 8, y: 9 };
  G.hof = false;
  G.scene = 'world';
  say(['妈妈：孩子，出门冒险要多小心！', '先去研究所找柳杉博士吧！']);
}
export function giveStarter(sp) {
  closeMenu();
  G.party.push(makeMon(sp, 5));
  G.flags.starter = true;
  say([`${sp} 交给了你！`, '柳杉博士：去广阔的世界冒险吧！'], () => { saveGame(); });
}
