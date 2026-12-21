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

// Garante que não sobra faixa/vazamento no rodapé da viewport
document.documentElement.style.background = "#222430";
document.body.style.margin = "0";
document.body.style.padding = "0";
document.body.style.overflow = "hidden";
document.body.style.background = "#222430";
if (container) {
  container.style.position = "fixed";
  container.style.inset = "0";
  container.style.width = "100vw";
  container.style.height = "100dvh";
  container.style.background = "#222430";
}

// --- CONTROLES DO TOPO (OLHO + MÚSICA SEM SOBREPOR) ---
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
if (existingHudToggleBtn) {
  existingHudToggleBtn.style.display = "none";
}
topControlsBar.appendChild(hudToggleBtn);

// --- TRILHA CALMA SEGURA (LO-FI CHUVA + PIANO SUAVE) + SOM DE IMPRESSORA ---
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

  function playPrinterCycle(durationMs = 1150) {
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

    const pulses = 6;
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

    const clickT = now + totalSec * 0.94;
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = "sine";
    clickOsc.frequency.setValueAtTime(740, clickT);
    clickOsc.frequency.exponentialRampToValueAtTime(220, clickT + 0.035);
    clickGain.gain.setValueAtTime(0.045, clickT);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, clickT + 0.045);
    clickOsc.connect(clickGain);
    clickGain.connect(sfxGain);
    clickOsc.start(clickT);
    clickOsc.stop(clickT + 0.05);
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

  return { playPrinterCycle };
})();

// --- AJUSTE DE LAYOUT DO HUD (EVITA CORTE DO CONTADOR E COLAGEM DO BOTÃO) ---
function syncHudSpacing() {
  const isNarrow = window.innerWidth < 640;
  const barWidth = topControlsBar.getBoundingClientRect().width || 88;

  if (counterEl) {
    counterEl.style.whiteSpace = "nowrap";
    counterEl.style.flexShrink = "0";
    counterEl.style.marginRight = `${barWidth + 12}px`;
  }

  if (restorePillEl) {
    restorePillEl.style.marginTop = isNarrow ? "12px" : "0px";
    restorePillEl.style.marginLeft = isNarrow ? "4px" : "0px";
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
function createWoodTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7d5536";
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 180; i++) {
    const y = (i / 180) * 512;
    const tone = Math.sin(i * 0.45) * 14 + (Math.random() - 0.5) * 18;
    ctx.strokeStyle = tone > 0 ? "rgba(202,150,104,0.24)" : "rgba(48,28,14,0.26)";
    ctx.lineWidth = 1.5 + Math.random() * 3.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 64) {
      ctx.lineTo(x, y + Math.sin(x * 0.01 + i * 0.2) * 5);
    }
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(26,14,6,0.25)";
  [128, 256, 384].forEach((y) => ctx.fillRect(0, y, 1024, 2));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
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

function createArtTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e6e0d4";
  ctx.fillRect(0, 0, 512, 320);

  ctx.fillStyle = "#2c4a70";
  ctx.fillRect(36, 44, 190, 232);

  ctx.fillStyle = "#c08457";
  ctx.beginPath();
  ctx.arc(348, 160, 88, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#22252b";
  ctx.fillRect(150, 200, 260, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMonitorTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#18212f";
  ctx.fillRect(0, 0, 512, 320);

  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(18, 16, 476, 36);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "700 18px sans-serif";
  ctx.fillText("LIVE STUDIO MONITOR", 32, 40);

  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fillRect(26, 70, 290, 180);
  ctx.strokeStyle = "#60a5fa";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, 210);
  ctx.lineTo(105, 168);
  ctx.lineTo(165, 184);
  ctx.lineTo(235, 122);
  ctx.lineTo(302, 140);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(334, 70, 152, 180);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 26px sans-serif";
  ctx.fillText("LIVE", 358, 120);
  ctx.fillStyle = "#4ade80";
  ctx.font = "800 22px monospace";
  ctx.fillText("SYNC OK", 354, 164);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "700 16px monospace";
  ctx.fillText("QUEUE READY", 354, 202);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 276, 512, 44);
  ctx.fillStyle = "#64748b";
  ctx.fillRect(16, 288, 90, 20);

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
scene.add(new THREE.HemisphereLight(0xdbeafe, 0x2a2528, 1.1));

const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.82);
keyLight.position.set(4.2, 9.0, 5.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const deskLampLight = new THREE.PointLight(0xffcf86, 18, 12, 1.4);
deskLampLight.position.set(-2.9, 3.1, -1.0);
scene.add(deskLampLight);

const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.3);
rimLight.position.set(-3.5, 6.2, -6.5);
scene.add(rimLight);

const lineGlowLight = new THREE.PointLight(0xfde68a, 9.5, 9.5, 1.55);
lineGlowLight.position.set(-0.25, 3.7, -1.3);
scene.add(lineGlowLight);

// --- CHÃO + PAREDE + JANELA ---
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
scene.add(floor);

const wallTex = createOfficeWallTexture();
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(32, 16),
  new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 })
);
wall.position.set(0, 6.2, -6.75);
wall.receiveShadow = true;
scene.add(wall);

const baseboard = new THREE.Mesh(
  new THREE.BoxGeometry(32, 0.36, 0.18),
  makeToonMat(0x2b2933)
);
baseboard.position.set(0, 0.18, -6.62);
scene.add(baseboard);

const windowGroup = new THREE.Group();
windowGroup.position.set(-0.25, 7.65, -6.62);
scene.add(windowGroup);

const winFrame = new THREE.Mesh(new THREE.BoxGeometry(4.85, 2.2, 0.14), makeToonMat(0x1f222b));
windowGroup.add(winFrame);

