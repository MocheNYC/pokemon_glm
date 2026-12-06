const TYPES = ['一般', '火', '水', '草', '电', '冰', '格斗', '毒', '地面', '飞行', '超能力', '虫', '岩石', '幽灵', '龙', '恶', '钢'];

// 第三代倍率。外层是攻击属性，内层是防御属性，未列出的组合按 1 倍处理。
// https://bulbapedia.bulbagarden.net/wiki/Type_chart_data_structure_(Generation_III)
const TYPE_CHART = {
  '一般': { '岩石': 0.5, '幽灵': 0, '钢': 0.5 },
  '火': { '火': 0.5, '水': 0.5, '草': 2, '冰': 2, '虫': 2, '岩石': 0.5, '龙': 0.5, '钢': 2 },
  '水': { '火': 2, '水': 0.5, '草': 0.5, '地面': 2, '岩石': 2, '龙': 0.5 },
  '草': { '火': 0.5, '水': 2, '草': 0.5, '毒': 0.5, '地面': 2, '飞行': 0.5, '虫': 0.5, '岩石': 2, '龙': 0.5, '钢': 0.5 },
  '电': { '水': 2, '草': 0.5, '电': 0.5, '地面': 0, '飞行': 2, '龙': 0.5 },
  '冰': { '火': 0.5, '水': 0.5, '草': 2, '冰': 0.5, '地面': 2, '飞行': 2, '龙': 2, '钢': 0.5 },
  '格斗': { '一般': 2, '冰': 2, '毒': 0.5, '飞行': 0.5, '超能力': 0.5, '虫': 0.5, '岩石': 2, '幽灵': 0, '恶': 2, '钢': 2 },
  '毒': { '草': 2, '毒': 0.5, '地面': 0.5, '岩石': 0.5, '幽灵': 0.5, '钢': 0 },
  '地面': { '火': 2, '草': 0.5, '电': 2, '毒': 2, '飞行': 0, '虫': 0.5, '岩石': 2, '钢': 2 },
  '飞行': { '草': 2, '电': 0.5, '格斗': 2, '虫': 2, '岩石': 0.5, '钢': 0.5 },
  '超能力': { '格斗': 2, '毒': 2, '超能力': 0.5, '恶': 0, '钢': 0.5 },
  '虫': { '火': 0.5, '草': 2, '格斗': 0.5, '毒': 0.5, '飞行': 0.5, '超能力': 2, '幽灵': 0.5, '恶': 2, '钢': 0.5 },
  '岩石': { '火': 2, '冰': 2, '格斗': 0.5, '地面': 0.5, '飞行': 2, '虫': 2, '钢': 0.5 },
  '幽灵': { '一般': 0, '超能力': 2, '幽灵': 2, '恶': 0.5, '钢': 0.5 },
  '龙': { '龙': 2, '钢': 0.5 },
  '恶': { '格斗': 0.5, '超能力': 2, '幽灵': 2, '恶': 0.5, '钢': 0.5 },
  '钢': { '火': 0.5, '水': 0.5, '电': 0.5, '冰': 2, '岩石': 2, '钢': 0.5 },
};

