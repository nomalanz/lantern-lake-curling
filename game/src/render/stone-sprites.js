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

/** Speed streaks behind a running stone: a soft wake of disturbed frost, longer the faster it slides. */
export function drawStoneStreak(ctx, x, y, r, vx, vy, alpha = 1) {
  const speed = Math.hypot(vx, vy);
  if (speed < 0.25) return;
  const ux = vx / speed;
  const uy = vy / speed;
  const length = r * Math.min(4.2, 0.9 + speed * 1.5);
  const strength = Math.min(1, (speed - 0.25) / 1.2) * alpha;
  ctx.save();
  const tail = ctx.createLinearGradient(x, y, x - ux * length, y - uy * length);
  tail.addColorStop(0, `rgba(255,255,255,${0.45 * strength})`);
  tail.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(x - uy * r * 0.92, y + ux * r * 0.92);
  ctx.quadraticCurveTo(x - ux * length * 0.55 - uy * r * 0.5, y - uy * length * 0.55 + ux * r * 0.5, x - ux * length, y - uy * length);
  ctx.quadraticCurveTo(x - ux * length * 0.55 + uy * r * 0.5, y - uy * length * 0.55 - ux * r * 0.5, x + uy * r * 0.92, y - ux * r * 0.92);
  ctx.closePath();
  ctx.fill();
  // Fine speed lines trailing off the sides.
  ctx.strokeStyle = tail;
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (const side of [-0.62, 0, 0.62]) {
    const ox = -uy * r * side;
    const oy = ux * r * side;
    const reach = length * (side === 0 ? 1.25 : 1.05);
    ctx.beginPath();
    ctx.moveTo(x - ux * r * 0.9 + ox, y - uy * r * 0.9 + oy);
    ctx.lineTo(x - ux * reach + ox, y - uy * reach + oy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw a stone of `team` centred at screen (x, y), radius `r` pixels, handle turned to `angle`. */
/** Each club's lantern light, glowing on the black ice under its stones. */
const STONE_GLOW = ['255,201,74', '255,63,94'];

/**
 * One stone at screen (x, y). `glow` sets the pool of club light under it: 1 for a stone at rest
 * on the menus, more for the stone in play (it should be the brightest thing on the ice), less for
 * stones already at rest in a match.
 */
export function drawStone(ctx, x, y, r, team, angle, alpha = 1, glow = 1) {
  const { bodies, shadow, contact, highlight } = ensureSprites();
  const scale = r / BODY_RADIUS;
  const size = SPRITE_SIZE * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  // The stone sits in a pool of its club's light, so the teams read apart at any size.
  ctx.globalCompositeOperation = 'screen';
  const reach = r * (1.6 + glow);
  const pool = ctx.createRadialGradient(x, y, r * 0.8, x, y, reach);
  pool.addColorStop(0, `rgba(${STONE_GLOW[team]},${Math.min(1, 0.75 * glow).toFixed(3)})`);
  pool.addColorStop(0.35, `rgba(${STONE_GLOW[team]},${Math.min(0.6, 0.3 * glow).toFixed(3)})`);
  pool.addColorStop(1, `rgba(${STONE_GLOW[team]},0)`);
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(x, y, reach, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(shadow, x - size * 0.62 + r * 0.24, y - size * 0.62 + r * 0.32, size * 1.24, size * 1.24);
  ctx.drawImage(contact, x - size / 2 + r * 0.05, y - size / 2 + r * 0.08, size, size);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(bodies[team], -size / 2, -size / 2, size, size);
  drawHandle(ctx, r, team);
  ctx.rotate(-angle);
  ctx.drawImage(highlight, -size / 2, -size / 2, size, size);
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
