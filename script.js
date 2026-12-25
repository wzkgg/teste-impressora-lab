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

const MECHANICS_CONFIG = {
  commentCooldownMs: 120000,
  commentTtlMs: 600000,
  maxQueueSize: 40,
  burstThreshold: 6,
  maxBurstMultiplier: 1.65,
  cardSizes: {
    comentar: { width: 4.22, height: 2.18 },
    colorida: { width: 4.26, height: 2.32 },
    especial: { width: 4.30, height: 2.48 },
    premium: { width: 4.36, height: 2.75 },
    lendaria: { width: 4.42, height: 3.35 }
  }
};

const SIZE_LOCK = {
  railX: 2.54,
  gantryWidth: 5.68,
  gantryY: 2.95,
  paperWidth: 4.72,
  paperHeight: 13.6,
  paperY: -2.15,
  slotTopY: 2.62,
  maxVisibleCards: 4,
  cardGap: 0.22,
  cameraPortraitZ: 13.4,
  cameraMidZ: 11.6,
  cameraLandscapeZ: 9.2
};

class PrinterEventClass {
  constructor({
    id,
    priority,
    grayscale = false,
    frameColor,
    borderColor,
    accent,
    beamHex,
    borderWidth,
    durationMs,
    cutSnap = false,
    dotPattern = false,
    glow = false
  }) {
    const dims = MECHANICS_CONFIG.cardSizes[id] || MECHANICS_CONFIG.cardSizes.comentar;
    this.id = id;
    this.priority = priority;
    this.grayscale = grayscale;
    this.frameColor = frameColor;
    this.borderColor = borderColor;
    this.accent = accent;
    this.beamHex = beamHex;
    this.borderWidth = borderWidth;
    this.width = dims.width;
    this.height = dims.height;
    this.durationMs = durationMs;
    this.cutSnap = cutSnap;
    this.dotPattern = dotPattern;
    this.glow = glow;
  }
}

const EVENT_CLASSES = {
  comentar: new PrinterEventClass({
    id: "comentar",
    priority: 5,
    grayscale: true,
    frameColor: "#f3f1ec",
    borderColor: "#94a3b8",
    accent: "#94a3b8",
    beamHex: 0x94a3b8,
    borderWidth: 4,
    durationMs: 1650
  }),
  colorida: new PrinterEventClass({
    id: "colorida",
    priority: 4,
    grayscale: false,
    frameColor: "#fffaf0",
    borderColor: "#38bdf8",
    accent: "#38bdf8",
    beamHex: 0x38bdf8,
    borderWidth: 6,
    durationMs: 1950
  }),
  especial: new PrinterEventClass({
    id: "especial",
    priority: 3,
    grayscale: false,
    frameColor: "#f1f5f9",
    borderColor: "#cbd5e1",
    accent: "#e2e8f0",
    beamHex: 0xe2e8f0,
    borderWidth: 7,
    durationMs: 2250,
    glow: true
  }),
  premium: new PrinterEventClass({
    id: "premium",
    priority: 2,
    grayscale: false,
    frameColor: "#fff7dc",
    borderColor: "#f59e0b",
    accent: "#fbbf24",
    beamHex: 0xf59e0b,
    borderWidth: 8,
    durationMs: 2600,
    cutSnap: true,
    glow: true
  }),
  lendaria: new PrinterEventClass({
    id: "lendaria",
    priority: 1,
    grayscale: false,
    frameColor: "#14110b",
    borderColor: "#facc15",
    accent: "#fde047",
    beamHex: 0xfacc15,
    borderWidth: 9,
    durationMs: 3100,
    cutSnap: true,
    dotPattern: true,
    glow: true
  })
};

