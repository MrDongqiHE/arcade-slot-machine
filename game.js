"use strict";
/* =========================================================
   水果机 · 九莲宝灯
   24 格环形跑灯 → 停位赔付 → 中奖送灯（大三元 / 开火车 / 九莲宝灯）
   ========================================================= */
const $ = id => document.getElementById(id);

/* ---------------- 符号表 ----------------
   图标用拟真 3D 水果贴图（microsoft/fluentui-emoji，MIT），放 img/ 目录。
   77 / BAR 保留文字，因为它们本来就是文字符号。 */
const SYM = {
  apple:  { name: "苹果", icon: "🍎", img: "img/apple.png",  mult: 2, txt: false },
  orange: { name: "橙子", icon: "🍊", img: "img/orange.png", mult: 2, txt: false },
  mango:  { name: "芒果", icon: "🥭", img: "img/mango.png",  mult: 2, txt: false },
  bell:   { name: "铃铛", icon: "🔔", img: "img/bell.png",   mult: 3, txt: false },
  melon:  { name: "西瓜", icon: "🍉", img: "img/melon.png",  mult: 3, txt: false },
  star:   { name: "双星", icon: "🌟", img: "img/star.png",   mult: 4, txt: false },
  s77:    { name: "77",  icon: "77", img: null, mult: 7, txt: true },
  bar:    { name: "BAR", icon: "BAR", img: null, mult: 9, txt: true },
};
const ORDER = ["apple", "orange", "mango", "bell", "melon", "star", "s77", "bar"];

/* 24 格环形布局（0 在正上方，顺时针）
   苹果5 · 橙子5 · 芒果4 · 铃铛3 · 西瓜3 · 双星2 · 77×1 · BAR×1 */
const LAYOUT = [
  "apple", "orange", "mango", "bell", "apple", "melon", "orange", "star",
  "mango", "apple", "bell", "orange", "melon", "apple", "mango", "s77",
  "orange", "bell", "apple", "melon", "mango", "star", "orange", "bar",
];
const N = 24;
const CHIPS = [1, 2, 5, 10, 25];

/* ---------------- 状态 ---------------- */
const S = {
  credit: 100,
  bets: {},
  chip: 1,
  spinning: false,
  sound: true,
  curIdx: 0,
  win: 0,
};

/* ---------------- 存档 ---------------- */
function load() {
  try {
    const j = JSON.parse(localStorage.getItem("fruitSlot_v1") || "{}");
    if (typeof j.credit === "number" && j.credit >= 0) S.credit = j.credit;
    if (typeof j.sound === "boolean") S.sound = j.sound;
    if (typeof j.chip === "number" && CHIPS.indexOf(j.chip) >= 0) S.chip = j.chip;
  } catch (e) {}
}
function save() {
  try {
    localStorage.setItem("fruitSlot_v1", JSON.stringify({
      credit: S.credit, sound: S.sound, chip: S.chip,
    }));
  } catch (e) {}
}

/* ---------------- 元素 ---------------- */
let boardEl, betsEl, chipsEl, creditDv, winDv, totalBetEl;
let msgEl, bigTxt, subTxt, spinBtn, coinBtn, allBtn, clearBtn, soundBtn;
let overlay, popTitle, popAmt, popDesc, popOk, toastEl, payCard, payHead, payGrid;
const lamps = [];

/* 生成一个符号的图标元素：优先用贴图，无图（77/BAR）用文字 */
function symIcon(sym, cls) {
  const s = SYM[sym];
  if (s.img) {
    const im = document.createElement("img");
    im.className = "im" + (cls ? " " + cls : "");
    im.src = s.img;
    im.alt = s.name;
    im.draggable = false;
    return im;
  }
  const sp = document.createElement("span");
  sp.className = "tx" + (cls ? " " + cls : "");
  sp.textContent = s.icon;
  return sp;
}

