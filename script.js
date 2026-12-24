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

const CATEGORY_CONFIG = {
  comentario: {
    id: "comentario",
    label: "Chat",
    priority: 3,
    frameColor: "#f7f4ec",
    borderColor: "#94a3b8",
    accent: "#38bdf8",
    cooldownMs: 120000
  },
  colorida: {
    id: "colorida",
    label: "Seguidor",
    priority: 2,
    frameColor: "#e6f4ff",
    borderColor: "#38bdf8",
    accent: "#38bdf8",
    cooldownMs: 0
  },
  premium: {
    id: "premium",
    label: "VIP",
    priority: 1,
    frameColor: "#fff8e1",
    borderColor: "#f59e0b",
    accent: "#f59e0b",
    cooldownMs: 0
  },
  lendaria: {
    id: "lendaria",
    label: "Legendary",
    priority: 1,
    frameColor: "#14110b",
    borderColor: "#facc15",
    accent: "#fde047",
    cooldownMs: 0
  }
};

function mapServerTierToCategory(tier, badge = "") {
  const t = String(tier || "").toLowerCase();
  if (t === "legendary" || t === "lendaria") return "lendaria";
  if (t === "vip" || t === "premium" || badge === "👑") return "premium";
  if (t === "rose" || badge === "➕") return "colorida";
  return "comentario";
}

function resolveCategory({ category, tier, badge }) {
  if (category && CATEGORY_CONFIG[category]) return category;
  return mapServerTierToCategory(tier, badge);
}

// --- BASE VISUAL ---
document.documentElement.style.background = "#1b120c";
document.body.style.margin = "0";
document.body.style.overflow = "hidden";
document.body.style.background = "#1b120c";
if (container) {
  container.style.position = "fixed";
  container.style.inset = "0";
  container.style.width = "100vw";
  container.style.height = "100dvh";
}

// Evita colisão de "10 FOTOS" com o botão de olho no mobile
if (counterEl) {
  counterEl.style.marginRight = "46px";
  counterEl.style.whiteSpace = "nowrap";
}

// --- CONTROLES DO TOPO ---
const topControlsBar = document.createElement("div");
Object.assign(topControlsBar.style, {
  position: "fixed",
  top: "calc(12px + env(safe-area-inset-top, 0px))",
  right: "calc(12px + env(safe-area-inset-right, 0px))",
  zIndex: "60",
  display: "flex",
  alignItems: "center",
  gap: "8px"
});
document.body.appendChild(topControlsBar);

const hudToggleBtn = document.createElement("button");
hudToggleBtn.type = "button";
hudToggleBtn.textContent = "👁";
Object.assign(hudToggleBtn.style, {
  width: "36px",
  height: "36px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.22)",
  background: "rgba(22,16,12,0.92)",
  color: "#f8fafc",
  fontSize: "15px",
  cursor: "pointer"
});
if (existingHudToggleBtn) existingHudToggleBtn.style.display = "none";
topControlsBar.appendChild(hudToggleBtn);

const printingPill = document.createElement("div");
Object.assign(printingPill.style, {
  position: "fixed",
  top: "calc(58px + env(safe-area-inset-top, 0px))",
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: "45",
  padding: "7px 16px",
  borderRadius: "999px",
  background: "rgba(18, 13, 10, 0.94)",
  border: "1px solid rgba(250, 204, 21, 0.7)",
  color: "#fef08a",
  fontSize: "12px",
  fontWeight: "800",
  display: "none",
  whiteSpace: "nowrap",
  pointerEvents: "none"
});
document.body.appendChild(printingPill);

// --- ÁUDIO TÉRMICO ---
const printerAudio = (() => {
  let ctx = null;
  let sfxGain = null;
  let isMuted = false;

  function ensureCtx() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.65;
    sfxGain.connect(ctx.destination);
  }

  function playPass(durationMs = 2100) {
    ensureCtx();
    if (!ctx || !sfxGain || isMuted) return;
    const now = ctx.currentTime;
    const totalSec = durationMs / 1000;

    const len = Math.max(1, Math.floor(ctx.sampleRate * totalSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * 0.32;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1920, now);
    bp.Q.value = 2.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.05);
    g.gain.setValueAtTime(0.042, now + totalSec * 0.88);
    g.gain.exponentialRampToValueAtTime(0.0001, now + totalSec);

    src.connect(bp);
    bp.connect(g);
    g.connect(sfxGain);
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
    border: "1px solid rgba(255,255,255,0.22)",
    background: "rgba(22,16,12,0.92)",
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

  return { playPass };
})();

// --- CENA 3D (MADEIRA QUENTE + IMPRESSORA SINCRONIZADA) ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b120c);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 60);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 5.2;
controls.maxDistance = 15.0;
controls.maxPolarAngle = Math.PI * 0.52;

