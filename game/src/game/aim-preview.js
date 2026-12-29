// The trajectory guide shown while a shot is called: the path an unswept stone would slide for
// the chosen broom, weight and turn, cut where it would first strike a stone in play, with its
// rest point (or the point where it would leave play).
import { RELEASE_POINT, STONE_RADIUS } from '../core/sheet-geometry.js';
import { releaseVelocity } from '../core/shot-solver.js';
import { traceSoloPath } from '../core/stone-physics.js';
import { speedForWeight } from '../core/weight-scale.js';

/** The line of delivery from the release point toward the skip's broom. */
export function aimAngle(broom) {
  return Math.atan2(broom.y - RELEASE_POINT.y, broom.x - RELEASE_POINT.x);
}

/** Path, contact and rest for `aim` ({ broom, weight, spin }) among `stones`. */
export function computeAimPreview(stones, aim) {
  const speed = speedForWeight(aim.weight);
  const velocity = releaseVelocity(speed, aimAngle(aim.broom));
  const path = traceSoloPath(RELEASE_POINT.x, RELEASE_POINT.y, velocity.vx, velocity.vy, aim.spin, { sampleEvery: 0.1, dt: 1 / 60 });
  const live = stones.filter((stone) => stone.inPlay && !stone.moving);
  const reach = 2 * STONE_RADIUS;
  for (let i = 1; i < path.points.length; i += 1) {
    const p = path.points[i];
    for (const stone of live) {
      if (Math.hypot(p.x - stone.x, p.y - stone.y) < reach) {
        return { points: path.points.slice(0, i + 1), contact: { x: p.x, y: p.y, stone }, rest: null, stayedInPlay: true, speed };
      }
    }
  }
  return { points: path.points, contact: null, rest: path.rest, stayedInPlay: path.stayedInPlay, speed };
}

/** A key that changes whenever the preview would. */
export function aimKey(aim, stones) {
  const live = stones.reduce((n, stone) => n + (stone.inPlay ? 1 : 0), 0);
  return `${aim.broom.x.toFixed(3)}|${aim.broom.y.toFixed(3)}|${aim.weight.toFixed(2)}|${aim.spin}|${live}`;
}
