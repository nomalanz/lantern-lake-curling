// The skills challenge: eight stones at a set exercise, scored stone by stone, as clubs run their
// practice nights. Draw to the Button scores each stone by the ring it touches; the Takeout Ladder
// puts a Ravens stone on a new spot every throw; the Come-Around hides the button behind a centre
// guard that must stay in play. The stones are cleared after each throw and the next set placed.
import { HOUSE, SHEET, STONE_RADIUS, distanceToButton, isInHouse } from '../core/sheet-geometry.js';

const T = SHEET.farTeeX;

/** Points for a stone at rest by the ring it touches: button 4, four-foot 3, eight-foot 2, twelve-foot 1. */
export const RING_POINTS = Object.freeze([
  { name: 'Button', radius: HOUSE.button, points: 4 },
  { name: 'Four-foot', radius: HOUSE.fourFoot, points: 3 },
  { name: 'Eight-foot', radius: HOUSE.eightFoot, points: 2 },
  { name: 'Twelve-foot', radius: HOUSE.twelveFoot, points: 1 },
]);

function ringFor(stone) {
  if (!stone.inPlay) return null;
  const reach = distanceToButton(stone) - STONE_RADIUS;
  return RING_POINTS.find((ring) => reach < ring.radius) ?? null;
}

const TAKEOUT_SPOTS = [
  [T, 0],
  [T - 0.7, 0.45],
  [T + 0.6, -0.6],
  [T - 1.3, -0.25],
  [T + 0.2, 1.15],
  [T + 1.0, 0.4],
  [T - 0.5, -1.3],
  [T - 1.5, 0.95],
];

// A draw to the button passes about 0.3 m off the centre line here (on the side its turn starts
// from), so each guard sits across one turn's path: pick the open side and curl in behind it.
// The last ones are tight and central enough to shade both paths.
const GUARD_SPOTS = [
  [T - 3.4, 0.15],
  [T - 3.4, -0.2],
  [T - 3.0, 0.25],
  [T - 3.0, -0.1],
  [T - 2.6, 0.3],
  [T - 2.6, -0.05],
  [T - 2.2, 0.1],
  [T - 2.0, -0.05],
];

export const DRILLS = Object.freeze({
  draw: {
    name: 'Draw to the Button',
    short: 'Draw',
    blurb: 'Eight draws. Button 4, four-foot 3, eight-foot 2, twelve-foot 1.',
    rule: 'RINGS SCORE 4 · 3 · 2 · 1',
    kinds: ['draw'],
    targets: () => [],
    score(shooter) {
      const ring = ringFor(shooter);
      return ring ? { points: ring.points, text: ring.name } : { points: 0, text: shooter.inPlay ? 'Missed the house' : 'Out of play' };
    },
  },
  takeout: {
    name: 'Takeout Ladder',
    short: 'Takeout',
    blurb: 'A Ravens stone on a new spot each throw. Remove it: 3. Stick in the house: +1.',
    rule: 'TAKEOUT 3 · STICK IT +1',
    kinds: ['takeout', 'hit-and-roll'],
    targets: (n) => [{ x: TAKEOUT_SPOTS[n][0], y: TAKEOUT_SPOTS[n][1] }],
    score(shooter, targets) {
      if (targets.some((stone) => stone.inPlay)) return { points: 0, text: 'Target still in play' };
      const stays = shooter.inPlay && isInHouse(shooter);
      return { points: stays ? 4 : 3, text: stays ? 'Takeout, and it sticks' : 'Takeout' };
    },
  },
  comeAround: {
    name: 'Come-Around',
    short: 'Come-around',
    blurb: 'Curl around the centre guard into the rings. Move the guard and the stone scores 0.',
    rule: 'RINGS 4·3·2·1 · GUARD STAYS',
    kinds: ['draw', 'come-around'],
    targets: (n) => [{ x: GUARD_SPOTS[n][0], y: GUARD_SPOTS[n][1] }],
    score(shooter, targets) {
      if (targets.some((stone) => !stone.inPlay || Math.hypot(stone.x - stone.homeX, stone.y - stone.homeY) > 0.15)) return { points: 0, text: 'Guard moved' };
      const ring = ringFor(shooter);
      return ring ? { points: ring.points, text: `Around the guard: ${ring.name}` } : { points: 0, text: 'Missed the house' };
    },
  },
});

export const DRILL_STONES = 8;
export const DRILL_MAX = DRILL_STONES * 4;
/** Score cutoffs for 1, 2 and 3 stars on any eight-stone drill (matching the rating tiers). */
export const DRILL_STAR_THRESHOLDS = Object.freeze([12, 19, 26]);

/** How many stars (0-3) a drill total earns. */
export function drillStars(total) {
  let stars = 0;
  for (const min of DRILL_STAR_THRESHOLDS) {
    if (total >= min) stars += 1;
  }
  return stars;
}

/** A fresh challenge card for `key`: a score per stone as it is played. */
export function createDrill(key) {
  return { key, scores: [], total: 0 };
}

/**
 * Clear the sheet for stone `n` (0-7) of the drill and place its set pieces: the shooter's earlier
 * stones leave the ice, and the Ravens' stones go to this throw's spots (the rest stay racked).
 */
export function setUpDrillStone(drill, stones, n) {
  const spots = DRILLS[drill.key].targets(n);
  const ravens = stones.filter((stone) => stone.team === 1);
  for (const stone of stones) {
    if (stone.team === 0 && stone.delivered) Object.assign(stone, { inPlay: false, moving: false, outReason: '' });
  }
  ravens.forEach((stone, i) => {
    const spot = spots[i];
    Object.assign(stone, { vx: 0, vy: 0, moving: false, outReason: '', angle: 0, touchedStone: false });
    if (spot) Object.assign(stone, { x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y, inPlay: true, delivered: true, placedFor: n });
    else Object.assign(stone, { inPlay: false, delivered: true, placedFor: -1 });
  });
  return spots.length;
}

/** Score the stone just played and post it on the card. */
export function scoreDrillStone(drill, stones, shooter) {
  const targets = stones.filter((stone) => stone.team === 1 && stone.placedFor === drill.scores.length);
  const result = DRILLS[drill.key].score(shooter, targets);
  drill.scores.push(result.points);
  drill.total += result.points;
  return result;
}
