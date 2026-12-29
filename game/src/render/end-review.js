// Announcements over the sheet: the notice banner (coin toss, a new end, hog line and free guard
// zone calls, a stone out of play), and the end's measure, which dims the ice, runs a tape from
// the button to each scoring stone, numbers them and announces the score, with the points in a
// medallion of the scoring club's colour and where the hammer goes, on a card that springs in.
import { STONE_RADIUS, SHEET } from '../core/sheet-geometry.js';
import { VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
import { TEAMS } from '../game/team-identity.js';
import { drawStone } from './stone-sprites.js';
import { UI, card, haloText, pill, textWidth } from './ui-kit.js';

const TONES = { gold: UI.gold, warn: '#ff8a7a', info: '#bfe3ff', quiet: '#e8eefb' };
/** Banners sit over the guard zone, left of the house, so the house stays in view. */
const BANNER_X = 318;

/** The latest notice as a banner near the top of the sheet, fading out at the end of its time. */
export function drawNotice(ctx, state) {
  const notice = state.notice;
  if (!notice) return;
  const age = state.clock - notice.time;
  if (age > notice.duration) return;
  const alpha = Math.min(1, age * 5, (notice.duration - age) * 3);
  ctx.save();
  ctx.globalAlpha = alpha;
  const tone = TONES[notice.tone];
  if (!notice.title) {
    pill(ctx, notice.sub, 640, 608, { size: 14, color: tone, fill: 'rgba(8,14,32,0.88)', border: `${tone}66`, spacing: 0.3, padX: 16, height: 30 });
    ctx.restore();
    return;
  }
  const w = Math.min(580, Math.max(340, textWidth(ctx, notice.sub, 14, 'normal') + 70));
  const slide = Math.min(1, age * 6);
  // Below the call plate in the top corner of the ice.
  const top = 190 + (1 - slide) * -10;
  card(ctx, BANNER_X - w / 2, top, w, 78, { radius: 16, rim: `${tone}aa` });
  ctx.fillStyle = tone;
  ctx.fillRect(BANNER_X - 40, top + 1, 80, 3);
  haloText(ctx, notice.title, BANNER_X, top + 38, { size: 26, weight: '800', color: tone, align: 'center', spacing: 1.5 });
  haloText(ctx, notice.sub, BANNER_X, top + 62, { size: 14, weight: 'normal', color: UI.text, align: 'center' });
  ctx.restore();
}

/** How the end's result reads, and where the hammer goes. */
export function describeEndResult(result, hammer) {
  if (result.team === -1) return { title: 'BLANK END', sub: `No stone in the house: ${TEAMS[hammer].name} keep the hammer`, team: -1 };
  const name = TEAMS[result.team].name.toUpperCase();
  const points = result.points === 1 ? '1 POINT' : `${result.points} POINTS`;
  if (result.team !== hammer) return { title: `STOLEN! ${name} SCORE ${result.points}`, sub: `A steal without the hammer: ${TEAMS[hammer].name} keep last stone`, team: result.team };
  return { title: `${name} SCORE ${points}`, sub: `The hammer passes to the ${TEAMS[1 - result.team].name}`, team: result.team };
}

/** 0 to 1 with a brief overshoot past 1 before settling: the curve of something springing into place. */
function easeOutBack(t) {
  const c = 1.70158;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}

/** A measuring tape from the button toward a stone, `share` of the way: a gold band with tick marks. */
function drawTape(ctx, cx, cy, x, y, share) {
  const ex = cx + (x - cx) * share;
  const ey = cy + (y - cy) * share;
  const length = Math.hypot(ex - cx, ey - cy);
  if (length < 1) return;
  const ux = (ex - cx) / length;
  const uy = (ey - cy) / length;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(8,14,34,0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = UI.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,0,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = 8; d < length - 2; d += 8) {
    const tick = d % 40 === 0 ? 3 : 1.6;
    ctx.moveTo(cx + ux * d - uy * tick, cy + uy * d + ux * tick);
    ctx.lineTo(cx + ux * d + uy * tick, cy + uy * d - ux * tick);
  }
  ctx.stroke();
}

/** The points medallion: a coin of the scoring club's colour with the number struck in it. */
function drawPointsMedallion(ctx, x, y, points, team) {
  const colors = team >= 0 ? TEAMS[team] : { handle: '#8d9bbb', handleDark: '#3c4866', handleLight: '#dfe6f5' };
  ctx.save();
  ctx.shadowColor = team >= 0 ? `${colors.handle}aa` : 'rgba(0,0,0,0)';
  ctx.shadowBlur = 18;
  const coin = ctx.createRadialGradient(x - 10, y - 12, 2, x, y, 36);
  coin.addColorStop(0, colors.handleLight);
  coin.addColorStop(0.45, colors.handle);
  coin.addColorStop(1, colors.handleDark);
  ctx.fillStyle = coin;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 29, 0, Math.PI * 2);
  ctx.stroke();
  haloText(ctx, team >= 0 ? String(points) : '0', x, y + 15, { size: 42, weight: '800', color: '#1a1004', align: 'center', haloWidth: 0 });
}

