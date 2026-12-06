const ITEMS = {
  '伤药': { kind: 'heal', heal: 20, price: 300, desc: '回复20HP' },
  '好伤药': { kind: 'heal', heal: 60, price: 700, desc: '回复60HP' },
  '全满药': { kind: 'heal', heal: 9999, price: 2500, desc: '完全回复HP' },
  '解毒药': { kind: 'cure', cure: 'PSN', price: 200, desc: '解除中毒' },
  '精灵球': { kind: 'ball', rate: 1.0, price: 200, desc: '用于捕捉野生宝可梦' },
  '超级球': { kind: 'ball', rate: 1.5, price: 600, desc: '捕捉倍率为1.5倍' },
  '高级球': { kind: 'ball', rate: 2.0, price: 1200, desc: '捕捉倍率为2倍' },
  '复苏草': { kind: 'revive', price: 2000, desc: '复活并回复一半HP' },
};

const MART_STOCK = {
  '绿荫市': ['伤药', '解毒药', '精灵球'],
  '湖畔市': ['伤药', '好伤药', '解毒药', '精灵球', '超级球', '复苏草'],
  '联盟': ['伤药', '好伤药', '全满药', '解毒药', '精灵球', '超级球', '高级球', '复苏草'],
};

window.GAME_DATA = window.GAME_DATA || {};
window.GAME_DATA.ITEMS = ITEMS; window.GAME_DATA.MART_STOCK = MART_STOCK;
