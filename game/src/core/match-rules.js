// The rules of a curling match: ends of eight stones a team thrown alternately (the team without
// the hammer first), scoring by the stones closer to the button than any of the other team's,
// the hammer passing to the team that did not score (a blank end keeps it where it is), the hog
// line, the five-rock free guard zone rule, and an extra end when the score is level.
import { distanceToButton, hasClearedHogLine, isInFreeGuardZone, isInHouse } from './sheet-geometry.js';
import { createStone } from './stone-physics.js';

/** Stones thrown before the sixth of an end cannot knock an opponent's guard out of play. */
export const PROTECTED_THROWS = 5;

/** A new match: `endsPlanned` ends, `firstHammer` the team (0 or 1) with last stone in the first end. */
export function createMatch({ endsPlanned = 4, stonesPerTeam = 8, firstHammer = 1 } = {}) {
  const match = {
    endsPlanned,
    stonesPerTeam,
    endNumber: 0,
    hammer: firstHammer,
    linescore: [[], []],
    totals: [0, 0],
    throwIndex: 0,
    stones: [],
    finished: false,
    winner: -1,
  };
  startEnd(match);
  return match;
}

/** Rack both teams' stones for the next end. */
export function startEnd(match) {
  match.endNumber += 1;
  match.throwIndex = 0;
  match.stones = [];
  for (let n = 1; n <= match.stonesPerTeam; n += 1) {
    match.stones.push(createStone(0, n));
    match.stones.push(createStone(1, n));
  }
}

export function throwsPerEnd(match) {
  return match.stonesPerTeam * 2;
}

/** The team delivering the current stone: the team without the hammer leads, then they alternate. */
export function currentThrower(match) {
  return match.throwIndex % 2 === 0 ? 1 - match.hammer : match.hammer;
}

/** The next stone in `team`'s rack, or null when all have been delivered. */
export function nextStoneFor(match, team) {
  return match.stones.find((stone) => stone.team === team && !stone.delivered) ?? null;
}

export function stonesLeft(match, team) {
  return match.stones.filter((stone) => stone.team === team && !stone.delivered).length;
}

export function isEndComplete(match) {
  return match.throwIndex >= throwsPerEnd(match);
}

/** Whether this end is the last one planned, or an extra end (both decide the match). */
export function isDecidingEnd(match) {
  return match.endNumber >= match.endsPlanned;
}

/**
 * Who scores and how many: the team with the stone nearest the button counts every stone of
 * theirs in the house nearer than the other team's nearest. Returns { team (-1 for a blank),
 * points, counting (the scoring stones, nearest first), ranked (all stones in the house) }.
 */
export function scoreEnd(stones) {
  const ranked = stones
    .filter((stone) => stone.inPlay && isInHouse(stone))
    .map((stone) => ({ stone, distance: distanceToButton(stone) }))
    .sort((a, b) => a.distance - b.distance);
  if (ranked.length === 0) return { team: -1, points: 0, counting: [], ranked };
  const team = ranked[0].stone.team;
  const counting = [];
  for (const entry of ranked) {
    if (entry.stone.team !== team) break;
    counting.push(entry.stone);
  }
  return { team, points: counting.length, counting, ranked };
}

/** Where every stone was before a throw, so a broken free guard zone rule can put them back. */
export function snapshotStones(stones) {
  return stones.map((stone) => ({ id: stone.id, x: stone.x, y: stone.y, inPlay: stone.inPlay, angle: stone.angle }));
}

/**
 * Apply the rules once a delivered stone and everything it moved has come to rest. Returns the
 * violation found ('hog', 'guard zone' or ''), having removed or restored stones to match.
 */
export function judgeDelivery(stones, thrown, before, throwIndex) {
  if (thrown.inPlay && !hasClearedHogLine(thrown) && !thrown.touchedStone) {
    thrown.inPlay = false;
    thrown.outReason = 'hog line';
    return 'hog';
  }
  if (throwIndex < PROTECTED_THROWS) {
    const brokeGuardZone = before.some((was) => {
      if (!was.inPlay) return false;
      const stone = stones.find((s) => s.id === was.id);
      return stone && stone.team !== thrown.team && !stone.inPlay && isInFreeGuardZone(was);
    });
    if (brokeGuardZone) {
      for (const was of before) {
        const stone = stones.find((s) => s.id === was.id);
        if (!stone) continue;
        stone.x = was.x;
        stone.y = was.y;
        stone.inPlay = was.inPlay;
        stone.angle = was.angle;
        stone.vx = 0;
        stone.vy = 0;
        stone.moving = false;
        if (was.inPlay) stone.outReason = '';
      }
      thrown.inPlay = false;
      thrown.outReason = 'free guard zone';
      return 'guard zone';
    }
  }
  return '';
}

/** Record an end's result: the linescore, totals and hammer; then rack the next end or finish the match. */
export function recordEnd(match, result) {
  const points = [0, 0];
  if (result.team >= 0) points[result.team] = result.points;
  match.linescore[0].push(points[0]);
  match.linescore[1].push(points[1]);
  match.totals[0] += points[0];
  match.totals[1] += points[1];
  if (result.team >= 0) match.hammer = 1 - result.team;
  if (match.endNumber >= match.endsPlanned && match.totals[0] !== match.totals[1]) {
    match.finished = true;
    match.winner = match.totals[0] > match.totals[1] ? 0 : 1;
    return;
  }
  startEnd(match);
}