function grabEls() {
  boardEl = $("board"); betsEl = $("bets"); chipsEl = $("chips");
  creditDv = $("creditDv"); winDv = $("winDv"); totalBetEl = $("totalBet");
  msgEl = $("msg"); bigTxt = $("bigTxt"); subTxt = $("subTxt");
  spinBtn = $("spinBtn"); coinBtn = $("coinBtn"); allBtn = $("allBtn");
  clearBtn = $("clearBtn"); soundBtn = $("soundBtn");
  overlay = $("overlay"); popTitle = $("popTitle"); popAmt = $("popAmt");
  popDesc = $("popDesc"); popOk = $("popOk"); toastEl = $("toast");
  payCard = $("payCard"); payHead = $("payHead"); payGrid = $("payGrid");
}

/* ---------------- 盘面 ---------------- */
function lampRadius() {
  const size = boardEl.clientWidth || 400;
  const lampSize = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--lamp")) || 52;
  return { R: size / 2 - lampSize / 2 - 4, lampSize };
}
function placeLamps() {
  const { R } = lampRadius();
  lamps.forEach((L, i) => {
    const ang = (i * (360 / N) - 90) * Math.PI / 180;
    L.el.style.transform = "translate(" + (Math.cos(ang) * R) + "px," + (Math.sin(ang) * R) + "px)";
  });
  // 押注标记同步（灯格上的小红点）
  if (typeof renderBets === "function") renderBets(true);
}
/* 视口变化时重新算半径（rAF 防抖，避免拖窗口时抖动） */
let _rzT = null;
function onResize() {
  clearTimeout(_rzT);
  _rzT = setTimeout(() => { placeLamps(); }, 60);
}
addEventListener("resize", onResize);
addEventListener("orientationchange", onResize);
function buildBoard() {
  boardEl.querySelectorAll(".lamp").forEach(e => e.remove());
  lamps.length = 0;
  for (let i = 0; i < N; i++) {
    const sym = LAYOUT[i];
    const el = document.createElement("div");
    el.className = "lamp";
    el.dataset.idx = i;
    el.appendChild(symIcon(sym));

    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = "×" + SYM[sym].mult;
    el.appendChild(tag);

    boardEl.appendChild(el);
    lamps.push({ el, sym, idx: i });
  }
  placeLamps();
}

/* ---------------- 押注面板 ---------------- */
function bindBetPress(el, id) {
  let holdT = null, holdI = null;
  const addOne = () => {
    if (S.spinning) return;
    const cur = betOf(id);
    if (totalBet() + S.chip > S.credit) { toast("余额不足，先投币或减小押注"); SFX.deny(); return; }
    S.bets[id] = cur + S.chip;
    renderBets(); refreshSpinBtn(); SFX.click();
  };
  const stop = () => { clearTimeout(holdT); clearInterval(holdI); holdT = holdI = null; };
  el.addEventListener("pointerdown", e => {
    if (e.button && e.button !== 0) return;
    addOne();
    clearTimeout(holdT); clearInterval(holdI);
    holdT = setTimeout(() => {
      holdI = setInterval(() => { if (!S.spinning) addOne(); else stop(); }, 110);
    }, 380);
  });
  el.addEventListener("pointerup", stop);
  el.addEventListener("pointerleave", stop);
  el.addEventListener("pointercancel", stop);
  el.addEventListener("contextmenu", e => e.preventDefault());
}
function buildBets() {
  betsEl.innerHTML = "";
  ORDER.forEach(id => {
    const s = SYM[id];
    const d = document.createElement("div");
    d.className = "bet";
    d.dataset.id = id;
    d.innerHTML = '<div class="mx">×' + s.mult + '</div>' +
      '<div class="ic' + (s.txt ? " bar" : "") + '" data-ic></div>' +
      '<div class="nm">' + s.name + '</div>' +
      '<div class="amt" data-amt>0</div>';
    d.querySelector("[data-ic]").appendChild(symIcon(id));
    betsEl.appendChild(d);
    bindBetPress(d, id);
  });
}
function betOf(id) { return S.bets[id] || 0; }
function totalBet() { return ORDER.reduce((a, id) => a + betOf(id), 0); }
function renderBets() {
  betsEl.querySelectorAll(".bet").forEach(d => {
    const id = d.dataset.id, amt = betOf(id);
    d.querySelector("[data-amt]").textContent = amt;
    d.classList.toggle("has", amt > 0);
  });
  totalBetEl.textContent = totalBet();
  // 类名不能叫 "bet"：会命中押注卡片 .bet 的 padding/布局，把灯格撑错位
  lamps.forEach(l => l.el.classList.toggle("has-bet", betOf(l.sym) > 0));
}