const winSill = new THREE.Mesh(new THREE.BoxGeometry(5.15, 0.14, 0.34), makeToonMat(0x2b303a));
winSill.position.set(0, -1.14, 0.1);
windowGroup.add(winSill);

const winCity = new THREE.Mesh(
  new THREE.PlaneGeometry(4.58, 1.94),
  new THREE.MeshBasicMaterial({ map: createWindowCityTexture() })
);
winCity.position.z = 0.08;
windowGroup.add(winCity);

const rainGeo = new THREE.BufferGeometry();
const rainCount = 48;
const rainPositions = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
  rainPositions[i * 3] = (Math.random() - 0.5) * 4.4;
  rainPositions[i * 3 + 1] = (Math.random() - 0.5) * 1.7;
  rainPositions[i * 3 + 2] = 0.11;
}
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
const rainLines = new THREE.Points(
  rainGeo,
  new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.022, transparent: true, opacity: 0.28 })
);
windowGroup.add(rainLines);

const winBarV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.96, 0.05), makeToonMat(0x1f222b));
winBarV.position.z = 0.12;
windowGroup.add(winBarV);

const frameMat = makeToonMat(0x2b2724);
const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.32, 0.09), frameMat);
artFrame.position.set(-5.35, 4.75, -6.55);
addOutline(artFrame, 1.03);
scene.add(artFrame);

const artCanvas = new THREE.Mesh(
  new THREE.PlaneGeometry(1.72, 1.08),
  new THREE.MeshBasicMaterial({ map: createArtTexture() })
);
artCanvas.position.set(-5.35, 4.75, -6.49);
scene.add(artCanvas);

const woodTex = createWoodTexture();
const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.66, metalness: 0.05 });

const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.54), woodMat);
shelf.position.set(5.25, 4.65, -6.42);
addOutline(shelf, 1.03);
scene.add(shelf);

[
  [-0.82, 0.36, 0.24, 0x64748b],
  [-0.54, 0.42, 0.22, 0x475569],
  [-0.28, 0.32, 0.22, 0x92400e],
  [0.65, 0.26, 0.45, 0x38bdf8]
].forEach(([dx, h, w, hex]) => {
  const book = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.34), makeToonMat(hex));
  book.position.set(5.25 + dx, 4.72 + h / 2, -6.42);
  addOutline(book, 1.04);
  scene.add(book);
});

const powerStrip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.18), makeToonMat(0x1e2028));
powerStrip.position.set(3.45, 0.05, -2.05);
scene.add(powerStrip);

const cableCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(3.45, 0.08, -2.05),
  new THREE.Vector3(3.85, 0.06, -2.35),
  new THREE.Vector3(4.35, 0.38, -2.45)
]);
scene.add(
  new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 18, 0.02, 8, false),
    new THREE.MeshBasicMaterial({ color: 0x111318 })
  )
);

// --- MESA DE ESCRITÓRIO ---
const deskGroup = new THREE.Group();
scene.add(deskGroup);

const deskEdgeMat = makeToonMat(0x26262a);
const darkMat = makeToonMat(0x22252b);
const shellMat = makeToonMat(0xe8e4dc);
const accentMat = makeToonMat(0xc08457);
const metalMat = makeToonMat(0x94a3b8);
const brassMat = makeToonMat(0xd99b26);

const DESK_TOP_Y = 1.62;

const deskTop = makeExtrude(9.8, 3.3, 0.18, 0.1, 0.02, woodMat);
deskTop.position.set(0, DESK_TOP_Y - 0.16, -0.95);
deskGroup.add(deskTop);

const deskLed = new THREE.Mesh(
  new THREE.BoxGeometry(8.8, 0.04, 0.04),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
deskLed.position.set(0, DESK_TOP_Y - 0.06, -2.52);
deskGroup.add(deskLed);

const legGeo = new THREE.BoxGeometry(0.14, DESK_TOP_Y - 0.16, 0.14);
[
  [-4.55, 0.35],
  [4.55, 0.35],
  [-4.55, -2.25],
  [4.55, -2.25]
].forEach(([x, z]) => {
  const leg = new THREE.Mesh(legGeo, deskEdgeMat);
  leg.position.set(x, (DESK_TOP_Y - 0.16) / 2, z);
  leg.castShadow = true;
  leg.receiveShadow = true;
  addOutline(leg, 1.04);
  deskGroup.add(leg);
});

const backBar = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.09, 0.09), deskEdgeMat);
backBar.position.set(0, DESK_TOP_Y - 0.28, -2.25);
deskGroup.add(backBar);

const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.16, 1.55), makeToonMat(0x2c2f36));
cabinet.position.set(3.45, 0.58, -0.95);
cabinet.castShadow = true;
cabinet.receiveShadow = true;
addOutline(cabinet, 1.03);
deskGroup.add(cabinet);

const deskMat = new THREE.Mesh(
  new THREE.BoxGeometry(6.2, 0.028, 2.35),
  makeToonMat(0x232732)
);
deskMat.position.set(-0.1, DESK_TOP_Y + 0.014, -0.68);
deskMat.receiveShadow = true;
deskGroup.add(deskMat);

const plantGroup = new THREE.Group();
plantGroup.position.set(-4.35, DESK_TOP_Y + 0.01, -0.55);
deskGroup.add(plantGroup);
const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.42, 20), makeToonMat(0x9a5b3c));
pot.position.y = 0.21;
addOutline(pot, 1.03);
plantGroup.add(pot);
[
  [0, 0.58, 0, 0.24],
  [-0.14, 0.5, 0.08, 0.18],
  [0.14, 0.52, -0.06, 0.19]
].forEach(([lx, ly, lz, r]) => {
  const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), makeToonMat(0x2f6f4e));
  leaf.position.set(lx, ly, lz);
  addOutline(leaf, 1.04);
  plantGroup.add(leaf);
});

