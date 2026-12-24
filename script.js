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

const SIZE_LOCK = {
  railX: 2.54,
  gantryWidth: 5.68,
  paperWidth: 4.72,
  paperHeight: 16.5,
  paperY: -2.5,
  slotTopY: 2.62,
  maxVisibleCards: 4,
  cardGap: 0.22,
  cardSizes: {
    comentar: { width: 4.18, height: 1.52 },
    seguir: { width: 4.22, height: 1.58 },
    vip: { width: 4.28, height: 1.72 },
    lendario: { width: 4.38, height: 2.48 }
  },
  cameraPortraitZ: 13.4,
  cameraMidZ: 11.6,
  cameraLandscapeZ: 9.2
};

class PrinterEventClass {
  constructor({
    id,
    priority,
    frameColor,
    borderColor,
    accent,
    beamHex,
    borderWidth,
    durationMs,
    dotPattern = false,
    cutSnap = false,
    cooldownMs = 0
  }) {
    const dims = SIZE_LOCK.cardSizes[id] || SIZE_LOCK.cardSizes.comentar;
    this.id = id;
    this.priority = priority;
    this.frameColor = frameColor;
    this.borderColor = borderColor;
    this.accent = accent;
    this.beamHex = beamHex;
    this.borderWidth = borderWidth;
    this.width = dims.width;
    this.height = dims.height;
    this.durationMs = durationMs;
    this.dotPattern = dotPattern;
    this.cutSnap = cutSnap;
    this.cooldownMs = cooldownMs;
  }
}

const EVENT_CLASSES = {
  comentar: new PrinterEventClass({
    id: "comentar",
    priority: 4,
    frameColor: "#f7f4ec",
    borderColor: "#94a3b8",
    accent: "#94a3b8",
    beamHex: 0x94a3b8,
    borderWidth: 9,
    durationMs: 1750,
    cooldownMs: 120000
  }),
  seguir: new PrinterEventClass({
    id: "seguir",
    priority: 3,
    frameColor: "#eaf6ff",
    borderColor: "#38bdf8",
    accent: "#38bdf8",
    beamHex: 0x38bdf8,
    borderWidth: 11,
    durationMs: 1950
  }),
  vip: new PrinterEventClass({
    id: "vip",
    priority: 2,
    frameColor: "#fff7dc",
    borderColor: "#f59e0b",
    accent: "#f59e0b",
    beamHex: 0xf59e0b,
    borderWidth: 14,
    durationMs: 2350,
    cutSnap: true
  }),
  lendario: new PrinterEventClass({
    id: "lendario",
    priority: 1,
    frameColor: "#14110b",
    borderColor: "#facc15",
    accent: "#fde047",
    beamHex: 0xfacc15,
    borderWidth: 16,
    durationMs: 2950,
    dotPattern: true,
    cutSnap: true
  })
};

function resolveEventClass({ eventClass, kind, tier, badge }) {
  const raw = String(eventClass || kind || tier || "").toLowerCase();
  if (EVENT_CLASSES[raw]) return EVENT_CLASSES[raw];
  if (raw === "legendary" || raw === "lendaria" || raw === "galaxy" || badge === "👑") {
    return raw === "vip" || raw === "premium" ? EVENT_CLASSES.vip : EVENT_CLASSES.lendario;
  }
  if (raw === "vip" || raw === "premium" || raw === "gift" || raw === "presente") {
    return EVENT_CLASSES.vip;
  }
  if (raw === "follow" || raw === "seguir" || raw === "rose" || badge === "➕") {
    return EVENT_CLASSES.seguir;
  }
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

if (counterEl) {
  counterEl.style.marginRight = "96px";
  counterEl.style.maxWidth = "calc(100vw - 180px)";
  counterEl.style.overflow = "hidden";
  counterEl.style.textOverflow = "ellipsis";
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

const overlayModeBtn = document.createElement("button");
overlayModeBtn.type = "button";
overlayModeBtn.textContent = "REC";
overlayModeBtn.title = "Modo overlay para gravação";
Object.assign(overlayModeBtn.style, {
  height: "36px",
  padding: "0 10px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.22)",
  background: "rgba(22,16,12,0.92)",
  color: "#fef08a",
  fontSize: "11px",
  fontWeight: "800",
  cursor: "pointer"
});
topControlsBar.appendChild(overlayModeBtn);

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

  function playCutSnap() {
    ensureCtx();
    if (!ctx || !sfxGain || isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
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
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 14.5, 0.44), railMat);
  rail.position.set(x, -1.8, -0.12);
  feedGroup.add(rail);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 14.3, 0.48), trimMat);
  trim.position.set(x > 0 ? x - 0.19 : x + 0.19, -1.8, -0.1);
  feedGroup.add(trim);
});