scene.add(new THREE.HemisphereLight(0xfff1d6, 0x2b180d, 1.4));
const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.0);
keyLight.position.set(3.2, 7.5, 6.0);
scene.add(keyLight);

function createWarmWoodTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#824622";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) {
    const x = i * 64;
    ctx.fillStyle = i % 2 === 0 ? "rgba(55,24,10,0.22)" : "rgba(255,195,130,0.06)";
    ctx.fillRect(x, 0, 64, 256);
    ctx.fillStyle = "rgba(24,11,5,0.38)";
    ctx.fillRect(x, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

const woodWall = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 18),
  new THREE.MeshBasicMaterial({ map: createWarmWoodTexture() })
);
woodWall.position.set(0, 1.5, -1.75);
scene.add(woodWall);

const feedGroup = new THREE.Group();
feedGroup.position.set(0, 1.65, -0.7);
feedGroup.rotation.x = -0.12;
scene.add(feedGroup);

const railMat = new THREE.MeshStandardMaterial({ color: 0x16171d, metalness: 0.55, roughness: 0.35 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x525d6d, metalness: 0.65, roughness: 0.3 });

[-2.22, 2.22].forEach((x) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 8.8, 0.42), railMat);
  rail.position.set(x, -0.2, -0.12);
  feedGroup.add(rail);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 8.6, 0.46), trimMat);
  trim.position.set(x > 0 ? x - 0.18 : x + 0.18, -0.2, -0.1);
  feedGroup.add(trim);
});

const SLOT_TOP_Y = 2.62;

// Barra superior + "pauzinho" móvel bem visível na frente
const gantryGroup = new THREE.Group();
gantryGroup.position.set(0, 2.95, 0.38);
feedGroup.add(gantryGroup);

const gantryBody = new THREE.Mesh(
  new THREE.BoxGeometry(5.02, 0.64, 0.74),
  new THREE.MeshStandardMaterial({ color: 0x14161c, metalness: 0.35, roughness: 0.45 })
);
gantryGroup.add(gantryBody);

const rod = new THREE.Mesh(
  new THREE.CylinderGeometry(0.06, 0.06, 4.46, 12),
  new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 })
);
rod.rotation.z = Math.PI / 2;
rod.position.set(0, -0.26, 0.38);
gantryGroup.add(rod);

const printHeadGroup = new THREE.Group();
printHeadGroup.position.set(0, -0.28, 0.44);
gantryGroup.add(printHeadGroup);

const headHousing = new THREE.Mesh(
  new THREE.BoxGeometry(0.56, 0.42, 0.34),
  new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.3 })
);
printHeadGroup.add(headHousing);

const headLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
const headLed = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), headLedMat);
headLed.position.set(0, 0.04, 0.18);
printHeadGroup.add(headLed);

// Ponta/feixe térmico que desliza sobre a linha de impressão
const headBeamMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
const headBeam = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.08), headBeamMat);
headBeam.position.set(0, -0.24, 0.08);
printHeadGroup.add(headBeam);

