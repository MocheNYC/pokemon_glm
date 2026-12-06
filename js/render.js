// ==================== 渲染层 ====================
import { G, rt, TILE, VIEW_W, VIEW_H, clamp, closeMenu, data, activeMon } from './core.js';
import { getUI, TYPE_COLOR, tapAdvance } from './battle.js';

export const sprites = {};
export function loadSprites(onReady) {
  sprites.hero = new Image(); sprites.hero.src = 'assets/hero.png';
  sprites.bg = new Image(); sprites.bg.src = 'assets/battle_bg.png';
  sprites.logo = new Image(); sprites.logo.src = 'assets/logo.png';
  sprites.tileset = new Image(); sprites.tileset.src = 'assets/tileset.png';
  sprites.npcs = new Image(); sprites.npcs.src = 'assets/npcs.png';
  sprites.front = {}; sprites.back = {};
  for (const [sp, d] of Object.entries(data().DEX)) {
    sprites.front[d.id] = new Image(); sprites.front[d.id].src = `sprites/front/${d.id}.png`;
    sprites.back[d.id] = new Image(); sprites.back[d.id].src = `sprites/back/${d.id}.png`;
  }
  if (onReady) onReady();
}

const TILE_STYLE = {
  '.': [0, 0], ',': [1, 0], 'T': [2, 0], 'W': [3, 0],
  'P': [0, 1], 'F': [1, 1], 'H': [2, 1], 'R': [3, 1],
  'D': [0, 2], 'S': [1, 2], 'C': [2, 2], 'c': [3, 2],
  'L': [0, 3], 'G': [1, 3], 'B': [2, 3], 'X': [3, 3],
};
function drawTile(t, sx, sy, x, y) {
  const ts = sprites.tileset;
  if (!ts || !ts.complete || !ts.naturalWidth) { // 图集未载入时用纯色兜底
    ctx.fillStyle = '#8fd455'; ctx.fillRect(sx, sy, TILE, TILE); return;
  }
  const [col, row] = TILE_STYLE[t] || TILE_STYLE['.'];
  ctx.drawImage(ts, col * 40, row * 40, 40, 40, sx, sy, TILE, TILE);
}

