import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';

const PC_LOCAL_IP = '192.168.1.6';
const STORAGE_HANDLE_KEY = 'tiktok_live_target_handle';
const STORAGE_WS_KEY = 'printer_ws_url';
const STORAGE_PAUSED_KEY = 'tiktok_live_paused';

const TOTAL_LINES = 12;
const MAX_QUEUE_FRONT = 40;
const COMMENT_COOLDOWN_MS = 12000;
const EJECT_Z_LIMIT = 5.4;

const TIER_META = {
  comentar: {
    label: 'PRINT', sub: 'comentar', badge: '💬', border: '#cbd5e1',
    bgTop: '#f8fafc', bgBot: '#e2e8f0', ink: '#0f172a', accent: 0x94a3b8,
    coins: 0, prio: 1, gray: true
  },
  colorida: {
    label: 'COLORIDA', sub: 'seguir / rosa', badge: '✨', border: '#38bdf8',
    bgTop: '#e0f2fe', bgBot: '#bae6fd', ink: '#0f172a', accent: 0x38bdf8,
    coins: 1, prio: 2, gray: false
  },
  especial: {
    label: 'ESPECIAL', sub: 'full page', badge: '⚡', border: '#c084fc',
    bgTop: '#f3e8ff', bgBot: '#ddd6fe', ink: '#1e1b4b', accent: 0xc084fc,
    coins: 10, prio: 3, gray: false
  },
  premium: {
    label: 'GOLD FRAME', sub: 'premium', badge: '💎', border: '#fbbf24',
    bgTop: '#2b1e07', bgBot: '#140e04', ink: '#fef08a', accent: 0xfbbf24,
    coins: 100, prio: 4, gray: false
  },
  lendaria: {
    label: 'LEGENDARY', sub: 'galáxia', badge: '👑', border: '#ff4d8d',
    bgTop: '#2d0c3b', bgBot: '#12071c', ink: '#ffd04d', accent: 0xff4d8d,
    coins: 1000, prio: 5, gray: false
  }
};

function resolveWsUrl() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = (params.get('ws') || '').trim();
  let saved = '';
  try {
    if (fromQuery) localStorage.setItem(STORAGE_WS_KEY, fromQuery);
    saved = localStorage.getItem(STORAGE_WS_KEY) || '';
  } catch {}
  if (fromQuery) return fromQuery;
  if (saved) return saved;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return 'ws://localhost:3001';
  return `ws://${PC_LOCAL_IP}:3001`;
}

let WS_URL = resolveWsUrl();

