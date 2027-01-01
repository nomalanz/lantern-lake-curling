// The whole sheet in miniature in the top bar: both houses, the hog lines, every stone in play,
// and a lit frame showing which stretch of ice the main view is looking at (narrower close up).
import { HOUSE, SHEET } from '../core/sheet-geometry.js';
import { SCREEN, VIEW, screenToWorld } from '../game/rink-camera.js';
import { TEAMS } from '../game/team-identity.js';
import { ICE_COLORS } from './ice-sheet.js';

const MAP = { x: 806, y: 54, scale: 10 };

export function drawSheetMinimap(ctx, state, camera) {
  const k = MAP.scale;
  const w = SHEET.length * k;
  const h = SHEET.halfWidth * 2 * k;
  const mx = (x) => MAP.x + x * k;
  const my = (y) => MAP.y + h / 2 + y * k;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(MAP.x - 3, MAP.y - 3, w + 6, h + 6, 5);
  ctx.fill();
  const ice = ctx.createLinearGradient(0, MAP.y, 0, MAP.y + h);
  ice.addColorStop(0, ICE_COLORS.iceEdge);
  ice.addColorStop(0.5, ICE_COLORS.iceMid);
  ice.addColorStop(1, ICE_COLORS.iceEdge);
  ctx.fillStyle = ice;
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, w, h, 3);
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const tee of [SHEET.nearTeeX, SHEET.farTeeX]) {
    for (const [r, color] of [
      [HOUSE.twelveFoot, ICE_COLORS.twelve],
      [HOUSE.eightFoot, ICE_COLORS.eight],
      [HOUSE.fourFoot, ICE_COLORS.four],
      [HOUSE.button, ICE_COLORS.button],
    ]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mx(tee), my(0), r * k, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = ICE_COLORS.hog;
  ctx.fillRect(Math.round(mx(SHEET.nearHogX)) - 1, MAP.y, 2, h);
  ctx.fillRect(Math.round(mx(SHEET.farHogX)) - 1, MAP.y, 2, h);
  ctx.fillStyle = 'rgba(169,220,255,0.5)';
  ctx.fillRect(mx(SHEET.hackX), Math.round(my(0)) - 0.5, (SHEET.farHackX - SHEET.hackX) * k, 1);
  for (const x of [SHEET.nearTeeX, SHEET.farTeeX]) ctx.fillRect(Math.round(mx(x)), MAP.y, 1, h);
  ctx.restore();
  for (const stone of state.match.stones) {
    if (!stone.inPlay) continue;
    ctx.fillStyle = TEAMS[stone.team].handle;
    ctx.strokeStyle = '#1a1e28';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mx(stone.x), my(stone.y), 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // The main view's tilted perspective footprint on the sheet (slightly trapezoidal).
  const corners = [
    screenToWorld(camera, 0, VIEW.top),
    screenToWorld(camera, SCREEN.width, VIEW.top),
    screenToWorld(camera, SCREEN.width, VIEW.bottom),
    screenToWorld(camera, 0, VIEW.bottom),
  ].map((p) => ({
    x: Math.max(MAP.x - 1, Math.min(MAP.x + w + 1, mx(p.x))),
    y: Math.max(MAP.y - 1, Math.min(MAP.y + h + 1, my(p.y))),
  }));
  ctx.beginPath();
  corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(246,196,83,0.1)';
  ctx.fill();
  ctx.shadowColor = 'rgba(246,196,83,0.8)';
  ctx.shadowBlur = 6;
  ctx.strokeStyle = '#f6c453';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}
