/* デッドエア エンジン（最小版）
   窓の開閉・ドラッグ、タイプライター表示、常時アニメーション
   （タイムコード／波形／砂嵐）、47秒の空白で全停止、BGM（場面別ループ音源） */
"use strict";

const $ = (s) => document.querySelector(s);
const stage = $("#stage");
const taskbar = $("#taskbar");
const textWindow = $("#text-window");
const speakerEl = $("#speaker");
const speakerFaceEl = $("#speaker-face");
const SPEAKER_FACES = {
  "相沢 透": "assets/img/aizawa-toru.png",
  "桐生 凛": "assets/img/kiryu-rin.png"
};
const textEl = $("#text-body");
const choicesEl = $("#choices");
const nextEl = $("#next-indicator");
const timecodeEl = $("#timecode");

let zCounter = 10;
let frozen = false;
let started = false;

/* ---------- 背景カメラグリッド ---------- */
const CAM_NAMES = ["CAM-01 港湾入口", "CAM-02 旧市街", "CAM-03 商業ビル", "CAM-04 北ゲート",
  "CAM-05 埋立地東", "CAM-06 駅前", "CAM-07 建設現場", "CAM-08 防波堤",
  "CAM-09 中央通り", "CAM-10 倉庫街", "CAM-11 連絡橋", "CAM-12 市役所前"];
const camTiles = [];
const CAM_IMAGES = [
  "assets/img/cam-port.png",
  "assets/img/cam-north-gate.png",
  "assets/img/key-visual.png"
];
(function buildCamGrid() {
  const grid = $("#cam-grid");
  CAM_NAMES.forEach((name, i) => {
    const tile = document.createElement("div");
    tile.className = "cam-tile";
    tile.style.backgroundImage =
      `linear-gradient(rgba(5,8,12,.28), rgba(5,8,12,.42)), url("${CAM_IMAGES[i % CAM_IMAGES.length]}")`;
    tile.style.backgroundPosition = `${(i % 4) * 33}% ${(Math.floor(i / 4)) * 50}%`;
    tile.innerHTML = `<span class="cam-label">${name}</span>
      <div class="silhouette"></div>
      <canvas class="noise" width="160" height="100"></canvas>
      <span class="cam-clock"></span>`;
    grid.appendChild(tile);
    camTiles.push(tile);
  });
})();

