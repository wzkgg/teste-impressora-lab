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
let viewMode = urlParams.get("view") === "feed" ? "feed" : "desk";

// --- CONFIGURAÇÃO DE CATEGORIAS (IMPRESSORA DE FOTOS) ---
const CATEGORY_CONFIG = {
  comentario: {
    id: "comentario",
    label: "Comentário",
    priority: 1,
    grayscale: true,
    scale: 0.96,
    frameColor: "#f5f2eb",
    borderColor: "rgba(17,18,22,0.16)",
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

// Garante que não sobra faixa/vazamento nem borda roxa (topo, base ou laterais)
document.documentElement.style.background = "#222430";
document.documentElement.style.border = "0";
document.documentElement.style.outline = "0";
document.documentElement.style.boxShadow = "none";
document.body.style.margin = "0";
document.body.style.padding = "0";
document.body.style.overflow = "hidden";
document.body.style.background = "#222430";
document.body.style.border = "0";
document.body.style.outline = "0";
document.body.style.boxShadow = "none";
if (container) {
  container.style.position = "fixed";
  container.style.inset = "0";
  container.style.left = "0";
  container.style.top = "0";
  container.style.width = "100vw";
  container.style.height = "100dvh";
  container.style.background = "#222430";
  container.style.border = "0";
  container.style.outline = "0";
  container.style.boxShadow = "none";
}

// --- CONTROLES DO TOPO (MODO + OLHO + MÚSICA SEM SOBREPOR) ---
const topControlsBar = document.createElement("div");
topControlsBar.id = "top-controls-bar";
Object.assign(topControlsBar.style, {
  position: "fixed",
  top: "calc(14px + env(safe-area-inset-top, 0px))",
  right: "calc(14px + env(safe-area-inset-right, 0px))",
  zIndex: "60",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  pointerEvents: "auto"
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
  backdropFilter: "blur(8px)",
  whiteSpace: "nowrap"
});
topControlsBar.appendChild(viewModeBtn);

const hudToggleBtn = document.createElement("button");
hudToggleBtn.id = "hud-toggle-btn-runtime";
hudToggleBtn.type = "button";
hudToggleBtn.title = "Esconder/mostrar HUD";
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
  backdropFilter: "blur(8px)",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center"
});
if (existingHudToggleBtn) existingHudToggleBtn.style.display = "none";
topControlsBar.appendChild(hudToggleBtn);

// Faixa de entrada no estilo da referência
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

// --- TRILHA CALMA SEGURA (LO-FI CHUVA + PIANO SUAVE) + SONS POR CATEGORIA ---
const ambientAudio = (() => {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let chordTimer = null;
  let isMuted = false;
  let started = false;
  let stepIdx = 0;

  const chords = [
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [146.83, 174.61, 220.0, 261.63, 329.63],
    [164.81, 196.0, 246.94, 293.66, 392.0]
  ];

  const melodyPatterns = [
    [523.25, 493.88, 392.0, 440.0],
    [440.0, 392.0, 329.63, 293.66],
    [349.23, 329.63, 261.63, 293.66],
    [392.0, 329.63, 293.66, 246.94]
  ];

  function createRainAndVinyl(audioCtx, dest) {
    const bufferSize = audioCtx.sampleRate * 3;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      const crackle = Math.random() > 0.9985 ? (Math.random() * 2 - 1) * 0.25 : 0;
      data[i] = lastOut * 1.8 + crackle;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 950;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.14;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start();
  }

  function playPianoNote(freq, startTime, duration, volume) {
    if (!ctx || !musicGain) return;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const g2 = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1200, startTime);
    filter.frequency.exponentialRampToValueAtTime(320, startTime + duration);

    g2.gain.value = 0.12;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  function playStep(idx) {
    if (!ctx || !musicGain || isMuted) return;
    const now = ctx.currentTime;
    const chord = chords[idx % chords.length];
    const pattern = melodyPatterns[idx % melodyPatterns.length];

    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = i === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(i === 0 ? freq * 0.5 : freq, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + 2.4);
      filter.frequency.exponentialRampToValueAtTime(260, now + 6.2);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.08 : 0.018, now + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 6.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(musicGain);

      osc.start(now);
      osc.stop(now + 6.4);
    });

    pattern.forEach((note, nIdx) => {
      const jitter = (Math.random() - 0.5) * 0.08;
      playPianoNote(note, now + nIdx * 1.45 + 0.25 + jitter, 2.6, 0.055);
    });
  }

  function start() {
    if (started) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0 : 0.65;
    masterGain.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.72;
    musicGain.connect(masterGain);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.95;
    sfxGain.connect(masterGain);

    createRainAndVinyl(ctx, musicGain);
    playStep(0);
    chordTimer = setInterval(() => {
      stepIdx += 1;
      playStep(stepIdx);
    }, 6000);

    started = true;
    syncButton();
  }

  function toggleMute() {
    if (!started) {
      isMuted = false;
      start();
      return;
    }
    isMuted = !isMuted;
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.65, ctx.currentTime, 0.08);
    }
    syncButton();
  }

  function playCategorySound(preset = "comment", durationMs = 1150) {
    if (!ctx || !sfxGain || isMuted) return;
    const now = ctx.currentTime;
    const totalSec = durationMs / 1000;

    const noiseLen = Math.max(1, Math.floor(ctx.sampleRate * totalSec));
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * 0.4;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1650, now);
    bp.Q.value = 1.4;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    nGain.gain.setValueAtTime(0.05, now + totalSec * 0.78);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + totalSec);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(sfxGain);
    noise.start(now);
    noise.stop(now + totalSec + 0.02);

    const pulses = preset === "legendary" ? 10 : 6;
    for (let i = 0; i < pulses; i++) {
      const t0 = now + (i / pulses) * (totalSec * 0.85);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(155 + (i % 2) * 28, t0);
      osc.frequency.exponentialRampToValueAtTime(92, t0 + 0.075);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.036, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);

      osc.connect(g);
      g.connect(sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.1);
    }

    const notes =
      preset === "legendary"
        ? [523.25, 659.25, 783.99, 1046.5]
        : preset === "premium"
        ? [440, 554.37, 659.25]
        : preset === "special"
        ? [392, 587.33]
        : preset === "color"
        ? [440, 523.25]
        : [740];

    notes.forEach((freq, i) => {
      const t = now + totalSec * 0.85 + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = preset === "comment" ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(preset === "comment" ? 220 : freq * 1.02, t + 0.22);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(preset === "comment" ? 0.045 : 0.06, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  const btn = document.createElement("button");
  btn.id = "ambient-audio-btn";
  btn.type = "button";
  btn.title = "Som ambiente (chuva + piano)";
  btn.textContent = "♪";
  Object.assign(btn.style, {
    width: "36px",
    height: "36px",
    borderRadius: "999px",
    border: "1px solid rgba(255,255,255,0.22)",
    background: "rgba(24,24,29,0.88)",
    color: "#f8fafc",
    fontSize: "15px",
    cursor: "pointer",
    backdropFilter: "blur(8px)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center"
  });

  function syncButton() {
    btn.style.opacity = isMuted ? "0.55" : "1";
    btn.style.borderColor = !started || isMuted ? "rgba(255,255,255,0.22)" : "rgba(125,211,252,0.75)";
  }

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMute();
  });

  topControlsBar.appendChild(btn);

  const unlockOnce = () => {
    if (!started) start();
    window.removeEventListener("pointerdown", unlockOnce);
    window.removeEventListener("keydown", unlockOnce);
  };
  window.addEventListener("pointerdown", unlockOnce, { passive: true });
  window.addEventListener("keydown", unlockOnce, { passive: true });

  return { playCategorySound };
})();