function resolveEventClassFromCoins(coins = 0, explicitClass = "", tier = "", badge = "") {
  const raw = String(explicitClass || tier || "").toLowerCase();
  if (EVENT_CLASSES[raw]) return EVENT_CLASSES[raw];
  if (raw === "standard" || raw === "chat" || raw === "comment" || raw === "comentar") {
    return EVENT_CLASSES.comentar;
  }
  if (raw === "rose" || raw === "follow" || raw === "seguir" || badge === "➕") {
    return EVENT_CLASSES.colorida;
  }
  if (raw === "especial" || raw === "silver" || raw === "prata") {
    return EVENT_CLASSES.especial;
  }
  if (raw === "vip" || raw === "premium" || raw === "gold" || raw === "ouro") {
    return EVENT_CLASSES.premium;
  }
  if (raw === "lendario" || raw === "lendaria" || raw === "legendary" || raw === "galaxy" || badge === "👑") {
    return EVENT_CLASSES.lendaria;
  }

  const n = Number(coins) || 0;
  if (n >= 1000) return EVENT_CLASSES.lendaria;
  if (n >= 100) return EVENT_CLASSES.premium;
  if (n >= 10) return EVENT_CLASSES.especial;
  if (n >= 1) return EVENT_CLASSES.colorida;
  return EVENT_CLASSES.comentar;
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

// --- HUD DO TOPO ---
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

if (counterEl) {
  Object.assign(counterEl.style, {
    position: "fixed",
    top: "calc(12px + env(safe-area-inset-top, 0px))",
    right: "calc(104px + env(safe-area-inset-right, 0px))",
    left: "auto",
    margin: "0",
    zIndex: "55",
    whiteSpace: "nowrap"
  });
}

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
  overflow: "hidden",
  textOverflow: "ellipsis",
  maxWidth: "86vw",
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

  function playPass(durationMs = 2000) {
    ensureCtx();
    if (!ctx || !sfxGain || isMuted) return;
    const now = ctx.currentTime;
    const totalSec = durationMs / 1000;

    const len = Math.max(1, Math.floor(ctx.sampleRate * totalSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * 0.3;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1900, now);
    bp.Q.value = 2.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.05);
    g.gain.setValueAtTime(0.038, now + totalSec * 0.88);
    g.gain.exponentialRampToValueAtTime(0.0001, now + totalSec);

    src.connect(bp);
    bp.connect(g);
    g.connect(sfxGain);
    src.start(now);
    src.stop(now + totalSec + 0.02);
  }

  function playCutSnap() {
    ensureCtx();
    if (!ctx || !sfxGain || isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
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

  return { playPass, playCutSnap };
})();

// --- CENA 3D ---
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
controls.minDistance = 5.6;
controls.maxDistance = 16.5;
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
  new THREE.PlaneGeometry(28, 22),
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

[-SIZE_LOCK.railX, SIZE_LOCK.railX].forEach((x) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 12.2, 0.44), railMat);
  rail.position.set(x, -1.6, -0.12);
  feedGroup.add(rail);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 12.0, 0.48), trimMat);
  trim.position.set(x > 0 ? x - 0.19 : x + 0.19, -1.6, -0.1);
  feedGroup.add(trim);
});

const gantryGroup = new THREE.Group();
gantryGroup.position.set(0, SIZE_LOCK.gantryY, 0.38);
feedGroup.add(gantryGroup);

const gantryBody = new THREE.Mesh(
  new THREE.BoxGeometry(SIZE_LOCK.gantryWidth, 0.68, 0.82),
  new THREE.MeshStandardMaterial({ color: 0x14161c, metalness: 0.35, roughness: 0.45 })
);
gantryGroup.add(gantryBody);

const supplyRoll = new THREE.Mesh(
  new THREE.CylinderGeometry(0.45, 0.45, SIZE_LOCK.paperWidth, 16),
  new THREE.MeshStandardMaterial({ color: 0xeae4d7, roughness: 0.85 })
);
supplyRoll.rotation.z = Math.PI / 2;
supplyRoll.position.set(0, 0.42, -0.34);
gantryGroup.add(supplyRoll);

const slotShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(SIZE_LOCK.paperWidth, 0.24),
  new THREE.MeshBasicMaterial({ color: 0x090604, transparent: true, opacity: 0.25 })
);
slotShadow.position.set(0, -0.42, -0.02);
gantryGroup.add(slotShadow);

const rod = new THREE.Mesh(
  new THREE.CylinderGeometry(0.06, 0.06, SIZE_LOCK.gantryWidth - 0.6, 12),
  new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 })
);
rod.rotation.z = Math.PI / 2;
rod.position.set(0, -0.26, 0.42);
gantryGroup.add(rod);

const printHeadGroup = new THREE.Group();
printHeadGroup.position.set(0, -0.28, 0.52);
gantryGroup.add(printHeadGroup);

const headHousing = new THREE.Mesh(
  new THREE.BoxGeometry(0.58, 0.42, 0.34),
  new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.3 })
);
printHeadGroup.add(headHousing);

const headLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
const headLed = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), headLedMat);
headLed.position.set(0, 0.04, 0.18);
printHeadGroup.add(headLed);

const headBeamMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
const headBeam = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.08), headBeamMat);
headBeam.position.set(0, -0.24, 0.08);
printHeadGroup.add(headBeam);

const PAPER_TILE_WORLD_H = 2.4;
function createRealPaperTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, "#d8d2c6");
  grad.addColorStop(0.08, "#f7f4ec");
  grad.addColorStop(0.92, "#f7f4ec");
  grad.addColorStop(1, "#d8d2c6");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(120, 110, 95, 0.25)";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(24, 128);
  ctx.lineTo(232, 128);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let y = 32; y < 256; y += 64) {
    ctx.fillStyle = "#1b120c";
    ctx.beginPath();
    ctx.arc(13, y, 5.5, 0, Math.PI * 2);
    ctx.arc(243, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, SIZE_LOCK.paperHeight / PAPER_TILE_WORLD_H);
  return tex;
}

const feedPaperTex = createRealPaperTexture();
const feedPaper = new THREE.Mesh(
  new THREE.PlaneGeometry(SIZE_LOCK.paperWidth, SIZE_LOCK.paperHeight),
  new THREE.MeshBasicMaterial({ map: feedPaperTex })
);
feedPaper.position.set(0, SIZE_LOCK.paperY, -0.06);
feedGroup.add(feedPaper);

const topCover = new THREE.Mesh(
  new THREE.BoxGeometry(5.95, 0.9, 0.22),
  new THREE.MeshBasicMaterial({ color: 0x1b120c })
);
topCover.position.set(0, 3.85, 0.02);
feedGroup.add(topCover);

const bottomMask = new THREE.Mesh(
  new THREE.BoxGeometry(5.95, 2.2, 0.55),
  new THREE.MeshBasicMaterial({ color: 0x1b120c })
);
bottomMask.position.set(0, -5.85, 0.22);
feedGroup.add(bottomMask);

const sharedClassGeos = {};
const sharedClassBasePos = {};
for (const key of Object.keys(EVENT_CLASSES)) {
  const cls = EVENT_CLASSES[key];
  const geo = new THREE.PlaneGeometry(cls.width, cls.height, 1, 14);
  geo.translate(0, -cls.height * 0.5, 0);
  sharedClassGeos[key] = geo;
  sharedClassBasePos[key] = geo.attributes.position.array.slice();
}

const feedCardsGroup = new THREE.Group();
feedGroup.add(feedCardsGroup);
const feedEntries = [];
const avatarCache = new Map();