function drawNoise(canvas) {
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/* 時々どこか1タイルが砂嵐になる */
setInterval(() => {
  if (frozen || !started) return;
  camTiles.forEach((t) => t.classList.remove("static"));
  if (Math.random() < 0.72) {
    const tile = camTiles[(Math.random() * camTiles.length) | 0];
    tile.classList.add("static");
    drawNoise(tile.querySelector("canvas.noise"));
  }
}, 1400);

/* ---------- 架空時計（02:46:52 から進む） ---------- */
let clockBase = Date.now();
let clockOffsetMs = (2 * 3600 + 46 * 60 + 52) * 1000;
let frozenAtMs = null;
function clockNowMs() {
  if (frozenAtMs !== null) return frozenAtMs;
  return clockOffsetMs + (Date.now() - clockBase);
}
function fmtClock(ms, withFrames) {
  const totalSec = Math.floor(ms / 1000);
  const h = String(Math.floor(totalSec / 3600) % 24).padStart(2, "0");
  const m = String(Math.floor(totalSec / 60) % 60).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  if (!withFrames) return `${h}:${m}:${s}`;
  const f = String(Math.floor((ms % 1000) / 40)).padStart(2, "0");
  return `${h}:${m}:${s}:${f}`;
}

/* ---------- 波形描画 ---------- */
function drawWave(canvas, t) {
  const ctx = canvas.getContext("2d");
  const { width: w, height: h } = canvas;
  const mode = canvas.dataset.mode || "radio";
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(70,90,110,.35)";
  ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  ctx.strokeStyle = mode === "voice" ? "#c8d8e4" : "#8fb8d8";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = 0; x < w; x += 2) {
    const p = x / w;
    let amp;
    if (mode === "voice") {
      /* 声の塊と、返事の「間」が規則的に並ぶ波形 */
      const seg = (p * 6 + t * 0.00004) % 1;
      const inVoice = seg < 0.42;
      amp = inVoice
        ? Math.abs(Math.sin(p * 90 + t * 0.01)) * (0.35 + 0.6 * Math.abs(Math.sin(p * 23)))
        : 0.015;
    } else if (mode === "title") {
      amp = Math.abs(Math.sin(p * 14 + t * 0.0016)) * Math.abs(Math.sin(p * 47 - t * 0.004)) * 0.9 + 0.03;
    } else {
      amp = 0.05 + Math.abs(Math.sin(p * 60 + t * 0.008)) * 0.16 * (0.4 + 0.6 * Math.random());
    }
    const y = h / 2 + (Math.random() < 0.5 ? -1 : 1) * amp * h * 0.44;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function rafLoop(t) {
  requestAnimationFrame(rafLoop);
  if (frozen) return;
  timecodeEl.textContent = fmtClock(clockNowMs(), true);
  const clockText = fmtClock(clockNowMs(), false);
  camTiles.forEach((tile) => { tile.querySelector(".cam-clock").textContent = clockText; });
  document.querySelectorAll("canvas.wave-canvas").forEach((c) => {
    if (c.offsetParent !== null) drawWave(c, t);
  });
  const staticTile = document.querySelector(".cam-tile.static canvas.noise");
  if (staticTile && Math.random() < 0.5) drawNoise(staticTile);
}
requestAnimationFrame(rafLoop);

/* ---------- 窓 ---------- */
const openWindows = new Map();
function openWindow(id) {
  if (openWindows.has(id)) { focusWindow(openWindows.get(id)); return openWindows.get(id); }
  const def = WINDOWS[id];
  if (!def) return null;
  const win = document.createElement("section");
  win.className = "win" + (def.amber ? " amber" : "");
  win.dataset.winId = id;
  win.style.left = def.pos.left;
  win.style.top = def.pos.top;
  win.style.zIndex = ++zCounter;
  win.innerHTML = `
    <div class="win-head">
      <span class="win-title">${def.title}</span>
      <button class="win-close" type="button" aria-label="閉じる">×</button>
    </div>
    <div class="win-body">${def.body}</div>`;
  stage.appendChild(win);
  openWindows.set(id, win);
  requestAnimationFrame(() => win.classList.add("open"));
  focusWindow(win);
  addTaskChip(id, def.title);
  win.addEventListener("pointerdown", () => focusWindow(win));
  win.querySelector(".win-close").addEventListener("click", (e) => {
    e.stopPropagation();
    closeWindow(id);
  });
  makeDraggable(win, win.querySelector(".win-head"));
  return win;
}
function closeWindow(id) {
  const win = openWindows.get(id);
  if (!win) return;
  win.classList.add("closing");
  openWindows.delete(id);
  setTimeout(() => win.remove(), 240);
}
function focusWindow(win) {
  document.querySelectorAll(".win.focused").forEach((w) => w.classList.remove("focused"));
  win.classList.add("focused");
  win.style.zIndex = ++zCounter;
}
function makeDraggable(win, handle) {
  handle.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".win-close")) return;
    const rect = win.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const dx = e.clientX - rect.left;
    const dy = e.clientY - rect.top;
    win.style.left = (rect.left - stageRect.left) + "px";
    win.style.top = (rect.top - stageRect.top) + "px";
    const move = (ev) => {
      const x = Math.min(Math.max(ev.clientX - stageRect.left - dx, -rect.width + 80), stageRect.width - 60);
      const y = Math.min(Math.max(ev.clientY - stageRect.top - dy, 0), stageRect.height - 44);
      win.style.left = x + "px";
      win.style.top = y + "px";
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
}
const taskChips = new Map();
function addTaskChip(id, title) {
  if (taskChips.has(id)) return;
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "task-chip";
  chip.textContent = title.split(" — ")[0];
  chip.addEventListener("click", () => openWindow(id));
  taskbar.appendChild(chip);
  taskChips.set(id, chip);
}

/* ---------- テキスト送り ---------- */
let typeTimer = null;
let typing = false;
let currentFullText = "";
function showText(who, text) {
  return new Promise((resolve) => {
    speakerEl.textContent = who || "";
    speakerEl.classList.toggle("amber", who === "佐伯 厳");
    const face = SPEAKER_FACES[who];
    speakerFaceEl.hidden = !face;
    if (face) speakerFaceEl.src = face;
    textWindow.classList.toggle("has-face", !!face);
    currentFullText = text;
    textEl.textContent = "";
    nextEl.style.visibility = "hidden";
    typing = true;
    let i = 0;
    clearInterval(typeTimer);
    typeTimer = setInterval(() => {
      i += 1;
      textEl.textContent = text.slice(0, i);
      if (i >= text.length) finishTyping(resolve);
    }, 26);
    pendingAdvance = () => {
      if (typing) { finishTyping(resolve); return false; }
      resolve();
      return true;
    };
  });
}
function finishTyping(resolve) {
  clearInterval(typeTimer);
  typing = false;
  textEl.textContent = currentFullText;
  nextEl.style.visibility = "visible";
  pendingAdvance = () => { resolve(); return true; };
}
let pendingAdvance = null;
function advance() {
  if (!started || frozen) return;
  if (choicesEl.children.length > 0) return; /* 選択待ちの間は進まない */
  if (pendingAdvance) {
    const done = pendingAdvance;
    if (done()) pendingAdvance = null;
  }
}
textWindow.addEventListener("click", advance);
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); advance(); }
});

