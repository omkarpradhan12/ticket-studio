import * as THREE from "./vendor/three.module.min.mjs";
import { VINYL_COLORS } from "./spincrate-utils.mjs?v=phase12c-fix3";

export const TURNTABLE_MODELS = Object.freeze({
  heritage:   Object.freeze({ id: "heritage",   label: "Heritage",   subtitle: "Walnut, Brass & VU Meter" }),
  silhouette: Object.freeze({ id: "silhouette", label: "Silhouette", subtitle: "Matte Black & Silver Strobe" }),
  prism:      Object.freeze({ id: "prism",      label: "Prism",      subtitle: "Glowing Acrylic & Chrome Tower" }),
  monolith:   Object.freeze({ id: "monolith",   label: "Monolith",   subtitle: "Minimalist Upright Clamp Deck" }),
  modular:    Object.freeze({ id: "modular",    label: "Modular",    subtitle: "Industrial Pipe & Cassette Array" })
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
  bg.addColorStop(0, "#d4dce6");
  bg.addColorStop(0.5, "#9ba4b2");
  bg.addColorStop(1, "#6f7785");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = "rgba(18, 20, 24, 0.80)";
  for (let x = 4; x < 512; x += 12) {
    g.beginPath(); g.arc(x, 22, 2.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + 6, 36, 1.8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x, 48, 1.5, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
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


function makeVinylGrooveTexture(waxSpec) {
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

  for (let r = 82; r < 252; r += 3) {
    g.strokeStyle = r % 9 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.22)";
    g.lineWidth = 1;
    g.beginPath();
    g.arc(256, 256, r, 0, Math.PI * 2);
    g.stroke();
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
    rpm: 33,
    lidOpen: false,
    vinylColor: "obsidian",
    audioEnergy: 0,
    hoverParallaxX: 0,
    hoverParallaxY: 0,
    lidAnim: 0,
    armAnim: 0,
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
  wallBoardGroup.position.set(0, 1.72, -2.54);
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
  function getVinylTex(colorKey) {
    const key = VINYL_COLORS[colorKey] ? colorKey : "obsidian";
    if (!vinylTexCache.has(key)) {
      vinylTexCache.set(key, makeVinylGrooveTexture(VINYL_COLORS[key]));
    }
    return vinylTexCache.get(key);
  }

  const discGroup = new THREE.Group();
  const vinylMat = new THREE.MeshPhysicalMaterial({
    map: getVinylTex("obsidian"),
    bumpMap: vinylBumpTex,
    bumpScale: 0.015,
    roughness: 0.24,
    metalness: 0.22,
    clearcoat: 0.38,
    clearcoatRoughness: 0.20,
    envMapIntensity: 1.05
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

  // =========================================================
  // 1. THE HERITAGE (Antique Walnut, Brass, Cork & VU Meter)
  // =========================================================
  const heritageGroup = new THREE.Group();
  const walnutMat = new THREE.MeshPhysicalMaterial({
    map: walnutTex,
    bumpMap: walnutTex,
    bumpScale: 0.022,
    roughness: 0.26,
    metalness: 0.05,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.25
  });
  const corkMat = new THREE.MeshStandardMaterial({ map: corkTex, bumpMap: corkTex, bumpScale: 0.016, roughness: 0.86, metalness: 0.02 });

  const hShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.2), aoMat);
  hShadowBase.rotation.x = -Math.PI / 2;
  hShadowBase.position.y = 0.005;
  heritageGroup.add(hShadowBase);

  // Machined 3-tier brass & rubber isolation feet
  [[-1.85, -1.25], [1.85, -1.25], [-1.85, 1.25], [1.85, 1.25]].forEach(([fx, fz]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.04, 24), matteBlackMat);
    pad.position.set(fx, 0.02, fz);
    heritageGroup.add(pad);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.09, 28), brassMat);
    collar.position.set(fx, 0.085, fz);
    collar.castShadow = true;
    heritageGroup.add(collar);
  });

  const heritagePlinth = new THREE.Mesh(createRoundedBoxGeometry(4.5, 0.66, 3.25, 0.22, 0.055), walnutMat);
  heritagePlinth.position.set(0, 0.47, 0);
  heritagePlinth.castShadow = true;
  heritagePlinth.receiveShadow = true;
  heritageGroup.add(heritagePlinth);

  // Recessed glass-fronted analog VU meter
  const vuBezel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.09), brassMat);
  vuBezel.position.set(-1.42, 0.47, 1.62);
  heritageGroup.add(vuBezel);
  const vuFace = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.28), new THREE.MeshBasicMaterial({ map: vuTex }));
  vuFace.position.set(-1.42, 0.47, 1.668);
  heritageGroup.add(vuFace);
  const vuGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.60, 0.29),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1.0, envMapIntensity: 2.0 })
  );
  vuGlass.position.set(-1.42, 0.47, 1.678);
  heritageGroup.add(vuGlass);

  const vuNeedlePivot = new THREE.Group();
  vuNeedlePivot.position.set(-1.42, 0.35, 1.672);
  const vuNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.21, 0.01), new THREE.MeshBasicMaterial({ color: 0x1f0d04 }));
  vuNeedle.position.y = 0.105;
  vuNeedlePivot.add(vuNeedle);
  heritageGroup.add(vuNeedlePivot);

  // Front toggle switches + brushed brass nameplate + rotary gain dial + headphone jack
  [-0.75, -0.52].forEach(tx => {
    const hexBase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 6), brassMat);
    hexBase.rotation.x = Math.PI / 2;
    hexBase.position.set(tx, 0.47, 1.63);
    heritageGroup.add(hexBase);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.13, 12), brassMat);
    stem.rotation.x = Math.PI / 2.6;
    stem.position.set(tx, 0.48, 1.685);
    heritageGroup.add(stem);
  });
  const frontBadge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.03), brassMat);
  frontBadge.position.set(0.05, 0.47, 1.625);
  heritageGroup.add(frontBadge);

  const volCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.03, 28), darkMetalMat);
  volCollar.rotation.x = Math.PI / 2;
  volCollar.position.set(0.82, 0.47, 1.615);
  heritageGroup.add(volCollar);
  const frontVolKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.13, 32), brassMat);
  frontVolKnob.rotation.x = Math.PI / 2;
  frontVolKnob.position.set(0.82, 0.47, 1.65);
  heritageGroup.add(frontVolKnob);

  const phoneJackCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), brassMat);
  phoneJackCollar.rotation.x = Math.PI / 2;
  phoneJackCollar.position.set(1.38, 0.47, 1.63);
  heritageGroup.add(phoneJackCollar);
  const phoneJackHole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 16), matteBlackMat);
  phoneJackHole.rotation.x = Math.PI / 2;
  phoneJackHole.position.set(1.38, 0.47, 1.635);
  heritageGroup.add(phoneJackHole);

  const hPlatterAo = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 3.45), aoMat);
  hPlatterAo.rotation.x = -Math.PI / 2;
  hPlatterAo.position.set(-0.38, 0.805, 0.05);
  heritageGroup.add(hPlatterAo);

  // Dark anodized platter well trim ring
  const hWellTrim = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.62, 64), darkMetalMat);
  hWellTrim.rotation.x = -Math.PI / 2;
  hWellTrim.position.set(-0.38, 0.806, 0.05);
  heritageGroup.add(hWellTrim);

  const heritagePlatterGroup = new THREE.Group();
  heritagePlatterGroup.position.set(-0.38, 0.80, 0.05);
  const hRim = new THREE.Mesh(new THREE.CylinderGeometry(1.51, 1.56, 0.22, 64), brassMat);
  hRim.position.y = 0.11;
  hRim.castShadow = true;
  hRim.receiveShadow = true;
  heritagePlatterGroup.add(hRim);
  const hBevelTop = new THREE.Mesh(new THREE.RingGeometry(1.43, 1.51, 64), brassMat);
  hBevelTop.rotation.x = -Math.PI / 2;
  hBevelTop.position.y = 0.222;
  heritagePlatterGroup.add(hBevelTop);
  const hCork = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.44, 0.03, 64), corkMat);
  hCork.position.y = 0.23;
  hCork.receiveShadow = true;
  heritagePlatterGroup.add(hCork);
  const hSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 16), brassMat);
  hSpindle.position.y = 0.30;
  heritagePlatterGroup.add(hSpindle);
  heritageGroup.add(heritagePlatterGroup);

  const hTopDialRing = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 28), darkMetalMat);
  hTopDialRing.position.set(-1.72, 0.81, 1.08);
  heritageGroup.add(hTopDialRing);
  const hTopDial = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.12, 28), brassMat);
  hTopDial.position.set(-1.72, 0.86, 1.08);
  hTopDial.castShadow = true;
  heritageGroup.add(hTopDial);

  // Brass 33/45 speed switch plate top-right-front
  const speedPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.22), brassMat);
  speedPlate.position.set(1.62, 0.81, 1.08);
  heritageGroup.add(speedPlate);
  const speedToggle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.015, 0.12, 12), darkMetalMat);
  speedToggle.position.set(1.62, 0.86, 1.08);
  speedToggle.rotation.z = -0.25;
  heritageGroup.add(speedToggle);

  const hRestClip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.20, 12), brassMat);
  hRestClip.position.set(1.22, 0.89, 0.72);
  heritageGroup.add(hRestClip);

  const hArmPivot = new THREE.Group();
  hArmPivot.position.set(1.58, 0.82, -0.78);
  const hArmBaseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.04, 32), darkMetalMat);
  hArmBaseRing.position.y = 0.02;
  hArmPivot.add(hArmBaseRing);
  const hArmPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.22, 32), brassMat);
  hArmPedestal.position.y = 0.12;
  hArmPivot.add(hArmPedestal);
  const hCradle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 24), brassMat);
  hCradle.position.y = 0.28;
  hArmPivot.add(hCradle);

  const hArmSwing = new THREE.Group();
  hArmSwing.position.y = 0.31;
  const sCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -0.44),
    new THREE.Vector3(0, 0.04, 0.22),
    new THREE.Vector3(-0.18, 0.03, 0.92),
    new THREE.Vector3(-0.48, -0.02, 1.68)
  ]);
  const sTube = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 28, 0.032, 12, false), brassMat);
  sTube.castShadow = true;
  hArmSwing.add(sTube);
  const hWeight = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.22, 24), brassMat);
  hWeight.rotation.x = Math.PI / 2;
  hWeight.position.set(0, 0, -0.38);
  hArmSwing.add(hWeight);
  const hAntiSkate = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 16), darkMetalMat);
  hAntiSkate.position.set(0.15, -0.02, -0.05);
  hArmSwing.add(hAntiSkate);
  const hHeadshell = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.28), darkMetalMat);
  hHeadshell.position.set(-0.50, -0.04, 1.77);
  hHeadshell.rotation.y = 0.32;
  hArmSwing.add(hHeadshell);
  const hGoldCart = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.14), brassMat);
  hGoldCart.position.set(-0.52, -0.08, 1.80);
  hGoldCart.rotation.y = 0.32;
  hArmSwing.add(hGoldCart);
  hArmPivot.add(hArmSwing);
  heritageGroup.add(hArmPivot);
  scene.add(heritageGroup);

  // =========================================================
  // 2. THE SILHOUETTE (Matte Black & Silver Strobe Rim + Smoked Acrylic Lid)
  // =========================================================
  const silhouetteGroup = new THREE.Group();
  const strobeRimMat = new THREE.MeshStandardMaterial({ map: strobeTex, roughness: 0.26, metalness: 0.88 });
  const platterDeckMat = new THREE.MeshStandardMaterial({ color: 0x383e4a, roughness: 0.32, metalness: 0.82 });

  const sShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.3), aoMat);
  sShadowBase.rotation.x = -Math.PI / 2;
  sShadowBase.position.y = 0.005;
  silhouetteGroup.add(sShadowBase);

  [[-1.95, -1.3], [1.95, -1.3], [-1.95, 1.3], [1.95, 1.3]].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.10, 24), brushedDarkMat);
    foot.position.set(fx, 0.05, fz);
    silhouetteGroup.add(foot);
  });

  const sPlinth = new THREE.Mesh(createRoundedBoxGeometry(4.65, 0.46, 3.35, 0.14, 0.04), matteBlackMat);
  sPlinth.position.set(0, 0.33, 0);
  sPlinth.castShadow = true;
  sPlinth.receiveShadow = true;
  silhouetteGroup.add(sPlinth);

  const sFrontTrim = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.022, 0.02), silverSteelMat);
  sFrontTrim.position.set(0, 0.52, 1.66);
  silhouetteGroup.add(sFrontTrim);

  const sLed = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  sLed.position.set(0, 0.33, 1.68);
  silhouetteGroup.add(sLed);

  [-1.78, 1.78].forEach(kx => {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24), silverSteelMat);
    collar.position.set(kx, 0.565, 1.25);
    silhouetteGroup.add(collar);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.14, 0.09, 24), brushedDarkMat);
    dial.position.set(kx, 0.60, 1.25);
    dial.castShadow = true;
    silhouetteGroup.add(dial);
  });

  const sliderTrack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.92), darkMetalMat);
  sliderTrack.position.set(1.98, 0.57, 0.25);
  silhouetteGroup.add(sliderTrack);
  const sliderCap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.07, 0.14), silverSteelMat);
  sliderCap.position.set(1.98, 0.60, 0.22);
  silhouetteGroup.add(sliderCap);

  const sPlatterAo = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 3.45), aoMat);
  sPlatterAo.rotation.x = -Math.PI / 2;
  sPlatterAo.position.set(-0.36, 0.565, 0.06);
  silhouetteGroup.add(sPlatterAo);

  const sPlatterGroup = new THREE.Group();
  sPlatterGroup.position.set(-0.36, 0.56, 0.06);
  const sPlatterBase = new THREE.Mesh(new THREE.CylinderGeometry(1.53, 1.56, 0.21, 64), [strobeRimMat, silverSteelMat, darkMetalMat]);
  sPlatterBase.position.y = 0.105;
  sPlatterBase.castShadow = true;
  sPlatterGroup.add(sPlatterBase);
  const sPlatterTopBevel = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.53, 64), silverSteelMat);
  sPlatterTopBevel.rotation.x = -Math.PI / 2;
  sPlatterTopBevel.position.y = 0.212;
  sPlatterGroup.add(sPlatterTopBevel);
  const sPlatterMat = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.44, 0.03, 64), platterDeckMat);
  sPlatterMat.position.y = 0.22;
  sPlatterGroup.add(sPlatterMat);
  const sSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.24, 16), silverSteelMat);
  sSpindle.position.y = 0.29;
  sPlatterGroup.add(sSpindle);
  silhouetteGroup.add(sPlatterGroup);

  const sRestClip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.18, 12), silverSteelMat);
  sRestClip.position.set(1.52, 0.65, 0.78);
  silhouetteGroup.add(sRestClip);

  const sArmPivot = new THREE.Group();
  sArmPivot.position.set(1.56, 0.57, -0.78);
  const sGimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.22, 24), brushedDarkMat);
  sGimbal.position.y = 0.11;
  sArmPivot.add(sGimbal);
  const sGimbalRing = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 24), silverSteelMat);
  sGimbalRing.position.y = 0.22;
  sArmPivot.add(sGimbalRing);

  const sArmSwing = new THREE.Group();
  sArmSwing.position.y = 0.26;
  const straightTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 2.08, 16), silverSteelMat);
  straightTube.rotation.x = Math.PI / 2;
  straightTube.position.z = 0.70;
  sArmSwing.add(straightTube);
  const sCounter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 20), matteBlackMat);
  sCounter.rotation.x = Math.PI / 2;
  sCounter.position.z = -0.30;
  sArmSwing.add(sCounter);
  const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.22), new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.35 }));
  sHead.position.set(-0.04, -0.02, 1.78);
  sArmSwing.add(sHead);
  sArmPivot.add(sArmSwing);
  silhouetteGroup.add(sArmPivot);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.56, -1.66);
  const acrylicGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d9e4,
    transparent: true,
    opacity: 0.20,
    roughness: 0.08,
    metalness: 0.10,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const lidBoxGeom = new THREE.BoxGeometry(4.56, 0.52, 3.24);
  const lidMesh = new THREE.Mesh(lidBoxGeom, acrylicGlassMat);
  lidMesh.position.set(0, 0.26, 1.62);
  lidPivot.add(lidMesh);
  const lidEdgeLines = new THREE.LineSegments(
    new THREE.EdgesGeometry(lidBoxGeom),
    new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.34 })
  );
  lidEdgeLines.position.copy(lidMesh.position);
  lidPivot.add(lidEdgeLines);
  silhouetteGroup.add(lidPivot);
  silhouetteGroup.visible = false;
  scene.add(silhouetteGroup);

  // =========================================================
  // 3. THE PRISM (Edge-Lit Layered Acrylic Triangle + Chrome Pulley)
  // =========================================================
  const prismGroup = new THREE.Group();
  const prismShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 4.6), aoMat);
  prismShadowBase.rotation.x = -Math.PI / 2;
  prismShadowBase.position.y = 0.005;
  prismGroup.add(prismShadowBase);

  // Three heavy tiered mirror-chrome + black neoprene isolation pucks
  const prismFeetCoords = [[-1.78, 0.96], [1.78, 0.96], [0.0, -1.35]];
  prismFeetCoords.forEach(([fx, fz]) => {
    const baseRim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.10, 36), silverSteelMat);
    baseRim.position.set(fx, 0.05, fz);
    prismGroup.add(baseRim);
    const isoRing = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.325, 0.10, 36), matteBlackMat);
    isoRing.position.set(fx, 0.15, fz);
    prismGroup.add(isoRing);
    const upperCap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.32, 36), silverSteelMat);
    upperCap.position.set(fx, 0.44, fz);
    upperCap.castShadow = true;
    prismGroup.add(upperCap);
    const topBevelRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.35, 36), silverSteelMat);
    topBevelRing.rotation.x = -Math.PI / 2;
    topBevelRing.position.set(fx, 0.602, fz);
    prismGroup.add(topBevelRing);
  });

  // Layered edge-lit crystal acrylic plinth (clear glossy outer shell + recessed emissive neon core)
  const triGeom = new THREE.ExtrudeGeometry(createRoundedTriangleShape(2.35, 0.38), {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.032,
    bevelSegments: 4
  });
  triGeom.rotateX(Math.PI / 2);
  triGeom.center();
  const prismAcrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.54,
    roughness: 0.05,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.9
  });
  const prismPlinth = new THREE.Mesh(triGeom, prismAcrylicMat);
  prismPlinth.position.set(0, 0.38, 0);
  prismPlinth.castShadow = true;
  prismGroup.add(prismPlinth);

  const triCoreGeom = new THREE.ExtrudeGeometry(createRoundedTriangleShape(2.12, 0.34), {
    depth: 0.10,
    bevelEnabled: false
  });
  triCoreGeom.rotateX(Math.PI / 2);
  triCoreGeom.center();
  const prismCoreMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 0.65,
    roughness: 0.3
  });
  const prismCore = new THREE.Mesh(triCoreGeom, prismCoreMat);
  prismCore.position.set(0, 0.38, 0);
  prismGroup.add(prismCore);

  // Detached Tall Chrome Motor Pulley Tower (rear-left)
  const motorTower = new THREE.Group();
  motorTower.position.set(-1.72, 0, -0.78);
  const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.96, 40), silverSteelMat);
  motorBody.position.y = 0.48;
  motorBody.castShadow = true;
  motorTower.add(motorBody);
  const motorTop = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 36), darkMetalMat);
  motorTop.position.y = 0.97;
  motorTower.add(motorTop);
  const motorPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.16, 24), silverSteelMat);
  motorPulley.position.set(0.14, 1.04, 0.10);
  motorTower.add(motorPulley);
  const motorSwitch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 16), silverSteelMat);
  motorSwitch.position.set(-0.18, 1.02, -0.10);
  motorTower.add(motorSwitch);
  prismGroup.add(motorTower);

  // Thick Frosted Crystal Acrylic Platter glowing from inside!
  const frostedPlatterMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    emissive: 0xf472b6,
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.68,
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.75
  });
  const prismPlatterAnchor = new THREE.Group();
  prismPlatterAnchor.position.set(-0.08, 0.54, 0.04);
  const pPlatter = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.50, 0.34, 64), frostedPlatterMat);
  pPlatter.position.y = 0.17;
  pPlatter.castShadow = true;
  prismPlatterAnchor.add(pPlatter);
  const pSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 16), silverSteelMat);
  pSpindle.position.y = 0.26;
  prismPlatterAnchor.add(pSpindle);

  // Two clean tangent rubber drive-belt strands between chrome pulley and platter rim
  [
    { start: new THREE.Vector3(-1.42, 0.20, -0.80), end: new THREE.Vector3(-0.35, 0.20, -1.45) },
    { start: new THREE.Vector3(-1.58, 0.20, -0.62), end: new THREE.Vector3(-1.46, 0.20, 0.44) }
  ].forEach(({ start, end }) => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const beltStrand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, dir.length(), 8),
      matteBlackMat
    );
    beltStrand.position.copy(start).addScaledVector(dir, 0.5);
    beltStrand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    prismPlatterAnchor.add(beltStrand);
  });

  const prismGlowLight = new THREE.PointLight(0xf472b6, 2.5, 6.5);
  prismGlowLight.position.set(0, 0.36, 0.1);
  prismPlatterAnchor.add(prismGlowLight);
  prismGroup.add(prismPlatterAnchor);

  // White/chrome teardrop armboard & precision straight tonearm
  const pArmPivot = new THREE.Group();
  pArmPivot.position.set(1.52, 0.54, -0.78);
  const pArmBoard = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.25, metalness: 0.2, envMapIntensity: 1.4 }));
  pArmBoard.position.set(0, 0.025, 0);
  pArmPivot.add(pArmBoard);
  const pArmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.48, 32), silverSteelMat);
  pArmBase.position.y = 0.26;
  pArmPivot.add(pArmBase);

  const pArmSwing = new THREE.Group();
  pArmSwing.position.y = 0.52;
  const pArmTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 1.98, 16), silverSteelMat);
  pArmTube.rotation.x = Math.PI / 2;
  pArmTube.position.z = 0.68;
  pArmSwing.add(pArmTube);
  const pCounter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 24), brushedDarkMat);
  pCounter.rotation.x = Math.PI / 2;
  pCounter.position.z = -0.28;
  pArmSwing.add(pCounter);
  const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.22), darkMetalMat);
  pHead.position.set(-0.04, -0.02, 1.72);
  pArmSwing.add(pHead);
  pArmPivot.add(pArmSwing);
  prismGroup.add(pArmPivot);

  prismGroup.visible = false;
  scene.add(prismGroup);

  // =========================================================
  // 4. THE MONOLITH (Sandstone Ceramic + Deep Slate Inlay + Burnished Copper Clamp)
  // =========================================================
  const monolithGroup = new THREE.Group();
  const monoShadowBase = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), aoMat);
  monoShadowBase.rotation.x = -Math.PI / 2;
  monoShadowBase.position.y = 0.005;
  monolithGroup.add(monoShadowBase);

  const sandstoneTex = makeSandstoneTexture();
  const ceramicStoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    bumpMap: sandstoneTex,
    bumpScale: 0.016,
    roughness: 0.56,
    metalness: 0.04,
    envMapIntensity: 1.05
  });
  const monoSlateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.32,
    envMapIntensity: 1.35
  });
  const terracottaCopperMat = new THREE.MeshStandardMaterial({
    color: 0xd88354,
    roughness: 0.24,
    metalness: 0.72,
    envMapIntensity: 1.72
  });

  // Recessed shadow-gap plinth riser so the stone monolith floats crisply above dark table
  const monoShadowFoot = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.04, 0.78), matteBlackMat);
  monoShadowFoot.position.set(0, 0.02, 0);
  monolithGroup.add(monoShadowFoot);

  const monoBlock = new THREE.Mesh(createRoundedBoxGeometry(2.55, 1.24, 0.92, 0.055, 0.025), ceramicStoneMat);
  monoBlock.position.set(0, 0.66, 0);
  monoBlock.castShadow = true;
  monoBlock.receiveShadow = true;
  monolithGroup.add(monoBlock);

  // Recessed deep-slate architectural inlay band + warm amber backlit micro-slit
  const monoFrontGroove = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.055, 0.03), monoSlateMat);
  monoFrontGroove.position.set(0, 0.30, 0.455);
  monolithGroup.add(monoFrontGroove);
  const monoAmberSlit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.02), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  monoAmberSlit.position.set(-0.82, 0.30, 0.464);
  monolithGroup.add(monoAmberSlit);

  // Recessed dark-slate top collar plate where the copper clamp mounts cleanly
  const monoTopDeckPlate = new THREE.Mesh(createRoundedBoxGeometry(0.76, 0.03, 0.38, 0.06, 0.01), monoSlateMat);
  monoTopDeckPlate.position.set(0, 1.272, 0.30);
  monolithGroup.add(monoTopDeckPlate);

  // Top flush bronze touch switch & rear slot bezel
  const monoTouchBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.028, 20), terracottaCopperMat);
  monoTouchBtn.position.set(0.88, 1.288, 0.16);
  monolithGroup.add(monoTouchBtn);

  // Slim sculptural architectural clamp fork sitting cleanly near the stone front plane (no Z gap!)
  [-0.145, 0.145].forEach(px => {
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.05, 20), terracottaCopperMat);
    ferrule.position.set(px, 1.29, 0.375);
    monolithGroup.add(ferrule);

    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.18, 20), terracottaCopperMat);
    rail.scale.set(1.0, 1.0, 0.72);
    rail.position.set(px, 1.87, 0.375);
    rail.castShadow = true;
    monolithGroup.add(rail);
  });

  // Curved lower arch saddle connecting the twin rails flush into the stone top deck
  const archSaddle = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 12, 24, Math.PI), terracottaCopperMat);
  archSaddle.rotation.z = Math.PI;
  archSaddle.scale.set(1.0, 0.85, 0.72);
  archSaddle.position.set(0, 1.38, 0.375);
  monolithGroup.add(archSaddle);

  // Lathed two-step heavy bronze stabilizer puck over the center label
  const monoClampCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.055, 36), terracottaCopperMat);
  monoClampCollar.rotation.x = Math.PI / 2;
  monoClampCollar.position.set(0, 2.46, 0.37);
  monoClampCollar.castShadow = true;
  monolithGroup.add(monoClampCollar);

  const monoClampRing = new THREE.Mesh(new THREE.RingGeometry(0.155, 0.172, 36), monoSlateMat);
  monoClampRing.position.set(0, 2.46, 0.40);
  monolithGroup.add(monoClampRing);

  const monoSpindleHub = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.05, 36), terracottaCopperMat);
  monoSpindleHub.rotation.x = Math.PI / 2;
  monoSpindleHub.position.set(0, 2.46, 0.396);
  monolithGroup.add(monoSpindleHub);

  // Standing LP flush directly behind the clamp & tracking plane!
  const monoPlatterAnchor = new THREE.Group();
  monoPlatterAnchor.position.set(0, 2.46, 0.34);
  monolithGroup.add(monoPlatterAnchor);

  // Two-tone slate & copper circular counterweight puck + slim tapered bronze arm tracking grooves
  const mArmPivot = new THREE.Group();
  mArmPivot.position.set(0.96, 0.96, 0.46);
  const mPedestalRing = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.265, 0.10, 36), terracottaCopperMat);
  mPedestalRing.rotation.x = Math.PI / 2;
  mArmPivot.add(mPedestalRing);
  const mPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.23, 0.125, 36), monoSlateMat);
  mPedestal.rotation.x = Math.PI / 2;
  mPedestal.castShadow = true;
  mArmPivot.add(mPedestal);

  const mArmSwing = new THREE.Group();
  mArmSwing.position.z = -0.02;
  const mArmTube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.021, 1.84, 16), terracottaCopperMat);
  mArmTube.position.set(0, 0.88, -0.05);
  mArmTube.castShadow = true;
  mArmSwing.add(mArmTube);
  const mHead = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.14, 16), terracottaCopperMat);
  mHead.position.set(0, 1.82, -0.09);
  mArmSwing.add(mHead);
  mArmPivot.add(mArmSwing);
  monolithGroup.add(mArmPivot);

  monolithGroup.visible = false;
  scene.add(monolithGroup);

  // =========================================================
  // 5. THE MODULAR (Dark Gunmetal Industrial Deck + Clear Disc + Conduit Array)
  // =========================================================
  const modularGroup = new THREE.Group();
  const modBodyMat = new THREE.MeshStandardMaterial({ color: 0x242832, roughness: 0.34, metalness: 0.42, envMapIntensity: 1.45 });
  const modTrimMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.42, metalness: 0.28, envMapIntensity: 1.25 });
  const modKeyMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.5 });

  const modShadow = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.2), aoMat);
  modShadow.rotation.x = -Math.PI / 2;
  modShadow.position.set(0.2, 0.005, 0);
  modularGroup.add(modShadow);

  // Main dark gunmetal vertical chassis block lying crisp on the dark console table
  const modBody = new THREE.Mesh(createRoundedBoxGeometry(2.25, 0.34, 3.08, 0.08, 0.02), modBodyMat);
  modBody.position.set(-1.15, 0.17, -0.08);
  modBody.castShadow = true;
  modBody.receiveShadow = true;
  modularGroup.add(modBody);

  // Dark recessed control strip seam, machined brushed rotary dials & status LEDs
  const modStrip = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.018, 0.48), modTrimMat);
  modStrip.position.set(-1.15, 0.345, -1.24);
  modularGroup.add(modStrip);
  [-1.92, -1.48].forEach((kx, kIdx) => {
    const kRim = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.03, 24), matteBlackMat);
    kRim.position.set(kx, 0.355, -1.24);
    modularGroup.add(kRim);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 24), silverSteelMat);
    k.position.set(kx, 0.38, -1.24);
    modularGroup.add(k);
    const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.09), new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.3 }));
    ptr.position.set(kx + (kIdx === 0 ? -0.02 : 0.03), 0.425, -1.27);
    ptr.rotation.y = kIdx === 0 ? 0.4 : -0.45;
    modularGroup.add(ptr);
  });
  [-0.78, -0.58, -0.38].forEach((lx, idx) => {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 12, 12),
      new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x22c55e : 0xf97316 })
    );
    dot.position.set(lx, 0.365, -1.24);
    modularGroup.add(dot);
  });

  // Smoked translucent overhanging circular platter + vinyl anchor
  const modPlatterAnchor = new THREE.Group();
  modPlatterAnchor.position.set(-1.26, 0.36, 0.46);
  const modClearPlatter = new THREE.Mesh(
    new THREE.CylinderGeometry(1.44, 1.44, 0.05, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x1e2430, transparent: true, opacity: 0.56, roughness: 0.12, metalness: 0.1, clearcoat: 1.0, envMapIntensity: 1.8 })
  );
  modPlatterAnchor.add(modClearPlatter);
  const modSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 16), silverSteelMat);
  modSpindle.position.y = 0.05;
  modPlatterAnchor.add(modSpindle);
  modularGroup.add(modPlatterAnchor);

  // Tonearm rest post OUTSIDE vinyl circumference + top-left corner pivot sweeping cleanly onto vinyl
  const modRestPost = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.09, 16), brushedDarkMat);
  modRestPost.position.set(-0.92, 0.385, -1.04);
  modularGroup.add(modRestPost);

  const modArmPivot = new THREE.Group();
  modArmPivot.position.set(-2.14, 0.345, -0.98);
  const modArmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 28), brushedDarkMat);
  modArmBase.position.y = 0.06;
  modArmPivot.add(modArmBase);
  const modArmCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 24), silverSteelMat);
  modArmCollar.position.y = 0.13;
  modArmPivot.add(modArmCollar);
  const modArmSwing = new THREE.Group();
  modArmSwing.position.y = 0.14;
  const modTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 1.36, 16), silverSteelMat);
  modTube.rotation.x = Math.PI / 2;
  modTube.position.z = 0.46;
  modArmSwing.add(modTube);
  const modCounter = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.15, 20), brushedDarkMat);
  modCounter.rotation.x = Math.PI / 2;
  modCounter.position.z = -0.22;
  modArmSwing.add(modCounter);
  const modHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.24), brushedDarkMat);
  modHead.position.set(0, -0.025, 1.18);
  modArmSwing.add(modHead);
  const modCartTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.045, 12), new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.25 }));
  modCartTip.rotation.x = Math.PI;
  modCartTip.position.set(0, -0.068, 1.22);
  modArmSwing.add(modCartTip);
  modArmPivot.add(modArmSwing);
  modularGroup.add(modArmPivot);

  // Modular Chrome Conduit Pipes + Secondary Dark Preamp Puck & Smoked Cassette Deck!
  const pipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.45, 16), silverSteelMat);
  pipe1.rotation.z = Math.PI / 2;
  pipe1.rotation.y = 0.28;
  pipe1.position.set(0.32, 0.18, -0.45);
  modularGroup.add(pipe1);

  const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.35, 16), silverSteelMat);
  pipe2.position.set(1.25, 0.18, 0.15);
  pipe2.rotation.x = Math.PI / 2;
  modularGroup.add(pipe2);

  // Circular Preamp Disc Unit (top-right, dark anodized gunmetal + smoked glass core)
  const modPreampPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.22, 48), modBodyMat);
  modPreampPuck.position.set(1.25, 0.11, -0.78);
  modPreampPuck.castShadow = true;
  modularGroup.add(modPreampPuck);
  const modPreampRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.018, 10, 48), silverSteelMat);
  modPreampRing.rotation.x = Math.PI / 2;
  modPreampRing.position.set(1.25, 0.225, -0.78);
  modularGroup.add(modPreampRing);
  const modPreampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 48), modTrimMat);
  modPreampGlass.position.set(1.25, 0.11, -0.78);
  modularGroup.add(modPreampGlass);

  // Dark Smoked-Aluminum Cassette Transport Module (bottom-right)
  const modCassetteBody = new THREE.Mesh(createRoundedBoxGeometry(1.42, 0.24, 0.98, 0.06, 0.02), modBodyMat);
  modCassetteBody.position.set(1.25, 0.12, 0.78);
  modCassetteBody.castShadow = true;
  modularGroup.add(modCassetteBody);
  const modTapeBay = new THREE.Mesh(
    createRoundedBoxGeometry(1.12, 0.03, 0.56, 0.03, 0.01),
    new THREE.MeshPhysicalMaterial({ color: 0x0f131a, roughness: 0.12, metalness: 0.35, clearcoat: 1.0, envMapIntensity: 1.75 })
  );
  modTapeBay.position.set(1.25, 0.24, 0.68);
  modularGroup.add(modTapeBay);
  [-0.25, 0.25].forEach(rx => {
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 24), brushedDarkMat);
    reel.position.set(1.25 + rx, 0.245, 0.68);
    modularGroup.add(reel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 16), silverSteelMat);
    hub.position.set(1.25 + rx, 0.25, 0.68);
    modularGroup.add(hub);
  });
  [-0.36, -0.12, 0.12, 0.36].forEach(kx => {
    const tKey = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.14), modKeyMat);
    tKey.position.set(1.25 + kx, 0.24, 1.12);
    modularGroup.add(tKey);
  });

  modularGroup.visible = false;
  scene.add(modularGroup);

  function attachDiscToActiveModel() {
    if (discGroup.parent) discGroup.parent.remove(discGroup);
    if (state.model === "heritage") {
      discGroup.position.set(0, 0.258, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      heritagePlatterGroup.add(discGroup);
    } else if (state.model === "silhouette") {
      discGroup.position.set(0, 0.248, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      sPlatterGroup.add(discGroup);
    } else if (state.model === "prism") {
      discGroup.position.set(0, 0.358, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      prismPlatterAnchor.add(discGroup);
    } else if (state.model === "monolith") {
      discGroup.position.set(0, 0, -0.04);
      discGroup.rotation.set(Math.PI / 2, state.spinAngle, 0);
      monoPlatterAnchor.add(discGroup);
    } else {
      discGroup.position.set(0, 0.042, 0);
      discGroup.rotation.set(0, state.spinAngle, 0);
      modPlatterAnchor.add(discGroup);
    }
  }

  function applyPrismColor() {
    const wax = VINYL_COLORS[state.vinylColor] || VINYL_COLORS.obsidian;
    const baseHex = (state.hasDisc && state.vinylColor !== "obsidian" && state.vinylColor !== "pearl")
      ? wax.mid
      : (state.hasDisc ? "#ff5a36" : "#ec4899");
    const c = new THREE.Color(baseHex);
    prismAcrylicMat.color.copy(c);
    prismAcrylicMat.emissive.copy(c);
    prismCoreMat.color.copy(c);
    prismCoreMat.emissive.copy(c);
    frostedPlatterMat.emissive.copy(c);
    prismGlowLight.color.copy(c);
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

    if (state.model === "monolith") {
      if (state.angleMode === "top") {
        camTargetPos.set(1.4 + px, 4.35 - py, 8.2);
        camTargetLook.set(0, 2.0, 0);
      } else if (state.angleMode === "front") {
        camTargetPos.set(px, 2.25 - py, 9.2);
        camTargetLook.set(0, 2.05, -0.2);
      } else {
        camTargetPos.set(-1.35 + px, 3.15 - py, 8.9);
        camTargetLook.set(0, 1.95, -0.2);
      }
      return;
    }

    if (state.model === "modular") {
      if (state.angleMode === "top") {
        camTargetPos.set(px, 7.6 - py, 2.25);
        camTargetLook.set(0, 0.25, 0);
      } else if (state.angleMode === "front") {
        camTargetPos.set(px, 2.5 - py, 8.3);
        camTargetLook.set(0, 1.0, -0.25);
      } else {
        camTargetPos.set(px, 5.15 - py, 6.25);
        camTargetLook.set(0, 0.78, -0.25);
      }
      return;
    }

    // Heritage, Silhouette, Prism (low tabletop decks framing corkboard wall cleanly behind!)
    const isSil = state.model === "silhouette";
    if (state.angleMode === "top") {
      camTargetPos.set(px, 6.95 - py, 3.05);
      camTargetLook.set(0, 0.55, 0.05);
    } else if (state.angleMode === "front") {
      camTargetPos.set(px, isSil ? 2.15 - py : 2.05 - py, 8.25);
      camTargetLook.set(0, 1.05, -0.35);
    } else {
      camTargetPos.set(px, 4.15 - py, 6.75);
      camTargetLook.set(0, 0.90, -0.35);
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
      if (state.model === "monolith") {
        discGroup.rotation.set(Math.PI / 2, state.spinAngle, 0);
      } else {
        discGroup.rotation.set(0, state.spinAngle, 0);
      }
    }

    // Tonearms swing onto the active grooves whenever a vinyl is loaded
    const armTarget = state.hasDisc ? (state.playing ? 1 : 0.78) : 0;
    state.armAnim += (armTarget - state.armAnim) * Math.min(1, dt * 8);
    hArmSwing.rotation.y = -0.44 * state.armAnim;
    sArmSwing.rotation.y = -0.62 * state.armAnim;
    pArmSwing.rotation.y = -0.52 * state.armAnim;
    mArmSwing.rotation.z = 0.16 * state.armAnim;
    modArmSwing.rotation.y = 1.48 - 0.52 * state.armAnim;
    modArmSwing.rotation.x = -0.04 + 0.045 * state.armAnim;

    // Smoked acrylic lid open/close (Silhouette)
    const lidTarget = state.lidOpen ? 1 : 0;
    state.lidAnim += (lidTarget - state.lidAnim) * Math.min(1, dt * 8);
    lidPivot.rotation.x = -0.96 * state.lidAnim;

    // VU meter & Prism acrylic glow audio reactivity
    const organicPulse = state.playing ? (0.35 + 0.35 * Math.sin(ts * 0.008) + 0.20 * Math.cos(ts * 0.019)) : 0;
    const meterLevel = state.playing ? Math.max(state.audioEnergy, organicPulse) : 0;
    vuNeedlePivot.rotation.z = 0.56 - meterLevel * 1.02;

    prismAcrylicMat.emissiveIntensity = state.hasDisc ? (state.playing ? 0.26 + meterLevel * 0.45 : 0.28) : 0.20;
    prismCoreMat.emissiveIntensity = state.hasDisc ? (state.playing ? 0.58 + meterLevel * 0.72 : 0.60) : 0.45;
    frostedPlatterMat.emissiveIntensity = state.hasDisc ? (state.playing ? 0.26 + meterLevel * 0.62 : 0.26) : 0.16;
    prismGlowLight.intensity = state.hasDisc ? 2.4 + meterLevel * 2.4 : 1.7;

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
      state.hasDisc = Boolean(rec);
      discGroup.visible = state.hasDisc;
      if (!rec) {
        applyPrismColor();
        return;
      }
      const waxKey = VINYL_COLORS[rec.vinylColor] ? rec.vinylColor : "obsidian";
      state.vinylColor = waxKey;
      const waxSpec = VINYL_COLORS[waxKey];
      vinylMat.map = getVinylTex(waxKey);
      vinylMat.needsUpdate = true;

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
      currentLabelTex?.dispose();
      vinylTexCache.forEach(t => t.dispose());
      renderer.dispose();
    }
  };
}