const gantryGroup = new THREE.Group();
gantryGroup.position.set(0, 2.95, 0.38);
feedGroup.add(gantryGroup);

const gantryBody = new THREE.Mesh(
  new THREE.BoxGeometry(SIZE_LOCK.gantryWidth, 0.68, 0.82),
  new THREE.MeshStandardMaterial({ color: 0x14161c, metalness: 0.35, roughness: 0.45 })
);
gantryGroup.add(gantryBody);

// Rolo superior creme semi-escondido atrás da barra
const supplyRoll = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.55, SIZE_LOCK.paperWidth, 16),
  new THREE.MeshStandardMaterial({ color: 0xeae4d7, roughness: 0.85 })
);
supplyRoll.rotation.z = Math.PI / 2;
supplyRoll.position.set(0, 0.45, -0.32);
gantryGroup.add(supplyRoll);

// Sombra de contacto logo abaixo da fenda
const slotShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(SIZE_LOCK.paperWidth, 0.36),
  new THREE.MeshBasicMaterial({ color: 0x090604, transparent: true, opacity: 0.42 })
);
slotShadow.position.set(0, -0.46, -0.24);
gantryGroup.add(slotShadow);

const rod = new THREE.Mesh(
  new THREE.CylinderGeometry(0.06, 0.06, SIZE_LOCK.gantryWidth - 0.6, 12),
  new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 })
);
rod.rotation.z = Math.PI / 2;
rod.position.set(0, -0.26, 0.42);
gantryGroup.add(rod);

const printHeadGroup = new THREE.Group();
printHeadGroup.position.set(0, -0.28, 0.48);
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

const headBeamMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
const headBeam = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.08), headBeamMat);
headBeam.position.set(0, -0.24, 0.08);
printHeadGroup.add(headBeam);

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
const feedPaperGeo = new THREE.PlaneGeometry(SIZE_LOCK.paperWidth, SIZE_LOCK.paperHeight, 1, 32);
const feedPaperBase = feedPaperGeo.attributes.position.array.slice();
const feedPaper = new THREE.Mesh(
  feedPaperGeo,
  new THREE.MeshBasicMaterial({ map: feedPaperTex })
);
feedPaper.position.set(0, SIZE_LOCK.paperY, -0.04);
feedGroup.add(feedPaper);

const topCover = new THREE.Mesh(
  new THREE.BoxGeometry(5.95, 2.2, 0.25),
  new THREE.MeshBasicMaterial({ color: 0x1b120c })
);
topCover.position.set(0, 4.55, 0.02);
feedGroup.add(topCover);

const bottomMask = new THREE.Mesh(
  new THREE.BoxGeometry(5.95, 2.6, 0.55),
  new THREE.MeshBasicMaterial({ color: 0x1b120c })
);
bottomMask.position.set(0, -6.1, 0.16);
feedGroup.add(bottomMask);

// Geometrias reutilizadas por classe para aliviar o Galaxy A07
const sharedClassGeos = {};
const sharedClassBasePos = {};
for (const key of Object.keys(EVENT_CLASSES)) {
  const cls = EVENT_CLASSES[key];
  const geo = new THREE.PlaneGeometry(cls.width, cls.height, 1, 18);
  geo.translate(0, -cls.height * 0.5, 0);
  sharedClassGeos[key] = geo;
  sharedClassBasePos[key] = geo.attributes.position.array.slice();
}

const feedCardsGroup = new THREE.Group();
feedGroup.add(feedCardsGroup);
const feedEntries = [];
const avatarCache = new Map();

function loadAvatarImage(url) {
  if (!url) return Promise.resolve(null);
  if (avatarCache.has(url)) return Promise.resolve(avatarCache.get(url));
  const p = (async () => {
    try {
      if (typeof createImageBitmap === "function" && url.startsWith("data:")) {
        const resp = await fetch(url);
        const blob = await resp.blob();
        return await createImageBitmap(blob);
      }
    } catch {}
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  })();
  avatarCache.set(url, p);
  return p;
}

function drawAvatarFallback(ctx, x, y, size, handle, accent) {
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
  const letra = String(handle || "V").replace(/^@/, "").charAt(0).toUpperCase() || "V";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 92px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letra, x + size / 2, y + size / 2 + 4);
  ctx.textBaseline = "alphabetic";
}

