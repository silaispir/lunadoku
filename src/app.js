// UI: screens, board interaction, rewards and animations.
import { BOXES, groups, peers } from "./sudoku.js";
import {
  HINT_PACKS, LEVEL_COUNT, MAX_LIVES, STICKERS, STICKER_NAMES, WORLDS, buyHints, clearedCount, isUnlocked, levelPuzzle,
  choosePiece, newSave, ownsPiece, pieceUnlocked, recordWin, scoreOf, spendHint, stickersUnlocked, worldOf,
  adViews, addAdView, isBotLevel, setNumbers, upgradeSave,
} from "./levels.js";
import { adsAvailable, initAds, showRewarded } from "./ads.js";
import { BOT_FACE, COIN, HERO, MARK_X, PIECES, STICKER_SPRITES, SYMBOLS, SYMBOL_NAMES, botPiecesFor, findPiece, happyOf, toDataURL } from "./sprites.js";
import { play, setSound } from "./audio.js";
import { R_LEVEL_COUNT, R_WORLDS, isRegionUnlocked, regionLevel, rWorldOf } from "./regions.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const SAVE_KEY = "lunadoku.save.v1";
let mode = "sudoku"; // which game the win/lose modals belong to

// --- images
const IMG = {
  sym: SYMBOLS.map((s) => toDataURL(s, 6)),
  sticker: Object.fromEntries(Object.entries(STICKER_SPRITES).map(([k, s]) => [k, toDataURL(s, 6)])),
  coin: toDataURL(COIN, 4),
  hero: toDataURL(HERO, 1),
};
IMG.heart = IMG.sym[2];
IMG.star = IMG.sym[1];
// 1 sprite pixel = 1 image pixel; shown at an integer multiple of device pixels so every pixel is the same size
IMG.raw = SYMBOLS.map((s) => toDataURL(s, 1));
IMG.botFace = toDataURL(BOT_FACE, 1);
IMG.x = toDataURL(MARK_X, 1);
const XMARK = `<img class="x-inline" src="${IMG.x}" alt="çarpı" />`;
const pieceImgs = new Map();
/** 1:1 image of a piece (made on first use, so the bot's endless pieces cost nothing up front). */
function pieceImg(p) {
  if (!pieceImgs.has(p.id)) pieceImgs.set(p.id, toDataURL(p.sprite, 1));
  return pieceImgs.get(p.id);
}
const happyImgs = new Map();
/** The piece smiling with closed eyes (see happyFace), or null for pieces without a face. */
function pieceHappyImg(p) {
  if (!happyImgs.has(p.id)) {
    const face = happyOf(p);
    happyImgs.set(p.id, face ? toDataURL(face, 1) : null);
  }
  return happyImgs.get(p.id);
}

/** Largest CSS size <= target that maps each sprite pixel to a whole number of device pixels. */
function crisp(spriteW, targetCss) {
  const d = window.devicePixelRatio || 1;
  return (Math.max(1, Math.floor((targetCss * d) / spriteW)) * spriteW) / d;
}
/** Size every <img data-px> inside root: data-size (css px) or data-frac of its parent's box. */
function fitPixels(root = document) {
  for (const img of root.querySelectorAll("img[data-px]")) {
    const box = img.parentElement;
    const target = img.dataset.size ? +img.dataset.size : Math.min(box.clientWidth, box.clientHeight) * (+img.dataset.frac || 0.8);
    if (!target) continue;
    const size = crisp(+img.dataset.px, target);
    img.style.width = img.style.height = `${size}px`;
  }
}
addEventListener("resize", () => {
  snapAll();
  fitPixels();
});

// --- crisp boards: on phones the device pixel ratio is often 2.625 or 2.75, so a "1fr" grid puts
// cells at fractional device pixels and nearest-neighbour scaling makes some sprite pixels wider
// than others. Boards and the symbol pad are therefore sized in whole (even) device pixels and
// nudged so they start exactly on a device pixel.
const dpr = () => window.devicePixelRatio || 1;
const evenFloor = (v) => Math.max(2, Math.floor(v / 2) * 2);

/** Move `el` (with the CSS `translate` property) so the top-left corner of `probe` sits on a device pixel. */
function alignToDevice(el, probe = el) {
  if (!el || !probe || !el.isConnected) return;
  const screen = el.closest(".screen, .modal") || document.body;
  const run = () => {
    el.style.translate = "";
    const r = probe.getBoundingClientRect(), d = dpr();
    const fx = r.left * d - Math.round(r.left * d), fy = r.top * d - Math.round(r.top * d);
    if (Math.abs(fx) > 0.01 || Math.abs(fy) > 0.01) el.style.translate = `${-fx / d}px ${-fy / d}px`;
  };
  // measure once the screen's entrance animation (a transform) has finished
  const anims = screen.getAnimations ? screen.getAnimations().filter((a) => a.playState === "running") : [];
  if (anims.length) Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(run);
  else requestAnimationFrame(run);
}

/** Size a board grid so every cell is the same even number of device pixels. */
function snapBoard(board, n) {
  const box = board.parentElement, wrap = box.parentElement, d = dpr();
  const border = Math.max(2, Math.round(3 * d)) / d;
  box.style.borderWidth = `${border}px`;
  const gapDev = Math.max(1, Math.round(d));
  const avail = Math.min(wrap.clientWidth - 8, 440) - 2 * border;
  const cellDev = evenFloor((avail * d - gapDev * (n - 1)) / n);
  const inner = (cellDev * n + gapDev * (n - 1)) / d;
  box.style.width = box.style.height = `${inner + 2 * border}px`;
  board.style.gridTemplateColumns = board.style.gridTemplateRows = `repeat(${n}, ${cellDev / d}px)`;
  board.style.gap = `${gapDev / d}px`;
  board.dataset.cell = cellDev;
  alignToDevice(box, board);
}

/** Size the symbol pad's keys in even device pixels too. */
function snapPad(pad, cols) {
  const d = dpr(), gapDev = Math.round(10 * d);
  const keyDev = evenFloor(((pad.clientWidth - 8) * d - gapDev * (cols - 1)) / cols);
  pad.style.gridTemplateColumns = `repeat(${cols}, ${keyDev / d}px)`;
  pad.style.gap = `${gapDev / d}px`;
  pad.style.justifyContent = "center";
  alignToDevice(pad, pad.firstElementChild);
}

function snapAll() {
  if (G && !$("#game").hidden) {
    snapBoard($("#board"), G.size);
    snapPad($("#pad"), PAD_COLS[G.size]);
    for (let i = 0; i < G.size * G.size; i++) if (!G.grid[i] && G.notes[i].size) renderCell(i);
  }
  if (R && !$("#rgame").hidden) snapBoard($("#rboard"), R.n);
}

/** Thick lines over a plain n x n grid, so all squares stay equal. edges: [[x1,y1,x2,y2]] in cell units. */
function drawLines(svg, n, edges) {
  svg.setAttribute("viewBox", `0 0 ${n} ${n}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.innerHTML = edges
    .map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke-width="3" vector-effect="non-scaling-stroke"/>`)
    .join("");
}
const pieceOf = (id) => findPiece(id) || PIECES[0];
// a pixel "play" triangle drawn with CSS: the ▶ character turns into a colour emoji box on Android and iOS
const PLAY = `<i class="play" aria-hidden="true"></i>`;