async function loadAvatarImage(url) {
  if (!url) return null;
  if (avatarCache.has(url)) return avatarCache.get(url);

  let loaded = null;
  try {
    if (typeof createImageBitmap === "function" && url.startsWith("data:")) {
      const resp = await fetch(url);
      const blob = await resp.blob();
      loaded = await createImageBitmap(blob);
    }
  } catch {}

  if (!loaded) {
    loaded = await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  if (loaded) avatarCache.set(url, loaded);
  return loaded;
}

function drawAvatarFallback(ctx, x, y, w, h, handle, accent) {
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  const letra = String(handle || "V").replace(/^@/, "").charAt(0).toUpperCase() || "V";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 108px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letra, x + w / 2, y + h / 2 + 4);
  ctx.textBaseline = "alphabetic";
}

function renderCardTexture(entry) {
  const { canvas, ctx, tex, item, progress } = entry;
  const cls = item.eventClass;
  const isDark = cls.id === "lendaria";

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const revealH = Math.max(12, Math.floor(canvas.height * progress));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, revealH);
  ctx.clip();

  ctx.fillStyle = cls.frameColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const inset = isDark ? 8 : 6;
  ctx.strokeStyle = cls.borderColor;
  ctx.lineWidth = cls.borderWidth;
  ctx.strokeRect(inset, inset, canvas.width - inset * 2, canvas.height - inset * 2);

  if (cls.dotPattern) {
    ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
    for (let y = 20; y < canvas.height - 16; y += 24) {
      for (let x = 20; x < canvas.width - 16; x += 24) {
        ctx.fillRect(x, y, 3, 3);
      }
    }
  }

  const padX = 14;
  const padTop = 14;
  const footerH = 52;
  const photoW = canvas.width - padX * 2;
  const photoH = Math.max(96, canvas.height - padTop - footerH - 10);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(padX, padTop, photoW, photoH, 18);
  ctx.clip();
  ctx.filter = cls.grayscale ? "grayscale(100%)" : "none";
  if (item.avatarImg) {
    ctx.drawImage(item.avatarImg, padX, padTop, photoW, photoH);
  } else {
    drawAvatarFallback(ctx, padX, padTop, photoW, photoH, item.handle, cls.accent);
  }
  ctx.filter = "none";
  ctx.restore();

  ctx.fillStyle = isDark ? "#fef9c3" : "#0f172a";
  ctx.font = "900 36px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(item.handle, canvas.width / 2, canvas.height - footerH * 0.52);
  ctx.textBaseline = "alphabetic";

  ctx.restore();

  if (progress < 1) {
    ctx.fillStyle = cls.accent;
    ctx.fillRect(0, revealH - 4, canvas.width, 5);
  }

  tex.needsUpdate = true;
}

function applyUnfoldWave(entry, timeSec) {
  const pos = entry.mesh.geometry.attributes.position;
  const base = entry.basePositions;
  const settle = entry.progress > 0.85 ? (1 - entry.progress) / 0.15 : 1;
  const creaseAmp = (1 - Math.min(1, entry.progress * 1.15)) * 0.12 * Math.max(0, settle);

  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const v = Math.min(1, Math.max(0, -y / entry.h));
    const headBias = v < 0.35 ? 1 : Math.max(0, 1 - (v - 0.35) * 1.5);
    const wave = Math.sin(v * Math.PI * 2.0 - timeSec * 4.0) * creaseAmp * headBias;
    pos.setXYZ(i, x, y, wave);
  }
  pos.needsUpdate = true;
}

function createFeedEntry(item) {
  const cls = item.eventClass;
  const w = cls.width;
  const h = cls.height;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.max(220, Math.round(512 * (h / w)));
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const pivot = new THREE.Group();
  pivot.position.set(0, SIZE_LOCK.slotTopY, 0.06);

  const geo = sharedClassGeos[cls.id] || sharedClassGeos.comentar;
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
    basePositions: sharedClassBasePos[cls.id] || sharedClassBasePos.comentar,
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

  while (feedEntries.length > SIZE_LOCK.maxVisibleCards) {
    const old = feedEntries.pop();
    feedCardsGroup.remove(old.pivot);
    old.tex.dispose();
    old.mesh.material.dispose();
  }
  return entry;
}

