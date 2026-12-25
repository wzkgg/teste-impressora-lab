import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js/+esm';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js/+esm';

const PC_LOCAL_IP = '192.168.1.6';
const STORAGE_HANDLE_KEY = 'tiktok_live_target_handle';
const STORAGE_WS_KEY = 'printer_ws_url';
const STORAGE_PAUSED_KEY = 'tiktok_live_paused';
const STORAGE_HIDDEN_KEY = 'tiktok_live_control_hidden';
const STORAGE_OPEN_KEY = 'tiktok_live_control_open';

const TIER_PRIORITY = { lendaria: 5, premium: 4, especial: 3, colorida: 2, comentar: 1 };
const TIER_STYLE = {
    comentar: { label: 'COMENTAR', accent: '#94a3b8', badge: '💬', hex: 0x94a3b8, grayscale: true, coins: 0 },
    colorida: { label: 'COLORIDA', accent: '#38bdf8', badge: '✨', hex: 0x38bdf8, grayscale: false, coins: 1 },
    especial: { label: 'ESPECIAL', accent: '#c084fc', badge: '⚡', hex: 0xc084fc, grayscale: false, coins: 10 },
    premium:  { label: 'PREMIUM',  accent: '#ffd700', badge: '💎', hex: 0xffd700, grayscale: false, coins: 100 },
    lendaria: { label: 'LENDÁRIA', accent: '#ff4d8d', badge: '👑', hex: 0xff4d8d, grayscale: false, coins: 1000 }
};

const COOLDOWN_COMENTARIO_MS = 15000;
const INTER_PRINT_DELAY_MS = 650;
const MAX_FEED_CARDS = 6;
const AVATAR_TIMEOUT_MS = 2500;

function resolveWsUrl() {
    const params = new URLSearchParams(window.location.search);
    const paramWs = (params.get('ws') || '').trim();
    let savedWs = '';
    try {
        if (paramWs) localStorage.setItem(STORAGE_WS_KEY, paramWs);
        savedWs = localStorage.getItem(STORAGE_WS_KEY) || '';
    } catch {}

    if (paramWs) return paramWs;
    if (savedWs) return savedWs;

    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return 'ws://localhost:3001';
    return `ws://${PC_LOCAL_IP}:3001`;
}

const WS_URL = resolveWsUrl();

let totalImpressas = 0;
let isPrinting = false;
let isPaused = false;
try { isPaused = localStorage.getItem(STORAGE_PAUSED_KEY) === '1'; } catch {}

let audioCtx = null;
let nextPrintTimer = null;
let activeSocket = null;
let reconnectTimer = null;
let activePrintJob = null;

const queue = [];
const feedCards = [];
const particles = [];
const recentCommentUsers = new Map();

// --- 1. CENA 3D (FEED 3D) ---
const container = document.getElementById('canvas-container') || document.body;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c0e14);
scene.fog = new THREE.FogExp2(0x0c0e14, 0.018);

function getCameraConfig() {
    const portrait = window.innerHeight > window.innerWidth;
    return {
        fov: portrait ? 52 : 42,
        pos: portrait ? [0, 2.8, 11.4] : [0, 2.35, 9.8],
        target: [0, portrait ? 1.75 : 1.55, -0.8]
    };
}

const camCfg = getCameraConfig();
const camera = new THREE.PerspectiveCamera(camCfg.fov, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(...camCfg.pos);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
container.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 4.5;
controls.maxDistance = 16;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(...camCfg.target);
controls.update();

// --- 2. LUZES ---
scene.add(new THREE.HemisphereLight(0xf8fafc, 0x111827, 1.0));
const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.3);
keyLight.position.set(4, 8, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
scene.add(keyLight);

const slotGlowLight = new THREE.PointLight(0x38bdf8, 0, 4.5);
slotGlowLight.position.set(0, 1.65, -0.2);
scene.add(slotGlowLight);

// --- 3. BASE & MESA DO FEED ---
const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 12, 0.35, 64),
    new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.42, metalness: 0.35 })
);
floor.position.y = -0.18;
floor.receiveShadow = true;
scene.add(floor);

// --- 4. IMPRESSORA 3D DO FEED ---
const printerGroup = new THREE.Group();
printerGroup.position.set(0, 0, -0.35);
scene.add(printerGroup);

const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.28, clearcoat: 0.3 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.88 });

