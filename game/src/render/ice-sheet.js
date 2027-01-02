// The sheet itself: black ice on the frozen lake, dark as polished glass, viewed at a gentle
// camera tilt so the houses lie elliptical, sheet lines converge subtly toward the far board,
// pebble texture foreshortens across the ice, and the hacks and timber boards show real height and
// thickness. The Lantern Lake crest glows flat under centre ice.
import { HOUSE, SHEET } from '../core/sheet-geometry.js';
import { TILT_COS, VIEW, projectPoint, traceIceQuad, traceWorldCircle } from '../game/rink-camera.js';
import { RINK } from '../game/team-identity.js';
import { FONT } from './ui-kit.js';

export const ICE_COLORS = Object.freeze({
  ice: '#0f2140',
  iceEdge: '#070f22',
  iceMid: '#16305a',
  twelve: '#5b3fd6',
  twelveDeep: '#24146e',
  twelveLight: '#7a5cff',
  eight: '#0c1a36',
  four: '#16c9a6',
  fourDeep: '#06584e',
  fourLight: '#3ff0c8',
  button: '#ffd36b',
  line: '#a9dcff',
  hog: '#ff3f6c',
  hogDark: '#8c1a3a',
  board: '#050a18',
  /** The light each ring is traced in. */
  rimTwelve: '#ffc35a',
  rimFour: '#8ffff0',
});

/** Height and wall thickness of the timber rink boards, in metres. */
export const BOARD_HEIGHT = 0.21;
const BOARD_THICK = 0.14;

const TILE = 256;
/** The pebble tile is painted at this many pixels per screen pixel, so it stays crisp under the house close-up. */
const TILE_DETAIL = 2;

/** Repeating pebble: lit frozen droplets (bright crown, soft shadow) over faint scraper streaks, wrapped at the tile edges. */
function makePebbleTile() {
  const tile = document.createElement('canvas');
  tile.width = TILE * TILE_DETAIL;
  tile.height = TILE * TILE_DETAIL;
  const g = tile.getContext('2d');
  g.scale(TILE_DETAIL, TILE_DETAIL);
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const wrapped = (x, y, margin, draw) => {
    for (const dx of [-TILE, 0, TILE]) {
      for (const dy of [-TILE, 0, TILE]) {
        if (x + dx < -margin || x + dx > TILE + margin || y + dy < -margin || y + dy > TILE + margin) continue;
        draw(x + dx, y + dy);
      }
    }
  };
  // Scraper streaks run along the sheet.
  for (let i = 0; i < 46; i += 1) {
    const x = rand() * TILE;
    const y = rand() * TILE;
    const length = 30 + rand() * 120;
    const light = rand() < 0.5;
    g.strokeStyle = light ? `rgba(255,255,255,${0.10 + rand() * 0.12})` : `rgba(90,120,165,${0.035 + rand() * 0.035})`;
    g.lineWidth = 0.6 + rand() * 0.8;
    const drift = (rand() - 0.5) * 1.5;
    wrapped(x, y, length, (px, py) => {
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + length, py + drift);
      g.stroke();
    });
  }
  // Pebble: each droplet has a shadowed lower-right flank and a bright crown up-left, toward the lanterns.
  for (let i = 0; i < 760; i += 1) {
    const x = rand() * TILE;
    const y = rand() * TILE;
    const r = 0.5 + rand() * rand() * 2.1;
    const a = 0.12 + rand() * 0.2;
    wrapped(x, y, 4, (px, py) => {
      g.fillStyle = `rgba(60,90,140,${a * 0.38})`;
      g.beginPath();
      g.arc(px + r * 0.45, py + r * 0.45, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = `rgba(255,255,255,${a + 0.04})`;
      g.beginPath();
      g.arc(px - r * 0.2, py - r * 0.2, r * 0.8, 0, Math.PI * 2);
      g.fill();
    });
  }
  // A scatter of sharp glints.
  for (let i = 0; i < 70; i += 1) {
    const x = rand() * TILE;
    const y = rand() * TILE;
    g.fillStyle = `rgba(255,255,255,${0.55 + rand() * 0.4})`;
    wrapped(x, y, 2, (px, py) => g.fillRect(px, py, 1, 1));
  }
  return tile;
}