// --- FILA INTELIGENTE E EVENTOS ---
const queue = [];
const commentCooldownByUser = new Map();
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;
let batchDone = 0;
let batchTotal = 0;
let activeEntry = null;
let printElapsedMs = 0;
let printDurationMs = 2000;
let lastProgress = 0;
let snapTimer = 0;

function pruneExpiredComments(now = Date.now()) {
  for (let i = queue.length - 1; i >= 0; i--) {
    const item = queue[i];
    if (item.eventClass.id === "comentar" && now - item.createdAt > MECHANICS_CONFIG.commentTtlMs) {
      queue.splice(i, 1);
    }
  }
}

function enqueueEvent(rawEvent) {
  const now = Date.now();
  pruneExpiredComments(now);

  const rawUser = String(rawEvent.username || rawEvent.handle || "viewer").trim();
  const normHandle = rawUser.startsWith("@") ? rawUser : `@${rawUser}`;
  const key = normHandle.toLowerCase();

  const eventClass = resolveEventClassFromCoins(
    rawEvent.coins ?? rawEvent.diamondCount ?? 0,
    rawEvent.eventClass,
    rawEvent.tier,
    rawEvent.badge
  );

  const existingIdx = queue.findIndex((q) => q.handle.toLowerCase() === key);
  if (existingIdx !== -1) {
    const existing = queue[existingIdx];
    if (existing.eventClass.id === "comentar" && eventClass.priority < existing.eventClass.priority) {
      queue.splice(existingIdx, 1);
    } else if (eventClass.id === "comentar") {
      return false;
    }
  }

  if (eventClass.id === "comentar") {
    const last = commentCooldownByUser.get(key) || 0;
    if (now - last < MECHANICS_CONFIG.commentCooldownMs) return false;
    commentCooldownByUser.set(key, now);
  }

  const item = {
    handle: normHandle,
    eventClass,
    avatarImg: rawEvent.avatarImg || null,
    createdAt: now
  };

  queue.push(item);
  queue.sort((a, b) => a.eventClass.priority - b.eventClass.priority || a.createdAt - b.createdAt);

  while (queue.length > MECHANICS_CONFIG.maxQueueSize) {
    queue.pop();
  }

  batchTotal = Math.max(batchTotal, batchDone + queue.length + (isPrinting ? 1 : 0));
  return true;
}

function getQueueSpeedMultiplier() {
  if (queue.length <= MECHANICS_CONFIG.burstThreshold) return 1;
  const extra = Math.min(1, (queue.length - MECHANICS_CONFIG.burstThreshold) / 14);
  return 1 + extra * (MECHANICS_CONFIG.maxBurstMultiplier - 1);
}

function updateHud() {
  if (counterEl) counterEl.textContent = `${totalPrinted} FOTOS`;
  if (queuePillEl) queuePillEl.textContent = `Fila: ${queue.length}`;
}

function startNextPrint() {
  pruneExpiredComments(Date.now());
  if (isPaused || isPrinting || queue.length === 0) {
    printingPill.style.display = "none";
    if (queue.length === 0 && !isPrinting) {
      batchDone = 0;
      batchTotal = 0;
    }
    updateHud();
    return;
  }
  isPrinting = true;
  const item = queue.shift();
  printDurationMs = item.eventClass.durationMs;
  printElapsedMs = 0;
  lastProgress = 0.03;

  activeEntry = createFeedEntry(item);
  headBeamMat.color.setHex(item.eventClass.beamHex);
  const totalLabel = Math.max(1, batchTotal);
  const currentLabel = Math.min(totalLabel, batchDone + 1);
  printingPill.textContent = `Printing ${item.handle} • ${currentLabel}/${totalLabel}`;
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
  camera.fov = aspect < 0.85 ? 55 : 44;
  camera.updateProjectionMatrix();

  const zDist =
    aspect < 0.7
      ? SIZE_LOCK.cameraPortraitZ
      : aspect < 0.95
      ? SIZE_LOCK.cameraMidZ
      : SIZE_LOCK.cameraLandscapeZ;
  controls.target.set(0, 1.25, -0.7);
  camera.position.set(0, 1.85, zDist);
  controls.update();
}
fitCameraForViewport();
window.addEventListener("resize", fitCameraForViewport);

