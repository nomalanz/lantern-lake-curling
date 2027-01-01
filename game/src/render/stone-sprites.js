// Granite stones seen from above: a speckled body of fine grain, crystals and quartz flecks, its
// rim rolling away into a dark running band, a polished cup on top, a team-coloured insert and
// handle that turn as the stone rotates, a tight contact shadow and a softer one cast away from
// the lanterns, a fixed lantern highlight, and speed streaks behind a running stone. The bodies
// are painted once into sprites and reused.
import { TEAMS } from '../game/team-identity.js';

const SPRITE_SIZE = 128;
const BODY_RADIUS = 60;
/** Each club's granite: the Loons a cool blue-grey, the Ravens a warmer grey with rose feldspar. */
const GRANITE = [
  { light: '#b0b7c0', mid: '#7f8894', dark: '#4c535d', flecks: ['#2a2f36', '#3b4149', '#c5cbd2', '#e4e8ec', '#5b636e', '#7d8ca0', '#9aa7b8'] },
  { light: '#b6b2b0', mid: '#86807e', dark: '#545050', flecks: ['#2d2a2b', '#423d3d', '#cfcac6', '#ebe7e3', '#66605e', '#9a7a72', '#7e625c'] },
];
let sprites = null;

function makeGraniteBody(seed, granite) {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const g = canvas.getContext('2d');
  const c = SPRITE_SIZE / 2;
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const body = g.createRadialGradient(c - 14, c - 16, 6, c, c, BODY_RADIUS);
  body.addColorStop(0, granite.light);
  body.addColorStop(0.72, granite.mid);
  body.addColorStop(1, granite.dark);
  g.fillStyle = body;
  g.beginPath();
  g.arc(c, c, BODY_RADIUS, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.clip();
  // Fine grain.
  for (let i = 0; i < 2600; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * BODY_RADIUS;
    g.fillStyle = granite.flecks[Math.floor(rand() * granite.flecks.length)];
    g.globalAlpha = 0.35 + rand() * 0.45;
    g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 0.8 + rand() * 0.9, 0.8 + rand() * 0.9);
  }
  // Crystals: small angular flecks.
  for (let i = 0; i < 260; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * BODY_RADIUS;
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    const size = 1 + rand() * 2.4;
    g.fillStyle = granite.flecks[Math.floor(rand() * granite.flecks.length)];
    g.globalAlpha = 0.55 + rand() * 0.4;
    g.beginPath();
    for (let k = 0; k < 4; k += 1) {
      const t = (k / 4) * Math.PI * 2 + rand() * 0.9;
      const rr = size * (0.6 + rand() * 0.6);
      if (k === 0) g.moveTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
      else g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
    }
    g.closePath();
    g.fill();
  }
  // Quartz flecks that catch the light.
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 40; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * BODY_RADIUS * 0.95;
    g.globalAlpha = 0.5 + rand() * 0.5;
    g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 1.2, 1.2);
  }
  // A faint vein through the stone.
  g.globalAlpha = 0.18;
  g.strokeStyle = granite.flecks[3];
  g.lineWidth = 1.4;
  g.beginPath();
  const va = rand() * Math.PI;
  g.moveTo(c + Math.cos(va) * BODY_RADIUS, c + Math.sin(va) * BODY_RADIUS);
  g.quadraticCurveTo(c + (rand() - 0.5) * 30, c + (rand() - 0.5) * 30, c - Math.cos(va) * BODY_RADIUS, c - Math.sin(va) * BODY_RADIUS);
  g.stroke();
  g.restore();
  g.globalAlpha = 1;
  // The rim rolls away from the eye: darker toward the edge, with the running band.
  const rim = g.createRadialGradient(c, c, BODY_RADIUS * 0.78, c, c, BODY_RADIUS);
  rim.addColorStop(0, 'rgba(15,17,22,0)');
  rim.addColorStop(0.7, 'rgba(15,17,22,0.35)');
  rim.addColorStop(1, 'rgba(15,17,22,0.75)');
  g.fillStyle = rim;
  g.beginPath();
  g.arc(c, c, BODY_RADIUS, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(20,22,27,0.55)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, BODY_RADIUS * 0.87, 0, Math.PI * 2);
  g.stroke();
  // The polished cup on top, where the handle is bolted.
  const cup = g.createRadialGradient(c - 8, c - 10, 2, c, c, BODY_RADIUS * 0.6);
  cup.addColorStop(0, 'rgba(255,255,255,0.12)');
  cup.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = cup;
  g.beginPath();
  g.arc(c, c, BODY_RADIUS * 0.6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(c, c, BODY_RADIUS * 0.6, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(c, c, BODY_RADIUS - 0.75, 0, Math.PI * 2);
  g.stroke();
  return canvas;
}

/** The soft shadow a stone casts away from the lanterns. */
function makeShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const g = canvas.getContext('2d');
  const shade = g.createRadialGradient(64, 64, 30, 64, 64, 64);
  shade.addColorStop(0, 'rgba(8,14,34,0.42)');
  shade.addColorStop(0.7, 'rgba(8,14,34,0.18)');
  shade.addColorStop(1, 'rgba(8,14,34,0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return canvas;
}

/** The dark line where granite meets the ice. */
function makeContactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const g = canvas.getContext('2d');
  const shade = g.createRadialGradient(64, 64, BODY_RADIUS * 0.9, 64, 64, BODY_RADIUS * 1.14);
  shade.addColorStop(0, 'rgba(6,10,26,0.7)');
  shade.addColorStop(0.45, 'rgba(6,10,26,0.32)');
  shade.addColorStop(1, 'rgba(6,10,26,0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return canvas;
}

/** The lanterns' highlight on the granite: a soft bloom up-left and a thin crescent on the rim. */
function makeHighlight() {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const g = canvas.getContext('2d');
  const shine = g.createRadialGradient(44, 40, 2, 52, 50, 46);
  shine.addColorStop(0, 'rgba(255,248,232,0.5)');
  shine.addColorStop(1, 'rgba(255,248,232,0)');
  g.fillStyle = shine;
  g.beginPath();
  g.arc(64, 64, BODY_RADIUS, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,240,210,0.55)';
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(64, 64, BODY_RADIUS - 3, Math.PI * 1.05, Math.PI * 1.55);
  g.stroke();
  return canvas;
}

function ensureSprites() {
  if (!sprites) {
    sprites = {
      bodies: [makeGraniteBody(11, GRANITE[0]), makeGraniteBody(29, GRANITE[1])],
      shadow: makeShadow(),
      contact: makeContactShadow(),
      highlight: makeHighlight(),
    };
  }
  return sprites;
}

function drawHandle(ctx, r, team) {
  const colors = TEAMS[team];
  // Team insert set into the top of the stone: a broad coloured ring on a dark seat, so the club
  // reads at a glance even when the stone is small.
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = Math.max(3, r * 0.4);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = colors.handle;
  ctx.lineWidth = Math.max(2.4, r * 0.3);
  ctx.stroke();
  ctx.strokeStyle = colors.handleLight;
  ctx.globalAlpha *= 0.55;
  ctx.lineWidth = Math.max(0.7, r * 0.07);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, Math.PI * 1.0, Math.PI * 1.6);
  ctx.stroke();
  ctx.globalAlpha /= 0.55;
  // The handle's shadow on the granite.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-r * 0.44, -r * 0.14, r * 1.34, r * 0.46, r * 0.23);
  ctx.fill();
  // The handle: a bar from behind the bolt out toward the rim, and the cap over the bolt.
  ctx.fillStyle = colors.handleDark;
  ctx.beginPath();
  ctx.roundRect(-r * 0.52, -r * 0.25, r * 1.38, r * 0.5, r * 0.25);
  ctx.fill();
  const bar = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.2);
  bar.addColorStop(0, colors.handleLight);
  bar.addColorStop(0.35, colors.handle);
  bar.addColorStop(1, colors.handleDark);
  ctx.fillStyle = bar;
  ctx.beginPath();
  ctx.roundRect(-r * 0.47, -r * 0.2, r * 1.28, r * 0.4, r * 0.2);
  ctx.fill();
  // Grip ridges near the end of the handle.
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = Math.max(0.6, r * 0.04);
  ctx.beginPath();
  for (const gx of [0.5, 0.6, 0.7]) {
    ctx.moveTo(r * gx, -r * 0.15);
    ctx.lineTo(r * gx, r * 0.15);
  }
  ctx.stroke();
  // Bolt cap.
  ctx.fillStyle = colors.handleDark;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  const cap = ctx.createRadialGradient(-r * 0.08, -r * 0.08, 0, 0, 0, r * 0.25);
  cap.addColorStop(0, colors.handleLight);
  cap.addColorStop(1, colors.handle);
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