let pebblePattern = null;

/** Cached repeating pebble pattern for overlays such as the title crest. */
export function getPebblePattern(ctx) {
  if (!pebblePattern) pebblePattern = ctx.createPattern(makePebbleTile(), 'repeat');
  return pebblePattern;
}

/** A painted band from `inner` to `outer` pixels: flat paint, a touch deeper right at both edges. */
function paintBand(ctx, cx, cy, inner, outer, deep, mid, light) {
  const band = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
  band.addColorStop(0, deep);
  band.addColorStop(0.07, mid);
  band.addColorStop(0.5, light);
  band.addColorStop(0.93, mid);
  band.addColorStop(1, deep);
  ctx.fillStyle = band;
  ctx.beginPath();
  ctx.arc(cx, cy, outer, 0, Math.PI * 2);
  ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
  ctx.fill();
}

/** A ring traced in light: a soft glow in `color` with a bright core line, like a neon lantern string. */
function ringEdge(ctx, cx, cy, radius, color, width = 2) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(0.8, width * 0.4);
  ctx.stroke();
  ctx.restore();
}

/** A ring traced in light through perspective projection on the ice plane. */
function projectedRingEdge(ctx, camera, teeX, radius, color, width = 2) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = width;
  ctx.beginPath();
  traceWorldCircle(ctx, camera, teeX, 0, radius, 0, 72);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(0.8, width * 0.4);
  ctx.stroke();
  ctx.restore();
}

/** A small four-pointed north star, the motif painted round the eight-foot. */
function northStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.32;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** A north star lying flat on the tilted ice plane at world (wx, wy). */
function projectedNorthStar(ctx, camera, wx, wy, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.32;
    const p = projectPoint(camera, wx + Math.cos(a) * rr, wy + Math.sin(a) * rr, 0);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fill();
}

/** Fill a projected annulus (outer circle minus inner circle) with a tilted radial gradient. */
function paintProjectedBand(ctx, camera, teeX, innerM, outerM, deep, mid, light) {
  const c = projectPoint(camera, teeX, 0, 0);
  const inner = innerM * c.scale;
  const outer = outerM * c.scale;
  ctx.save();
  ctx.beginPath();
  traceWorldCircle(ctx, camera, teeX, 0, outerM, 0, 72);
  traceWorldCircle(ctx, camera, teeX, 0, innerM, 0, 72, true);
  ctx.clip('evenodd');
  ctx.translate(c.x, c.y);
  ctx.scale(1, TILT_COS);
  const band = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
  band.addColorStop(0, deep);
  band.addColorStop(0.07, mid);
  band.addColorStop(0.5, light);
  band.addColorStop(0.93, mid);
  band.addColorStop(1, deep);
  ctx.fillStyle = band;
  ctx.fillRect(-outer * 1.2, -outer * 1.2, outer * 2.4, outer * 2.4);
  ctx.restore();
}

