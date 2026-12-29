// Inverse physics: which release speed and line put a stone where the skip wants it. Every
// delivery leaves the same release point, and a path on open ice is the same curve whatever the
// line, only rotated, so one table of straight-aimed paths (clockwise turn; the other turn is its
// mirror) answers both "draw to this spot" and "pass through this stone at this speed".
import { RELEASE_POINT } from './sheet-geometry.js';
import { traceSoloPath } from './stone-physics.js';

const TABLE_MIN_SPEED = 1.6;
const TABLE_MAX_SPEED = 2.9;
const TABLE_STEP = 0.004;
/** Paths in the table run until rest or this far from the release point. */
const TABLE_REACH = 40;

/** Rest points of straight-aimed clockwise throws, by speed: { speed, forward, lateral, reach }. */
const restTable = [];
for (let speed = TABLE_MIN_SPEED; speed <= TABLE_MAX_SPEED + 1e-9; speed += TABLE_STEP) {
  const path = traceSoloPath(0, 0, speed, 0, 1, { ignoreBounds: true, maxX: TABLE_REACH, dt: 1 / 60 });
  restTable.push({ speed, forward: path.rest.x, lateral: path.rest.y, reach: Math.hypot(path.rest.x, path.rest.y) });
}

/** Whole paths for hit-weight speeds, sampled finely, cached by speed in centimetres per second. */
const pathCache = new Map();
function straightPath(speed) {
  const key = Math.round(speed * 100);
  let path = pathCache.get(key);
  if (!path) {
    path = traceSoloPath(0, 0, key / 100, 0, 1, { ignoreBounds: true, maxX: TABLE_REACH, dt: 1 / 60, sampleEvery: 1 / 30 }).points;
    pathCache.set(key, path);
  }
  return path;
}

/** Release speed whose unswept stone comes to rest `reach` metres from the release point. */
export function speedForReach(reach) {
  if (reach <= restTable[0].reach) return restTable[0].speed;
  const last = restTable[restTable.length - 1];
  if (reach >= last.reach) return last.speed;
  let low = 0;
  let high = restTable.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (restTable[mid].reach < reach) low = mid;
    else high = mid;
  }
  const a = restTable[low];
  const b = restTable[high];
  return a.speed + ((reach - a.reach) / (b.reach - a.reach)) * (b.speed - a.speed);
}

/** How far from the release point an unswept stone released at `speed` comes to rest. */
export function reachForSpeed(speed) {
  if (speed <= restTable[0].speed) return restTable[0].reach;
  const index = Math.min(restTable.length - 2, Math.floor((speed - TABLE_MIN_SPEED) / TABLE_STEP));
  if (speed >= TABLE_MAX_SPEED) return Infinity;
  const a = restTable[index];
  const b = restTable[index + 1];
  return a.reach + ((speed - a.speed) / (b.speed - a.speed)) * (b.reach - a.reach);
}

/** Speed and line (angle from the sheet's axis) that rest an unswept stone with turn `spin` on `target`. */
export function solveDraw(target, spin) {
  const dx = target.x - RELEASE_POINT.x;
  const dy = target.y - RELEASE_POINT.y;
  const speed = speedForReach(Math.hypot(dx, dy));
  const index = Math.max(0, Math.min(restTable.length - 1, Math.round((speed - TABLE_MIN_SPEED) / TABLE_STEP)));
  const rest = restTable[index];
  const angle = Math.atan2(dy, dx) - Math.atan2(rest.lateral * spin, rest.forward);
  return { speed, angle, spin };
}

/** Line that sends a stone with turn `spin` released at `speed` through `target` (a stone to strike). */
export function solveHit(target, spin, speed) {
  const dx = target.x - RELEASE_POINT.x;
  const dy = target.y - RELEASE_POINT.y;
  const distance = Math.hypot(dx, dy);
  const path = straightPath(speed);
  let local = path[path.length - 1];
  for (let i = 1; i < path.length; i += 1) {
    const p = path[i];
    const reach = Math.hypot(p.x, p.y);
    if (reach >= distance) {
      const q = path[i - 1];
      const before = Math.hypot(q.x, q.y);
      const share = (distance - before) / (reach - before || 1);
      local = { x: q.x + (p.x - q.x) * share, y: q.y + (p.y - q.y) * share };
      break;
    }
  }
  const angle = Math.atan2(dy, dx) - Math.atan2(local.y * spin, local.x);
  return { speed, angle, spin };
}

/** The velocity a delivery of `speed` along `angle` leaves the thrower's hand with. */
export function releaseVelocity(speed, angle) {
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}