function renderCardTexture(entry) {
  const { canvas, ctx, tex, item, progress } = entry;
  const cls = item.eventClass;
  const isDark = cls.id === "lendario";

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const revealH = Math.max(12, Math.floor(canvas.height * progress));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, revealH);
  ctx.clip();

  ctx.fillStyle = cls.frameColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = cls.borderColor;
  ctx.lineWidth = cls.borderWidth;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  if (cls.dotPattern) {
    ctx.fillStyle = "rgba(250, 204, 21, 0.16)";
    for (let y = 26; y < canvas.height - 18; y += 22) {
      for (let x = 26; x < canvas.width - 18; x += 22) {
        ctx.fillRect(x, y, 4, 4);
      }
    }
  } else if (cls.id === "vip") {
    ctx.fillStyle = "rgba(245, 158, 11, 0.08)";
    ctx.fillRect(14, 14, canvas.width - 28, canvas.height - 28);
  } else if (cls.id === "seguir") {
    ctx.fillStyle = "rgba(56, 189, 248, 0.09)";
    ctx.fillRect(14, 14, canvas.width - 28, 14);
  }

  // Foto em cima + @usuario embaixo (proporção compacta)
  const pad = 18;
  const labelH = 44;
  const avSize = Math.max(76, Math.min(canvas.width * 0.34, canvas.height - pad * 2 - labelH - 8));
  const avX = Math.round((canvas.width - avSize) / 2);
  const avY = pad;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(avX, avY, avSize, avSize, 22);
  ctx.clip();
  if (item.avatarImg) {
    ctx.drawImage(item.avatarImg, avX, avY, avSize, avSize);
  } else {
    drawAvatarFallback(ctx, avX, avY, avSize, item.handle, cls.accent);
  }
  ctx.restore();

  ctx.fillStyle = isDark ? "#fef9c3" : "#0f172a";
  ctx.font = "900 36px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(item.handle, canvas.width / 2, canvas.height - pad - labelH * 0.45);
  ctx.textBaseline = "alphabetic";

  ctx.restore();

  if (progress < 1) {
    ctx.fillStyle = cls.accent;
    ctx.fillRect(0, revealH - 5, canvas.width, 6);
  }

  tex.needsUpdate = true;
}

