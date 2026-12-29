// Everything around the sheet that gives Lantern Lake its night: the dark frozen lake with the
// aurora rippling in its reflection, snowbanks heaped against the boards, pines seen from above,
// lantern posts along both sides with strings of bulbs, a light snowfall drifting over it all, and
// the strip of starry, aurora-lit sky behind the scoreboard. (The light the lanterns throw onto the
// ice is night-lighting.js.)
import { SHEET } from '../core/sheet-geometry.js';
import { SCREEN, VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';

const LANTERN_SPACING = 3.6;
export const LANTERN_OFFSET = SHEET.halfWidth + 0.38;
const BULB_COLORS = ['#ffd27a', '#ff9f5a', '#ffe9b0', '#ff7b6b', '#9ff5d8'];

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

function drawPine(ctx, x, y, r, seed) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.25, y + r * 0.3, r, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  const layers = [
    [1, '#0e3a35'],
    [0.74, '#145046'],
    [0.5, '#1d6656'],
    [0.26, '#2a7d68'],
  ];
  for (const [share, color] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    const points = 9;
    for (let i = 0; i <= points * 2; i += 1) {
      const a = (i / (points * 2)) * Math.PI * 2 + seed;
      const rr = (i % 2 === 0 ? 1 : 0.62) * r * share;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(235,245,255,0.55)';
  for (let i = 0; i < 5; i += 1) {
    const a = seed * 3 + i * 1.3;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSnowbank(ctx, camera, side) {
  const edge = worldToScreenY(side * (SHEET.halfWidth + 0.06));
  ctx.beginPath();
  ctx.moveTo(-10, edge);
  for (let px = -10; px <= SCREEN.width + 10; px += 16) {
    const wx = (px - VIEW.centerX) / VIEW.scale + camera.x;
    const bump = 0.2 + 0.09 * Math.sin(wx * 1.7) + 0.06 * Math.sin(wx * 4.3 + 1) + 0.05 * hash(Math.floor(wx * 2));
    ctx.lineTo(px, worldToScreenY(side * (SHEET.halfWidth + 0.06 + bump)));
  }
  ctx.lineTo(SCREEN.width + 10, edge);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, edge, 0, edge + side * 34);
  gradient.addColorStop(0, '#e6eef9');
  gradient.addColorStop(0.55, '#bdd0e8');
  gradient.addColorStop(1, '#6f86ae');
  ctx.fillStyle = gradient;
  ctx.fill();
  // Crisp snow catching the lantern light.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let px = 0; px <= SCREEN.width; px += 9) {
    const wx = (px - VIEW.centerX) / VIEW.scale + camera.x;
    const cell = Math.floor(wx * 11);
    if (hash(cell * 1.3 + side) > 0.32) continue;
    const sxp = worldToScreenX(camera, cell / 11);
    const depth = 0.06 + hash(cell * 2.7 + side) * 0.16;
    ctx.fillRect(sxp, worldToScreenY(side * (SHEET.halfWidth + 0.06 + depth)), 1.4, 1.4);
  }
}

/** The lake, aurora reflection, pines and snowbanks: drawn first, under the sheet. */
export function drawSurroundings(ctx, camera, time) {
  const lake = ctx.createLinearGradient(0, 0, 0, SCREEN.height);
  lake.addColorStop(0, '#081226');
  lake.addColorStop(0.5, '#0d1c3a');
  lake.addColorStop(1, '#081226');
  ctx.fillStyle = lake;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);

  if (!auroraTexture) auroraTexture = makeAuroraTexture();
  const drift = (camera.x * VIEW.scale * 0.35 + time * 14) % 1600;
  ctx.globalAlpha = 0.75 + 0.15 * Math.sin(time * 0.4);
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

  // Pines along both shores, fixed to the world.
  const first = Math.floor((camera.x - 9) / 2.3);
  for (let i = first; i < first + 10; i += 1) {
    for (const side of [-1, 1]) {
      const wx = i * 2.3 + hash(i * 3 + side) * 1.4;
      const wy = side * (SHEET.halfWidth + 1.05 + hash(i * 7 + side) * 0.5);
      drawPine(ctx, worldToScreenX(camera, wx), worldToScreenY(wy), (0.55 + hash(i * 11 + side) * 0.35) * VIEW.scale, i * 1.7 + side);
    }
  }
  drawSnowbank(ctx, camera, -1);
  drawSnowbank(ctx, camera, 1);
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
  // The aurora's bands squeezed into the strip, drifting slowly east.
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
  const first = Math.max(0, Math.floor((camera.x - 9) / LANTERN_SPACING));
  for (let i = first; i <= first + 6; i += 1) {
    // Set off the tee, back and hog lines so no lantern's reflection lies along one of them.
    const x = 3.25 + i * LANTERN_SPACING;
    if (x <= SHEET.length) xs.push(x);
  }
  return xs;
}

/** An iron lantern seen from above: a square cap with corner rivets over four panes of warm glass. */
function drawLanternPost(ctx, px, py, flicker) {
  const halo = ctx.createRadialGradient(px, py, 2, px, py, 34);
  halo.addColorStop(0, `rgba(255,214,130,${0.8 * flicker})`);
  halo.addColorStop(0.4, `rgba(255,170,80,${0.32 * flicker})`);
  halo.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(px - 7, py - 5, 16, 16, 3);
  ctx.fill();
  ctx.fillStyle = '#1a1d27';
  ctx.beginPath();
  ctx.roundRect(px - 8, py - 8, 16, 16, 3);
  ctx.fill();
  const glass = ctx.createRadialGradient(px, py, 0, px, py, 7);
  glass.addColorStop(0, '#fff7d8');
  glass.addColorStop(0.6, '#ffd27a');
  glass.addColorStop(1, '#e98a2c');
  ctx.fillStyle = glass;
  ctx.fillRect(px - 5.5, py - 5.5, 11, 11);
  ctx.fillStyle = '#1a1d27';
  ctx.fillRect(px - 0.75, py - 6, 1.5, 12);
  ctx.fillRect(px - 6, py - 0.75, 12, 1.5);
  ctx.fillStyle = '#c99a4a';
  for (const [dx, dy] of [
    [-6, -6],
    [6, -6],
    [-6, 6],
    [6, 6],
  ]) {
    ctx.beginPath();
    ctx.arc(px + dx, py + dy, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The lantern posts along both boards and the strings of bulbs between them. */
export function drawLanterns(ctx, camera, time) {
  const xs = lanternPostXs(camera);

  // Strings of bulbs between the posts.
  for (const side of [-1, 1]) {
    const py = worldToScreenY(side * LANTERN_OFFSET);
    ctx.strokeStyle = 'rgba(30,24,20,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < xs.length - 1; i += 1) {
      const a = worldToScreenX(camera, xs[i]);
      const b = worldToScreenX(camera, xs[i + 1]);
      ctx.moveTo(a, py);
      ctx.quadraticCurveTo((a + b) / 2, py + side * 9, b, py);
    }
    ctx.stroke();
    for (let i = 0; i < xs.length - 1; i += 1) {
      for (let k = 1; k < 8; k += 1) {
        const share = k / 8;
        const wx = xs[i] + share * LANTERN_SPACING;
        const bx = worldToScreenX(camera, wx);
        const by = py + side * 9 * 4 * share * (1 - share) * 0.5;
        const color = BULB_COLORS[(i * 7 + k) % BULB_COLORS.length];
        const twinkle = 0.6 + 0.4 * Math.sin(time * 3 + wx * 5);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.4 * twinkle;
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(bx, by, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(bx - 0.6, by - 0.6, 1.2, 1.2);
      }
    }
  }

  for (const x of xs) {
    for (const side of [-1, 1]) {
      const flicker = 0.85 + 0.15 * Math.sin(time * 7 + x * 3 + side);
      drawLanternPost(ctx, worldToScreenX(camera, x), worldToScreenY(side * LANTERN_OFFSET), flicker);
    }
  }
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
      soft.addColorStop(0, 'rgba(255,250,240,0.55)');
      soft.addColorStop(0.45, 'rgba(255,240,215,0.22)');
      soft.addColorStop(1, 'rgba(255,240,215,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = soft;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.r * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      continue;
    }
    ctx.globalAlpha = 0.35 + flake.r * 0.2;
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