// =====================================================================
// Ay Botu: after the 500 made-ahead levels of a mode, the bot makes each new level on this device
// (in a worker, see bot-worker.js). Boards it made are kept, so a level never has to be made twice.
// =====================================================================
const BOT_KEY = "lunadoku.bot.v1";
let botStore = {};
try {
  botStore = JSON.parse(localStorage.getItem(BOT_KEY)) || {};
} catch {
  botStore = {};
}
let botWorker = null, botSeq = 0;
const botWaiting = new Map(), botPending = new Map();

function botLocal(mode, k) {
  return import("./bot.js").then((b) => (mode === "sudoku" ? b.makeBotSudoku(k) : b.makeBotRegion(k)));
}
function botStartWorker() {
  if (botWorker !== null) return botWorker;
  try {
    botWorker = new Worker(new URL("./bot-worker.js", import.meta.url), { type: "module" });
    botWorker.onmessage = ({ data }) => {
      botWaiting.get(data.id)?.resolve(data.data);
      botWaiting.delete(data.id);
    };
    botWorker.onerror = () => {
      // no module workers here: make the waiting levels on the main thread instead
      botWorker = false;
      for (const [id, w] of botWaiting) botLocal(w.mode, w.k).then(w.resolve);
      botWaiting.clear();
    };
  } catch {
    botWorker = false;
  }
  return botWorker;
}
/** The bot's board for the k-th bot level of `mode` ("sudoku" | "regions"). */
function botBoard(mode, k) {
  const key = `${mode}:${k}`;
  if (botStore[key]) return Promise.resolve(botStore[key]);
  if (botPending.has(key)) return botPending.get(key);
  const job = new Promise((resolve) => {
    const w = botStartWorker();
    if (!w) return botLocal(mode, k).then(resolve);
    const id = ++botSeq;
    botWaiting.set(id, { resolve, mode, k });
    w.postMessage({ id, mode, k });
  }).then((data) => {
    botStore[key] = data;
    // keep the newest 40 boards per mode
    const keys = Object.keys(botStore).filter((x) => x.startsWith(`${mode}:`)).sort((a, b) => +b.split(":")[1] - +a.split(":")[1]);
    keys.slice(40).forEach((x) => delete botStore[x]);
    try {
      localStorage.setItem(BOT_KEY, JSON.stringify(botStore));
    } catch {
      /* storage full: the board is still used this session */
    }
    botPending.delete(key);
    return data;
  });
  botPending.set(key, job);
  return job;
}
/** Waits for a bot level, showing the bot at work if it takes more than a moment. */
async function botLevel(mode, k) {
  const job = botBoard(mode, k);
  const wait = setTimeout(() => {
    $("#bot-face").src = IMG.botFace;
    fitPixels($("#botwait"));
    $("#botwait").hidden = false;
  }, 150);
  const data = await job;
  clearTimeout(wait);
  $("#botwait").hidden = true;
  return data;
}

// --- save game
function loadSave() {
  try {
    return upgradeSave({ ...newSave(), ...JSON.parse(localStorage.getItem(SAVE_KEY)) });
  } catch {
    return newSave();
  }
}
const save = loadSave();
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));
setSound(save.sound);

// --- screens
function show(id) {
  $$(".screen").forEach((s) => (s.hidden = s.id !== id));
  $$(".modal").forEach((m) => (m.hidden = true));
  ({ home: renderHome, map: renderMap, rmap: renderRMap, stickers: renderStickers, scores: renderScores }[id] || (() => {}))();
  updateCoins();
  stagger($$(`#${id} .stagger > *`));
}
document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go) {
    play("tap");
    // modal "Bölümler" buttons go back to the map of the mode being played
    show(go.dataset.go === "map" && go.closest(".modal") && mode === "regions" ? "rmap" : go.dataset.go);
  }
});

function updateCoins() {
  $$("[data-coins]").forEach((el) => (el.textContent = save.coins));
  $$(".coin-img").forEach((el) => (el.src = IMG.coin));
  renderHints();
}

function toast(text) {
  const t = $("#toast");
  t.hidden = false;
  t.textContent = text;
  t.style.animation = "none";
  void t.offsetWidth;
  t.style.animation = "";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2000);
}

function nextLevel() {
  for (let l = 1; ; l++) if (!save.stars[l]) return l;
}

// --- home
function renderHome() {
  $("#hero").src = IMG.hero;
  $("#hero").dataset.size = innerHeight < 800 ? 128 : 160; // keep the whole menu on short phones
  fitPixels($("#home"));
  const cleared = clearedCount(save);
  const stars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  $("#progress-text").textContent = cleared
    ? `${cleared} bölüm · ${stars + Object.values(save.rstars || {}).reduce((a, b) => a + b, 0)} yıldız`
    : "İlk bölüm seni bekliyor!";
  $("#play").textContent = Object.keys(save.stars).length ? `Sudoku · ${nextLevel()}` : "Sudoku";
  $("#play-regions").textContent = Object.keys(save.rstars || {}).length ? `Ay Bölgeleri · ${nextRLevel()}` : "Ay Bölgeleri";
  const snd = $("#toggle-sound"), num = $("#toggle-numbers");
  snd.setAttribute("aria-pressed", save.sound);
  snd.textContent = `Ses: ${save.sound ? "açık" : "kapalı"}`;
  num.setAttribute("aria-pressed", save.numbers);
  num.textContent = `Rakamlar: ${save.numbers ? "açık" : "kapalı"}`;
}
$("#play").addEventListener("click", () => startLevel(nextLevel()));
$("#play-regions").addEventListener("click", () => startRLevel(nextRLevel()));
$("#toggle-sound").addEventListener("click", () => {
  save.sound = !save.sound;
  setSound(save.sound);
  persist();
  renderHome();
  play("tap");
});
$("#toggle-numbers").addEventListener("click", () => {
  setNumbers(save, !save.numbers);
  persist();
  renderHome();
  play("tap");
});

