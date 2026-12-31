// The whole sheet in miniature in the top bar: both houses, the hog lines, every stone in play,
// and a lit frame showing which stretch of ice the main view is looking at (narrower close up).
import { HOUSE, SHEET } from '../core/sheet-geometry.js';
import { SCREEN, VIEW } from '../game/rink-camera.js';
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
  // The main view's window onto the sheet.
  const half = SCREEN.width / 2 / (VIEW.scale * camera.zoom);
  const fx = Math.max(MAP.x - 1, mx(camera.x - half));
  const fw = Math.min(MAP.x + w + 1, mx(camera.x + half)) - fx;
  // Close up, the view also crops the sheet's sides.
  const across = Math.min(SHEET.halfWidth * k + 2, ((VIEW.bottom - VIEW.top) / 2 / (VIEW.scale * camera.zoom)) * k);
  const fy = my(0) - across;
  ctx.fillStyle = 'rgba(246,196,83,0.1)';
  ctx.fillRect(fx, fy, fw, across * 2);
  ctx.shadowColor = 'rgba(246,196,83,0.8)';
  ctx.shadowBlur = 6;
  ctx.strokeStyle = '#f6c453';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(fx, fy, fw, across * 2, 3);
  ctx.stroke();
  ctx.restore();
}