/* ---------- 選択肢 ---------- */
function showChoices(options) {
  return new Promise((resolve) => {
    choicesEl.innerHTML = "";
    nextEl.style.visibility = "hidden";
    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.textContent = opt.label;
      btn.disabled = !!opt.disabled;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        choicesEl.innerHTML = "";
        resolve(opt.id);
      });
      choicesEl.appendChild(btn);
    });
  });
}

/* ---------- 47秒の空白（全アニメーション停止） ---------- */
function silenceScene() {
  return new Promise((resolve) => {
    const overlay = $("#silence-overlay");
    const canvas = $("#silence-wave");
    const ctx = canvas.getContext("2d");
    /* 平らな波形を一度だけ描く */
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#39434d";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();

    frozen = true;
    frozenAtMs = (2 * 3600 + 47 * 60) * 1000;
    document.body.classList.add("frozen");
    textWindow.hidden = true;
    overlay.hidden = false;
    bgmForSilence(true);
    /* 実際は47秒。最小版では約6秒に短縮（資料の設計どおり） */
    setTimeout(() => {
      overlay.hidden = true;
      document.body.classList.remove("frozen");
      frozen = false;
      /* 時計は47秒進んでいる */
      clockOffsetMs = (2 * 3600 + 47 * 60 + 47) * 1000;
      clockBase = Date.now();
      frozenAtMs = null;
      textWindow.hidden = false;
      bgmForSilence(false);
      resolve();
    }, 6000);
  });
}

/* ---------- ゲート ---------- */
async function recordsGate() {
  const remaining = new Map(RECORD_GATE.map((r) => [r.id, r]));
  while (remaining.size > 0) {
    speakerEl.textContent = "";
    speakerFaceEl.hidden = true;
    textWindow.classList.remove("has-face");
    textEl.textContent = remaining.size === RECORD_GATE.length
      ? "どの記録から開く？"
      : `あと${remaining.size}件。どの記録を開く？`;
    nextEl.style.visibility = "hidden";
    const id = await showChoices(
      RECORD_GATE.map((r) => ({
        id: r.id,
        label: (remaining.has(r.id) ? "▸ " : "✓ ") + r.label,
        disabled: !remaining.has(r.id)
      }))
    );
    const rec = remaining.get(id);
    remaining.delete(id);
    openWindow(id);
    for (const line of rec.lines) await showText(line.who, line.text);
  }
}

async function compareGate() {
  for (;;) {
    speakerEl.textContent = "";
    speakerFaceEl.hidden = true;
    textWindow.classList.remove("has-face");
    textEl.textContent = "突き合わせる記録を二つ選んで、「照合する」を押してほしい。";
    nextEl.style.visibility = "hidden";
    const selected = new Set();
    const picked = await new Promise((resolve) => {
      choicesEl.innerHTML = "";
      const buttons = new Map();
      COMPARE_GATE.options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.textContent = opt.label;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (selected.has(opt.id)) { selected.delete(opt.id); btn.classList.remove("selected"); }
          else if (selected.size < 2) { selected.add(opt.id); btn.classList.add("selected"); }
          runBtn.disabled = selected.size !== 2;
        });
        buttons.set(opt.id, btn);
        choicesEl.appendChild(btn);
      });
      const runBtn = document.createElement("button");
      runBtn.type = "button";
      runBtn.className = "choice-btn";
      runBtn.textContent = "照合する";
      runBtn.disabled = true;
      runBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        choicesEl.innerHTML = "";
        resolve([...selected].sort().join("+"));
      });
      choicesEl.appendChild(runBtn);
    });
    const correctKey = [...COMPARE_GATE.correct].sort().join("+");
    if (picked === correctKey) {
      for (const line of COMPARE_GATE.correctLines) {
        (line.open || []).forEach(openWindow);
        await showText(line.who, line.text);
      }
      return;
    }
    await showText("相沢 透", COMPARE_GATE.wrongLines[picked] || "時刻が合わない。選び直そう。");
  }
}

