// Everything around the sheet that gives Lantern Lake its night: the dark frozen lake with the
// aurora rippling in its reflection, moonlight-shaded snowbanks heaped against the boards, upright
// layered pines standing along the shores, standing iron lantern posts with 3D glass cages and
// sagging catenary strings of bulbs, a light snowfall, and the starry sky behind the scoreboard.
import { SHEET } from '../core/sheet-geometry.js';
import { SCREEN, TILT_COS, VIEW, projectPoint, screenToWorld } from '../game/rink-camera.js';

const LANTERN_SPACING = 3.6;
export const LANTERN_OFFSET = SHEET.halfWidth + 0.38;
const BULB_COLORS = ['#ffd27a', '#ff9f5a', '#ffe9b0', '#ff7b6b', '#9ff5d8'];
const FAR_POST_H = 0.88;
const NEAR_POST_H = 0.56;

let auroraTexture = null;
const flakes = [];
let lastCameraX = null;

function makeAuroraTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 260;
  const g = canvas.getContext('2d');
  g.filter = 'blur(16px)';
  const bands = [
    { color: 'rgba(61,255,176,0.55)', y: 90, amp: 40, freq: 2, width: 38 },
    { color: 'rgba(47,208,224,0.45)', y: 140, amp: 30, freq: 3, width: 30 },
    { color: 'rgba(155,107,255,0.45)', y: 190, amp: 36, freq: 2, width: 34 },
    { color: 'rgba(120,255,200,0.35)', y: 60, amp: 22, freq: 4, width: 18 },
  ];
  for (const band of bands) {
    g.strokeStyle = band.color;
    g.lineWidth = band.width;
    g.lineCap = 'round';
    g.beginPath();
    for (let x = -40; x <= 1640; x += 20) {
      const y = band.y + Math.sin((x / 1600) * Math.PI * 2 * band.freq) * band.amp + Math.sin((x / 1600) * Math.PI * 2 * band.freq * 3.1) * band.amp * 0.25;
      if (x === -40) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  return canvas;
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** An upright 3D snow-dusted conifer planted at world `(wx, wy, 0)`. */
function drawPine(ctx, camera, wx, wy, scaleM, seed) {
  const base = projectPoint(camera, wx, wy, 0);
  if (base.x < -120 || base.x > SCREEN.width + 120) return;
  const s = base.scale * scaleM;
  // Soft elliptical cast shadow stretching right-and-back from the base.
  ctx.save();
  ctx.translate(base.x + s * 0.24, base.y + s * 0.08);
  ctx.scale(1, TILT_COS);
  ctx.fillStyle = 'rgba(2,6,18,0.44)';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.72, s * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Trunk rising briefly off the snow.
  const trunkTop = projectPoint(camera, wx, wy, 0.28 * scaleM);
  ctx.fillStyle = '#251a14';
  ctx.fillRect(base.x - s * 0.09, trunkTop.y, s * 0.18, base.y - trunkTop.y);

  // Stacked scalloped conifer bough tiers narrowing to a spire.
  const tiers = [
    [0.2, 0.62, '#092424', '#16453e'],
    [0.44, 0.52, '#0c302d', '#1c564a'],
    [0.68, 0.41, '#103c36', '#246a59'],
    [0.92, 0.29, '#164a40', '#2e7e67'],
  ];
  for (const [zM, radM, dark, lit] of tiers) {
    const c = projectPoint(camera, wx, wy, zM * scaleM);
    const tip = projectPoint(camera, wx, wy, (zM + 0.44) * scaleM);
    const half = radM * c.scale * scaleM;
    const dip = radM * 0.22 * c.scale * scaleM;
    // Left-lit vs right-shaded cone face.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(c.x + half, c.y);
    ctx.quadraticCurveTo(c.x, c.y + dip, c.x - half, c.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(c.x - half * 0.1, c.y + dip * 0.45);
    ctx.quadraticCurveTo(c.x - half * 0.6, c.y + dip * 0.25, c.x - half, c.y);
    ctx.closePath();
    ctx.fill();
    // Subtle moonlit frost rim on the upper-left bough edge.
    ctx.strokeStyle = 'rgba(185,220,248,0.34)';
    ctx.lineWidth = Math.max(0.8, 1.3 * (c.scale / VIEW.scale));
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(c.x - half * 0.88, c.y - dip * 0.1);
    ctx.stroke();
  }
  const crown = projectPoint(camera, wx, wy, 1.4 * scaleM);
  ctx.fillStyle = 'rgba(210,234,255,0.52)';
  ctx.beginPath();
  ctx.arc(crown.x, crown.y, Math.max(1, 0.04 * base.scale * scaleM), 0, Math.PI * 2);
  ctx.fill();
  void seed;
}

/** A moonlight-shaded snowbank ridge heaped beside the far or near board (harmonized with dark ice). */
function drawSnowbank(ctx, camera, side) {
  const baseY = side * (SHEET.halfWidth + 0.15);
  const steps = 42;
  const ridge = [];
  const edge = [];
  for (let i = 0; i <= steps; i += 1) {
    const px = -16 + ((SCREEN.width + 32) * i) / steps;
    const w = screenToWorld(camera, px, projectPoint(camera, camera.x, baseY, 0).y);
    const bump = 0.24 + 0.09 * Math.sin(w.x * 1.7) + 0.06 * Math.sin(w.x * 4.3 + 1) + 0.04 * hash(Math.floor(w.x * 2));
    const h = 0.14 + 0.06 * Math.sin(w.x * 2.1 + side);
    edge.push(projectPoint(camera, w.x, baseY, 0));
    ridge.push(projectPoint(camera, w.x, side * (SHEET.halfWidth + 0.15 + bump), h));
  }
  ctx.beginPath();
  edge.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  for (let i = ridge.length - 1; i >= 0; i -= 1) ctx.lineTo(ridge[i].x, ridge[i].y);
  ctx.closePath();
  const minY = Math.min(...edge.map((p) => p.y), ...ridge.map((p) => p.y));
  const maxY = Math.max(...edge.map((p) => p.y), ...ridge.map((p) => p.y));
  const gradient = ctx.createLinearGradient(0, minY, 0, maxY);
  if (side < 0) {
    gradient.addColorStop(0, '#2a3f63');
    gradient.addColorStop(0.5, '#4b6891');
    gradient.addColorStop(1, '#718eb5');
  } else {
    gradient.addColorStop(0, '#7c98be');
    gradient.addColorStop(0.55, '#445e85');
    gradient.addColorStop(1, '#1d2e4c');
  }
  ctx.fillStyle = gradient;
  ctx.fill();
  // Soft crest highlight catching moonlight and lanterns.
  ctx.strokeStyle = side < 0 ? 'rgba(180,210,245,0.28)' : 'rgba(200,225,255,0.34)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ridge.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  // Faint moonlit snow sparkles.
  ctx.fillStyle = 'rgba(220,238,255,0.45)';
  for (let i = 0; i < 65; i += 1) {
    const px = hash(i * 4.1 + side * 7) * SCREEN.width;
    const baseAt = projectPoint(camera, camera.x, side * (SHEET.halfWidth + 0.16), 0);
    const w = screenToWorld(camera, px, baseAt.y);
    const depth = 0.05 + hash(Math.floor(w.x * 11) * 2.7 + side) * 0.18;
    const sp = projectPoint(camera, w.x, side * (SHEET.halfWidth + 0.15 + depth), 0.1);
    ctx.fillRect(sp.x, sp.y, 1.3, 1.3);
  }
}

function drawLakeBackdrop(ctx, camera, time) {
  const lake = ctx.createLinearGradient(0, 0, 0, SCREEN.height);
  lake.addColorStop(0, '#050c1a');
  lake.addColorStop(0.45, '#0b1834');
  lake.addColorStop(1, '#060d1e');
  ctx.fillStyle = lake;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);

  if (!auroraTexture) auroraTexture = makeAuroraTexture();
  const drift = (camera.x * VIEW.scale * 0.35 + time * 14) % 1600;
  ctx.globalAlpha = 0.7 + 0.15 * Math.sin(time * 0.4);
  for (const [y, flip] of [
    [-30, false],
    [SCREEN.height - 230, true],
  ]) {
    ctx.save();
    if (flip) {
      ctx.translate(0, y + 260);
      ctx.scale(1, -1);
    } else ctx.translate(0, y);
    for (let x = -drift; x < SCREEN.width; x += 1600) ctx.drawImage(auroraTexture, x, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawPineRow(ctx, camera, side) {
  const first = Math.floor((camera.x - 10) / 2.25);
  for (let i = first; i < first + 11; i += 1) {
    const wx = i * 2.25 + hash(i * 3 + side) * 1.25;
    const wy = side * (SHEET.halfWidth + (side < 0 ? 0.95 : 0.85) + hash(i * 7 + side) * 0.45);
    drawPine(ctx, camera, wx, wy, 0.72 + hash(i * 11 + side) * 0.38, i * 1.7 + side);
  }
}

/** The lake, aurora reflection, far pines and far snowbank: drawn behind the far board. */
export function drawFarSurroundings(ctx, camera, time) {
  drawLakeBackdrop(ctx, camera, time);
  drawPineRow(ctx, camera, -1);
  drawSnowbank(ctx, camera, -1);
}

/** The near snowbank and shoreline pines, drawn in front of the near board. */
export function drawNearSurroundings(ctx, camera) {
  drawSnowbank(ctx, camera, 1);
  drawPineRow(ctx, camera, 1);
}

/** A strip of the night sky with stars and the aurora rippling across it: the top bar's backdrop. */
export function drawAuroraSky(ctx, x, y, w, h, time) {
  if (!auroraTexture) auroraTexture = makeAuroraTexture();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 80; i += 1) {
    ctx.globalAlpha = (0.2 + 0.5 * hash(i * 3.3)) * (0.75 + 0.25 * Math.sin(time * 1.7 + i * 2.3));
    ctx.fillRect(x + hash(i * 5.1) * w, y + hash(i * 9.7) * h, 1.3, 1.3);
  }
  ctx.globalCompositeOperation = 'screen';
  const drift = (time * 9) % 1600;
  for (const [alpha, lift] of [
    [0.85 + 0.1 * Math.sin(time * 0.5), 0],
    [0.45, 18],
  ]) {
    ctx.globalAlpha = alpha;
    for (let px = x - drift - lift * 7; px < x + w; px += 1600) ctx.drawImage(auroraTexture, px, y - 46 - lift, 1600, h + 70);
  }
  ctx.restore();
}

/** World x of every lantern post near the camera's view, along both boards. */
export function lanternPostXs(camera) {
  const xs = [];
  const first = Math.max(0, Math.floor((camera.x - 10) / LANTERN_SPACING));
  for (let i = first; i <= first + 7; i += 1) {
    // Set off the tee, back and hog lines so no lantern's reflection lies along one of them.
    const x = 3.25 + i * LANTERN_SPACING;
    if (x <= SHEET.length) xs.push(x);
  }
  return xs;
}

/** A standing 3D iron lantern post anchored at `(wx, wy, 0)`, rising to `postH` metres. */
function drawLanternPost(ctx, camera, wx, wy, postH, flicker) {
  const base = projectPoint(camera, wx, wy, 0);
  if (base.x < -80 || base.x > SCREEN.width + 80) return;
  const collar = projectPoint(camera, wx, wy, postH);
  const cageTop = projectPoint(camera, wx, wy, postH + 0.24);
  const tip = projectPoint(camera, wx, wy, postH + 0.34);
  const s = collar.scale;

  // Cast shadow on the snowbank behind/right of the post.
  ctx.save();
  ctx.strokeStyle = 'rgba(2,6,18,0.42)';
  ctx.lineWidth = Math.max(2, 0.09 * base.scale);
  ctx.lineCap = 'round';
  const shEnd = projectPoint(camera, wx + postH * 0.45, wy + 0.28, 0);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(shEnd.x, shEnd.y);
  ctx.stroke();
  ctx.restore();

  // Base plinth and slender vertical iron post.
  const pw = Math.max(2.5, 0.08 * base.scale);
  ctx.fillStyle = '#181e2c';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, pw * 1.15, pw * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#141926';
  ctx.lineWidth = pw * 0.72;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(collar.x, collar.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,140,0.28)';
  ctx.lineWidth = Math.max(0.8, pw * 0.2);
  ctx.beginPath();
  ctx.moveTo(base.x - pw * 0.16, base.y);
  ctx.lineTo(collar.x - pw * 0.16, collar.y);
  ctx.stroke();

  // Glowing halo radiating around the glass housing.
  const midY = (collar.y + cageTop.y) / 2;
  const haloR = Math.max(20, 0.42 * s);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const halo = ctx.createRadialGradient(collar.x, midY, 2, collar.x, midY, haloR);
  halo.addColorStop(0, `rgba(255,214,130,${0.78 * flicker})`);
  halo.addColorStop(0.38, `rgba(255,168,76,${0.32 * flicker})`);
  halo.addColorStop(1, 'rgba(255,148,54,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(collar.x, midY, haloR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Four-pane warm glass lantern cage + dark frame + pitched pyramid cap & finial.
  const bw = Math.max(4.5, 0.09 * s);
  const tw = bw * 1.24;
  ctx.fillStyle = '#151924';
  ctx.beginPath();
  ctx.moveTo(collar.x - bw, collar.y + 1);
  ctx.lineTo(collar.x + bw, collar.y + 1);
  ctx.lineTo(cageTop.x + tw, cageTop.y);
  ctx.lineTo(cageTop.x - tw, cageTop.y);
  ctx.closePath();
  ctx.fill();

  const glass = ctx.createRadialGradient(collar.x, midY, 0, collar.x, midY, tw * 1.2);
  glass.addColorStop(0, '#fff9df');
  glass.addColorStop(0.58, '#ffd27a');
  glass.addColorStop(1, '#e68428');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(collar.x - bw * 0.78, collar.y - 1);
  ctx.lineTo(collar.x + bw * 0.78, collar.y - 1);
  ctx.lineTo(cageTop.x + tw * 0.78, cageTop.y + 1.5);
  ctx.lineTo(cageTop.x - tw * 0.78, cageTop.y + 1.5);
  ctx.closePath();
  ctx.fill();

  // Iron mullion bar down the glass front.
  ctx.strokeStyle = '#151924';
  ctx.lineWidth = Math.max(1, 0.016 * s);
  ctx.beginPath();
  ctx.moveTo(collar.x, collar.y);
  ctx.lineTo(cageTop.x, cageTop.y);
  ctx.stroke();

  // Pitched pyramid cap and brass finial.
  ctx.fillStyle = '#191e2b';
  ctx.beginPath();
  ctx.moveTo(cageTop.x - tw * 1.22, cageTop.y + 1);
  ctx.lineTo(cageTop.x + tw * 1.22, cageTop.y + 1);
  ctx.lineTo(tip.x, tip.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d4a34a';
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, Math.max(1.2, 0.02 * s), 0, Math.PI * 2);
  ctx.fill();
}

/** One side's standing lantern posts and sagging 3D catenary bulb strings. */
function drawLanternSide(ctx, camera, time, side, postH) {
  const xs = lanternPostXs(camera);
  const wy = side * LANTERN_OFFSET;
  // Sagging bulb strings between post collars in real 3D height.
  ctx.strokeStyle = 'rgba(20,16,14,0.85)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < xs.length - 1; i += 1) {
    ctx.beginPath();
    for (let s = 0; s <= 12; s += 1) {
      const share = s / 12;
      const wx = xs[i] + share * LANTERN_SPACING;
      const sag = 0.22 * 4 * share * (1 - share);
      const p = projectPoint(camera, wx, wy, postH - 0.03 - sag);
      if (s === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    for (let k = 1; k < 8; k += 1) {
      const share = k / 8;
      const wx = xs[i] + share * LANTERN_SPACING;
      const sag = 0.22 * 4 * share * (1 - share);
      const bp = projectPoint(camera, wx, wy, postH - 0.03 - sag);
      if (bp.x < -12 || bp.x > SCREEN.width + 12) continue;
      const color = BULB_COLORS[(i * 7 + k) % BULB_COLORS.length];
      const twinkle = 0.6 + 0.4 * Math.sin(time * 3 + wx * 5);
      const r = Math.max(1.8, 0.025 * bp.scale);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.42 * twinkle;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, r * 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(bp.x - 0.6, bp.y - 0.6, 1.2, 1.2);
    }
  }
  for (const x of xs) {
    const flicker = 0.85 + 0.15 * Math.sin(time * 7 + x * 3 + side);
    drawLanternPost(ctx, camera, x, wy, postH, flicker);
  }
}

export function drawFarLanterns(ctx, camera, time) {
  drawLanternSide(ctx, camera, time, -1, FAR_POST_H);
}

export function drawNearLanterns(ctx, camera, time) {
  drawLanternSide(ctx, camera, time, 1, NEAR_POST_H);
}

/**
 * Snowflakes drifting down the screen, nudged as the camera pans: fine far flakes, and a few big
 * soft ones close to the eye that tumble slowly and catch the lantern light.
 */
export function drawSnowfall(ctx, camera, time, dt) {
  if (flakes.length === 0) {
    for (let i = 0; i < 90; i += 1) {
      flakes.push({ x: hash(i) * SCREEN.width, y: hash(i + 100) * SCREEN.height, r: 0.8 + hash(i + 200) * 1.8, speed: 14 + hash(i + 300) * 26, sway: hash(i + 400) * 6 });
    }
    for (let i = 0; i < 14; i += 1) {
      flakes.push({ x: hash(i + 500) * SCREEN.width, y: hash(i + 600) * SCREEN.height, r: 3.5 + hash(i + 700) * 4, speed: 9 + hash(i + 800) * 8, sway: hash(i + 900) * 6, near: true });
    }
  }
  const pan = lastCameraX === null ? 0 : (camera.x - lastCameraX) * VIEW.scale;
  lastCameraX = camera.x;
  ctx.fillStyle = '#ffffff';
  for (const flake of flakes) {
    flake.y += flake.speed * dt;
    flake.x += (Math.sin(time * 0.8 + flake.sway) * 8 + 6) * dt - pan * (0.4 + flake.r * 0.25);
    if (flake.y > SCREEN.height + 4) {
      flake.y = -4;
      flake.x = Math.random() * SCREEN.width;
    }
    if (flake.x < -10) flake.x += SCREEN.width + 20;
    if (flake.x > SCREEN.width + 10) flake.x -= SCREEN.width + 20;
    if (flake.near) {
      const soft = ctx.createRadialGradient(flake.x, flake.y, 0, flake.x, flake.y, flake.r * 1.6);
      soft.addColorStop(0, 'rgba(255,250,240,0.42)');
      soft.addColorStop(0.45, 'rgba(255,240,215,0.16)');
      soft.addColorStop(1, 'rgba(255,240,215,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = soft;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.r * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      continue;
    }
    ctx.globalAlpha = 0.22 + flake.r * 0.14;
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
