// --- IMPRESSORA DETALHADA (CHASSI, METAL, OLED E LUZ DE ESTÚDIO) ---
let detailedPrinterGroup = null;
let printerSpotLight = null;
let printerRimLight = null;

function buildDetailedPrinter() {
    if (detailedPrinterGroup && detailedPrinterGroup.parent) {
        detailedPrinterGroup.parent.remove(detailedPrinterGroup);
    }

    if (typeof printerGroup !== "undefined" && printerGroup) {
        printerGroup.visible = false;
    }

    const group = new THREE.Group();
    group.position.set(0, 0, -0.35);
    scene.add(group);
    detailedPrinterGroup = group;

    // Materiais PBR (plástico acetinado, metal escovado e borracha)
    const rubberMat = new THREE.MeshStandardMaterial({
        color: 0x111216,
        roughness: 0.88,
        metalness: 0.08
    });

    const chassisMat = new THREE.MeshStandardMaterial({
        color: 0x262933,
        roughness: 0.42,
        metalness: 0.35
    });

    const shellMat = new THREE.MeshStandardMaterial({
        color: 0xe6e1d6,
        roughness: 0.48,
        metalness: 0.06
    });

    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.22,
        metalness: 0.92
    });

    const accentMetalMat = new THREE.MeshStandardMaterial({
        color: 0xd4a24c,
        roughness: 0.3,
        metalness: 0.85
    });

    // 4 pés de borracha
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
        group.add(foot);
    });

    // Base estrutural
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.2, 2.24), chassisMat);
    base.position.y = 0.18;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // Corpo principal (chassi em duas camadas para quebrar o caixote)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.56, 2.04), shellMat);
    lowerBody.position.y = 0.56;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    group.add(lowerBody);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.32, 1.86), shellMat);
    upperDeck.position.set(0, 0.98, -0.04);
    upperDeck.castShadow = true;
    upperDeck.receiveShadow = true;
    group.add(upperDeck);

    // Friso metálico frontal + moldura da saída
    const trimBar = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.05, 0.06), accentMetalMat);
    trimBar.position.set(0, 0.85, 1.02);
    group.add(trimBar);

    const slotFrame = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 0.36), chassisMat);
    slotFrame.position.set(0, 1.18, -0.14);
    slotFrame.castShadow = true;
    group.add(slotFrame);

    // Roletes metálicos visíveis na fenda de ejeção
    const rollerGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.76, 14);
    rollerGeo.rotateZ(Math.PI / 2);
    [-0.04, 0.04].forEach((zOff) => {
        const roller = new THREE.Mesh(rollerGeo, chromeMat);
        roller.position.set(0, 1.24, -0.14 + zOff);
        group.add(roller);
    });

    // Aletas de ventilação laterais
    const ventGeo = new THREE.BoxGeometry(0.05, 0.045, 1.15);
    for (let i = 0; i < 6; i++) {
        const y = 0.44 + i * 0.085;
        [-1.38, 1.38].forEach((x) => {
            const vent = new THREE.Mesh(ventGeo, chassisMat);
            vent.position.set(x, y, -0.05);
            group.add(vent);
        });
    }

    // Reaproveita barra frontal, OLED e LED existentes
    if (typeof frontLightBar !== "undefined" && frontLightBar) {
        frontLightBar.geometry.dispose();
        frontLightBar.geometry = new THREE.BoxGeometry(1.88, 0.065, 0.05);
        frontLightBar.position.set(0, 0.66, 1.04);
        frontLightBar.rotation.set(0, 0, 0);
        group.add(frontLightBar);
    }

    if (typeof oledGroup !== "undefined" && oledGroup) {
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.08), chassisMat);
        bezel.position.set(-0.92, 1.24, 0.66);
        bezel.rotation.set(-0.48, 0.22, 0.04);
        bezel.castShadow = true;
        group.add(bezel);

        oledGroup.position.set(-0.92, 1.26, 0.71);
        oledGroup.rotation.set(-0.48, 0.22, 0.04);
        group.add(oledGroup);
    }

    if (typeof ledStatus !== "undefined" && ledStatus) {
        ledStatus.position.set(1.02, 1.18, 0.74);
        group.add(ledStatus);
    }

    // Luz de estúdio (spot suave em cima + rim light para recorte)
    if (!printerSpotLight) {
        printerSpotLight = new THREE.SpotLight(0xfff1d6, 18, 18, Math.PI / 5, 0.65, 1.4);
        printerSpotLight.position.set(1.8, 6.8, 3.6);
        printerSpotLight.castShadow = true;
        printerSpotLight.shadow.mapSize.set(1024, 1024);
        printerSpotLight.shadow.bias = -0.0005;
        scene.add(printerSpotLight);
        scene.add(printerSpotLight.target);
    }
    printerSpotLight.target.position.set(0, 0.7, -0.35);

    if (!printerRimLight) {
        printerRimLight = new THREE.DirectionalLight(0x93c5fd, 1.35);
        printerRimLight.position.set(-4.5, 3.6, -4.2);
        scene.add(printerRimLight);
    }
}
// --- CORREÇÃO: IMPRESSORA DETALHADA AUTOSSUFICIENTE ---
(() => {
    const MAX_TRIES = 40;
    let tries = 0;

    function makeScreenTexture(title = "READY", sub = "LAB 3D") {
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
        ctx.fillText(title, canvas.width / 2, 118);

        ctx.fillStyle = "#e2e8f0";
        ctx.font = "500 30px sans-serif";
        ctx.fillText(sub, canvas.width / 2, 180);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    function applySafeDetailedPrinter() {
        const targetScene = (typeof scene !== "undefined" && scene) ? scene : window.scene;
        if (!targetScene || typeof THREE === "undefined") {
            tries += 1;
            if (tries < MAX_TRIES) {
                setTimeout(applySafeDetailedPrinter, 150);
            }
            return;
        }

        const oldPrinter = (typeof printerGroup !== "undefined" && printerGroup)
            ? printerGroup
            : window.printerGroup;
        if (oldPrinter) oldPrinter.visible = false;

        const existing = targetScene.getObjectByName("SafeDetailedPrinter");
        if (existing && existing.parent) existing.parent.remove(existing);

        const group = new THREE.Group();
        group.name = "SafeDetailedPrinter";
        group.position.set(0, 0, -0.35);
        targetScene.add(group);

        const rubberMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.88, metalness: 0.08 });
        const chassisMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.42, metalness: 0.35 });
        const shellMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.48, metalness: 0.06 });
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.92 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.3, metalness: 0.85 });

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
            group.add(foot);
        });

        const base = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.2, 2.24), chassisMat);
        base.position.y = 0.18;
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);

        const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.56, 2.04), shellMat);
        lowerBody.position.y = 0.56;
        lowerBody.castShadow = true;
        lowerBody.receiveShadow = true;
        group.add(lowerBody);

        const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.32, 1.86), shellMat);
        upperDeck.position.set(0, 0.98, -0.04);
        upperDeck.castShadow = true;
        upperDeck.receiveShadow = true;
        group.add(upperDeck);

        const trimBar = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.05, 0.06), goldMat);
        trimBar.position.set(0, 0.85, 1.02);
        group.add(trimBar);

        const slotFrame = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 0.36), chassisMat);
        slotFrame.position.set(0, 1.18, -0.14);
        group.add(slotFrame);

        const rollerGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.76, 14);
        rollerGeo.rotateZ(Math.PI / 2);
        [-0.04, 0.04].forEach((zOff) => {
            const roller = new THREE.Mesh(rollerGeo, chromeMat);
            roller.position.set(0, 1.24, -0.14 + zOff);
            group.add(roller);
        });

        const ventGeo = new THREE.BoxGeometry(0.05, 0.045, 1.15);
        for (let i = 0; i < 6; i++) {
            const y = 0.44 + i * 0.085;
            [-1.38, 1.38].forEach((x) => {
                const vent = new THREE.Mesh(ventGeo, chassisMat);
                vent.position.set(x, y, -0.05);
                group.add(vent);
            });
        }

        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.08), chassisMat);
        bezel.position.set(-0.92, 1.24, 0.66);
        bezel.rotation.set(-0.48, 0.22, 0.04);
        group.add(bezel);

        const oledPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(0.8, 0.44),
            new THREE.MeshBasicMaterial({ map: makeScreenTexture("READY", "LIVE LAB") })
        );
        oledPlane.position.set(-0.92, 1.25, 0.71);
        oledPlane.rotation.set(-0.48, 0.22, 0.04);
        group.add(oledPlane);

        const led = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 12, 12),
            new THREE.MeshBasicMaterial({ color: 0x4ade80 })
        );
        led.position.set(1.02, 1.18, 0.74);
        group.add(led);

        if (!targetScene.getObjectByName("SafePrinterSpot")) {
            const spot = new THREE.SpotLight(0xfff1d6, 16, 18, Math.PI / 5, 0.65, 1.4);
            spot.name = "SafePrinterSpot";
            spot.position.set(1.8, 6.8, 3.6);
            spot.target.position.set(0, 0.7, -0.35);
            targetScene.add(spot);
            targetScene.add(spot.target);

            const rim = new THREE.DirectionalLight(0x93c5fd, 1.2);
            rim.name = "SafePrinterRim";
            rim.position.set(-4.5, 3.6, -4.2);
            targetScene.add(rim);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => setTimeout(applySafeDetailedPrinter, 200));
    } else {
        setTimeout(applySafeDetailedPrinter, 200);
    }
})();
