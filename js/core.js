// ==================== 核心工具与状态（单例） ====================
export const TILE = 40, VIEW_W = 800, VIEW_H = 600;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// ---------- 全局游戏状态 ----------
export const G = {
  scene: 'title',            // title / world / battle
  map: '绿荫镇',
  player: { x: 8, y: 9, px: 8, py: 9, dir: 'down', moving: false, mprog: 0, frame: 0 },
  party: [], box: [],
  items: { '伤药': 2, '精灵球': 5 },
  money: 3000,
  flags: {},
  badges: 0,
  lastHeal: { map: '绿荫镇', x: 8, y: 9 },
  hof: false,
};

// 运行时单例状态（对话/菜单/战斗/淡入淡出）
export const rt = {
  dialog: null,      // {lines, idx, after}
  menuStack: [],
  battle: null,
  fade: { a: 0, dir: 0, cb: null },
  errorMsg: null,
};

export function say(lines, after) { rt.dialog = { lines, idx: 0, after }; }
export function advanceDialog() {
  const d = rt.dialog;
  if (!d) return;
  d.idx++;
  if (d.idx >= d.lines.length) { rt.dialog = null; if (d.after) d.after(); }
}
export function openMenu(items, opts = {}) { rt.menuStack.push({ items, ...opts }); }
export function closeMenu() { rt.menuStack.pop(); }

// ---------- 图鉴工具 ----------
export function makeMon(sp, lvl) {
  const d = DEX_[sp], st = calcStats(sp, lvl);
  const moves = d.lvup.filter(m => m[0] <= lvl).map(m => m[1]).slice(-4);
  return {
    sp, id: d.id, lvl,
    hp: st.hp, maxhp: st.hp, atk: st.atk, def: st.def, spa: st.spa, spd: st.spd, spe: st.spe,
    xp: 0, moves: moves.map(m => ({ name: m, pp: MOVES_[m].pp })),
    ail: null, ailTurns: 0, stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  };
}
export function calcStats(sp, lvl) {
  const b = DEX_[sp].base;
  return {
    hp: Math.floor(b.hp * 2 * lvl / 100) + lvl + 10,
    atk: Math.floor(b.atk * lvl / 50) + 5,
    def: Math.floor(b.def * lvl / 50) + 5,
    spa: Math.floor(b.spa * lvl / 50) + 5,
    spd: Math.floor(b.spd * lvl / 50) + 5,
    spe: Math.floor(b.spe * lvl / 50) + 5,
  };
}
export const expNext = lvl => lvl * lvl * 4;
export function activeMon() { return G.party.find(m => m.hp > 0) || G.party[0]; }
export function aliveMons() { return G.party.filter(m => m.hp > 0); }

// 数据注入（main.js 在模块加载后调用）
let DEX_, MOVES_, TYPE_CHART_, TYPES_, ITEMS_, MART_STOCK_, MAPS_;
export function injectData({ DEX, MOVES, TYPE_CHART, TYPES, ITEMS, MART_STOCK, MAPS }) {
  DEX_ = DEX; MOVES_ = MOVES; TYPE_CHART_ = TYPE_CHART; TYPES_ = TYPES;
  ITEMS_ = ITEMS; MART_STOCK_ = MART_STOCK; MAPS_ = MAPS;
}
export const data = () => ({ DEX: DEX_, MOVES: MOVES_, TYPE_CHART: TYPE_CHART_, TYPES: TYPES_, ITEMS: ITEMS_, MART_STOCK: MART_STOCK_, MAPS: MAPS_ });