const MOVES = {
  '拍击': { type: '一般', pow: 40, acc: 100, cat: '物理', pp: 35, pri: 0 },
  '撞击': { type: '一般', pow: 35, acc: 95, cat: '物理', pp: 35, pri: 0 },
  '抓': { type: '一般', pow: 40, acc: 100, cat: '物理', pp: 35, pri: 0 },
  '电光一闪': { type: '一般', pow: 40, acc: 100, cat: '物理', pp: 30, pri: 1 },
  '头锤': { type: '一般', pow: 70, acc: 100, cat: '物理', pp: 15, pri: 0 },
  '猛撞': { type: '一般', pow: 80, acc: 75, cat: '物理', pp: 20, pri: 0 },
  '泰山压顶': { type: '一般', pow: 85, acc: 100, cat: '物理', pp: 15, pri: 0, ail: { kind: 'PAR', chance: 30 } },
  '叫声': { type: '一般', pow: 0, acc: 100, cat: '变化', pp: 40, pri: 0, stat: 'atk', delta: -1, target: 'foe' },
  '成长': { type: '一般', pow: 0, acc: 100, cat: '变化', pp: 20, pri: 0, stat: 'atk', delta: 1 },
  '变硬': { type: '一般', pow: 0, acc: 100, cat: '变化', pp: 30, pri: 0, stat: 'def', delta: 1 },
  '瞌睡': { type: '一般', pow: 0, acc: 55, cat: '变化', pp: 10, pri: 0, ail: { kind: 'SLP', chance: 100 } },
  '刺耳声': { type: '一般', pow: 0, acc: 85, cat: '变化', pp: 40, pri: 0, stat: 'def', delta: -2, target: 'foe' },

  '火花': { type: '火', pow: 40, acc: 100, cat: '特殊', pp: 25, pri: 0, ail: { kind: 'BRN', chance: 10 } },
  '火焰轮': { type: '火', pow: 60, acc: 100, cat: '特殊', pp: 25, pri: 0, ail: { kind: 'BRN', chance: 10 } },
  '喷射火焰': { type: '火', pow: 95, acc: 100, cat: '特殊', pp: 15, pri: 0, ail: { kind: 'BRN', chance: 10 } },
  '大字爆炎': { type: '火', pow: 120, acc: 85, cat: '特殊', pp: 5, pri: 0, ail: { kind: 'BRN', chance: 10 } },

  '水枪': { type: '水', pow: 40, acc: 100, cat: '特殊', pp: 25, pri: 0 },
  '泡沫光线': { type: '水', pow: 65, acc: 100, cat: '特殊', pp: 20, pri: 0 },
  '冲浪': { type: '水', pow: 95, acc: 100, cat: '特殊', pp: 15, pri: 0 },
  '水炮': { type: '水', pow: 120, acc: 80, cat: '特殊', pp: 5, pri: 0 },

  '吸取': { type: '草', pow: 20, acc: 100, cat: '特殊', pp: 20, pri: 0 },
  '飞叶快刀': { type: '草', pow: 55, acc: 95, cat: '特殊', pp: 25, pri: 0 },
  '终极吸取': { type: '草', pow: 60, acc: 100, cat: '特殊', pp: 10, pri: 0 },
  '叶刃': { type: '草', pow: 70, acc: 100, cat: '特殊', pp: 15, pri: 0 },
  '睡粉': { type: '草', pow: 0, acc: 75, cat: '变化', pp: 15, pri: 0, ail: { kind: 'SLP', chance: 100 } },

  '电击': { type: '电', pow: 40, acc: 100, cat: '特殊', pp: 30, pri: 0, ail: { kind: 'PAR', chance: 10 } },
  '电光': { type: '电', pow: 65, acc: 100, cat: '特殊', pp: 20, pri: 0, ail: { kind: 'PAR', chance: 30 } },
  '十万伏特': { type: '电', pow: 95, acc: 100, cat: '特殊', pp: 15, pri: 0, ail: { kind: 'PAR', chance: 10 } },
  '电磁波': { type: '电', pow: 0, acc: 100, cat: '变化', pp: 20, pri: 0, ail: { kind: 'PAR', chance: 100 } },

  '细雪': { type: '冰', pow: 40, acc: 100, cat: '特殊', pp: 25, pri: 0, ail: { kind: 'FRZ', chance: 10 } },
  '冰冻之风': { type: '冰', pow: 55, acc: 95, cat: '特殊', pp: 15, pri: 0 },
  '冰冻光束': { type: '冰', pow: 95, acc: 100, cat: '特殊', pp: 10, pri: 0, ail: { kind: 'FRZ', chance: 10 } },

  '碎岩': { type: '格斗', pow: 20, acc: 100, cat: '物理', pp: 15, pri: 0 },
  '二连踢': { type: '格斗', pow: 60, acc: 100, cat: '物理', pp: 30, pri: 0 },
  '劈瓦': { type: '格斗', pow: 75, acc: 100, cat: '物理', pp: 15, pri: 0 },

  '毒针': { type: '毒', pow: 15, acc: 100, cat: '物理', pp: 35, pri: 0, ail: { kind: 'PSN', chance: 30 } },
  '溶解液': { type: '毒', pow: 40, acc: 100, cat: '物理', pp: 30, pri: 0 },
  '污泥炸弹': { type: '毒', pow: 90, acc: 100, cat: '物理', pp: 10, pri: 0, ail: { kind: 'PSN', chance: 30 } },
  '毒粉': { type: '毒', pow: 0, acc: 75, cat: '变化', pp: 35, pri: 0, ail: { kind: 'PSN', chance: 100 } },

  '掷泥': { type: '地面', pow: 20, acc: 100, cat: '物理', pp: 10, pri: 0 },
  '泥巴射击': { type: '地面', pow: 55, acc: 95, cat: '物理', pp: 15, pri: 0 },
  '地震': { type: '地面', pow: 100, acc: 100, cat: '物理', pp: 10, pri: 0 },

  '啄': { type: '飞行', pow: 35, acc: 100, cat: '物理', pp: 35, pri: 0 },
  '起风': { type: '飞行', pow: 40, acc: 100, cat: '物理', pp: 35, pri: 0 },
  '翅膀攻击': { type: '飞行', pow: 60, acc: 100, cat: '物理', pp: 35, pri: 0 },
  '燕返': { type: '飞行', pow: 60, acc: 100, cat: '物理', pp: 20, pri: 0 },

  '念力': { type: '超能力', pow: 50, acc: 100, cat: '特殊', pp: 25, pri: 0 },
  '幻象光线': { type: '超能力', pow: 65, acc: 100, cat: '特殊', pp: 20, pri: 0 },
  '精神强念': { type: '超能力', pow: 90, acc: 100, cat: '特殊', pp: 10, pri: 0 },
  '冥想': { type: '超能力', pow: 0, acc: 100, cat: '变化', pp: 20, pri: 0, stat: 'spa', delta: 1 },
  '高速移动': { type: '超能力', pow: 0, acc: 100, cat: '变化', pp: 30, pri: 0, stat: 'spe', delta: 2 },

  '连斩': { type: '虫', pow: 20, acc: 95, cat: '物理', pp: 20, pri: 0 },
  '双针': { type: '虫', pow: 50, acc: 100, cat: '物理', pp: 20, pri: 0, ail: { kind: 'PSN', chance: 20 } },
  '银色旋风': { type: '虫', pow: 60, acc: 100, cat: '物理', pp: 5, pri: 0 },

  '落石': { type: '岩石', pow: 50, acc: 90, cat: '物理', pp: 15, pri: 0 },
  '岩石封锁': { type: '岩石', pow: 50, acc: 80, cat: '物理', pp: 10, pri: 0 },
  '岩崩': { type: '岩石', pow: 75, acc: 90, cat: '物理', pp: 10, pri: 0 },

  '舌舔': { type: '幽灵', pow: 20, acc: 100, cat: '物理', pp: 30, pri: 0, ail: { kind: 'PAR', chance: 30 } },
  '惊吓': { type: '幽灵', pow: 30, acc: 100, cat: '物理', pp: 15, pri: 0 },
  '暗影拳': { type: '幽灵', pow: 60, acc: 100, cat: '物理', pp: 20, pri: 0 },
  '暗影球': { type: '幽灵', pow: 80, acc: 100, cat: '物理', pp: 15, pri: 0 },

  '龙卷风': { type: '龙', pow: 40, acc: 100, cat: '特殊', pp: 20, pri: 0 },
  '龙息': { type: '龙', pow: 60, acc: 100, cat: '特殊', pp: 20, pri: 0, ail: { kind: 'PAR', chance: 30 } },
  '龙爪': { type: '龙', pow: 80, acc: 100, cat: '特殊', pp: 15, pri: 0 },

  '追打': { type: '恶', pow: 40, acc: 100, cat: '特殊', pp: 20, pri: 0 },
  '咬住': { type: '恶', pow: 60, acc: 100, cat: '特殊', pp: 25, pri: 0 },
  '咬碎': { type: '恶', pow: 80, acc: 100, cat: '特殊', pp: 15, pri: 0 },

  '金属爪': { type: '钢', pow: 50, acc: 95, cat: '物理', pp: 35, pri: 0 },
  '钢翼': { type: '钢', pow: 70, acc: 90, cat: '物理', pp: 25, pri: 0 },
  '铁尾': { type: '钢', pow: 100, acc: 75, cat: '物理', pp: 15, pri: 0 },
};

