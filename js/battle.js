// ==================== 战斗层 ====================
import { G, rt, clamp, ri, say, makeMon, calcStats, expNext, activeMon, aliveMons, data } from './core.js';
import { saveGame } from './world.js';

export const TYPE_COLOR = { '一般': '#a8a878', '火': '#f08030', '水': '#6890f0', '草': '#78c850', '电': '#f8d030', '冰': '#98d8d8', '格斗': '#c03028', '毒': '#a040a0', '地面': '#e0c068', '飞行': '#a890f0', '超能力': '#f85888', '虫': '#a8b820', '岩石': '#b8a038', '幽灵': '#705898', '龙': '#7038f8', '恶': '#705848', '钢': '#b8b8d0' };
const STAGE_MULT = [0.25, 0.28, 1 / 3, 0.4, 0.5, 2 / 3, 1, 1.5, 2, 2.5, 3, 3.5, 4];
const smult = s => STAGE_MULT[clamp(s, -6, 6) + 6];

export function startWildBattle(sp, lvl) {
  const foe = makeMon(sp, lvl);
  rt.battle = { kind: 'wild', foe, trainerNpc: null, foes: [foe], foeIdx: 0, phase: 'main', queue: [], afterQueue: [], animT: 0, shake: 0, result: null };
  G.scene = 'battle';
  bpush(`野生的 ${sp} 出现了！（Lv${lvl}）`);
  hooks.playCry(foe.id);
}
export function startTrainerBattle(n) {
  const party = n.party.map(([sp, lvl]) => makeMon(sp, lvl));
  rt.battle = { kind: 'trainer', trainerNpc: n, foes: party, foeIdx: 0, phase: 'main', queue: [], afterQueue: [], animT: 0, shake: 0, result: null };
  rt.battle.foe = party[0];
  G.scene = 'battle';
  bpush(`${n.name} 发起了对战！`);
  bpush(`${n.name} 派出了 ${rt.battle.foe.sp}（Lv${rt.battle.foe.lvl}）！`);
  hooks.playCry(rt.battle.foe.id);
}
export const B = () => rt.battle;
function bpush(t) { rt.battle.queue.push(t); }
function bthen(fn) { rt.battle.afterQueue.push(fn); }
export function advanceBattle() {
  const b = rt.battle;
  if (!b) return;
  // 先播消息
  if (b.queue.length) { b.queue.shift(); }
  else if (b.afterQueue.length) {
    // 消息空则执行回调；回调抛错不中断链条
    const f = b.afterQueue.shift();
    try { f(); } catch (e) { console.error('[battle cb error]', e); }
  }
  // 收尾标志挂起且队列/回调都清空 → 立即收尾
  if (b.endPending && !b.queue.length && !b.afterQueue.length) { finishBattle(); return; }
  // 全空但 phase 卡在非交互态 → 回主菜单（自愈）
  if (!b.queue.length && !b.afterQueue.length && !['main', 'moves', 'bag', 'party', 'forced-switch', 'over'].includes(b.phase)) {
    b.phase = 'main';
  }
}
export function tapAdvance() {
  const b = rt.battle;
  if (!b) return;
  advanceBattle();
}

// hooks: {playCry, sfx, onHallOfFame}
let hooks = { playCry: () => {}, sfx: () => {}, onHallOfFame: () => {} };
export function setBattleHooks(h) { hooks = { ...hooks, ...h }; }