/** Speed streaks behind a running stone, lying flat on the tilted ice plane. */
export function drawStoneStreak(ctx, x, y, r, vx, vy, alpha = 1, tiltCos = 1) {
  const speed = Math.hypot(vx, vy);
  if (speed < 0.25) return;
  const ux = vx / speed;
  const uy = (vy / speed) * tiltCos;
  const uLen = Math.hypot(ux, uy) || 1;
  const nx = ux / uLen;
  const ny = uy / uLen;
  const length = r * Math.min(4.2, 0.9 + speed * 1.5);
  const strength = Math.min(1, (speed - 0.25) / 1.2) * alpha;
  ctx.save();
  const tail = ctx.createLinearGradient(x, y, x - nx * length, y - ny * length);
  tail.addColorStop(0, `rgba(255,255,255,${0.45 * strength})`);
  tail.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(x - ny * r * 0.92, y + nx * r * 0.92 * tiltCos);
  ctx.quadraticCurveTo(x - nx * length * 0.55 - ny * r * 0.5, y - ny * length * 0.55 + nx * r * 0.5 * tiltCos, x - nx * length, y - ny * length);
  ctx.quadraticCurveTo(x - nx * length * 0.55 + ny * r * 0.5, y - ny * length * 0.55 - nx * r * 0.5 * tiltCos, x + ny * r * 0.92, y - nx * r * 0.92 * tiltCos);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = tail;
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (const side of [-0.62, 0, 0.62]) {
    const ox = -ny * r * side;
    const oy = nx * r * side * tiltCos;
    const reach = length * (side === 0 ? 1.25 : 1.05);
    ctx.beginPath();
    ctx.moveTo(x - nx * r * 0.9 + ox, y - ny * r * 0.9 + oy);
    ctx.lineTo(x - nx * reach + ox, y - ny * reach + oy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw a stone of `team` centred at screen (x, y), radius `r` pixels, handle turned to `angle`. */
/** Each club's lantern light, glowing on the black ice under its stones. */
const STONE_GLOW = ['255,201,74', '255,63,94'];

/**
 * One stone at screen (x, y). `glow` sets the pool of club light under it. `tilt` ({ cos, sin })
 * switches from flat overhead (`{ cos: 1, sin: 0 }`) to a 3D curling stone with cylindrical granite
 * side wall, honed striking band, offset shadow, elliptical top face and raised handle.
 */
const STONE_HEIGHT_RATIO = 1.1;

function drawStoneSideWall(ctx, x, y, r, wallH, tiltCos, team) {
  const ry = r * tiltCos;
  const g = GRANITE[team];
  // Outer silhouette: bottom front ellipse up to top front ellipse (leaving chamfer rounded).
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, Math.PI);
  ctx.lineTo(x - r, y - wallH);
  ctx.ellipse(x, y - wallH, r, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  const wall = ctx.createLinearGradient(x - r, 0, x + r, 0);
  wall.addColorStop(0, '#3e4450');
  wall.addColorStop(0.16, g.light);
  wall.addColorStop(0.38, g.mid);
  wall.addColorStop(0.7, g.dark);
  wall.addColorStop(0.9, '#23262e');
  wall.addColorStop(1, '#4a505d');
  ctx.fillStyle = wall;
  ctx.fill();

  // Clip granite speckles + honed striking band + subtle club-colour bounce onto the vertical wall.
  ctx.save();
  ctx.clip();
  if (sprites?.bodies?.[team]) {
    ctx.globalAlpha = 0.34;
    ctx.drawImage(sprites.bodies[team], 0, 28, SPRITE_SIZE, 48, x - r, y - wallH - ry * 0.2, r * 2, wallH + ry * 1.15);
    ctx.globalAlpha = 1;
  }
  const bandTop = y - wallH * 0.64;
  const bandBot = y - wallH * 0.28;
  ctx.beginPath();
  ctx.ellipse(x, bandBot, r, ry, 0, 0, Math.PI);
  ctx.lineTo(x - r, bandTop);
  ctx.ellipse(x, bandTop, r, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  const band = ctx.createLinearGradient(x - r, 0, x + r, 0);
  band.addColorStop(0, 'rgba(255,255,255,0.08)');
  band.addColorStop(0.22, 'rgba(255,255,255,0.28)');
  band.addColorStop(0.45, 'rgba(220,226,236,0.16)');
  band.addColorStop(0.8, 'rgba(0,0,0,0.25)');
  band.addColorStop(1, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = band;
  ctx.fill();

  // Subtle club-light reflection hugging the bottom bevel from the glow pool on the ice.
  const bounce = ctx.createLinearGradient(0, y - wallH * 0.42, 0, y + ry);
  bounce.addColorStop(0, `rgba(${STONE_GLOW[team]},0)`);
  bounce.addColorStop(1, `rgba(${STONE_GLOW[team]},0.42)`);
  ctx.fillStyle = bounce;
  ctx.fillRect(x - r, y - wallH, r * 2, wallH + ry + 2);
  ctx.restore();

  // Crisp bottom running-band edge and dark rim separating side wall from the ice.
  ctx.strokeStyle = 'rgba(0,0,0,0.68)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,224,0.24)';
  ctx.lineWidth = Math.max(0.8, r * 0.045);
  ctx.beginPath();
  ctx.ellipse(x, y - wallH, r - 0.5, Math.max(1, ry - 0.5), 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
}

export function drawStone(ctx, x, y, r, team, angle, alpha = 1, glow = 1, tilt = null) {
  const { bodies, shadow, contact, highlight } = ensureSprites();
  const tiltCos = tilt ? tilt.cos : 1;
  const tiltSin = tilt ? tilt.sin : 0;
  const is3d = tiltSin > 0.02;
  const wallH = is3d ? r * STONE_HEIGHT_RATIO * tiltSin : 0;
  const handleLift = is3d ? r * 0.25 * tiltSin : 0;
  const scale = r / BODY_RADIUS;
  const size = SPRITE_SIZE * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Club light pool resting flat on the tilted ice plane.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, tiltCos);
  ctx.globalCompositeOperation = 'screen';
  const reach = r * (1.6 + glow);
  const pool = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, reach);
  pool.addColorStop(0, `rgba(${STONE_GLOW[team]},${Math.min(1, 0.75 * glow).toFixed(3)})`);
  pool.addColorStop(0.35, `rgba(${STONE_GLOW[team]},${Math.min(0.6, 0.3 * glow).toFixed(3)})`);
  pool.addColorStop(1, `rgba(${STONE_GLOW[team]},0)`);
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, reach, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // Offset cast shadow + tight contact AO on the ice plane.
  const shDx = r * (is3d ? 0.34 : 0.24);
  const shDy = r * (is3d ? 0.36 : 0.32);
  ctx.drawImage(shadow, -size * 0.62 + shDx, -size * 0.62 + shDy, size * 1.24, size * 1.24);
  ctx.drawImage(contact, -size / 2 + r * 0.05, -size / 2 + r * 0.08, size, size);
  ctx.restore();

  if (is3d) drawStoneSideWall(ctx, x, y, r, wallH, tiltCos, team);

  // Tilted granite top face, team insert, and raised 3D handle.
  ctx.save();
  ctx.translate(x, y - wallH);
  ctx.scale(1, tiltCos);
  ctx.rotate(angle);
  ctx.drawImage(bodies[team], -size / 2, -size / 2, size, size);
  if (is3d) {
    // Draw the team insert ring flat in the cup, then extrude the handle straight upward in Z.
    const colors = TEAMS[team];
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = Math.max(3, r * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = colors.handle;
    ctx.lineWidth = Math.max(2.4, r * 0.3);
    ctx.stroke();
    ctx.strokeStyle = colors.handleLight;
    ctx.globalAlpha *= 0.55;
    ctx.lineWidth = Math.max(0.7, r * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, Math.PI * 1.0, Math.PI * 1.6);
    ctx.stroke();
    ctx.globalAlpha /= 0.55;
    // Handle shadow on the granite cup.
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.roundRect(-r * 0.44, -r * 0.14, r * 1.34, r * 0.46, r * 0.23);
    ctx.fill();
    // Vertical riser layers along screen-up (-y before rotation) for crisp 3D handle thickness.
    const dz = handleLift / tiltCos;
    const ux = -Math.sin(angle);
    const uy = -Math.cos(angle);
    ctx.fillStyle = colors.handleDark;
    for (let s = 0; s < 3; s += 1) {
      const f = (s / 3) * dz;
      ctx.beginPath();
      ctx.roundRect(-r * 0.52 + ux * f, -r * 0.25 + uy * f, r * 1.38, r * 0.5, r * 0.25);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(ux * dz, uy * dz);
    const bar = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.2);
    bar.addColorStop(0, colors.handleLight);
    bar.addColorStop(0.35, colors.handle);
    bar.addColorStop(1, colors.handleDark);
    ctx.fillStyle = bar;
    ctx.beginPath();
    ctx.roundRect(-r * 0.47, -r * 0.2, r * 1.28, r * 0.4, r * 0.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = Math.max(0.6, r * 0.04);
    ctx.beginPath();
    for (const gx of [0.5, 0.6, 0.7]) {
      ctx.moveTo(r * gx, -r * 0.15);
      ctx.lineTo(r * gx, r * 0.15);
    }
    ctx.stroke();
    ctx.fillStyle = colors.handleDark;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    const cap = ctx.createRadialGradient(-r * 0.08, -r * 0.08, 0, 0, 0, r * 0.25);
    cap.addColorStop(0, colors.handleLight);
    cap.addColorStop(1, colors.handle);
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    drawHandle(ctx, r, team);
  }
  ctx.rotate(-angle);
  ctx.drawImage(highlight, -size / 2, -size / 2, size, size);
  ctx.restore();
  ctx.restore();
}

/** A small flat stone icon for the scoreboard and rack: granite disc with the team colour. */
export function drawStoneIcon(ctx, x, y, r, team, filled = true) {
  ctx.save();
  if (!filled) {
    ctx.strokeStyle = 'rgba(200,215,240,0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r - 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
  body.addColorStop(0, GRANITE[team].light);
  body.addColorStop(1, GRANITE[team].dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAMS[team].handle;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(x - r * 0.18, y - r * 0.2, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
