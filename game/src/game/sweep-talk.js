// What the sweepers say while a stone runs, and the verdict once it stops. Every throw has a mark:
// the spot a draw is called to or the stone a hit is called on (the AI's plan, or for a player the
// end of the dotted path they released on). While the stone runs, the sweepers read the forecast
// (where it stops left alone, where it goes swept all the way) against that mark and call it the
// way sweepers do: "HEAVY · OFF!", "LIGHT · BRUSH!", "CURLING · BRUSH!", "WIDE · OFF!" or
// "LINE'S GOOD". When it stops, the verdict splits the miss into weight (heavy or light, in metres)
// and line (wide or narrow of the called path). Talk only: nothing here changes a stone, a rule or a
// random draw.
import { STONE_RADIUS } from '../core/sheet-geometry.js';
import { closestApproach } from '../ai/sweep-controller.js';

/** How far off a forecast may be before the sweepers call it (metres along and across the line). */
const WEIGHT_SLACK = 0.35;
const LINE_SLACK = 0.3;
/** A verdict counts as on the money within these, close within the next. */
const GOOD = 0.15;
const CLOSE = 0.6;
const HIT_REACH = 2 * STONE_RADIUS;

/**
 * The mark for a throw: { kind: 'draw', x, y } or { kind: 'hit', stoneId, x, y } (where the struck
 * stone sat at the release), or null when there is nothing to judge (a throw-through, or a path
 * that leaves play). `plan` is the AI's call; a player's throw is judged on the `preview` they
 * released on, which already shows the skip's call when they asked for one.
 */
export function markForThrow(plan, preview, stones) {
  if (plan) {
    if (plan.kind === 'throw-through') return null;
    const struck = plan.targetStoneId !== undefined ? stones.find((stone) => stone.id === plan.targetStoneId && stone.inPlay) : null;
    if (struck) return { kind: 'hit', stoneId: struck.id, x: struck.x, y: struck.y };
    return plan.target ? { kind: 'draw', x: plan.target.x, y: plan.target.y } : null;
  }
  if (!preview) return null;
  if (preview.contact) return { kind: 'hit', stoneId: preview.contact.stone.id, x: preview.contact.stone.x, y: preview.contact.stone.y };
  return preview.rest && preview.stayedInPlay ? { kind: 'draw', x: preview.rest.x, y: preview.rest.y } : null;
}

/**
 * The sweepers' call on a running `stone` from the sweep forecast `guide` ({ unswept, swept }),
 * as { text, tone } with tone 'heavy', 'light', 'line' or 'good'; null once it has struck a stone.
 * Curl runs toward +y for a clockwise turn (spin 1), so "narrow" is past the mark on that side.
 */
export function sweepersCall(mark, guide, stone, stones) {
  if (!mark || !guide || stone.touchedStone) return null;
  const held = guide.unswept;
  const swept = guide.swept;
  if (mark.kind === 'hit') {
    const target = stones.find((s) => s.id === mark.stoneId);
    if (!target || !target.inPlay) return null;
    if (held.rest.x < target.x - HIT_REACH && swept.rest.x > held.rest.x + 0.1) return { text: 'LIGHT · BRUSH!', tone: 'light' };
    const heldMiss = closestApproach(held.points, target);
    if (heldMiss < HIT_REACH * 0.8) return { text: "LINE'S GOOD", tone: 'good' };
    return closestApproach(swept.points, target) + 0.03 < heldMiss ? { text: 'CURLING · BRUSH!', tone: 'line' } : { text: 'WIDE · OFF!', tone: 'heavy' };
  }
  const long = held.rest.x - mark.x;
  if (long > WEIGHT_SLACK) return { text: 'HEAVY · OFF!', tone: 'heavy' };
  if (long < -WEIGHT_SLACK) return { text: 'LIGHT · BRUSH!', tone: 'light' };
  const narrow = (held.rest.y - mark.y) * stone.spin;
  if (narrow > LINE_SLACK && Math.abs(swept.rest.y - mark.y) < Math.abs(held.rest.y - mark.y)) return { text: 'CURLING · BRUSH!', tone: 'line' };
  if (narrow < -LINE_SLACK) return { text: 'WIDE · OFF!', tone: 'heavy' };
  return { text: "LINE'S GOOD", tone: 'good' };
}

function grade(miss) {
  return miss < GOOD ? 'good' : miss < CLOSE ? 'close' : 'off';
}

function metres(value) {
  return `${Math.abs(value).toFixed(1)} m`;
}

/**
 * The verdict on a stopped `stone` against its `mark`, from the `trail` it left: a list of cells
 * { label, text, grade } (grade 'good', 'close' or 'off'), or null when there is nothing to say
 * (no mark, or the stone left play, which the rules announce already).
 */
export function judgeThrow(mark, stone, stones, trail) {
  if (!mark || !stone.inPlay) return null;
  if (mark.kind === 'hit') {
    const target = stones.find((s) => s.id === mark.stoneId);
    const struck = target && (!target.inPlay || Math.hypot(target.x - mark.x, target.y - mark.y) > 0.02);
    if (struck) return [{ label: 'HIT', text: 'ON TARGET', grade: 'good' }, { label: 'RESULT', text: target.inPlay ? 'MOVED IT' : 'REMOVED', grade: target.inPlay ? 'close' : 'good' }];
    let best = { miss: Infinity, y: mark.y };
    for (const p of trail) {
      const miss = Math.hypot(p.x - mark.x, p.y - mark.y);
      if (miss < best.miss) best = { miss, y: p.y };
    }
    const gap = Math.max(0.01, best.miss - HIT_REACH);
    return [{ label: 'HIT', text: 'MISSED', grade: 'off' }, { label: 'LINE', text: `${metres(gap)} ${(best.y - mark.y) * stone.spin > 0 ? 'NARROW' : 'WIDE'}`, grade: grade(gap) }];
  }
  const long = stone.x - mark.x;
  const narrow = (stone.y - mark.y) * stone.spin;
  if (stone.touchedStone && Math.hypot(long, narrow) > CLOSE) return [{ label: 'DRAW', text: 'CAUGHT A STONE', grade: 'off' }];
  return [
    { label: 'WEIGHT', text: Math.abs(long) < GOOD ? 'RIGHT ON' : `${metres(long)} ${long > 0 ? 'HEAVY' : 'LIGHT'}`, grade: grade(Math.abs(long)) },
    { label: 'LINE', text: Math.abs(narrow) < GOOD * 0.8 ? 'ON LINE' : `${metres(narrow)} ${narrow > 0 ? 'NARROW' : 'WIDE'}`, grade: grade(Math.abs(narrow)) },
  ];
}
