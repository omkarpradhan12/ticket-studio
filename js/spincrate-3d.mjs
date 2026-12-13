import * as THREE from "./vendor/three.module.min.mjs";
import { VINYL_COLORS, computeVinylTrackBands } from "./spincrate-utils.mjs?v=phase12c-fix3";

export const TURNTABLE_MODELS = Object.freeze({
  heritage:   Object.freeze({ id: "heritage",   label: "Heritage",   subtitle: "Walnut, Brass & Analog VU",           hasLid: true }),
  silhouette: Object.freeze({ id: "silhouette", label: "Silhouette", subtitle: "Matte Titanium, Strobe & Carbon",    hasLid: true }),
  prism:      Object.freeze({ id: "prism",      label: "Prism",      subtitle: "Vertical Glass Spine & Cantilever",  hasLid: false }),
  monolith:   Object.freeze({ id: "monolith",   label: "Monolith",   subtitle: "Brutalist Basalt Concrete & Clamp",  hasLid: true }),
  modular:    Object.freeze({ id: "modular",    label: "Modular",    subtitle: "Open Chassis, Belt & Tape Array",    hasLid: true })
});

export const ANGLE_MODES = Object.freeze({
  elevated: Object.freeze({ id: "elevated", label: "Elevated" }),
  front:    Object.freeze({ id: "front",    label: "Front" }),
  top:      Object.freeze({ id: "top",      label: "Top" })
});

function createRoundedRectShape(width, height, radius) {
  const s = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createRoundedTriangleShape(radius = 2.4, cornerR = 0.42) {
  const s = new THREE.Shape();
  // Soft swept triangle matching front-left foot, front-right foot, and rear-center apex
  const pts = [
    new THREE.Vector2(-2.05, 1.15),
    new THREE.Vector2(2.05, 1.15),
    new THREE.Vector2(-0.15, -1.75)
  ];
  // Scale gently inside unit radius factor
  pts.forEach(p => p.multiplyScalar(radius / 2.2));
  const len = pts.length;
  for (let i = 0; i < len; i++) {
    const prev = pts[(i - 1 + len) % len];
    const curr = pts[i];
    const next = pts[(i + 1) % len];
    const vPrev = new THREE.Vector2().subVectors(prev, curr).normalize().multiplyScalar(cornerR);
    const vNext = new THREE.Vector2().subVectors(next, curr).normalize().multiplyScalar(cornerR);
    const pStart = new THREE.Vector2().addVectors(curr, vPrev);
    const pEnd = new THREE.Vector2().addVectors(curr, vNext);
    if (i === 0) s.moveTo(pStart.x, pStart.y);
    else s.lineTo(pStart.x, pStart.y);
    s.quadraticCurveTo(curr.x, curr.y, pEnd.x, pEnd.y);
  }
  s.closePath();
  return s;
}

function createRoundedBoxGeometry(width, height, depth, radius = 0.16, bevel = 0.03) {
  const shape = createRoundedRectShape(Math.max(0.05, width - bevel * 2), Math.max(0.05, depth - bevel * 2), radius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, height - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 12
  });
  geom.rotateX(Math.PI / 2);
  geom.center();
  return geom;
}

function makeWalnutTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  const baseGrad = g.createLinearGradient(0, 0, 512, 512);
  baseGrad.addColorStop(0, "#4a2715");
  baseGrad.addColorStop(0.5, "#3b1d0e");
  baseGrad.addColorStop(1, "#2f150a");
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, 512, 512);

  // Organic wavy American walnut fibers & figure arches
  for (let i = 0; i < 260; i++) {
    const y0 = (i / 260) * 512;
    const amp = 3 + Math.sin(i * 0.25) * 6;
    const freq = 0.012 + (i % 7) * 0.002;
    g.strokeStyle = i % 3 === 0 ? "rgba(18, 8, 3, 0.44)" : "rgba(116, 66, 34, 0.25)";
    g.lineWidth = 1 + (i % 3) * 0.9;
    g.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = y0 + Math.sin(x * freq + i * 0.4) * amp;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDarkWoodDeskTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#2b1b11";
  g.fillRect(0, 0, 512, 512);
  const planks = 4;
  const pw = 512 / planks;
  for (let p = 0; p < planks; p++) {
    g.fillStyle = p % 2 === 0 ? "rgba(255, 210, 170, 0.035)" : "rgba(10, 5, 2, 0.14)";
    g.fillRect(0, p * pw, 512, pw);
    g.fillStyle = "rgba(8, 4, 2, 0.55)";
    g.fillRect(0, p * pw, 512, 2);
  }
  for (let i = 0; i < 240; i++) {
    const y = Math.random() * 512;
    const h = 1 + Math.random() * 3;
    g.fillStyle = i % 2 === 0 ? "rgba(12, 6, 3, 0.28)" : "rgba(92, 58, 34, 0.16)";
    g.fillRect(0, y, 512, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLightWallTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#ede7dc");
  grad.addColorStop(0.65, "#ddd5c7");
  grad.addColorStop(1, "#cbc1b1");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 4 + Math.random() * 18;
    g.fillStyle = i % 2 === 0 ? "rgba(255, 252, 245, 0.045)" : "rgba(130, 118, 102, 0.035)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


function makeCorkboardTexture(cards = []) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 480;
  const g = c.getContext("2d");

  // Warm speckled cork texture
  const baseGrad = g.createLinearGradient(0, 0, 1024, 480);
  baseGrad.addColorStop(0, "#b88753");
  baseGrad.addColorStop(0.5, "#a47443");
  baseGrad.addColorStop(1, "#8f6134");
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, 1024, 480);

  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 480;
    const r = 0.9 + Math.random() * 2.5;
    g.fillStyle = i % 3 === 0 ? "rgba(62, 34, 12, 0.25)" : "rgba(235, 198, 146, 0.22)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // Subtle recessed inner frame vignette
  g.strokeStyle = "rgba(30, 14, 4, 0.55)";
  g.lineWidth = 18;
  g.strokeRect(0, 0, 1024, 480);

  const fallbackPool = [
    { title: "Three Days Grace", sub: "ALT-ROCK · TD-01", hue: 14 },
    { title: "Linkin Park", sub: "NU METAL · LP-02", hue: 215 },
    { title: "Breaking Benjamin", sub: "HARD ROCK · BB-03", hue: 38 },
    { title: "Sum 41", sub: "PUNK ROCK · SUM-04", hue: 162 },
    { title: "Skillet", sub: "ROCK · SK-05", hue: 342 },
    { title: "Simple Plan", sub: "POP-PUNK · SP-06", hue: 265 }
  ];

  const sourceList = (Array.isArray(cards) ? cards : [])
    .filter(item => item && (item.title || item.sub));
  const seenTitles = new Set(sourceList.map(c => String(c.title || "").trim().toLowerCase()));
  const pinnedCards = sourceList.slice(0, 6);
  for (const fb of fallbackPool) {
    if (pinnedCards.length >= 6) break;
    if (!seenTitles.has(fb.title.toLowerCase())) {
      seenTitles.add(fb.title.toLowerCase());
      pinnedCards.push(fb);
    }
  }

  const slots = [
    { x: 145, y: 148, rot: -0.06 },
    { x: 350, y: 138, rot: 0.05 },
    { x: 560, y: 152, rot: -0.04 },
    { x: 775, y: 142, rot: 0.06 },
    { x: 255, y: 342, rot: 0.05 },
    { x: 675, y: 346, rot: -0.06 }
  ];

  // Red yarn strings connecting consecutive pins on the corkboard
  g.save();
  g.strokeStyle = "#dc2626";
  g.lineWidth = 2.6;
  g.shadowColor = "rgba(0,0,0,0.45)";
  g.shadowBlur = 4;
  g.beginPath();
  for (let i = 0; i < pinnedCards.length && i < slots.length; i++) {
    const p = slots[i];
    const px = p.x;
    const py = p.y - 46;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  if (pinnedCards.length >= 4) {
    g.moveTo(slots[0].x, slots[0].y - 46);
    g.lineTo(slots[Math.min(4, pinnedCards.length - 1)].x, slots[Math.min(4, pinnedCards.length - 1)].y - 46);
  }
  g.stroke();
  g.restore();

  // Paint each saved Ticket Card cleanly angled with pushpin
  pinnedCards.slice(0, slots.length).forEach((card, idx) => {
    const slot = slots[idx];
    const hue = Number.isFinite(Number(card.hue)) ? Number(card.hue) : ((idx * 58 + 14) % 360);
    const title = String(card.title || "Untitled Card").trim().slice(0, 20);
    const sub = String(card.sub || card.genre || card.code || "SAVED TICKET").trim().slice(0, 22);

    g.save();
    g.translate(slot.x, slot.y);
    g.rotate(slot.rot);

    // Card drop shadow + cream/obsidian ticket face
    g.fillStyle = "rgba(0,0,0,0.42)";
    g.fillRect(-74, -50, 156, 108);

    g.fillStyle = "#f4eee2";
    g.fillRect(-78, -54, 156, 108);

    // Accent ticket header stripe matching card hue
    g.fillStyle = `hsl(${hue}, 68%, 46%)`;
    g.fillRect(-78, -54, 156, 32);

    // Ticket notches & dark inner border
    g.strokeStyle = "#1c1917";
    g.lineWidth = 2;
    g.strokeRect(-72, -48, 144, 96);

    g.fillStyle = "#ffffff";
    g.font = "bold 12px monospace";
    g.textAlign = "left";
    g.fillText("ADMIT ONE", -66, -34);

    g.fillStyle = "#181512";
    g.font = "bold 15px sans-serif";
    g.fillText(title, -66, 2);

    g.fillStyle = "#6b5e51";
    g.font = "bold 10px monospace";
    g.fillText(sub.toUpperCase(), -66, 24);

    // Pushpin at top center
    g.fillStyle = idx % 2 === 0 ? "#ef4444" : "#f59e0b";
    g.beginPath();
    g.arc(0, -44, 7.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.65)";
    g.beginPath();
    g.arc(-2, -46, 2.4, 0, Math.PI * 2);
    g.fill();

    g.restore();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


function makeStrobeRimTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 64;
  const g = c.getContext("2d");
  const bg = g.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, "#1c2026");
  bg.addColorStop(0.5, "#111419");
  bg.addColorStop(1, "#090b0f");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = "#e2e8f0";
  for (let x = 4; x < 512; x += 10) {
    g.beginPath(); g.arc(x, 18, 2.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(226, 232, 240, 0.72)";
    g.beginPath(); g.arc(x + 5, 33, 1.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(226, 232, 240, 0.45)";
    g.beginPath(); g.arc(x, 46, 1.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e2e8f0";
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHeritageBadgeTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d");
  const bg = g.createLinearGradient(0, 0, 512, 128);
  bg.addColorStop(0, "#e9c46a");
  bg.addColorStop(0.5, "#d4a64a");
  bg.addColorStop(1, "#b4862f");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = "#3f2606";
  g.lineWidth = 4;
  g.strokeRect(8, 8, 496, 112);
  g.fillStyle = "#241302";
  g.font = "bold 34px Georgia, serif";
  g.textAlign = "center";
  g.fillText("HERITAGE", 256, 62);
  g.font = "bold 17px monospace";
  g.fillText("MODEL I · HIGH FIDELITY", 256, 94);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeConcreteTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  // Seamless raw architectural basalt concrete (no edge gradient seams on extruded chamfers)
  g.fillStyle = "#52565c";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 10 + Math.random() * 28;
    g.fillStyle = i % 2 === 0 ? "rgba(38, 41, 46, 0.12)" : "rgba(128, 134, 144, 0.09)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 1 + Math.random() * 2.2;
    g.fillStyle = i % 3 === 0 ? "rgba(18, 20, 23, 0.32)" : (i % 5 === 0 ? "rgba(210, 216, 224, 0.14)" : "rgba(70, 74, 80, 0.24)");
    g.fillRect(x, y, s, s);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCarbonWeaveTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#181a1f";
  g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      g.fillStyle = alt ? "#262a33" : "#111317";
      g.fillRect(x, y, 7, 7);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePitchScaleTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#121418";
  g.fillRect(0, 0, 128, 512);
  g.strokeStyle = "#cbd5e1";
  g.lineWidth = 3;
  for (let i = 0; i <= 16; i++) {
    const y = 32 + (i / 16) * 448;
    const major = i % 4 === 0;
    g.beginPath();
    g.moveTo(major ? 22 : 34, y);
    g.lineTo(52, y);
    g.moveTo(76, y);
    g.lineTo(major ? 106 : 94, y);
    g.stroke();
  }
  g.fillStyle = "#94a3b8";
  g.font = "bold 20px monospace";
  g.textAlign = "center";
  g.fillText("+8%", 64, 24);
  g.fillText("-8%", 64, 502);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCassetteShellTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const g = c.getContext("2d");
  g.fillStyle = "#1c1f26";
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = "#e8ded0";
  g.fillRect(16, 16, 224, 34);
  g.fillStyle = "#ff5a36";
  g.fillRect(16, 44, 224, 6);
  g.fillStyle = "#17171a";
  g.font = "bold 14px monospace";
  g.fillText("SPINCRATE MASTER · CrO2", 24, 36);
  g.fillStyle = "#0b0d11";
  g.fillRect(36, 60, 184, 52);
  g.strokeStyle = "#64748b";
  g.lineWidth = 2;
  g.strokeRect(36, 60, 184, 52);
  g.fillStyle = "#475569";
  for (let x = 96; x <= 160; x += 8) {
    g.fillRect(x, 76, 3, 20);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRadialAoTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  const rad = g.createRadialGradient(128, 128, 18, 128, 128, 124);
  rad.addColorStop(0, "rgba(0,0,0,0.72)");
  rad.addColorStop(0.65, "rgba(0,0,0,0.34)");
  rad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = rad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function makeVinylBumpTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 512, 512);
  for (let r = 82; r < 254; r += 2) {
    g.strokeStyle = r % 4 === 0 ? "#b8b8b8" : "#4a4a4a";
    g.lineWidth = 1;
    g.beginPath();
    g.arc(256, 256, r, 0, Math.PI * 2);
    g.stroke();
  }
  return new THREE.CanvasTexture(c);
}

function makeStudioEnvTexture(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050508);
  const panels = [
    // Crisp high-dynamic-range overhead gallery softbox + grazing reflection strips
    { pos: [0, 8.5, 1.5], rot: [Math.PI / 2, 0, 0], size: [11, 5.5], color: 0xfff4e2, boost: 4.5 },
    { pos: [-7.5, 4.5, 3.2], rot: [0, Math.PI / 2.2, 0], size: [7.5, 11], color: 0xe6f2ff, boost: 3.8 },
    { pos: [7.8, 3.8, 2.4], rot: [0, -Math.PI / 2.1, 0], size: [6.5, 10], color: 0xffe4be, boost: 3.4 },
    { pos: [-3.0, 6.2, -5.5], rot: [0.35, 0.35, 0], size: [10, 1.6], color: 0xffffff, boost: 5.2 },
    { pos: [3.2, 1.6, 7.5], rot: [-0.2, Math.PI, 0], size: [8.5, 2.2], color: 0xfff8ef, boost: 2.2 },
    { pos: [0, -7.2, 0], rot: [-Math.PI / 2, 0, 0], size: [18, 18], color: 0x100b08, boost: 1.0 }
  ];
  panels.forEach(p => {
    const col = new THREE.Color(p.color).multiplyScalar(p.boost || 1);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(p.size[0], p.size[1]),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    m.position.set(p.pos[0], p.pos[1], p.pos[2]);
    m.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    envScene.add(m);
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.022);
  pmrem.dispose();
  return rt;
}

function makeCorkTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#bc8f56";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 0.8 + Math.random() * 2.2;
    g.fillStyle = i % 2 === 0 ? "rgba(86, 54, 24, 0.34)" : "rgba(232, 198, 146, 0.32)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


function makeVuScaleTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 144;
  const g = c.getContext("2d");
  const bg = g.createRadialGradient(128, 128, 12, 128, 80, 140);
  bg.addColorStop(0, "#ffd88a");
  bg.addColorStop(0.65, "#f5a742");
  bg.addColorStop(1, "#a65314");
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 144);

  g.strokeStyle = "#3b1b06";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(128, 132, 86, Math.PI * 1.18, Math.PI * 1.66);
  g.stroke();

  g.strokeStyle = "#b91c1c";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 132, 86, Math.PI * 1.66, Math.PI * 1.82);
  g.stroke();

  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1.18 + (i / 10) * 0.64);
    const x1 = 128 + Math.cos(a) * 76;
    const y1 = 132 + Math.sin(a) * 76;
    const x2 = 128 + Math.cos(a) * 90;
    const y2 = 132 + Math.sin(a) * 90;
    g.strokeStyle = i >= 8 ? "#991b1b" : "#291204";
    g.lineWidth = i % 2 === 0 ? 3 : 1.5;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  g.fillStyle = "#2b1305";
  g.font = "bold 24px monospace";
  g.textAlign = "center";
  g.fillText("VU", 128, 108);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


function makeVinylGrooveTexture(waxSpec, bands = []) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(256, 256, 40, 256, 256, 256);
  rg.addColorStop(0, waxSpec.mid);
  rg.addColorStop(0.55, waxSpec.base);
  rg.addColorStop(1, waxSpec.rim);
  g.fillStyle = rg;
  g.fillRect(0, 0, 512, 512);

  for (let r = 92; r < 246; r += 3) {
    g.strokeStyle = r % 9 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.22)";
    g.lineWidth = 1;
    g.beginPath();
    g.arc(256, 256, r, 0, Math.PI * 2);
    g.stroke();
  }

  // Visible track-divider silence rills on Album LPs (outer r=240 -> inner r=100)
  if (Array.isArray(bands) && bands.length > 1) {
    const outerPx = 240;
    const innerPx = 100;
    for (let i = 1; i < bands.length; i++) {
      const f = Math.max(0, Math.min(1, Number(bands[i]?.start) || 0));
      const bandR = outerPx - f * (outerPx - innerPx);
      g.strokeStyle = "rgba(0, 0, 0, 0.58)";
      g.lineWidth = 2.6;
      g.beginPath();
      g.arc(256, 256, bandR, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = "rgba(255, 255, 255, 0.22)";
      g.lineWidth = 1;
      g.beginPath();
      g.arc(256, 256, bandR - 1.5, 0, Math.PI * 2);
      g.stroke();
    }
  }

  [0.5, 3.64].forEach(ang => {
    const grad = g.createLinearGradient(
      256 + Math.cos(ang - 0.4) * 240, 256 + Math.sin(ang - 0.4) * 240,
      256 + Math.cos(ang + 0.4) * 240, 256 + Math.sin(ang + 0.4) * 240
    );
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.14)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(256, 256);
    g.arc(256, 256, 254, ang - 0.42, ang + 0.42);
    g.closePath();
    g.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


function makeCenterLabelTexture(rec, waxSpec, imgEl = null) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");

  g.fillStyle = waxSpec?.mid || "#27272a";
  g.fillRect(0, 0, 256, 256);

  let drewImg = false;
  if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
    try {
      g.drawImage(imgEl, 0, 0, 256, 256);
      drewImg = true;
    } catch {
      drewImg = false;
    }
  }

  if (!drewImg) {
    const grad = g.createRadialGradient(128, 128, 16, 128, 128, 128);
    grad.addColorStop(0, "#f5efe0");
    grad.addColorStop(0.65, waxSpec?.mid || "#ff5a36");
    grad.addColorStop(1, waxSpec?.base || "#18181b");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);

    g.fillStyle = "#14110f";
    g.font = "bold 20px monospace";
    g.textAlign = "center";
    g.fillText(rec?.pressingCode || "SPINCRATE", 128, 92);
    g.font = "bold 14px sans-serif";
    g.fillText((rec?.title || "Mystery Cut").slice(0, 18), 128, 174);
  }

  g.strokeStyle = "rgba(255,255,255,0.45)";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 128, 120, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = "#0e0e10";
  g.beginPath();
  g.arc(128, 128, 12, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


function makeSandstoneTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#d7a582");
  grad.addColorStop(0.5, "#c58b65");
  grad.addColorStop(1, "#a96d49");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Mineral sedimentary waves & speckle grain
  for (let i = 0; i < 60; i++) {
    const y0 = (i / 60) * 512;
    g.strokeStyle = i % 2 === 0 ? "rgba(110, 52, 26, 0.16)" : "rgba(248, 224, 198, 0.14)";
    g.lineWidth = 2 + (i % 4);
    g.beginPath();
    for (let x = 0; x <= 512; x += 24) {
      const y = y0 + Math.sin(x * 0.02 + i) * 4;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    g.fillStyle = i % 3 === 0 ? "rgba(74, 34, 16, 0.18)" : "rgba(255, 240, 220, 0.16)";
    g.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSpinCrate3DController(canvas, options = {}) {
  const onSelectFallback = typeof options.onUnavailable === "function" ? options.onUnavailable : () => {};
  const state = {
    model: "heritage",
    angleMode: "elevated",
    playing: false,
    hasDisc: false,
    recordId: "",
    rpm: 33,
    lidOpen: false,
    vinylColor: "obsidian",
    audioEnergy: 0,
    hoverParallaxX: 0,
    hoverParallaxY: 0,
    lidAnim: 0,
    armAnim: 0,
    trackProgress: 0,
    armProgressAnim: 0,
    armCueHop: 0,
    spinAngle: 0
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch (err) {
    onSelectFallback(err);
    return {
      supported: false,
      setModel() {},
      setAngleMode() {},
      setLidOpen() {},
      setRecord() {},
      setPlaying() {},
      setRpm() {},
      setTrackProgress() {},
      setAudioEnergy() {},
      setCorkboardCards() {},
      dispose() {}
    };
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6dfd3);
  const envTarget = makeStudioEnvTexture(renderer);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 1.45;
  const camera = new THREE.PerspectiveCamera(34, 1.4, 0.1, 60);

  // Studio Lights
  const hemi = new THREE.HemisphereLight(0xfffaf2, 0x2a1c12, 0.48);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.05);
  keyLight.position.set(4.8, 7.8, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 24;
  const dCam = 5.4;
  keyLight.shadow.camera.left = -dCam;
  keyLight.shadow.camera.right = dCam;
  keyLight.shadow.camera.top = dCam;
  keyLight.shadow.camera.bottom = -dCam;
  scene.add(keyLight);

  const warmBackStrip = new THREE.PointLight(0xffb469, 0.85, 10);
  warmBackStrip.position.set(0, 0.25, -2.42);
  scene.add(warmBackStrip);

  const coolRimLight = new THREE.DirectionalLight(0xdbeafe, 0.85);
  coolRimLight.position.set(-5.2, 3.8, 2.2);
  scene.add(coolRimLight);

  const frontFillLight = new THREE.DirectionalLight(0xfff8ee, 0.32);
  frontFillLight.position.set(0.4, 2.0, 6.5);
  scene.add(frontFillLight);

  // Textures & Environment Meshes
  const darkWoodTex = makeDarkWoodDeskTexture();
  const wallTex = makeLightWallTexture();
  const strobeTex = makeStrobeRimTexture();
  const aoTex = makeRadialAoTexture();
  const vinylBumpTex = makeVinylBumpTexture();
  const walnutTex = makeWalnutTexture();
  const corkTex = makeCorkTexture();
  const vuTex = makeVuScaleTexture();
  const concreteTex = makeConcreteTexture();
  const carbonTex = makeCarbonWeaveTexture();
  const heritageBadgeTex = makeHeritageBadgeTexture();
  const pitchScaleTex = makePitchScaleTexture();
  const cassetteShellTex = makeCassetteShellTexture();
  let corkboardTex = makeCorkboardTexture([]);

  // Empty Darker Smoked-Walnut Credenza Tabletop (Clean, uncluttered full-span surface!)
  const darkDeskMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, bumpMap: darkWoodTex, bumpScale: 0.015, roughness: 0.40, metalness: 0.06 });
  const credenzaCabMat = new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.72, metalness: 0.12 });

  const deskSlab = new THREE.Mesh(createRoundedBoxGeometry(16.5, 0.30, 6.2, 0.10, 0.03), darkDeskMat);
  deskSlab.position.set(0, -0.15, -0.10);
  deskSlab.castShadow = true;
  deskSlab.receiveShadow = true;
  scene.add(deskSlab);

  const deskCabinet = new THREE.Mesh(new THREE.BoxGeometry(15.8, 2.4, 5.6), credenzaCabMat);
  deskCabinet.position.set(0, -1.5, -0.15);
  scene.add(deskCabinet);

  // Light Gallery Plaster Back Wall
  const lightWall = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 16),
    new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92, metalness: 0.0 })
  );
  lightWall.position.set(0, 5.2, -2.65);
  lightWall.receiveShadow = true;
  scene.add(lightWall);

  // Framed Static PinBoard Corkboard Hanging on the Light Wall behind the turntables!
  const wallBoardGroup = new THREE.Group();
  wallBoardGroup.position.set(0, 1.56, -2.54);
  const corkFrameMat = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.42, metalness: 0.08 });
  const corkBoardMat = new THREE.MeshStandardMaterial({ map: corkboardTex, roughness: 0.88, metalness: 0.0 });

  const boardFrame = new THREE.Mesh(createRoundedBoxGeometry(5.65, 2.38, 0.14, 0.05, 0.02), corkFrameMat);
  boardFrame.castShadow = true;
  wallBoardGroup.add(boardFrame);

  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(5.32, 2.04), corkBoardMat);
  boardFace.position.z = 0.075;
  boardFace.receiveShadow = true;
  wallBoardGroup.add(boardFace);
  scene.add(wallBoardGroup);

  const shelfGlowBar = new THREE.Mesh(
    new THREE.BoxGeometry(15.8, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xffcf88, transparent: true, opacity: 0.44 })
  );
  shelfGlowBar.position.set(0, 0.02, -2.52);
  scene.add(shelfGlowBar);

  // Vinyl Textures & Shared Disc Group
  const vinylTexCache = new Map();
  function getVinylTex(colorKey, bands = []) {
    const key = VINYL_COLORS[colorKey] ? colorKey : "obsidian";
    const bandSig = Array.isArray(bands) && bands.length > 1
      ? bands.map(b => Math.round((Number(b.start) || 0) * 1000)).join(",")
      : "single";
    const cacheKey = `${key}::${bandSig}`;
    if (!vinylTexCache.has(cacheKey)) {
      if (vinylTexCache.size >= 24) {
        const oldestKey = vinylTexCache.keys().next().value;
        vinylTexCache.get(oldestKey)?.dispose();
        vinylTexCache.delete(oldestKey);
      }
      vinylTexCache.set(cacheKey, makeVinylGrooveTexture(VINYL_COLORS[key], bands));
    }
    return vinylTexCache.get(cacheKey);
  }

  const discGroup = new THREE.Group();
  const vinylMat = new THREE.MeshPhysicalMaterial({
    map: getVinylTex("obsidian"),
    bumpMap: vinylBumpTex,
    bumpScale: 0.022,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.72
  });
  const vinylMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.032, 64), vinylMat);
  vinylMesh.castShadow = true;
  vinylMesh.receiveShadow = true;
  discGroup.add(vinylMesh);

  let currentLabelTex = makeCenterLabelTexture(null, VINYL_COLORS.obsidian, null);
  const labelMat = new THREE.MeshStandardMaterial({ map: currentLabelTex, roughness: 0.50, metalness: 0.08 });
  const labelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.036, 48), labelMat);
  discGroup.add(labelMesh);
  discGroup.visible = false;

  // Shared Metals / Mats tuned for HDR studio specular highlights
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.85, depthWrite: false });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6bf62, metalness: 0.94, roughness: 0.16, envMapIntensity: 1.75 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1b1918, metalness: 0.72, roughness: 0.30, envMapIntensity: 1.35 });
  const silverSteelMat = new THREE.MeshStandardMaterial({ color: 0xdce3ed, roughness: 0.12, metalness: 0.96, envMapIntensity: 1.85 });
  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.38, metalness: 0.28, envMapIntensity: 1.25 });
  const brushedDarkMat = new THREE.MeshStandardMaterial({ color: 0x2c303a, roughness: 0.24, metalness: 0.78, envMapIntensity: 1.55 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, bumpMap: concreteTex, bumpScale: 0.025, roughness: 0.88, metalness: 0.03, envMapIntensity: 0.85 });
  const carbonMat = new THREE.MeshStandardMaterial({ map: carbonTex, roughness: 0.30, metalness: 0.45, envMapIntensity: 1.35 });

  function createKnurledKnob(r, h, bodyMat, capMat = bodyMat, pointerHex = 0) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.2, h * 0.25, 28), matteBlackMat);
    base.position.y = h * 0.125;
    g.add(base);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 32), bodyMat);
    body.position.y = h * 0.55;
    body.castShadow = true;
    g.add(body);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, h * 0.12, 28), capMat);
    topCap.position.y = h * 1.08;
    g.add(topCap);
    if (pointerHex) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(r * 0.16, h * 0.16, r * 0.62), new THREE.MeshStandardMaterial({ color: pointerHex, roughness: 0.3 }));
      tick.position.set(0, h * 1.12, -r * 0.32);
      g.add(tick);
    }
    return g;
  }

  function createTonearmRestCradle(postMat, cradleMat, height = 0.22) {
    const g = new THREE.Group();
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.03, 16), postMat);
    collar.position.y = 0.015;
    g.add(collar);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, height, 14), postMat);
    stem.position.y = height / 2;
    g.add(stem);
    const saddle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 10, 18, Math.PI), cradleMat);
    saddle.rotation.z = Math.PI;
    saddle.rotation.y = Math.PI / 2;
    saddle.position.y = height + 0.025;
    g.add(saddle);
    return g;
  }

  function createHingedLid({ width, height, depth, pivotY, pivotZ, hingeMat, glassMat, edgeColor = 0xe2e8f0, edgeOpacity = 0.28, hingeX = [-1.45, 1.45], frontHandle = false, trimMat = null }) {
    const pivot = new THREE.Group();
    pivot.position.set(0, pivotY, pivotZ);
    const geom = new THREE.BoxGeometry(width, height, depth);
    const mesh = new THREE.Mesh(geom, glassMat);
    mesh.position.set(0, height / 2, depth / 2);
    pivot.add(mesh);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geom),
      new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: edgeOpacity })
    );
    edges.position.copy(mesh.position);
    pivot.add(edges);
    hingeX.forEach(hx => {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.14), hingeMat);
      hinge.position.set(hx, 0.04, 0.05);
      pivot.add(hinge);
    });
    if (frontHandle && trimMat) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.035, 0.07), trimMat);
      lip.position.set(0, 0.025, depth + 0.02);
      pivot.add(lip);
    }
    return pivot;
  }

  function createBraidedConduit(pts, radius, cableMat, plugMat) {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 12, false), cableMat);
    tube.castShadow = true;
    g.add(tube);
    [0, 1].forEach(endIdx => {
      const p = pts[endIdx === 0 ? 0 : pts.length - 1];
      const next = pts[endIdx === 0 ? 1 : pts.length - 2];
      const dir = new THREE.Vector3().subVectors(next, p).normalize();
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.75, radius * 1.75, 0.12, 16), plugMat);
      plug.position.copy(p).addScaledVector(dir, 0.05);
      plug.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(plug);
    });
    return g;
  }

  // =========================================================
  // 1. THE HERITAGE (Traditional Luxury: Walnut, Brass & Analog VU)
  // =========================================================
  const heritageGroup = new THREE.Group();
  const walnutMat = new THREE.MeshPhysicalMaterial({
    map: walnutTex,
    bumpMap: walnutTex,
    bumpScale: 0.024,
    roughness: 0.25,
    metalness: 0.05,
    clearcoat: 0.48,
    clearcoatRoughness: 0.20,
    envMapIntensity: 1.25
  });
  const corkMat = new THREE.MeshStandardMaterial({ map: corkTex, bumpMap: corkTex, bumpScale: 0.018, roughness: 0.88, metalness: 0.02 });
  const heritageClearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.12,
    roughness: 0.04,
    metalness: 0.06,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const hShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.3), aoMat);
  hShadowBase.rotation.x = -Math.PI / 2;
  hShadowBase.position.y = 0.005;
  heritageGroup.add(hShadowBase);

  // Brass isolation spike-cones + coaster pucks beneath matte ebony sub-plinth
  [[-1.92, -1.32], [1.92, -1.32], [-1.92, 1.32], [1.92, 1.32]].forEach(([fx, fz]) => {
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.035, 28), darkMetalMat);
    coaster.position.set(fx, 0.017, fz);
    heritageGroup.add(coaster);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.14, 28), brassMat);
    cone.position.set(fx, 0.10, fz);
    cone.castShadow = true;
    heritageGroup.add(cone);
  });

  const hEbonySkirt = new THREE.Mesh(createRoundedBoxGeometry(4.36, 0.14, 3.10, 0.16, 0.025), darkMetalMat);
  hEbonySkirt.position.set(0, 0.23, 0);
  hEbonySkirt.castShadow = true;
  heritageGroup.add(hEbonySkirt);

  const heritagePlinth = new THREE.Mesh(createRoundedBoxGeometry(4.70, 0.56, 3.35, 0.22, 0.05), walnutMat);
  heritagePlinth.position.set(0, 0.58, 0);
  heritagePlinth.castShadow = true;
  heritagePlinth.receiveShadow = true;
  heritageGroup.add(heritagePlinth);

  // Brushed brass perimeter beltline inlay along plinth upper chamfer
  const hBrassTrimBar = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.028, 0.025), brassMat);
  hBrassTrimBar.position.set(0, 0.825, 1.665);
  heritageGroup.add(hBrassTrimBar);

  // Recessed analog VU meter with beveled brass frame & live needle
  const vuBezel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.09), brassMat);
  vuBezel.position.set(-1.44, 0.56, 1.66);
  heritageGroup.add(vuBezel);
  const vuFace = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.31), new THREE.MeshBasicMaterial({ map: vuTex }));
  vuFace.position.set(-1.44, 0.56, 1.708);
  heritageGroup.add(vuFace);
  const vuGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.32), heritageClearGlassMat);
  vuGlass.position.set(-1.44, 0.56, 1.716);
  heritageGroup.add(vuGlass);

  const vuNeedlePivot = new THREE.Group();
  vuNeedlePivot.position.set(-1.44, 0.43, 1.712);
  const vuNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.01), new THREE.MeshBasicMaterial({ color: 0x1f0d04 }));
  vuNeedle.position.y = 0.11;
  vuNeedlePivot.add(vuNeedle);
  heritageGroup.add(vuNeedlePivot);

  // Front toggle switches + engraved HERITAGE brass nameplate + knurled gain knob + 1/4" phone jack
  [-0.78, -0.54].forEach(tx => {
    const hexBase = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 6), brassMat);
    hexBase.rotation.x = Math.PI / 2;
    hexBase.position.set(tx, 0.56, 1.67);
    heritageGroup.add(hexBase);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.011, 0.14, 12), silverSteelMat);
    stem.rotation.x = Math.PI / 2.6;
    stem.position.set(tx, 0.57, 1.725);
    heritageGroup.add(stem);
  });
  const frontBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.17, 0.03),
    [brassMat, brassMat, brassMat, brassMat, new THREE.MeshStandardMaterial({ map: heritageBadgeTex, metalness: 0.78, roughness: 0.22 }), brassMat]
  );
  frontBadge.position.set(0.05, 0.56, 1.668);
  heritageGroup.add(frontBadge);

  const frontVol = createKnurledKnob(0.13, 0.12, brassMat, darkMetalMat, 0xfff8dc);
  frontVol.rotation.x = Math.PI / 2;
  frontVol.position.set(0.86, 0.56, 1.66);
  heritageGroup.add(frontVol);

  const phoneJackCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 20), brassMat);
  phoneJackCollar.rotation.x = Math.PI / 2;
  phoneJackCollar.position.set(1.44, 0.56, 1.67);
  heritageGroup.add(phoneJackCollar);
  const phoneJackHole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 16), matteBlackMat);
  phoneJackHole.rotation.x = Math.PI / 2;
  phoneJackHole.position.set(1.44, 0.56, 1.675);
  heritageGroup.add(phoneJackHole);

  const hPlatterAo = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 3.45), aoMat);
  hPlatterAo.rotation.x = -Math.PI / 2;
  hPlatterAo.position.set(-0.42, 0.862, 0.05);
  heritageGroup.add(hPlatterAo);

  const hWellTrim = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.64, 64), darkMetalMat);
  hWellTrim.rotation.x = -Math.PI / 2;
  hWellTrim.position.set(-0.42, 0.864, 0.05);
  heritageGroup.add(hWellTrim);

  const heritagePlatterGroup = new THREE.Group();
  heritagePlatterGroup.position.set(-0.42, 0.86, 0.05);
  const hRim = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.56, 0.22, 64), brassMat);
  hRim.position.y = 0.11;
  hRim.castShadow = true;
  hRim.receiveShadow = true;
  heritagePlatterGroup.add(hRim);
  const hBevelTop = new THREE.Mesh(new THREE.RingGeometry(1.43, 1.52, 64), brassMat);
  hBevelTop.rotation.x = -Math.PI / 2;
  hBevelTop.position.y = 0.222;
  heritagePlatterGroup.add(hBevelTop);
  const hCork = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.44, 0.032, 64), corkMat);
  hCork.position.y = 0.232;
  hCork.receiveShadow = true;
  heritagePlatterGroup.add(hCork);
  const hSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.26, 16), brassMat);
  hSpindle.position.y = 0.30;
  heritagePlatterGroup.add(hSpindle);
  heritageGroup.add(heritagePlatterGroup);

  const hSpeedDial = createKnurledKnob(0.17, 0.10, brassMat, brassMat, 0x1b1918);
  hSpeedDial.position.set(-1.82, 0.86, 1.12);
  heritageGroup.add(hSpeedDial);

  const speedPlate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.22), brassMat);
  speedPlate.position.set(1.72, 0.87, 1.12);
  heritageGroup.add(speedPlate);
  const speedToggle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.015, 0.12, 12), darkMetalMat);
  speedToggle.position.set(1.72, 0.92, 1.12);
  speedToggle.rotation.z = -0.25;
  heritageGroup.add(speedToggle);

  const hRestCradle = createTonearmRestCradle(brassMat, brassMat, 0.24);
  hRestCradle.position.set(1.12, 0.86, 1.00);
  heritageGroup.add(hRestCradle);

  const hArmPivot = new THREE.Group();
  hArmPivot.position.set(1.64, 0.86, -0.82);
  const hArmBaseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.04, 32), darkMetalMat);
  hArmBaseRing.position.y = 0.02;
  hArmPivot.add(hArmBaseRing);
  const hArmPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.22, 32), brassMat);
  hArmPedestal.position.y = 0.12;
  hArmPivot.add(hArmPedestal);
  const hCradle = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 12, 24), brassMat);
  hCradle.position.y = 0.28;
  hArmPivot.add(hCradle);
  const hCueLever = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 12), brassMat);
  hCueLever.rotation.x = Math.PI / 2.2;
  hCueLever.position.set(-0.22, 0.18, 0.12);
  hArmPivot.add(hCueLever);

  const hArmSwing = new THREE.Group();
  hArmSwing.position.y = 0.31;
  const sCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -0.44),
    new THREE.Vector3(0, 0.04, 0.22),
    new THREE.Vector3(-0.18, 0.03, 0.94),
    new THREE.Vector3(-0.48, -0.02, 1.70)
  ]);
  const sTube = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 28, 0.032, 12, false), brassMat);
  sTube.castShadow = true;
  hArmSwing.add(sTube);
  const hWeight = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.23, 24), brassMat);
  hWeight.rotation.x = Math.PI / 2;
  hWeight.position.set(0, 0, -0.38);
  hArmSwing.add(hWeight);
  const hWeightBand = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.134, 0.05, 24), darkMetalMat);
  hWeightBand.rotation.x = Math.PI / 2;
  hWeightBand.position.set(0, 0, -0.30);
  hArmSwing.add(hWeightBand);
  const hAntiSkate = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.08, 16), darkMetalMat);
  hAntiSkate.position.set(0.16, -0.02, -0.05);
  hArmSwing.add(hAntiSkate);
  const hHeadshell = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.068, 0.28), walnutMat);
  hHeadshell.position.set(-0.50, -0.03, 1.78);
  hHeadshell.rotation.y = 0.32;
  hArmSwing.add(hHeadshell);
  const hFingerLift = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.03), brassMat);
  hFingerLift.position.set(-0.42, -0.01, 1.76);
  hFingerLift.rotation.y = 0.32;
  hArmSwing.add(hFingerLift);
  const hGoldCart = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.14), brassMat);
  hGoldCart.position.set(-0.52, -0.075, 1.82);
  hGoldCart.rotation.y = 0.32;
  hArmSwing.add(hGoldCart);
  hArmPivot.add(hArmSwing);
  heritageGroup.add(hArmPivot);

  const hLidPivot = createHingedLid({
    width: 4.56,
    height: 0.44,
    depth: 3.18,
    pivotY: 0.86,
    pivotZ: -1.62,
    hingeMat: brassMat,
    glassMat: heritageClearGlassMat,
    edgeColor: 0xe9c46a,
    edgeOpacity: 0.42,
    frontHandle: true,
    trimMat: brassMat
  });
  heritageGroup.add(hLidPivot);
  scene.add(heritageGroup);

  // =========================================================
  // 2. THE SILHOUETTE (Minimalist Industrial: Matte Titanium, Strobe & Carbon)
  // =========================================================
  const silhouetteGroup = new THREE.Group();
  const strobeRimMat = new THREE.MeshStandardMaterial({ map: strobeTex, roughness: 0.26, metalness: 0.84 });
  const platterDeckMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.36, metalness: 0.72 });
  const sGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.13,
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const sShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 4.2), aoMat);
  sShadowBase.rotation.x = -Math.PI / 2;
  sShadowBase.position.y = 0.005;
  silhouetteGroup.add(sShadowBase);

  [[-1.95, -1.3], [1.95, -1.3], [-1.95, 1.3], [1.95, 1.3]].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.10, 24), brushedDarkMat);
    foot.position.set(fx, 0.05, fz);
    silhouetteGroup.add(foot);
  });

  const sPlinth = new THREE.Mesh(createRoundedBoxGeometry(4.56, 0.42, 3.26, 0.08, 0.022), matteBlackMat);
  sPlinth.position.set(0, 0.31, 0);
  sPlinth.castShadow = true;
  sPlinth.receiveShadow = true;
  silhouetteGroup.add(sPlinth);

  const sSideTrim = new THREE.Mesh(new THREE.BoxGeometry(4.50, 0.018, 0.016), silverSteelMat);
  sSideTrim.position.set(0, 0.49, 1.62);
  silhouetteGroup.add(sSideTrim);

  const sLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.02), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
  sLed.position.set(0, 0.31, 1.635);
  silhouetteGroup.add(sLed);

  const sStartBezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.30), darkMetalMat);
  sStartBezel.position.set(-1.90, 0.525, 1.24);
  silhouetteGroup.add(sStartBezel);
  const sStartBtn = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.22), brushedDarkMat);
  sStartBtn.position.set(-1.90, 0.54, 1.24);
  silhouetteGroup.add(sStartBtn);

  const sStrobeTower = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.16, 16), brushedDarkMat);
  sStrobeTower.position.set(-1.82, 0.59, 0.72);
  silhouetteGroup.add(sStrobeTower);
  const sStrobeLed = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xff5a36 }));
  sStrobeLed.position.set(-1.76, 0.63, 0.68);
  silhouetteGroup.add(sStrobeLed);

  const pitchPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 1.04),
    new THREE.MeshStandardMaterial({ map: pitchScaleTex, roughness: 0.35, metalness: 0.3 })
  );
  pitchPlate.rotation.x = -Math.PI / 2;
  pitchPlate.position.set(1.98, 0.523, 0.22);
  silhouetteGroup.add(pitchPlate);
  const sliderTrack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.88), darkMetalMat);
  sliderTrack.position.set(1.98, 0.528, 0.22);
  silhouetteGroup.add(sliderTrack);
  const sliderCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.13), silverSteelMat);
  sliderCap.position.set(1.98, 0.56, 0.22);
  silhouetteGroup.add(sliderCap);

  const sPlatterAo = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 3.45), aoMat);
  sPlatterAo.rotation.x = -Math.PI / 2;
  sPlatterAo.position.set(-0.38, 0.522, 0.06);
  silhouetteGroup.add(sPlatterAo);

  const sWellRing = new THREE.Mesh(new THREE.RingGeometry(1.54, 1.62, 64), brushedDarkMat);
  sWellRing.rotation.x = -Math.PI / 2;
  sWellRing.position.set(-0.38, 0.524, 0.06);
  silhouetteGroup.add(sWellRing);

  const sPlatterGroup = new THREE.Group();
  sPlatterGroup.position.set(-0.38, 0.52, 0.06);
  const sPlatterBase = new THREE.Mesh(new THREE.CylinderGeometry(1.51, 1.55, 0.20, 64), [strobeRimMat, silverSteelMat, darkMetalMat]);
  sPlatterBase.position.y = 0.10;
  sPlatterBase.castShadow = true;
  sPlatterGroup.add(sPlatterBase);
  const sPlatterTopBevel = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.51, 64), silverSteelMat);
  sPlatterTopBevel.rotation.x = -Math.PI / 2;
  sPlatterTopBevel.position.y = 0.202;
  sPlatterGroup.add(sPlatterTopBevel);
  const sPlatterMat = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.44, 0.03, 64), platterDeckMat);
  sPlatterMat.position.y = 0.21;
  sPlatterGroup.add(sPlatterMat);
  const sSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.24, 16), silverSteelMat);
  sSpindle.position.y = 0.28;
  sPlatterGroup.add(sSpindle);
  silhouetteGroup.add(sPlatterGroup);

  const sRestCradle = createTonearmRestCradle(silverSteelMat, brushedDarkMat, 0.21);
  sRestCradle.position.set(1.54, 0.52, 1.02);
  silhouetteGroup.add(sRestCradle);

  const sArmPivot = new THREE.Group();
  sArmPivot.position.set(1.58, 0.52, -0.78);
  const sGimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.22, 24), brushedDarkMat);
  sGimbal.position.y = 0.11;
  sArmPivot.add(sGimbal);
  const sGimbalRing = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 24), silverSteelMat);
  sGimbalRing.position.y = 0.22;
  sArmPivot.add(sGimbalRing);

  const sArmSwing = new THREE.Group();
  sArmSwing.position.y = 0.26;
  const straightTube = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.023, 2.08, 16), carbonMat);
  straightTube.rotation.x = Math.PI / 2;
  straightTube.position.z = 0.72;
  sArmSwing.add(straightTube);
  const sCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 16), silverSteelMat);
  sCollar.rotation.x = Math.PI / 2;
  sCollar.position.z = 1.66;
  sArmSwing.add(sCollar);
  const sCounter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.19, 24), silverSteelMat);
  sCounter.rotation.x = Math.PI / 2;
  sCounter.position.z = -0.30;
  sArmSwing.add(sCounter);
  const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.22), new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.32 }));
  sHead.position.set(-0.04, -0.02, 1.80);
  sArmSwing.add(sHead);
  sArmPivot.add(sArmSwing);
  silhouetteGroup.add(sArmPivot);

  const sLidPivot = createHingedLid({
    width: 4.46,
    height: 0.40,
    depth: 3.12,
    pivotY: 0.52,
    pivotZ: -1.58,
    hingeMat: brushedDarkMat,
    glassMat: sGlassMat,
    edgeColor: 0xe2e8f0,
    edgeOpacity: 0.26
  });
  silhouetteGroup.add(sLidPivot);
  silhouetteGroup.visible = false;
  scene.add(silhouetteGroup);

  // =========================================================
  // 3. THE PRISM (Futuristic Vertical Concept: Chamfered Glass Spine & Cantilever)
  // =========================================================
  const prismGroup = new THREE.Group();
  const prismShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.5), aoMat);
  prismShadowBase.rotation.x = -Math.PI / 2;
  prismShadowBase.position.y = 0.005;
  prismGroup.add(prismShadowBase);

  const pGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2ecf8,
    transparent: true,
    opacity: 0.34,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.85
  });
  const pRimAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    roughness: 0.25
  });

  [-1.25, 1.25].forEach(fx => {
    const railFoot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 1.48), silverSteelMat);
    railFoot.position.set(fx, 0.03, 0.06);
    prismGroup.add(railFoot);
  });
  const prismBase = new THREE.Mesh(createRoundedBoxGeometry(3.25, 0.22, 1.56, 0.08, 0.025), brushedDarkMat);
  prismBase.position.set(0, 0.17, 0.06);
  prismBase.castShadow = true;
  prismBase.receiveShadow = true;
  prismGroup.add(prismBase);

  const prismTachBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.02, 0.02), pRimAccentMat);
  prismTachBar.position.set(0, 0.17, 0.845);
  prismGroup.add(prismTachBar);

  const prismCradleGroup = new THREE.Group();
  prismCradleGroup.position.set(0, 0.26, 0.06);
  prismCradleGroup.rotation.x = -0.14;
  prismGroup.add(prismCradleGroup);

  const pSpineBeam = new THREE.Mesh(createRoundedBoxGeometry(0.66, 3.26, 0.20, 0.04, 0.015), brushedDarkMat);
  pSpineBeam.position.set(0, 1.66, -0.02);
  pSpineBeam.castShadow = true;
  prismCradleGroup.add(pSpineBeam);

  [-0.95, 0.95].forEach(wx => {
    const wing = new THREE.Mesh(createRoundedBoxGeometry(1.18, 2.75, 0.09, 0.04, 0.012), pGlassMat);
    wing.position.set(wx, 1.44, 0.0);
    wing.rotation.z = wx < 0 ? 0.05 : -0.05;
    prismCradleGroup.add(wing);

    const clampShoe = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.24), silverSteelMat);
    clampShoe.position.set(wx * 0.72, 0.07, 0.0);
    prismCradleGroup.add(clampShoe);
  });

  const prismBackPlatter = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.07, 64), matteBlackMat);
  prismBackPlatter.rotation.x = Math.PI / 2;
  prismBackPlatter.position.set(0, 2.12, 0.12);
  prismBackPlatter.castShadow = true;
  prismCradleGroup.add(prismBackPlatter);
  const prismPlatterTrim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.022, 12, 64), silverSteelMat);
  prismPlatterTrim.position.set(0, 2.12, 0.155);
  prismCradleGroup.add(prismPlatterTrim);

  const prismClampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.08, 32), silverSteelMat);
  prismClampBase.rotation.x = Math.PI / 2;
  prismClampBase.position.set(0, 2.12, 0.24);
  prismCradleGroup.add(prismClampBase);
  const prismClampCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 32), carbonMat);
  prismClampCap.rotation.x = Math.PI / 2;
  prismClampCap.position.set(0, 2.12, 0.25);
  prismCradleGroup.add(prismClampCap);

  const prismPlatterAnchor = new THREE.Group();
  prismPlatterAnchor.position.set(0, 2.12, 0.19);
  prismCradleGroup.add(prismPlatterAnchor);

  // Machined right vertical rest stanchion mounted cleanly up from right glass shoe (no floating bracket)
  const pRestPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 2.52, 14), silverSteelMat);
  pRestPillar.position.set(1.50, 1.34, 0.20);
  prismCradleGroup.add(pRestPillar);
  const pRestPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.16), silverSteelMat);
  pRestPost.position.set(1.52, 2.62, 0.24);
  prismCradleGroup.add(pRestPost);

  const pArmPivot = new THREE.Group();
  pArmPivot.position.set(1.34, 0.68, 0.28);
  const pTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.14, 32), silverSteelMat);
  pTurret.rotation.x = Math.PI / 2;
  pArmPivot.add(pTurret);
  const pTurretCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.17, 24), brushedDarkMat);
  pTurretCore.rotation.x = Math.PI / 2;
  pArmPivot.add(pTurretCore);

  const pArmSwing = new THREE.Group();
  pArmSwing.position.z = -0.02;
  const pArmTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 1.82, 16), silverSteelMat);
  pArmTube.position.set(0, 0.88, -0.02);
  pArmTube.castShadow = true;
  pArmSwing.add(pArmTube);
  const pCounter = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 24), brushedDarkMat);
  pCounter.rotation.x = Math.PI / 2;
  pCounter.position.set(0, -0.18, -0.02);
  pArmSwing.add(pCounter);
  const pHeadshellNeck = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.075), darkMetalMat);
  pHeadshellNeck.position.set(-0.09, 1.80, -0.02);
  pHeadshellNeck.rotation.z = 0.28;
  pArmSwing.add(pHeadshellNeck);
  const pStylus = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), pRimAccentMat);
  pStylus.position.set(-0.16, 1.86, -0.04);
  pArmSwing.add(pStylus);
  pArmPivot.add(pArmSwing);
  prismCradleGroup.add(pArmPivot);

  prismGroup.visible = false;
  scene.add(prismGroup);

  // =========================================================
  // 4. THE MONOLITH (Brutalist Architectural: Stepped Basalt Concrete & Heavy Clamp)
  // =========================================================
  const monolithGroup = new THREE.Group();
  const monoShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 4.4), aoMat);
  monoShadowBase.rotation.x = -Math.PI / 2;
  monoShadowBase.position.y = 0.005;
  monolithGroup.add(monoShadowBase);

  const monoIronMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.46, metalness: 0.72, envMapIntensity: 1.2 });
  const monoSteelMat = new THREE.MeshStandardMaterial({ color: 0x4b515c, roughness: 0.34, metalness: 0.80, envMapIntensity: 1.4 });
  const monoShieldGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // Heavy recessed dark cast-iron plinth footing
  const monoShadowFoot = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.18, 3.06), monoIronMat);
  monoShadowFoot.position.set(0, 0.09, 0);
  monoShadowFoot.castShadow = true;
  monolithGroup.add(monoShadowFoot);

  // Brutalist board-formed stepped basalt concrete chassis
  const monoConcretePlinth = new THREE.Mesh(createRoundedBoxGeometry(4.82, 0.62, 3.42, 0.04, 0.02), concreteMat);
  monoConcretePlinth.position.set(0, 0.49, 0);
  monoConcretePlinth.castShadow = true;
  monoConcretePlinth.receiveShadow = true;
  monolithGroup.add(monoConcretePlinth);

  // Deeply milled steel control channel across front concrete face
  const monoFrontChannel = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.17, 0.06), monoIronMat);
  monoFrontChannel.position.set(0, 0.42, 1.70);
  monolithGroup.add(monoFrontChannel);

  const monoAmberSlit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.02), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  monoAmberSlit.position.set(-1.55, 0.42, 1.732);
  monolithGroup.add(monoAmberSlit);

  // Chunky architectural control switches + solid machined gunmetal cylinder knobs
  [-0.78, -0.52].forEach(sx => {
    const switchBlk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), monoSteelMat);
    switchBlk.position.set(sx, 0.42, 1.73);
    monolithGroup.add(switchBlk);
  });
  [0.74, 1.24].forEach((kx, idx) => {
    const k = createKnurledKnob(0.15, 0.12, idx === 0 ? monoSteelMat : monoIronMat, brassMat, 0xf59e0b);
    k.rotation.x = Math.PI / 2;
    k.position.set(kx, 0.42, 1.70);
    monolithGroup.add(k);
  });

  // Heavy blackened steel structural L-plate recessed into top concrete deck
  const monoSteelBay = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 3.12), monoIronMat);
  monoSteelBay.position.set(1.66, 0.802, 0);
  monolithGroup.add(monoSteelBay);

  const monoPlatterPocket = new THREE.Mesh(new THREE.RingGeometry(1.50, 1.62, 64), monoIronMat);
  monoPlatterPocket.rotation.x = -Math.PI / 2;
  monoPlatterPocket.position.set(-0.40, 0.804, 0.04);
  monolithGroup.add(monoPlatterPocket);

  const monoPlatterAnchor = new THREE.Group();
  monoPlatterAnchor.position.set(-0.40, 0.80, 0.04);
  const mPlatter = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.51, 0.21, 64), monoSteelMat);
  mPlatter.position.y = 0.105;
  mPlatter.castShadow = true;
  mPlatter.receiveShadow = true;
  monoPlatterAnchor.add(mPlatter);
  const mPlatterTop = new THREE.Mesh(new THREE.CylinderGeometry(1.43, 1.43, 0.024, 64), matteBlackMat);
  mPlatterTop.position.y = 0.215;
  monoPlatterAnchor.add(mPlatterTop);
  const mSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.26, 16), silverSteelMat);
  mSpindle.position.y = 0.29;
  monoPlatterAnchor.add(mSpindle);

  // Heavy CNC record weight stabilizer clamp seated over center label when vinyl is loaded
  const mCenterClamp = new THREE.Group();
  mCenterClamp.position.y = 0.25;
  const mClampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.14, 36), monoIronMat);
  mClampBody.position.y = 0.07;
  mClampBody.castShadow = true;
  mCenterClamp.add(mClampBody);
  const mClampBrassCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 32), brassMat);
  mClampBrassCollar.position.y = 0.145;
  mCenterClamp.add(mClampBrassCollar);
  mCenterClamp.visible = false;
  monoPlatterAnchor.add(mCenterClamp);
  monolithGroup.add(monoPlatterAnchor);

  const mRestCradle = createTonearmRestCradle(monoIronMat, monoSteelMat, 0.23);
  mRestCradle.position.set(1.54, 0.80, 1.02);
  monolithGroup.add(mRestCradle);

  // Brutalist square box-beam tonearm on solid turret
  const mArmPivot = new THREE.Group();
  mArmPivot.position.set(1.62, 0.80, -0.82);
  const mTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.22, 32), monoIronMat);
  mTurret.position.y = 0.11;
  mTurret.castShadow = true;
  mArmPivot.add(mTurret);
  const mTurretCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 28), brassMat);
  mTurretCap.position.y = 0.23;
  mArmPivot.add(mTurretCap);

  const mArmSwing = new THREE.Group();
  mArmSwing.position.y = 0.27;
  const mSquareBeam = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.052, 2.08), monoSteelMat);
  mSquareBeam.position.set(0, 0, 0.72);
  mSquareBeam.castShadow = true;
  mArmSwing.add(mSquareBeam);
  const mWeightBlock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.20, 0.26), monoIronMat);
  mWeightBlock.position.set(0, 0, -0.32);
  mArmSwing.add(mWeightBlock);
  const mHeadBlock = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.24), monoIronMat);
  mHeadBlock.position.set(-0.06, -0.02, 1.80);
  mArmSwing.add(mHeadBlock);
  const mBronzeTip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.12), brassMat);
  mBronzeTip.position.set(-0.08, -0.065, 1.84);
  mArmSwing.add(mBronzeTip);
  mArmPivot.add(mArmSwing);
  monolithGroup.add(mArmPivot);

  // Steel-framed smoked architectural dust cover shield
  const mLidPivot = createHingedLid({
    width: 4.70,
    height: 0.42,
    depth: 3.30,
    pivotY: 0.80,
    pivotZ: -1.66,
    hingeMat: monoIronMat,
    glassMat: monoShieldGlassMat,
    edgeColor: 0x1e2024,
    edgeOpacity: 0.72,
    hingeX: [-1.65, 1.65]
  });
  monolithGroup.add(mLidPivot);

  monolithGroup.visible = false;
  scene.add(monolithGroup);

  // =========================================================
  // 5. THE MODULAR (Exposed Mechanical: Open Extrusion Frame, Belt Drive & Tape Array)
  // =========================================================
  const modularGroup = new THREE.Group();
  const modBodyMat = new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.34, metalness: 0.56, envMapIntensity: 1.4 });
  const modRailMat = new THREE.MeshStandardMaterial({ color: 0x2c313d, roughness: 0.28, metalness: 0.74, envMapIntensity: 1.5 });
  const modTrimMat = new THREE.MeshStandardMaterial({ color: 0x13161d, roughness: 0.40, metalness: 0.32, envMapIntensity: 1.2 });
  const modKeyMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.5 });

  const modShadow = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.4), aoMat);
  modShadow.rotation.x = -Math.PI / 2;
  modShadow.position.set(-0.2, 0.005, 0.1);
  modularGroup.add(modShadow);

  // Wide open machined aluminum rail chassis (bounds x: [-2.95, +0.55], z: [-1.45, +1.75]) -> ZERO vinyl overhang!
  const modDeckPlate = new THREE.Mesh(createRoundedBoxGeometry(3.32, 0.12, 3.06, 0.06, 0.015), modTrimMat);
  modDeckPlate.position.set(-1.20, 0.18, 0.15);
  modDeckPlate.castShadow = true;
  modDeckPlate.receiveShadow = true;
  modularGroup.add(modDeckPlate);

  // Outer perimeter extrusion beams + machined corner bolts & isolation feet
  [[-2.82, 0.15, 0.18, 3.16], [0.42, 0.15, 0.18, 3.16]].forEach(([rx, rz, rw, rd]) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.26, rd), modRailMat);
    rail.position.set(rx, 0.22, rz);
    rail.castShadow = true;
    modularGroup.add(rail);
  });
  [[-1.20, -1.36, 3.42, 0.18], [-1.20, 1.66, 3.42, 0.18]].forEach(([rx, rz, rw, rd]) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.26, rd), modRailMat);
    rail.position.set(rx, 0.22, rz);
    rail.castShadow = true;
    modularGroup.add(rail);
  });
  [[-2.82, -1.36], [0.42, -1.36], [-2.82, 1.66], [0.42, 1.66]].forEach(([cx, cz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.10, 24), matteBlackMat);
    foot.position.set(cx, 0.05, cz);
    modularGroup.add(foot);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 6), silverSteelMat);
    bolt.position.set(cx, 0.365, cz);
    modularGroup.add(bolt);
  });

  // Control bar strip on rear-left rail (cleanly away from tonearm at rear-right!)
  [-2.02, -1.56].forEach((kx, kIdx) => {
    const knob = createKnurledKnob(0.12, 0.08, silverSteelMat, matteBlackMat, 0xff5a36);
    knob.position.set(kx, 0.24, -1.10);
    knob.rotation.y = kIdx === 0 ? 0.45 : -0.4;
    modularGroup.add(knob);
  });
  [-1.08, -0.88].forEach((lx, idx) => {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x22c55e : 0xf59e0b }));
    led.position.set(lx, 0.255, -1.10);
    modularGroup.add(led);
  });

  // Isolated Brushless Drive Motor Pod + Spinning Brass Pulley + Visible Drive Belt Loop!
  const modMotorPod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.34, 32), brushedDarkMat);
  modMotorPod.position.set(-2.46, 0.26, -0.96);
  modMotorPod.castShadow = true;
  modularGroup.add(modMotorPod);
  const modPulleyWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24), brassMat);
  modPulleyWheel.position.set(-2.46, 0.46, -0.96);
  modularGroup.add(modPulleyWheel);

  // Bronze sub-platter wheel + clear smoked platter + spindle
  const modPlatterAnchor = new THREE.Group();
  modPlatterAnchor.position.set(-1.24, 0.38, 0.22);
  const modSubPlatter = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.08, 48), brassMat);
  modSubPlatter.position.y = 0.04;
  modPlatterAnchor.add(modSubPlatter);
  const modClearPlatter = new THREE.Mesh(
    new THREE.CylinderGeometry(1.44, 1.44, 0.05, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x2a3342, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.08, clearcoat: 1.0, envMapIntensity: 1.7 })
  );
  modClearPlatter.position.y = 0.095;
  modPlatterAnchor.add(modClearPlatter);
  const modSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.22, 16), silverSteelMat);
  modSpindle.position.y = 0.17;
  modPlatterAnchor.add(modSpindle);
  modularGroup.add(modPlatterAnchor);

  // Continuous closed rubber drive belt tangent around Pulley (-2.46, -0.96) and Sub-Platter (-1.24, +0.22)
  const beltPts = [
    new THREE.Vector3(-2.55, 0.44, -0.90),
    new THREE.Vector3(-2.14, 0.44, 0.30),
    new THREE.Vector3(-1.30, 0.44, 1.12),
    new THREE.Vector3(-0.42, 0.44, 0.22),
    new THREE.Vector3(-1.22, 0.44, -0.66),
    new THREE.Vector3(-2.38, 0.44, -1.04)
  ];
  const beltCurve = new THREE.CatmullRomCurve3(beltPts, true, "catmullrom", 0.35);
  const modDriveBelt = new THREE.Mesh(new THREE.TubeGeometry(beltCurve, 64, 0.016, 8, true), matteBlackMat);
  modularGroup.add(modDriveBelt);

  // Isolated VTA Tonearm Tower (rear-right of left chassis, completely clear of platter & knobs)
  const modRestCradle = createTonearmRestCradle(silverSteelMat, brassMat, 0.24);
  modRestCradle.position.set(0.40, 0.35, 0.66);
  modularGroup.add(modRestCradle);

  const modArmPivot = new THREE.Group();
  modArmPivot.position.set(0.34, 0.35, -1.06);
  const modArmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.16, 28), brushedDarkMat);
  modArmBase.position.y = 0.08;
  modArmPivot.add(modArmBase);
  const modVtaCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 24), brassMat);
  modVtaCollar.position.y = 0.18;
  modArmPivot.add(modVtaCollar);

  const modArmSwing = new THREE.Group();
  modArmSwing.position.y = 0.24;
  // Twin-rail truss tonearm pipes + brass sphere counterweight
  [-0.022, 0.022].forEach(rx => {
    const trussRail = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.98, 12), silverSteelMat);
    trussRail.rotation.x = Math.PI / 2;
    trussRail.position.set(rx, 0, 0.70);
    modArmSwing.add(trussRail);
  });
  const modCounterSphere = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.14, 24), brassMat);
  modCounterSphere.rotation.x = Math.PI / 2;
  modCounterSphere.position.set(0, 0, -0.26);
  modArmSwing.add(modCounterSphere);
  const modHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.22), brushedDarkMat);
  modHead.position.set(-0.07, -0.02, 1.70);
  modArmSwing.add(modHead);
  const modCart = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.14), new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.28 }));
  modCart.position.set(-0.08, -0.06, 1.72);
  modArmSwing.add(modCart);
  modArmPivot.add(modArmSwing);
  modularGroup.add(modArmPivot);

  // Laboratory Hinged Clamshell Dust Cover covering ONLY the left turntable chassis!
  const modGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.13,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const modLidPivot = createHingedLid({
    width: 3.36,
    height: 0.36,
    depth: 3.08,
    pivotY: 0.35,
    pivotZ: -1.42,
    hingeMat: silverSteelMat,
    glassMat: modGlassMat,
    edgeColor: 0x94a3b8,
    edgeOpacity: 0.42,
    hingeX: [-1.15, 1.15]
  });
  modLidPivot.position.x = -1.20;
  modularGroup.add(modLidPivot);

  // Right Outboard Array (Preamp Disc + Cassette Recorder) wired cleanly via collared XLR conduits!
  const modPreampPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.24, 48), modBodyMat);
  modPreampPuck.position.set(1.75, 0.12, -0.78);
  modPreampPuck.castShadow = true;
  modularGroup.add(modPreampPuck);
  const modPreampRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.02, 10, 48), silverSteelMat);
  modPreampRing.rotation.x = Math.PI / 2;
  modPreampRing.position.set(1.75, 0.245, -0.78);
  modularGroup.add(modPreampRing);
  const modPreampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.25, 48), modTrimMat);
  modPreampGlass.position.set(1.75, 0.12, -0.78);
  modularGroup.add(modPreampGlass);
  const modPreampDial = createKnurledKnob(0.24, 0.10, brushedDarkMat, silverSteelMat, 0x22c55e);
  modPreampDial.position.set(1.75, 0.24, -0.78);
  modularGroup.add(modPreampDial);

  // Micro-Cassette Transport Deck with window cassette shell & dual spinning spools!
  const modCassetteBody = new THREE.Mesh(createRoundedBoxGeometry(1.52, 0.26, 1.06, 0.06, 0.02), modBodyMat);
  modCassetteBody.position.set(1.75, 0.13, 0.78);
  modCassetteBody.castShadow = true;
  modularGroup.add(modCassetteBody);
  const modCassetteWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 0.62),
    new THREE.MeshStandardMaterial({ map: cassetteShellTex, roughness: 0.25, metalness: 0.2 })
  );
  modCassetteWindow.rotation.x = -Math.PI / 2;
  modCassetteWindow.position.set(1.75, 0.264, 0.68);
  modularGroup.add(modCassetteWindow);

  const modTapeReels = [];
  [-0.26, 0.26].forEach(rx => {
    const reelGroup = new THREE.Group();
    reelGroup.position.set(1.75 + rx, 0.27, 0.68);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.022, 18), silverSteelMat);
    reelGroup.add(spool);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.03), matteBlackMat);
    reelGroup.add(tooth);
    modularGroup.add(reelGroup);
    modTapeReels.push(reelGroup);
  });
  [-0.39, -0.13, 0.13, 0.39].forEach(kx => {
    const tKey = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.05, 0.15), modKeyMat);
    tKey.position.set(1.75 + kx, 0.26, 1.16);
    modularGroup.add(tKey);
  });

  // Braided audio conduits with XLR collars connecting Deck <-> Preamp <-> Cassette
  modularGroup.add(createBraidedConduit(
    [new THREE.Vector3(0.50, 0.20, -0.60), new THREE.Vector3(0.84, 0.26, -0.72), new THREE.Vector3(1.00, 0.16, -0.78)],
    0.028, matteBlackMat, silverSteelMat
  ));
  modularGroup.add(createBraidedConduit(
    [new THREE.Vector3(1.75, 0.14, -0.04), new THREE.Vector3(1.75, 0.22, 0.12), new THREE.Vector3(1.75, 0.14, 0.28)],
    0.028, matteBlackMat, silverSteelMat
  ));

  modularGroup.visible = false;
  scene.add(modularGroup);

  function attachDiscToActiveModel() {
    if (discGroup.parent) discGroup.parent.remove(discGroup);
    if (state.model === "heritage") {
      discGroup.position.set(0, 0.265, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      heritagePlatterGroup.add(discGroup);
    } else if (state.model === "silhouette") {
      discGroup.position.set(0, 0.242, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      sPlatterGroup.add(discGroup);
    } else if (state.model === "prism") {
      discGroup.position.set(0, 0, 0);
      discGroup.rotation.set(Math.PI / 2, state.spinAngle, 0);
      prismPlatterAnchor.add(discGroup);
    } else if (state.model === "monolith") {
      discGroup.position.set(0, 0.245, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      monoPlatterAnchor.add(discGroup);
    } else {
      discGroup.position.set(0, 0.140, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      modPlatterAnchor.add(discGroup);
    }
    mCenterClamp.visible = state.hasDisc;
  }

  function applyPrismColor() {
    const wax = VINYL_COLORS[state.vinylColor] || VINYL_COLORS.obsidian;
    const baseHex = (state.hasDisc && state.vinylColor !== "obsidian" && state.vinylColor !== "pearl")
      ? wax.mid
      : "#38bdf8";
    const c = new THREE.Color(baseHex);
    pRimAccentMat.color.copy(c);
    pRimAccentMat.emissive.copy(c);
  }

  function syncVisibility() {
    heritageGroup.visible = state.model === "heritage";
    silhouetteGroup.visible = state.model === "silhouette";
    prismGroup.visible = state.model === "prism";
    monolithGroup.visible = state.model === "monolith";
    modularGroup.visible = state.model === "modular";
    attachDiscToActiveModel();
    applyPrismColor();
  }

  syncVisibility();

  const onMove = e => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    state.hoverParallaxX = nx * 0.22;
    state.hoverParallaxY = ny * 0.10;
  };
  const onLeave = () => {
    state.hoverParallaxX = 0;
    state.hoverParallaxY = 0;
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);

  function resizeIfNeeded() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    const targetW = Math.round(w * renderer.getPixelRatio());
    const targetH = Math.round(h * renderer.getPixelRatio());
    if (canvas.width !== targetW || canvas.height !== targetH) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  const camCurPos = new THREE.Vector3(0, 4.1, 6.7);
  const camCurLook = new THREE.Vector3(0, 0.88, -0.35);
  const camTargetPos = new THREE.Vector3();
  const camTargetLook = new THREE.Vector3();

  function computeCameraTargets() {
    const px = state.hoverParallaxX * 1.25;
    const py = state.hoverParallaxY * 0.75;

    if (state.model === "prism") {
      if (state.angleMode === "top") {
        camTargetPos.set(1.35 + px, 4.35 - py, 8.2);
        camTargetLook.set(0, 2.0, 0);
      } else if (state.angleMode === "front") {
        camTargetPos.set(px, 2.25 - py, 9.2);
        camTargetLook.set(0, 2.0, -0.15);
      } else {
        camTargetPos.set(-1.35 + px, 3.15 - py, 8.85);
        camTargetLook.set(0, 1.9, -0.15);
      }
      return;
    }

    if (state.model === "modular") {
      if (state.angleMode === "top") {
        camTargetPos.set(-0.2 + px, 7.85 - py, 2.35);
        camTargetLook.set(-0.2, 0.25, 0.1);
      } else if (state.angleMode === "front") {
        camTargetPos.set(-0.2 + px, 2.45 - py, 8.6);
        camTargetLook.set(-0.2, 0.85, -0.15);
      } else {
        camTargetPos.set(-0.2 + px, 5.25 - py, 6.75);
        camTargetLook.set(-0.2, 0.75, -0.15);
      }
      return;
    }

    // Heritage, Silhouette, Monolith (horizontal sculptural decks)
    const isSil = state.model === "silhouette";
    if (state.angleMode === "top") {
      camTargetPos.set(px, 7.05 - py, 3.05);
      camTargetLook.set(0, 0.55, 0.05);
    } else if (state.angleMode === "front") {
      camTargetPos.set(px, isSil ? 2.15 - py : 2.15 - py, 8.35);
      camTargetLook.set(0, 1.0, -0.35);
    } else {
      camTargetPos.set(px, 4.25 - py, 6.95);
      camTargetLook.set(0, 0.88, -0.35);
    }
  }

  let rafId = 0;
  let lastTs = 0;
  let disposed = false;

  function renderFrame(ts) {
    if (disposed) return;
    resizeIfNeeded();
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;

    if (state.hasDisc && state.playing) {
      const omega = state.rpm === 45 ? 4.71 : 3.49;
      state.spinAngle = (state.spinAngle + omega * dt) % (Math.PI * 2);
      if (state.model === "prism") {
        discGroup.rotation.set(Math.PI / 2, state.spinAngle, 0);
      } else {
        discGroup.rotation.set(0, state.spinAngle, 0);
      }
      modPulleyWheel.rotation.y += omega * 2.4 * dt;
      modTapeReels.forEach(r => { r.rotation.y += dt * 2.2; });
    }

    // Tonearms swing smoothly from rest onto grooves and track inward from outer edge (0) -> inner (1)
    const armTarget = state.hasDisc ? 1 : 0;
    state.armAnim += (armTarget - state.armAnim) * Math.min(1, dt * 8);
    state.armProgressAnim += (state.trackProgress - state.armProgressAnim) * Math.min(1, dt * 7);
    state.armCueHop = Math.max(0, state.armCueHop - dt * 2.4);

    const p = state.hasDisc ? state.armProgressAnim : 0;
    const pauseHover = state.hasDisc && !state.playing ? 0.42 : 0;
    const hopLift = state.armCueHop > 0 ? Math.sin(Math.min(1, state.armCueHop) * Math.PI) : 0;
    const armLift = Math.max(pauseHover, hopLift);

    hArmSwing.rotation.y = (-0.26 - 0.42 * p) * state.armAnim;
    hArmSwing.rotation.x = -0.075 * armLift * state.armAnim;

    sArmSwing.rotation.y = (-0.48 - 0.43 * p) * state.armAnim;
    sArmSwing.rotation.x = -0.075 * armLift * state.armAnim;

    const prismTargetZ = -0.04 + 0.415 * p;
    pArmSwing.rotation.z = -0.18 + (prismTargetZ - (-0.18)) * state.armAnim;
    pArmSwing.rotation.x = 0.075 * armLift * state.armAnim;

    mArmSwing.rotation.y = (-0.48 - 0.42 * p) * state.armAnim;
    mArmSwing.rotation.x = -0.075 * armLift * state.armAnim;

    const modTargetY = -0.15 - 0.45 * p;
    modArmSwing.rotation.y = 0.08 + (modTargetY - 0.08) * state.armAnim;
    modArmSwing.rotation.x = -0.075 * armLift * state.armAnim;

    // Distinct dust-cover animations across all 4 applicable decks
    const lidTarget = state.lidOpen ? 1 : 0;
    state.lidAnim += (lidTarget - state.lidAnim) * Math.min(1, dt * 8);
    hLidPivot.rotation.x = -0.92 * state.lidAnim;
    sLidPivot.rotation.x = -0.96 * state.lidAnim;
    mLidPivot.rotation.x = -0.92 * state.lidAnim;
    modLidPivot.rotation.x = -0.94 * state.lidAnim;

    // Analog VU meter & understated Prism hairline tachometer reactivity
    const organicPulse = state.playing ? (0.35 + 0.35 * Math.sin(ts * 0.008) + 0.20 * Math.cos(ts * 0.019)) : 0;
    const meterLevel = state.playing ? Math.max(state.audioEnergy, organicPulse) : 0;
    vuNeedlePivot.rotation.z = 0.56 - meterLevel * 1.02;
    pRimAccentMat.emissiveIntensity = state.hasDisc ? (state.playing ? 0.28 + meterLevel * 0.42 : 0.25) : 0.16;

    computeCameraTargets();
    const camLerp = Math.min(1, dt * 9);
    camCurPos.lerp(camTargetPos, camLerp);
    camCurLook.lerp(camTargetLook, camLerp);
    camera.position.copy(camCurPos);
    camera.lookAt(camCurLook);

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(renderFrame);
  }

  rafId = requestAnimationFrame(renderFrame);

  return {
    supported: true,
    setModel(modelId) {
      if (!TURNTABLE_MODELS[modelId] || state.model === modelId) return;
      state.model = modelId;
      syncVisibility();
    },
    setAngleMode(angleId) {
      if (!ANGLE_MODES[angleId]) return;
      state.angleMode = angleId;
    },
    setLidOpen(open) {
      state.lidOpen = Boolean(open);
    },
    setRpm(rpm) {
      state.rpm = rpm === 45 ? 45 : 33;
    },
    setPlaying(playing) {
      state.playing = Boolean(playing);
    },
    setTrackProgress(progress, { cueHop = false } = {}) {
      const next = Math.max(0, Math.min(1, Number(progress) || 0));
      if (cueHop || Math.abs(next - state.trackProgress) > 0.03) {
        state.armCueHop = 1;
      }
      state.trackProgress = next;
    },
    setAudioEnergy(level) {
      state.audioEnergy = Math.max(0, Math.min(1, Number(level) || 0));
    },
    setCorkboardCards(cards) {
      const next = makeCorkboardTexture(cards);
      if (corkboardTex) corkboardTex.dispose();
      corkboardTex = next;
      corkBoardMat.map = next;
      corkBoardMat.needsUpdate = true;
    },
    setRecord(rec) {
      const wasLoaded = state.hasDisc;
      const prevId = state.recordId;
      state.hasDisc = Boolean(rec);
      state.recordId = String(rec?.id || "");
      discGroup.visible = state.hasDisc;
      mCenterClamp.visible = state.hasDisc;
      if (!rec) {
        state.trackProgress = 0;
        state.armCueHop = 0;
        applyPrismColor();
        return;
      }
      const waxKey = VINYL_COLORS[rec.vinylColor] ? rec.vinylColor : "obsidian";
      state.vinylColor = waxKey;
      const waxSpec = VINYL_COLORS[waxKey];
      const bands = computeVinylTrackBands(rec);
      vinylMat.map = getVinylTex(waxKey, bands);
      vinylMat.needsUpdate = true;
      if (!wasLoaded || state.recordId !== prevId) {
        state.armCueHop = 1;
      }

      const nextTex = makeCenterLabelTexture(rec, waxSpec, null);
      if (currentLabelTex) currentLabelTex.dispose();
      currentLabelTex = nextTex;
      labelMat.map = nextTex;
      labelMat.needsUpdate = true;

      if (rec.coverUrl) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          if (disposed || !state.hasDisc) return;
          const imgTex = makeCenterLabelTexture(rec, waxSpec, img);
          if (currentLabelTex) currentLabelTex.dispose();
          currentLabelTex = imgTex;
          labelMat.map = imgTex;
          labelMat.needsUpdate = true;
        };
        img.src = rec.coverUrl;
      }
      applyPrismColor();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      walnutTex.dispose();
      darkWoodTex.dispose();
      wallTex.dispose();
      corkboardTex?.dispose();
      strobeTex.dispose();
      aoTex.dispose();
      vinylBumpTex.dispose();
      envTarget.dispose();
      corkTex.dispose();
      vuTex.dispose();
      concreteTex.dispose();
      carbonTex.dispose();
      heritageBadgeTex.dispose();
      pitchScaleTex.dispose();
      cassetteShellTex.dispose();
      currentLabelTex?.dispose();
      vinylTexCache.forEach(t => t.dispose());
      renderer.dispose();
    }
  };
}