function typeEff(atkType, defTypes) {
  let e = 1;
  for (const dt of defTypes) { const m = (data().TYPE_CHART[atkType] || {})[dt]; if (m !== undefined) e *= m; }
  return e;
}
function chooseMoveAI(foe) {
  const usable = foe.moves.filter(m => m.pp > 0);
  if (!usable.length) {
    if (!data().MOVES['挣扎']) data().MOVES['挣扎'] = { type: '一般', pow: 40, acc: 100, cat: '物理', pp: 99, pri: 0 };
    return { name: '挣扎', pp: 99 };
  }
  let best = usable[0], bestScore = -1;
  for (const mv of usable) {
    const M = data().MOVES[mv.name];
    let score = M.cat === '变化' ? 0.5 : (M.pow || 1) * typeEff(M.type, data().DEX[activeMon().sp].types) * (0.8 + Math.random() * 0.4);
    if (score > bestScore) { bestScore = score; best = mv; }
  }
  return best;
}
function effAtk(mon, physical) {
  let v = physical ? mon.atk * smult(mon.stages.atk) : mon.spa * smult(mon.stages.spa);
  if (mon.ail === 'BRN' && physical) v *= 0.5;
  return v;
}
function effDef(mon, physical) {
  return physical ? mon.def * smult(mon.stages.def) : mon.spd * smult(mon.stages.spd);
}
function dealDamage(attacker, defender, moveName, isPlayerAttacker) {
  const M = data().MOVES[moveName];
  const who = isPlayerAttacker ? attacker.sp : '敌方的' + attacker.sp;
  bpush(`${who} 使用了 ${moveName}！`);
  bthen(() => {
    if (Math.random() * 100 >= M.acc) { bpush('但是没有命中……'); bthen(afterMove); return; }
    if (M.cat === '变化') { applyStatMove(attacker, defender, M, isPlayerAttacker); bthen(afterMove); return; }
    const physical = M.cat === '物理';
    const e = typeEff(M.type, data().DEX[defender.sp].types);
    if (e === 0) { bpush('对敌人没有效果……'); bthen(afterMove); return; }
    const stab = data().DEX[attacker.sp].types.includes(M.type) ? 1.5 : 1;
    const crit = Math.random() < 0.0625 ? 2 : 1;
    let dmg = Math.max(1, Math.floor(
      (((2 * attacker.lvl / 5 + 2) * (M.pow || 40) * effAtk(attacker, physical) / Math.max(1, effDef(defender, physical))) / 50 + 2)
      * stab * e * crit * (0.85 + Math.random() * 0.15)
    ));
    defender.hp = Math.max(0, defender.hp - dmg);
    rt.battle.shake = 8;
    if (crit > 1) bpush('击中要害！');
    if (e > 1) bpush('效果拔群！');
    else if (e < 1) bpush('效果不理想……');
    if (defender.hp > 0 && M.ail && !defender.ail && Math.random() * 100 < M.ail.chance) {
      bthen(() => { applyAil(defender, M.ail.kind); bthen(afterMove); });
    } else bthen(afterMove);
    function afterMove() {
      if ((moveName === '吸取' || moveName === '终极吸取') && e > 0 && attacker.hp > 0) {
        const heal = Math.max(1, Math.floor(dmg / 2));
        attacker.hp = Math.min(attacker.maxhp, attacker.hp + heal);
        bpush(`${attacker.sp} 吸取了体力！`);
      }
      bthen(checkFaints);
    }
  });
}
function applyStatMove(self, target, M, isPlayer) {
  const tgt = M.target === 'foe' ? target : self;
  const who = (M.target === 'foe') === isPlayer ? '敌方的' + tgt.sp : tgt.sp;
  tgt.stages[M.stat] = clamp(tgt.stages[M.stat] + M.delta, -6, 6);
  const nm = { atk: '攻击', def: '防御', spa: '特攻', spd: '特防', spe: '速度' }[M.stat];
  bpush(`${who} 的 ${nm}${M.delta > 0 ? '提升了' : '降低了'}！`);
}
function applyAil(mon, kind) {
  const types = data().DEX[mon.sp].types;
  if (kind === 'BRN' && types.includes('火')) return;
  if (kind === 'PSN' && (types.includes('毒') || types.includes('钢'))) return;
  if (kind === 'PAR' && types.includes('电')) return;
  if (kind === 'FRZ' && types.includes('冰')) return;
  if (mon.ail) return;
  mon.ail = kind;
  if (kind === 'SLP') mon.ailTurns = ri(1, 3);
  bpush(`${mon.sp} ${{ PSN: '中毒了', PAR: '麻痹了', BRN: '灼伤了', SLP: '睡着了', FRZ: '冰冻了' }[kind]}！`);
}
function preTurnStatus(mon, cb) {
  if (mon.ail === 'SLP') {
    if (mon.ailTurns <= 0) { mon.ail = null; bpush(`${mon.sp} 醒来了！`); bthen(cb); }
    else { mon.ailTurns--; bpush(`${mon.sp} 睡得正香……`); bthen(cb); }
    return;
  }
  if (mon.ail === 'FRZ') {
    if (Math.random() < 0.2) { mon.ail = null; bpush(`${mon.sp} 的冰冻解除了！`); bthen(cb); }
    else { bpush(`${mon.sp} 被冰冻住了，无法动弹！`); bthen(cb); }
    return;
  }
  if (mon.ail === 'PAR' && Math.random() < 0.25) { bpush(`${mon.sp} 麻痹了，无法动弹！`); bthen(cb); return; }
  cb();
}
function postTurnStatus(mon, cb) {
  if (mon.hp > 0 && (mon.ail === 'PSN' || mon.ail === 'BRN')) {
    mon.hp = Math.max(0, mon.hp - Math.max(1, Math.floor(mon.maxhp / 8)));
    bpush(`${mon.sp} 受到了${mon.ail === 'PSN' ? '毒' : '灼伤'}的伤害！`);
  }
  bthen(cb);
}
export function battleTurn(playerMoveName) {
  const me = activeMon(), foe = rt.battle.foe;
  const M = data().MOVES;
  const pMove = me.moves.find(m => m.name === playerMoveName);
  const fMove = chooseMoveAI(foe);
  const pPri = (M[playerMoveName].pri || 0), fPri = (M[fMove.name].pri || 0);
  const mySpe = me.spe * (me.ail === 'PAR' ? 0.75 : 1) * smult(me.stages.spe);
  const foeSpe = foe.spe * (foe.ail === 'PAR' ? 0.75 : 1) * smult(foe.stages.spe);
  const pFirst = pPri > fPri || (pPri === fPri && mySpe >= foeSpe);
  if (pMove) pMove.pp = Math.max(0, pMove.pp - 1);
  if (fMove.pp !== undefined && fMove.pp !== 99) fMove.pp = Math.max(0, fMove.pp - 1);

  const actMe = () => {
    preTurnStatus(me, () => {
      if (me.hp <= 0) { bthen(checkFaints); return; }
      dealDamage(me, foe, playerMoveName, true);
    });
  };
  const actFoe = () => {
    preTurnStatus(foe, () => {
      if (foe.hp <= 0) { bthen(checkFaints); return; }
      dealDamage(foe, me, fMove.name, false);
    });
  };
  const postTurns = () => {
    postTurnStatus(me, () => postTurnStatus(foe, () => checkFaints()));
  };
  if (pFirst) { actMe(); bthen(actFoe); bthen(postTurns); }
  else { actFoe(); bthen(actMe); bthen(postTurns); }
}
export function checkFaints() {
  const b = rt.battle;
  if (!b) return;
  const me = activeMon(), foe = b.foe;
  if (foe.hp <= 0) {
    bpush(`${b.kind === 'wild' ? '野生的 ' : '敌方的 '}${foe.sp} 倒下了！`);
    bthen(() => grantExp(me, foe, () => {
      if (b.kind === 'trainer' && b.foeIdx < b.foes.length - 1) {
        b.foeIdx++; b.foe = b.foes[b.foeIdx];
        bpush(`${b.trainerNpc.name} 派出了 ${b.foe.sp}（Lv${b.foe.lvl}）！`);
        hooks.playCry(b.foe.id);
      } else if (b.kind === 'trainer') {
        bpush(`打败了 ${b.trainerNpc.name}！`);
        bthen(() => {
          const n = b.trainerNpc;
          if (n.money) { G.money += n.money; bpush(`得到了 ¥${n.money}！`); }
          bthen(() => endBattle('win'));
        });
      } else endBattle('win');
    }));
    return;
  }
  if (me.hp <= 0) {
    b.afterQueue.length = 0; // 清残留回调
    bpush(`${me.sp} 被击倒了！`);
    bthen(() => {
      const rest = aliveMons().filter(m => m !== me);
      if (rest.length) { b.phase = 'forced-switch'; bpush('选择下一只宝可梦！'); }
      else { bpush('眼前一黑……'); bthen(() => { G.money = Math.floor(G.money / 2); endBattle('lose'); }); }
    });
    return;
  }
  b.phase = 'main';
}
function grantExp(winner, foe, cb) {
  const gain = Math.max(1, Math.floor(data().DEX[foe.sp].baseExp * foe.lvl / 7 * (rt.battle.kind === 'trainer' ? 1.5 : 1)));
  bpush(`${winner.sp} 获得 ${gain} 点经验值！`);
  bthen(() => {
    winner.xp += gain;
    while (winner.xp >= expNext(winner.lvl) && winner.lvl < 100) {
      winner.xp -= expNext(winner.lvl);
      winner.lvl++;
      const st = calcStats(winner.sp, winner.lvl);
      const hpGain = st.hp - winner.maxhp;
      Object.assign(winner, st); winner.hp = Math.min(winner.maxhp, winner.hp + hpGain);
      bpush(`${winner.sp} 升到了 Lv${winner.lvl}！`);
      for (const [lv, mv] of data().DEX[winner.sp].lvup) {
        if (lv === winner.lvl && !winner.moves.some(m => m.name === mv) && data().MOVES[mv]) {
          if (winner.moves.length < 4) { winner.moves.push({ name: mv, pp: data().MOVES[mv].pp }); bpush(`${winner.sp} 学会了 ${mv}！`); }
          else { const old = winner.moves.shift(); winner.moves.push({ name: mv, pp: data().MOVES[mv].pp }); bpush(`${winner.sp} 忘记了 ${old.name}，学会了 ${mv}！`); }
        }
      }
      const evo = data().DEX[winner.sp].evo;
      if (evo && winner.lvl >= evo.lvl) {
        const from = winner.sp;
        bpush(`哦？${from} 的样子……`);
        bthen(() => {
          bpush(`${from} 进化成了 ${evo.to}！`);
          hooks.sfx(880, 0.3, 'triangle'); hooks.playCry(data().DEX[evo.to].id);
          bthen(() => {
            winner.sp = evo.to; winner.id = data().DEX[evo.to].id;
            const st = calcStats(evo.to, winner.lvl);
            const hpGain = st.hp - winner.maxhp;
            Object.assign(winner, st); winner.hp = Math.min(winner.maxhp, winner.hp + hpGain);
            bthen(cb);
          });
        });
        return;
      }
    }
    bthen(cb);
  });
}
export function endBattle(result) {
  const b = rt.battle;
  b.result = result;
  b.phase = 'over';
  if (result === 'win') { bpush('战斗胜利！'); bthen(finishBattle); }
  else if (result === 'lose') { bpush('慌忙逃回了宝可梦中心……'); bthen(finishBattle); }
  else if (result === 'run') { bpush('成功逃走了！'); bthen(finishBattle); }
  else if (result === 'caught') { bthen(finishBattle); }
  // 保险：若队列与回调全空（链条意外断裂），直接收尾
  if (!b.queue.length && !b.afterQueue.length) finishBattle();
}
function finishBattle() {
  if (!rt.battle || rt.battle._finishing) return; // 防重入
  rt.battle._finishing = true;
  const b = rt.battle;
  b.endPending = false;
  const res = b.result, trainerNpc = b.trainerNpc;
  hooks.fadeTransition(() => {
    rt.battle = null; G.scene = 'world';
    if (res === 'lose') {
      G.map = G.lastHeal.map; G.player.x = G.lastHeal.x; G.player.y = G.lastHeal.y;
      G.player.px = G.player.x; G.player.py = G.player.y;
      for (const m of G.party) { m.hp = m.maxhp; m.ail = null; for (const mv of m.moves) mv.pp = data().MOVES[mv.name].pp; }
    }
    if (trainerNpc && res === 'win') {
      G.flags[trainerNpc.flag] = true;
      if (trainerNpc.badge) { G.badges++; G.flags[trainerNpc.badge] = true; }
      if (trainerNpc.kind === 'champion') { G.flags.elite = 1; G.hof = true; hooks.onHallOfFame(); }
      if (trainerNpc.afterDialog) say(trainerNpc.afterDialog);
      else if (trainerNpc.win) say(trainerNpc.win);
    }
    saveGame();
  });
}
export function tryCatch(ballName) {
  const b = rt.battle;
  const it = data().ITEMS[ballName], foe = b.foe, me = activeMon();
  if (b.kind !== 'wild') { bpush('不能对训练师的宝可梦投球！'); bthen(() => {}); return; }
  if (!G.items[ballName]) { bpush(`没有 ${ballName} 了！`); bthen(() => {}); return; }
  G.items[ballName]--; if (!G.items[ballName]) delete G.items[ballName];
  bpush(`扔出了 ${ballName}！`);
  bthen(() => {
    const statusB = foe.ail === 'SLP' || foe.ail === 'FRZ' ? 2 : foe.ail ? 1.5 : 1;
    const rate = data().DEX[foe.sp].catchRate || 45;
    const a = Math.max(1, Math.floor((3 * foe.maxhp - 2 * foe.hp) * rate * (it.rate || 1) / (3 * foe.maxhp))) * statusB;
    let ok = true;
    for (let i = 0; i < 3; i++) { if (Math.random() * 255 > Math.min(255, a)) { ok = false; bpush(`摇了 ${i + 1} 次……挣脱了！`); break; } }
    if (ok) { bpush('摇了 3 次……'); bthen(catchSuccess); }
    else bthen(enemyFreeHit);
    function catchSuccess() {
  console.log('[catchSuccess] called');
      bpush(`收服了 ${foe.sp}！`);
      hooks.playCry(foe.id); hooks.sfx(1200, 0.3, 'triangle');
      bthen(() => {
        if (G.party.length < 6) { G.party.push(foe); bpush(`${foe.sp} 加入了队伍！`); }
        else { G.box.push(foe); bpush(`队伍已满，${foe.sp} 被传送至存储箱。`); }
        console.log('[catchSuccess] queueing endBattle'); bthen(() => { console.log('[endBattle trigger] firing'); endBattle('caught'); });
      });
    }
    function enemyFreeHit() {
      const fMove = chooseMoveAI(b.foe);
      dealDamage(b.foe, me, fMove.name, false);
      bthen(() => checkFaints());
    }
  });
}
export function battleItem(name) {
  const b = rt.battle;
  const it = data().ITEMS[name], me = activeMon();
  if (!G.items[name]) return;
  if (it.kind === 'ball') { tryCatch(name); return; }
  G.items[name]--; if (!G.items[name]) delete G.items[name];
  if (it.kind === 'heal') {
    const heal = Math.min(it.heal, me.maxhp - me.hp);
    me.hp += heal;
    bpush(`${me.sp} 回复了 ${heal} HP！`);
  } else if (it.kind === 'cure') {
    me.ail = null;
    bpush(`${me.sp} 的异常恢复了！`);
  } else if (it.kind === 'revive') {
    const dead = G.party.find(m => m.hp <= 0);
    if (dead) { dead.hp = Math.floor(dead.maxhp / 2); dead.ail = null; bpush(`${dead.sp} 复活了！`); }
  }
  bthen(enemyFreeTurn);
  function enemyFreeTurn() {
    const fMove = chooseMoveAI(b.foe);
    dealDamage(b.foe, me, fMove.name, false);
    bthen(() => checkFaints());
  }
}
export function battleSwitch(idx) {
  const b = rt.battle;
  const me = activeMon();
  const mon = G.party[idx];
  if (mon === me || mon.hp <= 0) return;
  b.afterQueue.length = 0;
  bpush(`回来吧，${me.sp}！`);
  bthen(() => {
    G.party = [mon, ...G.party.filter(m => m !== mon)];
    bpush(`去吧，${mon.sp}！`);
    hooks.playCry(mon.id);
    bthen(() => {
      const fMove = chooseMoveAI(b.foe);
      dealDamage(b.foe, mon, fMove.name, false);
      bthen(() => checkFaints());
    });
  });
}
export function setBattleUI(ui) { Object.assign(uiHooks, ui); }
export const getUI = () => uiHooks;
const uiHooks = { menuChoice: () => {}, onMove: () => {}, onItem: () => {}, onSwitch: () => {}, onForcedSwitch: () => {} };
export function tryRun() {
  const b = rt.battle;
  const me = activeMon(), foe = b.foe;
  if (b.kind !== 'wild') { bpush('不能从训练师对战中逃走！'); bthen(() => {}); return; }
  const chance = clamp((me.spe * 1.3 / Math.max(1, foe.spe)) * 0.6 + 0.3, 0.3, 0.95);
  if (Math.random() < chance) endBattle('run');
  else {
    bpush('没能逃走！');
    bthen(() => { const f = chooseMoveAI(foe); dealDamage(foe, me, f.name, false); bthen(() => checkFaints()); });
  }
}