// --- SETUP DE PC ---
const pcGroup = new THREE.Group();
pcGroup.position.set(3.45, DESK_TOP_Y + 0.025, -1.48);
pcGroup.rotation.y = -0.22;
pcGroup.scale.setScalar(0.92);
deskGroup.add(pcGroup);

const standFoot = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.42), darkMat);
standFoot.position.set(0, 0.02, 0.12);
pcGroup.add(standFoot);

const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.09), darkMat);
standNeck.position.set(0, 0.33, -0.02);
pcGroup.add(standNeck);

const monitorBody = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.12, 0.09), darkMat);
monitorBody.position.set(0, 1.04, 0.04);
monitorBody.castShadow = true;
addOutline(monitorBody, 1.025);
pcGroup.add(monitorBody);

const monitorScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(1.74, 0.98),
  new THREE.MeshBasicMaterial({ map: createMonitorTexture() })
);
monitorScreen.position.set(0, 1.04, 0.092);
pcGroup.add(monitorScreen);

const tower = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.24, 1.12), makeToonMat(0x282c36));
tower.position.set(1.38, 0.62, -0.06);
tower.castShadow = true;
addOutline(tower, 1.025);
pcGroup.add(tower);

const towerLedStrip = new THREE.Mesh(
  new THREE.BoxGeometry(0.03, 0.92, 0.03),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
towerLedStrip.position.set(1.1, 0.62, 0.51);
pcGroup.add(towerLedStrip);

const powerLed = new THREE.Mesh(
  new THREE.BoxGeometry(0.04, 0.08, 0.04),
  new THREE.MeshBasicMaterial({ color: 0x4ade80 })
);
powerLed.position.set(1.1, 1.02, 0.51);
pcGroup.add(powerLed);

const headsetStand = new THREE.Group();
headsetStand.position.set(-1.26, 0, 0.24);
pcGroup.add(headsetStand);

const hsBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.05, 24), darkMat);
hsBase.position.y = 0.025;
headsetStand.add(hsBase);

const hsPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 16), metalMat);
hsPost.position.y = 0.36;
headsetStand.add(hsPost);

const hsArch = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 14, 28, Math.PI), darkMat);
hsArch.position.set(0, 0.68, 0);
headsetStand.add(hsArch);

const keyboard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.36), darkMat);
keyboard.position.set(-0.05, 0.035, 0.78);
addOutline(keyboard, 1.03);
pcGroup.add(keyboard);

const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.28), darkMat);
mouse.position.set(0.76, 0.04, 0.8);
addOutline(mouse, 1.04);
pcGroup.add(mouse);

// --- PROPS ---
const mugGroup = new THREE.Group();
mugGroup.position.set(-2.55, DESK_TOP_Y + 0.025, -0.35);
deskGroup.add(mugGroup);

const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.42, 24), makeToonMat(0xf4f1ea));
mugBody.position.y = 0.21;
mugBody.castShadow = true;
addOutline(mugBody, 1.03);
mugGroup.add(mugBody);

const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 20), new THREE.MeshBasicMaterial({ color: 0x3b2314 }));
coffee.position.y = 0.415;
mugGroup.add(coffee);

const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 12, 24, Math.PI), makeToonMat(0xf4f1ea));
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

const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.46, 20), darkMat);
holder.position.set(-3.18, DESK_TOP_Y + 0.255, -1.05);
holder.castShadow = true;
addOutline(holder, 1.03);
deskGroup.add(holder);

[
  [-0.05, 0.02, 0.36, 0x3b82f6],
  [0.05, -0.03, 0.32, 0xef4444],
  [0.0, 0.07, 0.38, 0xf59e0b]
].forEach(([dx, dz, tilt, hex]) => {
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.65, 12), new THREE.MeshBasicMaterial({ color: hex }));
  pen.position.set(-3.18 + dx, DESK_TOP_Y + 0.47, -1.05 + dz);
  pen.rotation.z = tilt;
  deskGroup.add(pen);
});

const notebook = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 1.18), makeToonMat(0x2c4a70));
notebook.position.set(1.55, DESK_TOP_Y + 0.06, 0.26);
notebook.rotation.y = 0.22;
notebook.castShadow = true;
addOutline(notebook, 1.03);
deskGroup.add(notebook);

const paperStack = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 1.06), makeToonMat(0xf1f5f9));
paperStack.position.set(-2.05, DESK_TOP_Y + 0.085, -1.42);
paperStack.rotation.y = -0.18;
paperStack.castShadow = true;
addOutline(paperStack, 1.02);
deskGroup.add(paperStack);

// --- LUMINÁRIA CORRIGIDA ---
const lampGroup = new THREE.Group();
lampGroup.position.set(-3.65, DESK_TOP_Y + 0.025, -1.9);
deskGroup.add(lampGroup);

const lampMatSmooth = new THREE.MeshStandardMaterial({
  color: 0x2b303a,
  roughness: 0.42,
  metalness: 0.35,
  side: THREE.DoubleSide
});

const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.09, 36), lampMatSmooth);
lampBase.position.y = 0.045;
lampBase.castShadow = true;
lampGroup.add(lampBase);

const baseSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.12, 24), lampMatSmooth);
baseSocket.position.y = 0.12;
lampGroup.add(baseSocket);