const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.25, 2.1), darkMat);
baseMesh.position.y = 0.125;
baseMesh.castShadow = true;
printerGroup.add(baseMesh);

const shellMesh = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.05, 1.98), bodyMat);
shellMesh.position.y = 0.76;
shellMesh.castShadow = true;
shellMesh.receiveShadow = true;
printerGroup.add(shellMesh);

const slotGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
const slotGlowBar = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.04, 0.06), slotGlowMat);
slotGlowBar.position.set(0, 1.29, -0.02);
printerGroup.add(slotGlowBar);

// OLED do feed
const oledCanvas = document.createElement('canvas');
oledCanvas.width = 256;
oledCanvas.height = 128;
const oledCtx = oledCanvas.getContext('2d');
const oledTex = new THREE.CanvasTexture(oledCanvas);

const oledPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshBasicMaterial({ map: oledTex }));
oledPlane.position.set(-0.82, 1.36, 0.62);
oledPlane.rotation.x = -0.55;
printerGroup.add(oledPlane);

function updateOled(title, sub, accent = '#38bdf8') {
    oledCtx.fillStyle = '#050a14';
    oledCtx.fillRect(0, 0, 256, 128);
    oledCtx.strokeStyle = accent;
    oledCtx.lineWidth = 4;
    oledCtx.strokeRect(6, 6, 244, 116);
    oledCtx.fillStyle = accent;
    oledCtx.font = 'bold 28px monospace';
    oledCtx.textAlign = 'center';
    oledCtx.fillText(title, 128, 56);
    oledCtx.fillStyle = '#f8fafc';
    oledCtx.font = 'bold 18px sans-serif';
    oledCtx.fillText(sub, 128, 94);
    oledTex.needsUpdate = true;
}

function setIdleOled() {
    if (isPaused) updateOled('PAUSED', 'FILA PAUSADA', '#fbbf24');
    else if (queue.length > 0) updateOled('NEXT', queue[0].nome.slice(0, 14), '#38bdf8');
    else updateOled('READY', `TOTAL: ${totalImpressas}`, '#22c55e');
}
setIdleOled();

// --- 5. TRILHO / VARAL DO FEED 3D ---
const feedGroup = new THREE.Group();
feedGroup.position.set(0, 3.65, -1.9);
scene.add(feedGroup);

const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.6, 0.12, 0),
    new THREE.Vector3(-1.3, -0.06, 0),
    new THREE.Vector3(0, -0.14, 0),
    new THREE.Vector3(1.3, -0.06, 0),
    new THREE.Vector3(2.6, 0.12, 0)
]);
feedGroup.add(new THREE.Mesh(
    new THREE.TubeGeometry(railCurve, 40, 0.02, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x38bdf8, emissiveIntensity: 0.35 })
));

[-2.55, 2.55].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 5.7, 16), darkMat);
    post.position.set(x, -0.8, 0);
    post.castShadow = true;
    feedGroup.add(post);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), goldMat);
    cap.position.set(x, 2.08, 0);
    feedGroup.add(cap);
});

// --- 6. UTILITÁRIOS DE TIER & TEXTURA ---
function resolveTier(rawTier, coins = 0, eventClass = '') {
    const v = String(eventClass || rawTier || '').toLowerCase();
    if (TIER_PRIORITY[v]) return v;
    if (v === 'vip' || v === 'gold') return 'premium';
    if (v === 'rose' || v === 'follow') return 'colorida';
    if (v === 'standard' || v === 'chat') return 'comentar';

    const n = Number(coins) || 0;
    if (n >= 1000) return 'lendaria';
    if (n >= 100) return 'premium';
    if (n >= 10) return 'especial';
    if (n >= 1) return 'colorida';
    return 'comentar';
}

function sanitizeHandle(raw) {
    const clean = String(raw || 'Espectador').replace(/[\r\n]+/g, ' ').trim().replace(/^@+/, '');
    return `@${clean || 'Espectador'}`;
}

function loadImageSafe(url, timeoutMs = AVATAR_TIMEOUT_MS) {
    return new Promise((resolve) => {
        if (!url) return resolve(null);
        let done = false;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const t = setTimeout(() => {
            if (done) return;
            done = true;
            img.src = '';
            resolve(null);
        }, timeoutMs);
        img.onload = () => { if (!done) { done = true; clearTimeout(t); resolve(img); } };
        img.onerror = () => { if (!done) { done = true; clearTimeout(t); resolve(null); } };
        img.src = url;
    });
}

