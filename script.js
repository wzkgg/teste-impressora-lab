import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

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

const MODEL_GLB_URL = "./assets/printer.glb";

// --- TEXTURAS PROCEDURAIS ---
function createWallTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#141312";
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 16 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgba(${v},${v - 1},${v - 2},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Painéis sutis tipo estúdio/quarto
  ctx.strokeStyle = "rgba(255,255,255,0.04)";
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 488);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createDeskTexture() {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");

  const grad = ctx.createRadialGradient(size / 2, size / 2, 30, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "#2b251f");
  grad.addColorStop(0.45, "#191512");
  grad.addColorStop(1, "#0b0908");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Sombra de contato (AO fake) sob o centro da impressora
  const ao = ctx.createRadialGradient(size / 2, size / 2 + 24, 20, size / 2, size / 2 + 24, 240);
  ao.addColorStop(0, "rgba(0,0,0,0.82)");
  ao.addColorStop(0.65, "rgba(0,0,0,0.35)");
  ao.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlasticMaps(baseHex, grainStrength = 14) {
  const size = 512;
  const cCanvas = document.createElement("canvas");
  const bCanvas = document.createElement("canvas");
  cCanvas.width = bCanvas.width = cCanvas.height = bCanvas.height = size;
  const cCtx = cCanvas.getContext("2d");
  const bCtx = bCanvas.getContext("2d");

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  const cImg = cCtx.getImageData(0, 0, size, size);
  const bImg = bCtx.getImageData(0, 0, size, size);
  for (let i = 0; i < cImg.data.length; i += 4) {
    const n = (Math.random() - 0.5) * grainStrength;
    cImg.data[i] = Math.max(0, Math.min(255, cImg.data[i] + n));
    cImg.data[i + 1] = Math.max(0, Math.min(255, cImg.data[i + 1] + n));
    cImg.data[i + 2] = Math.max(0, Math.min(255, cImg.data[i + 2] + n));
    const bv = Math.max(0, Math.min(255, 128 + n * 2));
    bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bv;
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(cCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function createRoundedRectShape(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function makeBeveledChassis(width, depth, height, radius, bevelSize, material) {
  const shape = createRoundedRectShape(width - bevelSize * 2, depth - bevelSize * 2, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, height - bevelSize * 2),
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 12
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// --- CENA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090807);
scene.fog = new THREE.FogExp2(0x090807, 0.03);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0.35, 2.45, 8.2);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
container.appendChild(renderer.domElement);

try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
} catch (_) {}

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.55, -0.8);
controls.minDistance = 4.0;
controls.maxDistance = 14.5;
controls.maxPolarAngle = Math.PI * 0.51;
controls.update();

// Luzes
scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x1c1610, 0.48));

const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.7);
keyLight.position.set(3.4, 7.5, 4.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
rimLight.position.set(-5.2, 4.0, -4.6);
scene.add(rimLight);

// --- CENÁRIO DE BANCADA + PAREDE (TIRA O VAZIO DE "GAME") ---
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(16, 64),
  new THREE.MeshStandardMaterial({ map: createDeskTexture(), roughness: 0.84, metalness: 0.12 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const backWall = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 10),
  new THREE.MeshStandardMaterial({ map: createWallTexture(), roughness: 0.92, metalness: 0.05 })
);
backWall.position.set(0, 4.2, -5.8);
backWall.receiveShadow = true;
scene.add(backWall);

// Rodapé e cabo de energia saindo atrás da impressora
const baseboard = new THREE.Mesh(
  new THREE.BoxGeometry(24, 0.35, 0.18),
  new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7, metalness: 0.25 })
);
baseboard.position.set(0, 0.175, -5.7);
scene.add(baseboard);

const cordCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.45, 0.32, -1.35),
  new THREE.Vector3(0.95, 0.06, -2.5),
  new THREE.Vector3(1.5, 0.04, -4.2),
  new THREE.Vector3(1.75, 0.35, -5.68)
]);
const powerCord = new THREE.Mesh(
  new THREE.TubeGeometry(cordCurve, 32, 0.032, 8, false),
  new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.85, metalness: 0.1 })
);
powerCord.castShadow = true;
scene.add(powerCord);