// --- 1. LIMPEZA DE HUD ANTIGO E MONTAGEM LIMPA ---
function mountCleanHud() {
  document.querySelectorAll('[data-legacy-hud], #hud, .live-panel, .overlay-ui').forEach((el) => el.remove());

  let container = document.getElementById('canvas-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'canvas-container';
    document.body.prepend(container);
  }
  container.innerHTML = '';

  let style = document.getElementById('lp-style');
  if (!style) {
    style = document.createElement('style');
    style.id = 'lp-style';
    document.head.appendChild(style);
  }

  style.textContent = `
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #1d1108; font-family: system-ui, -apple-system, sans-serif; color: #f8fafc; user-select: none; }
    #canvas-container { position: fixed; inset: 0; z-index: 1; }
    .lp-hud { position: fixed; inset: 0; z-index: 20; pointer-events: none; display: flex; flex-direction: column; justify-content: space-between; padding: 12px; }
    .lp-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
    .lp-left { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
    .lp-right { display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
    .lp-pill { pointer-events: auto; background: rgba(18, 12, 7, 0.88); border: 1.5px solid rgba(251, 191, 36, 0.55); border-radius: 12px; padding: 6px 12px; font-weight: 800; font-size: 12px; box-shadow: 0 6px 18px rgba(0,0,0,.45); backdrop-filter: blur(6px); }
    .lp-status { border-radius: 999px; padding: 7px 16px; font-size: 13px; color: #fef3c7; max-width: 340px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lp-tiers-mini { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 5px; max-width: 340px; }
    .lp-tag { background: rgba(18, 12, 7, 0.84); border: 1px solid rgba(255,255,255,.22); border-radius: 999px; padding: 3px 8px; font-size: 10px; font-weight: 700; transition: transform .15s, box-shadow .15s; }
    .lp-tag.active { transform: scale(1.06); box-shadow: 0 0 12px rgba(251,191,36,.75); border-color: #fde047; }
    #lp-toggle { pointer-events: auto; background: #0f172a; color: #f8fafc; border: 1px solid rgba(148,163,184,.45); border-radius: 12px; padding: 8px 12px; font-weight: 800; font-size: 12px; cursor: pointer; }
    #lp-drawer { display: none; pointer-events: auto; width: 274px; padding: 12px; border-radius: 14px; background: rgba(15,23,42,.96); border: 1px solid rgba(255,255,255,.18); flex-direction: column; gap: 7px; box-shadow: 0 14px 30px rgba(0,0,0,.6); }
    #lp-drawer.open { display: flex; }
    #lp-drawer input { padding: 7px 9px; border-radius: 9px; border: 1px solid #334155; background: #020617; color: #fff; font-size: 12px; }
    #lp-drawer button { padding: 7px 10px; border-radius: 9px; border: 0; font-weight: 700; font-size: 12px; cursor: pointer; color: #fff; background: #1e293b; }
    #lp-drawer .primary { background: #f59e0b; color: #111827; }
    #lp-ws-status { font-size: 11px; color: #cbd5e1; word-break: break-all; line-height: 1.35; }
    .lp-bottom { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    #lp-pause { pointer-events: auto; width: 54px; height: 54px; border-radius: 999px; border: 2px solid rgba(255,255,255,.55); background: rgba(24,24,28,.82); color: #fff; font-size: 20px; font-weight: 900; cursor: pointer; box-shadow: 0 8px 20px rgba(0,0,0,.5); }
    #lp-pause.paused { background: rgba(217,119,6,.95); border-color: #fef08a; }
  `;

  document.getElementById('lp-root')?.remove();
  const root = document.createElement('div');
  root.id = 'lp-root';
  root.innerHTML = `
    <div class="lp-hud">
      <div class="lp-top">
        <div class="lp-left">
          <button id="lp-toggle" type="button">☰ Live / Lab</button>
          <div id="lp-drawer">
            <input id="lp-handle" type="text" placeholder="@ da live (ex: usuario)" />
            <button id="lp-apply" class="primary" type="button">Aplicar @</button>
            <input id="lp-ws-input" type="text" placeholder="ws://192.168.1.6:3001" />
            <button id="lp-ws-apply" type="button">Salvar e reconectar WS</button>
            <button id="lp-test" type="button">Testar foto (fila local)</button>
            <button id="lp-sim" type="button">Simular próxima faixa</button>
            <button id="lp-clear" type="button">Limpar fila</button>
            <div id="lp-ws-status">Conectando…</div>
          </div>
        </div>
        <div class="lp-right">
          <div class="lp-pill" id="lp-queue">🖨️ 0 in queue</div>
          <div class="lp-pill lp-status" id="lp-status">Aguardando impressão…</div>
          <div class="lp-tiers-mini">
            <span class="lp-tag" data-tier="comentar">💬 PRINT 0+</span>
            <span class="lp-tag" data-tier="colorida">✨ COLOR 1+</span>
            <span class="lp-tag" data-tier="especial">⚡ ESP 10+</span>
            <span class="lp-tag" data-tier="premium">💎 GOLD 100+</span>
            <span class="lp-tag" data-tier="lendaria">👑 LEG 1000+</span>
          </div>
        </div>
      </div>
      <div class="lp-bottom">
        <div class="lp-pill" id="lp-total">0 impressas</div>
        <button id="lp-pause" type="button" title="Pausar / Retomar">II</button>
        <div class="lp-pill" id="lp-target">@ —</div>
      </div>
    </div>
  `;
  document.body.appendChild(root);
  return container;
}

const container = mountCleanHud();

// --- 2. CENA 3D TOP-DOWN + MECÂNICA DE IMPRESSORA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1d1108);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
function updateCamera() {
  const portrait = window.innerHeight > window.innerWidth;
  camera.fov = portrait ? 48 : 42;
  camera.position.set(0, portrait ? 11.6 : 10.4, portrait ? 2.6 : 2.2);
  camera.lookAt(0, 0, 0.65);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
updateCamera();

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xfff3dc, 0x3b1e0c, 1.25));
const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
keyLight.position.set(2.8, 12, 3.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

function createWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#75401a';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = 'rgba(28,12,3,0.28)';
    ctx.fillRect(0, y, 512, 3);
  }
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(45,20,6,0.12)' : 'rgba(225,155,95,0.08)';
    ctx.fillRect(0, i * 10 + Math.sin(i) * 2, 512, 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const desk = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 26),
  new THREE.MeshStandardMaterial({ map: createWoodTexture(), roughness: 0.72, metalness: 0.05 })
);
desk.rotation.x = -Math.PI / 2;
desk.position.y = -0.25;
desk.receiveShadow = true;
scene.add(desk);

function createTractorPaperTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f2eb';
  ctx.fillRect(0, 0, 512, 1024);
  ctx.fillStyle = '#e5dfd3';
  ctx.fillRect(0, 0, 46, 1024);
  ctx.fillRect(466, 0, 46, 1024);
  ctx.fillStyle = '#2a1a0e';
  for (let y = 24; y < 1024; y += 48) {
    ctx.beginPath();
    ctx.arc(23, y, 8.5, 0, Math.PI * 2);
    ctx.arc(489, y, 8.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const paperTex = createTractorPaperTexture();
const paperMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(4.5, 12.6),
  new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.86 })
);
paperMesh.rotation.x = -Math.PI / 2;
paperMesh.position.set(0, -0.08, 0.55);
paperMesh.receiveShadow = true;
scene.add(paperMesh);

// Estrutura mecânica da impressora (guias, suportes, rolete, trilho e carro)
const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e232b, roughness: 0.4, metalness: 0.82 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.92 });

[-2.28, 2.28].forEach((gx) => {
  const guide = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 11.6), frameMat);
  guide.position.set(gx, 0.01, 0.65);
  guide.castShadow = true;
  scene.add(guide);
});

const gantryGroup = new THREE.Group();
gantryGroup.position.set(0, 0.52, -1.65);
scene.add(gantryGroup);

// Suportes laterais do pórtico
[-3.35, 3.35].forEach((sx) => {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 1.15), frameMat);
  post.position.set(sx, -0.18, 0);
  post.castShadow = true;
  gantryGroup.add(post);
});

// Trilhos duplos + rolete
const railFront = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 0.32), frameMat);
railFront.position.set(0, 0.05, 0.26);
railFront.castShadow = true;
gantryGroup.add(railFront);

const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.7, 16), chromeMat);
rod.rotation.z = Math.PI / 2;
rod.position.set(0, 0.05, -0.05);
gantryGroup.add(rod);

const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.2, 24), frameMat);
roller.rotation.z = Math.PI / 2;
roller.position.set(0, -0.26, 0.52);
gantryGroup.add(roller);

// Carro de impressão móvel (X)
const headGroup = new THREE.Group();
headGroup.position.set(0, 0.08, 0.15);
gantryGroup.add(headGroup);

const headBody = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.92), frameMat);
headBody.castShadow = true;
headGroup.add(headBody);

const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), chromeMat);
nozzle.rotation.x = Math.PI;
nozzle.position.set(0, -0.34, 0.12);
headGroup.add(nozzle);

const ledMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
const led = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), ledMat);
led.position.set(0, 0.35, 0.48);
headGroup.add(led);

// --- 3. ÁUDIO & PARTÍCULAS ---
let audioCtx = null;
function playTick(freq = 640, dur = 0.035, vol = 0.025) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  } catch {}
}

const particles = [];
function spawnBurst(pos, hex, count = 18) {
  const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 1 }));
    m.position.set(pos.x + (Math.random() - 0.5) * 2.4, 0.35, pos.z);
    m.userData = {
      vx: (Math.random() - 0.5) * 4.5,
      vy: Math.random() * 3.2 + 1.2,
      vz: (Math.random() - 0.5) * 4.5,
      life: 1
    };
    scene.add(m);
    particles.push(m);
  }
}

// --- 4. FILA, TEXTURA E IMPRESSÃO ---
const queue = [];
const commentCooldown = new Map();
const retiringJobs = [];
let totalPrinted = 0;
let isPaused = false;
try { isPaused = localStorage.getItem(STORAGE_PAUSED_KEY) === '1'; } catch {}

let currentJob = null;
let isStartingJob = false;
let jobSeq = 0;
let socket = null;
let reconnectTimer = null;
let reconnectAttempt = 0;
let simIndex = 0;

const queueEl = document.getElementById('lp-queue');
const statusEl = document.getElementById('lp-status');
const totalEl = document.getElementById('lp-total');
const targetEl = document.getElementById('lp-target');
const pauseBtn = document.getElementById('lp-pause');
const wsStatusEl = document.getElementById('lp-ws-status');