async function createCardTexture(item) {
    const style = TIER_STYLE[item.tier] || TIER_STYLE.comentar;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = item.tier === 'lendaria' ? '#2e1065' : (item.tier === 'premium' ? '#fef3c7' : '#f8fafc');
    ctx.fillRect(0, 0, 512, 640);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(32, 28, 448, 408);

    const img = await loadImageSafe(item.avatarUrl);
    if (img) {
        ctx.save();
        if (style.grayscale) ctx.filter = 'grayscale(100%) contrast(1.12)';
        ctx.drawImage(img, 32, 28, 448, 408);
        ctx.restore();
    } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 116px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.nome.slice(1, 3).toUpperCase(), 256, 268);
    }

    ctx.fillStyle = '#090d16';
    ctx.fillRect(24, 448, 464, 108);
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 448, 464, 108);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 52px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.nome.slice(0, 15), 256, 518);

    const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    ctx.fillStyle = item.tier === 'lendaria' ? '#f5d0fe' : '#334155';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`${style.badge} ${style.label} • ${hora}`, 256, 594);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

// --- 7. ÁUDIO & PARTÍCULAS ---
function getAudioContext() {
    if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

function playPrintSound() {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(280, now + 0.45);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.25);
}

function spawnParticles(origin, hex, count = 22) {
    const geo = new THREE.OctahedronGeometry(0.06, 0);
    for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 1 }));
        mesh.position.copy(origin);
        mesh.userData = {
            vel: new THREE.Vector3((Math.random() - 0.5) * 3.4, Math.random() * 2.8 + 1.0, (Math.random() - 0.5) * 3.4),
            rot: new THREE.Vector3(Math.random() * 7, Math.random() * 7, Math.random() * 7),
            life: 1
        };
        scene.add(mesh);
        particles.push(mesh);
    }
}

// --- 8. FILA & IMPRESSÃO ---
function updateHud() {
    const q = document.getElementById('queue-status');
    const t = document.getElementById('total-printed');
    if (q) q.textContent = `Fila: ${queue.length}${isPaused ? ' (PAUSADA)' : ''}`;
    if (t) t.textContent = `${totalImpressas} FOTOS`;
    if (!isPrinting) setIdleOled();
}

function enqueuePrint(payload) {
    const tier = resolveTier(payload.tier, payload.coins, payload.eventClass);
    const nome = sanitizeHandle(payload.username);
    const now = Date.now();

    if (tier === 'comentar') {
        const last = recentCommentUsers.get(nome) || 0;
        if (now - last < COOLDOWN_COMENTARIO_MS) return false;
        recentCommentUsers.set(nome, now);
    }

    const entry = {
        nome,
        tier,
        coins: Number(payload.coins) || 0,
        badge: payload.badge || TIER_STYLE[tier].badge,
        avatarUrl: payload.avatarUrl || '',
        priority: TIER_PRIORITY[tier] || 1
    };

    const idx = queue.findIndex((x) => x.priority < entry.priority);
    if (idx === -1) queue.push(entry);
    else queue.splice(idx, 0, entry);

    updateHud();
    processNextPrint();
    return true;
}

function layoutFeed() {
    const count = feedCards.length;
    feedCards.forEach((entry, i) => {
        const ratio = count === 1 ? 0.5 : i / (count - 1);
        const pt = railCurve.getPoint(0.18 + ratio * 0.64);
        const worldPt = feedGroup.localToWorld(pt.clone());
        entry.targetPos = new THREE.Vector3(worldPt.x, worldPt.y - 0.62, worldPt.z + 0.06);
    });
}