/* ---------------- 筹码 ---------------- */
function markChips() {
  chipsEl.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", +x.textContent === S.chip));
}
function buildChips() {
  chipsEl.innerHTML = "";
  CHIPS.forEach(v => {
    const c = document.createElement("div");
    c.className = "chip";
    c.textContent = v;
    c.addEventListener("click", () => { if (S.spinning) return; S.chip = v; save(); markChips(); SFX.click(); });
    chipsEl.appendChild(c);
  });
  markChips();
}

/* ---------------- 赔付表 ---------------- */
function buildPayTable() {
  payGrid.innerHTML = "";
  ORDER.forEach(id => {
    const s = SYM[id];
    const d = document.createElement("div");
    d.className = "pay-item";
    const i = document.createElement("span");
    i.className = "i";
    i.appendChild(symIcon(id));
    const n = document.createElement("span");
    n.className = "n"; n.textContent = s.name;
    const m = document.createElement("span");
    m.className = "m"; m.textContent = "×" + s.mult;
    d.appendChild(i); d.appendChild(n); d.appendChild(m);
    payGrid.appendChild(d);
  });
}

/* ---------------- 音效 ---------------- */
let actx = null;
function ac() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) { try { actx = new AC(); } catch (e) { actx = null; } }
  }
  if (actx && actx.state === "suspended") { try { actx.resume(); } catch (e) {} }
  return actx;
}
function tone(freq, dur, type, vol, when, slide) {
  if (!S.sound) return;
  const a = ac(); if (!a) return;
  try {
    const t0 = a.currentTime + (when || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(vol == null ? .15 : vol, t0);
    g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0); o.stop(t0 + dur + .02);
  } catch (e) {}
}
const SFX = {
  click: () => tone(920, .05, "square", .06),
  coin:  () => { tone(1180, .08, "square", .11); tone(1580, .11, "square", .09, .07); },
  deny:  () => tone(150, .18, "sawtooth", .09),
  tick:  () => tone(520 + Math.random() * 420, .022, "square", .028),
  stop:  () => { tone(230, .09, "square", .1); tone(170, .13, "square", .1, .06); },
  win:   () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .13, "triangle", .13, i * .085)),
  bigwin:() => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, .16, "sawtooth", .09, i * .075)),
  jack:  () => { for (let i = 0; i < 9; i++) tone(560 + i * 190, .18, "square", .1, i * .085); tone(262, .9, "sawtooth", .09); },
  send:  () => { tone(880, .07, "triangle", .1); tone(1320, .09, "triangle", .1, .06); },
};