function highlightTierCard(tier) {
  document.querySelectorAll('.lp-tag').forEach((el) => {
    el.classList.toggle('active', Boolean(tier && el.dataset.tier === tier));
  });
}

function normalizeTier(tier, coins = 0, eventClass = '') {
  const k = String(eventClass || tier || '').toLowerCase();
  if (TIER_META[k]) return k;
  const n = Number(coins) || 0;
  if (n >= 1000) return 'lendaria';
  if (n >= 100) return 'premium';
  if (n >= 10) return 'especial';
  if (n >= 1) return 'colorida';
  return 'comentar';
}

function syncHud() {
  queueEl.textContent = `🖨️ ${queue.length} in queue`;
  totalEl.textContent = `${totalPrinted} impressas`;
  pauseBtn.textContent = isPaused ? '▶' : 'II';
  pauseBtn.classList.toggle('paused', isPaused);

  if (currentJob) {
    statusEl.textContent = `Printing ${currentJob.username} • ${currentJob.line}/${TOTAL_LINES}`;
    highlightTierCard(currentJob.tier);
    ledMat.color.setHex(isPaused ? 0xf59e0b : currentJob.meta.accent);
  } else if (isPaused) {
    statusEl.textContent = 'Pausado';
    highlightTierCard(null);
    ledMat.color.setHex(0xf59e0b);
  } else if (queue.length > 0) {
    statusEl.textContent = `Próximo: ${queue[0].username}`;
    highlightTierCard(queue[0].tier);
    ledMat.color.setHex(0x38bdf8);
  } else {
    statusEl.textContent = 'Aguardando impressão…';
    highlightTierCard(null);
    ledMat.color.setHex(0x22c55e);
  }
}

function loadImageSafe(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const t = setTimeout(() => { img.src = ''; resolve(null); }, 2500);
    img.onload = () => { clearTimeout(t); resolve(img.naturalWidth > 0 ? img : null); };
    img.onerror = () => { clearTimeout(t); resolve(null); };
    img.src = url;
  });
}