// --- AJUSTE DE LAYOUT DO HUD ---
function syncHudSpacing() {
  const isNarrow = window.innerWidth < 640;
  const barWidth = topControlsBar.getBoundingClientRect().width || 132;

  if (counterEl) {
    counterEl.style.whiteSpace = "nowrap";
    counterEl.style.flexShrink = "0";
    counterEl.style.marginRight = `${barWidth + 12}px`;
  }

  if (drawerToggleBtn) {
    drawerToggleBtn.style.left = isNarrow ? "12px" : "18px";
    drawerToggleBtn.style.maxWidth = "calc(100vw - 140px)";
    drawerToggleBtn.style.whiteSpace = "nowrap";
    drawerToggleBtn.style.overflow = "hidden";
    drawerToggleBtn.style.textOverflow = "ellipsis";
  }

  if (drawerEl) {
    drawerEl.style.left = isNarrow ? "12px" : "18px";
    drawerEl.style.maxWidth = "calc(100vw - 24px)";
    drawerEl.style.border = "0";
  }

  if (restorePillEl) {
    restorePillEl.style.marginTop = isNarrow ? "12px" : "0px";
    restorePillEl.style.marginLeft = isNarrow ? "4px" : "0px";
    restorePillEl.style.border = "0";
  }
}

// --- GRADIENTE CEL-SHADING (ESTILO GAME) ---
function createToonGradient(steps = 4) {
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const v = Math.round(86 + (i / (steps - 1)) * 169);
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const toonGradient = createToonGradient(4);

function makeToonMat(color, extra = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradient,
    ...extra
  });
}

function addOutline(mesh, scale = 1.03, color = 0x111216) {
  const outline = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  );
  outline.scale.setScalar(scale);
  mesh.add(outline);
}

function roundedShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rad = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rad, y);
  s.lineTo(x + w - rad, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rad);
  s.lineTo(x + w, y + h - rad);
  s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  s.lineTo(x + rad, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rad);
  s.lineTo(x, y + rad);
  s.quadraticCurveTo(x, y, x + rad, y);
  return s;
}

function makeExtrude(w, d, h, r, bevel, mat, outline = true) {
  const geo = new THREE.ExtrudeGeometry(roundedShape(w - bevel * 2, d - bevel * 2, r), {
    depth: Math.max(0.02, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8
  });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (outline) addOutline(mesh, 1.024);
  return mesh;
}

// --- TEXTURAS PROCEDURAIS ---
function createGreyWoodTexture(repeatX = 2, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8a8d93";
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 512;
    const v = 115 + Math.sin(i * 0.5) * 18 + (Math.random() - 0.5) * 20;
    ctx.strokeStyle = `rgba(${v + 25}, ${v + 27}, ${v + 30}, 0.28)`;
    ctx.lineWidth = 1.5 + Math.random() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 64) {
      ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createOfficeWallTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#3b3c49");
  grad.addColorStop(0.55, "#46434a");
  grad.addColorStop(1, "#323034");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * 0.04;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,248,235,${a})` : `rgba(18,18,24,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = "rgba(255,255,255,0.035)";
  for (let x = 0; x < 512; x += 128) {
    ctx.fillRect(x, 0, 2, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}

function createWindowCityTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#0f172a");
  sky.addColorStop(0.6, "#1e293b");
  sky.addColorStop(1, "#334155");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 512);

  const buildings = [
    [0, 260, 90, 252],
    [76, 200, 82, 312],
    [152, 290, 95, 222],
    [238, 175, 92, 337],
    [322, 240, 86, 272],
    [400, 210, 112, 302]
  ];
  buildings.forEach(([x, y, w, h]) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(253, 230, 138, 0.35)";
    for (let wy = y + 18; wy < 490; wy += 28) {
      for (let wx = x + 12; wx < x + w - 16; wx += 22) {
        if (Math.random() > 0.52) ctx.fillRect(wx, wy, 9, 12);
      }
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClockFaceTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#1f232b";
  ctx.lineWidth = 8;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(ang) * 90, 128 + Math.sin(ang) * 90);
    ctx.lineTo(128 + Math.cos(ang) * 108, 128 + Math.sin(ang) * 108);
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.stroke();
  }

  ctx.strokeStyle = "#1f232b";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(176, 98);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 46);
  ctx.stroke();

  ctx.fillStyle = "#c47d5b";
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- CENA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222430);
scene.fog = new THREE.FogExp2(0x222430, 0.014);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 3.2;
controls.maxDistance = 24.0;
controls.maxPolarAngle = Math.PI * 0.51;

// --- LUZES ---
scene.add(new THREE.HemisphereLight(0xdbeafe, 0x2a2528, 1.15));

const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.85);
keyLight.position.set(4.2, 9.0, 5.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const deskLampLight = new THREE.PointLight(0xffcf86, 12, 12, 1.4);
deskLampLight.position.set(-2.9, 3.3, -1.0);
scene.add(deskLampLight);

const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.25);
rimLight.position.set(-3.5, 6.2, -6.5);
scene.add(rimLight);

const lineGlowLight = new THREE.PointLight(0xfde68a, 5.5, 9.5, 1.65);
lineGlowLight.position.set(-0.25, 5.55, -1.1);
scene.add(lineGlowLight);

// --- GRUPO MODO DESK (100% DA CENA ORIGINAL) ---
const deskSceneGroup = new THREE.Group();
scene.add(deskSceneGroup);

const floorCanvas = document.createElement("canvas");
floorCanvas.width = floorCanvas.height = 512;
const fCtx = floorCanvas.getContext("2d");
fCtx.fillStyle = "#353338";
fCtx.fillRect(0, 0, 512, 512);
fCtx.strokeStyle = "rgba(255,255,255,0.05)";
fCtx.lineWidth = 2;
for (let i = 0; i <= 512; i += 64) {
  fCtx.beginPath();
  fCtx.moveTo(i, 0);
  fCtx.lineTo(i, 512);
  fCtx.stroke();
  fCtx.beginPath();
  fCtx.moveTo(0, i);
  fCtx.lineTo(512, i);
  fCtx.stroke();
}
const floorTex = new THREE.CanvasTexture(floorCanvas);
floorTex.colorSpace = THREE.SRGBColorSpace;
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(7, 7);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(22, 64),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82, metalness: 0.1 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
deskSceneGroup.add(floor);

const wallTex = createOfficeWallTexture();
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(32, 16),
  new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 })
);
wall.position.set(0, 6.2, -6.75);
wall.receiveShadow = true;
deskSceneGroup.add(wall);

const baseboard = new THREE.Mesh(
  new THREE.BoxGeometry(32, 0.36, 0.18),
  makeToonMat(0x2b2933)
);
baseboard.position.set(0, 0.18, -6.62);
deskSceneGroup.add(baseboard);

const windowGroup = new THREE.Group();
windowGroup.position.set(-0.25, 8.55, -6.62);
deskSceneGroup.add(windowGroup);

const winFrame = new THREE.Mesh(new THREE.BoxGeometry(4.85, 2.0, 0.14), makeToonMat(0x1f222b));
windowGroup.add(winFrame);

const winSill = new THREE.Mesh(new THREE.BoxGeometry(5.15, 0.14, 0.34), makeToonMat(0x2b303a));
winSill.position.set(0, -1.04, 0.1);
windowGroup.add(winSill);

const winCity = new THREE.Mesh(
  new THREE.PlaneGeometry(4.58, 1.74),
  new THREE.MeshBasicMaterial({ map: createWindowCityTexture() })
);
winCity.position.z = 0.08;
windowGroup.add(winCity);

const rainGeo = new THREE.BufferGeometry();
const rainCount = 48;
const rainPositions = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
  rainPositions[i * 3] = (Math.random() - 0.5) * 4.4;
  rainPositions[i * 3 + 1] = (Math.random() - 0.5) * 1.5;
  rainPositions[i * 3 + 2] = 0.11;
}
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
const rainLines = new THREE.Points(
  rainGeo,
  new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.022, transparent: true, opacity: 0.28 })
);
windowGroup.add(rainLines);

const winBarV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.76, 0.05), makeToonMat(0x1f222b));
winBarV.position.z = 0.12;
windowGroup.add(winBarV);

// Quadro de parede opcional (oculto até carregar imagem válida)
const wallFrameGroup = new THREE.Group();
wallFrameGroup.position.set(5.45, 5.95, -6.62);
wallFrameGroup.visible = false;
deskSceneGroup.add(wallFrameGroup);

