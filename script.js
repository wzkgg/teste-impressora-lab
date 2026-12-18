import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const container = document.getElementById("canvas-container");
const flashEl = document.getElementById("camera-flash");
const counterEl = document.getElementById("photo-counter");
const queuePillEl = document.getElementById("queue-pill");
const drawerEl = document.getElementById("live-drawer");
const drawerToggleBtn = document.getElementById("drawer-toggle");
const closeDrawerBtn = document.getElementById("close-drawer-btn");
const hideDrawerBtn = document.getElementById("hide-drawer-permanently");
const restorePillEl = document.getElementById("restore-drawer-pill");
const pauseBtn = document.getElementById("pause-btn");
const hudToggleBtn = document.getElementById("hud-toggle-btn");
const handleInputEl = document.getElementById("live-handle");
const applyHandleBtn = document.getElementById("apply-handle-btn");
const statusLineEl = document.getElementById("status-line");
const testPrintBtn = document.getElementById("test-print-btn");
const clearQueueBtn = document.getElementById("clear-queue-btn");

// --- GRADIENTE CEL-SHADING (ESTILO GAME) ---
function createToonGradient(steps = 4) {
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const v = Math.round(65 + (i / (steps - 1)) * 190);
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

function addOutline(mesh, scale = 1.032, color = 0x090a0d) {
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
  if (outline) addOutline(mesh, 1.028);
  return mesh;
}

// --- CENA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c0b10);
scene.fog = new THREE.FogExp2(0x0c0b10, 0.028);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0.55, 2.4, 8.3);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.65, -0.9);
controls.minDistance = 4.2;
controls.maxDistance = 14.5;
controls.maxPolarAngle = Math.PI * 0.51;
controls.update();

// Luzes estilizadas com recorte na parede
scene.add(new THREE.AmbientLight(0xc7d2fe, 0.55));

const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
keyLight.position.set(3.5, 7.5, 5.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const wallSpot = new THREE.PointLight(0xf472b6, 18, 12, 1.8);
wallSpot.position.set(0, 3.8, -3.5);
scene.add(wallSpot);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
rimLight.position.set(-5, 3.5, -4);
scene.add(rimLight);

// --- CENÁRIO DE GAME (CHÃO + PAREDE COM GRADE + PROPS) ---
const floorCanvas = document.createElement("canvas");
floorCanvas.width = floorCanvas.height = 512;
const fCtx = floorCanvas.getContext("2d");
fCtx.fillStyle = "#17151f";
fCtx.fillRect(0, 0, 512, 512);
fCtx.strokeStyle = "rgba(255,255,255,0.06)";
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
floorTex.repeat.set(6, 6);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(18, 64),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.15 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 11),
  new THREE.MeshStandardMaterial({ color: 0x1b1826, roughness: 0.88 })
);
wall.position.set(0, 4.5, -5.8);
wall.receiveShadow = true;
scene.add(wall);

// Faixa neon/LED de parede (assinatura visual de game)
const wallStrip = new THREE.Mesh(
  new THREE.BoxGeometry(8.2, 0.08, 0.08),
  new THREE.MeshBasicMaterial({ color: 0xf472b6 })
);
wallStrip.position.set(0, 5.55, -5.68);
scene.add(wallStrip);

// Props laterais simples (caixa de papel/bobina)
const crateMat = makeToonMat(0x2b3042);
const crate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.78, 0.95), crateMat);
crate.position.set(3.25, 0.39, -1.6);
crate.rotation.y = -0.28;
crate.castShadow = true;
crate.receiveShadow = true;
addOutline(crate, 1.03);
scene.add(crate);

// --- VARAL ---
const lineGroup = new THREE.Group();
lineGroup.position.set(0, 3.85, -1.85);
scene.add(lineGroup);

const poleMat = makeToonMat(0x2d3548);
const brassMat = makeToonMat(0xf59e0b);

[-2.35, 2.35].forEach((x) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 5.3, 14), poleMat);
  pole.position.set(x, -1.15, 0);
  pole.castShadow = true;
  addOutline(pole, 1.08);
  lineGroup.add(pole);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), brassMat);
  cap.position.set(x, 1.54, 0);
  lineGroup.add(cap);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.14, 14), brassMat);
  foot.position.set(x, -3.78, 0);
  lineGroup.add(foot);
});

const wireMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

[0.88, -0.72].forEach((yBase, rowIdx) => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.35, yBase, 0),
    new THREE.Vector3(-1.15, yBase - 0.18, 0.06),
    new THREE.Vector3(0, yBase - 0.24, 0.08),
    new THREE.Vector3(1.15, yBase - 0.18, 0.06),
    new THREE.Vector3(2.35, yBase, 0)
  ]);
  lineGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.018, 8, false), wireMat));
  for (let i = 1; i <= 6; i++) {
    const pt = curve.getPoint(i / 7);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), bulbMat);
    bulb.position.set(pt.x, pt.y - 0.09, pt.z + (rowIdx ? 0.02 : 0));
    lineGroup.add(bulb);
  }
});

// --- IMPRESSORA ESTILIZADA (COM DETALHES E OLED CORRIGIDO) ---
const printerGroup = new THREE.Group();
printerGroup.position.set(0, 0, -0.35);
scene.add(printerGroup);

const darkMat = makeToonMat(0x1f2433);
const shellMat = makeToonMat(0xe8e4dc);
const accentMat = makeToonMat(0xf472b6);
const metalMat = makeToonMat(0x94a3b8);

const base = makeExtrude(3.0, 2.28, 0.22, 0.16, 0.03, darkMat);
base.position.y = 0.08;
printerGroup.add(base);

const body = makeExtrude(2.8, 2.06, 0.56, 0.2, 0.04, shellMat);
body.position.y = 0.32;
printerGroup.add(body);

const deck = makeExtrude(2.54, 1.78, 0.26, 0.16, 0.03, shellMat);
deck.position.set(0, 0.9, -0.06);
printerGroup.add(deck);

// Faixa frontal e bandeja de saída inclinada
const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 0.08), accentMat);
frontStrip.position.set(0, 0.78, 1.04);
printerGroup.add(frontStrip);

const tray = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.65), darkMat);
tray.position.set(0, 1.18, 0.42);
tray.rotation.x = 0.28;
addOutline(tray, 1.03);
printerGroup.add(tray);

// Botões físicos de arcade/painel
[
  [0.72, 0xf472b6],
  [0.98, 0x38bdf8],
  [1.24, 0x4ade80]
].forEach(([x, hex]) => {
  const btn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.075, 0.08, 14),
    new THREE.MeshBasicMaterial({ color: hex })
  );
  btn.position.set(x, 1.19, 0.72);
  printerGroup.add(btn);
});

// OLED limpo e destacado na frente (sem corte do bezel)
function makeOledTexture(label = "READY", sub = "FILA 0") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#091326";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "800 58px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, 256, 118);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 34px sans-serif";
  ctx.fillText(sub, 256, 186);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const oledGroup = new THREE.Group();
oledGroup.position.set(-0.92, 1.32, 0.76);
oledGroup.rotation.set(-0.35, 0.24, 0);
printerGroup.add(oledGroup);

const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.62, 0.09), metalMat);
addOutline(bezel, 1.04);
oledGroup.add(bezel);

const oledMat = new THREE.MeshBasicMaterial({ map: makeOledTexture("READY", "FILA 0") });
const oledScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.5), oledMat);
oledScreen.position.z = 0.052;
oledGroup.add(oledScreen);

// --- FILA, IMPRESSÃO E VARAL ---
const queue = [];
const hungPhotos = [];
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;

function updateHud() {
  counterEl.textContent = `${totalPrinted} FOTOS`;
  queuePillEl.textContent = `Fila: ${queue.length}`;
  queuePillEl.classList.toggle("is-busy", isPrinting || queue.length > 0);
  const label = isPaused ? "PAUSED" : isPrinting ? "PRINTING" : "READY";
  const nextTex = makeOledTexture(label, `FILA ${queue.length}`);
  oledMat.map?.dispose();
  oledMat.map = nextTex;
  oledMat.needsUpdate = true;
}

