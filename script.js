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

const CATEGORY_CONFIG = {
  comentario: {
    id: "comentario",
    label: "Chat",
    priority: 3,
    frameColor: "#f8fafc",
    borderColor: "#94a3b8",
    cooldownMs: 120000,
    soundPreset: "comment"
  },
  colorida: {
    id: "colorida",
    label: "Seguidor",
    priority: 2,
    frameColor: "#e0f2fe",
    borderColor: "#38bdf8",
    cooldownMs: 0,
    soundPreset: "color"
  },
  especial: {
    id: "especial",
    label: "Especial",
    priority: 2,
    frameColor: "#f1f5f9",
    borderColor: "#cbd5e1",
    cooldownMs: 0,
    soundPreset: "special"
  },
  premium: {
    id: "premium",
    label: "VIP",
    priority: 1,
    frameColor: "#fffbeb",
    borderColor: "#f59e0b",
    cooldownMs: 0,
    soundPreset: "premium"
  },
  lendaria: {
    id: "lendaria",
    label: "Legendary",
    priority: 1,
    frameColor: "#181512",
    borderColor: "#facc15",
    cooldownMs: 0,
    soundPreset: "legendary"
  }
};

function mapServerTierToCategory(tier, badge = "") {
  if (badge === "👑" || tier === "legendary" || tier === "lendaria") return "lendaria";
  if (tier === "vip" || tier === "premium") return "premium";
  if (tier === "rose" || badge === "➕") return "colorida";
  return "comentario";
}

function resolveCategory({ category, tier, badge, coins = 0, isGift = false }) {
  if (category && CATEGORY_CONFIG[category]) return category;
  if (tier || badge) return mapServerTierToCategory(tier, badge);
  if (!isGift && coins <= 0) return "comentario";
  if (coins >= 1000) return "lendaria";
  if (coins >= 100) return "premium";
  if (coins >= 10) return "especial";
  return "colorida";
}

document.documentElement.style.background = "#181a22";
document.body.style.margin = "0";
document.body.style.overflow = "hidden";
document.body.style.background = "#181a22";
if (container) {
  container.style.position = "fixed";
  container.style.inset = "0";
  container.style.width = "100vw";
  container.style.height = "100dvh";
}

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
  border: "1px solid rgba(255,255,255,0.25)",
  background: "rgba(24,24,29,0.92)",
  color: "#f8fafc",
  fontSize: "12px",
  fontWeight: "700",
  cursor: "pointer"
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
  border: "1px solid rgba(255,255,255,0.25)",
  background: "rgba(24,24,29,0.92)",
  color: "#f8fafc",
  fontSize: "15px",
  cursor: "pointer"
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
  padding: "7px 16px",
  borderRadius: "999px",
  background: "rgba(15, 18, 26, 0.94)",
  border: "1px solid rgba(250, 204, 21, 0.55)",
  color: "#fef08a",
  fontSize: "13px",
  fontWeight: "800",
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

  function playPrintPass(durationMs = 1350) {
    ensureCtx();
    if (!ctx || !sfxGain || isMuted) return;
    const now = ctx.currentTime;
    const totalSec = durationMs / 1000;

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
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "♪";
  Object.assign(btn.style, {
    width: "36px",
    height: "36px",
    borderRadius: "999px",
    border: "1px solid rgba(255,255,255,0.25)",
    background: "rgba(24,24,29,0.92)",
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

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181a22);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 80);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e202a, 1.4));
const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.0);
keyLight.position.set(2, 7, 8);
scene.add(keyLight);

const deskSceneGroup = new THREE.Group();
scene.add(deskSceneGroup);
const deskTop = new THREE.Mesh(
  new THREE.BoxGeometry(8.4, 0.16, 2.95),
  new THREE.MeshStandardMaterial({ color: 0x7c8088, roughness: 0.72 })
);
deskTop.position.set(0, 1.62, -0.85);
deskSceneGroup.add(deskTop);

const feedSceneGroup = new THREE.Group();
feedSceneGroup.position.set(0, 2.1, -1.0);
scene.add(feedSceneGroup);

const railMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.35 });
[-2.22, 2.22].forEach((x) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 8.8, 0.42), railMat);
  rail.position.set(x, 0, -0.14);
  feedSceneGroup.add(rail);
});

const headBarGroup = new THREE.Group();
headBarGroup.position.set(0, 2.92, 0.32);
feedSceneGroup.add(headBarGroup);

