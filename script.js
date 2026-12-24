import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const container = document.getElementById("canvas-container");
const counterEl = document.getElementById("photo-counter");
const queuePillEl = document.getElementById("queue-pill");
const drawerEl = document.getElementById("live-drawer");
const drawerToggleBtn = document.getElementById("drawer-toggle");
const closeDrawerBtn = document.getElementById("close-drawer-btn");
const hideDrawerBtn = document.getElementById("hide-drawer-permanently");
const restorePillEl = document.getElementById("restore-drawer-pill");
const pauseBtn = document.getElementById("pause-btn");
const existingHudToggleBtn = document.getElementById("hud-toggle-btn");
const handleInputEl = document.getElementById("live-handle");
const applyHandleBtn = document.getElementById("apply-handle-btn");
const statusLineEl = document.getElementById("status-line");
const testPrintBtn = document.getElementById("test-print-btn");
const clearQueueBtn = document.getElementById("clear-queue-btn");

const urlParams = new URLSearchParams(window.location.search);
let viewMode = urlParams.get("view") === "desk" ? "desk" : "feed";

// --- CONFIGURAÇÃO DE CATEGORIAS ---
const CATEGORY_CONFIG = {
  comentario: {
    id: "comentario",
    label: "Comentário",
    priority: 1,
    grayscale: true,
    scale: 0.96,
    frameColor: "#f5f2eb",
    borderColor: "rgba(17,18,22,0.22)",
    highlightMs: 1400,
    cooldownMs: 120000,
    particles: 0,
    soundPreset: "comment"
  },
  colorida: {
    id: "colorida",
    label: "Colorida",
    priority: 2,
    grayscale: false,
    scale: 1.06,
    frameColor: "#fff8eb",
    borderColor: "#38bdf8",
    highlightMs: 2200,
    cooldownMs: 0,
    particles: 8,
    soundPreset: "color"
  },
  especial: {
    id: "especial",
    label: "Especial",
    priority: 3,
    grayscale: false,
    scale: 1.14,
    frameColor: "#f1f5f9",
    borderColor: "#cbd5e1",
    highlightMs: 3000,
    cooldownMs: 0,
    particles: 16,
    soundPreset: "special"
  },
  premium: {
    id: "premium",
    label: "Premium",
    priority: 4,
    grayscale: false,
    scale: 1.22,
    frameColor: "#fffbeb",
    borderColor: "#f59e0b",
    highlightMs: 4200,
    cooldownMs: 0,
    particles: 28,
    soundPreset: "premium"
  },
  lendaria: {
    id: "lendaria",
    label: "Lendária",
    priority: 5,
    grayscale: false,
    scale: 1.3,
    frameColor: "#fef3c7",
    borderColor: "#facc15",
    highlightMs: 6000,
    cooldownMs: 0,
    particles: 44,
    soundPreset: "legendary"
  }
};

function resolveCategory({ category, coins = 0, isGift = false }) {
  if (category && CATEGORY_CONFIG[category]) return category;
  if (!isGift && coins <= 0) return "comentario";
  if (coins >= 1000) return "lendaria";
  if (coins >= 100) return "premium";
  if (coins >= 10) return "especial";
  return "colorida";
}

// --- BASE VISUAL SEM FAIXAS ---
document.documentElement.style.background = "#222430";
document.body.style.margin = "0";
document.body.style.overflow = "hidden";
document.body.style.background = "#222430";
if (container) {
  container.style.position = "fixed";
  container.style.inset = "0";
  container.style.width = "100vw";
  container.style.height = "100dvh";
}

// --- CONTROLES DO TOPO ---
const topControlsBar = document.createElement("div");
topControlsBar.id = "top-controls-bar";
Object.assign(topControlsBar.style, {
  position: "fixed",
  top: "calc(14px + env(safe-area-inset-top, 0px))",
  right: "calc(14px + env(safe-area-inset-right, 0px))",
  zIndex: "60",
  display: "flex",
  alignItems: "center",
  gap: "8px"
});
document.body.appendChild(topControlsBar);

