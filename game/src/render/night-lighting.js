// The night's light on the ice: warm, flickering pools thrown by each lantern post along the
// boards, each lantern's reflection lying in a long soft column across the polished tilted sheet
// with a glint near the boards, and a midnight vignette that gathers the eye to the middle of the
// view. Pools and reflections draw directly in the tilted projection; the vignette sits on screen.
import { SHEET } from '../core/sheet-geometry.js';
import { SCREEN, TILT_COS, VIEW, projectPoint, traceIceQuad } from '../game/rink-camera.js';
import { LANTERN_OFFSET, lanternPostXs } from './rink-surroundings.js';

const POOL_REACH = 2.5;
/** Half the length of a lantern's reflection column, in metres: it fades before the centre line. */
const COLUMN_REACH = 0.78;

/** Warm light from every lantern in view, lying on the tilted ice and fading toward the centre line. */
export function drawLanternPools(ctx, camera, time) {
  const far = projectPoint(camera, camera.x, -SHEET.halfWidth, 0);
  const near = projectPoint(camera, camera.x, SHEET.halfWidth, 0);
  ctx.save();
  ctx.beginPath();
  traceIceQuad(ctx, camera);
  ctx.clip();
  // The night settles on the ice first, deeper toward the boards, so the lantern light shows on it.
  const night = ctx.createLinearGradient(0, far.y, 0, near.y);
  night.addColorStop(0, 'rgba(2,6,18,0.46)');
  night.addColorStop(0.32, 'rgba(2,6,18,0)');
  night.addColorStop(0.68, 'rgba(2,6,18,0)');
  night.addColorStop(1, 'rgba(2,6,18,0.46)');
  ctx.fillStyle = night;
  ctx.fillRect(0, far.y - 4, SCREEN.width, near.y - far.y + 8);
  // Lantern light adds to the dark glass rather than painting over it.
  ctx.globalCompositeOperation = 'screen';
  for (const x of lanternPostXs(camera)) {
    for (const side of [-1, 1]) {
      const base = projectPoint(camera, x, side * LANTERN_OFFSET, 0);
      const reach = POOL_REACH * base.scale;
      if (base.x < -reach || base.x > SCREEN.width + reach) continue;
      const flicker = 0.88 + 0.08 * Math.sin(time * 7 + x * 3 + side) + 0.04 * Math.sin(time * 17.3 + x);
      // A broad warm wash flattened onto the tilted ice plane.
      ctx.save();
      ctx.translate(base.x, base.y);
      ctx.scale(1, TILT_COS);
      const pool = ctx.createRadialGradient(0, 0, 6, 0, 0, reach);
      pool.addColorStop(0, `rgba(255,168,72,${0.48 * flicker})`);
      pool.addColorStop(0.32, `rgba(255,164,76,${0.22 * flicker})`);
      pool.addColorStop(0.65, `rgba(255,172,92,${0.07 * flicker})`);
      pool.addColorStop(1, 'rgba(255,176,96,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
      ctx.restore();

      // The lantern's reflection: a soft amber shimmer stretching from the board toward the centre line.
      const colCenter = projectPoint(camera, x, side * (LANTERN_OFFSET - COLUMN_REACH), 0);
      const colRx = 0.34 * colCenter.scale;
      const colRy = COLUMN_REACH * TILT_COS * colCenter.scale;
      for (const [widthShare, rgb, innerAlpha, midAlpha] of [
        [1, '255,172,80', 0.26, 0.08],
        [0.42, '255,214,148', 0.24, 0.06],
      ]) {
        ctx.save();
        ctx.translate(colCenter.x, colCenter.y);
        ctx.scale((colRx * widthShare) / colRy, 1);
        const column = ctx.createRadialGradient(0, 0, 0, 0, 0, colRy);
        column.addColorStop(0, `rgba(${rgb},${innerAlpha * flicker})`);
        column.addColorStop(0.55, `rgba(${rgb},${midAlpha * flicker})`);
        column.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = column;
        ctx.fillRect(-colRy, -colRy, colRy * 2, colRy * 2);
        ctx.restore();
      }

      // And its soft glint near the inner face of the board.
      const glintAt = projectPoint(camera, x, side * (LANTERN_OFFSET - 0.55), 0);
      const glintR = 0.62 * glintAt.scale;
      ctx.save();
      ctx.translate(glintAt.x, glintAt.y);
      ctx.scale(0.55, TILT_COS);
      const glint = ctx.createRadialGradient(0, 0, 2, 0, 0, glintR);
      glint.addColorStop(0, `rgba(255,224,168,${0.22 * flicker})`);
      glint.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.fillStyle = glint;
      ctx.fillRect(-glintR, -glintR, glintR * 2, glintR * 2);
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
