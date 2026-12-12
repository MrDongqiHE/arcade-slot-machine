# 🍎 水果机 · 九莲宝灯

真实街机厅水果机（大满贯 / 九莲宝灯同款）——**纯 HTML5 单页，零依赖、零构建**，双击 `index.html` 即玩。

![preview](docs/preview.png)

## 这是怎么玩的

街机水果机和普通老虎机完全不是一回事。**它不是格子对齐，而是 24 格环形跑道跑灯**：

```
投币 → 给水果押注 → 按开始 → 灯在环形跑道上跑 → 停在某个格子
                                                   ↓
                                    该格水果被你押中 → 赔付
                                                   ↓
                                   只有中奖才「送灯」→ 额外灯位继续赔
                                                   ↓
                            连续送灯 → 大三元 / 开火车 / 九莲宝灯
```

### 24 格跑道分布

| 水果 | 格数 | 倍率 |
|---|---|---|
| 🍎 苹果 | 5 | ×2 |
| 🍊 橙子 | 5 | ×2 |
| 🥭 芒果 | 4 | ×2 |
| 🔔 铃铛 | 3 | ×3 |
| 🍉 西瓜 | 3 | ×3 |
| 🌟 双星 | 2 | ×4 |
| **77** | 1 | **×7** |
| **BAR** | 1 | **×9** |

> 格数越少倍率越高，这是街机机的基本设计——BAR 只有一格，押中就是 9 倍。

### 特殊玩法

| 名称 | 触发 | 奖励 |
|---|---|---|
| **送灯** | 主停命中后按概率送 0~N 盏额外灯，每盏灯位若被你押中继续赔 | 额外赔付 |
| **大三元** | 送灯 3 盏 | 总押注 ×10 |
| **开火车** | 连续送灯 ≥4 盏 | 总押注 ×2^(N-3)，最高 ×64 |
| **九莲宝灯** | 单局送满 **9 盏** | 总押注 ×200（约 1/1400 局） |
| **大满贯** | 24 灯全亮 | 总押注 ×500（约 1/3000 局） |

## 操作

- **投币**：`投币 +100` 按钮或键盘 `C`
- **押注**：点水果按钮加注（**长按连加**），筹码档 1 / 2 / 5 / 10 / 25
- **开始**：`开始` 按钮或键盘 `空格`
- **筹码**：键盘 `1`~`5` 快速切换
- 支持手机触屏，`全押一档` / `清空押注` 一键操作

## 技术要点

- **先定结果、后播动画**：跑灯前就定好主停格与送灯序列，动画纯展示，零竞态
- **真实减速手感**：前 60% 匀速快跑，后 40% 按 `pow(q, 2.4)` 缓动减速，配合逐格滴答音
- **布局自适应**：灯格尺寸 `--lamp` 由视口宽度反算（`(100vw - 80px) / 9`），
  盘面直径取 `9 × lamp`（24 盏灯绕圈的最低数学下限是 `24/π ≈ 7.64 × lamp`，留余量到 9），
  360px 到 4K 全程无溢出、无横向滚动
- **拟真贴图**：水果图标用 Microsoft Fluent Emoji 3D 素材（MIT 协议），
  128×128 透明 PNG（8 张共 104 KB），而非单色 emoji 字形
- **合成音效**：Web Audio API 现场合成（滴答 / 落定 / 中奖琶音 / 爆机号角），无任何音频文件
- **Canvas 粒子**：中奖小爆发、大奖多轮金币雨
- **本地存档**：金币 / 音效开关 / 筹码档存 `localStorage`
- **响应式**：桌面 / 手机均可玩，灯圈随屏幕自适应缩放

## 文件结构

```
.
├── index.html          结构 + 样式
├── game.js             游戏逻辑（无框架、无依赖）
├── img/                拟真水果贴图（8 张 PNG，MIT）
├── docs/preview.png    预览截图
└── tests/              自动化测试
    ├── run-tests.ps1         一键跑（Windows）
    ├── make_slot_test.js     生成单元测试页
    ├── make_flow_test.js     生成完整流程测试页
    └── read_dom.js           提取测试结论
```

## 快速开始

```
双击 index.html
```

## 运行测试

游戏逻辑全部可测：24 盏灯渲染、跑道分布、跑灯步数、送灯概率分布、押注/上限/投币、
以及一局完整旋转（扣注 → 跑灯 → 送灯 → 结算 → 账目对账）。

**一键跑（Windows）**：

```powershell
powershell -ExecutionPolicy Bypass -File .\tests\run-tests.ps1
```

会自动找本机 Edge/Chrome，headless 打开测试页，把 PASS/FAIL 结论打到屏幕。

**手动跑（任意平台）**：

```bash
# 1) 生成内嵌 game.js 的测试页
node tests/make_slot_test.js      # -> _smoke_test.html（21 项单元断言）
node tests/make_flow_test.js      # -> _flow_test.html（完整一局流程）

# 2) 用 headless 浏览器导出 DOM（Chrome/Edge 均可）
chrome --headless --virtual-time-budget=8000  --dump-dom _smoke_test.html > dom.txt
chrome --headless --virtual-time-budget=40000 --dump-dom _flow_test.html > dom2.txt

# 3) 提取结论
node tests/read_dom.js dom.txt
node tests/read_dom.js dom2.txt
```

看到 `SMOKE-ALL-PASS` 且 `ERRORS: []` 就是全绿。

## 素材来源

水果 3D 图标来自 [microsoft/fluentui-emoji](https://github.com/microsoft/fluentui-emoji)（MIT License），
已缩放至 128×128 并优化体积。77 / BAR 保留文字渲染（本就是文字符号）。

## 背景

玩法机制参考街机厅「大满贯 / 九莲宝灯」机型；环形跑灯与赔付逻辑为独立实现
（GitHub 上的开源 slot machine 项目多为欧美横滚轮老虎机，机制与本机型不同）。

> 纯娱乐用途，金币无真实价值，不涉及任何真实支付。