/* ---------------- 粒子 ---------------- */
let fx, fctx, parts = [], fxRun = false;
function initFx() {
  fx = $("fx");
  fctx = fx.getContext("2d");
  sizeFx();
  addEventListener("resize", sizeFx);
}
function sizeFx() { if (!fx) return; fx.width = innerWidth; fx.height = innerHeight; }
function burst(n, gold) {
  if (!fctx || !boardEl) return;
  const r = boardEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    parts.push({
      x: cx + (Math.random() - .5) * r.width * .55,
      y: cy + (Math.random() - .5) * r.height * .35,
      vx: (Math.random() - .5) * 7.5,
      vy: -Math.random() * 7 - 2,
      s: 2 + Math.random() * 4,
      c: gold ? (Math.random() < .6 ? "#ffd76a" : (Math.random() < .5 ? "#fff3c4" : "#d9932a"))
              : ["#5bf0c0", "#ffd76a", "#7fb2ff", "#ff9bd0"][Math.floor(Math.random() * 4)],
      life: 1, decay: .01 + Math.random() * .012,
    });
  }
  if (!fxRun) { fxRun = true; requestAnimationFrame(fxLoop); }
}
function fxLoop() {
  fctx.clearRect(0, 0, fx.width, fx.height);
  parts = parts.filter(p => p.life > 0);
  parts.forEach(p => {
    p.x += p.vx; p.y += p.vy; p.vy += .13; p.life -= p.decay;
    fctx.globalAlpha = Math.max(0, p.life);
    fctx.fillStyle = p.c;
    fctx.fillRect(p.x, p.y, p.s, p.s);
  });
  fctx.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(fxLoop);
  else { fxRun = false; fctx.clearRect(0, 0, fx.width, fx.height); }
}

/* ---------------- 显示 ---------------- */
function setCredit(v) { S.credit = v; creditDv.textContent = v; }
function setWin(v) { S.win = v; winDv.textContent = v; }
function msg(t, cls) { msgEl.textContent = t; msgEl.className = "msg" + (cls ? " " + cls : ""); }
function setBig(t, sub) {
  bigTxt.textContent = (t == null ? "--" : t);
  if (sub != null) subTxt.textContent = sub;
}
let toastT = null;
function toast(t) {
  toastEl.textContent = t;
  toastEl.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove("show"), 1700);
}

/* ---------------- 灯效 ---------------- */
function clearAllLamps() { lamps.forEach(l => l.el.classList.remove("on", "sent", "runner")); }
function setRunner(idx) {
  lamps.forEach(l => l.el.classList.remove("runner"));
  if (lamps[idx]) lamps[idx].el.classList.add("runner");
  S.curIdx = idx;
}
function lockLamp(idx, cls) {
  if (!lamps[idx]) return;
  lamps[idx].el.classList.remove("runner");
  lamps[idx].el.classList.add(cls);
}

/* 跑灯：from → to，跑 laps 圈；返回终点索引 */
function runLights(from, to, laps, fast, slow) {
  return new Promise(resolve => {
    const steps = stepsTo(from, to, laps);
    let i = 0, idx = from;
    const tick = () => {
      i++;
      idx = (idx + 1) % N;
      setRunner(idx);
      if (S.sound && Math.random() < .5) SFX.tick();
      if (i >= steps) { resolve(idx); return; }
      const p = i / steps;
      let delay;
      if (p < .60) delay = fast;
      else {
        const q = (p - .60) / .40;
        delay = fast + (slow - fast) * Math.pow(q, 2.4);
      }
      setTimeout(tick, delay);
    };
    setTimeout(tick, fast);
  });
}
/* 从 from 到 to 需要的步数；laps>=1，laps=1 表示最少步数走一趟 */
function stepsTo(from, to, laps) {
  const base = (to - from + N) % N || N;
  return base + N * (Math.max(1, laps) - 1);
}

/* ---------------- 送灯数量 ---------------- */
function rollSentCount() {
  /* 概率按行业 par-sheet 量级设计（RTP ≈ 84.5%）：
     大三元 1/150 · 开火车 1/600 · 九莲宝灯 1/8000 · 大满贯 1/50000 */
  const r = Math.random();
  if (r < 0.2400)  return 0;                                 // 24.00%  不送灯
  if (r < 0.7915)  return 1;                                 // 55.15%  送 1 盏
  if (r < 0.9915)  return 2;                                 // 20.00%  送 2 盏
  if (r < 0.998167) return 3;                                //  0.667% 大三元 1/150
  if (r < 0.999834) return 4 + Math.floor(Math.random() * 5);//  0.167% 开火车 4-8 (1/600)
  if (r < 0.999959) return 9;                                //  0.0125% 九莲宝灯 1/8000
  return 24;                                                 //  0.002% 大满贯 1/50000
}

