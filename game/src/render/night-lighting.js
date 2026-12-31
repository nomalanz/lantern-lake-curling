// The night's light on the ice: warm, flickering pools thrown by each lantern post along the
// boards, each lantern's reflection lying in a long soft column across the polished sheet with a
// glint near the boards, and a midnight vignette that gathers the eye to the middle of the view.
// The pools and reflections are painted over the sheet in the zoomed view, the vignette on screen.
import { SHEET } from '../core/sheet-geometry.js';
import { SCREEN, VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
import { LANTERN_OFFSET, lanternPostXs } from './rink-surroundings.js';

const POOL_REACH = 2.5;
/** Half the length of a lantern's reflection column, in metres: it fades before the centre line. */
const COLUMN_REACH = 0.8;

/** Warm light from every lantern in view, lying on the ice and fading toward the centre line. */
export function drawLanternPools(ctx, camera, time) {
  const top = worldToScreenY(-SHEET.halfWidth);
  const bottom = worldToScreenY(SHEET.halfWidth);
  const reach = POOL_REACH * VIEW.scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(worldToScreenX(camera, 0), top, SHEET.length * VIEW.scale, bottom - top);
  ctx.clip();
  // The night settles on the ice first, deeper toward the boards, so the lantern light shows on it.
  const night = ctx.createLinearGradient(0, top, 0, bottom);
  night.addColorStop(0, 'rgba(2,6,18,0.35)');
  night.addColorStop(0.3, 'rgba(2,6,18,0)');
  night.addColorStop(0.7, 'rgba(2,6,18,0)');
  night.addColorStop(1, 'rgba(2,6,18,0.35)');
  ctx.fillStyle = night;
  ctx.fillRect(0, top, SCREEN.width, bottom - top);
  // Lantern light adds to the dark glass rather than painting over it.
  ctx.globalCompositeOperation = 'screen';
  const columnReach = COLUMN_REACH * VIEW.scale;
  for (const x of lanternPostXs(camera)) {
    const px = worldToScreenX(camera, x);
    if (px < -reach || px > SCREEN.width + reach) continue;
    for (const side of [-1, 1]) {
      const py = worldToScreenY(side * LANTERN_OFFSET);
      const flicker = 0.88 + 0.08 * Math.sin(time * 7 + x * 3 + side) + 0.04 * Math.sin(time * 17.3 + x);
      // A broad warm wash...
      const pool = ctx.createRadialGradient(px, py, 6, px, py, reach);
      pool.addColorStop(0, `rgba(255,168,72,${0.55 * flicker})`);
      pool.addColorStop(0.3, `rgba(255,170,80,${0.3 * flicker})`);
      pool.addColorStop(0.62, `rgba(255,176,96,${0.1 * flicker})`);
      pool.addColorStop(1, 'rgba(255,176,96,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(px - reach, py - reach, reach * 2, reach * 2);
      // ...the lantern's reflection, a long amber column laid across the polished sheet with a
      // bright thread down its middle...
      const columnY = py - side * columnReach;
      for (const [width, inner, outer] of [
        [0.3, `rgba(255,178,86,${0.42 * flicker})`, 'rgba(255,178,86,0)'],
        [0.08, `rgba(255,238,196,${0.7 * flicker})`, 'rgba(255,238,196,0)'],
      ]) {
        const column = ctx.createRadialGradient(px, columnY, 0, px, columnY, columnReach);
        column.addColorStop(0, inner);
        column.addColorStop(1, outer);
        ctx.fillStyle = column;
        ctx.save();
        ctx.translate(px, columnY);
        ctx.scale(width, 1);
        ctx.translate(-px, -columnY);
        ctx.fillRect(px - columnReach, columnY - columnReach, columnReach * 2, columnReach * 2);
        ctx.restore();
      }
      // ...and its glint stretched across the ice toward the viewer's eye.
      const glintY = py - side * 0.55 * VIEW.scale;
      const glint = ctx.createRadialGradient(px, glintY, 2, px, glintY, 0.7 * VIEW.scale);
      glint.addColorStop(0, `rgba(255,236,190,${0.38 * flicker})`);
      glint.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = glint;
      ctx.save();
      ctx.translate(px, glintY);
      ctx.scale(0.42, 1);
      ctx.translate(-px, -glintY);
      ctx.fillRect(px - 0.7 * VIEW.scale, glintY - 0.7 * VIEW.scale, 1.4 * VIEW.scale, 1.4 * VIEW.scale);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** The midnight vignette: corners of the view sink into the dark, the middle stays bright. */
export function drawNightVignette(ctx) {
  const cx = SCREEN.width / 2;
  const cy = (VIEW.top + VIEW.bottom) / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.62);
  const shade = ctx.createRadialGradient(0, 0, 360, 0, 0, 900);
  shade.addColorStop(0, 'rgba(4,8,26,0)');
  shade.addColorStop(0.55, 'rgba(4,8,26,0.16)');
  shade.addColorStop(1, 'rgba(4,8,26,0.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(-cx, (VIEW.top - cy) / 0.62, SCREEN.width, (VIEW.bottom - VIEW.top) / 0.62);
  ctx.restore();
}