// Papel perfurado sincronizado com o avanço físico
function createRealPaperTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, "#d6d0c4");
  grad.addColorStop(0.09, "#f7f4ec");
  grad.addColorStop(0.91, "#f7f4ec");
  grad.addColorStop(1, "#d6d0c4");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 14; y < 512; y += 26) {
    ctx.fillStyle = "#1b120c";
    ctx.beginPath();
    ctx.arc(13, y, 4.6, 0, Math.PI * 2);
    ctx.arc(243, y, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const feedPaperTex = createRealPaperTexture();
const PAPER_HEIGHT = 8.4;
const feedPaperGeo = new THREE.PlaneGeometry(4.1, PAPER_HEIGHT, 1, 24);
const feedPaperBase = feedPaperGeo.attributes.position.array.slice();
const feedPaper = new THREE.Mesh(
  feedPaperGeo,
  new THREE.MeshBasicMaterial({ map: feedPaperTex })
);
feedPaper.position.set(0, -0.25, -0.02);
feedGroup.add(feedPaper);

const bottomMask = new THREE.Mesh(
  new THREE.BoxGeometry(5.3, 1.5, 0.5),
  new THREE.MeshBasicMaterial({ color: 0x1b120c })
);
bottomMask.position.set(0, -4.85, 0.14);
feedGroup.add(bottomMask);

const feedCardsGroup = new THREE.Group();
feedGroup.add(feedCardsGroup);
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

function drawAvatarFallback(ctx, x, y, size, handle, accent) {
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
  const letra = String(handle || "V").replace(/^@/, "").charAt(0).toUpperCase() || "V";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 58px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letra, x + size / 2, y + size / 2 + 2);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function renderCardTexture(entry) {
  const { canvas, ctx, tex, item, progress } = entry;
  const cfg = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.comentario;
  const isLegend = item.category === "lendaria";

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const revealH = Math.max(12, Math.floor(canvas.height * progress));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, revealH);
  ctx.clip();

  ctx.fillStyle = cfg.frameColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = cfg.borderColor;
  ctx.lineWidth = isLegend ? 16 : 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  if (isLegend) {
    ctx.fillStyle = "rgba(250, 204, 21, 0.2)";
    for (let y = 28; y < canvas.height - 20; y += 22) {
      for (let x = 28; x < canvas.width - 20; x += 22) {
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }

  ctx.fillStyle = isLegend ? "#facc15" : "#0f172a";
  ctx.font = "900 30px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`${item.badge || "•"} ${cfg.label.toUpperCase()}`, 28, 56);

  const avSize = 128;
  const avX = 30;
  const avY = 82;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(avX, avY, avSize, avSize, 22);
  ctx.clip();
  if (item.avatarImg) {
    ctx.drawImage(item.avatarImg, avX, avY, avSize, avSize);
  } else {
    drawAvatarFallback(ctx, avX, avY, avSize, item.handle, cfg.accent);
  }
  ctx.restore();

  ctx.fillStyle = isLegend ? "#fef9c3" : "#0f172a";
  ctx.font = "800 36px sans-serif";
  ctx.fillText(item.handle, avX + avSize + 24, avY + 56);

  ctx.fillStyle = isLegend ? "#fde047" : "#475569";
  ctx.font = "700 24px sans-serif";
  ctx.fillText(`TIER: ${(item.tier || "standard").toUpperCase()}`, avX + avSize + 24, avY + 102);

  ctx.restore();

  // Linha térmica brilhante na borda de impressão
  if (progress < 1) {
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(0, revealH - 5, canvas.width, 6);
  }

  tex.needsUpdate = true;
}

function createUnfoldingPlane(w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 1, 18);
  geo.translate(0, -h * 0.5, 0);
  return geo;
}

function applyUnfoldWave(entry, timeSec) {
  const pos = entry.mesh.geometry.attributes.position;
  const base = entry.basePositions;
  const unfold = Math.min(1, entry.progress * 1.15);
  const creaseAmp = (1 - unfold) * 0.24;

  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const v = Math.min(1, Math.max(0, -y / entry.h));
    const wave = Math.sin(v * Math.PI * 2.4 - timeSec * 4.5) * creaseAmp * (1 - v * 0.35);
    const curl = Math.pow(v, 2.2) * (1 - unfold) * 0.14;
    pos.setXYZ(i, x, y, wave + curl);
  }
  pos.needsUpdate = true;
}

function createFeedEntry(item) {
  const isLegend = item.category === "lendaria";
  const w = isLegend ? 3.65 : 3.45;
  const h = isLegend ? 2.12 : 1.58;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round(512 * (h / w));
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const pivot = new THREE.Group();
  pivot.position.set(0, SLOT_TOP_Y, 0.05);

  const geo = createUnfoldingPlane(w, h);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
  );
  mesh.scale.y = 0.03;
  pivot.add(mesh);
  feedCardsGroup.add(pivot);

  const entry = {
    pivot,
    mesh,
    basePositions: geo.attributes.position.array.slice(),
    canvas,
    ctx,
    tex,
    w,
    h,
    item,
    progress: 0.03
  };
  renderCardTexture(entry);
  feedEntries.unshift(entry);

  while (feedEntries.length > 4) {
    const old = feedEntries.pop();
    feedCardsGroup.remove(old.pivot);
    old.mesh.geometry.dispose();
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
let printDurationMs = 2100;
let lastProgress = 0;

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

  if (cfg.priority === 3) queue.push(item);
  else {
    let idx = queue.findIndex((q) => CATEGORY_CONFIG[q.category].priority > cfg.priority);
    if (idx === -1) idx = queue.length;
    queue.splice(idx, 0, item);
  }
  return true;
}

function updateHud() {
  if (counterEl) counterEl.textContent = `${totalPrinted} FOTOS`;
  if (queuePillEl) queuePillEl.textContent = `Fila: ${queue.length}`;
}

function startNextPrint() {
  if (isPaused || isPrinting || queue.length === 0) {
    printingPill.style.display = "none";
    updateHud();
    return;
  }
  isPrinting = true;
  const item = queue.shift();
  printDurationMs = item.category === "lendaria" ? 3100 : 2100;
  printElapsedMs = 0;
  lastProgress = 0.03;

  activeEntry = createFeedEntry(item);
  headBeamMat.color.set(CATEGORY_CONFIG[item.category]?.accent || "#38bdf8");
  printingPill.textContent = `Printing ${item.handle} • 1/12`;
  printingPill.style.display = "block";
  printerAudio.playPass(printDurationMs);
  updateHud();
}

// --- ENQUADRAMENTO PARA GALAXY A07 ---
function fitCameraForViewport() {
  const w = Math.max(window.innerWidth, 1);
  const h = Math.max(window.innerHeight, 1);
  const aspect = w / h;

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);

  camera.aspect = aspect;
  camera.fov = aspect < 0.85 ? 54 : 44;
  camera.updateProjectionMatrix();

  const zDist = aspect < 0.7 ? 12.2 : aspect < 0.95 ? 10.6 : 8.6;
  controls.target.set(0, 1.3, -0.7);
  camera.position.set(0, 1.85, zDist);
  controls.update();
}
fitCameraForViewport();
window.addEventListener("resize", fitCameraForViewport);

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

