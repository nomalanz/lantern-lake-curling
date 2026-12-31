// The AI sweepers' judgement, made every moment a stone is running: look ahead at where it would
// go if they swept hard for the next half second, and where it would go if they held off, and
// sweep only when sweeping brings it nearer its mark (the spot a draw is called to, or the stone
// a hit is called on). The same look-ahead feeds the player's sweep guide.
import { traceSoloPath } from '../core/stone-physics.js';

const LOOK_AHEAD = 0.6;
const TOLERANCE = 0.03;

/** The two futures of a running stone: unswept and swept hard all the way, as sampled paths. */
export function forecastStone(stone) {
  const options = { ignoreBounds: true, sampleEvery: 0.2, dt: 1 / 30, maxX: 47 };
  return {
    unswept: traceSoloPath(stone.x, stone.y, stone.vx, stone.vy, stone.spin, options),
    swept: traceSoloPath(stone.x, stone.y, stone.vx, stone.vy, stone.spin, { ...options, sweepLevel: 1 }),
  };
}

/** The nearest a sampled path comes to `target` ({ x, y }), in metres. */
export function closestApproach(points, target) {
  let best = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy || 1e-9;
    const share = Math.max(0, Math.min(1, ((target.x - a.x) * dx + (target.y - a.y) * dy) / lengthSq));
    best = Math.min(best, Math.hypot(a.x + dx * share - target.x, a.y + dy * share - target.y));
  }
  return best;
}

/** How far a path's outcome is from the plan: its closest pass to the struck stone, or its rest from the called spot. */
function missFor(path, plan, stones) {
  if (plan.targetStoneId !== undefined) {
    const target = stones.find((stone) => stone.id === plan.targetStoneId);
    if (target && target.inPlay) return closestApproach(path.points, target);
  }
  return Math.hypot(path.rest.x - plan.target.x, path.rest.y - plan.target.y);
}

/** 1 to sweep hard now, 0 to hold off, for the running stone on `plan`. */
export function decideSweep(stone, plan, stones) {
  if (!plan || !stone.moving || !plan.target) return 0;
  if (plan.kind === 'throw-through' || plan.kind === 'peel') return 1;
  const options = { ignoreBounds: true, sampleEvery: 0.15, dt: 1 / 40, maxX: 47 };
  const held = traceSoloPath(stone.x, stone.y, stone.vx, stone.vy, stone.spin, options);
  const swept = traceSoloPath(stone.x, stone.y, stone.vx, stone.vy, stone.spin, { ...options, sweepLevel: 1, sweepFor: LOOK_AHEAD });
  return missFor(swept, plan, stones) + TOLERANCE < missFor(held, plan, stones) ? 1 : 0;
}