function makePhotoTexture(handle) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 310;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, 256, 310);
  ctx.fillStyle = "#18181b";
  ctx.fillRect(16, 16, 224, 206);
  ctx.fillStyle = "#f472b6";
  ctx.font = "800 32px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LIVE", 128, 130);
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 22px sans-serif";
  ctx.fillText(handle || "@viewer", 128, 268);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function spawnPhotoOnLine(handle) {
  const tex = makePhotoTexture(handle);
  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.82, 0.03),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  addOutline(card, 1.04);

  // Pregador 3D no topo da foto
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.08), brassMat);
  clip.position.set(0, 0.44, 0.01);
  card.add(clip);

  const slotIndex = hungPhotos.length % 10;
  const row = slotIndex < 5 ? 0 : 1;
  const col = slotIndex % 5;
  card.position.set(-1.7 + col * 0.85, row === 0 ? 4.35 : 2.75, -1.78);
  scene.add(card);

  const old = hungPhotos.find((p) => p.slotIndex === slotIndex);
  if (old) {
    scene.remove(old.mesh);
    hungPhotos.splice(hungPhotos.indexOf(old), 1);
  }
  hungPhotos.push({ mesh: card, slotIndex, phase: Math.random() * Math.PI * 2 });
}

function processQueue() {
  if (isPaused || isPrinting || queue.length === 0) {
    updateHud();
    return;
  }
  isPrinting = true;
  const handle = queue.shift();
  updateHud();

  flashEl.classList.add("active");
  setTimeout(() => flashEl.classList.remove("active"), 130);

  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.82, 0.025),
    new THREE.MeshBasicMaterial({ map: makePhotoTexture(handle) })
  );
  sheet.position.set(0, 1.25, -0.35);
  scene.add(sheet);

  const start = performance.now();
  const duration = 850;
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    sheet.position.y = 1.25 + t * 0.72;
    sheet.position.z = -0.35 + t * 0.62;
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      scene.remove(sheet);
      totalPrinted += 1;
      spawnPhotoOnLine(handle);
      isPrinting = false;
      updateHud();
      processQueue();
    }
  }
  requestAnimationFrame(step);
}

// Eventos do HUD
drawerToggleBtn.addEventListener("click", () => {
  const closed = drawerEl.classList.toggle("is-closed");
  drawerToggleBtn.classList.toggle("is-open", !closed);
});
closeDrawerBtn.addEventListener("click", () => {
  drawerEl.classList.add("is-closed");
  drawerToggleBtn.classList.remove("is-open");
});
hideDrawerBtn.addEventListener("click", () => {
  drawerEl.classList.add("is-hidden-permanently");
  restorePillEl.classList.add("is-visible");
});
restorePillEl.addEventListener("click", () => {
  drawerEl.classList.remove("is-hidden-permanently", "is-closed");
  restorePillEl.classList.remove("is-visible");
  drawerToggleBtn.classList.add("is-open");
});
pauseBtn.addEventListener("click", () => {
  isPaused = !isPaused;
  pauseBtn.classList.toggle("is-paused", isPaused);
  updateHud();
  if (!isPaused) processQueue();
});
hudToggleBtn.addEventListener("click", () => {
  document.body.classList.toggle("hud-hidden");
});
applyHandleBtn.addEventListener("click", () => {
  const raw = handleInputEl.value.trim();
  const handle = raw ? (raw.startsWith("@") ? raw : `@${raw}`) : "";
  statusLineEl.textContent = handle ? `Conectado em ${handle}` : "Aguardando @ da live";
  statusLineEl.classList.toggle("is-ok", Boolean(handle));
});
testPrintBtn.addEventListener("click", () => {
  const handle = handleInputEl.value.trim() || "@teste";
  queue.push(handle.startsWith("@") ? handle : `@${handle}`);
  updateHud();
  processQueue();
});
clearQueueBtn.addEventListener("click", () => {
  queue.length = 0;
  updateHud();
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateHud();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  for (const item of hungPhotos) {
    item.mesh.rotation.z = Math.sin(t * 1.8 + item.phase) * 0.06;
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();