/** The measure on the ice, drawn under the camera's zoom: dimmed ice and a tape to each counting stone. */
export function drawMeasure(ctx, camera, state, time) {
  const result = state.endResult;
  if (!result) return;
  const cx = worldToScreenX(camera, SHEET.farTeeX);
  const cy = worldToScreenY(0);
  const reveal = Math.min(1, state.phaseTime / 1.2);
  ctx.save();
  ctx.fillStyle = `rgba(6,10,26,${0.32 * reveal})`;
  ctx.fillRect(0, 112, 1280, 534);
  const r = STONE_RADIUS * VIEW.scale;
  result.counting.forEach((stone, i) => {
    const x = worldToScreenX(camera, stone.x);
    const y = worldToScreenY(stone.y);
    const share = Math.min(1, Math.max(0, reveal * result.counting.length - i));
    drawTape(ctx, cx, cy, x, y, share);
    // A pool of light under each counting stone lifts it out of the dimmed ice.
    if (share >= 1) {
      const pool = ctx.createRadialGradient(x, y, r, x, y, r * 2.6);
      pool.addColorStop(0, 'rgba(255,230,160,0.35)');
      pool.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    drawStone(ctx, x, y, r, stone.team, stone.angle);
    if (share >= 1) {
      const ring = r + 6 + Math.sin(time * 5 + i) * 1.5;
      ctx.strokeStyle = 'rgba(8,14,34,0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, y, ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = TEAMS[stone.team].text;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = TEAMS[stone.team].handleDark;
      ctx.beginPath();
      ctx.arc(x + r + 6, y - r - 6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = TEAMS[stone.team].handleLight;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      haloText(ctx, String(i + 1), x + r + 6, y - r - 1.5, { size: 14, weight: '800', color: '#ffffff', align: 'center', haloWidth: 0 });
    }
  });
  ctx.fillStyle = UI.gold;
  ctx.strokeStyle = 'rgba(8,14,34,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** The end's result on a card in the top corner of the ice, at screen size over the zoomed view. */
export function drawEndResultCard(ctx, state) {
  const result = state.endResult;
  if (!result) return;
  const reveal = Math.min(1, state.phaseTime / 1.2);
  const text = describeEndResult(result, state.match.hammer);
  const color = text.team >= 0 ? TEAMS[text.team].text : UI.gold;
  ctx.save();
  ctx.globalAlpha = reveal;
  const w = 540;
  const left = 18;
  // The result card springs up from a little smaller than its size, overshooting once.
  const grow = 0.84 + 0.16 * easeOutBack(Math.min(1, state.phaseTime / 0.45));
  ctx.translate(left + w / 2, 220);
  ctx.scale(grow, grow);
  ctx.translate(-(left + w / 2), -220);
  card(ctx, left, 162, w, 116, { radius: 18, rim: color });
  drawPointsMedallion(ctx, left + 62, 220, result.points, text.team);
  const tx = left + 116;
  haloText(ctx, `END ${state.match.endNumber}  ·  THE MEASURE`, tx, 196, { size: 12, color: UI.dim, spacing: 2 });
  let size = 30;
  while (size > 20 && textWidth(ctx, text.title, size, '800', 0.5) > w - 136) size -= 1;
  haloText(ctx, text.title, tx, 234, { size, weight: '800', color, spacing: 0.5 });
  haloText(ctx, text.sub, tx, 261, { size: 14, weight: 'normal', color: UI.text });
  ctx.restore();
}