async function processNextPrint() {
    if (isPrinting || isPaused || queue.length === 0) {
        if (!isPrinting) setIdleOled();
        return;
    }

    isPrinting = true;
    const item = queue.shift();
    const style = TIER_STYLE[item.tier] || TIER_STYLE.comentar;
    updateHud();
    updateOled('PRINTING', item.nome.slice(0, 14), style.accent);

    slotGlowMat.color.setHex(style.hex);
    slotGlowLight.color.setHex(style.hex);
    slotGlowLight.intensity = 4.2;

    const flash = document.getElementById('flash');
    if (flash) {
        flash.classList.add('active');
        setTimeout(() => flash.classList.remove('active'), 110);
    }
    playPrintSound();

    const tex = await createCardTexture(item);
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.16, 1.46),
        new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.3, clearcoat: 0.25, side: THREE.DoubleSide })
    );
    const startPos = printerGroup.localToWorld(new THREE.Vector3(0, 1.05, -0.15));
    const endPos = printerGroup.localToWorld(new THREE.Vector3(0, 2.15, 0.05));
    mesh.position.copy(startPos);
    mesh.castShadow = true;
    scene.add(mesh);

    activePrintJob = { mesh, item, style, progress: 0, startPos, endPos };
}

// --- 9. CONTROLES & WEBSOCKET ---
let setStatus = () => {};

function buildPanel() {
    if (localStorage.getItem(STORAGE_HIDDEN_KEY) === '1') return;

    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;top:14px;left:14px;z-index:40;font-family:system-ui,sans-serif;color:#f8fafc;';

    const btn = document.createElement('button');
    btn.textContent = '☰ Feed Lab';
    btn.style.cssText = 'padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:#0f172a;color:#fff;font-weight:700;cursor:pointer;';

    const panel = document.createElement('div');
    panel.style.cssText = 'display:none;margin-top:8px;width:255px;padding:12px;border-radius:12px;background:rgba(15,23,42,.92);border:1px solid rgba(255,255,255,.14);flex-direction:column;gap:8px;';

    const input = document.createElement('input');
    input.placeholder = '@ da live';
    input.value = localStorage.getItem(STORAGE_HANDLE_KEY) || '';
    input.style.cssText = 'padding:7px 9px;border-radius:8px;border:1px solid #334155;background:#020617;color:#fff;';

    const applyBtn = document.createElement('button');
    applyBtn.textContent = 'Aplicar @';
    applyBtn.style.cssText = 'padding:8px;border-radius:8px;border:0;background:#38bdf8;color:#020617;font-weight:800;cursor:pointer;';

    const simBtn = document.createElement('button');
    simBtn.textContent = 'Simular faixa';
    simBtn.style.cssText = 'padding:7px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#fff;cursor:pointer;';

    const pauseBtn = document.createElement('button');
    pauseBtn.textContent = isPaused ? 'Retomar fila' : 'Pausar fila';
    pauseBtn.style.cssText = 'padding:7px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#fff;cursor:pointer;';

    const clearBtn = document.createElement('button');
    clearBtn.textContent = 'Limpar fila';
    clearBtn.style.cssText = 'padding:7px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#fff;cursor:pointer;';

    const status = document.createElement('div');
    status.style.cssText = 'font-size:11px;color:#cbd5e1;word-break:break-word;';
    setStatus = (txt) => { status.textContent = txt; };

    let open = localStorage.getItem(STORAGE_OPEN_KEY) === '1';
    panel.style.display = open ? 'flex' : 'none';
    btn.onclick = () => {
        open = !open;
        panel.style.display = open ? 'flex' : 'none';
        localStorage.setItem(STORAGE_OPEN_KEY, open ? '1' : '0');
    };

    const sendWs = (obj) => {
        if (activeSocket && activeSocket.readyState === WebSocket.OPEN) {
            activeSocket.send(JSON.stringify(obj));
            return true;
        }
        return false;
    };

    applyBtn.onclick = () => {
        const clean = input.value.trim().replace(/^@+/, '');
        if (!clean) return;
        localStorage.setItem(STORAGE_HANDLE_KEY, clean);
        setStatus(sendWs({ type: 'SET_TARGET_USER', username: clean }) ? `Enviado @${clean}` : `Salvo @${clean} (offline)`);
    };

    let simIdx = 0;
    const tiers = ['comentar', 'colorida', 'especial', 'premium', 'lendaria'];
    simBtn.onclick = () => {
        const tier = tiers[simIdx++ % tiers.length];
        const sample = {
            type: 'LAB_SIMULATE',
            username: input.value.trim() || 'lab_viewer',
            coins: TIER_STYLE[tier].coins,
            eventClass: tier
        };
        if (!sendWs(sample)) enqueuePrint(sample);
    };

    pauseBtn.onclick = () => {
        isPaused = !isPaused;
        localStorage.setItem(STORAGE_PAUSED_KEY, isPaused ? '1' : '0');
        pauseBtn.textContent = isPaused ? 'Retomar fila' : 'Pausar fila';
        sendWs({ type: 'SET_PAUSED', paused: isPaused });
        updateHud();
        if (!isPaused) processNextPrint();
    };

    clearBtn.onclick = () => {
        queue.length = 0;
        updateHud();
        sendWs({ type: 'CLEAR_QUEUE' });
    };

    panel.append(input, applyBtn, simBtn, pauseBtn, clearBtn, status);
    wrap.append(btn, panel);
    document.body.appendChild(wrap);
}
buildPanel();