// --- WEBSOCKET COM MEMÓRIA LOCAL + ENVIO PENDENTE ---
const WS_STORAGE_KEY = "printer3d_ws_url";
const savedWs = (() => {
  try {
    return localStorage.getItem(WS_STORAGE_KEY) || "";
  } catch {
    return "";
  }
})();

const paramWs = (urlParams.get("ws") || "").trim();
if (paramWs) {
  try {
    localStorage.setItem(WS_STORAGE_KEY, paramWs);
  } catch {}
}

const isGithubPages = window.location.hostname.endsWith("github.io");
const LAB_WS_URL = paramWs || savedWs || (isGithubPages ? "" : "");

let labSocket = null;
let reconnectDelayMs = 1000;
let reconnectTimer = null;
let pendingTargetUser = "";

function sendWs(payload) {
  if (labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify(payload));
    return true;
  }
  return false;
}

function connectLabServer() {
  clearTimeout(reconnectTimer);
  if (!LAB_WS_URL) {
    if (statusLineEl) {
      statusLineEl.textContent = "Modo local (adicione ?ws=wss://seu-servidor)";
      statusLineEl.classList.remove("is-ok");
    }
    return;
  }
  try {
    labSocket = new WebSocket(LAB_WS_URL);
  } catch {
    reconnectTimer = setTimeout(connectLabServer, reconnectDelayMs);
    reconnectDelayMs = Math.min(10000, reconnectDelayMs * 2);
    return;
  }
  labSocket.addEventListener("open", () => {
    reconnectDelayMs = 1000;
    if (statusLineEl) {
      statusLineEl.textContent = `WS conectado (${LAB_WS_URL})`;
      statusLineEl.classList.add("is-ok");
    }
    const currentInput = (handleInputEl?.value || "").trim().replace(/^@+/, "");
    const userToSend = pendingTargetUser || currentInput;
    if (userToSend) {
      sendWs({ type: "SET_TARGET_USER", username: userToSend });
      pendingTargetUser = "";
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
        batchDone = 0;
        batchTotal = 0;
        updateHud();
      }
      if (msg.type === "LIVE_PRINTER_EVENT") {
        const avatarImg = await loadAvatarImage(msg.avatarUrl);
        enqueueEvent({
          username: msg.username || "viewer",
          coins: msg.coins ?? msg.diamondCount ?? 0,
          eventClass: msg.eventClass,
          kind: msg.kind,
          tier: msg.tier,
          badge: msg.badge,
          avatarImg
        });
        updateHud();
        startNextPrint();
      }
    } catch {}
  });
  labSocket.addEventListener("close", () => {
    if (statusLineEl) {
      statusLineEl.textContent = "WS desconectado — reconectando...";
      statusLineEl.classList.remove("is-ok");
    }
    if (activeEntry && activeEntry.progress < 1) {
      activeEntry.progress = 1;
      activeEntry.mesh.scale.y = 1;
      renderCardTexture(activeEntry);
      activeEntry = null;
    }
    isPrinting = false;
    printingPill.style.display = "none";
    reconnectTimer = setTimeout(connectLabServer, reconnectDelayMs);
    reconnectDelayMs = Math.min(10000, reconnectDelayMs * 2);
  });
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
  sendWs({ type: "SET_PAUSED", paused: isPaused });
  updateHud();
  if (!isPaused) startNextPrint();
});
applyHandleBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  if (!raw) return;
  pendingTargetUser = raw;
  if (!sendWs({ type: "SET_TARGET_USER", username: raw }) && statusLineEl) {
    statusLineEl.textContent = `Guardado @${raw} — envia ao ligar`;
  }
});