const FRAME_W = 2.4;
const FRAME_H = 3.0;
const FRAME_T = 0.13;
const FRAME_D = 0.14;
const frameMat = makeToonMat(0x181a1f);
const topBar = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W + FRAME_T * 2, FRAME_T, FRAME_D), frameMat);
topBar.position.set(0, FRAME_H / 2 + FRAME_T / 2, 0);
const botBar = topBar.clone();
botBar.position.y = -FRAME_H / 2 - FRAME_T / 2;
const leftBar = new THREE.Mesh(new THREE.BoxGeometry(FRAME_T, FRAME_H, FRAME_D), frameMat);
leftBar.position.set(-FRAME_W / 2 - FRAME_T / 2, 0, 0);
const rightBar = leftBar.clone();
rightBar.position.x = FRAME_W / 2 + FRAME_T / 2;
[topBar, botBar, leftBar, rightBar].forEach((bar) => {
  bar.castShadow = true;
  addOutline(bar, 1.02);
  wallFrameGroup.add(bar);
});
const matBoard = new THREE.Mesh(
  new THREE.BoxGeometry(FRAME_W, FRAME_H, 0.04),
  new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.85 })
);
matBoard.position.z = -0.02;
wallFrameGroup.add(matBoard);
const artMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W - 0.52, FRAME_H - 0.62), artMat);
artPlane.position.z = 0.008;
wallFrameGroup.add(artPlane);

const textureLoader = new THREE.TextureLoader();
function setWallFrameImage(imageUrl) {
  if (!imageUrl) {
    wallFrameGroup.visible = false;
    return;
  }
  textureLoader.load(
    imageUrl,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      artMat.map?.dispose();
      artMat.map = tex;
      artMat.needsUpdate = true;
      wallFrameGroup.visible = true;
    },
    undefined,
    () => {
      wallFrameGroup.visible = false;
    }
  );
}
if (urlParams.get("frame")) setWallFrameImage(urlParams.get("frame"));

// Materiais
const greyWoodMat = new THREE.MeshStandardMaterial({
  map: createGreyWoodTexture(2, 1),
  roughness: 0.72,
  metalness: 0.04
});
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.45, metalness: 0.06 });
const metalWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe9ecf0, roughness: 0.35, metalness: 0.45 });
const darkMat = makeToonMat(0x22252b);
const shellMat = makeToonMat(0xe8e4dc);
const accentMat = makeToonMat(0xc08457);
const metalMat = makeToonMat(0x94a3b8);
const brassMat = makeToonMat(0xd99b26);
const kraftMat = new THREE.MeshStandardMaterial({ color: 0xcfa472, roughness: 0.85 });
const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc47d5b, roughness: 0.78 });

// Escrivaninha + gavetas + estante
const deskGroup = new THREE.Group();
deskSceneGroup.add(deskGroup);

const DESK_W = 8.4;
const DESK_D = 2.95;
const DESK_TOP_Y = 1.62;
const TOP_T = 0.14;

const deskTop = new THREE.Mesh(new THREE.BoxGeometry(DESK_W, TOP_T, DESK_D), greyWoodMat);
deskTop.position.set(0, DESK_TOP_Y, -0.85);
deskTop.castShadow = true;
deskTop.receiveShadow = true;
addOutline(deskTop, 1.015);
deskGroup.add(deskTop);

const apron = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.24, 0.09), whiteMat);
apron.position.set(-1.15, DESK_TOP_Y - 0.18, -0.85 + DESK_D / 2 - 0.22);
deskGroup.add(apron);

const backPanel = new THREE.Mesh(new THREE.BoxGeometry(5.95, 0.42, 0.08), greyWoodMat);
backPanel.position.set(-1.15, DESK_TOP_Y - 0.82, -0.85 - DESK_D / 2 + 0.22);
deskGroup.add(backPanel);

const leftLegGroup = new THREE.Group();
leftLegGroup.position.set(-3.95, 0, -0.85);
deskGroup.add(leftLegGroup);

const legCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, DESK_TOP_Y - 0.05, -1.25),
  new THREE.Vector3(0, 0.26, -1.25),
  new THREE.Vector3(0, 0.08, -1.02),
  new THREE.Vector3(0, 0.08, 1.02),
  new THREE.Vector3(0, 0.26, 1.25),
  new THREE.Vector3(0, DESK_TOP_Y - 0.05, 1.25)
]);
const legTube = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 36, 0.085, 12, false), metalWhiteMat);
legTube.castShadow = true;
addOutline(legTube, 1.04);
leftLegGroup.add(legTube);

const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.3), metalWhiteMat);
lowerBar.position.set(0, 0.62, 0);
leftLegGroup.add(lowerBar);

function addStrut(p1, p2) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, dir.length(), 8), metalWhiteMat);
  strut.position.copy(v1).addScaledVector(dir, 0.5);
  strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  leftLegGroup.add(strut);
}
addStrut([0, 0.62, 0], [0, 1.48, -1.2]);
addStrut([0, 0.62, 0], [0, 1.48, 1.2]);

const cabW = 2.15;
const cabH = DESK_TOP_Y - TOP_T / 2;
const cabX = DESK_W / 2 - cabW / 2 - 0.12;
const cabZ = -0.85;

const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, cabH, DESK_D - 0.14), greyWoodMat);
cabBack.position.set(cabX - cabW / 2 + 0.05, cabH / 2, cabZ);
cabBack.castShadow = true;
deskGroup.add(cabBack);

const cabRight = new THREE.Mesh(new THREE.BoxGeometry(0.09, cabH, DESK_D - 0.14), greyWoodMat);
cabRight.position.set(cabX + cabW / 2 - 0.04, cabH / 2, cabZ);
deskGroup.add(cabRight);

const drawers = [];
const drawerCount = 3;
const drawerH = (cabH - 0.14) / drawerCount;
for (let i = 0; i < drawerCount; i++) {
  const dGroup = new THREE.Group();
  const y = cabH - drawerH / 2 - 0.04 - i * (drawerH + 0.03);
  dGroup.position.set(cabX, y, cabZ);
  dGroup.userData = { open: false, targetOffset: 0 };

  const front = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.12, drawerH - 0.06, 0.08), whiteMat);
  front.position.z = DESK_D / 2 - 0.1;
  front.castShadow = true;
  addOutline(front, 1.02);
  dGroup.add(front);

  const box = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.28, drawerH - 0.16, DESK_D - 0.34), greyWoodMat);
  box.position.z = 0.04;
  dGroup.add(box);

  deskGroup.add(dGroup);
  drawers.push(dGroup);
}

const hutchGroup = new THREE.Group();
hutchGroup.position.set(0, DESK_TOP_Y + TOP_T / 2, -1.78);
deskGroup.add(hutchGroup);

const hutchW = 7.9;
const hutchD = 0.88;
const hutchH = 2.05;

[-hutchW / 2 + 0.1, hutchW / 2 - 0.1].forEach((x) => {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, hutchH, hutchD), metalWhiteMat);
  post.position.set(x, hutchH / 2, 0);
  post.castShadow = true;
  addOutline(post, 1.02);
  hutchGroup.add(post);
});

const hutchBack = new THREE.Mesh(new THREE.BoxGeometry(hutchW - 0.26, 0.68, 0.06), greyWoodMat);
hutchBack.position.set(0, hutchH - 0.34, -hutchD / 2 + 0.06);
hutchGroup.add(hutchBack);

const shelfLower = new THREE.Mesh(new THREE.BoxGeometry(hutchW - 0.18, 0.1, hutchD), greyWoodMat);
shelfLower.position.set(0, 1.02, 0);
shelfLower.castShadow = true;
hutchGroup.add(shelfLower);

const shelfUpper = new THREE.Mesh(new THREE.BoxGeometry(hutchW - 0.18, 0.11, hutchD), greyWoodMat);
shelfUpper.position.set(0, hutchH - 0.06, 0);
shelfUpper.castShadow = true;
hutchGroup.add(shelfUpper);

const divider = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.96, hutchD - 0.08), greyWoodMat);
divider.position.set(0.45, 0.54, 0);
hutchGroup.add(divider);