/* ---------- 本編 ---------- */
async function runScenario() {
  textWindow.hidden = false;
  for (const step of SCENARIO) {
    (step.open || []).forEach(openWindow);
    (step.close || []).forEach(closeWindow);
    await showText(step.who, step.text);
    if (step.effect === "silence") await silenceScene();
    if (step.gate === "records") await recordsGate();
    if (step.gate === "compare") await compareGate();
    if (step.effect === "end") {
      textWindow.hidden = true;
      $("#end-screen").hidden = false;
      playBgm("ending", 2000);
    }
  }
}

$("#start-button").addEventListener("click", () => {
  $("#title-screen").style.display = "none";
  started = true;
  clockBase = Date.now();
  playBgm("investigation", 1600);
  runScenario();
});
$("#restart-button").addEventListener("click", () => location.reload());

/* ---------- BGM：場面別ループ音源（assets/bgm/） ----------
   オリジナル作曲をローカルでレンダリングした音源（tools/make_bgm.py）。
   タイトル＝静かなバラード、捜査＝乾いたピアノトリオ、終了＝温かいエレピ。
   47秒の空白では止まり、復帰で戻る。SOUNDボタンでオン／オフ。
   ブラウザの自動再生制限のため、最初のクリック／タップ／キー入力で鳴り始める。 */
const BGM_EXT = (() => {
  const probe = document.createElement("audio");
  return probe.canPlayType('audio/ogg; codecs="vorbis"') ? "ogg" : "mp3";
})();
const BGM_TRACKS = {
  title:         { file: "assets/bgm/title",         volume: 0.5 },
  investigation: { file: "assets/bgm/investigation", volume: 0.42 },
  ending:        { file: "assets/bgm/ending",        volume: 0.5 }
};
let bgmOn = true;
let bgmActive = "title";
const bgmPlayers = {};
const bgmFadeTimers = {};
for (const [name, track] of Object.entries(BGM_TRACKS)) {
  const audio = new Audio(`${track.file}.${BGM_EXT}`);
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = 0;
  bgmPlayers[name] = audio;
}
function fadeBgm(name, target, ms, done) {
  const audio = bgmPlayers[name];
  clearInterval(bgmFadeTimers[name]);
  const from = audio.volume;
  const steps = Math.max(1, Math.round(ms / 50));
  let step = 0;
  bgmFadeTimers[name] = setInterval(() => {
    step += 1;
    audio.volume = from + (target - from) * (step / steps);
    if (step >= steps) {
      clearInterval(bgmFadeTimers[name]);
      if (done) done();
    }
  }, 50);
}
function playBgm(name, fadeMs = 1400) {
  const prev = bgmActive;
  bgmActive = name;
  if (!bgmOn || frozen) return;
  const audio = bgmPlayers[name];
  if (prev !== name && !bgmPlayers[prev].paused) {
    fadeBgm(prev, 0, fadeMs, () => bgmPlayers[prev].pause());
  }
  if (audio.paused) {
    audio.play().catch(() => { /* 次の操作で再試行する */ });
  }
  fadeBgm(name, BGM_TRACKS[name].volume, fadeMs);
}
function bgmForSilence(entering) {
  const audio = bgmPlayers[bgmActive];
  if (entering) {
    fadeBgm(bgmActive, 0, 350, () => { if (frozen) audio.pause(); });
  } else if (bgmOn) {
    audio.play().catch(() => {});
    fadeBgm(bgmActive, BGM_TRACKS[bgmActive].volume, 1000);
  }
}
/* 最初の操作でタイトルBGMを開始（開始ボタン・SOUNDボタン自体は除く） */
function unlockBgm(e) {
  if (e.target.closest("#sound-toggle, #start-button, #restart-button")) return;
  if (bgmOn && !frozen && bgmPlayers[bgmActive].paused) playBgm(bgmActive, 1200);
}
document.addEventListener("pointerdown", unlockBgm);
document.addEventListener("keydown", unlockBgm);
$("#sound-toggle").addEventListener("click", (e) => {
  e.stopPropagation();
  bgmOn = !bgmOn;
  e.currentTarget.textContent = bgmOn ? "SOUND: ON" : "SOUND: OFF";
  const audio = bgmPlayers[bgmActive];
  if (bgmOn) {
    if (!frozen) {
      audio.play().catch(() => {});
      fadeBgm(bgmActive, BGM_TRACKS[bgmActive].volume, 800);
    }
  } else {
    fadeBgm(bgmActive, 0, 300, () => { if (!bgmOn) audio.pause(); });
  }
});
/* 動作確認用（verify/playthrough.js が読む） */
window.__deadAirBgm = () => ({
  track: bgmActive,
  on: bgmOn,
  paused: bgmPlayers[bgmActive].paused,
  volume: bgmPlayers[bgmActive].volume,
  time: bgmPlayers[bgmActive].currentTime
});