// 种族值与捕捉率参照第三代数据，catchRate 的量表为 1–255。
// https://github.com/pret/pokeemerald/blob/master/src/data/pokemon/species_info.h
const DEX = {
  '木守宫': {
    id: 252, types: ['草'], base: { hp: 40, atk: 45, def: 35, spa: 65, spd: 55, spe: 70 },
    lvup: [[1, '拍击'], [1, '瞌睡'], [5, '吸取'], [7, '追打'], [11, '电光一闪'], [14, '飞叶快刀']],
    evo: { to: '森林蜥蜴', lvl: 16 }, baseExp: 65, catchRate: 45,
  },
  '森林蜥蜴': {
    id: 253, types: ['草'], base: { hp: 50, atk: 65, def: 45, spa: 85, spd: 65, spe: 95 },
    lvup: [[1, '拍击'], [5, '吸取'], [7, '追打'], [11, '电光一闪'], [14, '飞叶快刀'], [20, '连斩'], [25, '叶刃'], [31, '高速移动']],
    evo: { to: '蜥蜴王', lvl: 36 }, baseExp: 141, catchRate: 45,
  },
  '蜥蜴王': {
    id: 254, types: ['草'], base: { hp: 70, atk: 85, def: 65, spa: 105, spd: 85, spe: 120 },
    lvup: [[1, '拍击'], [7, '追打'], [14, '飞叶快刀'], [20, '连斩'], [25, '叶刃'], [31, '高速移动'], [38, '终极吸取'], [44, '龙爪']],
    evo: null, baseExp: 208, catchRate: 45,
  },
  '火稚鸡': {
    id: 255, types: ['火'], base: { hp: 45, atk: 60, def: 40, spa: 70, spd: 50, spe: 45 },
    lvup: [[1, '抓'], [1, '叫声'], [5, '火花'], [9, '啄'], [13, '电光一闪']],
    evo: { to: '力壮鸡', lvl: 16 }, baseExp: 65, catchRate: 45,
  },
  '力壮鸡': {
    id: 256, types: ['火', '格斗'], base: { hp: 60, atk: 85, def: 60, spa: 85, spd: 60, spe: 55 },
    lvup: [[1, '抓'], [5, '火花'], [9, '啄'], [13, '电光一闪'], [16, '二连踢'], [22, '火焰轮'], [30, '劈瓦']],
    evo: { to: '火焰鸡', lvl: 36 }, baseExp: 142, catchRate: 45,
  },
  '火焰鸡': {
    id: 257, types: ['火', '格斗'], base: { hp: 80, atk: 120, def: 70, spa: 110, spd: 70, spe: 80 },
    lvup: [[1, '抓'], [5, '火花'], [13, '电光一闪'], [16, '二连踢'], [22, '火焰轮'], [30, '劈瓦'], [36, '喷射火焰'], [42, '岩崩'], [48, '大字爆炎']],
    evo: null, baseExp: 209, catchRate: 45,
  },
  '水跃鱼': {
    id: 258, types: ['水'], base: { hp: 50, atk: 70, def: 50, spa: 50, spd: 50, spe: 40 },
    lvup: [[1, '撞击'], [1, '叫声'], [5, '水枪'], [9, '掷泥'], [13, '头锤']],
    evo: { to: '沼跃鱼', lvl: 16 }, baseExp: 65, catchRate: 45,
  },
  '沼跃鱼': {
    id: 259, types: ['水', '地面'], base: { hp: 70, atk: 85, def: 70, spa: 60, spd: 70, spe: 50 },
    lvup: [[1, '撞击'], [5, '水枪'], [9, '掷泥'], [13, '头锤'], [16, '泥巴射击'], [23, '泡沫光线'], [31, '岩石封锁']],
    evo: { to: '巨沼怪', lvl: 36 }, baseExp: 143, catchRate: 45,
  },
  '巨沼怪': {
    id: 260, types: ['水', '地面'], base: { hp: 100, atk: 110, def: 90, spa: 85, spd: 90, spe: 60 },
    lvup: [[1, '撞击'], [5, '水枪'], [16, '泥巴射击'], [23, '泡沫光线'], [31, '岩石封锁'], [36, '冲浪'], [42, '地震'], [48, '冰冻光束']],
    evo: null, baseExp: 210, catchRate: 45,
  },

  // 土狼犬、大狼犬使用项目规格分配的编号。
  '土狼犬': {
    id: 263, types: ['恶'], base: { hp: 35, atk: 55, def: 35, spa: 30, spd: 30, spe: 35 },
    lvup: [[1, '撞击'], [5, '叫声'], [8, '追打'], [13, '咬住'], [16, '刺耳声']],
    evo: { to: '大狼犬', lvl: 18 }, baseExp: 55, catchRate: 255,
  },
  '大狼犬': {
    id: 264, types: ['恶'], base: { hp: 70, atk: 90, def: 70, spa: 60, spd: 60, spe: 70 },
    lvup: [[1, '撞击'], [8, '追打'], [13, '咬住'], [16, '刺耳声'], [23, '头锤'], [31, '咬碎'], [38, '猛撞']],
    evo: null, baseExp: 128, catchRate: 127,
  },
  '绿毛虫': {
    id: 10, types: ['虫'], base: { hp: 45, atk: 30, def: 35, spa: 20, spd: 20, spe: 45 },
    lvup: [[1, '撞击'], [4, '连斩'], [9, '变硬']],
    evo: { to: '铁甲蛹', lvl: 16 }, baseExp: 53, catchRate: 255,
  },
  '铁甲蛹': {
    id: 11, types: ['虫'], base: { hp: 50, atk: 20, def: 55, spa: 25, spd: 25, spe: 30 },
    lvup: [[1, '撞击'], [1, '变硬'], [9, '连斩'], [20, '头锤']],
    evo: { to: '巴大蝶', lvl: 36 }, baseExp: 72, catchRate: 120,
  },
  '巴大蝶': {
    id: 12, types: ['虫', '飞行'], base: { hp: 60, atk: 45, def: 50, spa: 80, spd: 80, spe: 70 },
    lvup: [[1, '起风'], [10, '念力'], [14, '毒粉'], [17, '睡粉'], [26, '幻象光线'], [32, '银色旋风'], [40, '精神强念']],
    evo: null, baseExp: 160, catchRate: 45,
  },
  '独角虫': {
    id: 13, types: ['虫', '毒'], base: { hp: 40, atk: 35, def: 30, spa: 20, spd: 20, spe: 50 },
    lvup: [[1, '毒针'], [4, '连斩'], [9, '变硬']],
    evo: { to: '铁壳蛹', lvl: 16 }, baseExp: 52, catchRate: 255,
  },
  '铁壳蛹': {
    id: 14, types: ['虫', '毒'], base: { hp: 45, atk: 25, def: 50, spa: 25, spd: 25, spe: 35 },
    lvup: [[1, '毒针'], [1, '变硬'], [9, '连斩'], [20, '溶解液']],
    evo: { to: '大针蜂', lvl: 36 }, baseExp: 71, catchRate: 120,
  },
  '大针蜂': {
    id: 15, types: ['虫', '毒'], base: { hp: 65, atk: 80, def: 40, spa: 45, spd: 80, spe: 75 },
    lvup: [[1, '毒针'], [9, '连斩'], [15, '双针'], [23, '溶解液'], [29, '高速移动'], [35, '燕返'], [41, '污泥炸弹']],
    evo: null, baseExp: 159, catchRate: 45,
  },
  '波波': {
    id: 16, types: ['一般', '飞行'], base: { hp: 40, atk: 45, def: 40, spa: 35, spd: 35, spe: 56 },
    lvup: [[1, '撞击'], [5, '起风'], [9, '电光一闪'], [13, '翅膀攻击']],
    evo: { to: '比比鸟', lvl: 16 }, baseExp: 55, catchRate: 255,
  },
  '比比鸟': {
    id: 17, types: ['一般', '飞行'], base: { hp: 63, atk: 60, def: 55, spa: 50, spd: 50, spe: 71 },
    lvup: [[1, '撞击'], [5, '起风'], [9, '电光一闪'], [13, '翅膀攻击'], [21, '高速移动'], [28, '燕返']],
    evo: { to: '大比鸟', lvl: 36 }, baseExp: 113, catchRate: 120,
  },
  '大比鸟': {
    id: 18, types: ['一般', '飞行'], base: { hp: 83, atk: 80, def: 75, spa: 70, spd: 70, spe: 91 },
    lvup: [[1, '起风'], [9, '电光一闪'], [13, '翅膀攻击'], [21, '高速移动'], [28, '燕返'], [36, '钢翼'], [42, '猛撞']],
    evo: null, baseExp: 172, catchRate: 45,
  },
  '小拉达': {
    id: 19, types: ['一般'], base: { hp: 30, atk: 56, def: 35, spa: 25, spd: 35, spe: 72 },
    lvup: [[1, '撞击'], [4, '电光一闪'], [8, '咬住'], [13, '头锤'], [17, '追打']],
    evo: { to: '拉达', lvl: 20 }, baseExp: 57, catchRate: 255,
  },
  '拉达': {
    id: 20, types: ['一般'], base: { hp: 55, atk: 81, def: 60, spa: 50, spd: 70, spe: 97 },
    lvup: [[1, '撞击'], [4, '电光一闪'], [8, '咬住'], [13, '头锤'], [17, '追打'], [24, '刺耳声'], [30, '咬碎'], [38, '猛撞']],
    evo: null, baseExp: 116, catchRate: 127,
  },
  '皮卡丘': {
    id: 25, types: ['电'], base: { hp: 35, atk: 55, def: 30, spa: 50, spd: 40, spe: 90 },
    lvup: [[1, '电击'], [1, '叫声'], [6, '电磁波'], [9, '电光一闪'], [16, '电光'], [23, '十万伏特']],
    evo: { to: '雷丘', lvl: 26 }, baseExp: 82, catchRate: 190,
  },
  '雷丘': {
    id: 26, types: ['电'], base: { hp: 60, atk: 90, def: 55, spa: 90, spd: 80, spe: 100 },
    lvup: [[1, '电击'], [6, '电磁波'], [9, '电光一闪'], [16, '电光'], [23, '十万伏特'], [31, '劈瓦'], [38, '铁尾']],
    evo: null, baseExp: 122, catchRate: 75,
  },

  '超音蝠': {
    id: 41, types: ['毒', '飞行'], base: { hp: 40, atk: 45, def: 35, spa: 30, spd: 40, spe: 55 },
    lvup: [[1, '惊吓'], [5, '毒针'], [9, '咬住'], [13, '翅膀攻击'], [18, '刺耳声']],
    evo: { to: '大嘴蝠', lvl: 22 }, baseExp: 54, catchRate: 255,
  },
  '大嘴蝠': {
    id: 42, types: ['毒', '飞行'], base: { hp: 75, atk: 80, def: 70, spa: 65, spd: 75, spe: 90 },
    lvup: [[1, '惊吓'], [5, '毒针'], [9, '咬住'], [13, '翅膀攻击'], [18, '刺耳声'], [25, '溶解液'], [31, '燕返'], [38, '污泥炸弹']],
    evo: null, baseExp: 171, catchRate: 90,
  },
  '小拳石': {
    id: 74, types: ['岩石', '地面'], base: { hp: 40, atk: 80, def: 100, spa: 30, spd: 30, spe: 20 },
    lvup: [[1, '撞击'], [4, '变硬'], [6, '碎岩'], [8, '落石'], [12, '掷泥'], [15, '岩石封锁']],
    evo: { to: '隆隆石', lvl: 16 }, baseExp: 86, catchRate: 255,
  },
  '隆隆石': {
    id: 75, types: ['岩石', '地面'], base: { hp: 55, atk: 95, def: 115, spa: 45, spd: 45, spe: 35 },
    lvup: [[1, '撞击'], [4, '变硬'], [8, '落石'], [12, '掷泥'], [15, '岩石封锁'], [22, '泥巴射击'], [28, '岩崩']],
    evo: { to: '隆隆岩', lvl: 36 }, baseExp: 134, catchRate: 120,
  },
  '隆隆岩': {
    id: 76, types: ['岩石', '地面'], base: { hp: 80, atk: 110, def: 130, spa: 55, spd: 65, spe: 45 },
    lvup: [[1, '落石'], [4, '变硬'], [15, '岩石封锁'], [22, '泥巴射击'], [28, '岩崩'], [36, '地震'], [43, '泰山压顶']],
    evo: null, baseExp: 177, catchRate: 45,
  },
  '鬼斯': {
    id: 92, types: ['幽灵', '毒'], base: { hp: 30, atk: 35, def: 30, spa: 100, spd: 35, spe: 80 },
    lvup: [[1, '舌舔'], [4, '惊吓'], [7, '瞌睡'], [11, '溶解液'], [15, '毒粉']],
    evo: { to: '鬼斯通', lvl: 16 }, baseExp: 95, catchRate: 190,
  },
  '鬼斯通': {
    id: 93, types: ['幽灵', '毒'], base: { hp: 45, atk: 50, def: 45, spa: 115, spd: 55, spe: 95 },
    lvup: [[1, '舌舔'], [4, '惊吓'], [7, '瞌睡'], [11, '溶解液'], [16, '暗影拳'], [23, '幻象光线'], [31, '暗影球']],
    evo: { to: '耿鬼', lvl: 36 }, baseExp: 126, catchRate: 90,
  },
  '耿鬼': {
    id: 94, types: ['幽灵', '毒'], base: { hp: 60, atk: 65, def: 60, spa: 130, spd: 75, spe: 110 },
    lvup: [[1, '惊吓'], [7, '瞌睡'], [16, '暗影拳'], [23, '幻象光线'], [31, '暗影球'], [36, '污泥炸弹'], [43, '精神强念']],
    evo: null, baseExp: 190, catchRate: 45,
  },
  '小磁怪': {
    id: 81, types: ['电', '钢'], base: { hp: 25, atk: 35, def: 70, spa: 95, spd: 55, spe: 45 },
    lvup: [[1, '撞击'], [6, '电击'], [10, '电磁波'], [15, '金属爪'], [21, '电光'], [26, '刺耳声']],
    evo: { to: '三合一磁怪', lvl: 30 }, baseExp: 89, catchRate: 190,
  },
  '三合一磁怪': {
    id: 82, types: ['电', '钢'], base: { hp: 50, atk: 60, def: 95, spa: 120, spd: 70, spe: 70 },
    lvup: [[1, '电击'], [10, '电磁波'], [15, '金属爪'], [21, '电光'], [26, '刺耳声'], [33, '十万伏特'], [39, '铁尾']],
    evo: null, baseExp: 161, catchRate: 60,
  },

  '鲤鱼王': {
    id: 129, types: ['水'], base: { hp: 20, atk: 10, def: 55, spa: 15, spd: 20, spe: 80 },
    lvup: [[1, '撞击'], [15, '猛撞']],
    evo: { to: '暴鲤龙', lvl: 20 }, baseExp: 30, catchRate: 255,
  },
  '暴鲤龙': {
    id: 130, types: ['水', '飞行'], base: { hp: 95, atk: 125, def: 79, spa: 60, spd: 100, spe: 81 },
    lvup: [[1, '撞击'], [15, '咬住'], [20, '龙卷风'], [25, '猛撞'], [30, '冲浪'], [37, '咬碎'], [42, '水炮']],
    evo: null, baseExp: 214, catchRate: 45,
  },
  '拉普拉斯': {
    id: 131, types: ['水', '冰'], base: { hp: 130, atk: 85, def: 80, spa: 85, spd: 95, spe: 60 },
    lvup: [[1, '水枪'], [1, '细雪'], [10, '瞌睡'], [15, '泡沫光线'], [22, '冰冻之风'], [30, '泰山压顶'], [36, '冰冻光束'], [44, '水炮']],
    evo: null, baseExp: 219, catchRate: 45,
  },
  '莲叶童子': {
    id: 270, types: ['水', '草'], base: { hp: 40, atk: 30, def: 30, spa: 40, spd: 50, spe: 30 },
    lvup: [[1, '惊吓'], [4, '吸取'], [7, '成长'], [10, '水枪'], [14, '飞叶快刀']],
    evo: { to: '莲叶娃', lvl: 16 }, baseExp: 74, catchRate: 255,
  },
  '莲叶娃': {
    id: 271, types: ['水', '草'], base: { hp: 60, atk: 50, def: 50, spa: 60, spd: 70, spe: 50 },
    lvup: [[1, '惊吓'], [4, '吸取'], [7, '成长'], [10, '水枪'], [14, '飞叶快刀'], [20, '泡沫光线'], [28, '终极吸取']],
    evo: { to: '莲帽儿', lvl: 36 }, baseExp: 141, catchRate: 120,
  },
  '莲帽儿': {
    id: 272, types: ['水', '草'], base: { hp: 80, atk: 70, def: 70, spa: 90, spd: 100, spe: 70 },
    lvup: [[1, '吸取'], [7, '成长'], [14, '飞叶快刀'], [20, '泡沫光线'], [28, '终极吸取'], [36, '冲浪'], [43, '冰冻光束']],
    evo: null, baseExp: 181, catchRate: 45,
  },
  '长翅鸥': {
    id: 278, types: ['水', '飞行'], base: { hp: 40, atk: 30, def: 30, spa: 55, spd: 30, spe: 85 },
    lvup: [[1, '水枪'], [1, '叫声'], [5, '起风'], [9, '电光一闪'], [13, '翅膀攻击'], [19, '泡沫光线']],
    evo: { to: '大嘴鸥', lvl: 25 }, baseExp: 64, catchRate: 190,
  },
  '大嘴鸥': {
    id: 279, types: ['水', '飞行'], base: { hp: 60, atk: 50, def: 100, spa: 85, spd: 70, spe: 65 },
    lvup: [[1, '水枪'], [5, '起风'], [13, '翅膀攻击'], [19, '泡沫光线'], [26, '钢翼'], [33, '冲浪'], [40, '水炮']],
    evo: null, baseExp: 164, catchRate: 45,
  },

  '傲骨燕': {
    id: 276, types: ['一般', '飞行'], base: { hp: 40, atk: 55, def: 30, spa: 30, spd: 30, spe: 85 },
    lvup: [[1, '啄'], [1, '叫声'], [5, '电光一闪'], [10, '翅膀攻击'], [16, '高速移动']],
    evo: { to: '大王燕', lvl: 22 }, baseExp: 59, catchRate: 200,
  },
  '大王燕': {
    id: 277, types: ['一般', '飞行'], base: { hp: 60, atk: 85, def: 60, spa: 50, spd: 50, spe: 125 },
    lvup: [[1, '啄'], [5, '电光一闪'], [10, '翅膀攻击'], [16, '高速移动'], [22, '燕返'], [29, '钢翼'], [36, '猛撞']],
    evo: null, baseExp: 162, catchRate: 45,
  },
  '拉鲁拉丝': {
    id: 280, types: ['超能力'], base: { hp: 28, atk: 25, def: 25, spa: 45, spd: 35, spe: 40 },
    lvup: [[1, '念力'], [1, '叫声'], [8, '瞌睡'], [12, '冥想'], [15, '幻象光线']],
    evo: { to: '奇鲁莉安', lvl: 16 }, baseExp: 70, catchRate: 235,
  },
  '奇鲁莉安': {
    id: 281, types: ['超能力'], base: { hp: 38, atk: 35, def: 35, spa: 65, spd: 55, spe: 50 },
    lvup: [[1, '念力'], [8, '瞌睡'], [12, '冥想'], [15, '幻象光线'], [22, '电磁波'], [30, '精神强念']],
    evo: { to: '沙奈朵', lvl: 36 }, baseExp: 140, catchRate: 120,
  },
  '沙奈朵': {
    id: 282, types: ['超能力'], base: { hp: 68, atk: 65, def: 65, spa: 125, spd: 115, spe: 80 },
    lvup: [[1, '念力'], [12, '冥想'], [15, '幻象光线'], [22, '电磁波'], [30, '精神强念'], [37, '暗影球'], [43, '十万伏特']],
    evo: null, baseExp: 208, catchRate: 45,
  },
  '落雷兽': {
    id: 309, types: ['电'], base: { hp: 40, atk: 45, def: 40, spa: 65, spd: 40, spe: 65 },
    lvup: [[1, '撞击'], [4, '电击'], [8, '电磁波'], [12, '电光一闪'], [17, '电光'], [23, '咬住']],
    evo: { to: '雷兽', lvl: 26 }, baseExp: 104, catchRate: 120,
  },
  '雷兽': {
    id: 310, types: ['电'], base: { hp: 70, atk: 75, def: 60, spa: 105, spd: 60, spe: 105 },
    lvup: [[1, '电击'], [8, '电磁波'], [12, '电光一闪'], [17, '电光'], [23, '咬住'], [29, '十万伏特'], [36, '喷射火焰']],
    evo: null, baseExp: 168, catchRate: 45,
  },
  '宝贝龙': {
    id: 371, types: ['龙'], base: { hp: 45, atk: 75, def: 60, spa: 40, spd: 30, spe: 50 },
    lvup: [[1, '咬住'], [5, '叫声'], [10, '头锤'], [15, '龙息'], [22, '火花'], [30, '龙爪']],
    evo: { to: '甲壳龙', lvl: 16 }, baseExp: 89, catchRate: 45,
  },
  '甲壳龙': {
    id: 372, types: ['龙'], base: { hp: 65, atk: 95, def: 100, spa: 60, spd: 50, spe: 50 },
    lvup: [[1, '咬住'], [8, '变硬'], [10, '头锤'], [15, '龙息'], [22, '火花'], [28, '咬碎'], [33, '龙爪']],
    evo: { to: '暴飞龙', lvl: 36 }, baseExp: 144, catchRate: 45,
  },
  '暴飞龙': {
    id: 373, types: ['龙', '飞行'], base: { hp: 95, atk: 135, def: 80, spa: 110, spd: 80, spe: 100 },
    lvup: [[1, '咬住'], [10, '头锤'], [15, '龙息'], [28, '咬碎'], [33, '龙爪'], [36, '翅膀攻击'], [42, '喷射火焰'], [46, '地震']],
    evo: null, baseExp: 218, catchRate: 45,
  },
  '伊布': {
    id: 133, types: ['一般'], base: { hp: 55, atk: 55, def: 50, spa: 45, spd: 65, spe: 55 },
    lvup: [[1, '撞击'], [1, '叫声'], [8, '电光一闪'], [14, '咬住'], [22, '头锤'], [32, '猛撞']],
    evo: null, baseExp: 92, catchRate: 45,
  },
  '水伊布': {
    id: 134, types: ['水'], base: { hp: 130, atk: 65, def: 60, spa: 110, spd: 95, spe: 65 },
    lvup: [[1, '水枪'], [8, '电光一闪'], [14, '咬住'], [20, '泡沫光线'], [28, '冰冻之风'], [35, '冲浪'], [42, '冰冻光束'], [48, '水炮']],
    evo: null, baseExp: 196, catchRate: 45,
  },
  '雷伊布': {
    id: 135, types: ['电'], base: { hp: 65, atk: 65, def: 60, spa: 110, spd: 95, spe: 130 },
    lvup: [[1, '电击'], [8, '电光一闪'], [14, '二连踢'], [20, '电磁波'], [26, '电光'], [33, '高速移动'], [38, '十万伏特']],
    evo: null, baseExp: 197, catchRate: 45,
  },
  '火伊布': {
    id: 136, types: ['火'], base: { hp: 65, atk: 130, def: 60, spa: 95, spd: 110, spe: 65 },
    lvup: [[1, '火花'], [8, '电光一闪'], [14, '咬住'], [21, '火焰轮'], [28, '铁尾'], [35, '喷射火焰'], [42, '大字爆炎']],
    evo: null, baseExp: 198, catchRate: 45,
  },
  '卡比兽': {
    id: 143, types: ['一般'], base: { hp: 160, atk: 110, def: 65, spa: 65, spd: 110, spe: 30 },
    lvup: [[1, '撞击'], [6, '瞌睡'], [12, '头锤'], [18, '变硬'], [25, '泰山压顶'], [32, '劈瓦'], [39, '咬碎'], [45, '地震']],
    evo: null, baseExp: 154, catchRate: 25,
  },
  '盖欧卡': {
    id: 382, types: ['水'], base: { hp: 100, atk: 100, def: 90, spa: 150, spd: 140, spe: 90 },
    lvup: [[1, '水枪'], [12, '泡沫光线'], [20, '冥想'], [30, '冰冻光束'], [38, '冲浪'], [46, '水炮'], [55, '十万伏特']],
    evo: null, baseExp: 218, catchRate: 5,
  },
  '固拉多': {
    id: 383, types: ['地面'], base: { hp: 100, atk: 150, def: 140, spa: 100, spd: 90, spe: 90 },
    lvup: [[1, '掷泥'], [12, '泥巴射击'], [20, '岩崩'], [30, '喷射火焰'], [38, '地震'], [46, '大字爆炎'], [55, '铁尾']],
    evo: null, baseExp: 218, catchRate: 5,
  },
  '裂空座': {
    id: 384, types: ['龙', '飞行'], base: { hp: 105, atk: 150, def: 90, spa: 150, spd: 90, spe: 95 },
    lvup: [[1, '龙卷风'], [12, '翅膀攻击'], [20, '龙息'], [30, '咬碎'], [38, '燕返'], [46, '龙爪'], [55, '喷射火焰']],
    evo: null, baseExp: 220, catchRate: 3,
  },
};

// 暴露给 ES Module 引擎
window.GAME_DATA = window.GAME_DATA || {};
window.GAME_DATA.DEX = DEX; window.GAME_DATA.MOVES = MOVES;
window.GAME_DATA.TYPE_CHART = TYPE_CHART; window.GAME_DATA.TYPES = TYPES;