// --- level map
function worldHTML(w, levels, starsOf) {
  let got = 0;
  for (let l = w.from; l <= w.to; l++) got += starsOf(l) || 0;
  const max = (w.to - w.from + 1) * 3;
  return `<div class="world"><h3>${w.name} <small>${w.size}×${w.size}</small><span class="wstars">★ ${got}/${max}</span></h3>
    <div class="wbar"><i style="width:${(got / max) * 100}%"></i></div><div class="levels stagger">${levels.join("")}</div></div>`;
}
/** The bot's endless world: every level played so far, then a few locked ones to come. */
function botWorldHTML(from, next, starsOf, attr, unlocked) {
  const to = Math.ceil((Math.max(next, from) + 8 - from + 1) / 4) * 4 + from - 1;
  let got = 0;
  const levels = [];
  for (let l = from; l <= to; l++) {
    const s = starsOf(l) || 0;
    got += s;
    const cls = !unlocked(l) ? "locked" : l === next && !s ? "next" : "";
    levels.push(`<button class="level bot ${cls}" ${attr}="${l}">${l}<span class="lstars">${"★".repeat(s)}</span></button>`);
  }
  return `<div class="world bot-world"><h3><img class="bot-ico" src="${IMG.botFace}" data-px="16" data-size="32" alt="" />Ay Botu Dünyası
      <small>sonsuz</small><span class="wstars">★ ${got}</span></h3>
    <p class="bot-note">Hazır bölümler bitince Ay Botu her bölümü senin için yeni üretir. Bölümler hiç bitmez!</p>
    <div class="levels stagger">${levels.join("")}</div></div>`;
}
function renderMap() {
  const next = nextLevel();
  $("#worlds").innerHTML = WORLDS.map((w) => {
    const levels = [];
    for (let l = w.from; l <= w.to; l++) {
      const s = save.stars[l] || 0;
      const cls = !isUnlocked(save, l) ? "locked" : l === next && !s ? "next" : "";
      levels.push(`<button class="level ${cls}" data-level="${l}">${l}<span class="lstars">${"★".repeat(s)}</span></button>`);
    }
    return worldHTML(w, levels, (l) => save.stars[l]);
  }).join("") + botWorldHTML(LEVEL_COUNT + 1, next, (l) => save.stars[l], "data-level", (l) => isUnlocked(save, l));
  fitPixels($("#worlds"));
}
$("#worlds").addEventListener("click", (e) => {
  const b = e.target.closest("[data-level]");
  if (!b) return;
  const l = +b.dataset.level;
  if (!isUnlocked(save, l)) {
    toast("Önce önceki bölümü bitir");
    play("wrong");
    return;
  }
  play("tap");
  startLevel(l);
});

// --- stickers
let freshSticker = null;
function renderStickers() {
  const have = new Set(stickersUnlocked(clearedCount(save)));
  $("#sticker-count").textContent = `${have.size}/${STICKERS.length}`;
  $("#sticker-grid").innerHTML = STICKERS.map((k, i) => {
    const on = have.has(k);
    return `<div class="sticker ${on ? "" : "locked"} ${k === freshSticker ? "fresh" : ""}">
      <img src="${IMG.sticker[k]}" alt="" /><span>${on ? STICKER_NAMES[k] : `${(i + 1) * 3}. bölümde`}</span></div>`;
  }).join("");
  freshSticker = null;
}

// --- game
let G = null;

async function startLevel(level) {
  mode = "sudoku";
  const bot = isBotLevel(level) ? await botLevel("sudoku", level - LEVEL_COUNT - 1) : null;
  const p = levelPuzzle(level, bot);
  if (level >= LEVEL_COUNT) botBoard("sudoku", level - LEVEL_COUNT); // the bot gets the next one ready
  G = {
    level, size: p.size, solution: p.solution, given: p.puzzle.map(Boolean), grid: p.puzzle.slice(),
    notes: p.puzzle.map(() => new Set()), sparkles: new Set(p.sparkles), sparklesEarned: 0,
    lives: MAX_LIVES, mistakes: 0, selected: -1, notesMode: false, over: false,
  };
  show("game");
  $("#level-title").textContent = `Bölüm ${level}`;
  $("#world-name").textContent = worldOf(level).name;
  $("#tool-notes").setAttribute("aria-pressed", "false");
  buildBoard();
  buildPad();
  renderHearts();
  renderProgress();
  stagger($$("#board .cell"), 6);
  select(G.grid.findIndex((v) => !v));
}

function symbolHTML(v, cls = "sym") {
  return save.numbers ? `<span class="num">${v}</span>` : `<img class="${cls}" src="${IMG.raw[v - 1]}" data-px="12" data-frac="${cls ? 0.78 : 0.7}" alt="${SYMBOL_NAMES[v - 1]}" />`;
}

function buildBoard() {
  const n = G.size, [br, bc] = BOXES[n];
  const board = $("#board");
  board.style.setProperty("--n", n);
  board.innerHTML = "";
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n;
    const cell = document.createElement("button");
    cell.className = "cell";
    cell.dataset.i = i;
    cell.setAttribute("role", "gridcell");
    board.appendChild(cell);
  }
  const edges = [];
  for (let k = bc; k < n; k += bc) edges.push([k, 0, k, n]);
  for (let k = br; k < n; k += br) edges.push([0, k, n, k]);
  drawLines($("#board-lines"), n, edges);
  snapBoard(board, n);
  for (let i = 0; i < n * n; i++) renderCell(i);
}

function renderCell(i) {
  const cell = $(`#board .cell[data-i="${i}"]`);
  const v = G.grid[i];
  cell.classList.toggle("given", G.given[i]);
  cell.classList.toggle("sparkle", G.sparkles.has(i) && !v);
  if (v) {
    cell.innerHTML = symbolHTML(v);
    fitPixels(cell);
    cell.setAttribute("aria-label", SYMBOL_NAMES[v - 1]);
  } else if (G.notes[i].size) {
    // notes sit on their own small grid of even device pixels so the tiny symbols stay crisp too
    const d = dpr(), nc = G.size > 9 ? 4 : 3, cellDev = +$("#board").dataset.cell || 40;
    const pitch = evenFloor((cellDev - 2 * Math.round(2 * d)) / nc);
    const imgDev = pitch >= 12 ? Math.floor((pitch * 0.92) / 12) * 12 || 12 : pitch;
    const off = Math.floor((cellDev - pitch * nc) / 2) / d;
    const marks = [...Array(G.size)].map((_, k) =>
      G.notes[i].has(k + 1)
        ? (save.numbers ? `<span>${k + 1}</span>` : `<img src="${IMG.raw[k]}" style="width:${imgDev / d}px;height:${imgDev / d}px" alt="" />`)
        : "<span></span>");
    cell.innerHTML = `<div class="notes" style="--nc:${nc};inset:${off}px auto auto ${off}px;grid-template-columns:repeat(${nc},${pitch / d}px);grid-auto-rows:${pitch / d}px">${marks.join("")}</div>`;
    cell.setAttribute("aria-label", "notlar");
  } else {
    cell.innerHTML = "";
    cell.setAttribute("aria-label", "boş");
  }
}

const PAD_COLS = { 4: 4, 6: 6, 8: 4, 9: 5, 10: 5, 12: 6 };
function buildPad() {
  const pad = $("#pad");
  pad.style.setProperty("--cols", PAD_COLS[G.size]);
  pad.innerHTML = "";
  for (let v = 1; v <= G.size; v++) {
    const b = document.createElement("button");
    b.className = "key";
    b.dataset.v = v;
    b.setAttribute("aria-label", SYMBOL_NAMES[v - 1]);
    b.innerHTML = `${symbolHTML(v, "")}<span class="left"></span>`;
    pad.appendChild(b);
  }
  snapPad(pad, PAD_COLS[G.size]);
  fitPixels(pad);
  renderPad();
}

function renderPad() {
  for (const b of $$("#pad .key")) {
    const v = +b.dataset.v;
    const left = G.size - G.grid.filter((x) => x === v).length;
    b.classList.toggle("done", left === 0);
    b.querySelector(".left").textContent = left || "";
  }
}

function renderHearts() {
  $("#hearts").innerHTML = [...Array(MAX_LIVES)]
    .map((_, k) => `<img src="${IMG.raw[2]}" data-px="12" data-size="26" alt="" class="${k >= G.lives ? "lost" : ""}" />`).join("");
  fitPixels($("#hearts"));
}