function createJobSurface() {
  const canvas = document.createElement('canvas');
  canvas.width = 680;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

function renderJobSurface(job, progress) {
  const { ctx, texture } = job.surface;
  const meta = job.meta;
  ctx.clearRect(0, 0, 680, 480);

  const grad = ctx.createLinearGradient(0, 0, 0, 480);
  grad.addColorStop(0, meta.bgTop);
  grad.addColorStop(1, meta.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 680, 480);

  ctx.strokeStyle = meta.border;
  ctx.lineWidth = 16;
  ctx.strokeRect(14, 14, 652, 452);

  if (job.tier === 'lendaria' || job.tier === 'premium') {
    ctx.fillStyle = 'rgba(255, 232, 140, 0.35)';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(42 + ((i * 113) % 596), 38 + ((i * 71) % 270), 8, 8);
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(118, 138, 66, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (job.avatarImg) {
    try {
      if (meta.gray) ctx.filter = 'grayscale(100%) contrast(1.15)';
      ctx.drawImage(job.avatarImg, 52, 72, 132, 132);
      ctx.filter = 'none';
    } catch { ctx.filter = 'none'; }
  } else {
    ctx.fillStyle = '#334155';
    ctx.fillRect(52, 72, 132, 132);
    ctx.fillStyle = '#fff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(job.username.slice(1, 3).toUpperCase(), 118, 152);
  }
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = meta.ink;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(job.username.slice(0, 18), 212, 122);
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(`${meta.badge} ${meta.label} • ${job.coins} moedas`, 212, 174);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(54, 246, 572, 168);
  ctx.fillStyle = meta.ink;
  ctx.font = '700 28px monospace';
  ctx.fillText(`CAMADA ${job.line}/${TOTAL_LINES}  •  ${Math.round(progress * 100)}%`, 82, 315);
  ctx.fillText(`FEED 3D • ${meta.sub.toUpperCase()}`, 82, 366);

  const revealedH = Math.max(20, Math.floor(480 * progress));
  if (revealedH < 480) {
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(0, revealedH, 680, 480 - revealedH);
    ctx.fillStyle = meta.border;
    ctx.fillRect(0, revealedH - 6, 680, 6);
  }
  texture.needsUpdate = true;
}

function enqueueEvent(payload) {
  const tier = normalizeTier(payload.tier, payload.coins, payload.eventClass);
  const meta = TIER_META[tier];
  const rawUser = String(payload.username || 'viewer').replace(/^@+/, '').trim() || 'viewer';
  const handle = `@${rawUser}`;

  if (tier === 'comentar') {
    const now = Date.now();
    const prev = commentCooldown.get(handle) || 0;
    if (now - prev < COMMENT_COOLDOWN_MS) return;
    commentCooldown.set(handle, now);
  }

  const entry = {
    id: ++jobSeq,
    username: handle,
    tier,
    meta,
    coins: Number(payload.coins) || meta.coins,
    avatarUrl: payload.avatarUrl || ''
  };

  const idx = queue.findIndex((x) => x.meta.prio < entry.meta.prio);
  if (idx === -1) queue.push(entry);
  else queue.splice(idx, 0, entry);
  if (queue.length > MAX_QUEUE_FRONT) queue.pop();

  syncHud();
  if (!currentJob && !isStartingJob && !isPaused) startNextJob();
}

async function startNextJob() {
  if (currentJob || isStartingJob || isPaused || queue.length === 0) return syncHud();
  isStartingJob = true;
  const token = ++jobSeq;
  const next = queue.shift();
  syncHud();

  const avatarImg = await loadImageSafe(next.avatarUrl);
  if (token !== jobSeq || isPaused || currentJob) {
    isStartingJob = false;
    return syncHud();
  }

  retiringJobs.forEach((r) => { r.speed = Math.max(r.speed, 4.6); });

  const surface = createJobSurface();
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.55, 2.5),
    new THREE.MeshStandardMaterial({ map: surface.texture, roughness: 0.55, metalness: 0.08 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.035, -0.55);
  scene.add(mesh);

  const job = { ...next, avatarImg, surface, mesh, progress: 0.08, line: 1, lastStep: 0, disposed: false };
  renderJobSurface(job, job.progress);
  currentJob = job;
  isStartingJob = false;
  playTick(780, 0.05, 0.03);
  syncHud();
}

function disposeJob(job) {
  if (!job || job.disposed) return;
  job.disposed = true;
  scene.remove(job.mesh);
  job.mesh.geometry.dispose();
  job.surface?.texture?.dispose();
  job.mesh.material.dispose();
}

// --- 5. CONTROLES & WEBSOCKET ---
const drawer = document.getElementById('lp-drawer');
document.getElementById('lp-toggle').onclick = () => drawer.classList.toggle('open');

const handleInput = document.getElementById('lp-handle');
const wsInput = document.getElementById('lp-ws-input');
wsInput.value = WS_URL;

try {
  const savedHandle = localStorage.getItem(STORAGE_HANDLE_KEY) || '';
  handleInput.value = savedHandle;
  if (savedHandle) targetEl.textContent = `@${savedHandle}`;
} catch {}

function sendWs(obj) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(obj));
    return true;
  }
  return false;
}

document.getElementById('lp-apply').onclick = () => {
  const clean = handleInput.value.trim().replace(/^@+/, '');
  if (!clean) return;
  try { localStorage.setItem(STORAGE_HANDLE_KEY, clean); } catch {}
  targetEl.textContent = `@${clean}`;
  sendWs({ type: 'SET_TARGET_USER', username: clean });
};

document.getElementById('lp-ws-apply').onclick = () => {
  const nextUrl = wsInput.value.trim();
  if (!nextUrl) return;
  WS_URL = nextUrl;
  reconnectAttempt = 0;
  try { localStorage.setItem(STORAGE_WS_KEY, nextUrl); } catch {}
  connectWs();
};

document.getElementById('lp-test').onclick = () => {
  enqueueEvent({ username: handleInput.value.trim() || 'teste_live', coins: 100, eventClass: 'premium' });
};

const simOrder = ['comentar', 'colorida', 'especial', 'premium', 'lendaria'];
document.getElementById('lp-sim').onclick = () => {
  const tier = simOrder[simIndex++ % simOrder.length];
  const sample = { type: 'LAB_SIMULATE', username: handleInput.value.trim() || 'Carlos', coins: TIER_META[tier].coins, eventClass: tier };
  if (!sendWs(sample)) enqueueEvent(sample);
};

document.getElementById('lp-clear').onclick = () => {
  queue.length = 0;
  jobSeq++;
  sendWs({ type: 'CLEAR_QUEUE' });
  syncHud();
};

pauseBtn.onclick = () => {
  isPaused = !isPaused;
  try { localStorage.setItem(STORAGE_PAUSED_KEY, isPaused ? '1' : '0'); } catch {}
  sendWs({ type: 'SET_PAUSED', paused: isPaused });
  syncHud();
  if (!isPaused && !currentJob && !isStartingJob) startNextJob();
};