function applyUnfoldWave(entry, timeSec) {
  const pos = entry.mesh.geometry.attributes.position;
  const base = entry.basePositions;
  // Concentra a dobra no início e assenta suavemente acima de 0.85
  const settle = entry.progress > 0.85 ? (1 - entry.progress) / 0.15 : 1;
  const creaseAmp = (1 - Math.min(1, entry.progress * 1.15)) * 0.2 * Math.max(0, settle);

  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const v = Math.min(1, Math.max(0, -y / entry.h));
    const headBias = v < 0.35 ? 1 : Math.max(0, 1 - (v - 0.35) * 1.5);
    const wave = Math.sin(v * Math.PI * 2.2 - timeSec * 4.2) * creaseAmp * headBias;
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
  canvas.height = Math.max(180, Math.round(512 * (h / w)));
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const pivot = new THREE.Group();
  pivot.position.set(0, SIZE_LOCK.slotTopY, 0.05);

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

// --- FILA E EVENTOS ---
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

function enqueueEvent(rawEvent) {
  const rawUser = String(rawEvent.username || rawEvent.handle || "viewer").trim();
  const normHandle = rawUser.startsWith("@") ? rawUser : `@${rawUser}`;
  const eventClass = resolveEventClass(rawEvent);
  const now = Date.now();

  if (eventClass.id === "comentar") {
    const prev = commentCooldownByUser.get(normHandle.toLowerCase()) || 0;
    if (now - prev < eventClass.cooldownMs) return false;
    commentCooldownByUser.set(normHandle.toLowerCase(), now);
  }

  const item = {
    handle: normHandle,
    eventClass,
    avatarImg: rawEvent.avatarImg || null
  };

  if (eventClass.priority >= 4) queue.push(item);
  else {
    let idx = queue.findIndex((q) => q.eventClass.priority > eventClass.priority);
    if (idx === -1) idx = queue.length;
    queue.splice(idx, 0, item);
  }
  batchTotal = Math.max(batchTotal, batchDone + queue.length + (isPrinting ? 1 : 0));
  return true;
}

function updateHud() {
  if (counterEl) counterEl.textContent = `${totalPrinted} FOTOS`;
  if (queuePillEl) queuePillEl.textContent = `Fila: ${queue.length}`;
}

function startNextPrint() {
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

// --- WEBSOCKET COM BACKOFF ---
const LAB_WS_URL = urlParams.get("ws") || "ws://localhost:3001";
let labSocket = null;
let reconnectDelayMs = 1000;
let reconnectTimer = null;

function connectLabServer() {
  clearTimeout(reconnectTimer);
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
let overlayCleanMode = false;

function applyHudVisibility() {
  const hideAll = hudHidden;
  [counterEl, queuePillEl, printingPill].forEach((el) => {
    if (!el) return;
    el.style.visibility = hideAll ? "hidden" : "";
  });
  [drawerEl, drawerToggleBtn, restorePillEl, statusLineEl].forEach((el) => {
    if (!el) return;
    el.style.visibility = hideAll || overlayCleanMode ? "hidden" : "";
  });
}

overlayModeBtn.addEventListener("click", () => {
  overlayCleanMode = !overlayCleanMode;
  overlayModeBtn.style.borderColor = overlayCleanMode ? "#facc15" : "rgba(255,255,255,0.22)";
  applyHudVisibility();
});

hudToggleBtn.addEventListener("click", () => {
  hudHidden = !hudHidden;
  hudToggleBtn.textContent = hudHidden ? "🙈" : "👁";
  applyHudVisibility();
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
  { kind: "comentar", username: "bia_live", tier: "standard", badge: "" },
  { kind: "seguir", username: "dex_follow", tier: "rose", badge: "" },
  { kind: "vip", username: "rei_vip", tier: "vip", badge: "" },
  { kind: "lendario", username: "carlos_galaxia", tier: "legendary", badge: "" }
];
testPrintBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  const sample = testSamples[testIdx++ % testSamples.length];
  const username = raw || sample.username;

  if (labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "LAB_SIMULATE", kind: sample.kind, username }));
    return;
  }
  enqueueEvent({ username, eventClass: sample.kind, tier: sample.tier, badge: sample.badge });
  updateHud();
  startNextPrint();
});
clearQueueBtn?.addEventListener("click", () => {
  queue.length = 0;
  batchDone = 0;
  batchTotal = 0;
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

    const deltaWorldY = deltaP * activeEntry.h;
    feedPaperTex.offset.y -= deltaWorldY / SIZE_LOCK.paperHeight;

    if (Math.floor(p * 24) !== Math.floor((p - deltaP) * 24)) {
      renderCardTexture(activeEntry);
    }

    const totalLabel = Math.max(1, batchTotal);
    const currentLabel = Math.min(totalLabel, batchDone + 1);
    printingPill.textContent = `Printing ${activeEntry.item.handle} • ${currentLabel}/${totalLabel}`;

    printHeadGroup.position.x = Math.sin(t * 32) * 2.08;
    headBeam.scale.x = 0.85 + Math.sin(t * 48) * 0.22;
    headLedMat.color.setHex(Math.floor(t * 14) % 2 === 0 ? 0xfacc15 : 0x78350f);

    if (p >= 1) {
      activeEntry.mesh.scale.y = 1;
      activeEntry.progress = 1;
      applyUnfoldWave(activeEntry, t);
      renderCardTexture(activeEntry);

      if (activeEntry.item.eventClass.cutSnap) {
        snapTimer = 0.14;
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

  // Micro-recuo / pique de corte no fim de VIP ou Lendário
  if (snapTimer > 0) {
    snapTimer = Math.max(0, snapTimer - dt);
    const snapOffset = Math.sin((snapTimer / 0.14) * Math.PI) * 0.08;
    feedCardsGroup.position.y = snapOffset;
    gantryGroup.position.y = 2.95 + snapOffset * 0.6;
  } else {
    feedCardsGroup.position.y *= 0.7;
    gantryGroup.position.y += (2.95 - gantryGroup.position.y) * 0.25;
  }

  const pAttr = feedPaperGeo.attributes.position;
  const waveAmp = isPrinting ? 0.02 : 0.0;
  for (let i = 0; i < pAttr.count; i++) {
    const x = feedPaperBase[i * 3];
    const y = feedPaperBase[i * 3 + 1];
    const z = waveAmp ? Math.sin(y * 1.8 - t * 8) * waveAmp : 0;
    pAttr.setXYZ(i, x, y, z);
  }
  pAttr.needsUpdate = true;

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
