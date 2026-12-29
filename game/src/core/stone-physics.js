// How a granite stone moves on pebbled ice: a steady friction slows it, its rotation bends its
// path (the curl, gentle while it is fast and hooking as it slows), sweeping in front of it melts
// the pebble so it slides farther and straighter, and stones strike each other with equal-mass
// impulses that conserve momentum. Units are metres and seconds of game time.
import { STONE_RADIUS, isPastBackLine, touchesSideLine } from './sheet-geometry.js';

export const PHYSICS = Object.freeze({
  /** Deceleration from the pebble, in m/s^2: a draw released at about 2.2 m/s comes to rest on the button. */
  friction: 0.0765,
  /** Full sweeping cuts friction to this share. */
  sweptFriction: 0.84,
  /** Sideways push from the stone's turn: a steady part, and a part that grows as the stone slows (the hook). */
  curlSteady: 0.0042,
  curlHook: 0.0019,
  curlHookSoftness: 0.25,
  /** Full sweeping cuts the curl to this share: swept stones run straighter. */
  sweptCurl: 0.5,
  /** Granite on granite: a little energy is lost in each strike. */
  restitution: 0.92,
  /** Below this speed a stone is at rest. */
  restSpeed: 0.008,
  /** How a strike shares the striker's turn: the striker keeps some, the struck stone takes a little, reversed. */
  spinKeptOnHit: 0.5,
  spinGivenOnHit: -0.2,
});

let nextStoneId = 1;

/** A stone of `team` waiting in the rack: not yet delivered, not in play. */
export function createStone(team, number) {
  return {
    id: nextStoneId++,
    team,
    number,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    angle: 0,
    moving: false,
    inPlay: false,
    delivered: false,
    touchedStone: false,
    outReason: '',
    outTime: 0,
  };
}

/** A copy of the stones that a simulation can move without touching the originals. */
export function cloneStones(stones) {
  return stones.map((stone) => ({ ...stone }));
}

/** Friction and curl on one moving stone for `dt` seconds; `sweep` (0..1) is how hard it is being swept. */
function slideStone(stone, dt, sweep) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < PHYSICS.restSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const friction = PHYSICS.friction * (1 - (1 - PHYSICS.sweptFriction) * sweep);
  const curlShare = 1 - (1 - PHYSICS.sweptCurl) * sweep;
  const curl = stone.spin * (PHYSICS.curlSteady + PHYSICS.curlHook / (speed + PHYSICS.curlHookSoftness)) * curlShare * Math.min(1, speed / 0.05);
  const dirX = stone.vx / speed;
  const dirY = stone.vy / speed;
  const newSpeed = speed - friction * dt;
  if (newSpeed <= 0) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  // The curl turns the direction of travel toward the stone's right (clockwise turn) or left; it never adds speed.
  let vx = stone.vx + -dirY * curl * dt;
  let vy = stone.vy + dirX * curl * dt;
  const turned = Math.hypot(vx, vy);
  vx = (vx / turned) * newSpeed;
  vy = (vy / turned) * newSpeed;
  stone.vx = vx;
  stone.vy = vy;
  stone.x += vx * dt;
  stone.y += vy * dt;
  stone.angle += stone.spin * (0.55 + 0.3 * newSpeed) * dt;
}

/** Equal-mass strike between two overlapping stones; returns the impulse (0 when they were parting). */
function strikeStones(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1e-6;
  const nx = dx / distance;
  const ny = dy / distance;
  // Push them apart so they only touch.
  const overlap = 2 * STONE_RADIUS - distance;
  a.x -= nx * overlap * 0.5;
  a.y -= ny * overlap * 0.5;
  b.x += nx * overlap * 0.5;
  b.y += ny * overlap * 0.5;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return 0;
  const impulse = ((1 + PHYSICS.restitution) / 2) * closing;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  const striker = Math.hypot(a.vx, a.vy) > Math.hypot(b.vx, b.vy) ? a : b;
  const struck = striker === a ? b : a;
  struck.spin = striker.spin * PHYSICS.spinGivenOnHit;
  striker.spin *= PHYSICS.spinKeptOnHit;
  a.moving = true;
  b.moving = true;
  a.touchedStone = true;
  b.touchedStone = true;
  return impulse;
}