/* ---------------- 主流程 ---------------- */
async function play() {
  if (S.spinning) return;
  const total = totalBet();
  if (total <= 0) { toast("请先给水果押注"); SFX.deny(); return; }
  if (total > S.credit) { toast("余额不足，先投币"); SFX.deny(); return; }

  ac();
  S.spinning = true;
  spinBtn.disabled = true;
  clearAllLamps();
  setWin(0);
  msg("跑灯中…", "hot");
  setBig("...", "SPINNING");

  setCredit(S.credit - total);
  save();

  const stopIdx = Math.floor(Math.random() * N);
  await runLights(S.curIdx, stopIdx, 2, 34, 240);
  SFX.stop();
  await wait(200);

  const mainSym = LAYOUT[stopIdx];
  const mainBet = betOf(mainSym);
  let win = 0;

  if (mainBet > 0) {
    const amt = mainBet * SYM[mainSym].mult;
    win += amt;
    lockLamp(stopIdx, "on");
    SFX.win();
    burst(30, false);
    msg(SYM[mainSym].name + " 中 ×" + SYM[mainSym].mult, "hot");
    await wait(260);
  } else {
    lockLamp(stopIdx, "on");
  }

  /* 送灯：只有主停命中才送 */
  let sentCount = 0, sentWin = 0;
  if (mainBet > 0) {
    const n = rollSentCount();
    for (let k = 0; k < n; k++) {
      msg("送灯 " + (k + 1) + " / " + n, "hot");
      setBig("+" + (k + 1), "SEND");
      const targetIdx = Math.floor(Math.random() * N);
      await runLights(S.curIdx, targetIdx, 1, 28, 110);
      SFX.send();
      lockLamp(targetIdx, "sent");
      const sym = LAYOUT[targetIdx];
      const b = betOf(sym);
      if (b > 0) {
        const amt = b * SYM[sym].mult;
        win += amt;
        sentWin += amt;
        burst(16, false);
      }
      sentCount++;
      await wait(140);
    }
  }

  /* 特殊奖励 */
  let bonus = 0, bonusName = "";
  if (sentCount >= 24) { bonus = total * 500; bonusName = "大满贯"; }
  else if (sentCount === 9) { bonus = total * 200; bonusName = "九莲宝灯"; }
  else if (sentCount >= 4) {
    const mult = Math.min(64, Math.pow(2, sentCount - 3));
    bonus = total * mult; bonusName = "开火车 ×" + mult;
  } else if (sentCount === 3) { bonus = total * 10; bonusName = "大三元"; }
  win += bonus;

  /* 入账 */
  if (win > 0) {
    setCredit(S.credit + win);
    save();
    S.win = win;
    rollWin(win);
  }

  /* 展示 */
  if (win > 0) {
    if (bonusName === "九莲宝灯" || bonusName === "大满贯") {
      msg(bonusName + "！", "hot");
      setBig(bonusName, "JACKPOT");
      SFX.jack(); burst(200, true);
      setTimeout(() => burst(120, true), 500);
      setTimeout(() => burst(120, true), 1000);
      showPop(bonusName, win, "主停赔付 " + (win - bonus - sentWin) + " + 送灯 " + sentCount + " 盏（" + sentWin + "） + " + bonusName + " 奖励 " + bonus);
    } else if (bonusName) {
      msg(bonusName + "！", "hot");
      setBig(bonusName, "BONUS");
      SFX.bigwin(); burst(90, true);
      showPop(bonusName, win, "送灯 " + sentCount + " 盏，奖励 " + bonus);
    } else {
      msg(sentCount > 0 ? ("中奖！送灯 " + sentCount + " 盏") : "中奖！", "hot");
      setBig("+" + win, "WIN");
      showPop("中奖", win, sentCount > 0
        ? ("含送灯 " + sentCount + " 盏（" + sentWin + "）")
        : ("主停 " + SYM[mainSym].name + " ×" + SYM[mainSym].mult));
    }
  } else {
    msg("未中，继续加油", "warn");
    setBig("0", "NO WIN");
  }

  await wait(win > 0 ? 380 : 280);
  S.spinning = false;
  refreshSpinBtn();
  if (win === 0) {
    setTimeout(() => {
      if (!S.spinning) {
        msg("投币后选择水果押注\n按「开始」跑灯");
        setBig("--", "READY");
      }
    }, 800);
  }
}
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