const viewModeBtn = document.createElement("button");
viewModeBtn.id = "view-mode-btn";
viewModeBtn.type = "button";
viewModeBtn.textContent = viewMode === "feed" ? "Mesa" : "Feed 3D";
Object.assign(viewModeBtn.style, {
  height: "36px",
  padding: "0 12px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.22)",
  background: "rgba(24,24,29,0.88)",
  color: "#f8fafc",
  fontSize: "12px",
  fontWeight: "700",
  cursor: "pointer",
  backdropFilter: "blur(8px)"
});
topControlsBar.appendChild(viewModeBtn);

const hudToggleBtn = document.createElement("button");
hudToggleBtn.id = "hud-toggle-btn-runtime";
hudToggleBtn.type = "button";
hudToggleBtn.textContent = "👁";
Object.assign(hudToggleBtn.style, {
  width: "36px",
  height: "36px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.22)",
  background: "rgba(24,24,29,0.88)",
  color: "#f8fafc",
  fontSize: "15px",
  cursor: "pointer",
  backdropFilter: "blur(8px)"
});
if (existingHudToggleBtn) existingHudToggleBtn.style.display = "none";
topControlsBar.appendChild(hudToggleBtn);

const tickerBanner = document.createElement("div");
Object.assign(tickerBanner.style, {
  position: "fixed",
  top: "calc(62px + env(safe-area-inset-top, 0px))",
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: "45",
  padding: "6px 14px",
  borderRadius: "999px",
  background: "rgba(15, 18, 26, 0.88)",
  border: "1px solid rgba(250, 204, 21, 0.35)",
  color: "#f8fafc",
  fontSize: "12px",
  fontWeight: "700",
  display: "none",
  whiteSpace: "nowrap",
  pointerEvents: "none"
});
document.body.appendChild(tickerBanner);

let tickerTimer = null;
function showTicker(text) {
  tickerBanner.textContent = text;
  tickerBanner.style.display = "block";
  clearTimeout(tickerTimer);
  tickerTimer = setTimeout(() => {
    tickerBanner.style.display = "none";
  }, 2400);
}

// --- ÁUDIO DE IMPRESSORA TÉRMICA + CATEGORIAS ---
const ambientAudio = (() => {
  let ctx = null;
  let sfxGain = null;
  let isMuted = false;

  function ensureCtx() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.72;
    sfxGain.connect(ctx.destination);
  }

  function playPrintPass(preset = "comment", durationMs = 1350) {
    ensureCtx();
    if (!ctx || !sfxGain || isMuted) return;
    const now = ctx.currentTime;
    const totalSec = durationMs / 1000;

    // Ruído suave da cabeça térmica
    const len = Math.max(1, Math.floor(ctx.sampleRate * totalSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * 0.35;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1950, now);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.06);
    gain.gain.setValueAtTime(0.045, now + totalSec * 0.85);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + totalSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    src.start(now);
    src.stop(now + totalSec + 0.02);

    // Cliques do passo do motor
    const steps = preset === "legendary" ? 12 : 7;
    for (let i = 0; i < steps; i++) {
      const t = now + (i / steps) * (totalSec * 0.9);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(160 + (i % 2) * 35, t);
      osc.frequency.exponentialRampToValueAtTime(88, t + 0.06);
      g.gain.setValueAtTime(0.032, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.085);
    }
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "♪";
  Object.assign(btn.style, {
    width: "36px",
    height: "36px",
    borderRadius: "999px",
    border: "1px solid rgba(255,255,255,0.22)",
    background: "rgba(24,24,29,0.88)",
    color: "#f8fafc",
    fontSize: "15px",
    cursor: "pointer"
  });
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    ensureCtx();
    isMuted = !isMuted;
    btn.style.opacity = isMuted ? "0.55" : "1";
  });
  topControlsBar.appendChild(btn);

  return { playPrintPass };
})();

// --- CENA THREE.JS ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222430);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xdbeafe, 0x2a2528, 1.25));
const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.85);
keyLight.position.set(3, 8, 6);
scene.add(keyLight);

// --- MODO DESK (APOIO) ---
const deskSceneGroup = new THREE.Group();
scene.add(deskSceneGroup);

const deskTop = new THREE.Mesh(
  new THREE.BoxGeometry(8.4, 0.16, 2.95),
  new THREE.MeshStandardMaterial({ color: 0x7c8088, roughness: 0.72 })
);
deskTop.position.set(0, 1.62, -0.85);
deskSceneGroup.add(deskTop);