const headBar = new THREE.Mesh(
  new THREE.BoxGeometry(4.92, 0.66, 0.72),
  new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.38 })
);
headBarGroup.add(headBar);

const feedLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
const feedLed = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), feedLedMat);
feedLed.position.set(2.05, 0, 0.38);
headBarGroup.add(feedLed);

const printHeadCarrier = new THREE.Mesh(
  new THREE.BoxGeometry(0.95, 0.28, 0.26),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 })
);
printHeadCarrier.position.set(0, -0.32, 0.25);
headBarGroup.add(printHeadCarrier);

function createFeedPaperTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, 512, 1024);
  ctx.fillStyle = "#1e293b";
  for (let y = 24; y < 1024; y += 42) {
    ctx.beginPath();
    ctx.arc(24, y, 8, 0, Math.PI * 2);
    ctx.arc(488, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const feedPaperTex = createFeedPaperTexture();
const feedPaper = new THREE.Mesh(
  new THREE.PlaneGeometry(4.12, 8.2),
  new THREE.MeshBasicMaterial({ map: feedPaperTex })
);
feedPaper.position.set(0, -0.15, -0.02);
feedSceneGroup.add(feedPaper);

const bottomMask = new THREE.Mesh(
  new THREE.BoxGeometry(5.0, 1.5, 0.45),
  new THREE.MeshBasicMaterial({ color: 0x181a22 })
);
bottomMask.position.set(0, -4.65, 0.16);
feedSceneGroup.add(bottomMask);

const feedCardsGroup = new THREE.Group();
feedSceneGroup.add(feedCardsGroup);
const feedEntries = [];
const avatarCache = new Map();

function loadAvatarImage(url) {
  if (!url) return Promise.resolve(null);
  if (avatarCache.has(url)) return Promise.resolve(avatarCache.get(url));
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      avatarCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawCardProgress(entry) {
  const { canvas, ctx, tex, item, progress } = entry;
  const cfg = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.comentario;
  const isLegend = item.category === "lendaria";

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = cfg.frameColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = cfg.borderColor;
  ctx.lineWidth = isLegend ? 20 : 12;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  const revealH = Math.max(18, Math.floor(canvas.height * progress));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, revealH);
  ctx.clip();

  // Badge + categoria
  ctx.fillStyle = isLegend ? "#facc15" : "#0f172a";
  ctx.font = "900 34px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`${item.badge || "•"} ${cfg.label.toUpperCase()}`, 34, 66);

  // Avatar real vindo do server.js
  const avSize = 148;
  const avX = 36;
  const avY = 98;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(avX, avY, avSize, avSize, 26);
  ctx.clip();
  if (item.avatarImg) {
    ctx.drawImage(item.avatarImg, avX, avY, avSize, avSize);
  } else {
    ctx.fillStyle = "#334155";
    ctx.fillRect(avX, avY, avSize, avSize);
  }
  ctx.restore();

  // @username
  ctx.fillStyle = isLegend ? "#fef9c3" : "#0f172a";
  ctx.font = "800 42px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(item.handle, avX + avSize + 28, avY + 66);

  ctx.fillStyle = isLegend ? "#fde047" : "#475569";
  ctx.font = "700 28px sans-serif";
  ctx.fillText(`TIER: ${(item.tier || "standard").toUpperCase()}`, avX + avSize + 28, avY + 118);

  ctx.restore();

  if (progress < 1) {
    ctx.fillStyle = isLegend ? "#fde047" : "#38bdf8";
    ctx.fillRect(12, revealH - 8, canvas.width - 24, 10);
  }

  tex.needsUpdate = true;
}

function createFeedEntry(item) {
  const isLegend = item.category === "lendaria";
  const w = isLegend ? 3.65 : 3.45;
  const h = isLegend ? 2.15 : 1.62;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * 200);
  canvas.height = Math.round(h * 200);
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  mesh.position.set(0, 2.58 - h * 0.5, 0.05);
  feedCardsGroup.add(mesh);

  const entry = { mesh, canvas, ctx, tex, w, h, item, progress: 0.08 };
  drawCardProgress(entry);
  feedEntries.unshift(entry);

  while (feedEntries.length > 5) {
    const old = feedEntries.pop();
    feedCardsGroup.remove(old.mesh);
    old.tex.dispose();
    old.mesh.material.dispose();
  }
  return entry;
}

const queue = [];
const commentCooldownByUser = new Map();
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;
let activeEntry = null;
let printElapsedMs = 0;
let printDurationMs = 1350;

function enqueueEvent(rawEvent) {
  const rawUser = String(rawEvent.username || rawEvent.handle || "viewer").trim();
  const normHandle = rawUser.startsWith("@") ? rawUser : `@${rawUser}`;
  const category = resolveCategory(rawEvent);
  const cfg = CATEGORY_CONFIG[category];
  const now = Date.now();

  if (category === "comentario") {
    const prev = commentCooldownByUser.get(normHandle.toLowerCase()) || 0;
    if (now - prev < cfg.cooldownMs) return false;
    commentCooldownByUser.set(normHandle.toLowerCase(), now);
  }

  const item = {
    handle: normHandle,
    category,
    tier: rawEvent.tier || "standard",
    badge: rawEvent.badge || "💬",
    avatarImg: rawEvent.avatarImg || null
  };

  if (cfg.priority === 3) {
    queue.push(item);
  } else {
    let idx = queue.findIndex((q) => CATEGORY_CONFIG[q.category].priority > cfg.priority);
    if (idx === -1) idx = queue.length;
    queue.splice(idx, 0, item);
  }
  showTicker(`${item.badge} ${normHandle} entrou na fila`);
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
  const item = queue.shift();
  printDurationMs = item.category === "lendaria" ? 2100 : 1350;
  printElapsedMs = 0;

  activeEntry = createFeedEntry(item);
  ambientAudio.playPrintPass(printDurationMs);
  updateHud();
}

function syncViewMode() {
  const isFeed = viewMode === "feed";
  deskSceneGroup.visible = !isFeed;
  feedSceneGroup.visible = isFeed;
  viewModeBtn.textContent = isFeed ? "Mesa" : "Feed 3D";
  controls.target.set(0, isFeed ? 1.65 : 3.4, -1.0);
  camera.position.set(0, isFeed ? 1.85 : 4.0, isFeed ? 7.4 : 12.2);
  controls.update();
}
syncViewMode();

viewModeBtn.addEventListener("click", () => {
  viewMode = viewMode === "feed" ? "desk" : "feed";
  syncViewMode();
});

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
  labSocket.addEventListener("message", async (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === "TARGET_USER_STATUS" && msg.username && handleInputEl) {
        handleInputEl.value = msg.username.startsWith("@") ? msg.username : `@${msg.username}`;
      }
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
        const avatarImg = await loadAvatarImage(msg.avatarUrl);
        enqueueEvent({
          username: msg.username || "viewer",
          tier: msg.tier || "standard",
          badge: msg.badge || "💬",
          avatarImg
        });
        updateHud();
        startNextPrint();
      }
    } catch {}
  });
  labSocket.addEventListener("close", () => setTimeout(connectLabServer, 3000));
}
connectLabServer();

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
const testKinds = [
  { kind: "chat", username: "bia_live", tier: "standard", badge: "💬" },
  { kind: "follow", username: "dex_follow", tier: "rose", badge: "➕" },
  { kind: "gift", username: "rei_vip", tier: "vip", badge: "👑" },
  { kind: "gift", username: "mito_legend", tier: "legendary", badge: "👑" }
];
testPrintBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  const sample = testKinds[testIdx++ % testKinds.length];
  const username = raw || sample.username;

  if (labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "LAB_SIMULATE", kind: sample.kind, username }));
    return;
  }
  enqueueEvent({ username, tier: sample.tier, badge: sample.badge });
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
    activeEntry.progress = Math.max(0.08, p);
    drawCardProgress(activeEntry);

    printHeadCarrier.position.x = Math.sin(t * 28) * 1.55;
    headBarGroup.position.y = 2.92 + Math.sin(t * 55) * 0.015;
    feedLedMat.color.setHex(Math.floor(t * 10) % 2 === 0 ? 0xf59e0b : 0x78350f);

    if (p >= 1) {
      totalPrinted += 1;
      activeEntry = null;
      isPrinting = false;
      updateHud();
      startNextPrint();
    }
  } else {
    printHeadCarrier.position.x *= 0.85;
    headBarGroup.position.y = 2.92;
    feedLedMat.color.setHex(isPaused ? 0xef4444 : 0x4ade80);
  }

  if (viewMode === "feed") {
    feedPaperTex.offset.y -= dt * (isPrinting ? 0.65 : 0.05);
    let yCursor = 2.55;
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