function rollWin(to) {
  const t0 = performance.now(), dur = 520;
  function f(t) {
    const p = Math.min((t - t0) / dur, 1);
    winDv.textContent = Math.round(to * (1 - Math.pow(1 - p, 2)));
    if (p < 1) requestAnimationFrame(f);
    else winDv.textContent = to;
  }
  requestAnimationFrame(f);
}
function showPop(title, amt, desc) {
  popTitle.textContent = title;
  popAmt.textContent = "+" + amt;
  popDesc.textContent = desc || "";
  overlay.classList.add("show");
}

/* ---------------- 按钮 ---------------- */
function refreshSpinBtn() {
  spinBtn.disabled = S.spinning || totalBet() <= 0 || totalBet() > S.credit;
}
function coinIn() {
  if (S.spinning) return;
  ac();
  setCredit(S.credit + 100);
  save();
  SFX.coin();
  toast("投币 +100");
  renderBets(); refreshSpinBtn();
}
function allIn() {
  if (S.spinning) return;
  const remain = S.credit - totalBet();
  if (remain < ORDER.length) { toast("余额不足以全押"); SFX.deny(); return; }
  const per = Math.max(1, Math.floor(remain / ORDER.length));
  ORDER.forEach(id => { S.bets[id] = betOf(id) + per; });
  renderBets(); refreshSpinBtn(); SFX.click();
}
function clearBets() {
  if (S.spinning) return;
  S.bets = {};
  renderBets(); refreshSpinBtn(); SFX.click();
}
function toggleSound() {
  S.sound = !S.sound;
  soundBtn.textContent = S.sound ? "🔊 音效" : "🔇 静音";
  save();
  if (S.sound) SFX.click();
}

/* ---------------- 初始化 ---------------- */
function init() {
  grabEls();
  load();
  initFx();
  buildBoard();
  buildBets();
  buildChips();
  buildPayTable();
  setCredit(S.credit);
  setWin(0);
  renderBets();
  refreshSpinBtn();
  soundBtn.textContent = S.sound ? "🔊 音效" : "🔇 静音";

  spinBtn.addEventListener("click", play);
  coinBtn.addEventListener("click", coinIn);
  allBtn.addEventListener("click", allIn);
  clearBtn.addEventListener("click", clearBets);
  soundBtn.addEventListener("click", toggleSound);
  popOk.addEventListener("click", () => overlay.classList.remove("show"));
  overlay.addEventListener("click", e => { if (e.target === overlay) overlay.classList.remove("show"); });
  payHead.addEventListener("click", () => payCard.classList.toggle("open"));

  document.addEventListener("keydown", e => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === " " || k === "enter") { e.preventDefault(); if (!spinBtn.disabled) play(); }
    else if (k === "c") coinIn();
    else if (k >= "1" && k <= "5") {
      const v = CHIPS[+k - 1];
      if (v) { S.chip = v; save(); markChips(); SFX.click(); }
    }
  });

}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