// --- VARAL ---
const lineGroup = new THREE.Group();
lineGroup.position.set(0, 3.85, -1.85);
scene.add(lineGroup);

const poleMat = new THREE.MeshStandardMaterial({ color: 0x28303d, roughness: 0.38, metalness: 0.82 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59b4b, roughness: 0.34, metalness: 0.86 });

[-2.35, 2.35].forEach((x) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 5.4, 20), poleMat);
  pole.position.set(x, -1.15, 0);
  pole.castShadow = true;
  lineGroup.add(pole);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), brassMat);
  cap.position.set(x, 1.56, 0);
  lineGroup.add(cap);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 20), brassMat);
  foot.position.set(x, -3.82, 0);
  lineGroup.add(foot);
});

const wireMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.65 });
const bulbMat = new THREE.MeshStandardMaterial({
  color: 0xffe6a8,
  emissive: 0xffb74d,
  emissiveIntensity: 0.85,
  roughness: 0.3
});

[0.88, -0.72].forEach((yBase, rowIdx) => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.35, yBase, 0),
    new THREE.Vector3(-1.15, yBase - 0.18, 0.06),
    new THREE.Vector3(0, yBase - 0.24, 0.08),
    new THREE.Vector3(1.15, yBase - 0.18, 0.06),
    new THREE.Vector3(2.35, yBase, 0)
  ]);
  lineGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.015, 8, false), wireMat));
  for (let i = 1; i <= 6; i++) {
    const pt = curve.getPoint(i / 7);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 14), bulbMat);
    bulb.position.set(pt.x, pt.y - 0.085, pt.z + (rowIdx ? 0.02 : 0));
    lineGroup.add(bulb);
  }
});

// --- IMPRESSORA (FALLBACK PROCEDURAL + SLOT PARA .GLB) ---
const printerGroup = new THREE.Group();
printerGroup.position.set(0, 0, -0.35);
scene.add(printerGroup);

const fallbackPrinterGroup = new THREE.Group();
printerGroup.add(fallbackPrinterGroup);

const shellMaps = createPlasticMaps("#ded8cc", 14);
const chassisMaps = createPlasticMaps("#232730", 18);
const rubberMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.92, metalness: 0.05 });
const chassisMat = new THREE.MeshStandardMaterial({ map: chassisMaps.map, bumpMap: chassisMaps.bumpMap, bumpScale: 0.015, roughness: 0.65, metalness: 0.35 });
const shellMat = new THREE.MeshStandardMaterial({ map: shellMaps.map, bumpMap: shellMaps.bumpMap, bumpScale: 0.012, roughness: 0.68, metalness: 0.08 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.9 });

const footGeo = new THREE.CylinderGeometry(0.15, 0.18, 0.1, 18);
[[-1.18, 0.05, -0.78], [1.18, 0.05, -0.78], [-1.18, 0.05, 0.78], [1.18, 0.05, 0.78]].forEach(([x, y, z]) => {
  const foot = new THREE.Mesh(footGeo, rubberMat);
  foot.position.set(x, y, z);
  foot.castShadow = true;
  fallbackPrinterGroup.add(foot);
});

const baseMesh = makeBeveledChassis(2.96, 2.26, 0.2, 0.14, 0.03, chassisMat);
baseMesh.position.y = 0.1;
fallbackPrinterGroup.add(baseMesh);

const bodyMesh = makeBeveledChassis(2.78, 2.06, 0.56, 0.18, 0.045, shellMat);
bodyMesh.position.y = 0.32;
fallbackPrinterGroup.add(bodyMesh);

const deckMesh = makeBeveledChassis(2.58, 1.84, 0.28, 0.14, 0.035, shellMat);
deckMesh.position.set(0, 0.9, -0.05);
fallbackPrinterGroup.add(deckMesh);

const trimBar = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.04, 0.045), brassMat);
trimBar.position.set(0, 0.84, 1.02);
fallbackPrinterGroup.add(trimBar);