[-2.55, -2.13].forEach((x) => {
  const binder = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.66, 0.52), kraftMat);
  binder.position.set(x, hutchH + 0.34, -0.06);
  binder.castShadow = true;
  hutchGroup.add(binder);
});

const retroRadio = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.34), kraftMat);
retroRadio.position.set(-1.32, hutchH + 0.22, -0.08);
retroRadio.castShadow = true;
hutchGroup.add(retroRadio);

const radioGrille = new THREE.Mesh(
  new THREE.BoxGeometry(0.44, 0.24, 0.05),
  new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.85 })
);
radioGrille.position.set(-1.32, hutchH + 0.22, 0.095);
hutchGroup.add(radioGrille);

const clockCase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 24), kraftMat);
clockCase.rotation.x = Math.PI / 2;
clockCase.position.set(1.15, hutchH + 0.26, -0.22);
hutchGroup.add(clockCase);

const clockFace = new THREE.Mesh(
  new THREE.CircleGeometry(0.185, 24),
  new THREE.MeshBasicMaterial({ map: createClockFaceTexture() })
);
clockFace.position.set(1.15, hutchH + 0.26, -0.155);
hutchGroup.add(clockFace);

for (let i = 0; i < 4; i++) {
  const book = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.1, 0.54),
    i % 2 === 0 ? whiteMat : new THREE.MeshStandardMaterial({ color: 0xd6d9de })
  );
  book.position.set(-2.25, 1.12 + i * 0.11, -0.04);
  book.castShadow = true;
  hutchGroup.add(book);
}

[1.12, 1.56].forEach((x) => {
  const spk = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.34), whiteMat);
  spk.position.set(x, 1.31, -0.04);
  hutchGroup.add(spk);
});

// Monitor com relógio dinâmico
const clockCanvas = document.createElement("canvas");
clockCanvas.width = 640;
clockCanvas.height = 360;
const clockCtx = clockCanvas.getContext("2d");
const clockTex = new THREE.CanvasTexture(clockCanvas);
clockTex.colorSpace = THREE.SRGBColorSpace;

let lastTimeStr = "";
function updateMonitorClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const str = `${hh}:${mm}`;
  if (str === lastTimeStr) return;
  lastTimeStr = str;

  clockCtx.fillStyle = "#111318";
  clockCtx.fillRect(0, 0, 640, 360);
  clockCtx.fillStyle = "#f8fafc";
  clockCtx.font = "700 132px system-ui, -apple-system, sans-serif";
  clockCtx.textAlign = "center";
  clockCtx.textBaseline = "middle";
  clockCtx.fillText(str, 320, 184);
  clockTex.needsUpdate = true;
}
updateMonitorClock();

const pcGroup = new THREE.Group();
pcGroup.position.set(2.35, DESK_TOP_Y + TOP_T / 2, -1.18);
pcGroup.rotation.y = -0.14;
deskGroup.add(pcGroup);

const standFoot = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.05, 0.48), metalWhiteMat);
standFoot.position.set(0, 0.025, 0.14);
pcGroup.add(standFoot);

const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.56, 0.11), metalWhiteMat);
standNeck.position.set(0, 0.29, -0.06);
pcGroup.add(standNeck);

const monitorBody = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.24, 0.09), whiteMat);
monitorBody.position.set(0, 1.06, 0.04);
monitorBody.castShadow = true;
addOutline(monitorBody, 1.02);
pcGroup.add(monitorBody);

const monitorScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(2.02, 1.12),
  new THREE.MeshBasicMaterial({ map: clockTex })
);
monitorScreen.position.set(0, 1.06, 0.092);
pcGroup.add(monitorScreen);

const keyboard = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.42), whiteMat);
keyboard.position.set(0.15, 0.025, 0.78);
addOutline(keyboard, 1.02);
pcGroup.add(keyboard);

const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.28), whiteMat);
mouse.position.set(1.22, 0.035, 0.78);
addOutline(mouse, 1.03);
pcGroup.add(mouse);

// Props
const mugGroup = new THREE.Group();
mugGroup.position.set(-2.95, DESK_TOP_Y + TOP_T / 2, 0.08);
deskGroup.add(mugGroup);

const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.42, 24), whiteMat);
mugBody.position.y = 0.21;
mugBody.castShadow = true;
addOutline(mugBody, 1.03);
mugGroup.add(mugBody);

const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 20), new THREE.MeshBasicMaterial({ color: 0x3b2314 }));
coffee.position.y = 0.415;
mugGroup.add(coffee);

const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 12, 24, Math.PI), whiteMat);
handle.rotation.z = -Math.PI / 2;
handle.position.set(0.21, 0.22, 0);
mugGroup.add(handle);

const steamPuffs = [];
for (let i = 0; i < 3; i++) {
  const puff = new THREE.Mesh(
    new THREE.SphereGeometry(0.055 + i * 0.015, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.16 })
  );
  puff.position.set(0, 0.55 + i * 0.18, 0);
  mugGroup.add(puff);
  steamPuffs.push({ mesh: puff, phase: i * 1.4 });
}

const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.48, 20), terracottaMat);
vase.position.set(3.55, DESK_TOP_Y + TOP_T / 2 + 0.24, -1.25);
vase.castShadow = true;
addOutline(vase, 1.03);
deskGroup.add(vase);

const plantGroup = new THREE.Group();
plantGroup.position.set(-3.78, DESK_TOP_Y + TOP_T / 2, -0.32);
deskGroup.add(plantGroup);
const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.4, 20), terracottaMat);
pot.position.y = 0.2;
addOutline(pot, 1.03);
plantGroup.add(pot);
[
  [0, 0.54, 0, 0.22],
  [-0.13, 0.47, 0.07, 0.16],
  [0.13, 0.49, -0.06, 0.17]
].forEach(([lx, ly, lz, r]) => {
  const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), makeToonMat(0x2f6f4e));
  leaf.position.set(lx, ly, lz);
  addOutline(leaf, 1.04);
  plantGroup.add(leaf);
});

const lampGroup = new THREE.Group();
lampGroup.position.set(-3.26, DESK_TOP_Y + TOP_T / 2, -1.25);
deskGroup.add(lampGroup);

const lampMatSmooth = new THREE.MeshStandardMaterial({
  color: 0x2b303a,
  roughness: 0.42,
  metalness: 0.35,
  side: THREE.DoubleSide
});

const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 36), lampMatSmooth);
lampBase.position.y = 0.04;
lampBase.castShadow = true;
lampGroup.add(lampBase);

const baseSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 24), lampMatSmooth);
baseSocket.position.y = 0.1;
lampGroup.add(baseSocket);

const startArm = new THREE.Vector3(0, 0.12, 0);
const jointPos = new THREE.Vector3(0.24, 0.88, 0.12);
const armVec = new THREE.Vector3().subVectors(jointPos, startArm);
const armLen = armVec.length();

const lampArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, armLen, 24), metalMat);
lampArm1.position.copy(startArm).addScaledVector(armVec, 0.5);
lampArm1.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), armVec.clone().normalize());
lampArm1.castShadow = true;
lampGroup.add(lampArm1);

const lampJoint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 24), lampMatSmooth);
lampJoint.position.copy(jointPos);
lampGroup.add(lampJoint);

const headPivot = new THREE.Group();
headPivot.position.copy(jointPos);
headPivot.rotation.set(0.26, 0.3, -0.72);
lampGroup.add(headPivot);

const shadePoints = [
  new THREE.Vector2(0.05, 0.0),
  new THREE.Vector2(0.1, -0.04),
  new THREE.Vector2(0.24, -0.28),
  new THREE.Vector2(0.21, -0.3),
  new THREE.Vector2(0.085, -0.07),
  new THREE.Vector2(0.04, -0.02)
];
const lampHead = new THREE.Mesh(new THREE.LatheGeometry(shadePoints, 36), lampMatSmooth);
lampHead.position.set(0.15, 0.06, 0);
lampHead.rotation.z = -0.34;
lampHead.castShadow = true;
headPivot.add(lampHead);

// Varal
const lineGroup = new THREE.Group();
lineGroup.position.set(-0.25, 6.18, -1.95);
deskSceneGroup.add(lineGroup);