const startArm = new THREE.Vector3(0, 0.14, 0);
const jointPos = new THREE.Vector3(0.34, 1.34, 0.16);
const armVec = new THREE.Vector3().subVectors(jointPos, startArm);
const armLen = armVec.length();

const lampArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, armLen, 24), metalMat);
lampArm1.position.copy(startArm).addScaledVector(armVec, 0.5);
lampArm1.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), armVec.clone().normalize());
lampArm1.castShadow = true;
lampGroup.add(lampArm1);

const lampJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 24), lampMatSmooth);
lampJoint.position.copy(jointPos);
lampGroup.add(lampJoint);

const headPivot = new THREE.Group();
headPivot.position.copy(jointPos);
headPivot.rotation.set(0.32, 0.35, -0.78);
lampGroup.add(headPivot);

const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.14, 24), lampMatSmooth);
neck.position.set(0.05, 0.02, 0);
neck.rotation.z = -Math.PI / 2;
headPivot.add(neck);

const shadePoints = [
  new THREE.Vector2(0.055, 0.0),
  new THREE.Vector2(0.11, -0.04),
  new THREE.Vector2(0.28, -0.34),
  new THREE.Vector2(0.25, -0.36),
  new THREE.Vector2(0.095, -0.08),
  new THREE.Vector2(0.045, -0.02)
];
const shadeGeo = new THREE.LatheGeometry(shadePoints, 36);
const lampHead = new THREE.Mesh(shadeGeo, lampMatSmooth);
lampHead.position.set(0.18, 0.08, 0);
lampHead.rotation.z = -0.38;
lampHead.castShadow = true;
headPivot.add(lampHead);

const innerGlow = new THREE.Mesh(
  new THREE.CircleGeometry(0.16, 24),
  new THREE.MeshBasicMaterial({ color: 0xffdf9e, side: THREE.DoubleSide })
);
innerGlow.position.set(0.25, -0.17, 0);
innerGlow.rotation.x = Math.PI / 2;
innerGlow.rotation.z = -0.38;
headPivot.add(innerGlow);

// --- VARAL ---
const lineGroup = new THREE.Group();
lineGroup.position.set(-0.25, 4.84, -2.25);
scene.add(lineGroup);

const poleMat = makeToonMat(0x2d323b);

[-2.85, 2.85].forEach((x) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.45, 18), poleMat);
  pole.position.set(x, -1.02, 0);
  pole.castShadow = true;
  addOutline(pole, 1.06);
  lineGroup.add(pole);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), brassMat);
  cap.position.set(x, 1.24, 0);
  lineGroup.add(cap);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 18), brassMat);
  foot.position.set(x, -3.18, 0);
  lineGroup.add(foot);
});

const wireMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
const haloMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.18 });

[0.92, -1.32].forEach((yBase, rowIdx) => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.85, yBase, 0),
    new THREE.Vector3(-1.4, yBase - 0.15, 0.07),
    new THREE.Vector3(0, yBase - 0.22, 0.1),
    new THREE.Vector3(1.4, yBase - 0.15, 0.07),
    new THREE.Vector3(2.85, yBase, 0)
  ]);
  lineGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.018, 8, false), wireMat));
  if (rowIdx === 1) {
    for (let i = 1; i <= 6; i++) {
      const pt = curve.getPoint(i / 7);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 14), bulbMat);
      bulb.position.set(pt.x, pt.y - 0.11, pt.z + 0.03);
      lineGroup.add(bulb);

      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), haloMat);
      halo.position.copy(bulb.position);
      lineGroup.add(halo);
    }
  }
});

// --- IMPRESSORA EM ESCALA REALISTA + OLED + PILHA DE PAPEL ---
const printerGroup = new THREE.Group();
printerGroup.position.set(-0.55, DESK_TOP_Y + 0.025, -0.68);
printerGroup.scale.setScalar(0.76);
scene.add(printerGroup);

const base = makeExtrude(2.96, 2.16, 0.2, 0.16, 0.03, darkMat);
base.position.y = 0.06;
printerGroup.add(base);

const body = makeExtrude(2.76, 1.94, 0.54, 0.18, 0.04, shellMat);
body.position.y = 0.28;
printerGroup.add(body);

const deck = makeExtrude(2.48, 1.66, 0.24, 0.15, 0.03, shellMat);
deck.position.set(0, 0.84, -0.05);
printerGroup.add(deck);

const paperFeed = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.52), makeToonMat(0xf8fafc));
paperFeed.position.set(0.16, 1.12, -0.58);
paperFeed.rotation.x = -0.35;
printerGroup.add(paperFeed);

const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.075, 0.08), accentMat);
frontStrip.position.set(0, 0.72, 0.98);
printerGroup.add(frontStrip);

const slotOpening = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 0.18), new THREE.MeshBasicMaterial({ color: 0x090b10 }));
slotOpening.position.set(0.16, 1.07, 0.62);
printerGroup.add(slotOpening);

const tray = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.055, 0.58), darkMat);
tray.position.set(0.18, 1.09, 0.36);
tray.rotation.x = 0.25;
addOutline(tray, 1.03);
printerGroup.add(tray);

const statusLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
[
  [0.74, 0x3b82f6],
  [0.98, null],
  [1.22, 0xf59e0b]
].forEach(([x, hex]) => {
  const btn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 0.07, 16),
    hex ? new THREE.MeshBasicMaterial({ color: hex }) : statusLedMat
  );
  btn.position.set(x, 1.1, 0.68);
  printerGroup.add(btn);
});

const oledCanvas = document.createElement("canvas");
oledCanvas.width = 512;
oledCanvas.height = 256;
const oledCtx = oledCanvas.getContext("2d");
const oledTex = new THREE.CanvasTexture(oledCanvas);
oledTex.colorSpace = THREE.SRGBColorSpace;

