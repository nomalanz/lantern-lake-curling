// The sheet itself: black ice on the frozen lake, dark as polished glass, the night sky and the
// aurora lying in it, pebbled with frost that catches the light like stars. The house is lit
// like a lantern festival: a violet twelve-foot and an aurora-teal four-foot glowing under the
// glass, each ring traced in light, a lantern-gold button. Pale glowing lines snapped crisp to the
// pixel, the hacks, the side boards, and the Lantern Lake crest drawn in light at centre ice.
// Drawn in world metres through the camera.
import { HOUSE, SHEET } from '../core/sheet-geometry.js';
import { VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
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

function sx(camera, x) {
  return worldToScreenX(camera, x);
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

function drawHouse(ctx, camera, teeX) {
  const cx = sx(camera, teeX);
  if (cx < -260 || cx > 1540) return;
  paintHouse(ctx, cx, worldToScreenY(0), VIEW.scale);
}

/** The painted house centred at screen (cx, cy), `k` pixels to the metre: also used by the menus. */
export function paintHouse(ctx, cx, cy, k) {
  const r12 = HOUSE.twelveFoot * k;
  const r8 = HOUSE.eightFoot * k;
  const r4 = HOUSE.fourFoot * k;
  const rb = HOUSE.button * k;
  // The house throws its own light onto the black ice around it.
  const halo = ctx.createRadialGradient(cx, cy, r12 * 0.9, cx, cy, r12 + 0.9 * k);
  halo.addColorStop(0, 'rgba(120,90,255,0.32)');
  halo.addColorStop(0.4, 'rgba(90,70,230,0.12)');
  halo.addColorStop(1, 'rgba(90,70,230,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r12 + 0.9 * k, 0, Math.PI * 2);
  ctx.fill();

  // The bands glow brightest at their outer edge, like light seen through coloured glass.
  paintBand(ctx, cx, cy, r8, r12, ICE_COLORS.twelveDeep, ICE_COLORS.twelve, ICE_COLORS.twelveDeep);
  const glass = ctx.createRadialGradient(cx, cy, r4, cx, cy, r8);
  glass.addColorStop(0, '#132a52');
  glass.addColorStop(0.6, ICE_COLORS.eight);
  glass.addColorStop(1, '#1a1650');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(cx, cy, r8, 0, Math.PI * 2);
  ctx.arc(cx, cy, r4, 0, Math.PI * 2, true);
  ctx.fill();
  paintBand(ctx, cx, cy, rb, r4, ICE_COLORS.fourDeep, ICE_COLORS.four, ICE_COLORS.fourDeep);
  // The button: a lantern flame frozen under the tee.
  const button = ctx.createRadialGradient(cx, cy, 0, cx, cy, rb * 1.9);
  button.addColorStop(0, '#fff6d6');
  button.addColorStop(0.35, ICE_COLORS.button);
  button.addColorStop(0.52, '#f39a2c');
  button.addColorStop(0.56, 'rgba(243,154,44,0.55)');
  button.addColorStop(1, 'rgba(243,154,44,0)');
  ctx.fillStyle = button;
  ctx.beginPath();
  ctx.arc(cx, cy, rb * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Lantern stars round the eight-foot, the club's mark.
  ctx.fillStyle = 'rgba(255,214,140,0.5)';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = (r8 + r4) / 2;
    northStar(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.06 * k);
  }

  // A sweep of light across the glass.
  const sheen = ctx.createLinearGradient(cx - r12, cy - r12, cx + r12, cy + r12);
  sheen.addColorStop(0, 'rgba(255,255,255,0.13)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(160,140,255,0.08)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(cx, cy, r12, 0, Math.PI * 2);
  ctx.fill();

  const line = Math.max(1.4, 0.022 * k);
  ringEdge(ctx, cx, cy, r12, ICE_COLORS.rimTwelve, line * 1.3);
  ringEdge(ctx, cx, cy, r8, '#b9a6ff', line);
  ringEdge(ctx, cx, cy, r4, ICE_COLORS.rimFour, line);
  ringEdge(ctx, cx, cy, rb, '#fff0b8', line * 0.8);
}

/**
 * Snap a span along one axis to whole device pixels under whatever zoom and screen scale are in
 * force (`scale`, `offset`: that axis of the current transform): returns { start, size, px } in
 * drawing units, where px is one device pixel. Lines drawn this way keep hard edges in the close-up.
 */
function snapSpan(scale, offset, start, size, minPixels) {
  const pixels = Math.max(minPixels, Math.round(size * scale));
  const first = Math.round(start * scale + offset - pixels / 2 + (size * scale) / 2);
  return { start: (first - offset) / scale, size: pixels / scale, px: 1 / scale };
}

/** A line across the sheet at world `x`, `width` metres wide, snapped to whole device pixels so it stays sharp. */
function drawLineAcross(ctx, camera, x, width, color) {
  const m = ctx.getTransform();
  const span = snapSpan(m.a, m.e, sx(camera, x) - (width * VIEW.scale) / 2, width * VIEW.scale, 2);
  const top = worldToScreenY(-SHEET.halfWidth);
  ctx.fillStyle = color;
  ctx.fillRect(span.start, top, span.size, SHEET.halfWidth * 2 * VIEW.scale);
  return { left: span.start, w: span.size, top, px: span.px };
}

/** The broad hog line: glowing crimson with darker edges and a lighter core. */
function drawHogLine(ctx, camera, x) {
  const h = SHEET.halfWidth * 2 * VIEW.scale;
  const glowX = sx(camera, x);
  const glow = ctx.createLinearGradient(glowX - 18, 0, glowX + 18, 0);
  glow.addColorStop(0, 'rgba(255,63,108,0)');
  glow.addColorStop(0.5, 'rgba(255,63,108,0.35)');
  glow.addColorStop(1, 'rgba(255,63,108,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(glowX - 18, worldToScreenY(-SHEET.halfWidth), 36, h);
  const { left, w, top, px } = drawLineAcross(ctx, camera, x, 0.1, ICE_COLORS.hog);
  ctx.fillStyle = ICE_COLORS.hogDark;
  ctx.fillRect(left, top, px, h);
  ctx.fillRect(left + w - px, top, px, h);
  ctx.fillStyle = 'rgba(255,170,170,0.35)';
  ctx.fillRect(left + Math.round(w / px / 2 - 1) * px, top, 2 * px, h);
}

function drawHacks(ctx, camera, x, facing) {
  const px = sx(camera, x);
  for (const side of [-1, 1]) {
    const y = worldToScreenY(side * 0.15);
    const left = px - (facing > 0 ? 15 : 0);
    ctx.fillStyle = 'rgba(10,16,34,0.25)';
    ctx.beginPath();
    ctx.roundRect(left + 1.5, y - 5, 15, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#1b1f2a';
    ctx.beginPath();
    ctx.roundRect(left, y - 6.5, 15, 13, 3);
    ctx.fill();
    const rubber = ctx.createLinearGradient(0, y - 4, 0, y + 4);
    rubber.addColorStop(0, '#4a5166');
    rubber.addColorStop(1, '#2c3142');
    ctx.fillStyle = rubber;
    ctx.fillRect(left + 2.5, y - 4, 10, 8);
  }
}

/** The Lantern Lake crest under centre ice: a lantern in a ring with the rink's name. */
function drawCentreCrest(ctx, camera) {
  const cx = sx(camera, (SHEET.nearHogX + SHEET.farHogX) / 2);
  if (cx < -400 || cx > 1680) return;
  const cy = worldToScreenY(0);
  const r = 1.5 * VIEW.scale;
  ctx.save();
  // Lit from below the black ice: screen-blended so it glows rather than greys the sheet.
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.5;
  ctx.shadowColor = ICE_COLORS.twelveLight;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = ICE_COLORS.twelveLight;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ICE_COLORS.rimTwelve;
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    northStar(ctx, cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6), i % 4 === 0 ? 7 : 3.5);
  }
  // Lantern body.
  ctx.fillStyle = '#f0a43a';
  ctx.beginPath();
  ctx.roundRect(cx - 22, cy - 34, 44, 56, 10);
  ctx.fill();
  ctx.fillStyle = ICE_COLORS.twelveLight;
  ctx.strokeStyle = ICE_COLORS.twelveLight;
  ctx.fillRect(cx - 28, cy - 42, 56, 10);
  ctx.fillRect(cx - 24, cy + 22, 48, 8);
  ctx.beginPath();
  ctx.arc(cx, cy - 48, 10, Math.PI, 0);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#fff4d0';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 6, 9, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = ICE_COLORS.rimTwelve;
  ctx.fillStyle = ICE_COLORS.rimTwelve;
  ctx.font = `bold 30px ${FONT.serif}`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '6px';
  ctx.fillText(RINK.name, cx, cy + r + 34);
  ctx.letterSpacing = '0px';
  ctx.font = `italic 18px ${FONT.serif}`;
  ctx.fillText(RINK.tagline, cx, cy - r - 14);
  ctx.restore();
}

/** The aurora overhead mirrored in the polished ice: broad soft bands of green and violet drifting along the sheet. */
function drawAuroraSheen(ctx, camera, left, right, top, height) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, height);
  ctx.clip();
  // On the black ice the sky's reflection is the brightest thing after the lanterns.
  ctx.globalCompositeOperation = 'screen';
  const bands = [
    ['61,255,176', 0.2, 9.5, 0.2],
    ['155,107,255', 0.2, 13, 2.1],
    ['47,208,224', 0.12, 7, 4.2],
  ];
  for (const [rgb, alpha, period, phase] of bands) {
    const base = -camera.x * VIEW.scale * 0.6;
    const span = period * VIEW.scale;
    const offset = ((base + phase * VIEW.scale) % span + span) % span;
    for (let x = offset - span; x < 1280 + span; x += span) {
      // Soft at both ends so no band shows an edge.
      const g = ctx.createLinearGradient(x, 0, x + span * 0.7, 0);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(0.5, `rgba(${rgb},${alpha})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x, top, span * 0.7, height);
    }
  }
  ctx.restore();
}

/** Paint the sheet (ice, houses, lines, hacks, boards) for the camera's view. */
export function drawIceSheet(ctx, camera) {
  if (!pebblePattern) pebblePattern = ctx.createPattern(makePebbleTile(), 'repeat');
  const left = sx(camera, 0);
  const right = sx(camera, SHEET.length);
  const top = worldToScreenY(-SHEET.halfWidth);
  const bottom = worldToScreenY(SHEET.halfWidth);
  const height = bottom - top;

  const across = ctx.createLinearGradient(0, top, 0, bottom);
  across.addColorStop(0, ICE_COLORS.iceEdge);
  across.addColorStop(0.16, ICE_COLORS.ice);
  across.addColorStop(0.5, ICE_COLORS.iceMid);
  across.addColorStop(0.84, ICE_COLORS.ice);
  across.addColorStop(1, ICE_COLORS.iceEdge);
  ctx.fillStyle = across;
  ctx.fillRect(left, top, right - left, height);

  drawCentreCrest(ctx, camera);
  drawHouse(ctx, camera, SHEET.nearTeeX);
  drawHouse(ctx, camera, SHEET.farTeeX);

  // Centre line from hack to hack, tee and back lines, and the broad hog lines.
  ctx.fillStyle = ICE_COLORS.line;
  const m = ctx.getTransform();
  const centre = snapSpan(m.d, m.f, worldToScreenY(0) - 1, 2, 2);
  ctx.fillRect(sx(camera, SHEET.hackX), centre.start, (SHEET.farHackX - SHEET.hackX) * VIEW.scale, centre.size);
  for (const x of [SHEET.nearTeeX, SHEET.farTeeX, SHEET.nearBackX, SHEET.farBackX]) drawLineAcross(ctx, camera, x, 0.018, ICE_COLORS.line);
  drawHogLine(ctx, camera, SHEET.nearHogX);
  drawHogLine(ctx, camera, SHEET.farHogX);
  drawLineAcross(ctx, camera, SHEET.hackX, 0.012, 'rgba(169,220,255,0.35)');
  drawLineAcross(ctx, camera, SHEET.farHackX, 0.012, 'rgba(169,220,255,0.35)');
  drawHacks(ctx, camera, SHEET.hackX, 1);
  drawHacks(ctx, camera, SHEET.farHackX, -1);

  drawAuroraSheen(ctx, camera, left, right, top, height);

  // Pebble over everything painted, anchored to the ice so it slides with the camera: on the
  // black ice its droplets read as frost glinting like stars.
  pebblePattern.setTransform(new DOMMatrix().translate(left % TILE, top).scale(1 / TILE_DETAIL));
  ctx.fillStyle = pebblePattern;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(left, top, right - left, height);
  ctx.globalAlpha = 1;

  // The boards throw a soft shadow a hand's width onto the ice.
  for (const [edge, dir] of [
    [top, 1],
    [bottom, -1],
  ]) {
    const shade = ctx.createLinearGradient(0, edge, 0, edge + dir * 18);
    shade.addColorStop(0, 'rgba(14,24,56,0.32)');
    shade.addColorStop(1, 'rgba(14,24,56,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(left, dir > 0 ? edge : edge - 18, right - left, 18);
  }

  // Side boards and backboards.
  ctx.fillStyle = ICE_COLORS.board;
  ctx.fillRect(left - 8, top - 7, right - left + 16, 7);
  ctx.fillRect(left - 8, bottom, right - left + 16, 7);
  ctx.fillStyle = 'rgba(170,200,240,0.45)';
  ctx.fillRect(left - 8, top - 2, right - left + 16, 1);
  ctx.fillRect(left - 8, bottom + 1, right - left + 16, 1);
  ctx.fillStyle = 'rgba(255,200,120,0.25)';
  ctx.fillRect(left - 8, top - 7, right - left + 16, 1);
  ctx.fillRect(left - 8, bottom + 6, right - left + 16, 1);
  ctx.fillStyle = '#3b2a1e';
  ctx.fillRect(left - 10, top - 7, 10, height + 14);
  ctx.fillRect(right, top - 7, 10, height + 14);
}