function drawHouse(ctx, camera, teeX) {
  const c = projectPoint(camera, teeX, 0, 0);
  if (c.x < -340 || c.x > 1620) return;
  const k = c.scale;
  const r12 = HOUSE.twelveFoot * k;
  const r8 = HOUSE.eightFoot * k;
  const r4 = HOUSE.fourFoot * k;
  const rb = HOUSE.button * k;

  // Soft halo thrown onto the black ice around the house.
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(1, TILT_COS);
  const halo = ctx.createRadialGradient(0, 0, r12 * 0.9, 0, 0, r12 + 0.9 * k);
  halo.addColorStop(0, 'rgba(120,90,255,0.32)');
  halo.addColorStop(0.4, 'rgba(90,70,230,0.12)');
  halo.addColorStop(1, 'rgba(90,70,230,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r12 + 0.9 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bands with exact perspective edges.
  paintProjectedBand(ctx, camera, teeX, HOUSE.eightFoot, HOUSE.twelveFoot, ICE_COLORS.twelveDeep, ICE_COLORS.twelve, ICE_COLORS.twelveDeep);
  ctx.save();
  ctx.beginPath();
  traceWorldCircle(ctx, camera, teeX, 0, HOUSE.eightFoot, 0, 72);
  traceWorldCircle(ctx, camera, teeX, 0, HOUSE.fourFoot, 0, 72, true);
  ctx.clip('evenodd');
  ctx.translate(c.x, c.y);
  ctx.scale(1, TILT_COS);
  const glass = ctx.createRadialGradient(0, 0, r4, 0, 0, r8);
  glass.addColorStop(0, '#132a52');
  glass.addColorStop(0.6, ICE_COLORS.eight);
  glass.addColorStop(1, '#1a1650');
  ctx.fillStyle = glass;
  ctx.fillRect(-r8 * 1.2, -r8 * 1.2, r8 * 2.4, r8 * 2.4);
  ctx.restore();
  paintProjectedBand(ctx, camera, teeX, HOUSE.button, HOUSE.fourFoot, ICE_COLORS.fourDeep, ICE_COLORS.four, ICE_COLORS.fourDeep);

  // The button: a lantern flame frozen under the tee.
  ctx.save();
  ctx.beginPath();
  traceWorldCircle(ctx, camera, teeX, 0, HOUSE.button * 1.9, 0, 48);
  ctx.clip();
  ctx.translate(c.x, c.y);
  ctx.scale(1, TILT_COS);
  const button = ctx.createRadialGradient(0, 0, 0, 0, 0, rb * 1.9);
  button.addColorStop(0, '#fff6d6');
  button.addColorStop(0.35, ICE_COLORS.button);
  button.addColorStop(0.52, '#f39a2c');
  button.addColorStop(0.56, 'rgba(243,154,44,0.55)');
  button.addColorStop(1, 'rgba(243,154,44,0)');
  ctx.fillStyle = button;
  ctx.fillRect(-rb * 2.2, -rb * 2.2, rb * 4.4, rb * 4.4);
  ctx.restore();

  // Lantern stars round the eight-foot, projected flat onto the tilted ice.
  ctx.fillStyle = 'rgba(255,214,140,0.5)';
  const starRing = (HOUSE.eightFoot + HOUSE.fourFoot) / 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    projectedNorthStar(ctx, camera, teeX + Math.cos(a) * starRing, Math.sin(a) * starRing, 0.06);
  }

  // A sweep of light across the glass.
  ctx.save();
  ctx.beginPath();
  traceWorldCircle(ctx, camera, teeX, 0, HOUSE.twelveFoot, 0, 72);
  ctx.clip();
  ctx.translate(c.x, c.y);
  ctx.scale(1, TILT_COS);
  const sheen = ctx.createLinearGradient(-r12, -r12, r12, r12);
  sheen.addColorStop(0, 'rgba(255,255,255,0.13)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(160,140,255,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-r12 * 1.2, -r12 * 1.2, r12 * 2.4, r12 * 2.4);
  ctx.restore();

  const line = Math.max(1.4, 0.022 * k);
  projectedRingEdge(ctx, camera, teeX, HOUSE.twelveFoot, ICE_COLORS.rimTwelve, line * 1.3);
  projectedRingEdge(ctx, camera, teeX, HOUSE.eightFoot, '#b9a6ff', line);
  projectedRingEdge(ctx, camera, teeX, HOUSE.fourFoot, ICE_COLORS.rimFour, line);
  projectedRingEdge(ctx, camera, teeX, HOUSE.button, '#fff0b8', line * 0.8);
}

/** The painted house centred at screen (cx, cy), `k` pixels to the metre (used by menus/crest). */
export function paintHouse(ctx, cx, cy, k, tiltCos = 1) {
  const r12 = HOUSE.twelveFoot * k;
  const r8 = HOUSE.eightFoot * k;
  const r4 = HOUSE.fourFoot * k;
  const rb = HOUSE.button * k;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, tiltCos);
  const halo = ctx.createRadialGradient(0, 0, r12 * 0.9, 0, 0, r12 + 0.9 * k);
  halo.addColorStop(0, 'rgba(120,90,255,0.32)');
  halo.addColorStop(0.4, 'rgba(90,70,230,0.12)');
  halo.addColorStop(1, 'rgba(90,70,230,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r12 + 0.9 * k, 0, Math.PI * 2);
  ctx.fill();

  paintBand(ctx, 0, 0, r8, r12, ICE_COLORS.twelveDeep, ICE_COLORS.twelve, ICE_COLORS.twelveDeep);
  const glass = ctx.createRadialGradient(0, 0, r4, 0, 0, r8);
  glass.addColorStop(0, '#132a52');
  glass.addColorStop(0.6, ICE_COLORS.eight);
  glass.addColorStop(1, '#1a1650');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(0, 0, r8, 0, Math.PI * 2);
  ctx.arc(0, 0, r4, 0, Math.PI * 2, true);
  ctx.fill();
  paintBand(ctx, 0, 0, rb, r4, ICE_COLORS.fourDeep, ICE_COLORS.four, ICE_COLORS.fourDeep);
  const button = ctx.createRadialGradient(0, 0, 0, 0, 0, rb * 1.9);
  button.addColorStop(0, '#fff6d6');
  button.addColorStop(0.35, ICE_COLORS.button);
  button.addColorStop(0.52, '#f39a2c');
  button.addColorStop(0.56, 'rgba(243,154,44,0.55)');
  button.addColorStop(1, 'rgba(243,154,44,0)');
  ctx.fillStyle = button;
  ctx.beginPath();
  ctx.arc(0, 0, rb * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,214,140,0.5)';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = (r8 + r4) / 2;
    northStar(ctx, Math.cos(a) * r, Math.sin(a) * r, 0.06 * k);
  }

  const sheen = ctx.createLinearGradient(-r12, -r12, r12, r12);
  sheen.addColorStop(0, 'rgba(255,255,255,0.13)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(160,140,255,0.08)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(0, 0, r12, 0, Math.PI * 2);
  ctx.fill();

  const line = Math.max(1.4, 0.022 * k);
  ringEdge(ctx, 0, 0, r12, ICE_COLORS.rimTwelve, line * 1.3);
  ringEdge(ctx, 0, 0, r8, '#b9a6ff', line);
  ringEdge(ctx, 0, 0, r4, ICE_COLORS.rimFour, line);
  ringEdge(ctx, 0, 0, rb, '#fff0b8', line * 0.8);
  ctx.restore();
}

/** A quad lying on elevation `z` across the sheet from `x0` to `x1`. */
function fillQuad(ctx, camera, x0, x1, y0, y1, color, z = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  traceIceQuad(ctx, camera, x0, x1, y0, y1, z);
  ctx.fill();
}

/** A line across the sheet at world `x`, `width` metres wide, converging in perspective. */
function drawLineAcross(ctx, camera, x, width, color) {
  const half = width / 2;
  fillQuad(ctx, camera, x - half, x + half, -SHEET.halfWidth, SHEET.halfWidth, color);
}

/** The broad hog line: glowing crimson with darker edges and a lighter core, in perspective. */
function drawHogLine(ctx, camera, x) {
  const glowLeft = projectPoint(camera, x - 0.2, 0, 0);
  const glowRight = projectPoint(camera, x + 0.2, 0, 0);
  const glow = ctx.createLinearGradient(glowLeft.x, 0, glowRight.x, 0);
  glow.addColorStop(0, 'rgba(255,63,108,0)');
  glow.addColorStop(0.5, 'rgba(255,63,108,0.36)');
  glow.addColorStop(1, 'rgba(255,63,108,0)');
  ctx.save();
  ctx.beginPath();
  traceIceQuad(ctx, camera, x - 0.24, x + 0.24, -SHEET.halfWidth, SHEET.halfWidth);
  ctx.clip();
  ctx.fillStyle = glow;
  ctx.beginPath();
  traceIceQuad(ctx, camera, x - 0.24, x + 0.24, -SHEET.halfWidth, SHEET.halfWidth);
  ctx.fill();
  ctx.restore();
  drawLineAcross(ctx, camera, x, 0.105, ICE_COLORS.hog);
  drawLineAcross(ctx, camera, x - 0.044, 0.014, ICE_COLORS.hogDark);
  drawLineAcross(ctx, camera, x + 0.044, 0.014, ICE_COLORS.hogDark);
  drawLineAcross(ctx, camera, x, 0.022, 'rgba(255,190,190,0.38)');
}

/** Draw a 3D rectangular prism resting on the ice with top, near front wall, and visible side wall. */
function drawBox(ctx, camera, x0, x1, y0, y1, z0, z1, { top, front, side }) {
  const cx = camera.x;
  const f0 = projectPoint(camera, x0, y1, z0);
  const f1 = projectPoint(camera, x1, y1, z0);
  const f2 = projectPoint(camera, x1, y1, z1);
  const f3 = projectPoint(camera, x0, y1, z1);
  if (front) {
    ctx.fillStyle = front;
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y);
    ctx.lineTo(f1.x, f1.y);
    ctx.lineTo(f2.x, f2.y);
    ctx.lineTo(f3.x, f3.y);
    ctx.closePath();
    ctx.fill();
  }
  if (side) {
    const sx = x1 < cx ? x1 : x0 > cx ? x0 : null;
    if (sx !== null) {
      const s0 = projectPoint(camera, sx, y0, z0);
      const s1 = projectPoint(camera, sx, y1, z0);
      const s2 = projectPoint(camera, sx, y1, z1);
      const s3 = projectPoint(camera, sx, y0, z1);
      ctx.fillStyle = side;
      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.lineTo(s3.x, s3.y);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (top) fillQuad(ctx, camera, x0, x1, y0, y1, top, z1);
}

/** Pair of 3D rubber hacks anchored at world `x`. */
function drawHacks(ctx, camera, x, facing) {
  const x0 = facing > 0 ? x - 0.16 : x;
  const x1 = facing > 0 ? x : x + 0.16;
  for (const side of [-1, 1]) {
    const yc = side * 0.15;
    fillQuad(ctx, camera, x0 + 0.02, x1 + 0.03, yc - 0.06, yc + 0.08, 'rgba(6,10,24,0.45)', 0);
    drawBox(ctx, camera, x0, x1, yc - 0.065, yc + 0.065, 0, 0.065, {
      top: '#32384a',
      front: '#171a24',
      side: '#232836',
    });
    fillQuad(ctx, camera, x0 + 0.025, x1 - 0.025, yc - 0.04, yc + 0.04, '#4c546b', 0.065);
  }
}

/** The Lantern Lake crest lying flat under centre ice: a lantern in a ring with the rink's name. */
function drawCentreCrest(ctx, camera) {
  const cxW = (SHEET.nearHogX + SHEET.farHogX) / 2;
  const c = projectPoint(camera, cxW, 0, 0);
  if (c.x < -420 || c.x > 1700) return;
  const rM = 1.5;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.5;
  ctx.shadowColor = ICE_COLORS.twelveLight;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = ICE_COLORS.twelveLight;
  ctx.lineWidth = 6 * (c.scale / VIEW.scale);
  ctx.beginPath();
  traceWorldCircle(ctx, camera, cxW, 0, rM, 0, 72);
  ctx.stroke();
  ctx.lineWidth = 2 * (c.scale / VIEW.scale);
  ctx.beginPath();
  traceWorldCircle(ctx, camera, cxW, 0, rM - 0.125, 0, 72);
  ctx.stroke();
  ctx.fillStyle = ICE_COLORS.rimTwelve;
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    projectedNorthStar(ctx, camera, cxW + Math.cos(a) * (rM - 0.065), Math.sin(a) * (rM - 0.065), i % 4 === 0 ? 0.075 : 0.038);
  }
  // Centre lantern graphic and rink typography squashed cleanly onto the ice plane.
  const k = c.scale / VIEW.scale;
  ctx.translate(c.x, c.y);
  ctx.scale(k, k * TILT_COS);
  ctx.fillStyle = '#f0a43a';
  ctx.beginPath();
  ctx.roundRect(-22, -34, 44, 56, 10);
  ctx.fill();
  ctx.fillStyle = ICE_COLORS.twelveLight;
  ctx.strokeStyle = ICE_COLORS.twelveLight;
  ctx.fillRect(-28, -42, 56, 10);
  ctx.fillRect(-24, 22, 48, 8);
  ctx.beginPath();
  ctx.arc(0, -48, 10, Math.PI, 0);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#fff4d0';
  ctx.beginPath();
  ctx.ellipse(0, -6, 9, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = ICE_COLORS.rimTwelve;
  ctx.fillStyle = ICE_COLORS.rimTwelve;
  ctx.font = `bold 30px ${FONT.serif}`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '6px';
  ctx.fillText(RINK.name, 0, rM * VIEW.scale + 34);
  ctx.letterSpacing = '0px';
  ctx.font = `italic 18px ${FONT.serif}`;
  ctx.fillText(RINK.tagline, 0, -rM * VIEW.scale - 14);
  ctx.restore();
}

/** The aurora overhead mirrored in the polished ice: broad soft bands converging gently across the sheet. */
function drawAuroraSheen(ctx, camera) {
  const far = projectPoint(camera, camera.x, -SHEET.halfWidth, 0);
  const near = projectPoint(camera, camera.x, SHEET.halfWidth, 0);
  ctx.save();
  ctx.beginPath();
  traceIceQuad(ctx, camera);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  const bands = [
    ['61,255,176', 0.2, 9.5, 0.2],
    ['155,107,255', 0.2, 13, 2.1],
    ['47,208,224', 0.12, 7, 4.2],
  ];
  for (const [rgb, alpha, period, phase] of bands) {
    const start = Math.floor((camera.x - 14) / period) * period + phase;
    for (let wx = start; wx < camera.x + 18; wx += period) {
      const span = period * 0.7;
      const p0 = projectPoint(camera, wx, 0, 0);
      const p1 = projectPoint(camera, wx + span, 0, 0);
      const g = ctx.createLinearGradient(p0.x, 0, p1.x, 0);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(0.5, `rgba(${rgb},${alpha})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      traceIceQuad(ctx, camera, wx, wx + span, -SHEET.halfWidth, SHEET.halfWidth);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0)';
  void far;
  void near;
  ctx.restore();
}

/** Draw the repeating pebble pattern in horizontal perspective strips with continuous V and no overlap seams. */
function drawPerspectivePebble(ctx, camera) {
  if (!pebblePattern) pebblePattern = ctx.createPattern(makePebbleTile(), 'repeat');
  const strips = 24;
  const hw = SHEET.halfWidth;
  const step = (hw * 2) / strips;
  ctx.save();
  ctx.beginPath();
  traceIceQuad(ctx, camera);
  ctx.clip();
  ctx.fillStyle = pebblePattern;
  ctx.globalAlpha = 0.36;
  for (let i = 0; i < strips; i += 1) {
    const y0 = -hw + i * step;
    const y1 = y0 + step;
    const ym = (y0 + y1) / 2;
    const p0 = projectPoint(camera, camera.x, y0, 0);
    const p1 = projectPoint(camera, camera.x, y1, 0);
    const pm = projectPoint(camera, camera.x, ym, 0);
    const topPx = i === 0 ? Math.floor(p0.y) - 1 : Math.floor(p0.y);
    const botPx = i === strips - 1 ? Math.ceil(p1.y) + 1 : Math.floor(p1.y);
    if (botPx <= topPx) continue;
    const k = pm.scale / VIEW.scale;
    const v0 = (y0 + hw) * VIEW.scale;
    const v1 = (y1 + hw) * VIEW.scale;
    const sy = (p1.y - p0.y) / (v1 - v0);
    const tx = VIEW.centerX - ((camera.x * pm.scale) % (TILE * k));
    const ty = p0.y - v0 * sy;
    pebblePattern.setTransform(new DOMMatrix().translate(tx, ty).scale(k / TILE_DETAIL, sy / TILE_DETAIL));
    ctx.fillRect(-10, topPx, 1300, botPx - topPx);
  }
  ctx.restore();
}

/**
 * Draw the far-side timber board (`y = -halfWidth`) and back/end boards behind the ice surface,
 * showing the inner ice-facing vertical wall, horizontal top rail, plank seams and trim.
 */
export function drawFarBoard(ctx, camera) {
  const hw = SHEET.halfWidth;
  const L = SHEET.length;
  const h = BOARD_HEIGHT;
  const t = BOARD_THICK;
  // End boards (behind/left/right ends).
  drawBox(ctx, camera, -t, 0, -hw - t, hw + t, 0, h, { top: '#2b2434', front: '#16111c', side: '#231b2b' });
  drawBox(ctx, camera, L, L + t, -hw - t, hw + t, 0, h, { top: '#2b2434', front: '#16111c', side: '#231b2b' });
  // Far board inner vertical face (facing camera across the ice).
  const f0 = projectPoint(camera, 0, -hw, 0);
  const f1 = projectPoint(camera, L, -hw, 0);
  const f2 = projectPoint(camera, L, -hw, h);
  const f3 = projectPoint(camera, 0, -hw, h);
  const faceGrad = ctx.createLinearGradient(0, f3.y, 0, f0.y);
  faceGrad.addColorStop(0, '#2a3758');
  faceGrad.addColorStop(0.25, '#17223d');
  faceGrad.addColorStop(1, '#091124');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.moveTo(f0.x, f0.y);
  ctx.lineTo(f1.x, f1.y);
  ctx.lineTo(f2.x, f2.y);
  ctx.lineTo(f3.x, f3.y);
  ctx.closePath();
  ctx.fill();
  // Vertical timber joints along the far wall matching perspective spacing.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= L; x += 1.8) {
    const b = projectPoint(camera, x, -hw, 0);
    if (b.x < -20 || b.x > 1300) continue;
    const top = projectPoint(camera, x, -hw, h);
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(top.x, top.y);
  }
  ctx.stroke();
  // Top rail cap and warm lantern-lit edge trim.
  fillQuad(ctx, camera, -t, L + t, -hw - t, -hw, '#162038', h);
  const railEdge = ctx.createLinearGradient(0, projectPoint(camera, camera.x, -hw - t, h).y, 0, f2.y);
  railEdge.addColorStop(0, 'rgba(255,205,130,0.22)');
  railEdge.addColorStop(0.5, 'rgba(120,160,220,0.08)');
  railEdge.addColorStop(1, 'rgba(200,230,255,0.42)');
  fillQuad(ctx, camera, -t, L + t, -hw - t, -hw, railEdge, h);
  // Crisp highlight strip along the inner upper edge and base AO.
  ctx.strokeStyle = 'rgba(200,230,255,0.52)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(f3.x, f3.y);
  ctx.lineTo(f2.x, f2.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,120,0.3)';
  ctx.lineWidth = 1.1;
  const b0 = projectPoint(camera, -t, -hw - t, h);
  const b1 = projectPoint(camera, L + t, -hw - t, h);
  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.stroke();
}

/**
 * Draw the near-side timber board (`y = +halfWidth`) in front of the ice and stones: horizontal
 * top cap plus camera-facing vertical front wall with gold molding and post joints.
 */
export function drawNearBoard(ctx, camera) {
  const hw = SHEET.halfWidth;
  const L = SHEET.length;
  const h = BOARD_HEIGHT;
  const t = BOARD_THICK;
  // Top rail cap.
  const innerTop = projectPoint(camera, camera.x, hw, h);
  const outerTop = projectPoint(camera, camera.x, hw + t, h);
  if (innerTop.y > 720) return;
  const capGrad = ctx.createLinearGradient(0, innerTop.y, 0, outerTop.y);
  capGrad.addColorStop(0, '#2a3a60');
  capGrad.addColorStop(0.5, '#192544');
  capGrad.addColorStop(1, '#101930');
  fillQuad(ctx, camera, -t, L + t, hw, hw + t, capGrad, h);
  // Camera-facing outer front wall showing board thickness.
  const f0 = projectPoint(camera, -t, hw + t, 0);
  const f1 = projectPoint(camera, L + t, hw + t, 0);
  const f2 = projectPoint(camera, L + t, hw + t, h);
  const f3 = projectPoint(camera, -t, hw + t, h);
  const frontGrad = ctx.createLinearGradient(0, f3.y, 0, f0.y);
  frontGrad.addColorStop(0, '#1e2b4b');
  frontGrad.addColorStop(0.35, '#10182c');
  frontGrad.addColorStop(1, '#050a16');
  ctx.fillStyle = frontGrad;
  ctx.beginPath();
  ctx.moveTo(f0.x, f0.y);
  ctx.lineTo(f1.x, f1.y);
  ctx.lineTo(f2.x, f2.y);
  ctx.lineTo(f3.x, f3.y);
  ctx.closePath();
  ctx.fill();
  // Vertical panel seams and subtle amber molding strip.
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = 0; x <= L; x += 1.8) {
    const b = projectPoint(camera, x, hw + t, 0);
    if (b.x < -20 || b.x > 1300) continue;
    const top = projectPoint(camera, x, hw + t, h);
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(top.x, top.y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(180,215,255,0.46)';
  ctx.lineWidth = 1.2;
  const i0 = projectPoint(camera, -t, hw, h);
  const i1 = projectPoint(camera, L + t, hw, h);
  ctx.beginPath();
  ctx.moveTo(i0.x, i0.y);
  ctx.lineTo(i1.x, i1.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,120,0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(f3.x, f3.y);
  ctx.lineTo(f2.x, f2.y);
  ctx.stroke();
}

/** Paint the ice sheet (surface, crest, houses, lines, hacks, aurora, pebble and board shadows). */
export function drawIceSheet(ctx, camera) {
  const hw = SHEET.halfWidth;
  const far = projectPoint(camera, camera.x, -hw, 0);
  const near = projectPoint(camera, camera.x, hw, 0);

  const across = ctx.createLinearGradient(0, far.y, 0, near.y);
  across.addColorStop(0, ICE_COLORS.iceEdge);
  across.addColorStop(0.16, ICE_COLORS.ice);
  across.addColorStop(0.5, ICE_COLORS.iceMid);
  across.addColorStop(0.84, ICE_COLORS.ice);
  across.addColorStop(1, ICE_COLORS.iceEdge);
  fillQuad(ctx, camera, 0, SHEET.length, -hw, hw, across);

  drawCentreCrest(ctx, camera);
  drawHouse(ctx, camera, SHEET.nearTeeX);
  drawHouse(ctx, camera, SHEET.farTeeX);

  // Centre, tee, back, hog and hack lines projected in perspective.
  fillQuad(ctx, camera, SHEET.hackX, SHEET.farHackX, -0.011, 0.011, ICE_COLORS.line);
  for (const x of [SHEET.nearTeeX, SHEET.farTeeX, SHEET.nearBackX, SHEET.farBackX]) drawLineAcross(ctx, camera, x, 0.02, ICE_COLORS.line);
  drawHogLine(ctx, camera, SHEET.nearHogX);
  drawHogLine(ctx, camera, SHEET.farHogX);
  drawLineAcross(ctx, camera, SHEET.hackX, 0.013, 'rgba(169,220,255,0.35)');
  drawLineAcross(ctx, camera, SHEET.farHackX, 0.013, 'rgba(169,220,255,0.35)');
  drawHacks(ctx, camera, SHEET.hackX, 1);
  drawHacks(ctx, camera, SHEET.farHackX, -1);

  drawAuroraSheen(ctx, camera);
  drawPerspectivePebble(ctx, camera);

  // Soft cast shadows from the raised timber boards onto the ice edges.
  ctx.save();
  ctx.beginPath();
  traceIceQuad(ctx, camera);
  ctx.clip();
  const farShade = ctx.createLinearGradient(0, far.y, 0, projectPoint(camera, camera.x, -hw + 0.34, 0).y);
  farShade.addColorStop(0, 'rgba(5,10,26,0.52)');
  farShade.addColorStop(1, 'rgba(5,10,26,0)');
  fillQuad(ctx, camera, 0, SHEET.length, -hw, -hw + 0.34, farShade);
  const nearShade = ctx.createLinearGradient(0, near.y, 0, projectPoint(camera, camera.x, hw - 0.24, 0).y);
  nearShade.addColorStop(0, 'rgba(5,10,26,0.36)');
  nearShade.addColorStop(1, 'rgba(5,10,26,0)');
  fillQuad(ctx, camera, 0, SHEET.length, hw - 0.24, hw, nearShade);
  ctx.restore();
}
