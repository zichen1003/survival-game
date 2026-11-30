# survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zichen1003/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zichen1003/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall · 灰烬荒野** — 一个人在荒野醒来：砍树采石、采浆果，合成石斧火把，点起篝火、建起庇护所，在灰狼出没的黑夜里活下去。

## Run it

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080 in a desktop browser
```

Fully offline — no network requests, no libraries. (ES modules need a local static
server; opening the file directly does not work in Chrome.)

## 玩法

- **目标**：建好庇护所 + 篝火，或活过 3 天，即获胜；生命归零则失败，按 R 重开。
- **昼夜循环**：白天相对安全，夜晚灰狼出没；画面色调、雾气与火光随昼夜变化，HUD 显示第几天与时刻。
- **生存数值**：生命与饱食。饱食会随时间下降，归零后持续掉血；吃浆果恢复饱食，绷带恢复生命，篝火旁取暖缓慢回血。
- **采集 → 合成**：砍树得木材、采石得石头、采浆果、割草得纤维；合成石斧（采集 ×2、攻击更强）、火把（照亮夜晚）、绷带（+30 生命）、绳索（3 纤维换 1 绳索，庇护所材料）。
- **建造**：篝火（光与暖，灰狼不敢靠近）、木墙、庇护所。
- **威胁**：夜里灰狼成群靠近并撕咬；用石斧反击，或躲进篝火的光晕里。

## 操作

| 按键 | 动作 |
| --- | --- |
| WASD / 方向键 | 移动 |
| 鼠标点击 | 点击树木/石头/浆果丛采集，点击灰狼攻击，点击下方按钮合成与建造 |
| E | 采集最近的资源 |
| 空格 | 挥斧攻击 |
| F | 吃浆果 |
| Q | 用绷带 |
| 1–4 | 合成：石斧 / 火把 / 绷带 / 绳索 |
| 5–7 | 建造：篝火 / 木墙 / 庇护所 |
| R | 失败/获胜后重新开始 |

## 截图点位

`shots.json` 列出 4 个确定性截图点位（同一参数每次渲染同一画面）：

- `1-start.jpg` — `?shot=start&seed=1`：开局白天
- `2-gather.jpg` — `?shot=gather&seed=1`：采集中，背包已有木材/石头/浆果
- `3-night.jpg` — `?shot=night&seed=1`：夜晚，篝火光晕，灰狼靠近
- `4-build.jpg` — `?shot=build&seed=1`：白天，已建好的营地

---

<sub>Entered on [make.fun](https://make.fun/?ref=vf6yenpr&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