const poleMat = makeToonMat(0x2d323b);
[-2.85, 2.85].forEach((x) => {
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 18), poleMat);
  foot.position.set(x, -1.55, 0);
  foot.castShadow = true;
  lineGroup.add(foot);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.45, 18), poleMat);
  pole.position.set(x, -0.35, 0);
  pole.castShadow = true;
  addOutline(pole, 1.06);
  lineGroup.add(pole);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), brassMat);
  cap.position.set(x, 0.9, 0);
  lineGroup.add(cap);
});

const wireMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

[0.56, -0.82].forEach((yBase, rowIdx) => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.85, yBase, 0),
    new THREE.Vector3(-1.4, yBase - 0.14, 0.07),
    new THREE.Vector3(0, yBase - 0.2, 0.1),
    new THREE.Vector3(1.4, yBase - 0.14, 0.07),
    new THREE.Vector3(2.85, yBase, 0)
  ]);
  lineGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.018, 8, false), wireMat));
  if (rowIdx === 1) {
    for (let i = 1; i <= 6; i++) {
      const pt = curve.getPoint(i / 7);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), bulbMat);
      bulb.position.set(pt.x, pt.y - 0.09, pt.z + 0.03);
      lineGroup.add(bulb);
    }
  }
});

// Impressora + OLED + LED
const printerGroup = new THREE.Group();
printerGroup.position.set(-1.18, DESK_TOP_Y + TOP_T / 2 + 0.02, -0.45);
printerGroup.scale.setScalar(0.72);
deskSceneGroup.add(printerGroup);

const base = makeExtrude(2.96, 2.16, 0.2, 0.16, 0.03, darkMat);
base.position.y = 0.06;
printerGroup.add(base);

const body = makeExtrude(2.76, 1.94, 0.54, 0.18, 0.04, shellMat);
body.position.y = 0.28;
printerGroup.add(body);

const deck = makeExtrude(2.48, 1.66, 0.24, 0.15, 0.03, shellMat);
deck.position.set(0, 0.84, -0.05);
printerGroup.add(deck);

const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.075, 0.08), accentMat);
frontStrip.position.set(0, 0.72, 0.98);
printerGroup.add(frontStrip);

const tray = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.055, 0.58), darkMat);
tray.position.set(0.18, 1.09, 0.36);
tray.rotation.x = 0.25;
printerGroup.add(tray);

const statusLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), statusLedMat);
statusLed.position.set(0.96, 0.72, 1.03);
printerGroup.add(statusLed);

const oledCanvas = document.createElement("canvas");
oledCanvas.width = 512;
oledCanvas.height = 256;
const oledCtx = oledCanvas.getContext("2d");
const oledTex = new THREE.CanvasTexture(oledCanvas);
oledTex.colorSpace = THREE.SRGBColorSpace;

let lastOledKey = "";
let oledFlashUntil = 0;
let lastPrintedLabel = "";

function drawOled(statusText, queueCount, category = "comentario", pulse = 0) {
  const pulseBucket = statusText === "PRINTING" ? Math.floor(pulse * 3) : 0;
  const isFlashing = performance.now() < oledFlashUntil ? 1 : 0;
  const key = `${statusText}|${queueCount}|${category}|${pulseBucket}|${isFlashing}|${lastPrintedLabel}`;
  if (key === lastOledKey) return;
  lastOledKey = key;

  const cfg = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.comentario;
  oledCtx.fillStyle = isFlashing ? "#172554" : "#061021";
  oledCtx.fillRect(0, 0, 512, 256);
  oledCtx.strokeStyle = isFlashing ? "#fde68a" : cfg.borderColor;
  oledCtx.lineWidth = 8;
  oledCtx.strokeRect(12, 12, 488, 232);

  oledCtx.fillStyle = "#e0f2fe";
  oledCtx.font = "800 44px sans-serif";
  oledCtx.textAlign = "center";
  oledCtx.fillText(statusText, 256, 106);

  oledCtx.fillStyle = "#fde68a";
  oledCtx.font = "700 22px sans-serif";
  oledCtx.fillText(`${cfg.label.toUpperCase()} • ${lastPrintedLabel || "@live"}`, 256, 152);

  oledCtx.fillStyle = "#f8fafc";
  oledCtx.font = "700 22px monospace";
  oledCtx.fillText(`FILA ${queueCount}`, 256, 198);
  oledTex.needsUpdate = true;
}

const oledGroup = new THREE.Group();
oledGroup.position.set(-0.92, 1.28, 0.72);
oledGroup.rotation.set(-0.34, 0.22, 0);
printerGroup.add(oledGroup);

const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.58, 0.08), metalMat);
oledGroup.add(bezel);

const oledScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(0.9, 0.46),
  new THREE.MeshBasicMaterial({ map: oledTex, side: THREE.DoubleSide })
);
oledScreen.position.z = 0.055;
oledGroup.add(oledScreen);

// --- GRUPO MODO FEED 3D (FOLHA CONTÍNUA PERFURADA + ROLOS) ---
const feedSceneGroup = new THREE.Group();
feedSceneGroup.position.set(0, 2.2, -1.2);
scene.add(feedSceneGroup);

const railMat = new THREE.MeshStandardMaterial({ color: 0x262932, metalness: 0.55, roughness: 0.35 });
[-2.05, 2.05].forEach((x) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 8.8, 0.36), railMat);
  rail.position.set(x, 0, -0.14);
  feedSceneGroup.add(rail);
});

const headBar = new THREE.Mesh(
  new THREE.BoxGeometry(4.5, 0.55, 0.65),
  new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.4 })
);
headBar.position.set(0, 2.75, 0.25);
feedSceneGroup.add(headBar);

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
  ctx.strokeStyle = "rgba(15,23,42,0.12)";
  ctx.setLineDash([8, 8]);
  for (let y = 256; y < 1024; y += 256) {
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.lineTo(470, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const feedPaperTex = createFeedPaperTexture();
const feedPaper = new THREE.Mesh(
  new THREE.PlaneGeometry(3.85, 8.6),
  new THREE.MeshBasicMaterial({ map: feedPaperTex })
);
feedPaper.position.set(0, 0, -0.02);
feedSceneGroup.add(feedPaper);

const feedCardsGroup = new THREE.Group();
feedSceneGroup.add(feedCardsGroup);
const feedCards = [];

function createFeedCardMesh(items) {
  const lead = items[0];
  const cfg = CATEGORY_CONFIG[lead.category] || CATEGORY_CONFIG.comentario;
  const isLegend = lead.category === "lendaria";
  const isStrip = items.length > 1;

  const w = isLegend ? 3.35 : isStrip ? 3.25 : 1.56;
  const h = isLegend ? 2.25 : 1.85;

  const c = document.createElement("canvas");
  c.width = Math.round(w * 180);
  c.height = Math.round(h * 180);
  const ctx = c.getContext("2d");

  ctx.fillStyle = isLegend ? "#181512" : cfg.frameColor;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = isLegend ? "#facc15" : cfg.borderColor;
  ctx.lineWidth = isLegend ? 16 : 8;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.fillStyle = isLegend ? "#facc15" : "#111827";
  ctx.font = "800 34px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(isLegend ? "★ LEGENDARY" : cfg.label.toUpperCase(), c.width / 2, 58);

  ctx.fillStyle = isLegend ? "#fef3c7" : "#1f2937";
  ctx.font = "700 30px sans-serif";
  const txt = isStrip ? `TIRA (${items.length})` : lead.handle;
  ctx.fillText(txt, c.width / 2, c.height * 0.62);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  mesh.userData.height = h;
  return mesh;
}

function pushToFeed(items) {
  const card = createFeedCardMesh(items);
  card.position.set(0, 2.35, 0.04);
  feedCardsGroup.add(card);
  feedCards.unshift(card);

  while (feedCards.length > 6) {
    const old = feedCards.pop();
    feedCardsGroup.remove(old);
    old.material?.map?.dispose();
    old.material?.dispose();
  }
}

// --- PARTÍCULAS DE DESTAQUE ---
const burstParticles = [];
function spawnCategoryParticles(origin, count, colorHex) {
  if (!count) return;
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
    );
    p.position.copy(origin);
    scene.add(p);
    burstParticles.push({
      mesh: p,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 2.4,
        Math.random() * 2.2 + 0.5,
        (Math.random() - 0.5) * 1.4
      ),
      life: 1.0
    });
  }
}

