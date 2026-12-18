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
    const v = Math.round(72 + (i / (steps - 1)) * 183);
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
  if (outline) addOutline(mesh, 1.026);
  return mesh;
}

// --- CENA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0c13);
scene.fog = new THREE.FogExp2(0x0d0c13, 0.022);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0.45, 3.1, 9.6);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 2.25, -1.2);
controls.minDistance = 4.5;
controls.maxDistance = 16.0;
controls.maxPolarAngle = Math.PI * 0.51;
controls.update();

// --- LUZES ---
scene.add(new THREE.AmbientLight(0xdbeafe, 0.65));

const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
keyLight.position.set(3.8, 8.2, 5.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const wallSpotLeft = new THREE.PointLight(0xf472b6, 14, 13, 1.7);
wallSpotLeft.position.set(-4.5, 4.7, -4.6);
scene.add(wallSpotLeft);

const wallSpotRight = new THREE.PointLight(0x38bdf8, 14, 13, 1.7);
wallSpotRight.position.set(4.5, 4.7, -4.6);
scene.add(wallSpotRight);

const backRim = new THREE.PointLight(0xfde68a, 10, 11, 1.6);
backRim.position.set(0, 2.6, -2.5);
scene.add(backRim);

// --- CHÃO + PAREDE DE ESCRITÓRIO ---
const floorCanvas = document.createElement("canvas");
floorCanvas.width = floorCanvas.height = 512;
const fCtx = floorCanvas.getContext("2d");
fCtx.fillStyle = "#171520";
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
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.84, metalness: 0.1 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 13),
  new THREE.MeshStandardMaterial({ color: 0x1d1a29, roughness: 0.9 })
);
wall.position.set(0, 5.2, -6.65);
wall.receiveShadow = true;
scene.add(wall);

const baseboard = new THREE.Mesh(
  new THREE.BoxGeometry(30, 0.32, 0.16),
  makeToonMat(0x13111a)
);
baseboard.position.set(0, 0.16, -6.55);
scene.add(baseboard);

// Faixas laterais divididas para não cortarem os postes do varal
const wallStripMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
[-5.4, 5.4].forEach((x) => {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.08), wallStripMat);
  strip.position.set(x, 5.85, -6.5);
  scene.add(strip);
});

// Quadro de parede à esquerda
const frameMat = makeToonMat(0x2d3548);
const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.2, 0.09), frameMat);
artFrame.position.set(-5.35, 4.35, -6.48);
addOutline(artFrame, 1.03);
scene.add(artFrame);

const artCanvas = new THREE.Mesh(
  new THREE.PlaneGeometry(1.52, 0.98),
  new THREE.MeshBasicMaterial({ color: 0x2563eb })
);
artCanvas.position.set(-5.35, 4.35, -6.42);
scene.add(artCanvas);

// Prateleira alta com livros/caixas à direita
const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.52), makeToonMat(0x5c3d28));
shelf.position.set(5.2, 4.25, -6.32);
addOutline(shelf, 1.03);
scene.add(shelf);

[
  [-0.82, 0.36, 0.24, 0xf472b6],
  [-0.54, 0.42, 0.22, 0x38bdf8],
  [-0.28, 0.32, 0.22, 0xf59e0b],
  [0.65, 0.26, 0.45, 0x334155]
].forEach(([dx, h, w, hex]) => {
  const book = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.34), makeToonMat(hex));
  book.position.set(5.2 + dx, 4.31 + h / 2, -6.32);
  addOutline(book, 1.04);
  scene.add(book);
});

// --- MESA DE ESCRITÓRIO (ALTURA REAL) ---
const deskGroup = new THREE.Group();
scene.add(deskGroup);

const woodMat = makeToonMat(0x63422b);
const deskEdgeMat = makeToonMat(0x232634);
const darkMat = makeToonMat(0x1f2433);
const shellMat = makeToonMat(0xe8e4dc);
const accentMat = makeToonMat(0xf472b6);
const metalMat = makeToonMat(0x94a3b8);
const brassMat = makeToonMat(0xf59e0b);

const DESK_TOP_Y = 1.32;

const deskTop = makeExtrude(9.6, 3.6, 0.22, 0.12, 0.025, woodMat);
deskTop.position.set(0, DESK_TOP_Y - 0.18, -0.85);
deskGroup.add(deskTop);

const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(9.55, 0.06, 0.06), deskEdgeMat);
deskTrim.position.set(0, DESK_TOP_Y - 0.08, 0.96);
deskGroup.add(deskTrim);

// Pernas até o chão + travessa
[-4.35, 4.35].forEach((x) => {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, DESK_TOP_Y - 0.16, 3.15), deskEdgeMat);
  leg.position.set(x, (DESK_TOP_Y - 0.16) / 2, -0.85);
  leg.castShadow = true;
  leg.receiveShadow = true;
  addOutline(leg, 1.03);
  deskGroup.add(leg);
});