// --- BOTÕES DO HUD ---
let hudHidden = false;
hudToggleBtn.addEventListener("click", () => {
  hudHidden = !hudHidden;
  hudToggleBtn.textContent = hudHidden ? "🙈" : "👁";
  [counterEl, queuePillEl, drawerEl, drawerToggleBtn, restorePillEl, printingPill].forEach((el) => {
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
  { kind: "chat", username: "bia_live", tier: "standard", badge: "💬" },
  { kind: "follow", username: "dex_follow", tier: "rose", badge: "➕" },
  { kind: "gift", username: "rei_vip", tier: "vip", badge: "👑" },
  { kind: "gift", username: "carlos_galaxia", tier: "legendary", badge: "👑" }
];
testPrintBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  const sample = testSamples[testIdx++ % testSamples.length];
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

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (isPrinting && activeEntry) {
    printElapsedMs += dt * 1000;
    const p = Math.min(1, printElapsedMs / printDurationMs);
    const deltaP = Math.max(0, p - lastProgress);
    lastProgress = p;

    activeEntry.progress = Math.max(0.03, p);
    activeEntry.mesh.scale.y = activeEntry.progress;
    applyUnfoldWave(activeEntry, t);

    // Avanço sincronizado: 1 unidade de altura do cartão = 1 unidade no papel
    const deltaWorldY = deltaP * activeEntry.h;
    feedPaperTex.offset.y -= deltaWorldY / PAPER_HEIGHT;

    if (Math.floor(p * 24) !== Math.floor((p - deltaP) * 24)) {
      renderCardTexture(activeEntry);
    }

    const stepNum = Math.min(12, Math.max(1, Math.ceil(p * 12)));
    printingPill.textContent = `Printing ${activeEntry.item.handle} • ${stepNum}/12`;

    // Cabeça térmica deslizando na frente da barra + pulso do feixe
    printHeadGroup.position.x = Math.sin(t * 32) * 1.78;
    headBeam.scale.x = 0.85 + Math.sin(t * 48) * 0.22;
    headLedMat.color.setHex(Math.floor(t * 14) % 2 === 0 ? 0xfacc15 : 0x78350f);

    if (p >= 1) {
      activeEntry.mesh.scale.y = 1;
      activeEntry.progress = 1;
      applyUnfoldWave(activeEntry, t);
      renderCardTexture(activeEntry);
      totalPrinted += 1;
      activeEntry = null;
      isPrinting = false;
      printingPill.style.display = "none";
      updateHud();
      startNextPrint();
    }
  } else {
    printHeadGroup.position.x *= 0.84;
    headBeam.scale.x += (0.2 - headBeam.scale.x) * 0.2;
    headLedMat.color.setHex(isPaused ? 0xef4444 : 0x4ade80);
  }

  // Onda leve no papel apenas durante a impressão
  const pAttr = feedPaperGeo.attributes.position;
  const waveAmp = isPrinting ? 0.022 : 0.0;
  for (let i = 0; i < pAttr.count; i++) {
    const x = feedPaperBase[i * 3];
    const y = feedPaperBase[i * 3 + 1];
    const z = waveAmp ? Math.sin(y * 1.8 - t * 8) * waveAmp : 0;
    pAttr.setXYZ(i, x, y, z);
  }
  pAttr.needsUpdate = true;

  let cursorTopY = SLOT_TOP_Y;
  for (let i = 0; i < feedEntries.length; i++) {
    const e = feedEntries[i];
    e.pivot.position.y += (cursorTopY - e.pivot.position.y) * 0.18;
    const visibleH = e.h * (e === activeEntry ? e.progress : 1);
    cursorTopY -= visibleH + 0.24;
  }

  controls.update();
  renderer.render(scene, camera);
}

updateHud();
animate();