// --- FILA COM PRIORIDADE, PROMOÇÃO, COOLDOWN E TIRA 4 ROSTOS ---
const MAX_QUEUE = 60;
const queue = [];
const hungPhotos = [];
const avatarImgCache = new Map();
const commentCooldownByUser = new Map();
let nextSlotIndex = 0;
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;
let isPortraitMode = false;
let activeCategory = "comentario";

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

  const item = {
    handle: normHandle,
    category,
    coins: Number(rawEvent.coins || 0),
    avatarImg: rawEvent.avatarImg || null
  };

  if (category !== "comentario") {
    const existingIdx = queue.findIndex((q) => q.handle === normHandle && q.category === "comentario");
    if (existingIdx !== -1) queue.splice(existingIdx, 1);
  }

  if (queue.length >= MAX_QUEUE) queue.shift();

  if (cfg.priority === 1) {
    queue.push(item);
  } else {
    let insertAt = queue.findIndex((q) => CATEGORY_CONFIG[q.category].priority < cfg.priority);
    if (insertAt === -1) insertAt = queue.length;
    queue.splice(insertAt, 0, item);
  }
  showTicker(`${normHandle} entrou na fila (${cfg.label})`);
  return true;
}

function popBatchForPrint() {
  if (queue.length === 0) return [];
  const head = queue[0];
  if (head.category === "comentario" && queue.length >= 8) {
    const strip = [];
    while (strip.length < 4 && queue.length > 0 && queue[0].category === "comentario") {
      strip.push(queue.shift());
    }
    return strip;
  }
  return [queue.shift()];
}

