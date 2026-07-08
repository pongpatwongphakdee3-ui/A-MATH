"use strict";

const BOARD_SIZE = 15;
const CENTER = 7;
const RACK_SIZE = 8;
const BINGO_BONUS = 40;
const PASS_LIMIT = 3;
const SAVE_KEY = "amath_solo_pastel_save_v1";
const SETTINGS_KEY = "amath_solo_pastel_settings_v1";
const ONBOARD_KEY = "amath_solo_pastel_onboarded_v1";

const TILE_DEFS = {
  "0": { amount: 5, points: 1, kind: "number" },
  "1": { amount: 6, points: 1, kind: "number" },
  "2": { amount: 6, points: 1, kind: "number" },
  "3": { amount: 5, points: 1, kind: "number" },
  "4": { amount: 5, points: 2, kind: "number" },
  "5": { amount: 4, points: 2, kind: "number" },
  "6": { amount: 4, points: 2, kind: "number" },
  "7": { amount: 4, points: 2, kind: "number" },
  "8": { amount: 4, points: 2, kind: "number" },
  "9": { amount: 4, points: 2, kind: "number" },
  "10": { amount: 2, points: 3, kind: "number" },
  "11": { amount: 1, points: 4, kind: "number" },
  "12": { amount: 2, points: 3, kind: "number" },
  "13": { amount: 1, points: 6, kind: "number" },
  "14": { amount: 1, points: 4, kind: "number" },
  "15": { amount: 1, points: 4, kind: "number" },
  "16": { amount: 1, points: 4, kind: "number" },
  "17": { amount: 1, points: 6, kind: "number" },
  "18": { amount: 1, points: 4, kind: "number" },
  "19": { amount: 1, points: 7, kind: "number" },
  "20": { amount: 1, points: 5, kind: "number" },
  "+": { amount: 4, points: 2, kind: "operator" },
  "−": { amount: 4, points: 2, kind: "operator" },
  "±": { amount: 5, points: 1, kind: "double", choices: ["+", "−"] },
  "×": { amount: 4, points: 2, kind: "operator" },
  "÷": { amount: 4, points: 2, kind: "operator" },
  "×/÷": { amount: 4, points: 1, kind: "double", choices: ["×", "÷"] },
  "=": { amount: 11, points: 1, kind: "equal" },
  "◇": { amount: 4, points: 0, kind: "wild" }
};

const TILE_DISTRIBUTION = Object.fromEntries(Object.entries(TILE_DEFS).map(([value, def]) => [value, def.amount]));
const TOKEN_POINTS = Object.fromEntries(Object.entries(TILE_DEFS).map(([value, def]) => [value, def.points]));
const OPERATORS = new Set(["+", "−", "×", "÷"]);
const WILD_VALUES = [...Array.from({ length: 21 }, (_, i) => String(i)), "+", "−", "×", "÷", "="];

const BONUS_MAP = new Map([
  ...[[0,0],[0,14],[14,0],[14,14],[2,2],[2,12],[12,2],[12,12]].map(p => [p.join(","), "x3e"]),
  ...[[0,7],[7,0],[7,14],[14,7],[3,6],[3,8],[6,3],[6,11],[8,3],[8,11],[11,6],[11,8]].map(p => [p.join(","), "x2e"]),
  ...[[1,4],[1,10],[4,1],[4,13],[10,1],[10,13],[13,4],[13,10],[5,5],[5,9],[7,7],[9,5],[9,9]].map(p => [p.join(","), "x3t"]),
  ...[[0,3],[0,11],[2,6],[2,8],[3,0],[3,14],[4,7],[6,2],[6,12],[7,4],[7,10],[8,2],[8,12],[10,7],[11,0],[11,14],[12,6],[12,8],[14,3],[14,11]].map(p => [p.join(","), "x2t"])
]);

const BONUS_LABEL = { x2t: "2×T", x3t: "3×T", x2e: "2×E", x3e: "3×E" };
const DEFAULT_SETTINGS = {
  playerName: "นักคำนวณ",
  timerSeconds: 0,
  sound: true,
  motion: true,
  contrast: false,
  autoSave: true
};

const els = {
  board: document.querySelector("#board"),
  coordinateRow: document.querySelector("#coordinateRow"),
  coordinateColumn: document.querySelector("#coordinateColumn"),
  rack: document.querySelector("#rack"),
  bagCount: document.querySelector("#bagCount"),
  playerName: document.querySelector("#playerName"),
  playerScore: document.querySelector("#playerScore"),
  turnNumber: document.querySelector("#turnNumber"),
  turnTimer: document.querySelector("#turnTimer"),
  preview: document.querySelector("#equationPreview"),
  previewScore: document.querySelector("#previewScore"),
  status: document.querySelector("#statusText"),
  statusBlock: document.querySelector(".status-block"),
  selectedLabel: document.querySelector("#selectedTileLabel"),
  gameModeLabel: document.querySelector("#gameModeLabel"),
  log: document.querySelector("#turnLog"),
  rulesDialog: document.querySelector("#rulesDialog"),
  wildDialog: document.querySelector("#wildDialog"),
  wildDialogTitle: document.querySelector("#wildDialogTitle"),
  wildChoices: document.querySelector("#wildChoices"),
  tutorialDialog: document.querySelector("#tutorialDialog"),
  tutorialTrack: document.querySelector("#tutorialTrack"),
  tutorialDots: document.querySelector("#tutorialDots"),
  tutorialNext: document.querySelector("#tutorialNext"),
  settingsDialog: document.querySelector("#settingsDialog"),
  settingsForm: document.querySelector("#settingsForm"),
  settingPlayerName: document.querySelector("#settingPlayerName"),
  settingTimer: document.querySelector("#settingTimer"),
  settingSound: document.querySelector("#settingSound"),
  settingMotion: document.querySelector("#settingMotion"),
  settingContrast: document.querySelector("#settingContrast"),
  settingAutoSave: document.querySelector("#settingAutoSave"),
  endDialog: document.querySelector("#endDialog"),
  endTitle: document.querySelector("#endTitle"),
  endSummary: document.querySelector("#endSummary"),
  toast: document.querySelector("#toast"),
  swapButtonLabel: document.querySelector("#swapButtonLabel"),
  installButton: document.querySelector("#installButton")
};