function select(i) {
  if (!G || i < 0) return;
  G.selected = i;
  const pe = new Set(peers(G.size)[i]);
  const v = G.grid[i];
  for (const cell of $$("#board .cell")) {
    const j = +cell.dataset.i;
    cell.classList.toggle("selected", j === i);
    cell.classList.toggle("peer", pe.has(j));
    cell.classList.toggle("same", !!v && j !== i && G.grid[j] === v);
  }
}

function animate(i, cls) {
  const cell = $(`#board .cell[data-i="${i}"]`);
  cell.classList.remove(cls);
  void cell.offsetWidth;
  cell.classList.add(cls);
  setTimeout(() => cell.classList.remove(cls), 700);
}

function place(i, v, { hinted = false } = {}) {
  G.grid[i] = v;
  G.notes[i].clear();
  for (const p of peers(G.size)[i]) if (G.notes[p].delete(v)) renderCell(p);
  renderCell(i);
  animate(i, hinted ? "hinted" : "pop");
  if (G.sparkles.has(i) && !hinted) {
    G.sparklesEarned++;
    setTimeout(() => floatText($(`#board .cell[data-i="${i}"]`), "✦ +5 coin"), 250);
    setTimeout(() => play("coin"), 120);
  }
  const cellEl = $(`#board .cell[data-i="${i}"]`);
  if (hinted || matchMedia("(prefers-reduced-motion: reduce)").matches) burst(cellEl);
  else starBurst(cellEl, 5);
  const done = groups(G.size).filter((g) => g.cells.includes(i) && g.cells.every((c) => G.grid[c]));
  done.forEach((g) => g.cells.forEach((c, k) => setTimeout(() => animate(c, "glow"), k * 35)));
  if (done.length) floatText(cellEl, done.length > 1 ? `${done.length}x combo!` : { row: "Satır tamam!", col: "Sütun tamam!", box: "Kutu tamam!" }[done[0].kind]);
  renderProgress();
  play(done.length ? "group" : "place");
  renderPad();
  select(i);
  if (G.grid.every(Boolean)) setTimeout(win, 650);
}

function input(v) {
  if (!G || G.over || G.selected < 0) return;
  const i = G.selected;
  if (G.grid[i]) return; // placed symbols are always correct and stay
  if (G.notesMode) {
    G.notes[i].has(v) ? G.notes[i].delete(v) : G.notes[i].add(v);
    renderCell(i);
    play("tap");
    return;
  }
  if (G.solution[i] === v) {
    place(i, v);
  } else {
    G.mistakes++;
    G.lives--;
    animate(i, "wrong");
    play("wrong");
    navigator.vibrate?.(80);
    renderHearts();
    if (G.lives <= 0) {
      G.over = true;
      setTimeout(lose, 500);
    }
  }
}

$("#board").addEventListener("click", (e) => {
  const c = e.target.closest(".cell");
  if (c) select(+c.dataset.i);
});
$("#pad").addEventListener("click", (e) => {
  const k = e.target.closest(".key");
  if (k) input(+k.dataset.v);
});
$("#tool-notes").addEventListener("click", (e) => {
  G.notesMode = !G.notesMode;
  e.currentTarget.setAttribute("aria-pressed", G.notesMode);
  play("tap");
});
$("#tool-erase").addEventListener("click", () => {
  const i = G?.selected;
  if (i >= 0 && !G.grid[i] && G.notes[i].size) {
    G.notes[i].clear();
    renderCell(i);
    play("tap");
  }
});
$("#tool-hint").addEventListener("click", () => {
  if (!G || G.over) return;
  let i = G.selected;
  if (i < 0 || G.grid[i]) i = G.grid.findIndex((v) => !v);
  if (i < 0) return;
  useHint(() => place(i, G.solution[i], { hinted: true }));
});

// --- hints: a stock of hints; when it is empty the hint shop opens and more are bought with coins
function renderHints() {
  $$("[data-hints]").forEach((el) => {
    el.textContent = save.hints > 0 ? save.hints : "+";
    el.classList.toggle("empty", !(save.hints > 0));
  });
}
function useHint(apply) {
  if (!spendHint(save)) {
    openHintShop();
    return;
  }
  persist();
  renderHints();
  apply();
}
function openHintShop() {
  $("#hint-packs").innerHTML = HINT_PACKS.map((p) => `
    <div class="pack"><span class="pack-n">✦ ${p.hints} ipucu</span>
      <button class="btn big pack-buy" data-pack="${p.id}" ${save.coins < p.price ? "disabled" : ""}>
        Satın al · <img class="coin-img" src="${IMG.coin}" alt="" />${p.price}</button></div>`).join("") +
    (adsAvailable() ? `<div class="pack"><span class="pack-n">✦ 1 ipucu</span>
      <button class="btn big ad-btn" id="hint-ad">${PLAY}Reklam izle</button></div>` : "");
  $("#hint-left").textContent = save.hints || 0;
  updateCoins();
  $("#hintshop").hidden = false;
  play("tap");
}
$("#hint-packs").addEventListener("click", async (e) => {
  const ad = e.target.closest("#hint-ad");
  if (ad && !ad.disabled) {
    ad.disabled = true;
    if (await showRewarded()) {
      save.hints = (save.hints || 0) + 1;
      persist();
      play("coin");
      toast("+1 ipucu");
      renderHints();
    } else toast("Reklam tamamlanmadı");
    openHintShop();
    return;
  }
  const b = e.target.closest("[data-pack]");
  if (!b || b.disabled) return;
  const pack = HINT_PACKS.find((p) => p.id === b.dataset.pack);
  if (!buyHints(save, pack)) {
    play("wrong");
    return;
  }
  persist();
  play("coin");
  toast(`+${pack.hints} ipucu`);
  renderHints();
  openHintShop();
});
$("#hintshop-close").addEventListener("click", () => {
  $("#hintshop").hidden = true;
  play("tap");
});

document.addEventListener("keydown", (e) => {
  if ($("#game").hidden || !G) return;
  const n = G.size, i = Math.max(0, G.selected);
  const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
  if (e.key in moves) {
    select((i + moves[e.key] + n * n) % (n * n));
    e.preventDefault();
  } else if (/^[0-9abc]$/i.test(e.key)) {
    // 1-9 as usual; on 10x10 and 12x12 boards 0 is 10 and a, b, c are 10, 11, 12
    const v = e.key === "0" ? 10 : parseInt(e.key, 36);
    if (v <= n) input(v);
  }
  else if (e.key === "Backspace" || e.key === "Delete") $("#tool-erase").click();
  else if (e.key.toLowerCase() === "n") $("#tool-notes").click();
});

// --- end of level
function win() {
  G.over = true;
  finishLevel("stars", G.level, { mistakes: G.mistakes, sparkles: G.sparklesEarned }, G.level === LEVEL_COUNT);
}

/** Records a win in either mode, then shows stars, coins, points and anything newly unlocked. */
function finishLevel(key, level, stats, botStarts = false) {
  const gifts = () => [...PIECES.filter((p) => p.unlock), ...botPiecesFor(clearedCount(save), 1)];
  const piecesBefore = new Set(gifts().filter((p) => pieceUnlocked(save, p)).map((p) => p.id));
  const scoreBefore = scoreOf(save);
  const result = recordWin(save, level, stats, key);
  result.points = scoreOf(save) - scoreBefore;
  result.newPiece = gifts().find((p) => pieceUnlocked(save, p) && !piecesBefore.has(p.id)) || null;
  result.botStarts = botStarts;
  celebrate(result);
  submitScore();
}

