// The night's light on the ice: warm pools thrown by each lantern post along the boards, the
// lanterns' glints reflected in the polished sheet, and a soft midnight vignette that gathers the
// eye to the middle of the view. Painted in screen space over the sheet, under the HUD.
import { SHEET } from '../core/sheet-geometry.js';
import { SCREEN, VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
import { LANTERN_OFFSET, lanternPostXs } from './rink-surroundings.js';

const POOL_REACH = 2.1;

/** Warm light from every lantern in view, lying on the ice and fading toward the centre line. */
export function drawLanternPools(ctx, camera, time) {
  const top = worldToScreenY(-SHEET.halfWidth);
  const bottom = worldToScreenY(SHEET.halfWidth);
  const reach = POOL_REACH * VIEW.scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(worldToScreenX(camera, 0), top, SHEET.length * VIEW.scale, bottom - top);
  ctx.clip();
  for (const x of lanternPostXs(camera)) {
    const px = worldToScreenX(camera, x);
    if (px < -reach || px > SCREEN.width + reach) continue;
    for (const side of [-1, 1]) {
      const py = worldToScreenY(side * LANTERN_OFFSET);
      const flicker = 0.9 + 0.1 * Math.sin(time * 7 + x * 3 + side);
      // A broad warm wash...
      const pool = ctx.createRadialGradient(px, py, 6, px, py, reach);
      pool.addColorStop(0, `rgba(255,186,96,${0.42 * flicker})`);
      pool.addColorStop(0.35, `rgba(255,176,90,${0.2 * flicker})`);
      pool.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(px - reach, py - reach, reach * 2, reach * 2);
      // ...and the lantern's glint stretched across the polished ice toward the viewer's eye.
      ctx.globalCompositeOperation = 'screen';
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
      ctx.globalCompositeOperation = 'source-over';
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