const printerDesk = new THREE.Mesh(
  new THREE.BoxGeometry(2.2, 0.75, 1.5),
  new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.45 })
);
printerDesk.position.set(-1.18, 2.08, -0.45);
deskSceneGroup.add(printerDesk);

// --- MODO FEED 3D (IMPRESSORA TÉRMICA ANIMADA) ---
const feedSceneGroup = new THREE.Group();
feedSceneGroup.position.set(0, 2.2, -1.2);
scene.add(feedSceneGroup);

const railMat = new THREE.MeshStandardMaterial({ color: 0x1d2028, metalness: 0.6, roughness: 0.35 });
[-2.05, 2.05].forEach((x) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 8.8, 0.36), railMat);
  rail.position.set(x, 0, -0.14);
  feedSceneGroup.add(rail);
});

// Barra superior da impressora
const headBarGroup = new THREE.Group();
headBarGroup.position.set(0, 2.75, 0.26);
feedSceneGroup.add(headBarGroup);

const headBar = new THREE.Mesh(
  new THREE.BoxGeometry(4.56, 0.56, 0.64),
  new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.42 })
);
headBarGroup.add(headBar);

// LED de status na barra da impressora
const feedLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
const feedLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), feedLedMat);
feedLed.position.set(1.88, 0, 0.34);
headBarGroup.add(feedLed);

// Cabeça térmica deslizante (vai e volta durante a impressão)
const printHeadCarrier = new THREE.Mesh(
  new THREE.BoxGeometry(0.68, 0.24, 0.22),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5 })
);
printHeadCarrier.position.set(0, -0.26, 0.22);
headBarGroup.add(printHeadCarrier);

function createFeedPaperTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f6f3eb";
  ctx.fillRect(0, 0, 512, 1024);
  ctx.fillStyle = "#2b2f3a";
  for (let y = 24; y < 1024; y += 44) {
    ctx.beginPath();
    ctx.arc(22, y, 7, 0, Math.PI * 2);
    ctx.arc(490, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const feedPaperTex = createFeedPaperTexture();
const feedPaper = new THREE.Mesh(
  new THREE.PlaneGeometry(3.85, 8.2),
  new THREE.MeshBasicMaterial({ map: feedPaperTex })
);
feedPaper.position.set(0, -0.2, -0.02);
feedSceneGroup.add(feedPaper);

// Máscara inferior para esconder cartões que saem da área visível
const bottomMask = new THREE.Mesh(
  new THREE.BoxGeometry(4.6, 1.4, 0.4),
  new THREE.MeshBasicMaterial({ color: 0x222430 })
);
bottomMask.position.set(0, -4.55, 0.14);
feedSceneGroup.add(bottomMask);

const feedCardsGroup = new THREE.Group();
feedSceneGroup.add(feedCardsGroup);

const feedEntries = []; // { mesh, canvas, ctx, tex, w, h, items, progress, targetY, active }

function drawCardProgress(entry) {
  const { canvas, ctx, tex, items, progress } = entry;
  const lead = items[0];
  const cfg = CATEGORY_CONFIG[lead.category] || CATEGORY_CONFIG.comentario;
  const isLegend = lead.category === "lendaria";
  const isStrip = items.length > 1;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = isLegend ? "#181512" : cfg.frameColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = isLegend ? "#facc15" : cfg.borderColor;
  ctx.lineWidth = isLegend ? 16 : 8;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  const revealH = Math.max(12, Math.floor(canvas.height * progress));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, revealH);
  ctx.clip();

  ctx.fillStyle = isLegend ? "#facc15" : "#111827";
  ctx.font = "800 34px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(isLegend ? "★ LEGENDARY" : cfg.label.toUpperCase(), canvas.width / 2, 58);

  ctx.fillStyle = isLegend ? "#fef3c7" : "#1f2937";
  ctx.font = "700 30px sans-serif";
  const txt = isStrip ? `TIRA (${items.length})` : lead.handle;
  ctx.fillText(txt, canvas.width / 2, canvas.height * 0.62);
  ctx.restore();

  // Linha térmica brilhante enquanto imprime
  if (progress < 1) {
    ctx.fillStyle = isLegend ? "#fde047" : "#38bdf8";
    ctx.fillRect(10, revealH - 5, canvas.width - 20, 6);
  }

  tex.needsUpdate = true;
}

function createFeedEntry(items) {
  const lead = items[0];
  const cfg = CATEGORY_CONFIG[lead.category] || CATEGORY_CONFIG.comentario;
  const isLegend = lead.category === "lendaria";
  const isStrip = items.length > 1;

  const w = isLegend ? 3.35 : isStrip ? 3.25 : 1.75;
  const h = isLegend ? 2.15 : 1.68;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * 180);
  canvas.height = Math.round(h * 180);
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  mesh.position.set(0, 2.55 - h * 0.5, 0.04);
  feedCardsGroup.add(mesh);

  const entry = {
    mesh,
    canvas,
    ctx,
    tex,
    w,
    h,
    items,
    progress: 0.06,
    targetY: 2.55 - h * 0.5,
    active: true
  };
  drawCardProgress(entry);
  feedEntries.unshift(entry);

  while (feedEntries.length > 6) {
    const old = feedEntries.pop();
    feedCardsGroup.remove(old.mesh);
    old.tex.dispose();
    old.mesh.material.dispose();
  }
  return entry;
}

