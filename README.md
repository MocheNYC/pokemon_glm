# 宝可梦：翠绿之约 v2.0

对标宝可梦绿宝石完成度的完整游戏。数据驱动重制（无 ROM 版权问题），第 3 代真实机制。

## 启动

```powershell
npm start          # 或 node server.js [port]，默认 8080
# 浏览器打开 http://localhost:8080
```

## 测试

```powershell
npm test           # 回归 11 项 + 压测 300 场战斗
npm run test:regression
npm run test:stress
```

## 操作

| 键 | 功能 |
|---|---|
| WASD / 方向键 | 移动 |
| J / E | 交互（对话/门/告示牌） |
| 空格 / 鼠标 | 推进对话与战斗消息 |
| 鼠标 | 战斗四选项、技能、背包、换人、商店 |

## 架构（ES Module 分层）

```
index.html
 ├─ js/data.js    数据层：60图鉴/70招式/17×17克制表（全局脚本，window.GAME_DATA）
 ├─ js/items.js   道具与商店库存
 ├─ js/maps.js    8张地图/NPC/训练师/传送点/遭遇表
 └─ js/main.js    入口：装配+主循环（帧级异常防护，永不冻结）
     ├─ js/core.js    状态单例/对话/菜单/图鉴数值
     ├─ js/world.js   地图碰撞/移动/NPC/商店/存档
     ├─ js/battle.js  回合战斗/捕捉/异常状态/经验进化
     └─ js/render.js  Canvas 渲染（地形/精灵/UI/菜单）
server.js          后端：静态资源 + /api/health + /api/save（token 存档）
tests/             无头回归测试 + 300场随机压测
```

## 防卡死三重保险

1. **帧级 try/finally**：主循环每帧包裹异常捕获，任何绘制/逻辑错误只显示红色错误条，帧链不断
2. **回调队列**：战斗消息链用 FIFO 队列（`afterQueue`），不再有单槽覆盖丢回调
3. **看门狗**：战斗卡在非交互态 0.4s 自动拉回主菜单

## 内容

- 60 只宝可梦（御三家三线 + 传说：盖欧卡/固拉多/裂空座），Lv16/36 进化
- 70 招式，17×17 完整克制表，物特分伤害、STAB、要害、先制
- 异常状态 5 种（毒/麻/烧/眠/冻），属性免疫判定
- 8 张地图：绿荫镇→1号道路→玄武森林→湖畔市（水系道馆）→2号道路→冠军之路→宝可梦联盟（四天王+冠军）→月见湾
- 捕捉公式（HP/状态/球种）、商店、金钱、自动存档（localStorage + 服务端 API）
- Emerald 风格战斗精灵图 ×120、叫声 ×60（PokeAPI）、AI 绘制 Logo/战斗背景/主角行走图（gpt-image）
