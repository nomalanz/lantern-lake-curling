// How good a lie of stones is for one team, as an AI skip reads it. With no stones left the end is
// decided: the points, plus what the hammer is worth next end (so the team with the hammer would
// rather blank than take one, and the other team would rather force them to one than blank).
// Mid-end it weighs who is shot and by how much, stones nearer the button, stones covered by a
// guard, and the guards each side wants early (centre guards for the team without the hammer,
// an open centre for the team with it), trusting the count more as fewer stones remain.
import { scoreEnd } from '../core/match-rules.js';
import { HOUSE, SHEET, STONE_RADIUS, isInFreeGuardZone } from '../core/sheet-geometry.js';

/** About what last-stone advantage is worth in points over an end. */
export const HAMMER_VALUE = 0.6;
const RANK_WEIGHTS = [1, 0.65, 0.45, 0.3, 0.2, 0.15, 0.1, 0.1];
const COVER_LANE = 0.3;

/**
 * Value of an end's final result for ctx.team: `net` points (positive when it scores, negative
 * when the other team does). In the deciding end, winning or losing the match is all that counts.
 */
export function endOutcomeValue(net, ctx) {
  const hammerNext = net > 0 ? false : net < 0 ? true : ctx.teamHasHammer;
  if (ctx.deciding) {
    const margin = ctx.scoreDiff + net;
    if (margin > 0) return 8 + Math.min(margin, 4) * 0.25;
    if (margin < 0) return -8 + Math.max(margin, -4) * 0.25;
    return hammerNext ? 1.5 : -1.5;
  }
  return net + (hammerNext ? HAMMER_VALUE : -HAMMER_VALUE);
}

/** Net points for ctx.team if the end stopped now. */
export function netCount(stones, team) {
  const result = scoreEnd(stones);
  if (result.team === -1) return 0;
  return result.team === team ? result.points : -result.points;
}

/** Whether another stone in play sits in front of `stone`, in its lane, shielding it from a takeout. */
function isCovered(stone, live) {
  return live.some((g) => g !== stone && g.x < stone.x - 2 * STONE_RADIUS && g.x > SHEET.farHogX && Math.abs(g.y - stone.y) < COVER_LANE);
}

/**
 * Value of the stones' lie for ctx.team. ctx: { team, hammerTeam, teamHasHammer, throwsLeftAfter,
 * deciding, scoreDiff }.
 */
export function evaluatePosition(stones, ctx) {
  const result = scoreEnd(stones);
  const net = result.team === -1 ? 0 : result.team === ctx.team ? result.points : -result.points;
  if (ctx.throwsLeftAfter <= 0) return endOutcomeValue(net, ctx);

  const live = stones.filter((stone) => stone.inPlay);
  const side = (stone) => (stone.team === ctx.team ? 1 : -1);
  const certainty = 1 - ctx.throwsLeftAfter / 16;
  // An open stone early in an end is easily taken out; a covered one is worth its full place.
  const openShare = 0.2 + 0.8 * certainty * certainty;
  let positional = 0;
  result.ranked.forEach((entry, rank) => {
    const closeness = 1 - (0.5 * entry.distance) / (HOUSE.twelveFoot + STONE_RADIUS);
    const covered = isCovered(entry.stone, live);
    positional += side(entry.stone) * (RANK_WEIGHTS[rank] ?? 0.08) * closeness * (covered ? 1 : openShare);
    if (covered) positional += side(entry.stone) * (rank === 0 ? 0.3 : 0.15);
  });

  if (ctx.throwsLeftAfter >= 3) {
    const withoutHammer = 1 - ctx.hammerTeam;
    const early = ctx.throwsLeftAfter >= 9 ? 1 : 0.65;
    for (const guard of live) {
      if (!isInFreeGuardZone(guard)) continue;
      const centre = Math.abs(guard.y) < 0.55;
      let forTeamWithoutHammer;
      if (centre) forTeamWithoutHammer = guard.team === withoutHammer ? 0.55 : 0.15;
      else forTeamWithoutHammer = guard.team === ctx.hammerTeam ? -0.4 : 0.05;
      positional += (ctx.team === withoutHammer ? 1 : -1) * forTeamWithoutHammer * early;
    }
  }

  return positional * (1 - 0.5 * certainty) + endOutcomeValue(net, ctx) * certainty * 0.7;
}