function loadAvatarImage(dataUrl) {
  if (!dataUrl) return Promise.resolve(null);
  if (avatarImgCache.has(dataUrl)) return Promise.resolve(avatarImgCache.get(dataUrl));
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      avatarImgCache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function getOledStatus() {
  if (isPaused) return "PAUSED";
  if (isPrinting) return "PRINTING";
  return "ONLINE";
}

function updateHud() {
  if (counterEl) counterEl.textContent = `${totalPrinted} FOTOS`;
  if (queuePillEl) {
    queuePillEl.textContent = `Fila: ${queue.length}`;
    queuePillEl.classList.toggle("is-busy", isPrinting || queue.length > 0);
  }
  syncHudSpacing();
  drawOled(getOledStatus(), queue.length, activeCategory, 0);
}

function makePolaroidCanvasTexture(items, revealLines = 1) {
  const isStrip = items.length > 1;
  const first = items[0];
  const cfg = CATEGORY_CONFIG[first.category] || CATEGORY_CONFIG.comentario;

  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 410;
  const ctx = c.getContext("2d");

  ctx.fillStyle = cfg.frameColor;
  ctx.fillRect(0, 0, 320, 410);
  ctx.strokeStyle = cfg.borderColor;
  ctx.lineWidth = first.category === "comentario" ? 4 : 10;
  ctx.strokeRect(4, 4, 312, 402);

  const padX = 22;
  const padTop = 22;
  const photoSize = 276;
  ctx.fillStyle = "#151820";
  ctx.fillRect(padX, padTop, photoSize, photoSize);

  const drawnHeight = Math.max(1, Math.floor(photoSize * revealLines));
  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, padTop, photoSize, drawnHeight);
  ctx.clip();
  if (cfg.grayscale) ctx.filter = "grayscale(100%) contrast(1.12)";

  if (!isStrip) {
    if (first.avatarImg) {
      ctx.drawImage(first.avatarImg, padX, padTop, photoSize, photoSize);
    } else {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "700 40px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("LIVE", 160, 160);
    }
  } else {
    const cell = photoSize / 2;
    items.slice(0, 4).forEach((it, idx) => {
      const gx = padX + (idx % 2) * cell;
      const gy = padTop + Math.floor(idx / 2) * cell;
      if (it.avatarImg) {
        ctx.drawImage(it.avatarImg, gx, gy, cell, cell);
      } else {
        ctx.fillStyle = "#334155";
        ctx.fillRect(gx, gy, cell, cell);
      }
    });
  }
  ctx.restore();

  if (revealLines < 1) {
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillRect(padX, padTop + drawnHeight - 3, photoSize, 3);
  }

  const label = isStrip ? `TIRA (${items.length})` : first.handle;
  ctx.fillStyle = "#1f232b";
  const fontSize = label.length <= 9 ? 30 : label.length <= 13 ? 25 : 22;
  ctx.font = `700 ${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.length > 15 ? `${label.slice(0, 14)}…` : label, 160, 354);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getSlotPosition(slotIndex) {
  const row = slotIndex < 4 ? 0 : 1;
  const col = slotIndex % 4;
  const spreadX = isPortraitMode ? 0.96 : 1.42;
  const startX = isPortraitMode ? -1.44 : -2.38;
  const baseY = isPortraitMode ? 6.31 : 6.25;
  const rowStepY = isPortraitMode ? 1.34 : 1.38;
  return new THREE.Vector3(
    startX + col * spreadX,
    row === 0 ? baseY : baseY - rowStepY,
    row === 0 ? -1.68 : -1.58
  );
}

function reflowHungPhotos() {
  for (const p of hungPhotos) {
    const cfg = CATEGORY_CONFIG[p.category] || CATEGORY_CONFIG.comentario;
    p.mesh.position.copy(getSlotPosition(p.slotIndex));
    p.mesh.scale.setScalar((isPortraitMode ? 0.92 : 0.96) * (cfg.scale / 0.96));
  }
}

function spawnPhotoOnLine(items, targetPos) {
  const first = items[0];
  const cfg = CATEGORY_CONFIG[first.category] || CATEGORY_CONFIG.comentario;
  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.06, 0.032),
    new THREE.MeshBasicMaterial({ map: makePolaroidCanvasTexture(items, 1) })
  );
  addOutline(card, 1.018);

  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.09), brassMat);
  clip.position.set(0, 0.57, 0.015);
  card.add(clip);

  const slotIndex = nextSlotIndex;
  nextSlotIndex = (nextSlotIndex + 1) % 8;

  const existingIdx = hungPhotos.findIndex((p) => p.slotIndex === slotIndex);
  if (existingIdx !== -1) {
    const old = hungPhotos[existingIdx];
    deskSceneGroup.remove(old.mesh);
    old.mesh.material?.map?.dispose();
    old.mesh.material?.dispose();
    hungPhotos.splice(existingIdx, 1);
  }

  const baseTilt = ((slotIndex % 3) - 1) * 0.025;
  card.position.copy(targetPos);
  card.scale.setScalar((isPortraitMode ? 0.92 : 0.96) * (cfg.scale / 0.96));
  card.rotation.z = baseTilt;
  deskSceneGroup.add(card);

  lastPrintedLabel = items.length > 1 ? `TIRA ${items.length}` : first.handle;
  spawnCategoryParticles(targetPos, cfg.particles, cfg.borderColor);

  hungPhotos.push({
    mesh: card,
    slotIndex,
    category: first.category,
    baseTilt,
    phase: Math.random() * Math.PI * 2,
    swingAmp: 0.14,
    spawnTime: performance.now(),
    highlightUntil: performance.now() + cfg.highlightMs
  });
}

function processQueue() {
  if (isPaused || isPrinting || queue.length === 0) {
    updateHud();
    return;
  }
  isPrinting = true;
  oledFlashUntil = performance.now() + 260;

  const batch = popBatchForPrint();
  const lead = batch[0];
  activeCategory = lead.category;
  const cfg = CATEGORY_CONFIG[activeCategory] || CATEGORY_CONFIG.comentario;
  updateHud();

  const isTurbo = queue.length >= 12;
  const ejectDuration = viewMode === "feed" ? 550 : activeCategory === "lendaria" ? 1750 : isTurbo ? 680 : 1150;
  ambientAudio.playCategorySound(cfg.soundPreset, ejectDuration);

  if (viewMode === "feed") {
    setTimeout(() => {
      totalPrinted += batch.length;
      pushToFeed(batch);
      isPrinting = false;
      updateHud();
      processQueue();
    }, ejectDuration);
    return;
  }

  const targetSlotPos = getSlotPosition(nextSlotIndex);
  const settleDuration = 260;
  const flyDuration = activeCategory === "lendaria" ? 1150 : isTurbo ? 460 : 820;

  const pScale = printerGroup.scale.x;
  const baseX = printerGroup.position.x + 0.16 * pScale;
  const baseZ = printerGroup.position.z + 0.52 * pScale;
  const startY = printerGroup.position.y + 0.62 * pScale;
  const endY = printerGroup.position.y + 1.54 * pScale;

  const sheetMat = new THREE.MeshBasicMaterial({ map: makePolaroidCanvasTexture(batch, 0.08) });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.06, 0.024), sheetMat);
  sheet.scale.setScalar(pScale);
  sheet.position.set(baseX, startY, baseZ);
  deskSceneGroup.add(sheet);

  const start = performance.now();
  let lastBucket = -1;

  function ejectStep(now) {
    const p = Math.min((now - start) / ejectDuration, 1);
    const ease = 1 - Math.pow(1 - p, 2.1);
    const bucket = Math.floor(p * 16);
    if (bucket !== lastBucket) {
      lastBucket = bucket;
      const oldMap = sheetMat.map;
      sheetMat.map = makePolaroidCanvasTexture(batch, Math.max(0.08, p));
      sheetMat.needsUpdate = true;
      oldMap?.dispose();
    }
    sheet.position.set(baseX, THREE.MathUtils.lerp(startY, endY, ease), baseZ);
    if (p < 1) return requestAnimationFrame(ejectStep);

    const settleStart = performance.now();
    const waitPos = sheet.position.clone();
    function settleStep(tNow) {
      const s = Math.min((tNow - settleStart) / settleDuration, 1);
      sheet.position.y = waitPos.y + Math.sin(s * Math.PI) * 0.03 * pScale;
      if (s < 1) return requestAnimationFrame(settleStep);

      const flyStart = performance.now();
      const liftPos = sheet.position.clone();
      const clearTarget = targetSlotPos.clone().add(new THREE.Vector3(0, 0, 0.32));
      function flyStep(fNow) {
        const f = Math.min((fNow - flyStart) / flyDuration, 1);
        const smooth = f * f * (3 - 2 * f);
        sheet.position.lerpVectors(liftPos, clearTarget, smooth);
        sheet.position.y += Math.sin(f * Math.PI) * 0.32;
        sheet.scale.setScalar(THREE.MathUtils.lerp(pScale, (isPortraitMode ? 0.92 : 0.96) * (cfg.scale / 0.96), smooth));
        if (f < 1) return requestAnimationFrame(flyStep);
        deskSceneGroup.remove(sheet);
        sheet.material?.map?.dispose();
        sheet.material?.dispose();
        totalPrinted += batch.length;
        spawnPhotoOnLine(batch, targetSlotPos);
        isPrinting = false;
        updateHud();
        processQueue();
      }
      requestAnimationFrame(flyStep);
    }
    requestAnimationFrame(settleStep);
  }
  requestAnimationFrame(ejectStep);
}

// --- CLIQUE PARA ABRIR/FECHAR GAVETAS ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
renderer.domElement.addEventListener("pointerdown", (ev) => {
  if (viewMode !== "desk") return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(drawers.map((d) => d.children[0]), false);
  if (hits.length > 0) {
    const drawer = hits[0].object.parent;
    drawer.userData.open = !drawer.userData.open;
    drawer.userData.targetOffset = drawer.userData.open ? 0.52 : 0;
  }
});

// --- CÂMERA E LAYOUT RESPONSIVO ---
const heroBounds = new THREE.Box3(
  new THREE.Vector3(-4.2, 0.5, -3.2),
  new THREE.Vector3(4.2, 6.2, 1.2)
);
const heroCenter = new THREE.Vector3();
const heroSize = new THREE.Vector3();
heroBounds.getCenter(heroCenter);
heroBounds.getSize(heroSize);

let userInteracted = false;
controls.addEventListener("start", () => {
  userInteracted = true;
});

const _rendererSize = new THREE.Vector2();
let lastLayoutMode = "";
const baseCamPos = new THREE.Vector3();

function applyPortraitLayout(portrait) {
  if (portrait) {
    lineGroup.position.set(-0.25, 6.18, -1.88);
    lineGroup.scale.set(0.84, 0.94, 1);
    printerGroup.position.set(-0.35, DESK_TOP_Y + TOP_T / 2 + 0.02, -0.35);
    printerGroup.scale.setScalar(0.88);
    deskGroup.position.set(-0.25, 0, 0);
    deskGroup.scale.set(0.82, 1, 0.96);
    wallFrameGroup.position.set(3.25, 5.95, -6.62);
    wallFrameGroup.scale.setScalar(0.65);
  } else {
    lineGroup.position.set(-0.25, 6.18, -1.95);
    lineGroup.scale.set(1, 1, 1);
    printerGroup.position.set(-1.18, DESK_TOP_Y + TOP_T / 2 + 0.02, -0.45);
    printerGroup.scale.setScalar(0.72);
    deskGroup.position.set(0, 0, 0);
    deskGroup.scale.set(1, 1, 1);
    wallFrameGroup.position.set(5.45, 5.95, -6.62);
    wallFrameGroup.scale.setScalar(0.92);
  }
  reflowHungPhotos();
}

function syncViewMode(forceCam = false) {
  const isFeed = viewMode === "feed";
  deskSceneGroup.visible = !isFeed;
  feedSceneGroup.visible = isFeed;
  viewModeBtn.textContent = isFeed ? "Mesa" : "Feed 3D";
  if (forceCam) userInteracted = false;
  applyResponsiveCamera(forceCam);
}

function applyResponsiveCamera(force = false) {
  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  const aspect = width / height;

  isPortraitMode = aspect < 0.85;
  const modeKey = `${viewMode}:${isPortraitMode ? "portrait" : "landscape"}`;
  if (modeKey !== lastLayoutMode) {
    lastLayoutMode = modeKey;
    applyPortraitLayout(isPortraitMode);
  }

  syncHudSpacing();
  camera.aspect = aspect;
  camera.fov = viewMode === "feed" ? (isPortraitMode ? 48 : 42) : isPortraitMode ? 48 : aspect < 1.15 ? 44 : 38;
  camera.updateProjectionMatrix();

  const maxDpr = width < 500 ? 1.5 : 2;
  const targetDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  if (renderer.getPixelRatio() !== targetDpr) renderer.setPixelRatio(targetDpr);
  renderer.getSize(_rendererSize);
  if (_rendererSize.x !== width || _rendererSize.y !== height) renderer.setSize(width, height, false);

  if (userInteracted && !force) return;

  if (viewMode === "feed") {
    controls.target.set(0, 2.2, -1.2);
    baseCamPos.set(0, 2.35, isPortraitMode ? 10.6 : 8.6);
    camera.position.copy(baseCamPos);
    controls.update();
    return;
  }

  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

  if (isPortraitMode) {
    const distV = 2.3 / Math.tan(vFov / 2);
    const distH = 2.7 / Math.tan(hFov / 2);
    const distance = THREE.MathUtils.clamp(Math.max(distV, distH) + 0.6, 5.8, 16.0);
    controls.target.set(-0.25, 3.35, -1.1);
    baseCamPos.set(-0.25, 3.65, distance);
    camera.position.copy(baseCamPos);
    controls.update();
    return;
  }

  const padding = 1.08;
  const distV = (heroSize.y * 0.5 * padding) / Math.tan(vFov / 2);
  const distH = (heroSize.x * 0.5 * padding) / Math.tan(hFov / 2);
  const distance = THREE.MathUtils.clamp(Math.max(distV, distH) + heroSize.z * 0.3, 6.0, 26.0);
  const targetY = heroCenter.y + 0.15;
  controls.target.set(heroCenter.x - 0.25, targetY, -1.35);
  baseCamPos.set(heroCenter.x - 0.12, targetY + 0.65, distance);
  camera.position.copy(baseCamPos);
  controls.update();
}

syncViewMode(true);

viewModeBtn.addEventListener("click", () => {
  viewMode = viewMode === "feed" ? "desk" : "feed";
  syncViewMode(true);
});

let resizeTimer = null;
function handleViewportChange() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => applyResponsiveCamera(false), 120);
}
window.addEventListener("resize", handleViewportChange);
window.addEventListener("orientationchange", () => {
  userInteracted = false;
  setTimeout(() => applyResponsiveCamera(true), 180);
});

// --- CONEXÃO WEBSOCKET COM O SERVER.JS DO LAB ---
const LAB_WS_URL = urlParams.get("ws") || "ws://localhost:3001";
let labSocket = null;
let reconnectTimer = null;

function connectLabServer() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  try {
    if (labSocket && (labSocket.readyState === WebSocket.OPEN || labSocket.readyState === WebSocket.CONNECTING)) return;
    labSocket = new WebSocket(LAB_WS_URL);
  } catch {
    reconnectTimer = setTimeout(connectLabServer, 3000);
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
      if (msg.type === "SET_WALL_FRAME") {
        setWallFrameImage(msg.url || "");
      }
      if (msg.type === "SET_PAUSED") {
        isPaused = Boolean(msg.paused);
        pauseBtn?.classList.toggle("is-paused", isPaused);
        updateHud();
        if (!isPaused) processQueue();
      }
      if (msg.type === "CLEAR_QUEUE") {
        queue.length = 0;
        updateHud();
      }
      if (msg.type === "LIVE_PRINTER_EVENT") {
        const avatarImg = await loadAvatarImage(msg.avatarUrl);
        enqueueEvent({
          handle: msg.username || "@viewer",
          category: msg.category,
          coins: Number(msg.coins || 0),
          isGift: Boolean(msg.isGift || Number(msg.coins || 0) > 0),
          avatarImg
        });
        updateHud();
        processQueue();
      }
    } catch {}
  });
  labSocket.addEventListener("close", () => {
    if (statusLineEl) {
      statusLineEl.textContent = "WS desconectado — tentando reconectar...";
      statusLineEl.classList.remove("is-ok");
    }
    reconnectTimer = setTimeout(connectLabServer, 3000);
  });
}

// --- EVENTOS DO HUD ---
let hudHidden = false;
function setHudHidden(hidden) {
  hudHidden = Boolean(hidden);
  document.body.classList.toggle("hud-hidden", hudHidden);
  hudToggleBtn.textContent = hudHidden ? "🙈" : "👁";
  [counterEl, queuePillEl, drawerEl, drawerToggleBtn, restorePillEl, tickerBanner].forEach((el) => {
    if (!el) return;
    el.style.visibility = hudHidden ? "hidden" : "";
    el.style.pointerEvents = hudHidden ? "none" : "";
  });
}

drawerToggleBtn?.addEventListener("click", () => {
  const closed = drawerEl?.classList.toggle("is-closed");
  drawerToggleBtn.classList.toggle("is-open", !closed);
});
closeDrawerBtn?.addEventListener("click", () => {
  drawerEl?.classList.add("is-closed");
  drawerToggleBtn?.classList.remove("is-open");
});
hideDrawerBtn?.addEventListener("click", () => {
  drawerEl?.classList.add("is-hidden-permanently");
  restorePillEl?.classList.add("is-visible");
  syncHudSpacing();
});
restorePillEl?.addEventListener("click", () => {
  drawerEl?.classList.remove("is-hidden-permanently", "is-closed");
  restorePillEl?.classList.remove("is-visible");
  drawerToggleBtn?.classList.add("is-open");
});
pauseBtn?.addEventListener("click", () => {
  isPaused = !isPaused;
  pauseBtn.classList.toggle("is-paused", isPaused);
  if (labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "SET_PAUSED", paused: isPaused }));
  }
  updateHud();
  if (!isPaused) processQueue();
});
hudToggleBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  setHudHidden(!hudHidden);
});
applyHandleBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  const handle = raw ? `@${raw}` : "";
  if (statusLineEl) {
    statusLineEl.textContent = handle ? `Conectando em ${handle}` : "Aguardando @ da live";
    statusLineEl.classList.toggle("is-ok", Boolean(handle));
  }
  if (raw && labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "SET_TARGET_USER", username: raw }));
  }
});

let testCounter = 1;
const testPresets = [
  { handle: "viewer_chat", coins: 0, isGift: false },
  { handle: "rosa_live", coins: 5, isGift: true },
  { handle: "vip_silver", coins: 50, isGift: true },
  { handle: "rei_gold", coins: 350, isGift: true },
  { handle: "mito_1k", coins: 1500, isGift: true }
];
testPrintBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim().replace(/^@+/, "");
  const preset = testPresets[(testCounter++ - 1) % testPresets.length];
  enqueueEvent({
    handle: raw || preset.handle,
    coins: preset.coins,
    isGift: preset.isGift,
    avatarImg: null
  });
  updateHud();
  processQueue();
});

clearQueueBtn?.addEventListener("click", () => {
  queue.length = 0;
  if (labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "CLEAR_QUEUE" }));
  }
  updateHud();
});

updateHud();
connectLabServer();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const now = performance.now();

  updateMonitorClock();

  for (const d of drawers) {
    const desiredZ = cabZ + d.userData.targetOffset;
    d.position.z += (desiredZ - d.position.z) * 0.14;
  }

  if (isPrinting) {
    drawOled("PRINTING", queue.length, activeCategory, t);
    statusLedMat.color.setHex(Math.floor(t * 6) % 2 === 0 ? 0xf59e0b : 0x78350f);
  } else {
    statusLedMat.color.setHex(isPaused ? 0xef4444 : 0x4ade80);
  }

  const posAttr = rainGeo.getAttribute("position");
  for (let i = 0; i < rainCount; i++) {
    let y = posAttr.getY(i) - 0.032;
    if (y < -0.75) y = 0.75;
    posAttr.setY(i, y);
  }
  posAttr.needsUpdate = true;

  for (const item of hungPhotos) {
    const ageSec = (now - item.spawnTime) / 1000;
    const decay = Math.exp(-ageSec * 1.4);
    const isHighlighted = now < item.highlightUntil;
    const swing = Math.sin(t * (isHighlighted ? 9 : 6.5) + item.phase) * (isHighlighted ? 0.12 : item.swingAmp * decay);
    item.mesh.rotation.z = item.baseTilt + swing + Math.sin(t * 1.6 + item.phase) * 0.03;
  }

  for (let i = burstParticles.length - 1; i >= 0; i--) {
    const p = burstParticles[i];
    p.life -= dt * 0.9;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.vel.y -= dt * 2.2;
    p.mesh.material.opacity = Math.max(0, p.life);
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
      burstParticles.splice(i, 1);
    }
  }

  for (const puff of steamPuffs) {
    const cycle = (t * 0.28 + puff.phase) % 1;
    puff.mesh.position.y = 0.52 + cycle * 0.65;
    puff.mesh.position.x = Math.sin(t * 1.5 + puff.phase) * 0.06;
    puff.mesh.material.opacity = Math.sin(cycle * Math.PI) * 0.16;
  }

  if (viewMode === "feed") {
    feedPaperTex.offset.y -= dt * (isPrinting ? 0.55 : 0.08);
    let yCursor = 2.05;
    for (let i = 0; i < feedCards.length; i++) {
      const m = feedCards[i];
      const h = m.userData.height || 1.85;
      m.position.y += (yCursor - m.position.y) * 0.14;
      yCursor -= h + 0.24;
    }
  } else if (!userInteracted && baseCamPos.lengthSq() > 0) {
    camera.position.x = baseCamPos.x + Math.sin(t * 0.35) * 0.14;
    camera.position.y = baseCamPos.y + Math.cos(t * 0.28) * 0.06;
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();
