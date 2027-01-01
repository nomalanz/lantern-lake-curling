// Rules made visible on the ice. Early in an end the free guard zone (between the far hog line and
// the house) is tinted, with the five-rock rule's countdown beside it; in a skills challenge each
// ring carries the points a stone touching it scores.
import { PROTECTED_THROWS } from '../core/match-rules.js';
import { HOUSE, SHEET } from '../core/sheet-geometry.js';
import { PHASE } from '../game/match-session.js';
import { projectPoint, traceIceQuad, traceWorldCircle, worldToScreen } from '../game/rink-camera.js';
import { RING_POINTS } from '../game/skills-drills.js';
import { haloText, pill } from './ui-kit.js';

function guardZoneOpen(state) {
  return !state.drill && state.match.throwIndex < PROTECTED_THROWS && (state.phase === PHASE.AIM || state.phase === PHASE.DELIVER || state.phase === PHASE.RUN);
}

/** The free guard zone tinted on the tilted sheet: hog line to tee line, the house left clear. */
export function drawGuardZone(ctx, camera, state, time) {
  if (!guardZoneOpen(state)) return;
  const x0 = SHEET.farHogX;
  const x1 = SHEET.farTeeX;
  const hw = SHEET.halfWidth;
  const p0 = projectPoint(camera, x0, 0, 0);
  const p1 = projectPoint(camera, x1, 0, 0);
  ctx.save();
  ctx.beginPath();
  traceIceQuad(ctx, camera, x0, x1, -hw, hw);
  traceWorldCircle(ctx, camera, x1, 0, HOUSE.twelveFoot, 0, 64, true);
  const zone = ctx.createLinearGradient(p0.x, 0, p1.x, 0);
  const glow = 0.2 + 0.04 * Math.sin(time * 2);
  zone.addColorStop(0, `rgba(40,190,180,${glow})`);
  zone.addColorStop(1, 'rgba(40,190,180,0.07)');
  ctx.fillStyle = zone;
  ctx.fill('evenodd');
  // Diagonal hatching across the zone projected in world metres.
  ctx.clip('evenodd');
  ctx.strokeStyle = 'rgba(30,160,150,0.18)';
  ctx.lineWidth = 3 * camera.zoom;
  ctx.beginPath();
  for (let wx = x0 - hw * 2; wx < x1 + 0.5; wx += 0.28) {
    const a = worldToScreen(camera, wx, hw, 0);
    const b = worldToScreen(camera, wx + hw * 2, -hw, 0);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(20,150,140,0.75)';
  ctx.setLineDash([10 * camera.zoom, 8 * camera.zoom]);
  ctx.lineWidth = 2.5 * camera.zoom;
  const hTop = worldToScreen(camera, x0, -hw, 0);
  const hBot = worldToScreen(camera, x0, hw, 0);
  ctx.beginPath();
  ctx.moveTo(hTop.x, hTop.y);
  ctx.lineTo(hBot.x, hBot.y);
  ctx.stroke();
  ctx.restore();
}

/** The zone's label at screen size: the rule and how many protected stones are left. */
export function drawGuardZoneLabel(ctx, camera, state) {
  if (!guardZoneOpen(state)) return;
  const left = PROTECTED_THROWS - state.match.throwIndex;
  // Low in the zone, clear of the call plate above and the control panel below.
  const at = worldToScreen(camera, SHEET.farHogX + 0.3, 1.55);
  pill(ctx, `FREE GUARD ZONE · 5-ROCK RULE · ${left} protected stone${left === 1 ? '' : 's'} left`, Math.max(14, at.x), Math.min(612, at.y), { size: 12, color: '#bff7f0', fill: 'rgba(6,30,40,0.88)', border: 'rgba(120,235,225,0.8)', align: 'left', spacing: 1, height: 24 });
}

/** In a skills challenge, the points each ring is worth, in badges along the back of the house. */
export function drawRingPoints(ctx, camera, state) {
  if (!state.drill || state.drill.key === 'takeout' || state.phase === PHASE.MATCH_OVER) return;
  const radii = [0, ...RING_POINTS.map((ring) => ring.radius)];
  RING_POINTS.forEach((ring, i) => {
    const mid = i === 0 ? 0 : (radii[i] + radii[i + 1]) / 2;
    const d = i === 0 ? 0 : mid;
    const at = worldToScreen(camera, SHEET.farTeeX + d * 0.71, -d * 0.71);
    const size = i === 0 ? 13 : 15;
    if (i === 0) {
      haloText(ctx, String(ring.points), at.x, at.y + 5, { size, weight: '800', color: '#fff6d8', align: 'center', haloWidth: 3 });
      return;
    }
    pill(ctx, String(ring.points), at.x, at.y, { size, weight: '800', color: '#2a1704', fill: 'rgba(255,214,110,0.92)', border: '#fff0c2', align: 'center', height: 22, padX: 7 });
  });
}