function celebrate(result) {
  persist();
  play("win");
  confetti();
  const m = $("#win");
  m.hidden = false;
  $("#win-points").textContent = result.points ? `+${result.points} puan · toplam ${scoreOf(save)}` : `Toplam puan ${scoreOf(save)}`;
  const np = $("#win-piece");
  np.hidden = !result.newPiece;
  if (result.newPiece) {
    $("#win-piece-img").src = pieceImg(result.newPiece);
    $("#win-piece-name").textContent = result.newPiece.name;
    fitPixels(np);
  }
  $("#win-stars").innerHTML = [0, 1, 2].map(() => `<img src="${IMG.star}" alt="" />`).join("");
  $$("#win-stars img").forEach((img, k) =>
    setTimeout(() => {
      img.classList.add(k < result.stars ? "on" : "off");
      if (k < result.stars) play("coin");
    }, 350 + k * 320));
  countUp($("#win-coins"), result.coins, 1300);
  setTimeout(updateCoins, 1300);
  const dbl = $("#win-double");
  dbl.hidden = !adsAvailable();
  dbl.disabled = false;
  dbl.innerHTML = `${PLAY}Reklam izle · coin x2`;
  dbl.onclick = async () => {
    dbl.disabled = true;
    if (!(await showRewarded())) {
      toast("Reklam tamamlanmadı");
      dbl.disabled = false;
      return;
    }
    save.coins += result.coins;
    persist();
    countUp($("#win-coins"), result.coins * 2, 700);
    setTimeout(updateCoins, 700);
    play("coin");
    dbl.hidden = true;
  };
  const st = $("#win-sticker");
  st.hidden = !result.newSticker;
  if (result.newSticker) {
    freshSticker = result.newSticker;
    $("#win-sticker-img").src = IMG.sticker[result.newSticker];
    $("#win-sticker-name").textContent = STICKER_NAMES[result.newSticker];
  }
  $("#win-next").textContent = "Sonraki bölüm";
  const bot = $("#win-bot");
  bot.hidden = !result.botStarts;
  if (result.botStarts) {
    $("#win-bot-img").src = IMG.botFace;
    fitPixels(bot);
  }
}
$("#win-next").addEventListener("click", () => {
  if (mode === "regions") startRLevel(R.level + 1);
  else startLevel(G.level + 1);
});

function lose() {
  play("lose");
  $("#lose").hidden = false;
  $("#lose-img").src = IMG.sticker.cloudpal;
  // one comeback per level: watch an ad, get a heart back and keep the board
  const game = mode === "regions" ? R : G;
  const btn = $("#lose-revive");
  btn.hidden = !adsAvailable() || game.revived;
  btn.disabled = false;
}
$("#lose-revive").addEventListener("click", async (e) => {
  const game = mode === "regions" ? R : G;
  e.currentTarget.disabled = true;
  if (!(await showRewarded())) {
    toast("Reklam tamamlanmadı");
    e.currentTarget.disabled = false;
    return;
  }
  game.revived = true;
  game.lives = 1;
  game.over = false;
  $("#lose").hidden = true;
  mode === "regions" ? renderRHearts() : renderHearts();
  play("coin");
  toast("+1 can, devam!");
});
$("#lose-retry").addEventListener("click", () => (mode === "regions" ? startRLevel(R.level) : startLevel(G.level)));

function countUp(el, to, ms) {
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = Math.round(to * k);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// pixel hearts and stars falling from the top
function confetti() {
  const cv = $("#confetti"), ctx = cv.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  ctx.imageSmoothingEnabled = false;
  const imgs = [IMG.heart, IMG.star, IMG.sym[0], IMG.sym[8]].map((src) => Object.assign(new Image(), { src }));
  const parts = [...Array(60)].map(() => ({
    x: Math.random() * cv.width, y: -Math.random() * cv.height * 0.6, s: (18 + Math.random() * 18) * dpr,
    vy: (2 + Math.random() * 3) * dpr, vx: (Math.random() - 0.5) * 2 * dpr, rot: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.2, img: imgs[Math.floor(Math.random() * imgs.length)],
  }));
  const t0 = performance.now();
  const frame = (t) => {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const p of parts) {
      p.y += p.vy;
      p.x += p.vx + Math.sin((t + p.s * 50) / 300) * dpr;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s);
      ctx.restore();
    }
    if (t - t0 < 3200) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, cv.width, cv.height);
  };
  requestAnimationFrame(frame);
}

// =====================================================================
// Ay Bölgeleri: one moon bunny per row, column and region; no touching.
// =====================================================================
const REGION_COLORS = ["#ffa8cf", "#c6abff", "#a3e6c4", "#ffc9a3", "#a6d4ff", "#ffe58a", "#cdeea0", "#b8e0ff", "#dcc2ff", "#ffb8b0", "#9ee6dc", "#f3b6f0"];
let R = null;

function nextRLevel() {
  for (let l = 1; ; l++) if (!(save.rstars || {})[l]) return l;
}

function renderRMap() {
  const next = nextRLevel(), rs = save.rstars || {};
  $("#rworlds").innerHTML = R_WORLDS.map((w) => {
    const levels = [];
    for (let l = w.from; l <= w.to; l++) {
      const s = rs[l] || 0;
      const cls = !isRegionUnlocked(save, l) ? "locked" : l === next && !s ? "next" : "";
      levels.push(`<button class="level ${cls}" data-rlevel="${l}">${l}<span class="lstars">${"★".repeat(s)}</span></button>`);
    }
    return worldHTML(w, levels, (l) => rs[l]);
  }).join("") + botWorldHTML(R_LEVEL_COUNT + 1, next, (l) => rs[l], "data-rlevel", (l) => isRegionUnlocked(save, l));
  fitPixels($("#rworlds"));
}
$("#rworlds").addEventListener("click", (e) => {
  const b = e.target.closest("[data-rlevel]");
  if (!b) return;
  const l = +b.dataset.rlevel;
  if (!isRegionUnlocked(save, l)) {
    toast("Önce önceki bölümü bitir");
    play("wrong");
    return;
  }
  play("tap");
  startRLevel(l);
});

async function startRLevel(level) {
  mode = "regions";
  const bot = level > R_LEVEL_COUNT ? await botLevel("regions", level - R_LEVEL_COUNT - 1) : null;
  const p = regionLevel(level, bot);
  if (level >= R_LEVEL_COUNT) botBoard("regions", level - R_LEVEL_COUNT); // the bot gets the next one ready
  R = {
    level, n: p.n, regions: p.regions, solution: p.solution,
    state: new Array(p.n * p.n).fill(""), // "" | "x" (player's mark) | "moon"
    lives: MAX_LIVES, mistakes: 0, over: false, placeMode: false, lastTap: { i: -1, t: 0 },
  };
  show("rgame");
  $("#rlevel-title").textContent = `Bölüm ${level}`;
  $("#rworld-name").textContent = rWorldOf(level).name;
  $("#rtool-place").setAttribute("aria-pressed", "false");
  setHelp();
  renderPieceTool();
  buildRBoard();
  renderRHearts();
  renderProgress();
  stagger($$("#rboard .rcell"), 8);
}