function connectWs() {
    clearTimeout(reconnectTimer);
    setStatus(`Conectando ${WS_URL}...`);

    const ws = new WebSocket(WS_URL);
    activeSocket = ws;

    ws.addEventListener('open', () => {
        setStatus(`WS conectado: ${WS_URL}`);
        const saved = localStorage.getItem(STORAGE_HANDLE_KEY);
        if (saved) ws.send(JSON.stringify({ type: 'SET_TARGET_USER', username: saved }));
        ws.send(JSON.stringify({ type: 'SET_PAUSED', paused: isPaused }));
    });

    ws.addEventListener('message', (ev) => {
        try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'TARGET_USER_STATUS' && msg.username) {
                localStorage.setItem(STORAGE_HANDLE_KEY, msg.username);
                setStatus(`Alvo: @${msg.username}`);
            } else if (msg.type === 'SET_PAUSED') {
                isPaused = Boolean(msg.paused);
                localStorage.setItem(STORAGE_PAUSED_KEY, isPaused ? '1' : '0');
                updateHud();
                if (!isPaused) processNextPrint();
            } else if (msg.type === 'CLEAR_QUEUE') {
                queue.length = 0;
                updateHud();
            } else if (msg.type === 'LIVE_PRINTER_EVENT') {
                enqueuePrint(msg);
            }
        } catch {}
    });

    ws.addEventListener('close', () => {
        setStatus(`WS fechado — reconectando...`);
        reconnectTimer = setTimeout(connectWs, 2500);
    });

    ws.addEventListener('error', () => {
        setStatus(`Erro WS em ${WS_URL}`);
    });
}
connectWs();

// --- 10. LOOP ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.userData.life -= dt * 0.9;
        if (p.userData.life <= 0) {
            scene.remove(p);
            p.geometry.dispose();
            p.material.dispose();
            particles.splice(i, 1);
            continue;
        }
        p.userData.vel.y -= 6.5 * dt;
        p.position.addScaledVector(p.userData.vel, dt);
        p.rotation.x += p.userData.rot.x * dt;
        p.rotation.y += p.userData.rot.y * dt;
        p.material.opacity = p.userData.life;
    }

    if (activePrintJob) {
        const job = activePrintJob;
        job.progress = Math.min(1, job.progress + dt * 0.65);
        job.mesh.position.lerpVectors(job.startPos, job.endPos, job.progress);
        if (job.progress >= 1) {
            while (feedCards.length >= MAX_FEED_CARDS) {
                const old = feedCards.shift();
                scene.remove(old.mesh);
                old.mesh.geometry.dispose();
                old.mesh.material.map?.dispose();
                old.mesh.material.dispose();
            }
            const entry = {
                mesh: job.mesh,
                targetPos: job.mesh.position.clone(),
                phase: Math.random() * Math.PI * 2
            };
            feedCards.push(entry);
            layoutFeed();
            spawnParticles(entry.targetPos, job.style.hex, 20);

            totalImpressas += 1;
            activePrintJob = null;
            slotGlowLight.intensity = 0;
            isPrinting = false;
            updateHud();
            clearTimeout(nextPrintTimer);
            nextPrintTimer = setTimeout(processNextPrint, INTER_PRINT_DELAY_MS);
        }
    }

    feedCards.forEach((c) => {
        c.mesh.position.lerp(c.targetPos, Math.min(1, dt * 5));
        c.mesh.scale.lerp(new THREE.Vector3(0.84, 0.84, 0.84), Math.min(1, dt * 5));
        c.mesh.rotation.z = Math.sin(elapsed * 1.6 + c.phase) * 0.04;
    });

    controls.update();
    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    const cfg = getCameraConfig();
    camera.fov = cfg.fov;
    camera.position.set(...cfg.pos);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