function connectWs() {
  clearTimeout(reconnectTimer);
  if (socket) {
    socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
    try { socket.close(); } catch {}
  }

  const mixedWarning = (window.location.protocol === 'https:' && WS_URL.startsWith('ws://'))
    ? ' (HTTPS bloqueia ws://)'
    : '';
  wsStatusEl.textContent = `Conectando ${WS_URL}…${mixedWarning}`;

  const ws = new WebSocket(WS_URL);
  socket = ws;

  ws.onopen = () => {
    reconnectAttempt = 0;
    wsStatusEl.textContent = `Conectado: ${WS_URL}`;
    let saved = '';
    try { saved = localStorage.getItem(STORAGE_HANDLE_KEY) || ''; } catch {}
    if (saved) ws.send(JSON.stringify({ type: 'SET_TARGET_USER', username: saved }));
    ws.send(JSON.stringify({ type: 'SET_PAUSED', paused: isPaused }));
  };

  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'TARGET_USER_STATUS' && msg.username) {
        targetEl.textContent = `@${msg.username}`;
        try { localStorage.setItem(STORAGE_HANDLE_KEY, msg.username); } catch {}
      } else if (msg.type === 'SET_PAUSED') {
        isPaused = Boolean(msg.paused);
        try { localStorage.setItem(STORAGE_PAUSED_KEY, isPaused ? '1' : '0'); } catch {}
        syncHud();
        if (!isPaused && !currentJob && !isStartingJob) startNextJob();
      } else if (msg.type === 'CLEAR_QUEUE') {
        queue.length = 0;
        jobSeq++;
        syncHud();
      } else if (msg.type === 'LIVE_PRINTER_EVENT') {
        enqueueEvent(msg);
      }
    } catch {}
  };

  ws.onclose = () => {
    const delay = Math.min(12000, 2000 * Math.pow(1.6, reconnectAttempt++));
    wsStatusEl.textContent = `Desconectado — reconectando em ${Math.round(delay / 1000)}s…${mixedWarning}`;
    reconnectTimer = setTimeout(connectWs, delay);
  };

  ws.onerror = () => {
    wsStatusEl.textContent = `Erro WS em ${WS_URL}${mixedWarning}`;
  };
}
connectWs();

// --- 6. LOOP ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();

  headGroup.position.x = Math.sin(t * 8.0) * 2.15;
  roller.rotation.x += (currentJob && !isPaused ? dt * 10 : dt * 0.6);

  if (currentJob && !isPaused) {
    currentJob.progress = Math.min(1, currentJob.progress + dt * 0.17);
    currentJob.line = Math.min(TOTAL_LINES, Math.max(1, Math.ceil(currentJob.progress * TOTAL_LINES)));
    paperTex.offset.y -= dt * 0.24;
    currentJob.mesh.position.z = -0.55 + currentJob.progress * 2.65;

    const step = Math.floor(currentJob.progress * TOTAL_LINES);
    if (step !== currentJob.lastStep) {
      currentJob.lastStep = step;
      playTick(520 + step * 28, 0.025, 0.018);
      renderJobSurface(currentJob, currentJob.progress);
    }
    syncHud();

    if (currentJob.progress >= 1) {
      totalPrinted += 1;
      playTick(1040, 0.12, 0.04);
      spawnBurst(currentJob.mesh.position, currentJob.meta.accent, 20);
      currentJob.mesh.position.y = 0.015;
      retiringJobs.push({ job: currentJob, speed: 1.9 });
      currentJob = null;
      syncHud();
      startNextJob();
    }
  }

  for (let i = retiringJobs.length - 1; i >= 0; i--) {
    const r = retiringJobs[i];
    r.job.mesh.position.z += dt * r.speed;
    if (r.job.mesh.position.z >= EJECT_Z_LIMIT) {
      disposeJob(r.job);
      retiringJobs.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.life -= dt * 1.1;
    if (p.userData.life <= 0) {
      scene.remove(p);
      p.geometry.dispose();
      p.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.userData.vy -= 7.5 * dt;
    p.position.x += p.userData.vx * dt;
    p.position.y = Math.max(0.05, p.position.y + p.userData.vy * dt);
    p.position.z += p.userData.vz * dt;
    p.rotation.x += dt * 6;
    p.rotation.y += dt * 5;
    p.material.opacity = p.userData.life;
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', updateCamera);
syncHud();
animate();