let testIdx = 0;
const testSamples = [
  { kind: "comentar", username: "bia_live", coins: 0, tier: "standard", badge: "" },
  { kind: "colorida", username: "dex_follow", coins: 5, tier: "rose", badge: "" },
  { kind: "especial", username: "luna_prata", coins: 35, tier: "especial", badge: "" },
  { kind: "premium", username: "rei_vip", coins: 250, tier: "vip", badge: "" },
  { kind: "lendaria", username: "carlos_galaxia", coins: 1500, tier: "legendary", badge: "" }
];
testPrintBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  const sample = testSamples[testIdx++ % testSamples.length];
  const username = raw || sample.username;

  if (sendWs({ type: "LAB_SIMULATE", kind: sample.kind, coins: sample.coins, username })) {
    return;
  }
  enqueueEvent({
    username,
    coins: sample.coins,
    eventClass: sample.kind,
    tier: sample.tier,
    badge: sample.badge
  });
  updateHud();
  startNextPrint();
});
clearQueueBtn?.addEventListener("click", () => {
  queue.length = 0;
  batchDone = 0;
  batchTotal = 0;
  sendWs({ type: "CLEAR_QUEUE" });
  updateHud();
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (isPrinting && activeEntry) {
    const speedMult = getQueueSpeedMultiplier();
    printElapsedMs += dt * 1000 * speedMult;
    const p = Math.min(1, printElapsedMs / printDurationMs);
    const deltaP = Math.max(0, p - lastProgress);
    lastProgress = p;

    activeEntry.progress = Math.max(0.03, p);
    activeEntry.mesh.scale.y = activeEntry.progress;
    applyUnfoldWave(activeEntry, t);

    const deltaWorldY = deltaP * activeEntry.h;
    feedPaperTex.offset.y += deltaWorldY / PAPER_TILE_WORLD_H;

    if (Math.floor(p * 24) !== Math.floor((p - deltaP) * 24)) {
      renderCardTexture(activeEntry);
    }

    const totalLabel = Math.max(1, batchTotal);
    const currentLabel = Math.min(totalLabel, batchDone + 1);
    printingPill.textContent = `Printing ${activeEntry.item.handle} • ${currentLabel}/${totalLabel}`;

    printHeadGroup.position.x = Math.sin(t * 32) * 2.08;
    headBeam.scale.x = 0.85 + Math.sin(t * 48) * 0.2;
    headLedMat.color.setHex(Math.floor(t * 14) % 2 === 0 ? 0xfacc15 : 0x78350f);

    if (p >= 1) {
      activeEntry.mesh.scale.y = 1;
      activeEntry.progress = 1;
      applyUnfoldWave(activeEntry, t);
      renderCardTexture(activeEntry);

      if (activeEntry.item.eventClass.cutSnap) {
        snapTimer = 0.1;
        printerAudio.playCutSnap();
      }

      totalPrinted += 1;
      batchDone += 1;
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

  if (snapTimer > 0) {
    snapTimer = Math.max(0, snapTimer - dt);
    feedCardsGroup.position.y = Math.sin((snapTimer / 0.1) * Math.PI) * 0.04;
  } else {
    feedCardsGroup.position.y *= 0.7;
  }

  let cursorTopY = SIZE_LOCK.slotTopY;
  for (let i = 0; i < feedEntries.length; i++) {
    const e = feedEntries[i];
    e.pivot.position.y += (cursorTopY - e.pivot.position.y) * 0.18;
    const visibleH = e.h * (e === activeEntry ? e.progress : 1);
    cursorTopY -= visibleH + SIZE_LOCK.cardGap;
  }

  controls.update();
  renderer.render(scene, camera);
}

updateHud();
animate();