let lastOledKey = "";
let oledFlashUntil = 0;
let lastPrintedHandle = "";

function drawOled(statusText, queueCount, pulse = 0) {
  const pulseBucket = statusText === "PRINTING" ? Math.floor(pulse * 3) : 0;
  const isFlashing = performance.now() < oledFlashUntil ? 1 : 0;
  const key = `${statusText}|${queueCount}|${pulseBucket}|${isFlashing}|${lastPrintedHandle}`;
  if (key === lastOledKey) return;
  lastOledKey = key;

  oledCtx.fillStyle = isFlashing ? "#172554" : "#061021";
  oledCtx.fillRect(0, 0, 512, 256);

  oledCtx.strokeStyle = isFlashing ? "#fde68a" : "#38bdf8";
  oledCtx.lineWidth = 8;
  oledCtx.strokeRect(12, 12, 488, 232);

  oledCtx.fillStyle = statusText === "PRINTING" ? "#f59e0b" : statusText === "PAUSED" ? "#ef4444" : "#4ade80";
  oledCtx.beginPath();
  oledCtx.arc(54, 52, 11, 0, Math.PI * 2);
  oledCtx.fill();

  oledCtx.fillStyle = "#94a3b8";
  oledCtx.font = "700 22px monospace";
  oledCtx.textAlign = "left";
  oledCtx.fillText("LIVE-PRINTER v4.8", 80, 60);

  oledCtx.fillStyle = "#e0f2fe";
  oledCtx.font = "800 46px sans-serif";
  oledCtx.textAlign = "center";
  oledCtx.fillText(statusText, 256, 118);

  if (lastPrintedHandle) {
    oledCtx.fillStyle = "#fde68a";
    oledCtx.font = "700 22px sans-serif";
    oledCtx.fillText(lastPrintedHandle, 256, 149);
  }

  oledCtx.fillStyle = "#0f172a";
  oledCtx.fillRect(44, 166, 424, 38);
  const fillW = statusText === "PRINTING"
    ? 120 + (Math.sin(pulseBucket * 1.1) * 0.5 + 0.5) * 304
    : Math.min(424, 72 + queueCount * 42);
  oledCtx.fillStyle = statusText === "PRINTING" ? "#f59e0b" : "#38bdf8";
  oledCtx.fillRect(44, 166, fillW, 38);

  oledCtx.fillStyle = "#f8fafc";
  oledCtx.font = "700 20px monospace";
  oledCtx.fillText(`FILA ${queueCount}`, 256, 192);

  oledTex.needsUpdate = true;
}

const oledGroup = new THREE.Group();
oledGroup.position.set(-0.92, 1.28, 0.72);
oledGroup.rotation.set(-0.34, 0.22, 0);
printerGroup.add(oledGroup);

const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.58, 0.08), metalMat);
addOutline(bezel, 1.04);
oledGroup.add(bezel);

const oledScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(0.9, 0.46),
  new THREE.MeshBasicMaterial({
    map: oledTex,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1
  })
);
oledScreen.position.z = 0.055;
oledGroup.add(oledScreen);

// --- PARTÍCULAS DISCRETAS PARA VIP / GIFT ---
const vipParticles = [];
function spawnVipBurst(origin) {
  const colors = [0xfde68a, 0xf59e0b, 0x38bdf8, 0xf43f5e];
  for (let i = 0; i < 14; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.03),
      new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 1 })
    );
    mesh.position.copy(origin);
    const angle = (i / 14) * Math.PI * 2;
    const speed = 0.025 + Math.random() * 0.035;
    scene.add(mesh);
    vipParticles.push({
      mesh,
      vx: Math.cos(angle) * speed,
      vy: 0.04 + Math.random() * 0.05,
      vz: Math.sin(angle) * speed,
      life: 1
    });
  }
}

// --- FILA, IMPRESSÃO RETA, REVELAÇÃO POLAROID E VARAL ---
const MAX_QUEUE = 40;
const queue = [];
const hungPhotos = [];
const avatarImgCache = new Map();
const recentHandles = [];
let nextSlotIndex = 0;
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;
let latestBadgeMesh = null;
let isPortraitMode = false;