function buildRBoard() {
  const { n, regions } = R;
  const board = $("#rboard");
  board.style.setProperty("--n", n);
  board.innerHTML = "";
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n, g = regions[i];
    const cell = document.createElement("button");
    cell.className = "rcell";
    cell.dataset.i = i;
    cell.style.background = REGION_COLORS[g % REGION_COLORS.length];
    cell.setAttribute("aria-label", `satır ${r + 1}, sütun ${c + 1}`);
    board.appendChild(cell);
  }
  // region borders: an edge between two cells of different regions
  const edges = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const g = regions[r * n + c];
      if (c < n - 1 && regions[r * n + c + 1] !== g) edges.push([c + 1, r, c + 1, r + 1]);
      if (r < n - 1 && regions[(r + 1) * n + c] !== g) edges.push([c, r + 1, c + 1, r + 1]);
    }
  drawLines($("#rboard-lines"), n, edges);
  snapBoard(board, n);
}

function renderRCell(i) {
  const cell = $(`#rboard .rcell[data-i="${i}"]`);
  const s = R.state[i];
  const p = pieceOf(save.piece);
  cell.innerHTML = s === "moon" ? `<img class="piece" src="${pieceImg(p)}" data-px="16" data-frac="0.84" alt="${p.name}" />`
    : s === "x" ? `<img class="x" src="${IMG.x}" data-px="11" data-frac="0.44" alt="çarpı" />` : "";
  if (s) fitPixels(cell);
}

function setHelp() {
  const name = pieceOf(save.piece).name.toLocaleLowerCase("tr");
  $("#rhelp").innerHTML = R && R.placeMode ? `Tek dokunuş açık: dokunduğun yere ${name} konur` : `Dokun: ${XMARK} koy · Çift dokun: ${name} koy`;
}

function renderPieceTool() {
  const img = $("#rpiece-img");
  img.src = pieceImg(pieceOf(save.piece));
  img.dataset.px = 16;
  img.dataset.size = 32;
  fitPixels(img.parentElement);
}

// --- piece shop: owned pieces are picked with one tap; locked ones need a "Satın al" confirmation
let shopPending = null; // id of the locked piece waiting for confirmation

function openShop() {
  shopPending = null;
  $("#shop-grid").scrollTop = 0;
  renderShop();
  $("#shop").hidden = false;
  play("tap");
}
function renderShop() {
  const item = (p) => {
    const owned = ownsPiece(save, p), sel = save.piece === p.id, earned = pieceUnlocked(save, p);
    const label = sel ? "Seçili" : owned ? "Seç" : !earned ? `🔒 ${p.unlock} bölüm`
      : p.ads ? `<span class="ad-tag">${PLAY}</span>${adViews(save, p)}/${p.ads}` : `<img class="coin-img" src="${IMG.coin}" alt="" />${p.price}`;
    const cls = [owned ? "" : "locked", earned ? "" : "sealed", sel ? "selected" : "", shopPending === p.id ? "pending" : "",
      p.ads ? "premium" : ""].join(" ");
    return `<button class="shop-item ${cls}" data-piece="${p.id}">
      <img src="${pieceImg(p)}" data-px="16" data-size="48" alt="" /><span>${p.name}</span><span class="price">${label}</span></button>`;
  };
  const cleared = clearedCount(save), grid = $("#shop-grid"), keep = grid.scrollTop;
  grid.innerHTML = `
    <h4 class="shop-h">✦ Özel taşlar <small>reklam izleyerek aç</small></h4>
    ${PIECES.filter((p) => p.ads).map(item).join("")}
    <h4 class="shop-h">Coin ile</h4>
    ${PIECES.filter((p) => p.price).sort((a, b) => a.price - b.price).map(item).join("")}
    <h4 class="shop-h">Bölüm ödülleri <small>${cleared} bölüm bitti</small></h4>
    ${PIECES.filter((p) => !p.price && !p.ads).map(item).join("")}
    <h4 class="shop-h bot-h"><img class="bot-ico" src="${IMG.botFace}" data-px="16" data-size="24" alt="" />Ay Botu taşları
      <small>20 bölümde bir</small></h4>
    ${botPiecesFor(cleared, 3).map(item).join("")}`;
  const bar = $("#buy-bar");
  bar.hidden = !shopPending;
  grid.scrollTop = keep; // re-rendering the list keeps your place in it
  if (shopPending) {
    const p = pieceOf(shopPending), short = p.price - save.coins;
    $("#buy-img").src = pieceImg(p);
    $("#buy-name").textContent = p.name;
    $("#buy-cost").innerHTML = p.ads
      ? `${PLAY}${p.ads} reklam izle · ${adViews(save, p)}/${p.ads}`
      : `<img class="coin-img" src="${IMG.coin}" alt="" />${p.price} coin`;
    const btn = $("#buy-confirm");
    btn.classList.toggle("ad-btn", !!p.ads);
    if (p.ads) {
      btn.disabled = !adsAvailable();
      btn.innerHTML = adsAvailable() ? `${PLAY}Reklam izle` : "Reklam şu an yok";
    } else {
      btn.disabled = short > 0;
      btn.textContent = short > 0 ? `${short} coin daha gerekli` : "Satın al";
    }
  }
  updateCoins();
  fitPixels($("#shop .card"));
}
function afterPieceChange() {
  persist();
  renderShop();
  if (R && !$("#rgame").hidden) {
    renderPieceTool();
    setHelp();
    R.state.forEach((st, i) => st === "moon" && renderRCell(i));
  }
}
$("#shop-grid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-piece]");
  if (!b) return;
  const p = pieceOf(b.dataset.piece);
  if (!pieceUnlocked(save, p)) {
    toast(`${p.unlock} bölüm bitirince açılır (${p.unlock - clearedCount(save)} kaldı)`);
    play("wrong");
    return;
  }
  if (!ownsPiece(save, p)) {
    shopPending = p.id; // ask first, never buy on the first tap
    play("tap");
    renderShop();
    return;
  }
  shopPending = null;
  choosePiece(save, p);
  play("tap");
  afterPieceChange();
});
$("#buy-confirm").addEventListener("click", async (e) => {
  if (!shopPending) return;
  const p = pieceOf(shopPending);
  if (p.ads) {
    const btn = e.currentTarget;
    btn.disabled = true;
    const watched = await showRewarded();
    if (!watched) {
      toast("Reklam tamamlanmadı");
      renderShop();
      return;
    }
    const opened = addAdView(save, p);
    persist();
    play("coin");
    if (opened) {
      shopPending = null;
      choosePiece(save, p);
      toast(`${p.name} açıldı! ✦`);
      confetti();
    } else toast(`${adViews(save, p)}/${p.ads} · ${p.ads - adViews(save, p)} reklam kaldı`);
    afterPieceChange();
    return;
  }
  if (choosePiece(save, p) !== "bought") {
    play("wrong");
    return;
  }
  shopPending = null;
  play("coin");
  toast(`${p.name} açıldı!`);
  afterPieceChange();
});
$("#buy-cancel").addEventListener("click", () => {
  shopPending = null;
  play("tap");
  renderShop();
});
$("#shop-close").addEventListener("click", () => {
  $("#shop").hidden = true;
  shopPending = null;
  play("tap");
});
$("#open-shop").addEventListener("click", openShop);
$("#rtool-piece").addEventListener("click", openShop);