const stretcher = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.1, 0.12), deskEdgeMat);
stretcher.position.set(0, 0.34, -1.9);
deskGroup.add(stretcher);

// Gaveteiro sob a mesa à direita
const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.08, 1.65), makeToonMat(0x262b3b));
cabinet.position.set(3.25, 0.56, -0.85);
cabinet.castShadow = true;
cabinet.receiveShadow = true;
addOutline(cabinet, 1.03);
deskGroup.add(cabinet);

// Tapete de mesa
const deskMat = new THREE.Mesh(
  new THREE.BoxGeometry(4.5, 0.025, 2.45),
  makeToonMat(0x141824)
);
deskMat.position.set(0, DESK_TOP_Y + 0.012, -0.55);
deskMat.receiveShadow = true;
deskGroup.add(deskMat);

// --- PROPS DE ESCRITÓRIO ---
const crate = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.78, 0.98), makeToonMat(0x2b3042));
crate.position.set(3.25, DESK_TOP_Y + 0.39, -1.25);
crate.rotation.y = -0.24;
crate.castShadow = true;
crate.receiveShadow = true;
addOutline(crate, 1.03);
deskGroup.add(crate);

const lid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 1.04), metalMat);
lid.position.set(0, 0.43, 0);
addOutline(lid, 1.03);
crate.add(lid);

const tape = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.07), accentMat);
tape.position.set(0, 0.43, 0);
crate.add(tape);

// Caneca
const mugGroup = new THREE.Group();
mugGroup.position.set(-2.55, DESK_TOP_Y, -0.25);
deskGroup.add(mugGroup);

const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.42, 16), makeToonMat(0xf8fafc));
mugBody.position.y = 0.21;
mugBody.castShadow = true;
addOutline(mugBody, 1.05);
mugGroup.add(mugBody);

const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), new THREE.MeshBasicMaterial({ color: 0x3b2314 }));
coffee.position.y = 0.415;
mugGroup.add(coffee);

const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 16, Math.PI), makeToonMat(0xf8fafc));
handle.rotation.z = -Math.PI / 2;
handle.position.set(0.21, 0.22, 0);
mugGroup.add(handle);

// Porta-canetas + canetas
const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.46, 14), darkMat);
holder.position.set(-3.15, DESK_TOP_Y + 0.23, -0.95);
holder.castShadow = true;
addOutline(holder, 1.05);
deskGroup.add(holder);

[
  [-0.05, 0.02, 0.36, 0xf472b6],
  [0.05, -0.03, 0.32, 0x38bdf8],
  [0.0, 0.07, 0.38, 0xf59e0b]
].forEach(([dx, dz, tilt, hex]) => {
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.65, 8), new THREE.MeshBasicMaterial({ color: hex }));
  pen.position.set(-3.15 + dx, DESK_TOP_Y + 0.45, -0.95 + dz);
  pen.rotation.z = tilt;
  deskGroup.add(pen);
});

// Caderno + pilha de folhas
const notebook = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 1.18), makeToonMat(0x2563eb));
notebook.position.set(2.1, DESK_TOP_Y + 0.035, 0.18);
notebook.rotation.y = 0.22;
notebook.castShadow = true;
addOutline(notebook, 1.03);
deskGroup.add(notebook);

const paperStack = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 1.06), makeToonMat(0xf1f5f9));
paperStack.position.set(-1.95, DESK_TOP_Y + 0.06, -1.35);
paperStack.rotation.y = -0.18;
paperStack.castShadow = true;
addOutline(paperStack, 1.02);
deskGroup.add(paperStack);

// Luminária
const lampGroup = new THREE.Group();
lampGroup.position.set(-3.55, DESK_TOP_Y, -1.85);
deskGroup.add(lampGroup);

const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.09, 16), darkMat);
lampBase.position.y = 0.045;
addOutline(lampBase, 1.04);
lampGroup.add(lampBase);

const lampArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.45, 10), metalMat);
lampArm1.position.set(0.18, 0.72, 0.08);
lampArm1.rotation.z = -0.25;
lampGroup.add(lampArm1);

const lampHead = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 16), darkMat);
lampHead.position.set(0.58, 1.42, 0.35);
lampHead.rotation.set(0.85, 0.3, -0.75);
addOutline(lampHead, 1.05);
lampGroup.add(lampHead);

// --- VARAL ---
const lineGroup = new THREE.Group();
lineGroup.position.set(0, 4.45, -2.15);
scene.add(lineGroup);

const poleMat = makeToonMat(0x2d3548);

[-2.35, 2.35].forEach((x) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.3, 14), poleMat);
  pole.position.set(x, -1.0, 0);
  pole.castShadow = true;
  addOutline(pole, 1.08);
  lineGroup.add(pole);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), brassMat);
  cap.position.set(x, 1.16, 0);
  lineGroup.add(cap);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 14), brassMat);
  foot.position.set(x, -3.12, 0);
  lineGroup.add(foot);
});

const wireMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

[0.62, -0.82].forEach((yBase, rowIdx) => {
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
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), bulbMat);
    bulb.position.set(pt.x, pt.y - 0.09, pt.z + (rowIdx ? 0.02 : 0));
    lineGroup.add(bulb);
  }
});

// --- IMPRESSORA ESTILIZADA + OLED LIMPO ---
const printerGroup = new THREE.Group();
printerGroup.position.set(0, DESK_TOP_Y + 0.025, -0.55);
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

const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.075, 0.08), accentMat);
frontStrip.position.set(0, 0.72, 0.98);
printerGroup.add(frontStrip);

const tray = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.055, 0.58), darkMat);
tray.position.set(0.18, 1.09, 0.36);
tray.rotation.x = 0.25;
addOutline(tray, 1.03);
printerGroup.add(tray);

[
  [0.74, 0xf472b6],
  [0.98, 0x38bdf8],
  [1.22, 0x4ade80]
].forEach(([x, hex]) => {
  const btn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 0.07, 14),
    new THREE.MeshBasicMaterial({ color: hex })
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

function drawOled(statusText, queueCount, pulse = 0) {
  oledCtx.fillStyle = "#061021";
  oledCtx.fillRect(0, 0, 512, 256);

  oledCtx.strokeStyle = "#38bdf8";
  oledCtx.lineWidth = 8;
  oledCtx.strokeRect(12, 12, 488, 232);

  oledCtx.fillStyle = statusText === "PRINTING" ? "#f472b6" : statusText === "PAUSED" ? "#f59e0b" : "#4ade80";
  oledCtx.beginPath();
  oledCtx.arc(54, 54, 12, 0, Math.PI * 2);
  oledCtx.fill();

  oledCtx.fillStyle = "#94a3b8";
  oledCtx.font = "700 24px monospace";
  oledCtx.textAlign = "left";
  oledCtx.fillText("LIVE-PRINTER v2", 82, 62);

  oledCtx.fillStyle = "#e0f2fe";
  oledCtx.font = "800 54px sans-serif";
  oledCtx.textAlign = "center";
  oledCtx.fillText(statusText, 256, 134);

  oledCtx.fillStyle = "#0f172a";
  oledCtx.fillRect(44, 168, 424, 34);
  const fillW = statusText === "PRINTING" ? 120 + (Math.sin(pulse * 5) * 0.5 + 0.5) * 304 : Math.min(424, 68 + queueCount * 42);
  oledCtx.fillStyle = statusText === "PRINTING" ? "#f472b6" : "#38bdf8";
  oledCtx.fillRect(44, 168, fillW, 34);

  oledCtx.fillStyle = "#f8fafc";
  oledCtx.font = "700 21px monospace";
  oledCtx.fillText(`FILA ${queueCount}`, 256, 192);

  oledTex.needsUpdate = true;
}

const oledGroup = new THREE.Group();
oledGroup.position.set(-0.88, 1.24, 0.72);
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

// --- FILA, IMPRESSÃO E VARAL ---
const queue = [];
const hungPhotos = [];
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;

function getOledStatus() {
  if (isPaused) return "PAUSED";
  if (isPrinting) return "PRINTING";
  return "ONLINE";
}

function updateHud() {
  counterEl.textContent = `${totalPrinted} FOTOS`;
  queuePillEl.textContent = `Fila: ${queue.length}`;
  queuePillEl.classList.toggle("is-busy", isPrinting || queue.length > 0);
  drawOled(getOledStatus(), queue.length, 0);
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
    new THREE.BoxGeometry(0.66, 0.8, 0.03),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  addOutline(card, 1.04);

  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.08), brassMat);
  clip.position.set(0, 0.43, 0.01);
  card.add(clip);

  const slotIndex = hungPhotos.length % 10;
  const row = slotIndex < 5 ? 0 : 1;
  const col = slotIndex % 5;
  card.position.set(-1.7 + col * 0.85, row === 0 ? 4.82 : 3.38, -2.08);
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
    new THREE.BoxGeometry(0.66, 0.8, 0.025),
    new THREE.MeshBasicMaterial({ map: makePhotoTexture(handle) })
  );
  sheet.position.set(0.18, DESK_TOP_Y + 1.15, -0.35);
  scene.add(sheet);

  const start = performance.now();
  const duration = 850;
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    sheet.position.y = DESK_TOP_Y + 1.15 + t * 0.72;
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

  if (isPrinting) {
    drawOled("PRINTING", queue.length, t);
  }

  for (const item of hungPhotos) {
    item.mesh.rotation.z = Math.sin(t * 1.8 + item.phase) * 0.06;
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();