// --- FILA E EVENTOS ---
const queue = [];
const commentCooldownByUser = new Map();
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;
let activeEntry = null;
let printElapsedMs = 0;
let printDurationMs = 1350;

function enqueueEvent(rawEvent) {
  const handle = (rawEvent.handle || "@viewer").trim();
  const normHandle = (handle.startsWith("@") ? handle : `@${handle}`).toLowerCase();
  const category = resolveCategory(rawEvent);
  const cfg = CATEGORY_CONFIG[category];
  const now = Date.now();

  if (category === "comentario") {
    const prev = commentCooldownByUser.get(normHandle) || 0;
    if (now - prev < cfg.cooldownMs) return false;
    commentCooldownByUser.set(normHandle, now);
  }

  const item = { handle: normHandle, category, coins: Number(rawEvent.coins || 0) };
  if (cfg.priority === 1) queue.push(item);
  else {
    let idx = queue.findIndex((q) => CATEGORY_CONFIG[q.category].priority < cfg.priority);
    if (idx === -1) idx = queue.length;
    queue.splice(idx, 0, item);
  }
  showTicker(`${normHandle} entrou na fila (${cfg.label})`);
  return true;
}

function updateHud() {
  if (counterEl) counterEl.textContent = `${totalPrinted} FOTOS`;
  if (queuePillEl) queuePillEl.textContent = `Fila: ${queue.length}`;
}

function startNextPrint() {
  if (isPaused || isPrinting || queue.length === 0) {
    updateHud();
    return;
  }
  isPrinting = true;
  const batch = [];
  if (queue[0].category === "comentario" && queue.length >= 8) {
    while (batch.length < 4 && queue.length && queue[0].category === "comentario") {
      batch.push(queue.shift());
    }
  } else {
    batch.push(queue.shift());
  }

  const lead = batch[0];
  const cfg = CATEGORY_CONFIG[lead.category] || CATEGORY_CONFIG.comentario;
  printDurationMs = lead.category === "lendaria" ? 2100 : 1350;
  printElapsedMs = 0;

  activeEntry = createFeedEntry(batch);
  ambientAudio.playPrintPass(cfg.soundPreset, printDurationMs);
  updateHud();
}

function syncViewMode() {
  const isFeed = viewMode === "feed";
  deskSceneGroup.visible = !isFeed;
  feedSceneGroup.visible = isFeed;
  viewModeBtn.textContent = isFeed ? "Mesa" : "Feed 3D";
  controls.target.set(0, isFeed ? 1.55 : 3.4, -1.2);
  camera.position.set(0, isFeed ? 1.75 : 4.0, isFeed ? 9.8 : 12.2);
  controls.update();
}
syncViewMode();

viewModeBtn.addEventListener("click", () => {
  viewMode = viewMode === "feed" ? "desk" : "feed";
  syncViewMode();
});