function renderRHearts() {
  $("#rhearts").innerHTML = [...Array(MAX_LIVES)]
    .map((_, k) => `<img src="${IMG.raw[2]}" data-px="12" data-size="26" alt="" class="${k >= R.lives ? "lost" : ""}" />`).join("");
  fitPixels($("#rhearts"));
}

function rAnimate(i, cls) {
  const cell = $(`#rboard .rcell[data-i="${i}"]`);
  cell.classList.remove(cls);
  void cell.offsetWidth;
  cell.classList.add(cls);
  setTimeout(() => cell.classList.remove(cls), 700);
}

// --- the celebration for a correctly placed piece (double tap or single-tap mode)
const PRAISE = ["Harika!", "Süper!", "Tam isabet!", "Bravo!", "Çok iyi!", "Mükemmel!", "Işıl ışıl!", "Ay gibi!"];
function placedFX(i) {
  const cell = $(`#rboard .rcell[data-i="${i}"]`);
  if (!cell) return;
  cell.classList.add("claimed");
  rAnimate(i, "drop");
  navigator.vibrate?.(18);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pixelRing(cell);
  starBurst(cell, 7);
  const praise = R.streak > 1 ? `${PRAISE[(R.streak + i) % PRAISE.length]} x${R.streak}` : PRAISE[i % PRAISE.length];
  setTimeout(() => floatText(cell, praise), 140);
}

/** Once the piece has landed it is happy: it smiles with closed eyes, hops twice and little hearts rise. */
function cheer(i, delay = 600) {
  setTimeout(() => {
    const cell = $(`#rboard .rcell[data-i="${i}"]`), img = cell?.querySelector("img.piece");
    if (!img) return;
    const p = pieceOf(save.piece), happy = pieceHappyImg(p);
    if (happy) img.src = happy;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cell.classList.remove("cheer");
      void cell.offsetWidth;
      cell.classList.add("cheer");
      hearts(cell);
    }
    setTimeout(() => {
      cell.classList.remove("cheer");
      // back to the usual face, unless the piece was changed in the meantime
      if (img.isConnected && happy && save.piece === p.id) img.src = pieceImg(p);
    }, 1500);
  }, delay);
}

/** Two or three small pixel hearts float up from the top of an element. */
function hearts(el) {
  const r = el.getBoundingClientRect(), size = Math.max(10, Math.min(18, Math.round(r.width * 0.3)));
  for (let k = 0; k < 3; k++) {
    const h = document.createElement("img");
    h.className = "love";
    h.src = IMG.raw[2];
    h.alt = "";
    const x = r.left + r.width * (0.25 + 0.25 * k) - size / 2;
    h.style.cssText = `left:${x}px;top:${r.top + r.height * 0.15}px;width:${size}px;height:${size}px;--delay:${k * 160}ms;--sway:${(k - 1) * 6}px`;
    $("#fx").appendChild(h);
    setTimeout(() => h.remove(), 1300);
  }
}

/** A wrong piece shows up greyed out for a moment, shakes and fades away. */
function wrongGhost(i) {
  const cell = $(`#rboard .rcell[data-i="${i}"]`);
  if (!cell) return;
  const p = pieceOf(save.piece);
  const img = document.createElement("img");
  img.className = "piece ghost";
  img.src = pieceImg(p);
  img.dataset.px = 16;
  img.dataset.frac = 0.84;
  img.alt = "";
  cell.appendChild(img);
  fitPixels(cell);
  setTimeout(() => img.remove(), 650);
}

/** A square pixel ring that grows out of an element and fades. */
function pixelRing(el) {
  const r = el.getBoundingClientRect(), ring = document.createElement("i");
  ring.className = "ring";
  ring.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  $("#fx").appendChild(ring);
  setTimeout(() => ring.remove(), 600);
}

/** Little pixel stars that fly out of an element, spin and fall. */
function starBurst(el, count = 6) {
  const r = el.getBoundingClientRect(), layer = $("#fx");
  const size = Math.round(Math.max(12, Math.min(22, r.width * 0.42)) / 12) * 12 || 12;
  for (let k = 0; k < count; k++) {
    const s = document.createElement("img");
    const a = -Math.PI / 2 + ((k - (count - 1) / 2) / count) * Math.PI * 1.6, d = r.width * 0.9 + Math.random() * 18;
    s.className = "fly-star";
    s.src = k % 3 === 2 ? IMG.raw[2] : IMG.raw[1];
    s.alt = "";
    s.style.cssText = `left:${r.left + r.width / 2 - size / 2}px;top:${r.top + r.height / 2 - size / 2}px;width:${size}px;height:${size}px;` +
      `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--rot:${(Math.random() - 0.5) * 300}deg;--delay:${k * 18}ms`;
    layer.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }
}

function toggleX(i) {
  if (R.state[i] === "moon") return;
  R.state[i] = R.state[i] ? "" : "x";
  renderRCell(i);
  // a new cross pops in; one taken away just goes
  $(`#rboard .rcell[data-i="${i}"] img.x`)?.classList.add("new");
  play("tap");
}

function placeMoon(i, { hinted = false } = {}) {
  const { n } = R, r = Math.floor(i / n), c = i % n;
  if (R.state[i] === "moon") return;
  if (R.solution[r] !== c) {
    R.mistakes++;
    R.lives--;
    R.streak = 0;
    renderRCell(i);
    wrongGhost(i);
    rAnimate(i, "wrong");
    play("wrong");
    navigator.vibrate?.(80);
    renderRHearts();
    if (R.lives <= 0) {
      R.over = true;
      setTimeout(lose, 500);
    }
    return;
  }
  R.state[i] = "moon";
  renderRCell(i);
  renderProgress();
  if (hinted) {
    $(`#rboard .rcell[data-i="${i}"]`).classList.add("claimed");
    rAnimate(i, "hinted");
    burst($(`#rboard .rcell[data-i="${i}"]`));
  } else {
    R.streak = (R.streak || 0) + 1;
    placedFX(i);
  }
  cheer(i, hinted ? 650 : 600);
  play("group");
  if (R.state.filter((s) => s === "moon").length === n) {
    R.over = true;
    setTimeout(() => finishLevel("rstars", R.level, { mistakes: R.mistakes, sparkles: 0 }, R.level === R_LEVEL_COUNT), 650);
  }
}

$("#rboard").addEventListener("click", (e) => {
  const cell = e.target.closest(".rcell");
  if (!cell || !R || R.over) return;
  const i = +cell.dataset.i, now = performance.now();
  if (R.placeMode) {
    placeMoon(i);
    return;
  }
  // double tap: the first tap already toggled the cross, so undo it and place the bunny
  if (R.lastTap.i === i && now - R.lastTap.t < 320) {
    if (R.state[i] !== "moon") R.state[i] = "";
    R.lastTap = { i: -1, t: 0 };
    placeMoon(i);
    return;
  }
  R.lastTap = { i, t: now };
  toggleX(i);
});
$("#rtool-place").addEventListener("click", (e) => {
  R.placeMode = !R.placeMode;
  e.currentTarget.setAttribute("aria-pressed", R.placeMode);
  setHelp();
  play("tap");
});
$("#rtool-hint").addEventListener("click", () => {
  if (!R || R.over) return;
  const row = R.solution.findIndex((c, r) => R.state[r * R.n + c] !== "moon");
  if (row < 0) return;
  const i = row * R.n + R.solution[row];
  useHint(() => {
    R.state[i] = "";
    placeMoon(i, { hinted: true });
  });
});