let uid = 0;
let state;
let settings = loadSettings();
let timerInterval = null;
let tutorialStep = 0;
let audioContext = null;
let deferredInstallPrompt = null;
let saveQueued = false;
let pointerDrag = null;
let suppressTileClick = { id: null, until: 0 };

function makeTile(source) {
  const def = TILE_DEFS[source];
  if (!def) throw new Error(`Unknown tile: ${source}`);
  return {
    id: `t${Date.now().toString(36)}-${(uid++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    source,
    display: source,
    points: def.points,
    kind: def.kind,
    choice: null
  };
}

function freshState() {
  const bag = [];
  Object.entries(TILE_DEFS).forEach(([source, def]) => {
    for (let i = 0; i < def.amount; i++) bag.push(makeTile(source));
  });
  shuffle(bag);

  const next = {
    version: 1,
    board: Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null)),
    bag,
    player: {
      name: settings.playerName,
      score: 0,
      rack: []
    },
    selectedTileId: null,
    pending: [],
    exchangeIds: [],
    mode: "play",
    turn: 1,
    consecutivePasses: 0,
    committedCount: 0,
    gameOver: false,
    turnDeadline: null
  };
  drawTiles(next);
  return next;
}

function loadSettings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    return { ...DEFAULT_SETTINGS, ...(parsed || {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function applySettings() {
  document.body.classList.toggle("motion-off", !settings.motion);
  document.body.classList.toggle("high-contrast", settings.contrast);
  if (state) state.player.name = settings.playerName || DEFAULT_SETTINGS.playerName;
  if (els.playerName) els.playerName.textContent = settings.playerName || DEFAULT_SETTINGS.playerName;
  updateTimerDisplay();
}

function loadSavedState() {
  if (!settings.autoSave) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!saved || saved.version !== 1 || !Array.isArray(saved.board) || !saved.player?.rack) return null;
    if (saved.board.length !== BOARD_SIZE || saved.board.some(row => !Array.isArray(row) || row.length !== BOARD_SIZE)) return null;
    saved.selectedTileId = null;
    saved.exchangeIds = [];
    saved.mode = "play";
    saved.player.name = settings.playerName || saved.player.name || DEFAULT_SETTINGS.playerName;
    saved.turnDeadline = null;
    return saved;
  } catch {
    return null;
  }
}

function saveGame() {
  if (!settings.autoSave || !state || saveQueued) return;
  saveQueued = true;
  queueMicrotask(() => {
    saveQueued = false;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      /* localStorage can be full or disabled; the game still works. */
    }
  });
}

function clearSavedGame() {
  localStorage.removeItem(SAVE_KEY);
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

function drawTiles(targetState) {
  while (targetState.player.rack.length < RACK_SIZE && targetState.bag.length) {
    targetState.player.rack.push(targetState.bag.pop());
  }
}

function initBoard() {
  els.board.innerHTML = "";
  els.coordinateRow.innerHTML = Array.from({ length: BOARD_SIZE }, (_, i) => `<span>${String.fromCharCode(65 + i)}</span>`).join("");
  els.coordinateColumn.innerHTML = Array.from({ length: BOARD_SIZE }, (_, i) => `<span>${i + 1}</span>`).join("");

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const cell = document.createElement("button");
      const bonus = BONUS_MAP.get(`${row},${col}`);
      cell.type = "button";
      cell.className = `cell${bonus ? ` ${bonus}` : ""}${row === CENTER && col === CENTER ? " core" : ""}`;
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.dataset.bonus = bonus ? BONUS_LABEL[bonus] : "";
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `ช่อง ${String.fromCharCode(65 + col)}${row + 1}${bonus ? ` โบนัส ${BONUS_LABEL[bonus]}` : ""}`);
      cell.addEventListener("click", onCellClick);
      cell.addEventListener("dragover", event => event.preventDefault());
      cell.addEventListener("dragenter", onCellDragEnter);
      cell.addEventListener("dragleave", onCellDragLeave);
      cell.addEventListener("drop", onCellDrop);
      els.board.appendChild(cell);
    }
  }
}

function tileClass(tile) {
  if (tile.source === "◇") return "wild";
  if (tile.source === "±" || tile.source === "×/÷") return "double";
  if (tile.display === "=") return "equal";
  if (OPERATORS.has(tile.display)) return "operator";
  return "number";
}

function makeTileElement(tile, context) {
  const button = document.createElement("button");
  const isSelected = state.selectedTileId === tile.id;
  const isExchangeSelected = state.exchangeIds.includes(tile.id);
  const multi = String(tile.display).length > 1;
  button.type = "button";
  button.className = `tile ${tileClass(tile)}${multi ? " multi" : ""}${isSelected ? " selected" : ""}${isExchangeSelected ? " exchange-selected" : ""}`;
  button.dataset.tileId = tile.id;
  button.draggable = context === "rack" && state.mode === "play" && !window.PointerEvent;
  button.setAttribute("role", "option");
  button.setAttribute("aria-label", `เบี้ย ${tile.display} ${tile.points} แต้ม`);
  button.innerHTML = `${tile.source === "◇" ? '<span class="tile-wild-mark">W</span>' : ""}<span class="tile-value">${escapeHtml(tile.display)}</span><span class="tile-point">${tile.points}</span>`;

  button.addEventListener("click", event => {
    event.stopPropagation();
    if (suppressTileClick.id === tile.id && Date.now() < suppressTileClick.until) return;
    if (state.gameOver) return;
    if (context === "committed") return;
    if (context === "pending") return returnPendingToRackById(tile.id);
    if (state.mode === "exchange") return toggleExchangeTile(tile.id);
    selectTile(tile.id);
  });

  button.addEventListener("dragstart", event => {
    if (state.mode !== "play") return event.preventDefault();
    event.dataTransfer.setData("text/plain", tile.id);
    event.dataTransfer.effectAllowed = "move";
    if (event.dataTransfer.setDragImage) {
      event.dataTransfer.setDragImage(button, button.offsetWidth / 2, button.offsetHeight / 2);
    }
    state.selectedTileId = tile.id;
  });

  if (context === "rack") {
    button.addEventListener("pointerdown", event => beginPointerDrag(event, tile, button));
  }

  return button;
}

function beginPointerDrag(event, tile, source) {
  if (!window.PointerEvent || state.gameOver || state.mode !== "play") return;
  if (event.pointerType === "mouse" && event.button !== 0) return;

  pointerDrag = {
    id: tile.id,
    tile,
    source,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX,
    y: event.clientY,
    dragging: false,
    ghost: null,
    targetCell: null
  };

  source.setPointerCapture?.(event.pointerId);
  source.addEventListener("pointermove", onPointerDragMove);
  source.addEventListener("pointerup", onPointerDragEnd, { once: true });
  source.addEventListener("pointercancel", onPointerDragCancel, { once: true });
}

function onPointerDragMove(event) {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;

  pointerDrag.x = event.clientX;
  pointerDrag.y = event.clientY;
  const moved = Math.hypot(pointerDrag.x - pointerDrag.startX, pointerDrag.y - pointerDrag.startY);
  if (!pointerDrag.dragging && moved < 7) return;

  if (!pointerDrag.dragging) startPointerDragGhost();
  event.preventDefault();
  movePointerDragGhost(pointerDrag.x, pointerDrag.y);
  updateDropTarget(pointerDrag.x, pointerDrag.y);
}

function startPointerDragGhost() {
  if (!pointerDrag) return;
  pointerDrag.dragging = true;
  pointerDrag.source.classList.add("dragging-source");
  state.selectedTileId = pointerDrag.id;
  els.selectedLabel.textContent = pointerDrag.tile.display;

  const rect = pointerDrag.source.getBoundingClientRect();
  const ghost = pointerDrag.source.cloneNode(true);
  ghost.classList.add("drag-ghost");
  ghost.classList.remove("selected", "dragging-source");
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  document.body.appendChild(ghost);
  pointerDrag.ghost = ghost;
  movePointerDragGhost(pointerDrag.x, pointerDrag.y);
  setStatus("ลากเบี้ยไปวางบนช่องที่ต้องการ — ระบบจะล็อกกลางช่องให้");
}

function movePointerDragGhost(x, y) {
  if (!pointerDrag?.ghost) return;
  const rect = pointerDrag.ghost.getBoundingClientRect();
  pointerDrag.ghost.style.transform = `translate3d(${x - rect.width / 2}px, ${y - rect.height / 2}px, 0)`;
}

function updateDropTarget(x, y) {
  const cell = cellFromPoint(x, y);
  if (cell === pointerDrag?.targetCell) return;
  clearDropTarget();
  pointerDrag.targetCell = cell;
  if (!cell) return;
  const row = Number(cell.dataset.row);
  const col = Number(cell.dataset.col);
  cell.classList.add(state.board[row][col] ? "drop-invalid" : "drop-target");
}

async function onPointerDragEnd(event) {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  const drag = pointerDrag;
  cleanupPointerDrag({ keepSelection: drag.dragging });

  if (!drag.dragging) return;
  event.preventDefault();
  suppressTileClick = { id: drag.id, until: Date.now() + 450 };

  const cell = cellFromPoint(event.clientX, event.clientY) || drag.targetCell;
  if (!cell) {
    state.selectedTileId = null;
    render();
    return setStatus("ปล่อยนอกกระดาน — เบี้ยยังอยู่บนแท่น", true);
  }

  const row = Number(cell.dataset.row);
  const col = Number(cell.dataset.col);
  if (state.board[row][col]) {
    state.selectedTileId = null;
    render();
    return setStatus("ช่องปลายทางไม่ว่าง", true);
  }

  state.selectedTileId = drag.id;
  await placeSelectedTile(row, col);
}

function onPointerDragCancel(event) {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  cleanupPointerDrag();
  state.selectedTileId = null;
  render();
}

function cleanupPointerDrag({ keepSelection = false } = {}) {
  if (!pointerDrag) return;
  pointerDrag.source.classList.remove("dragging-source");
  pointerDrag.source.removeEventListener("pointermove", onPointerDragMove);
  pointerDrag.ghost?.remove();
  clearDropTarget();
  if (!keepSelection) state.selectedTileId = null;
  pointerDrag = null;
}

function cellFromPoint(x, y) {
  const element = document.elementFromPoint(x, y);
  return element?.closest?.(".cell") ?? null;
}

function clearDropTarget() {
  document.querySelectorAll(".cell.drop-target, .cell.drop-invalid").forEach(cell => {
    cell.classList.remove("drop-target", "drop-invalid");
  });
}

function render() {
  if (!state) return;
  document.body.classList.toggle("exchange-mode", state.mode === "exchange");

  document.querySelectorAll(".cell").forEach(cell => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const placed = state.board[row][col];
    cell.classList.toggle("pending", Boolean(placed?.pending));
    cell.querySelector(".tile")?.remove();
    if (placed) cell.appendChild(makeTileElement(placed.tile, placed.pending ? "pending" : "committed"));
  });

  els.rack.innerHTML = "";
  state.player.rack.forEach(tile => els.rack.appendChild(makeTileElement(tile, "rack")));

  els.bagCount.textContent = state.bag.length;
  els.playerName.textContent = state.player.name;
  els.playerScore.textContent = state.player.score;
  els.turnNumber.textContent = String(state.turn).padStart(2, "0");
  els.selectedLabel.textContent = selectedLabel();
  els.gameModeLabel.textContent = state.mode === "exchange" ? `เลือกเบี้ยที่จะสลับ ${state.exchangeIds.length} ตัว` : "เล่นคนเดียว";
  els.swapButtonLabel.textContent = state.mode === "exchange"
    ? (state.exchangeIds.length ? `ยืนยันสลับ ${state.exchangeIds.length} ตัว` : "เลือกเบี้ยที่จะสลับ")
    : "สลับเบี้ย";

  updatePreview();
  updateTimerDisplay();
  saveGame();
}

function selectedLabel() {
  if (state.mode === "exchange") return state.exchangeIds.length ? `${state.exchangeIds.length} ตัว` : "SWAP";
  return findTile(state.selectedTileId)?.display ?? "NONE";
}

function findTile(id) {
  if (!id) return null;
  return state.player.rack.find(tile => tile.id === id) ?? state.pending.find(item => item.tile.id === id)?.tile ?? null;
}

function selectTile(id) {
  if (state.gameOver || state.mode !== "play") return;
  state.selectedTileId = state.selectedTileId === id ? null : id;
  render();
  setStatus(state.selectedTileId ? "เลือกเบี้ยแล้ว — แตะช่องว่างบนกระดานเพื่อวาง" : "ยกเลิกการเลือกเบี้ยแล้ว");
}

async function onCellClick(event) {
  if (state.gameOver || state.mode !== "play") return;
  const row = Number(event.currentTarget.dataset.row);
  const col = Number(event.currentTarget.dataset.col);
  const placed = state.board[row][col];

  if (placed?.pending) returnPendingToRack(row, col);
  else if (placed) setStatus("ช่องนี้มีเบี้ยที่ยืนยันแล้ว", true);
  else if (!state.selectedTileId) setStatus("เลือกเบี้ยบนแท่นก่อน แล้วจึงเลือกช่องว่าง", true);
  else await placeSelectedTile(row, col);
}

function onCellDragEnter(event) {
  event.preventDefault();
  if (state.gameOver || state.mode !== "play") return;
  const cell = event.currentTarget;
  const row = Number(cell.dataset.row);
  const col = Number(cell.dataset.col);
  cell.classList.add(state.board[row][col] ? "drop-invalid" : "drop-target");
}

function onCellDragLeave(event) {
  event.currentTarget.classList.remove("drop-target", "drop-invalid");
}

async function onCellDrop(event) {
  event.preventDefault();
  event.currentTarget.classList.remove("drop-target", "drop-invalid");
  if (state.gameOver || state.mode !== "play") return;
  const row = Number(event.currentTarget.dataset.row);
  const col = Number(event.currentTarget.dataset.col);
  if (state.board[row][col]) return setStatus("ช่องปลายทางไม่ว่าง", true);
  state.selectedTileId = event.dataTransfer.getData("text/plain");
  await placeSelectedTile(row, col);
}

async function placeSelectedTile(row, col) {
  if (state.gameOver || state.mode !== "play") return false;
  if (!withinBoard(row, col) || state.board[row][col]) return false;

  const id = state.selectedTileId;
  const rackIndex = state.player.rack.findIndex(tile => tile.id === id);
  let tile;
  if (rackIndex >= 0) tile = state.player.rack.splice(rackIndex, 1)[0];
  if (!tile) return false;

  if (needsChoice(tile)) {
    const choice = await chooseTileValue(tile);
    if (!choice) {
      resetTileChoice(tile);
      state.player.rack.push(tile);
      state.selectedTileId = null;
      render();
      return false;
    }
    tile.display = choice;
    tile.choice = choice;
  }

  state.board[row][col] = { tile, pending: true };
  state.pending.push({ tile, row, col });
  state.selectedTileId = null;
  render();
  playSound("place");
  setStatus(`วาง ${tile.display} ที่ ${String.fromCharCode(65 + col)}${row + 1} แล้ว`);
  return true;
}

function needsChoice(tile) {
  return tile.source === "◇" || tile.source === "±" || tile.source === "×/÷";
}

function resetTileChoice(tile) {
  tile.display = tile.source;
  tile.choice = null;
}

function chooseTileValue(tile) {
  return new Promise(resolve => {
    const choices = tile.source === "◇" ? WILD_VALUES : TILE_DEFS[tile.source].choices;
    els.wildDialogTitle.textContent = tile.source === "◇" ? "เลือกค่าของเบี้ย ◇" : `เลือกค่าของเบี้ย ${tile.source}`;
    els.wildChoices.innerHTML = "";
    els.wildDialog.returnValue = "";

    choices.forEach(value => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = value;
      button.addEventListener("click", () => els.wildDialog.close(value));
      els.wildChoices.appendChild(button);
    });

    const close = () => {
      els.wildDialog.removeEventListener("close", close);
      resolve(els.wildDialog.returnValue && els.wildDialog.returnValue !== "cancel" ? els.wildDialog.returnValue : null);
    };
    els.wildDialog.addEventListener("close", close);
    els.wildDialog.showModal();
  });
}

function returnPendingToRackById(id) {
  const item = state.pending.find(p => p.tile.id === id);
  if (item) returnPendingToRack(item.row, item.col);
}

function returnPendingToRack(row, col) {
  const index = state.pending.findIndex(item => item.row === row && item.col === col);
  if (index < 0) return;
  const [item] = state.pending.splice(index, 1);
  state.board[row][col] = null;
  resetTileChoice(item.tile);
  state.player.rack.push(item.tile);
  state.selectedTileId = null;
  render();
  setStatus("คืนเบี้ยไปที่แท่นแล้ว");
}

function recallAll(options = {}) {
  if (!state || state.gameOver) return;
  if (state.mode === "exchange") {
    cancelExchangeMode();
    return;
  }
  if (!state.pending.length) {
    if (!options.silent) setStatus("ยังไม่มีเบี้ยที่ต้องคืน");
    return;
  }
  state.pending.forEach(({ tile, row, col }) => {
    state.board[row][col] = null;
    resetTileChoice(tile);
    state.player.rack.push(tile);
  });
  state.pending = [];
  state.selectedTileId = null;
  render();
  if (!options.silent) setStatus("คืนเบี้ยทั้งหมดไปที่แท่นแล้ว");
}

function validatePending() {
  if (!state.pending.length) return invalid("ยังไม่ได้วางเบี้ยในตานี้");

  const rows = new Set(state.pending.map(item => item.row));
  const cols = new Set(state.pending.map(item => item.col));
  if (rows.size > 1 && cols.size > 1) return invalid("เบี้ยใหม่ต้องอยู่ในแนวนอนหรือแนวตั้งเดียวกัน");

  let candidateLines = [];
  if (state.pending.length === 1) {
    const only = state.pending[0];
    const horizontal = collectLine(only.row, only.col, 0, 1);
    const vertical = collectLine(only.row, only.col, 1, 0);
    candidateLines = [horizontal, vertical].filter(line => line.length > 1);
    if (!candidateLines.length) return invalid("ต้องวางให้เกิดสมการอย่างน้อยหนึ่งแนว");
  } else {
    const horizontalMove = rows.size === 1;
    const mainLine = collectLine(state.pending[0].row, state.pending[0].col, horizontalMove ? 0 : 1, horizontalMove ? 1 : 0);
    const pendingIds = new Set(state.pending.map(item => item.tile.id));
    const linePendingCount = mainLine.filter(cell => pendingIds.has(cell.tile.id)).length;
    if (linePendingCount !== state.pending.length) return invalid("ห้ามมีช่องว่างระหว่างเบี้ยใหม่ในตาเดียวกัน");

    candidateLines.push(mainLine);
    state.pending.forEach(item => {
      const cross = collectLine(item.row, item.col, horizontalMove ? 1 : 0, horizontalMove ? 0 : 1);
      if (cross.length > 1) candidateLines.push(cross);
    });
  }

  const uniqueLines = dedupeLines(candidateLines);
  if (uniqueLines.some(line => line.length < 3)) return invalid("สมการต้องมีอย่างน้อย 3 เบี้ย เช่น 1=1");

  if (state.committedCount === 0) {
    if (!uniqueLines.some(line => line.some(cell => cell.row === CENTER && cell.col === CENTER))) {
      return invalid("ตาแรกต้องพาดผ่านดาวกลางกระดาน");
    }
  } else {
    const connects = state.pending.some(item => neighbors(item.row, item.col).some(([r, c]) => state.board[r]?.[c] && !state.board[r][c].pending));
    if (!connects) return invalid("สมการใหม่ต้องเชื่อมกับเบี้ยเดิมอย่างน้อยหนึ่งจุด");
  }

  const equations = [];
  for (const line of uniqueLines) {
    const result = validateEquation(line);
    const text = line.map(cell => cell.tile.display).join("");
    if (!result.valid) return invalid(`สมการ “${text}” ไม่ถูกต้อง: ${result.reason}`, equations);
    equations.push({ cells: line, text });
  }

  const score = equations.reduce((sum, equation) => sum + scoreEquation(equation.cells), 0) + (state.pending.length === RACK_SIZE ? BINGO_BONUS : 0);
  return { valid: true, equations, score, bingo: state.pending.length === RACK_SIZE };
}

function invalid(reason, equations = []) {
  return { valid: false, reason, equations, score: 0, bingo: false };
}

function dedupeLines(lines) {
  const seen = new Set();
  const unique = [];
  for (const line of lines) {
    const signature = line.map(cell => `${cell.row},${cell.col}`).join("|");
    if (seen.has(signature)) continue;
    seen.add(signature);
    unique.push(line);
  }
  return unique;
}

function collectLine(row, col, dr, dc) {
  let r = row;
  let c = col;
  while (withinBoard(r - dr, c - dc) && state.board[r - dr][c - dc]) {
    r -= dr;
    c -= dc;
  }

  const line = [];
  while (withinBoard(r, c) && state.board[r][c]) {
    line.push({ ...state.board[r][c], row: r, col: c });
    r += dr;
    c += dc;
  }
  return line;
}

function withinBoard(row, col) {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

function neighbors(row, col) {
  return [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]].filter(([r, c]) => withinBoard(r, c));
}

function validateEquation(input) {
  try {
    const tokens = Array.isArray(input) ? tokenizeCells(input) : tokenizeText(String(input));
    const equalCount = tokens.filter(token => token.type === "equal").length;
    if (equalCount < 1) return { valid: false, reason: "ต้องมีเครื่องหมาย = อย่างน้อยหนึ่งตัว" };

    const segments = splitByEquals(tokens);
    if (segments.some(segment => segment.length === 0)) return { valid: false, reason: "ทั้งสองฝั่งของ = ต้องมีค่า" };

    const values = segments.map(evaluateSegment);
    const first = values[0];
    const equal = values.every(value => first.n * value.d === value.n * first.d);
    return { valid: equal, reason: equal ? "" : "ค่าของทุกฝั่งไม่เท่ากัน", tokens };
  } catch (error) {
    return { valid: false, reason: error.message || "รูปแบบสมการไม่ถูกต้อง" };
  }
}

function splitByEquals(tokens) {
  const segments = [[]];
  tokens.forEach(token => {
    if (token.type === "equal") segments.push([]);
    else segments[segments.length - 1].push(token);
  });
  return segments;
}

function tokenizeCells(cells) {
  const tokens = [];
  let digitBuffer = "";

  const flushDigits = () => {
    if (!digitBuffer) return;
    pushNumberToken(tokens, digitBuffer);
    digitBuffer = "";
  };

  for (const cell of cells) {
    const tile = cell.tile ?? cell;
    const symbol = String(tile.display);
    if (/^\d$/.test(symbol) && canJoinAsDigit(tile)) {
      digitBuffer += symbol;
      continue;
    }

    flushDigits();
    if (/^\d+$/.test(symbol)) pushNumberToken(tokens, symbol);
    else if (OPERATORS.has(symbol)) tokens.push({ type: "operator", value: symbol });
    else if (symbol === "=") tokens.push({ type: "equal", value: symbol });
    else throw new Error(`ใช้เบี้ย “${symbol}” ในสมการไม่ได้`);
  }
  flushDigits();
  return tokens;
}

function tokenizeText(raw) {
  const text = raw.replaceAll("-", "−").replace(/\s+/g, "");
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    if (/\d/.test(char)) {
      let number = char;
      i++;
      while (i < text.length && /\d/.test(text[i])) {
        number += text[i];
        i++;
      }
      pushNumberToken(tokens, number);
    } else if (OPERATORS.has(char)) {
      tokens.push({ type: "operator", value: char });
      i++;
    } else if (char === "=") {
      tokens.push({ type: "equal", value: char });
      i++;
    } else {
      throw new Error(`มีสัญลักษณ์ที่ใช้ไม่ได้: ${char}`);
    }
  }
  return tokens;
}

function canJoinAsDigit(tile) {
  return /^\d$/.test(tile.display) && (/^\d$/.test(tile.source) || tile.source === "◇");
}

function pushNumberToken(tokens, value) {
  if (value.length > 3) throw new Error("เลขติดกันได้ไม่เกิน 3 หลัก");
  if (value.length > 1 && value.startsWith("0")) throw new Error("เลขหลายหลักห้ามขึ้นต้นด้วย 0");
  tokens.push({ type: "number", value });
}

function evaluateSegment(tokens) {
  const values = [];
  const ops = [];
  const precedence = { "+": 1, "−": 1, "×": 2, "÷": 2 };

  const apply = () => {
    const op = ops.pop();
    const b = values.pop();
    const a = values.pop();
    if (!a || !b) throw new Error("รูปแบบสมการไม่ถูกต้อง");
    values.push(calcFraction(a, b, op));
  };

  let expectNumber = true;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type === "number") {
      if (!expectNumber) throw new Error("ตัวเลขติดกันโดยไม่มีเครื่องหมาย");
      values.push({ n: BigInt(token.value), d: 1n });
      expectNumber = false;
      continue;
    }

    if (token.type !== "operator") throw new Error("รูปแบบสมการไม่ถูกต้อง");

    if (expectNumber) {
      if (token.value === "−" && i === 0) {
        const next = tokens[i + 1];
        if (!next || next.type !== "number") throw new Error("เครื่องหมายลบต้องนำหน้าตัวเลข");
        if (BigInt(next.value) === 0n) throw new Error("ห้ามใช้ − นำหน้าศูนย์");
        values.push({ n: -BigInt(next.value), d: 1n });
        i++;
        expectNumber = false;
        continue;
      }
      if (token.value === "+" && i === 0) throw new Error("ห้ามใช้ + นำหน้าจำนวน");
      throw new Error("เครื่องหมายติดกันหรืออยู่ผิดตำแหน่ง");
    }

    while (ops.length && precedence[ops.at(-1)] >= precedence[token.value]) apply();
    ops.push(token.value);
    expectNumber = true;
  }

  if (expectNumber) throw new Error("สมการจบด้วยเครื่องหมายไม่ได้");
  while (ops.length) apply();
  if (values.length !== 1) throw new Error("รูปแบบสมการไม่ถูกต้อง");
  return values[0];
}

function calcFraction(a, b, op) {
  if (op === "÷" && b.n === 0n) throw new Error("หารด้วยศูนย์ไม่ได้");
  let n;
  let d;
  if (op === "+") { n = a.n * b.d + b.n * a.d; d = a.d * b.d; }
  else if (op === "−") { n = a.n * b.d - b.n * a.d; d = a.d * b.d; }
  else if (op === "×") { n = a.n * b.n; d = a.d * b.d; }
  else if (op === "÷") { n = a.n * b.d; d = a.d * b.n; }
  else throw new Error("เครื่องหมายไม่ถูกต้อง");

  if (d < 0n) { n = -n; d = -d; }
  const divisor = gcd(absBigInt(n), absBigInt(d));
  return { n: n / divisor, d: d / divisor };
}

function absBigInt(value) {
  return value < 0n ? -value : value;
}

function gcd(a, b) {
  while (b !== 0n) [a, b] = [b, a % b];
  return a || 1n;
}

function scoreEquation(cells) {
  let subtotal = 0;
  let equationMultiplier = 1;

  cells.forEach(cell => {
    const base = cell.tile.points;
    if (!cell.pending) {
      subtotal += base;
      return;
    }

    const bonus = BONUS_MAP.get(`${cell.row},${cell.col}`);
    if (bonus === "x2t") subtotal += base * 2;
    else if (bonus === "x3t") subtotal += base * 3;
    else subtotal += base;

    if (bonus === "x2e") equationMultiplier *= 2;
    if (bonus === "x3e") equationMultiplier *= 3;
  });

  return subtotal * equationMultiplier;
}

function updatePreview() {
  if (!state.pending.length) {
    els.preview.className = "equation-preview empty";
    els.preview.querySelector("strong").textContent = "—";
    els.preview.querySelector("small").textContent = state.mode === "exchange"
      ? "เลือกเบี้ยบนแท่น แล้วกดสลับเบี้ยอีกครั้งเพื่อยืนยัน"
      : "วางเบี้ยบนกระดานเพื่อดูสมการและคะแนน";
    els.previewScore.textContent = "0";
    return;
  }

  const result = validatePending();
  const fallback = state.pending.map(item => item.tile.display).join(" ");
  const text = result.equations?.length ? result.equations.map(equation => equation.text).join(" / ") : fallback;
  els.preview.className = `equation-preview ${result.valid ? "valid" : "invalid"}`;
  els.preview.querySelector("strong").textContent = text || fallback;
  els.preview.querySelector("small").textContent = result.valid
    ? `${result.equations.length} สมการพร้อมยืนยัน${result.bingo ? " · Bingo +40" : ""}`
    : result.reason;
  els.previewScore.textContent = result.score ?? 0;
}

function submitMove() {
  if (state.gameOver) return;
  if (state.mode === "exchange") return confirmExchange();

  const result = validatePending();
  if (!result.valid) {
    playSound("error");
    return setStatus(result.reason, true);
  }

  state.pending.forEach(({ row, col }) => {
    state.board[row][col].pending = false;
  });

  state.committedCount += state.pending.length;
  state.player.score += result.score;
  const summary = `${result.equations.map(equation => equation.text).join(" / ")} · +${result.score}`;
  addLog("ตา " + state.turn, summary);

  state.pending = [];
  state.selectedTileId = null;
  state.exchangeIds = [];
  state.mode = "play";
  state.consecutivePasses = 0;
  drawTiles(state);

  playSound("success");
  bumpScore();

  if (shouldEndGame()) return endGame("เยี่ยมมาก! คุณใช้เบี้ยหมดและถุงเบี้ยว่างแล้ว");
  nextTurn();
  setStatus(`ยืนยันสำเร็จ +${result.score} แต้ม — เล่นต่อได้เลย`);
}

function enterExchangeMode() {
  if (state.gameOver) return;
  if (state.pending.length) return setStatus("คืนเบี้ยบนกระดานก่อนสลับเบี้ย", true);
  if (state.bag.length < 5) return setStatus("สลับเบี้ยไม่ได้ เพราะถุงเหลือน้อยกว่า 5 ตัว", true);
  state.mode = "exchange";
  state.exchangeIds = [];
  state.selectedTileId = null;
  render();
  setStatus("เลือกเบี้ยบนแท่นที่อยากสลับ แล้วกดปุ่มสลับเบี้ยอีกครั้งเพื่อยืนยัน");
}

function toggleExchangeTile(id) {
  const index = state.exchangeIds.indexOf(id);
  if (index >= 0) state.exchangeIds.splice(index, 1);
  else if (state.exchangeIds.length < RACK_SIZE) state.exchangeIds.push(id);
  render();
}

function cancelExchangeMode() {
  state.mode = "play";
  state.exchangeIds = [];
  render();
  setStatus("ออกจากโหมดสลับเบี้ยแล้ว");
}

function confirmExchange() {
  if (state.gameOver) return;
  if (!state.exchangeIds.length) return setStatus("เลือกเบี้ยอย่างน้อย 1 ตัวเพื่อสลับ", true);
  if (state.bag.length < 5) return setStatus("สลับเบี้ยไม่ได้ เพราะถุงเหลือน้อยกว่า 5 ตัว", true);
  if (state.bag.length < state.exchangeIds.length) return setStatus("ถุงเบี้ยเหลือไม่พอสำหรับจำนวนที่เลือก", true);

  const ids = new Set(state.exchangeIds);
  const returning = [];
  state.player.rack = state.player.rack.filter(tile => {
    if (!ids.has(tile.id)) return true;
    resetTileChoice(tile);
    returning.push(tile);
    return false;
  });

  drawTiles(state);
  state.bag.push(...returning);
  shuffle(state.bag);

  addLog("ตา " + state.turn, `สลับเบี้ย ${returning.length} ตัว`);
  state.mode = "play";
  state.exchangeIds = [];
  state.selectedTileId = null;
  state.consecutivePasses += 1;
  playSound("place");

  if (state.consecutivePasses >= PASS_LIMIT) return endGame("จบเซสชันเพราะไม่มีการทำคะแนน 3 ตาติดต่อกัน");
  nextTurn();
  setStatus(`สลับเบี้ย ${returning.length} ตัวแล้ว`);
}

function handleSwapButton() {
  if (state.mode === "exchange") confirmExchange();
  else enterExchangeMode();
}

function passTurn() {
  if (state.gameOver) return;
  if (state.mode === "exchange") cancelExchangeMode();
  if (state.pending.length) recallAll({ silent: true });

  state.consecutivePasses += 1;
  addLog("ตา " + state.turn, "ผ่านตา");
  playSound("place");

  if (state.consecutivePasses >= PASS_LIMIT) return endGame("จบเซสชันเพราะผ่านตา 3 ครั้งติดต่อกัน");
  nextTurn();
  setStatus("ผ่านตาแล้ว — ลองจัดเบี้ยชุดใหม่จากแท่นเดิมได้เลย");
}

function nextTurn() {
  state.turn += 1;
  state.selectedTileId = null;
  state.exchangeIds = [];
  state.mode = "play";
  startTurnClock(true);
  render();
}

function shouldEndGame() {
  return state.bag.length === 0 && state.player.rack.length === 0;
}

function endGame(reason = "จบเซสชัน") {
  state.gameOver = true;
  state.mode = "play";
  state.exchangeIds = [];
  stopTimer();

  const leftover = state.player.rack.reduce((sum, tile) => sum + tile.points, 0);
  if (leftover > 0 && !state.endPenaltyApplied) {
    state.player.score -= leftover;
    state.endPenaltyApplied = true;
  }

  els.endTitle.textContent = "สรุปคะแนน";
  els.endSummary.innerHTML = `
    <p>${escapeHtml(reason)}</p>
    <div><span>คะแนนรวม</span><strong>${state.player.score} แต้ม</strong></div>
    <div><span>เบี้ยคงเหลือ</span><strong>${state.player.rack.length} ตัว${leftover ? ` · หัก ${leftover}` : ""}</strong></div>
    <div><span>จำนวนตา</span><strong>${state.turn}</strong></div>
  `;
  render();
  clearSavedGame();
  els.endDialog.showModal();
}

function addLog(who, move) {
  const li = document.createElement("li");
  li.innerHTML = `<span>${escapeHtml(who)}</span><b>${escapeHtml(move)}</b>`;
  els.log.prepend(li);
  while (els.log.children.length > 7) els.log.lastElementChild.remove();
}

function setStatus(message, error = false) {
  els.status.textContent = message;
  els.statusBlock.classList.toggle("error", error);
  if (error) showToast(message, true);
}

function showToast(message, error = false) {
  els.toast.textContent = message;
  els.toast.classList.toggle("error", error);
  els.toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => els.toast.classList.remove("show"), 2300);
}

function bumpScore() {
  els.playerScore.classList.remove("score-pop");
  void els.playerScore.offsetWidth;
  els.playerScore.classList.add("score-pop");
}

function startNewGame(skipConfirm = false) {
  if (!skipConfirm && state && (state.committedCount || state.pending.length) && !window.confirm("เริ่มเกมใหม่และล้างกระดานปัจจุบันหรือไม่?")) return;
  state = freshState();
  clearSavedGame();
  els.log.innerHTML = '<li><span>ระบบ</span><b>เกมใหม่พร้อมแล้ว</b></li>';
  applySettings();
  startTurnClock(true);
  render();
  setStatus("เลือกเบี้ยจากแท่น แล้วเลือกช่องบนกระดาน");
}

function startTurnClock(reset = false) {
  stopTimer();
  if (!state || state.gameOver || !settings.timerSeconds) {
    if (state) state.turnDeadline = null;
    updateTimerDisplay();
    return;
  }
  if (reset || !state.turnDeadline) state.turnDeadline = Date.now() + settings.timerSeconds * 1000;
  timerInterval = setInterval(updateTimer, 250);
  updateTimer();
}

function stopTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}

function updateTimer() {
  if (!state || state.gameOver || !settings.timerSeconds || !state.turnDeadline) return updateTimerDisplay();
  const remaining = Math.ceil((state.turnDeadline - Date.now()) / 1000);
  if (remaining <= 0) {
    stopTimer();
    setStatus("หมดเวลา ระบบผ่านตาให้อัตโนมัติ", true);
    passTurn();
    return;
  }
  updateTimerDisplay(remaining);
}

function updateTimerDisplay(forcedRemaining = null) {
  if (!els.turnTimer) return;
  const timerShell = els.turnTimer.closest(".timer-stat");
  timerShell?.classList.remove("warning", "critical");
  if (!settings.timerSeconds || !state?.turnDeadline || state.gameOver) {
    els.turnTimer.textContent = "∞";
    return;
  }
  const remaining = forcedRemaining ?? Math.max(0, Math.ceil((state.turnDeadline - Date.now()) / 1000));
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  els.turnTimer.textContent = `${minutes}:${String(seconds).padStart(2, "0")}`;
  timerShell?.classList.toggle("warning", remaining <= 30 && remaining > 10);
  timerShell?.classList.toggle("critical", remaining <= 10);
}

function playSound(kind) {
  if (!settings.sound) return;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(kind === "success" ? 680 : kind === "error" ? 180 : 420, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.14);
  } catch {
    /* Audio is optional. */
  }
}

function openSettings() {
  els.settingPlayerName.value = settings.playerName;
  els.settingTimer.value = String(settings.timerSeconds);
  els.settingSound.checked = settings.sound;
  els.settingMotion.checked = settings.motion;
  els.settingContrast.checked = settings.contrast;
  els.settingAutoSave.checked = settings.autoSave;
  els.settingsDialog.showModal();
}

function saveSettingsFromForm() {
  settings = {
    playerName: els.settingPlayerName.value.trim() || DEFAULT_SETTINGS.playerName,
    timerSeconds: Number(els.settingTimer.value),
    sound: els.settingSound.checked,
    motion: els.settingMotion.checked,
    contrast: els.settingContrast.checked,
    autoSave: els.settingAutoSave.checked
  };
  saveSettings();
  applySettings();
  startTurnClock(true);
  render();
  showToast("บันทึกการตั้งค่าแล้ว");
}

function initTutorial() {
  renderTutorialDots();
  els.tutorialNext.addEventListener("click", () => {
    if (tutorialStep >= 2) {
      els.tutorialDialog.close("done");
      return;
    }
    tutorialStep += 1;
    renderTutorial();
  });
  els.tutorialDialog.addEventListener("close", () => localStorage.setItem(ONBOARD_KEY, "1"));
  if (!localStorage.getItem(ONBOARD_KEY)) setTimeout(() => els.tutorialDialog.showModal(), 450);
}

function renderTutorialDots() {
  els.tutorialDots.innerHTML = Array.from({ length: 3 }, (_, index) => `<i class="${index === tutorialStep ? "active" : ""}"></i>`).join("");
}

function renderTutorial() {
  document.querySelectorAll(".tutorial-step").forEach(step => {
    step.classList.toggle("active", Number(step.dataset.step) === tutorialStep);
  });
  els.tutorialNext.textContent = tutorialStep >= 2 ? "เริ่มเล่น" : "ต่อไป";
  renderTutorialDots();
}

function initPwaInstall() {
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    els.installButton.hidden = false;
  });

  els.installButton?.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice.catch(() => null);
    deferredInstallPrompt = null;
    els.installButton.hidden = true;
  });

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.querySelector("#submitButton").addEventListener("click", submitMove);
document.querySelector("#recallButton").addEventListener("click", () => recallAll());
document.querySelector("#swapButton").addEventListener("click", handleSwapButton);
document.querySelector("#passButton").addEventListener("click", passTurn);
document.querySelector("#newGameButton").addEventListener("click", () => startNewGame());
document.querySelector("#rulesButton").addEventListener("click", () => els.rulesDialog.showModal());
document.querySelector("#settingsButton").addEventListener("click", openSettings);
document.querySelector("#endNewGame").addEventListener("click", () => startNewGame(true));

els.settingsDialog.addEventListener("close", () => {
  if (els.settingsDialog.returnValue === "save") saveSettingsFromForm();
});

document.addEventListener("keydown", event => {
  if (document.querySelector("dialog[open]") || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
  if (event.key === "Enter") submitMove();
  if (event.key.toLowerCase() === "r") recallAll();
  if (event.key.toLowerCase() === "s") handleSwapButton();
  if (event.key.toLowerCase() === "p") passTurn();
  if (event.key === "Escape") {
    if (state.mode === "exchange") cancelExchangeMode();
    else {
      state.selectedTileId = null;
      render();
      setStatus("ยกเลิกการเลือกแล้ว");
    }
  }
});

Object.defineProperty(window, "state", { get: () => state });
Object.assign(window, {
  BOARD_SIZE,
  CENTER,
  RACK_SIZE,
  TILE_DISTRIBUTION,
  TILE_DEFS,
  makeTile,
  startNewGame,
  validateEquation,
  validatePending,
  placeSelectedTile,
  submitMove,
  recallAll,
  scoreEquation
});

window.AMathSolo = {
  get state() { return state; },
  setState(nextState) { state = nextState; render(); },
  makeTile,
  validateEquation,
  validatePending,
  startNewGame,
  render
};

initBoard();
applySettings();
state = loadSavedState() || freshState();
startTurnClock(true);
render();
setStatus("เลือกเบี้ยจากแท่น แล้วเลือกช่องบนกระดาน");
initTutorial();
initPwaInstall();