// --- WEBSOCKET LOCAL ---
const LAB_WS_URL = urlParams.get("ws") || "ws://localhost:3001";
let labSocket = null;
function connectLabServer() {
  try {
    labSocket = new WebSocket(LAB_WS_URL);
  } catch {
    return;
  }
  labSocket.addEventListener("open", () => {
    if (statusLineEl) {
      statusLineEl.textContent = `WS conectado (${LAB_WS_URL})`;
      statusLineEl.classList.add("is-ok");
    }
  });
  labSocket.addEventListener("message", (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === "SET_PAUSED") {
        isPaused = Boolean(msg.paused);
        updateHud();
        if (!isPaused) startNextPrint();
      }
      if (msg.type === "CLEAR_QUEUE") {
        queue.length = 0;
        updateHud();
      }
      if (msg.type === "LIVE_PRINTER_EVENT") {
        enqueueEvent({
          handle: msg.username || "@viewer",
          category: msg.category,
          coins: Number(msg.coins || 0),
          isGift: Boolean(msg.isGift || Number(msg.coins || 0) > 0)
        });
        updateHud();
        startNextPrint();
      }
    } catch {}
  });
  labSocket.addEventListener("close", () => setTimeout(connectLabServer, 3000));
}
connectLabServer();

// --- BOTÕES DO HUD ---
let hudHidden = false;
hudToggleBtn.addEventListener("click", () => {
  hudHidden = !hudHidden;
  hudToggleBtn.textContent = hudHidden ? "🙈" : "👁";
  [counterEl, queuePillEl, drawerEl, drawerToggleBtn, restorePillEl, tickerBanner].forEach((el) => {
    if (!el) return;
    el.style.visibility = hudHidden ? "hidden" : "";
  });
});
drawerToggleBtn?.addEventListener("click", () => drawerEl?.classList.toggle("is-closed"));
closeDrawerBtn?.addEventListener("click", () => drawerEl?.classList.add("is-closed"));
hideDrawerBtn?.addEventListener("click", () => {
  drawerEl?.classList.add("is-hidden-permanently");
  restorePillEl?.classList.add("is-visible");
});
restorePillEl?.addEventListener("click", () => {
  drawerEl?.classList.remove("is-hidden-permanently", "is-closed");
  restorePillEl?.classList.remove("is-visible");
});
pauseBtn?.addEventListener("click", () => {
  isPaused = !isPaused;
  if (labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "SET_PAUSED", paused: isPaused }));
  }
  updateHud();
  if (!isPaused) startNextPrint();
});
applyHandleBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  if (raw && labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "SET_TARGET_USER", username: raw }));
  }
});

let testIdx = 0;
const testSamples = [
  { handle: "bia_live", coins: 0, isGift: false },
  { handle: "dex_vip", coins: 25, isGift: true },
  { handle: "rei_gold", coins: 250, isGift: true },
  { handle: "mito_1k", coins: 1500, isGift: true }
];
testPrintBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  const s = testSamples[testIdx++ % testSamples.length];
  enqueueEvent({ handle: raw || s.handle, coins: s.coins, isGift: s.isGift });
  updateHud();
  startNextPrint();
});
clearQueueBtn?.addEventListener("click", () => {
  queue.length = 0;
  if (labSocket?.readyState === WebSocket.OPEN) labSocket.send(JSON.stringify({ type: "CLEAR_QUEUE" }));
  updateHud();
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (isPrinting && activeEntry) {
    printElapsedMs += dt * 1000;
    const p = Math.min(1, printElapsedMs / printDurationMs);
    activeEntry.progress = Math.max(0.06, p);
    drawCardProgress(activeEntry);

    // Cabeça térmica vai e volta + LED âmbar
    printHeadCarrier.position.x = Math.sin(t * 28) * 1.45;
    headBarGroup.position.y = 2.75 + Math.sin(t * 55) * 0.012;
    feedLedMat.color.setHex(Math.floor(t * 10) % 2 === 0 ? 0xf59e0b : 0x78350f);

    if (p >= 1) {
      totalPrinted += activeEntry.items.length;
      activeEntry.active = false;
      activeEntry = null;
      isPrinting = false;
      updateHud();
      startNextPrint();
    }
  } else {
    printHeadCarrier.position.x *= 0.85;
    headBarGroup.position.y = 2.75;
    feedLedMat.color.setHex(isPaused ? 0xef4444 : 0x4ade80);
  }

  if (viewMode === "feed") {
    feedPaperTex.offset.y -= dt * (isPrinting ? 0.65 : 0.05);
    let yCursor = 2.38;
    for (let i = 0; i < feedEntries.length; i++) {
      const e = feedEntries[i];
      const target = yCursor - e.h * 0.5;
      e.mesh.position.y += (target - e.mesh.position.y) * 0.16;
      yCursor -= e.h + 0.24;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}
updateHud();
animate();