// =====================================================================
// Skor tablosu: players pick a nickname; their best score goes to /api/scores.
// =====================================================================
const API = location.hostname.endsWith("github.io") ? "https://lunadoku.vercel.app/api/scores" : "api/scores";
let lastBoard = null;

function playerId() {
  if (!save.playerId) {
    save.playerId = crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    persist();
  }
  return save.playerId;
}

async function callBoard(method = "GET") {
  const opts = method === "POST"
    ? { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: playerId(), name: save.name, score: scoreOf(save) }) }
    : {};
  const url = method === "GET" ? `${API}?id=${encodeURIComponent(playerId())}` : API;
  const res = await fetch(url, { ...opts, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.enabled) throw new Error(res.status === 503 ? "off" : "net");
  return data;
}

function submitScore() {
  if (!save.name) return;
  callBoard("POST").then((d) => (lastBoard = d)).catch(() => {});
}

function renderScores() {
  const score = scoreOf(save);
  $("#my-score").textContent = score;
  $("#my-name").textContent = save.name || "Takma adın yok";
  $("#name-form").hidden = !!save.name && !renderScores.editing;
  $("#name-input").value = save.name;
  $("#my-rank").textContent = lastBoard?.me ? `#${lastBoard.me.rank}` : "–";
  const list = $("#score-list"), status = $("#score-status");
  if (!lastBoard) {
    list.innerHTML = [...Array(5)].map(() => `<li class="row skeleton"><span></span><span></span><span></span></li>`).join("");
  }
  status.textContent = "Yükleniyor…";
  callBoard(save.name ? "POST" : "GET")
    .then((d) => {
      lastBoard = d;
      $("#my-rank").textContent = d.me ? `#${d.me.rank}` : "–";
      status.textContent = d.top.length ? "Her yıldız, tahtanın her satırı için 10 puan." : "Henüz kimse yok, ilk sen ol!";
      list.innerHTML = d.top.map((r, k) => `
        <li class="row ${r.me ? "me" : ""}" style="--i:${k}">
          <span class="rank r${r.rank}">${r.rank}</span><span class="who">${escapeHTML(r.name)}</span><span class="pts">${r.score}</span>
        </li>`).join("");
    })
    .catch((err) => {
      list.innerHTML = "";
      status.textContent = err.message === "off"
        ? "Çevrimiçi tablo henüz açılmadı. Puanın bu cihazda saklanıyor."
        : "Bağlantı yok. Puanın bu cihazda saklanıyor, sonra gönderilecek.";
    });
}
const escapeHTML = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

$("#name-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#name-input").value.normalize("NFC").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
  if (name.length < 2) {
    toast("En az 2 harf yaz");
    play("wrong");
    return;
  }
  save.name = name;
  renderScores.editing = false;
  persist();
  play("coin");
  renderScores();
});
$("#edit-name").addEventListener("click", () => {
  renderScores.editing = true;
  $("#name-form").hidden = false;
  $("#name-input").focus();
  play("tap");
});

// =====================================================================
// Looks: twinkling pixel sky, staggered entrances, sparkle bursts
// =====================================================================
function buildSky() {
  const sky = $("#sky");
  const rand = (a, b) => a + Math.random() * (b - a);
  sky.innerHTML =
    [...Array(26)].map(() => `<i class="twinkle" style="left:${rand(0, 100)}%;top:${rand(0, 100)}%;--d:${rand(1.6, 4).toFixed(2)}s;--t:${rand(0, 4).toFixed(2)}s;--s:${Math.random() < 0.3 ? 3 : 2}"></i>`).join("") +
    [0, 1, 2].map((k) => `<img class="drift" src="${IMG.sym[3]}" alt="" style="top:${12 + k * 30}%;--d:${38 + k * 14}s;--t:-${k * 13}s;width:${48 + k * 10}px" />`).join("");
}

/** Stagger the entrance of a list of elements. */
function stagger(els, step = 28) {
  els.forEach((el, k) => {
    const delay = Math.min(k * step, 600);
    el.style.setProperty("--delay", `${delay}ms`);
    el.classList.remove("enter");
    void el.offsetWidth;
    el.classList.add("enter");
    // the entrance plays once: if "enter" stayed, any later animation on the element (a placed piece's
    // flash) would hand the animation back to the entrance when it ends, and the tile would vanish
    // over the dark board for a moment
    const done = (e) => {
      if (e.target !== el || e.animationName !== "tile-in") return;
      el.classList.remove("enter");
      el.removeEventListener("animationend", done);
      clearTimeout(el.enterTimer);
    };
    if (el.enterDone) el.removeEventListener("animationend", el.enterDone); // an earlier entrance no longer counts
    clearTimeout(el.enterTimer);
    el.enterDone = done;
    el.addEventListener("animationend", done);
    // and in any case once it is over (animation events do not come while the app is in the background)
    el.enterTimer = setTimeout(() => done({ target: el, animationName: "tile-in" }), delay + 450);
  });
}

/** A small burst of pixel sparkles from the middle of an element. */
function burst(el, colors = ["#ffd36b", "#ff9cc8", "#fff", "#c6abff"]) {
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = el.getBoundingClientRect();
  const layer = $("#fx");
  for (let k = 0; k < 10; k++) {
    const p = document.createElement("i");
    const a = (k / 10) * Math.PI * 2 + Math.random() * 0.4, d = 22 + Math.random() * 26;
    p.className = "spark";
    p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;background:${colors[k % colors.length]}`;
    layer.appendChild(p);
    setTimeout(() => p.remove(), 650);
  }
}

/** Floating text such as "+5" or "Satır tamam!" rising from an element. */
function floatText(el, text) {
  const r = el.getBoundingClientRect();
  const t = document.createElement("span");
  t.className = "float-text";
  t.textContent = text;
  t.style.left = `${r.left + r.width / 2}px`;
  t.style.top = `${r.top}px`;
  $("#fx").appendChild(t);
  setTimeout(() => t.remove(), 1100);
}

function renderProgress() {
  if (G && !$("#game").hidden) {
    const empty0 = G.given.filter((g) => !g).length;
    const left = G.grid.filter((v) => !v).length;
    $("#progress-fill").style.width = `${empty0 ? ((empty0 - left) / empty0) * 100 : 100}%`;
  }
  if (R && !$("#rgame").hidden) {
    $("#rprogress-fill").style.width = `${(R.state.filter((s) => s === "moon").length / R.n) * 100}%`;
  }
}

// --- boot
initAds();
buildSky();
show("home");
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
window.__lunadoku = { get game() { return G; }, get rgame() { return R; }, save, startLevel, startRLevel, placeMoon, input, select }; // for testing
