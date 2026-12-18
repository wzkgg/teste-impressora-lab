import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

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

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0907);
scene.fog = new THREE.FogExp2(0x0b0907, 0.032);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.55, 8.6);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.55, -0.8);
controls.minDistance = 4.2;
controls.maxDistance = 15;
controls.maxPolarAngle = Math.PI * 0.52;
controls.update();

// Iluminação de estúdio
scene.add(new THREE.AmbientLight(0xdbeafe, 0.35));

const keySpot = new THREE.SpotLight(0xfff1d6, 26, 26, Math.PI / 4.2, 0.72, 1.3);
keySpot.position.set(1.5, 8.2, 4.2);
keySpot.castShadow = true;
keySpot.shadow.mapSize.set(1024, 1024);
keySpot.shadow.bias = -0.0004;
keySpot.target.position.set(0, 0.7, -0.35);
scene.add(keySpot, keySpot.target);

const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
rimLight.position.set(-5, 4.5, -5);
scene.add(rimLight);

// Chão e disco de estúdio
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(14, 64),
  new THREE.MeshStandardMaterial({ color: 0x120f0b, roughness: 0.78, metalness: 0.14 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const studioRing = new THREE.Mesh(
  new THREE.RingGeometry(2.55, 2.66, 64),
  new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
);
studioRing.rotation.x = -Math.PI / 2;
studioRing.position.set(0, 0.015, -0.35);
scene.add(studioRing);

// Varal + lâmpadas
const lineGroup = new THREE.Group();
lineGroup.position.set(0, 3.85, -1.85);
scene.add(lineGroup);

const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.35, metalness: 0.8 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.28, metalness: 0.88 });

[-2.35, 2.35].forEach((x) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 5.4, 16), poleMat);
  pole.position.set(x, -1.15, 0);
  pole.castShadow = true;
  lineGroup.add(pole);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), brassMat);
  cap.position.set(x, 1.56, 0);
  lineGroup.add(cap);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 18), brassMat);
  foot.position.set(x, -3.82, 0);
  lineGroup.add(foot);
});

const wireMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 });
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe5a3 });

[0.88, -0.72].forEach((yBase, rowIdx) => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.35, yBase, 0),
    new THREE.Vector3(-1.15, yBase - 0.18, 0.06),
    new THREE.Vector3(0, yBase - 0.24, 0.08),
    new THREE.Vector3(1.15, yBase - 0.18, 0.06),
    new THREE.Vector3(2.35, yBase, 0)
  ]);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.016, 8, false), wireMat);
  lineGroup.add(wire);

  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const pt = curve.getPoint(t);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), bulbMat);
    bulb.position.set(pt.x, pt.y - 0.08, pt.z + (rowIdx ? 0.02 : 0));
    lineGroup.add(bulb);
  }
});

// Impressora detalhada em camadas
const printerGroup = new THREE.Group();
printerGroup.position.set(0, 0, -0.35);
scene.add(printerGroup);

const rubberMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.88, metalness: 0.08 });
const chassisMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.42, metalness: 0.35 });
const shellMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.48, metalness: 0.06 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.92 });

const footGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.1, 16);
[
  [-1.15, 0.05, -0.78],
  [1.15, 0.05, -0.78],
  [-1.15, 0.05, 0.78],
  [1.15, 0.05, 0.78]
].forEach(([x, y, z]) => {
  const foot = new THREE.Mesh(footGeo, rubberMat);
  foot.position.set(x, y, z);
  foot.castShadow = true;
  foot.receiveShadow = true;
  printerGroup.add(foot);
});

const base = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.2, 2.24), chassisMat);
base.position.y = 0.18;
base.castShadow = true;
base.receiveShadow = true;
printerGroup.add(base);

const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.56, 2.04), shellMat);
lowerBody.position.y = 0.56;
lowerBody.castShadow = true;
lowerBody.receiveShadow = true;
printerGroup.add(lowerBody);

const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.32, 1.86), shellMat);
upperDeck.position.set(0, 0.98, -0.04);
upperDeck.castShadow = true;
upperDeck.receiveShadow = true;
printerGroup.add(upperDeck);

const trimBar = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.05, 0.06), brassMat);
trimBar.position.set(0, 0.85, 1.02);
printerGroup.add(trimBar);

const slotFrame = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 0.36), chassisMat);
slotFrame.position.set(0, 1.18, -0.14);
printerGroup.add(slotFrame);

const rollerGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.76, 14);
rollerGeo.rotateZ(Math.PI / 2);
[-0.04, 0.04].forEach((zOff) => {
  const roller = new THREE.Mesh(rollerGeo, chromeMat);
  roller.position.set(0, 1.24, -0.14 + zOff);
  printerGroup.add(roller);
});

const frontLightBar = new THREE.Mesh(
  new THREE.BoxGeometry(1.88, 0.065, 0.05),
  new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
);
frontLightBar.position.set(0, 0.66, 1.04);
printerGroup.add(frontLightBar);

// OLED
function makeOledTexture(label = "READY", sub = "0 FILA") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#08131d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "700 54px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, canvas.width / 2, 116);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "600 30px sans-serif";
  ctx.fillText(sub, canvas.width / 2, 182);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const oledMat = new THREE.MeshBasicMaterial({ map: makeOledTexture("READY", "FILA 0") });
const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.08), chassisMat);
bezel.position.set(-0.92, 1.24, 0.66);
bezel.rotation.set(-0.48, 0.22, 0.04);
printerGroup.add(bezel);

const oledPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.44), oledMat);
oledPlane.position.set(-0.92, 1.25, 0.71);
oledPlane.rotation.set(-0.48, 0.22, 0.04);
printerGroup.add(oledPlane);

const ledStatus = new THREE.Mesh(
  new THREE.SphereGeometry(0.055, 12, 12),
  new THREE.MeshBasicMaterial({ color: 0x4ade80 })
);
ledStatus.position.set(1.02, 1.18, 0.74);
printerGroup.add(ledStatus);

// Partículas de poeira/estúdio
const dustCount = 120;
const dustPos = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 12;
  dustPos[i * 3 + 1] = 0.4 + Math.random() * 6;
  dustPos[i * 3 + 2] = -6 + Math.random() * 9;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
const dustPoints = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({ color: 0xfde68a, size: 0.045, transparent: true, opacity: 0.45 })
);
scene.add(dustPoints);

// Fila e fotos no varal
const queue = [];
const hungPhotos = [];
let isPaused = false;
let isPrinting = false;
let totalPrinted = 0;

function updateHud() {
  counterEl.textContent = `${totalPrinted} FOTOS`;
  queuePillEl.textContent = `Fila: ${queue.length}`;
  queuePillEl.classList.toggle("is-busy", isPrinting || queue.length > 0);
  oledMat.map.dispose();
  oledMat.map = makeOledTexture(isPaused ? "PAUSED" : isPrinting ? "PRINTING" : "READY", `FILA ${queue.length}`);
  oledMat.needsUpdate = true;
}

function makePhotoTexture(handle) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 310;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f8fafc";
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
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 })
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
    new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.6 })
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

  dustPoints.rotation.y = t * 0.02;
  for (const item of hungPhotos) {
    item.mesh.rotation.z = Math.sin(t * 1.6 + item.phase) * 0.045;
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();
