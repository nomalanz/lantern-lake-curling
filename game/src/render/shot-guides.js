// The guides painted over the ice: the curling path the called shot would take (and the stone it
// would strike or the spot it would rest), the skip's line to the broom, the sweep forecast while
// a stone runs (where it stops if left alone, where it goes if swept all the way, and the band
// between that sweeping can reach), the trail each stone of the end has left with its swept
// stretches polished to a shine, the counting stones numbered, the skip's shouted calls, the
// sweepers' read on the weight and line, the stone's speed in the wide view, and the verdict
// (weight and line, in metres) when it stops.
import { RELEASE_POINT, SHEET, STONE_RADIUS } from '../core/sheet-geometry.js';
import { TILT_COS, VIEW, projectPoint, traceIceQuad, traceWorldCircle, worldToScreen } from '../game/rink-camera.js';
import { TEAMS } from '../game/team-identity.js';
import { drawPortrait, sweeperPositions } from './curler-figures.js';
import { FONT, UI, drawLanternGlyph, font, haloText, pill, textWidth } from './ui-kit.js';

const R = STONE_RADIUS * VIEW.scale;
const CHIP_FILL = 'rgba(8,14,34,0.84)';

function tracePath(ctx, camera, points) {
  ctx.beginPath();
  points.forEach((p, i) => {
    const q = worldToScreen(camera, p.x, p.y, 0);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
}

/** A small arrowhead at screen (x, y) pointing along `angle`. */
function chevron(ctx, x, y, angle, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.6, -size);
  ctx.lineTo(size * 0.5, 0);
  ctx.lineTo(-size * 0.6, size);
  ctx.strokeStyle = 'rgba(8,14,34,0.6)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

/** The skip's broom target laid flat on the tilted ice plane: ring, sight ticks and centre dot. */
function drawBroomReticle(ctx, camera, wx, wy, color, time) {
  const breathe = 1 + 0.06 * Math.sin(time * 3);
  const c = projectPoint(camera, wx, wy, 0);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [stroke, width] of [
    ['rgba(8,14,34,0.55)', 5],
    [color, 2.2],
  ]) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    traceWorldCircle(ctx, camera, wx, wy, 0.145 * breathe, 0, 32);
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const a = projectPoint(camera, wx + dx * 0.09, wy + dy * 0.09, 0);
      const b = projectPoint(camera, wx + dx * 0.23, wy + dy * 0.23, 0);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Clip what follows to the projected ice surface, so guides never run out over the boards. */
function clipToIce(ctx, camera) {
  ctx.beginPath();
  traceIceQuad(ctx, camera);
  ctx.clip();
}

/** `#rrggbb` as an rgba() string at `alpha`. */
function withAlpha(hex, alpha) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** A left-to-right fade from `from` alpha at the screen's edge to `to` alpha at `endX`, in one colour. */
function fadeIn(ctx, hex, from, to, endX) {
  const g = ctx.createLinearGradient(0, 0, Math.max(80, endX), 0);
  g.addColorStop(0, withAlpha(hex, from));
  g.addColorStop(1, withAlpha(hex, to));
  return g;
}

/** The called shot's predicted path, its rest ghost or first contact, and the skip's line. */
export function drawAimPreview(ctx, camera, preview, aim, team, time) {
  if (!preview) return;
  const colors = TEAMS[team];
  const end = preview.contact ? preview.contact.stone : preview.rest ?? aim.broom;
  const endP = worldToScreen(camera, end.x, end.y, 0);
  const broomP = worldToScreen(camera, aim.broom.x, aim.broom.y, 0);
  const relP = worldToScreen(camera, RELEASE_POINT.x, RELEASE_POINT.y, 0);
  const zoom = camera.zoom;
  ctx.save();
  clipToIce(ctx, camera);
  // Skip's line: straight from the release toward the broom, rising out of the distance.
  ctx.setLineDash([6 * zoom, 8 * zoom]);
  ctx.strokeStyle = fadeIn(ctx, '#ffffff', 0.08, 0.6, broomP.x);
  ctx.lineWidth = 1.5 * zoom;
  ctx.beginPath();
  ctx.moveTo(relP.x, relP.y);
  ctx.lineTo(broomP.x, broomP.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // The path gathers strength toward where the stone will finish.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  tracePath(ctx, camera, preview.points);
  ctx.strokeStyle = fadeIn(ctx, '#0a1432', 0.05, 0.32, endP.x);
  ctx.lineWidth = 8 * zoom;
  ctx.stroke();
  ctx.strokeStyle = fadeIn(ctx, colors.handle, 0.15, 0.7, endP.x);
  ctx.lineWidth = 2 * zoom;
  ctx.stroke();
  // Beads travelling along the line, in the direction the stone will go.
  ctx.setLineDash([0.1, 12 * zoom]);
  ctx.lineDashOffset = -time * 30 * zoom;
  ctx.strokeStyle = fadeIn(ctx, colors.handleLight, 0.25, 1, endP.x);
  ctx.lineWidth = 5.5 * zoom;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Chevrons along the curling end of the path show which way it bends.
  const points = preview.points;
  if (points.length > 8) {
    for (const share of [0.62, 0.78, 0.92]) {
      const i = Math.min(points.length - 2, Math.floor(points.length * share));
      const a = worldToScreen(camera, points[i].x, points[i].y, 0);
      const b = worldToScreen(camera, points[i + 1].x, points[i + 1].y, 0);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      if (a.x > 0 && a.x < 1280) chevron(ctx, a.x, a.y, angle, 5 * zoom, colors.handle);
    }
  }

  if (preview.contact) {
    const st = preview.contact.stone;
    const pulse = 1 + 0.12 * Math.sin(time * 8);
    ctx.strokeStyle = 'rgba(8,14,34,0.5)';
    ctx.lineWidth = 5 * zoom;
    ctx.beginPath();
    traceWorldCircle(ctx, camera, st.x, st.y, (STONE_RADIUS + 0.06) * pulse, 0, 36);
    ctx.stroke();
    ctx.strokeStyle = '#fff3a8';
    ctx.lineWidth = 2.5 * zoom;
    ctx.stroke();
  } else if (preview.rest) {
    const inPlay = preview.stayedInPlay;
    ctx.fillStyle = inPlay ? `${colors.handle}66` : 'rgba(255,90,90,0.3)';
    ctx.strokeStyle = inPlay ? colors.handleLight : '#ff6b6b';
    ctx.lineWidth = 2.5 * zoom;
    ctx.setLineDash([4 * zoom, 4 * zoom]);
    ctx.lineDashOffset = -time * 8 * zoom;
    ctx.beginPath();
    traceWorldCircle(ctx, camera, preview.rest.x, preview.rest.y, STONE_RADIUS, 0, 36);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(8,14,34,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    traceWorldCircle(ctx, camera, preview.rest.x, preview.rest.y, STONE_RADIUS + 0.02, 0, 36);
    ctx.stroke();
  }
  drawBroomReticle(ctx, camera, aim.broom.x, aim.broom.y, colors.handle, time);
}

/**
 * The preview's chip (CONTACT, UNSWEPT REST or OUT OF PLAY), painted above the stones: below the
 * mark, or above, right or left of it, whichever spot is clear of every stone in play.
 */
export function drawAimPreviewLabels(ctx, camera, preview, stones) {
  if (!preview || (!preview.contact && !preview.rest)) return;
  const at = preview.contact ? preview.contact.stone : preview.rest;
  const text = preview.contact ? 'CONTACT' : preview.stayedInPlay ? 'UNSWEPT REST' : 'OUT OF PLAY';
  const color = preview.contact ? '#fff3a8' : preview.stayedInPlay ? '#ffffff' : '#ff9b9b';
  const p = projectPoint(camera, at.x, at.y, 0.08);
  const r = STONE_RADIUS * p.scale;
  const halfW = 48;
  const halfH = 11;
  const spots = [
    [p.x, p.y + r * TILT_COS + 22],
    [p.x, p.y - r - 22],
    [p.x + r + halfW + 8, p.y],
    [p.x - r - halfW - 8, p.y],
  ];
  const clear = ([cx, cy]) =>
    stones.every((stone) => {
      if (!stone.inPlay || stone === at) return true;
      const sp = projectPoint(camera, stone.x, stone.y, 0.08);
      const nx = Math.max(cx - halfW, Math.min(sp.x, cx + halfW));
      const ny = Math.max(cy - halfH, Math.min(sp.y, cy + halfH));
      return Math.hypot(sp.x - nx, sp.y - ny) > r + 9;
    });
  const [lx, ly] = spots.find(clear) ?? spots[preview.contact ? 1 : 0];
  pill(ctx, text, lx, ly, { size: preview.contact ? 11 : 10, color, fill: CHIP_FILL, spacing: 1 });
}

/** While a stone runs: the unswept and fully-swept futures and the band between them. */
export function drawSweepForecast(ctx, camera, guide, team) {
  if (!guide) return;
  const held = guide.unswept.points;
  const swept = guide.swept.points;
  const zoom = camera.zoom;
  ctx.save();
  clipToIce(ctx, camera);
  // Band of reachable lines: out along one future, back along the other.
  ctx.beginPath();
  held.forEach((p, i) => {
    const q = worldToScreen(camera, p.x, p.y, 0);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  for (let i = swept.length - 1; i >= 0; i -= 1) {
    const q = worldToScreen(camera, swept[i].x, swept[i].y, 0);
    ctx.lineTo(q.x, q.y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,200,80,0.3)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,140,30,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineWidth = 6 * zoom;
  ctx.strokeStyle = 'rgba(10,20,50,0.18)';
  tracePath(ctx, camera, held);
  ctx.stroke();
  tracePath(ctx, camera, swept);
  ctx.stroke();
  ctx.setLineDash([3 * zoom, 7 * zoom]);
  ctx.lineWidth = 3 * zoom;
  tracePath(ctx, camera, held);
  ctx.strokeStyle = '#a8dcff';
  ctx.stroke();
  tracePath(ctx, camera, swept);
  ctx.strokeStyle = TEAMS[team].handle;
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [rest, color] of [
    [guide.unswept.rest, '#a8dcff'],
    [guide.swept.rest, TEAMS[team].handle],
  ]) {
    ctx.fillStyle = 'rgba(8,14,34,0.18)';
    ctx.beginPath();
    traceWorldCircle(ctx, camera, rest.x, rest.y, STONE_RADIUS * 0.85, 0, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,34,0.5)';
    ctx.lineWidth = 4.5 * zoom;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2 * zoom;
    ctx.stroke();
  }
  ctx.restore();
}

/** WHOA and HURRY over the two forecast rests, painted above the stones so they stay readable. */
export function drawSweepForecastLabels(ctx, camera, guide, team) {
  if (!guide) return;
  const held = projectPoint(camera, guide.unswept.rest.x, guide.unswept.rest.y, 0.08);
  const swept = projectPoint(camera, guide.swept.rest.x, guide.swept.rest.y, 0.08);
  const showHeld = held.x >= 0 && held.x <= 1280;
  const showSwept = swept.x >= 0 && swept.x <= 1280;
  if (!showHeld && !showSwept) return;
  const rHeld = STONE_RADIUS * held.scale;
  const rSwept = STONE_RADIUS * swept.scale;
  const whoaW = textWidth(ctx, 'WHOA', 11, 'bold', 1.2) + 18;
  const hurryW = textWidth(ctx, 'HURRY', 11, 'bold', 1.2) + 18;
  let hx = Math.min(1268 - whoaW / 2, Math.max(12 + whoaW / 2, held.x));
  const hy = Math.max(VIEW.top + 18, held.y - rHeld - 16);
  let px = Math.min(1268 - hurryW / 2, Math.max(12 + hurryW / 2, swept.x));
  const py = Math.max(VIEW.top + 18, swept.y - rSwept - 16);
  if (showHeld && showSwept) {
    const minSep = (whoaW + hurryW) / 2 + 8;
    if (Math.abs(px - hx) < minSep && Math.abs(py - hy) < 24) {
      const dir = px >= hx ? 1 : -1;
      px = hx + dir * minSep;
      if (px > 1268 - hurryW / 2 || px < 12 + hurryW / 2) {
        px = Math.min(1268 - hurryW / 2, Math.max(12 + hurryW / 2, px));
        hx = px - dir * minSep;
      }
    }
  }
  if (showHeld) pill(ctx, 'WHOA', hx, hy, { size: 11, color: '#bfe6ff', fill: CHIP_FILL, border: 'rgba(168,220,255,0.65)', spacing: 1.2 });
  if (showSwept) pill(ctx, 'HURRY', px, py, { size: 11, color: TEAMS[team].text, fill: CHIP_FILL, border: `${TEAMS[team].handle}bb`, spacing: 1.2 });
}

/** Contiguous swept runs of the current trail as one path, so overlapping joints do not bead. */
function traceSweptRuns(ctx, camera, trail) {
  ctx.beginPath();
  let open = false;
  for (let i = 1; i < trail.length; i += 1) {
    if (!trail[i].swept) {
      open = false;
      continue;
    }
    if (!open) {
      const a = worldToScreen(camera, trail[i - 1].x, trail[i - 1].y, 0);
      ctx.moveTo(a.x, a.y);
    }
    const b = worldToScreen(camera, trail[i].x, trail[i].y, 0);
    ctx.lineTo(b.x, b.y);
    open = true;
  }
}

/** Trails of this end's stones: faint for earlier throws, bright with polished swept stretches for the current one. */
export function drawStoneTrails(ctx, camera, endTrails, current, currentTeam) {
  const zoom = camera.zoom;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  endTrails.slice(-5).forEach((trail, i, recent) => {
    if (trail.points.length < 2) return;
    tracePath(ctx, camera, trail.points);
    ctx.strokeStyle = TEAMS[trail.team].handle;
    ctx.globalAlpha = 0.08 + (0.16 * (i + 1)) / recent.length;
    ctx.lineWidth = 1.5 * zoom;
    ctx.stroke();
  });
  if (current.length > 1) {
    // Swept stretches: polished glassy blue lane lying flat on the tilted ice.
    ctx.globalAlpha = 1;
    const mid = projectPoint(camera, current[Math.floor(current.length / 2)].x, current[Math.floor(current.length / 2)].y, 0);
    const s = mid.scale;
    traceSweptRuns(ctx, camera, current);
    ctx.strokeStyle = 'rgba(80,170,235,0.18)';
    ctx.lineWidth = 0.52 * s * TILT_COS;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(55,140,215,0.32)';
    ctx.lineWidth = 0.34 * s * TILT_COS;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200,240,255,0.58)';
    ctx.lineWidth = 0.13 * s * TILT_COS;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2 * zoom;
    ctx.stroke();
    // Glints on the polish.
    ctx.fillStyle = '#ffffff';
    for (let i = 2; i < current.length; i += 3) {
      if (!current[i].swept) continue;
      const h = Math.sin(i * 12.9898) * 43758.5453;
      const off = (h - Math.floor(h) - 0.5) * 0.24;
      const p = projectPoint(camera, current[i].x, current[i].y + off, 0);
      ctx.globalAlpha = 0.8;
      const g = zoom;
      ctx.fillRect(p.x - 0.75 * g, p.y - 2.5 * g, 1.5 * g, 5 * g);
      ctx.fillRect(p.x - 2.5 * g, p.y - 0.75 * g, 5 * g, 1.5 * g);
    }
    // The stone's own line, fading toward the hack.
    const chunk = 24;
    for (let start = 0; start < current.length - 1; start += chunk) {
      const piece = current.slice(start, Math.min(current.length, start + chunk + 1));
      const share = Math.min(1, (start + chunk) / current.length);
      tracePath(ctx, camera, piece);
      ctx.globalAlpha = 0.25 + 0.3 * share;
      ctx.strokeStyle = 'rgba(10,20,50,1)';
      ctx.lineWidth = 4.5 * zoom;
      ctx.stroke();
      ctx.globalAlpha = 0.35 + 0.6 * share;
      ctx.strokeStyle = TEAMS[currentTeam].handle;
      ctx.lineWidth = 2.6 * zoom;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Flat rings drawn under the stones showing which ones would score if the end stopped now. */
export function drawCountingRings(ctx, camera, counting, team, time) {
  if (team < 0) return;
  counting.forEach((stone, i) => {
    ctx.globalAlpha = 0.8 + 0.2 * Math.sin(time * 4 + i);
    ctx.strokeStyle = 'rgba(8,14,34,0.45)';
    ctx.lineWidth = 4.5 * camera.zoom;
    ctx.beginPath();
    traceWorldCircle(ctx, camera, stone.x, stone.y, STONE_RADIUS + 0.055, 0, 36);
    ctx.stroke();
    ctx.strokeStyle = TEAMS[team].text;
    ctx.lineWidth = 2 * camera.zoom;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
}

/** Crisp screen-space numbering badges placed on the upper-right shoulder of each counting stone. */
export function drawCountingMarks(ctx, camera, counting, team) {
  if (team < 0) return;
  counting.forEach((stone, i) => {
    const p = projectPoint(camera, stone.x, stone.y, 0.16);
    const r = STONE_RADIUS * p.scale;
    const bx = p.x + r + 2;
    const by = p.y - r * TILT_COS - 2;
    ctx.fillStyle = TEAMS[team].handleDark;
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = TEAMS[team].handleLight;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = font(11);
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), bx, by + 4);
  });
}

/**
 * The call plate in the top corner of the ice: the shot being played in big type in the thrower's
 * colour (COME-AROUND, TAKEOUT, FREEZE...), the full call beside it, and under that the opponent's
 * AI skip and level when playing the computer. `caller` names the curler holding the broom, and
 * `portrait` (that curler's look) puts their face in a medallion at the plate's left end.
 * `grow` springs it in when a new call is made.
 */
export function drawShotCallPlate(ctx, call, team, opponentNote, grow = 1, caller = '', portrait = null, tour = null) {
  if (!call) return;
  const colors = TEAMS[team];
  const pad = portrait ? 66 : 0;
  const tourPad = tour ? 78 : 0;
  const x = 14;
  const top = 121;
  const h = 54;
  const who = (caller || colors.name).toUpperCase();
  const prefix = call.called ? `${who} ${caller ? 'CALLS' : 'CALL'}` : `${colors.name.toUpperCase()} WEIGHT`;
  const tagWidth = textWidth(ctx, call.tag, 27, '800', 1.2);
  const prefixWidth = textWidth(ctx, prefix, 11, 'bold', 2);
  const labelWidth = textWidth(ctx, call.label, 16, 'bold');
  const noteWidth = opponentNote ? textWidth(ctx, opponentNote, 11, 'bold', 1.4) : 0;
  const left = Math.max(tagWidth, prefixWidth);
  const w = pad + 20 + left + 26 + Math.max(labelWidth, noteWidth) + 20 + tourPad;
  ctx.save();
  ctx.translate(x, top + h / 2);
  ctx.scale(grow, grow);
  ctx.translate(-x, -(top + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  const fill = ctx.createLinearGradient(x, 0, x + w, 0);
  fill.addColorStop(0, `${colors.handleDark}f2`);
  fill.addColorStop(0.42, 'rgba(8,14,34,0.94)');
  fill.addColorStop(1, 'rgba(8,14,34,0.9)');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, top, w, h, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = colors.handle;
  ctx.beginPath();
  ctx.roundRect(x, top, 7, h, [12, 0, 0, 12]);
  ctx.fill();
  ctx.strokeStyle = colors.handle;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 0.75, top + 0.75, w - 1.5, h - 1.5, 12);
  ctx.stroke();
  if (portrait) drawPortrait(ctx, team, portrait, x + 36, top + h / 2, 34);
  const tx = x + pad;
  haloText(ctx, prefix, tx + 20, top + 17, { size: 11, weight: 'bold', color: colors.handleLight, haloWidth: 0, spacing: 2 });
  ctx.save();
  ctx.shadowColor = `${colors.handle}aa`;
  ctx.shadowBlur = 12;
  haloText(ctx, call.tag, tx + 19, top + 44, { size: 27, weight: '800', color: colors.text, haloWidth: 0, spacing: 1.2 });
  ctx.restore();
  const lx = tx + 20 + left + 13;
  ctx.fillStyle = 'rgba(150,180,240,0.32)';
  ctx.fillRect(lx, top + 10, 1, h - 20);
  const labelY = opponentNote ? top + 25 : top + 33;
  haloText(ctx, call.label, lx + 13, labelY, { size: 16, weight: 'bold', color: UI.text, haloWidth: 0 });
  if (opponentNote) haloText(ctx, opponentNote, lx + 13, top + 43, { size: 11, weight: 'bold', color: '#9fb0d6', haloWidth: 0, spacing: 1.4 });
  if (tour) {
    const tx0 = x + w - tourPad + 6;
    ctx.fillStyle = 'rgba(150,180,240,0.28)';
    ctx.fillRect(tx0 - 6, top + 11, 1, h - 22);
    for (let i = 0; i < 3; i += 1) {
      const won = tour.wins[i];
      const current = i === tour.night;
      ctx.save();
      ctx.globalAlpha = won ? 1 : current ? 0.85 : 0.3;
      drawLanternGlyph(ctx, tx0 + 12 + i * 22, top + h / 2, 26, { glow: won ? 0.95 : current ? 0.35 : 0 });
      ctx.restore();
    }
  }
  ctx.restore();
}

/** The skip's shout over the running stone: HURRY HARD!, SWEEP!, WHOA! */
export function drawCallout(ctx, camera, callout, stone, clock) {
  if (!callout || !stone) return;
  const age = clock - callout.time;
  if (age > 1.5) return;
  // Up and behind the stone's top cap, clear of the sweepers standing upright beside it.
  const p = projectPoint(camera, stone.x, stone.y, 0.24);
  const y = Math.max(VIEW.top + 34, p.y - STONE_RADIUS * p.scale - 28 - age * 8);
  const colors = TEAMS[callout.team];
  const pop = age < 0.12 ? 0.86 + (age / 0.12) * 0.14 : 1;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1.5 - age) * 2);
  ctx.font = font(22, 'italic 800', FONT.sans);
  const width = ctx.measureText(callout.text).width + 28;
  const right = p.x - 14;
  const x = right - width / 2;
  ctx.translate(x, y - 7);
  ctx.scale(pop, pop);
  ctx.translate(-x, -(y - 7));
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = 'rgba(10,16,38,0.92)';
  ctx.beginPath();
  ctx.roundRect(right - width, y - 25, width, 36, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.beginPath();
  ctx.moveTo(right - 28, y + 10);
  ctx.lineTo(right - 4, y + 24);
  ctx.lineTo(right - 12, y + 10);
  ctx.fill();
  ctx.strokeStyle = colors.handle;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(right - width + 0.75, y - 24.25, width - 1.5, 34.5, 11);
  ctx.stroke();
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.fillText(callout.text, x, y);
  ctx.restore();
}

const PLAY_BOTTOM = 630;
/** Sweepers' calls by tone: icy for "off", amber for line, aurora green for good; light takes the club colour. */
const CALL_TONES = { heavy: '#9fdcff', line: '#ffd36b', good: '#7dffc4' };
const GRADE_COLORS = { good: '#7dffc4', close: '#ffd36b', off: '#ff8a9a' };

/**
 * A sweeper's call (from sweep-talk) in a bubble under whichever sweeper walks lower on screen:
 * their name, then the call ("LIGHT · BRUSH!"). It pops in when the call changes and fades.
 */
export function drawSweeperCall(ctx, camera, call, stone, sweepLevel, clock) {
  if (!call || !stone || !stone.moving) return;
  const age = clock - call.time;
  if (age > 2.5) return;
  const bodies = sweeperPositions(stone, sweepLevel, clock).map(({ body }) => worldToScreen(camera, body.x, body.y, 0));
  const lower = bodies[0].y > bodies[1].y ? bodies[0] : bodies[1];
  const colors = TEAMS[call.team];
  const tone = CALL_TONES[call.tone] ?? colors.text;
  const who = call.who.toUpperCase();
  const nameWidth = textWidth(ctx, who, 10, 'bold', 1.6);
  const callWidth = textWidth(ctx, call.text, 17, 'italic 800');
  const w = nameWidth + callWidth + 34;
  const h = 32;
  const cx = Math.min(1268 - w / 2, Math.max(12 + w / 2, lower.x));
  // Standing curlers rise upward from their boots, so the bubble tucks neatly just below their feet.
  const top = Math.min(PLAY_BOTTOM - h, lower.y + 18 * camera.zoom);
  const pop = age < 0.12 ? 0.86 + (age / 0.12) * 0.14 : 1;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (2.5 - age) * 2.5);
  ctx.translate(cx, top + h / 2);
  ctx.scale(pop, pop);
  ctx.translate(-cx, -(top + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = 'rgba(8,14,34,0.93)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, top, w, h, 10);
  ctx.fill();
  const tail = Math.min(cx + w / 2 - 18, Math.max(cx - w / 2 + 18, lower.x));
  ctx.beginPath();
  ctx.moveTo(tail - 8, top + 1);
  ctx.lineTo(tail, top - 9);
  ctx.lineTo(tail + 8, top + 1);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = tone;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2 + 0.75, top + 0.75, w - 1.5, h - 1.5, 9);
  ctx.stroke();
  const left = cx - w / 2 + 12;
  haloText(ctx, who, left, top + 20, { size: 10, weight: 'bold', color: colors.handleLight, haloWidth: 0, spacing: 1.6 });
  ctx.fillStyle = 'rgba(150,180,240,0.32)';
  ctx.fillRect(left + nameWidth + 7, top + 8, 1, h - 16);
  haloText(ctx, call.text, left + nameWidth + 15, top + 22, { size: 17, weight: 'italic 800', color: tone, haloWidth: 0 });
  ctx.restore();
}

/** The running stone's speed, broadcast style, on its trail just behind it (wide view only). */
export function drawSpeedTag(ctx, camera, stone) {
  if (!stone || !stone.moving || !stone.inPlay || camera.zoom > 1.15) return;
  const p = projectPoint(camera, stone.x, stone.y, 0.06);
  const speed = `${Math.hypot(stone.vx, stone.vy).toFixed(2)} m/s`;
  const r = STONE_RADIUS * p.scale;
  const tx = Math.max(60, p.x - r - 60);
  const ty = Math.min(PLAY_BOTTOM - 12, p.y + r * TILT_COS + 22);
  ctx.save();
  const labelWidth = textWidth(ctx, 'SPEED', 9, 'bold', 1.4);
  const valueWidth = textWidth(ctx, speed, 14, '800');
  const w = labelWidth + valueWidth + 26;
  ctx.fillStyle = 'rgba(8,14,34,0.88)';
  ctx.beginPath();
  ctx.roundRect(tx - w / 2, ty - 12, w, 24, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,220,255,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  haloText(ctx, 'SPEED', tx - w / 2 + 10, ty + 4, { size: 9, weight: 'bold', color: '#9fb0d6', haloWidth: 0, spacing: 1.4 });
  haloText(ctx, speed, tx - w / 2 + 16 + labelWidth, ty + 5, { size: 14, weight: '800', color: '#e6f6ff', haloWidth: 0 });
  ctx.restore();
}

/**
 * The verdict once a stone stops (from sweep-talk): cells of WEIGHT / LINE (or HIT / RESULT)
 * beside the stone, each graded green, amber or rose. It stays a few seconds, into the next call.
 */
export function drawThrowVerdict(ctx, camera, verdict, stones, clock) {
  if (!verdict) return;
  const stone = stones.find((s) => s.id === verdict.stoneId);
  const age = clock - verdict.time;
  if (!stone || !stone.inPlay || age > 3.4) return;
  const p = projectPoint(camera, stone.x, stone.y, 0.08);
  const r = STONE_RADIUS * p.scale;
  const cells = verdict.cells.map((cell) => ({ ...cell, w: Math.max(textWidth(ctx, cell.label, 9, 'bold', 1.6), textWidth(ctx, cell.text, 15, '800')) + 22 }));
  const w = cells.reduce((sum, cell) => sum + cell.w, 0);
  const h = 40;
  const below = p.y + r * TILT_COS + 18;
  const top = below + h <= PLAY_BOTTOM ? below : p.y - r - 22 - h;
  const left = Math.min(1268 - w, Math.max(12, p.x - w / 2));
  const pop = age < 0.15 ? 0.85 + (age / 0.15) * 0.15 : 1;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (3.4 - age) * 2);
  ctx.translate(left + w / 2, top + h / 2);
  ctx.scale(pop, pop);
  ctx.translate(-(left + w / 2), -(top + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = 'rgba(8,14,34,0.93)';
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 10);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = TEAMS[verdict.team].handle;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(left + 0.75, top + 0.75, w - 1.5, h - 1.5, 9);
  ctx.stroke();
  let cx = left;
  cells.forEach((cell, i) => {
    if (i > 0) {
      ctx.fillStyle = 'rgba(150,180,240,0.3)';
      ctx.fillRect(cx, top + 8, 1, h - 16);
    }
    haloText(ctx, cell.label, cx + cell.w / 2, top + 15, { size: 9, weight: 'bold', color: '#9fb0d6', align: 'center', haloWidth: 0, spacing: 1.6 });
    haloText(ctx, cell.text, cx + cell.w / 2, top + 32, { size: 15, weight: '800', color: GRADE_COLORS[cell.grade], align: 'center', haloWidth: 0 });
    cx += cell.w;
  });
  ctx.restore();
}