const slotFrame = makeBeveledChassis(1.96, 0.36, 0.12, 0.05, 0.015, chassisMat);
slotFrame.position.set(0, 1.18, -0.14);
fallbackPrinterGroup.add(slotFrame);

const rollerGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.78, 16);
rollerGeo.rotateZ(Math.PI / 2);
[-0.045, 0.045].forEach((zOff) => {
  const roller = new THREE.Mesh(rollerGeo, chromeMat);
  roller.position.set(0, 1.25, -0.14 + zOff);
  fallbackPrinterGroup.add(roller);
});

// OLED
function makeOledTexture(label = "READY", sub = "FILA 0") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#07111a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 5;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "700 52px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, canvas.width / 2, 114);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 28px sans-serif";
  ctx.fillText(sub, canvas.width / 2, 180);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const oledMat = new THREE.MeshPhysicalMaterial({
  map: makeOledTexture("READY", "FILA 0"),
  emissiveMap: makeOledTexture("READY", "FILA 0"),
  emissive: new THREE.Color(0x38bdf8),
  emissiveIntensity: 0.42,
  roughness: 0.12,
  clearcoat: 0.9
});

const bezel = makeBeveledChassis(0.94, 0.1, 0.56, 0.06, 0.015, chassisMat);
bezel.rotation.x = Math.PI / 2 - 0.48;
bezel.rotation.y = 0.22;
bezel.position.set(-0.92, 1.24, 0.66);
printerGroup.add(bezel);

const oledPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.43), oledMat);
oledPlane.position.set(-0.92, 1.25, 0.72);
oledPlane.rotation.set(-0.48, 0.22, 0.04);
printerGroup.add(oledPlane);

// Tentativa opcional de carregar modelo .glb real
const gltfLoader = new GLTFLoader();
gltfLoader.load(
  MODEL_GLB_URL,
  (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.95 / maxDim;
    model.scale.setScalar(scale);
    box.setFromObject(model);
    model.position.set(0, -box.min.y, 0);
    fallbackPrinterGroup.visible = false;
    printerGroup.add(model);
  },
  undefined,
  () => {
    // Sem ./assets/printer.glb: mantém o fallback procedural sem erro fatal
  }
);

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
  oledMat.emissiveMap?.dispose();
  oledMat.map = nextTex;
  oledMat.emissiveMap = nextTex;
  oledMat.needsUpdate = true;
}

function makePhotoTexture(handle) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 310;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, c.width, c.height);
  const grad = ctx.createLinearGradient(0, 0, 256, 220);
  grad.addColorStop(0, "#1e293b");
  grad.addColorStop(1, "#0f172a");
  ctx.fillStyle = grad;
  ctx.fillRect(18, 18, 220, 205);
  ctx.fillStyle = "#fbbf24";
  ctx.font = "700 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LIVE", 128, 128);
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 22px sans-serif";
  ctx.fillText(handle || "@viewer", 128, 266);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function spawnPhotoOnLine(handle) {
  const tex = makePhotoTexture(handle);
  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.82, 0.025),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 })
  );
  const slotIndex = hungPhotos.length % 10;
  const row = slotIndex < 5 ? 0 : 1;
  const col = slotIndex % 5;
  card.position.set(-1.7 + col * 0.85, row === 0 ? 4.35 : 2.75, -1.78);
  card.castShadow = true;
  scene.add(card);

  const old = hungPhotos.find((p) => p.slotIndex === slotIndex);
  if (old) {
    scene.remove(old.mesh);
    old.mesh.material.map.dispose();
    old.mesh.material.dispose();
    old.mesh.geometry.dispose();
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

  const sheetTex = makePhotoTexture(handle);
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.82, 0.02),
    new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.68 })
  );
  sheet.position.set(0, 1.25, -0.45);
  scene.add(sheet);

  const start = performance.now();
  const duration = 900;
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    sheet.position.y = 1.25 + t * 0.72;
    sheet.position.z = -0.45 + t * 0.55;
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      scene.remove(sheet);
      sheetTex.dispose();
      sheet.material.dispose();
      sheet.geometry.dispose();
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
    item.mesh.rotation.z = Math.sin(t * 1.6 + item.phase) * 0.045;
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();