let ctx = null, hotspots = null, mouse = { x: -1, y: -1 };
export function initRender(canvas, hotspotRef, mouseRef) {
  ctx = canvas.getContext('2d');
  hotspots = hotspotRef; mouse = mouseRef;
  if (!hotspots.list) hotspots.list = [];
}
function pushHotspot(h) { hotspots.list.push(h); }
export function drawWorld() {
  const m = data().MAPS[G.map], p = G.player;
  const camx = clamp(p.px * TILE - VIEW_W / 2 + TILE / 2, 0, Math.max(0, m.rows[0].length * TILE - VIEW_W));
  const camy = clamp(p.py * TILE - VIEW_H / 2 + TILE / 2, 0, Math.max(0, m.rows.length * TILE - VIEW_H));
  ctx.save(); ctx.translate(-camx, -camy);
  const x0 = Math.floor(camx / TILE), y0 = Math.floor(camy / TILE);
  for (let y = y0; y <= y0 + VIEW_H / TILE; y++) for (let x = x0; x <= x0 + VIEW_W / TILE; x++) {
    if (y < 0 || x < 0 || y >= m.rows.length || x >= m.rows[0].length) continue;
    drawTile(m.rows[y][x], x * TILE, y * TILE, x, y);
  }
  for (const n of m.npcs.filter(n => !(n.kind === 'guard' && G.flags[n.needFlag]) && !(n.gone && G.flags[n.gone]))) {
    const sx = n.x * TILE, sy = n.y * TILE;
    if (n.kind === 'heal') {
      ctx.fillStyle = '#f8f8f8'; ctx.fillRect(sx + 4, sy + 10, 32, 26);
      ctx.fillStyle = '#e04040'; ctx.beginPath(); ctx.arc(sx + 14, sy + 20, 6, 0, 7); ctx.arc(sx + 26, sy + 20, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#e04040'; ctx.fillRect(sx + 10, sy + 22, 20, 8);
      continue;
    }
    if (n.kind === 'mart') {
      ctx.fillStyle = '#f0f0f8'; ctx.fillRect(sx + 4, sy + 8, 32, 28);
      ctx.fillStyle = '#2080d0'; ctx.fillRect(sx + 8, sy + 12, 24, 14);
      ctx.fillStyle = '#ffd94a'; ctx.font = '10px sans-serif'; ctx.fillText('SHOP', sx + 9, sy + 22);
      continue;
    }
    drawNpcSprite(n, sx, sy);
  }
  drawHero(p.px * TILE, p.py * TILE, p.dir, p.frame);
  ctx.restore();
  // HUD
  ctx.fillStyle = 'rgba(10,14,40,.75)'; ctx.fillRect(VIEW_W - 190, 8, 182, 66);
  ctx.fillStyle = '#fff'; ctx.font = '13px monospace'; ctx.textAlign = 'left';
  ctx.fillText(`¥${G.money}　徽章 ${G.badges}`, VIEW_W - 182, 26);
  ctx.fillText(`${G.map}`, VIEW_W - 182, 44);
  const lead = G.party[0];
  if (lead) ctx.fillText(`${lead.sp} Lv${lead.lvl} ${lead.hp}/${lead.maxhp}`, VIEW_W - 182, 62);
  if (rt.menuStack.length) drawMenu();
  if (rt.dialog) drawDialog();
}
function drawHero(sx, sy, dir, frame) {
  const img = sprites.hero;
  if (!img || !img.complete || !img.naturalWidth) { ctx.fillStyle = '#e05050'; ctx.fillRect(sx + 10, sy + 10, 20, 26); return; }
  const row = { down: 0, up: 1, left: 2, right: 3 }[dir] || 0;
  ctx.drawImage(img, frame * 32, row * 32, 32, 32, sx + 4, sy + 4, 32, 32);
}
const NPC_SLOT = { npc: 0, story: 2, trainer: 3, rival: 4, gymleader: 5, elite: 6, champion: 7, guard: 0 };
function drawNpcSprite(n, sx, sy) {
  const img = sprites.npcs;
  if (!img || !img.complete || !img.naturalWidth) { // 兜底色块
    ctx.fillStyle = '#3060a0'; ctx.fillRect(sx + 8, sy + 8, 24, 28); return;
  }
  const slot = NPC_SLOT[n.kind] ?? 0;
  ctx.drawImage(img, slot * 32, 0, 32, 32, sx + 4, sy + 6, 32, 32);
}
function drawDialog() {
  drawPanel(50, 462, 700, 122, 'dialog');
  ctx.fillStyle = '#fff'; ctx.font = '19px sans-serif'; ctx.textAlign = 'left';
  const line = rt.dialog.lines[rt.dialog.idx] || '';
  wrapText(line, 74, 498, 650, 27);
  ctx.fillStyle = '#ffd94a'; ctx.fillText('▼', 716, 570);
}
// 用 ui.png 图集画面板：左格=对话框木框，右格=菜单蓝框；边缘 8px 切片拉伸
function drawPanel(x, y, w, h, style) {
  const img = sprites.ui;
  if (!img || !img.complete || !img.naturalWidth) {
    ctx.fillStyle = style === 'dialog' ? 'rgba(16,20,50,.94)' : 'rgba(24,28,60,.96)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = style === 'dialog' ? '#ffd94a' : '#6a8aff'; ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    return;
  }
  const sx = style === 'dialog' ? 0 : 240;
  const e = 8, srcW = 240, srcH = 60;
  // 四角
  ctx.drawImage(img, sx, 0, e, e, x, y, e, e);
  ctx.drawImage(img, sx + srcW - e, 0, e, e, x + w - e, y, e, e);
  ctx.drawImage(img, sx, srcH - e, e, e, x, y + h - e, e, e);
  ctx.drawImage(img, sx + srcW - e, srcH - e, e, e, x + w - e, y + h - e, e, e);
  // 四边（拉伸）
  ctx.drawImage(img, sx + e, 0, srcW - 2 * e, e, x + e, y, w - 2 * e, e);
  ctx.drawImage(img, sx + e, srcH - e, srcW - 2 * e, e, x + e, y + h - e, w - 2 * e, e);
  ctx.drawImage(img, sx, e, e, srcH - 2 * e, x, y + e, e, h - 2 * e);
  ctx.drawImage(img, sx + srcW - e, e, e, srcH - 2 * e, x + w - e, y + e, e, h - 2 * e);
  // 中心半透明填充（图集中心是黑的，改为自绘半透明）
  ctx.fillStyle = style === 'dialog' ? 'rgba(16,20,50,.94)' : 'rgba(24,28,60,.96)';
  ctx.fillRect(x + e, y + e, w - 2 * e, h - 2 * e);
}
function wrapText(text, x, y, maxW, lh) {
  let line = '', yy = y;
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW) { ctx.fillText(line, x, yy); line = ch; yy += lh; }
    else line += ch;
  }
  ctx.fillText(line, x, yy);
}
function drawMenu() {
  const menu = rt.menuStack[rt.menuStack.length - 1];
  const items = menu.items;
  const w = 320, lh = 34, h = (menu.title ? 44 : 0) + items.length * lh + 20;
  const x = VIEW_W - w - 16, y = VIEW_H - h - 16;
  drawPanel(x, y, w, h, 'menu');
  let yy = y + 14;
  if (menu.title) { ctx.fillStyle = '#ffd94a'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(menu.title, x + 16, yy + 16); yy += 44; }
  for (const it of items) {
    const hv = mouse.x >= x && mouse.x <= x + w && mouse.y >= yy && mouse.y <= yy + lh;
    hotspots.list.push({ x, y: yy, w, h: lh, on: () => { if (!it.disabled) it.on(); } });
    if (hv) { ctx.fillStyle = 'rgba(90,120,255,.35)'; ctx.fillRect(x + 6, yy, w - 12, lh); }
    ctx.fillStyle = it.disabled ? '#888' : '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(it.label, x + 16, yy + 23);
    if (it.sub) { ctx.fillStyle = '#99a'; ctx.font = '12px sans-serif'; ctx.fillText(it.sub, x + 190, yy + 23); }
    yy += lh;
  }
}
export function drawBattle() {
  const b = rt.battle;
  const bg = sprites.bg;
  if (bg && bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0, VIEW_W, 340);
  else { ctx.fillStyle = '#bfe8f8'; ctx.fillRect(0, 0, VIEW_W, 340); ctx.fillStyle = '#a0d870'; ctx.fillRect(0, 200, VIEW_W, 140); }
  const me = G.party.find(m => m.hp > 0) || G.party[0], foe = b.foe;
  const shk = b.shake > 0 ? Math.sin(b.animT * 40) * b.shake : 0;
  drawMonImg(foe.id, false, 590 + shk, 130, 1.4);
  drawMonImg(me.id, true, 200, 260, 1.5);
  drawHpBar(460, 60, 260, foe);
  drawHpBar(36, 218, 300, me);
  // 经验条
  ctx.fillStyle = '#222'; ctx.fillRect(44, 282, 280, 5);
  ctx.fillStyle = '#40b0ff'; ctx.fillRect(44, 282, 280 * clamp(me.xp / (me.lvl * me.lvl * 4), 0, 1), 5);
  // 面板
  ctx.fillStyle = '#1c2440'; ctx.fillRect(0, 340, VIEW_W, VIEW_H - 340);
  ctx.strokeStyle = '#4056a0'; ctx.strokeRect(0.5, 340.5, VIEW_W - 1, VIEW_H - 341);
  const msg = b.queue[0];
  ctx.fillStyle = '#fff'; ctx.font = '18px sans-serif'; ctx.textAlign = 'left';
  if (msg !== undefined) {
    wrapText(msg, 30, 380, 520, 26);
    // 消息框整体可点击推进（优先级最高，放在热点列表尾部，mousedown 从尾部匹配）
    hotspots.list.push({ x: 0, y: 340, w: VIEW_W, h: VIEW_H - 340, on: () => tapAdvance() });
    ctx.fillStyle = '#ffd94a'; ctx.fillText('▼ 点击任意处/空格 继续', 300, 336);
  }
  if (!b.queue.length && b.phase === 'main') {
    ['战斗', '宝可梦', '背包', '逃跑'].forEach((o, i) => {
      const x = 470 + (i % 2) * 160, y = 366 + Math.floor(i / 2) * 64;
      const hv = hover(x, y, 145, 54);
      hotspots.list.push({ x, y, w: 145, h: 54, on: () => getUI().menuChoice(i) });
      ctx.fillStyle = hv ? '#4060c0' : '#2c3866'; ctx.fillRect(x, y, 145, 54);
      ctx.strokeStyle = '#ffd94a'; ctx.strokeRect(x, y, 145, 54);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(o, x + 72, y + 35);
    });
  }
  if (!b.queue.length && b.phase === 'moves') {
    activeMon().moves.forEach((mv, i) => {
      const M = data().MOVES[mv.name];
      const x = 30 + (i % 2) * 230, y = 366 + Math.floor(i / 2) * 64;
      const hv = hover(x, y, 215, 54);
      hotspots.list.push({ x, y, w: 215, h: 54, on: () => { b.phase = 'main'; getUI().onMove(mv.name); } });
      ctx.fillStyle = hv ? '#4060c0' : '#2c3866'; ctx.fillRect(x, y, 215, 54);
      ctx.strokeStyle = '#888'; ctx.strokeRect(x, y, 215, 54);
      ctx.fillStyle = '#fff'; ctx.font = '17px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(mv.name, x + 10, y + 24);
      ctx.fillStyle = TYPE_COLOR[M.type] || '#a8a878'; ctx.fillRect(x + 150, y + 8, 56, 20);
      ctx.fillStyle = '#222'; ctx.font = '12px sans-serif'; ctx.fillText(M.type + (M.cat === '变化' ? '(变)' : ''), x + 154, y + 22);
      ctx.fillStyle = '#aab'; ctx.fillText(`PP ${mv.pp}/${M.pp}`, x + 10, y + 45);
    });
    pushBackButton();
  }
  if (!b.queue.length && b.phase === 'bag') {
    const entries = Object.entries(G.items);
    let yy = 360;
    if (!entries.length) { ctx.fillStyle = '#fff'; ctx.fillText('背包空空如也。', 40, 390); }
    for (const [name, cnt] of entries) {
      const it = data().ITEMS[name]; if (!it) continue;
      const hv = hover(30, yy, 300, 40);
      hotspots.list.push({ x: 30, y: yy, w: 300, h: 40, on: () => { b.phase = 'main'; getUI().onItem(name); } });
      ctx.fillStyle = hv ? '#4060c0' : '#2c3866'; ctx.fillRect(30, yy, 300, 40);
      ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.fillText(`${name} ×${cnt}`, 44, yy + 26);
      yy += 46;
    }
    pushBackButton();
  }
  if (!b.queue.length && (b.phase === 'party' || b.phase === 'forced-switch')) {
    G.party.forEach((mon, i) => {
      const y = 356 + i * 42;
      const hv = hover(30, y, 420, 38);
      hotspots.list.push({
        x: 30, y, w: 420, h: 38,
        on: () => {
          if (mon.hp <= 0) return;
          if (b.phase === 'forced-switch') { b.phase = 'main'; getUI().onForcedSwitch(i); }
          else { b.phase = 'main'; getUI().onSwitch(i); }
        }
      });
      ctx.fillStyle = mon.hp > 0 ? (hv ? '#4060c0' : '#2c3866') : '#442c2c';
      ctx.fillRect(30, y, 420, 38);
      ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif';
      ctx.fillText(`${mon.sp} Lv${mon.lvl}  ${mon.hp}/${mon.maxhp}${mon === me ? '（出战）' : mon.hp <= 0 ? '（濒死）' : ''}`, 44, y + 25);
    });
    if (b.phase === 'party') pushBackButton();
  }
}
function pushBackButton() {
  hotspots.list.push({ x: 480, y: 495, w: 280, h: 44, on: () => { rt.battle.phase = 'main'; } });
  ctx.fillStyle = '#ffd94a'; ctx.font = '16px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('返回', 600, 522);
}
function drawMonImg(id, back, x, y, scale) {
  const img = (back ? sprites.back : sprites.front)[id];
  const size = 96 * scale;
  if (img && img.complete && img.naturalWidth) ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
}
function drawHpBar(x, y, w, mon) {
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(x - 6, y - 26, w + 12, 66);
  ctx.fillStyle = '#333'; ctx.font = '15px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`${mon.sp} Lv${mon.lvl}`, x, y - 10);
  const ailName = { PSN: '毒', PAR: '麻', BRN: '烧', SLP: '眠', FRZ: '冻' }[mon.ail];
  if (ailName) { ctx.fillStyle = '#c050c0'; ctx.fillText(ailName, x + w - 30, y - 10); }
  ctx.fillStyle = '#ddd'; ctx.fillRect(x, y + 2, w, 12);
  const f = Math.max(0, mon.hp / mon.maxhp);
  ctx.fillStyle = f > 0.5 ? '#40c860' : f > 0.2 ? '#f8c020' : '#f05030';
  ctx.fillRect(x, y + 2, w * f, 12);
  ctx.fillStyle = '#333'; ctx.fillText(`HP ${mon.hp}/${mon.maxhp}`, x, y + 30);
}
function hover(x, y, w, h) {
  return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
}
export function __ctxReady() { return !!ctx && !!hotspots; }
export function drawTitle(opts) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#183058'); g.addColorStop(0.6, '#2a60a8'); g.addColorStop(1, '#68c088');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const logo = sprites.logo;
  if (logo && logo.complete && logo.naturalWidth) ctx.drawImage(logo, VIEW_W / 2 - 300, 110, 600, 150);
  else { ctx.fillStyle = '#fff'; ctx.font = 'bold 60px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('翠绿之约', VIEW_W / 2, 200); }
  ctx.textAlign = 'center';
  let y = 360;
  for (const [t, fn] of opts) {
    const hv = hover(VIEW_W / 2 - 110, y - 30, 220, 44);
    hotspots.list.push({ x: VIEW_W / 2 - 110, y: y - 30, w: 220, h: 44, on: fn });
    ctx.fillStyle = hv ? '#ffd94a' : '#ffffff';
    ctx.font = 'bold 26px sans-serif'; ctx.fillText(t, VIEW_W / 2, y);
    y += 62;
  }
  ctx.fillStyle = '#bfe0ff'; ctx.font = '14px monospace';
  ctx.fillText('WASD/方向键移动 · J/E 或 空格 交互 · 60只宝可梦 · 8张地图 · 道馆/四天王/冠军', VIEW_W / 2, 555);
  ctx.textAlign = 'left';
}
export function drawHof() {
  ctx.fillStyle = '#101830'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd94a'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('殿堂入り · Hall of Fame', VIEW_W / 2, 80);
  G.party.forEach((mon, i) => {
    const x = 130 + (i % 6) * 100, y = 240 + Math.floor(i / 6) * 120;
    const img = sprites.front[mon.id];
    if (img && img.complete) ctx.drawImage(img, x - 40, y - 40, 80, 80);
    ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.fillText(`${mon.sp} Lv${mon.lvl}`, x, y + 58);
  });
  ctx.fillStyle = '#8ab'; ctx.font = '16px sans-serif';
  ctx.fillText('你击败了冠军，进入了名人堂！感谢游玩！', VIEW_W / 2, 480);
  hotspots.list.push({ x: VIEW_W / 2 - 80, y: 510, w: 160, h: 40, on: () => { G.hof = false; } });
  ctx.fillStyle = '#fff'; ctx.fillText('点击返回', VIEW_W / 2, 536);
  ctx.textAlign = 'left';
}
export function drawErrorBar(msg) {
  ctx.fillStyle = 'rgba(120,20,20,.92)'; ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  ctx.fillStyle = '#fff'; ctx.font = '12px monospace'; ctx.textAlign = 'left';
  ctx.fillText('(非致命) ' + String(msg).slice(-140), 8, VIEW_H - 12);
}