function enqueuePhoto(item) {
  if (queue.length >= MAX_QUEUE) queue.shift();
  const cleanHandle = (item.handle || "@viewer").toLowerCase();
  const isDuplicateRecent = recentHandles.slice(-4).includes(cleanHandle);
  if (isDuplicateRecent && queue.length > 0) {
    queue.push(item);
  } else {
    queue.unshift(item);
  }
  recentHandles.push(cleanHandle);
  if (recentHandles.length > 16) recentHandles.shift();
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

function drawOledSafe() {
  drawOled(getOledStatus(), queue.length, 0);
}

function updateHud() {
  if (counterEl) counterEl.textContent = `${totalPrinted} FOTOS`;
  if (queuePillEl) {
    queuePillEl.textContent = `Fila: ${queue.length}`;
    queuePillEl.classList.toggle("is-busy", isPrinting || queue.length > 0);
  }
  syncHudSpacing();
  drawOledSafe();
}

function makePhotoTexture(item, revealProgress = 1) {
  const handle = typeof item === "string" ? item : item?.handle || "@viewer";
  const avatarImg = typeof item === "object" ? item?.avatarImg : null;
  const tier = typeof item === "object" ? item?.tier || "standard" : "standard";
  const badge = typeof item === "object" ? item?.badge || "" : "";

  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 410;
  const ctx = c.getContext("2d");

  ctx.fillStyle = tier === "vip" ? "#fef3c7" : tier === "rose" ? "#ffe4e6" : "#f8fafc";
  ctx.fillRect(0, 0, 320, 410);

  if (tier === "vip") {
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 308, 398);
  } else if (tier === "rose") {
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 310, 400);
  }

  ctx.fillStyle = "#18181b";
  ctx.fillRect(16, 16, 288, 266);

  if (avatarImg) {
    ctx.drawImage(avatarImg, 16, 16, 288, 266);
  } else {
    ctx.fillStyle = tier === "vip" ? "#f59e0b" : "#38bdf8";
    ctx.font = "800 44px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LIVE", 160, 162);
  }

  if (revealProgress < 1) {
    ctx.fillStyle = `rgba(226, 232, 240, ${(1 - revealProgress) * 0.72})`;
    ctx.fillRect(16, 16, 288, 266);
  }

  if (badge) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.beginPath();
    ctx.roundRect(244, 22, 52, 46, 10);
    ctx.fill();
    ctx.font = "28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(badge, 270, 55);
  }

  const rawLabel = handle.startsWith("@") ? handle : `@${handle}`;
  const label = rawLabel.length > 15 ? `${rawLabel.slice(0, 14)}…` : rawLabel;

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(14, 294, 292, 98, 14);
  ctx.fill();

  ctx.fillStyle = tier === "vip" ? "#fde68a" : "#ffffff";
  const fontSize = label.length <= 9 ? 40 : label.length <= 12 ? 34 : 29;
  ctx.font = `900 ${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 160, 344);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getSlotPosition(slotIndex) {
  const row = slotIndex < 4 ? 0 : 1;
  const col = slotIndex % 4;
  // Compacta espaçamento horizontal em retrato para manter as 4 colunas entre os postes
  const spreadX = isPortraitMode ? 1.06 : 1.44;
  const startX = isPortraitMode ? -1.84 : -2.41;
  const baseY = isPortraitMode ? 5.26 : 5.14;
  const rowStepY = isPortraitMode ? 1.78 : 1.9;
  return new THREE.Vector3(
    startX + col * spreadX,
    row === 0 ? baseY : baseY - rowStepY,
    row === 0 ? -1.94 : -1.78
  );
}

function reflowHungPhotos() {
  for (const p of hungPhotos) {
    const pos = getSlotPosition(p.slotIndex);
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(isPortraitMode ? 1.02 : 1);
  }
}

function spawnPhotoOnLine(item, targetPos) {
  const tex = makePhotoTexture(item, 1);
  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.06, 0.032),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  addOutline(card, 1.022);

  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.09), brassMat);
  clip.position.set(0, 0.57, 0.015);
  card.add(clip);

  if (latestBadgeMesh?.parent) {
    latestBadgeMesh.parent.remove(latestBadgeMesh);
  }
  const topBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  // Recuado para dentro da borda do cartão
  topBadge.position.set(-0.24, -0.4, 0.03);
  card.add(topBadge);
  latestBadgeMesh = topBadge;

  const slotIndex = nextSlotIndex;
  nextSlotIndex = (nextSlotIndex + 1) % 8;

  const existingIdx = hungPhotos.findIndex((p) => p.slotIndex === slotIndex);
  if (existingIdx !== -1) {
    const old = hungPhotos[existingIdx];
    scene.remove(old.mesh);
    old.mesh.material?.map?.dispose();
    old.mesh.material?.dispose();
    hungPhotos.splice(existingIdx, 1);
  }

  const baseTilt = ((slotIndex % 3) - 1) * 0.025;
  card.position.copy(targetPos);
  card.scale.setScalar(isPortraitMode ? 1.02 : 1);
  card.rotation.z = baseTilt;
  scene.add(card);

  if (item?.tier === "vip") {
    spawnVipBurst(targetPos);
  }

  lastPrintedHandle = item?.handle || "@viewer";

  hungPhotos.push({
    mesh: card,
    slotIndex,
    baseTilt,
    phase: Math.random() * Math.PI * 2,
    swingAmp: 0.22,
    spawnTime: performance.now()
  });
}

function processQueue() {
  if (isPaused || isPrinting || queue.length === 0) {
    updateHud();
    return;
  }
  isPrinting = true;
  oledFlashUntil = performance.now() + 260;

  const item = queue.shift();
  const targetSlotPos = getSlotPosition(nextSlotIndex);
  updateHud();

  const ejectDuration = 1150;
  const settleDuration = 260;
  const flyDuration = 820;

  ambientAudio.playPrinterCycle(ejectDuration);

  const pScale = printerGroup.scale.x;
  const baseX = printerGroup.position.x + 0.16 * pScale;
  const baseZ = printerGroup.position.z + 0.52 * pScale;
  const startY = printerGroup.position.y + 0.62 * pScale;
  const endY = printerGroup.position.y + 1.54 * pScale;

  const sheetMat = new THREE.MeshBasicMaterial({ map: makePhotoTexture(item, 0.25) });
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.06, 0.024),
    sheetMat
  );
  sheet.scale.setScalar(pScale);
  sheet.position.set(baseX, startY, baseZ);
  sheet.rotation.set(0, 0, 0);
  scene.add(sheet);

  const start = performance.now();
  let lastRevealBucket = 0;

  function ejectStep(now) {
    const p = Math.min((now - start) / ejectDuration, 1);
    const ease = 1 - Math.pow(1 - p, 2.1);

    const bucket = Math.floor(p * 4);
    if (bucket !== lastRevealBucket) {
      lastRevealBucket = bucket;
      const oldMap = sheetMat.map;
      sheetMat.map = makePhotoTexture(item, 0.25 + p * 0.75);
      sheetMat.needsUpdate = true;
      oldMap?.dispose();
    }

    sheet.position.set(baseX, THREE.MathUtils.lerp(startY, endY, ease), baseZ);
    sheet.rotation.set(0, 0, 0);

    if (p < 1) {
      requestAnimationFrame(ejectStep);
      return;
    }

    const settleStart = performance.now();
    const waitPos = sheet.position.clone();

    function settleStep(tNow) {
      const s = Math.min((tNow - settleStart) / settleDuration, 1);
      sheet.position.y = waitPos.y + Math.sin(s * Math.PI) * 0.03 * pScale;

      if (s < 1) {
        requestAnimationFrame(settleStep);
        return;
      }

      const flyStart = performance.now();
      const liftPos = sheet.position.clone();
      const clearTarget = targetSlotPos.clone().add(new THREE.Vector3(0, 0, 0.32));

      function flyStep(fNow) {
        const f = Math.min((fNow - flyStart) / flyDuration, 1);
        const smooth = f * f * (3 - 2 * f);

        sheet.position.lerpVectors(liftPos, clearTarget, smooth);
        sheet.position.y += Math.sin(f * Math.PI) * 0.32;
        const endScale = isPortraitMode ? 1.02 : 1;
        sheet.scale.setScalar(THREE.MathUtils.lerp(pScale, endScale, smooth));
        sheet.rotation.set(0, 0, 0);

        if (f < 1) {
          requestAnimationFrame(flyStep);
        } else {
          scene.remove(sheet);
          sheet.material?.map?.dispose();
          sheet.material?.dispose();
          totalPrinted += 1;
          spawnPhotoOnLine(item, targetSlotPos);
          isPrinting = false;
          updateHud();
          processQueue();
        }
      }
      requestAnimationFrame(flyStep);
    }
    requestAnimationFrame(settleStep);
  }
  requestAnimationFrame(ejectStep);
}

// --- CÂMERA, PRESETS E REESTRUTURAÇÃO VERTICAL (9:16) ---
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

const cameraPresets = {
  1: { pos: null, target: null },
  2: { pos: new THREE.Vector3(-0.55, 3.35, 2.85), target: new THREE.Vector3(-0.55, 2.45, -0.65) },
  3: { pos: new THREE.Vector3(-0.25, 4.75, 5.2), target: new THREE.Vector3(-0.25, 4.45, -2.0) }
};

const _rendererSize = new THREE.Vector2();
let lastLayoutMode = "";
const baseCamPos = new THREE.Vector3();

function applyPortraitLayout(portrait) {
  if (portrait) {
    lineGroup.position.set(-0.25, 4.96, -2.2);
    lineGroup.scale.set(0.84, 0.94, 1);

    printerGroup.position.set(-0.25, DESK_TOP_Y + 0.025, -0.45);
    printerGroup.scale.setScalar(0.95);

    deskGroup.position.set(-0.25, 0, 0);
    deskGroup.scale.set(0.74, 1, 0.94);

    pcGroup.position.set(2.85, DESK_TOP_Y + 0.025, -1.35);
    pcGroup.scale.setScalar(0.78);
    mugGroup.position.set(-2.35, DESK_TOP_Y + 0.025, -0.25);
    lampGroup.position.set(-3.15, DESK_TOP_Y + 0.025, -1.55);
    plantGroup.position.set(-3.65, DESK_TOP_Y + 0.01, -0.45);
    notebook.visible = false;
    paperStack.visible = false;
    artFrame.visible = false;
    artCanvas.visible = false;
    shelf.visible = false;
  } else {
    lineGroup.position.set(-0.25, 4.84, -2.25);
    lineGroup.scale.set(1, 1, 1);

    printerGroup.position.set(-0.55, DESK_TOP_Y + 0.025, -0.68);
    printerGroup.scale.setScalar(0.76);

    deskGroup.position.set(0, 0, 0);
    deskGroup.scale.set(1, 1, 1);

    pcGroup.position.set(3.45, DESK_TOP_Y + 0.025, -1.48);
    pcGroup.scale.setScalar(0.92);
    mugGroup.position.set(-2.55, DESK_TOP_Y + 0.025, -0.35);
    lampGroup.position.set(-3.65, DESK_TOP_Y + 0.025, -1.9);
    plantGroup.position.set(-4.35, DESK_TOP_Y + 0.01, -0.55);
    notebook.visible = true;
    paperStack.visible = true;
    artFrame.visible = true;
    artCanvas.visible = true;
    shelf.visible = true;
  }
  reflowHungPhotos();
}

function applyResponsiveCamera(force = false) {
  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  const aspect = width / height;

  isPortraitMode = aspect < 0.85;
  const modeKey = isPortraitMode ? "portrait" : "landscape";
  if (modeKey !== lastLayoutMode) {
    lastLayoutMode = modeKey;
    applyPortraitLayout(isPortraitMode);
  }

  syncHudSpacing();

  camera.aspect = aspect;
  camera.fov = isPortraitMode ? 48 : aspect < 1.15 ? 44 : 38;
  camera.updateProjectionMatrix();

  const maxDpr = width < 500 ? 1.5 : 2;
  const targetDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  if (renderer.getPixelRatio() !== targetDpr) {
    renderer.setPixelRatio(targetDpr);
  }
  renderer.getSize(_rendererSize);
  if (_rendererSize.x !== width || _rendererSize.y !== height) {
    renderer.setSize(width, height, false);
  }

  if (userInteracted && !force) return;

  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

  if (isPortraitMode) {
    const boundsW = 5.4;
    const boundsH = 4.6;
    const distV = (boundsH * 0.5) / Math.tan(vFov / 2);
    const distH = (boundsW * 0.5) / Math.tan(hFov / 2);
    const distance = THREE.MathUtils.clamp(Math.max(distV, distH) + 0.6, 5.8, 16.0);

    controls.target.set(-0.25, 3.15, -1.1);
    baseCamPos.set(-0.25, 3.45, distance);
    camera.position.copy(baseCamPos);
    controls.update();
    return;
  }

  const padding = 1.08;
  const distV = (heroSize.y * 0.5 * padding) / Math.tan(vFov / 2);
  const distH = (heroSize.x * 0.5 * padding) / Math.tan(hFov / 2);
  const distance = THREE.MathUtils.clamp(Math.max(distV, distH) + heroSize.z * 0.3, 6.0, 26.0);

  const targetY = heroCenter.y - 0.12;
  controls.target.set(heroCenter.x - 0.25, targetY, -1.35);
  baseCamPos.set(heroCenter.x - 0.12, targetY + 0.65, distance);
  camera.position.copy(baseCamPos);
  controls.update();
}

function focusCameraPreset(key) {
  const preset = cameraPresets[key];
  if (!preset) return;
  if (key === "1") {
    userInteracted = false;
    applyResponsiveCamera(true);
    return;
  }
  userInteracted = true;
  camera.position.copy(preset.pos);
  controls.target.copy(preset.target);
  controls.update();
}

window.addEventListener("keydown", (e) => {
  if (document.activeElement === handleInputEl) return;
  if (e.key === "1" || e.key === "2" || e.key === "3") {
    focusCameraPreset(e.key);
  }
});

applyResponsiveCamera(true);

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
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", handleViewportChange);
}

// --- CONEXÃO WEBSOCKET COM O SERVER.JS DO LAB ---
const LAB_WS_URL = new URLSearchParams(window.location.search).get("ws") || "ws://localhost:3001";
let labSocket = null;
let reconnectTimer = null;

function connectLabServer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  try {
    if (labSocket && (labSocket.readyState === WebSocket.OPEN || labSocket.readyState === WebSocket.CONNECTING)) {
      return;
    }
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
      if (msg.type === "LIVE_PRINTER_EVENT") {
        const handle = msg.username ? (msg.username.startsWith("@") ? msg.username : `@${msg.username}`) : "@viewer";
        const avatarImg = await loadAvatarImage(msg.avatarUrl);
        enqueuePhoto({ handle, avatarImg, tier: msg.tier || "standard", badge: msg.badge || "💬" });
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

window.__labEmit = (kind = "gift", username = "wzkgg") => {
  if (labSocket?.readyState === WebSocket.OPEN) {
    labSocket.send(JSON.stringify({ type: "LAB_SIMULATE", kind, username }));
  }
};

// --- EVENTOS DO HUD ---
let hudHidden = false;
function setHudHidden(hidden) {
  hudHidden = Boolean(hidden);
  document.body.classList.toggle("hud-hidden", hudHidden);
  hudToggleBtn.textContent = hudHidden ? "🙈" : "👁";
  [counterEl, queuePillEl, drawerEl, drawerToggleBtn, restorePillEl].forEach((el) => {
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
testPrintBtn?.addEventListener("click", () => {
  const raw = (handleInputEl?.value || "").trim();
  const handle = raw ? (raw.startsWith("@") ? raw : `@${raw}`) : `@teste_${testCounter++}`;
  enqueuePhoto({ handle, avatarImg: null, tier: "vip", badge: "👑" });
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
  const t = clock.getElapsedTime();
  const now = performance.now();

  if (isPrinting) {
    drawOled("PRINTING", queue.length, t);
    statusLedMat.color.setHex(Math.floor(t * 6) % 2 === 0 ? 0xf59e0b : 0x78350f);
  } else {
    statusLedMat.color.setHex(isPaused ? 0xef4444 : 0x4ade80);
  }

  const posAttr = rainGeo.getAttribute("position");
  for (let i = 0; i < rainCount; i++) {
    let y = posAttr.getY(i) - 0.032;
    if (y < -0.85) y = 0.85;
    posAttr.setY(i, y);
  }
  posAttr.needsUpdate = true;

  for (const item of hungPhotos) {
    const ageSec = (now - item.spawnTime) / 1000;
    const decay = Math.exp(-ageSec * 1.4);
    const swing = Math.sin(t * 6.5 + item.phase) * item.swingAmp * decay;
    item.mesh.rotation.z = item.baseTilt + swing + Math.sin(t * 1.6 + item.phase) * 0.035;
  }

  for (let i = vipParticles.length - 1; i >= 0; i--) {
    const p = vipParticles[i];
    p.mesh.position.x += p.vx;
    p.mesh.position.y += p.vy;
    p.mesh.position.z += p.vz;
    p.vy -= 0.0018;
    p.life -= 0.025;
    p.mesh.material.opacity = Math.max(0, p.life);
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
      vipParticles.splice(i, 1);
    }
  }

  for (const puff of steamPuffs) {
    const cycle = (t * 0.28 + puff.phase) % 1;
    puff.mesh.position.y = 0.52 + cycle * 0.65;
    puff.mesh.position.x = Math.sin(t * 1.5 + puff.phase) * 0.06;
    puff.mesh.material.opacity = Math.sin(cycle * Math.PI) * 0.16;
  }

  if (!userInteracted && baseCamPos.lengthSq() > 0) {
    camera.position.x = baseCamPos.x + Math.sin(t * 0.35) * 0.14;
    camera.position.y = baseCamPos.y + Math.cos(t * 0.28) * 0.06;
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();