/**
 * Advance every stone in play by `dt` seconds. `sweep` is { stoneId, level } for the stone being
 * swept, or null. Strikes and stones leaving play are pushed onto `events` (if given) as
 * { type: 'hit', a, b, impulse, x, y } and { type: 'out', stone, reason }.
 */
export function stepStones(stones, dt, sweep, events) {
  for (const stone of stones) {
    if (!stone.inPlay || !stone.moving) continue;
    const level = sweep && sweep.stoneId === stone.id ? sweep.level : 0;
    slideStone(stone, dt, level);
  }
  for (let i = 0; i < stones.length; i += 1) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j += 1) {
      const b = stones[j];
      if (!b.inPlay || (!a.moving && !b.moving)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (dx * dx + dy * dy >= 4 * STONE_RADIUS * STONE_RADIUS) continue;
      const impulse = strikeStones(a, b);
      if (impulse > 0 && events) events.push({ type: 'hit', a, b, impulse, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
  for (const stone of stones) {
    if (!stone.inPlay || !stone.moving) continue;
    const reason = isPastBackLine(stone) ? 'back line' : touchesSideLine(stone) ? 'side line' : '';
    if (reason) {
      stone.inPlay = false;
      stone.moving = false;
      stone.outReason = reason;
      if (events) events.push({ type: 'out', stone, reason });
    }
  }
}

export function anyStoneMoving(stones) {
  for (const stone of stones) if (stone.inPlay && stone.moving) return true;
  return false;
}

/**
 * Run the stones until all rest (or `maxTime` passes), with an optional sweeping plan
 * `sweepFor(stone, time)` returning 0..1 for the delivered stone `sweptId`. Returns the strikes seen.
 */
export function simulateUntilRest(stones, { dt = 1 / 120, maxTime = 60, sweptId = -1, sweepFor = null } = {}) {
  const events = [];
  const sweep = { stoneId: sweptId, level: 0 };
  let time = 0;
  while (time < maxTime && anyStoneMoving(stones)) {
    if (sweepFor) {
      const swept = stones.find((stone) => stone.id === sweptId);
      sweep.level = swept && swept.moving ? sweepFor(swept, time) : 0;
    }
    stepStones(stones, dt, sweep, events);
    time += dt;
  }
  return events;
}

/**
 * The path one stone alone would slide from (x, y) with velocity (vx, vy) and turn `spin`,
 * swept at a steady `sweepLevel`: points every `sampleEvery` seconds until it rests or leaves play.
 */
export function traceSoloPath(x, y, vx, vy, spin, { sweepLevel = 0, sweepFor = Infinity, dt = 1 / 60, sampleEvery = 0.25, maxTime = 80, ignoreBounds = false, maxX = 60 } = {}) {
  const stone = { id: -1, x, y, vx, vy, spin, angle: 0, moving: true, inPlay: true };
  const points = [{ x, y, t: 0 }];
  let time = 0;
  let sinceSample = 0;
  while (time < maxTime && stone.moving && stone.inPlay && stone.x < maxX) {
    slideStone(stone, dt, time < sweepFor ? sweepLevel : 0);
    time += dt;
    sinceSample += dt;
    if (sinceSample >= sampleEvery) {
      points.push({ x: stone.x, y: stone.y, t: time });
      sinceSample = 0;
    }
    if (!ignoreBounds && (isPastBackLine(stone) || touchesSideLine(stone))) stone.inPlay = false;
  }
  points.push({ x: stone.x, y: stone.y, t: time });
  return { points, rest: { x: stone.x, y: stone.y }, stayedInPlay: stone.inPlay, time };
}
