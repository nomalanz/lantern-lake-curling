// The AI skip's call: list the shots worth playing from this lie (draws to the button and the
// four-foot, centre and corner guards, come-arounds behind guards, freezes, takeouts, hit-and-
// rolls, peels, raises and, with the hammer, a throw-through to blank), play each one out on a
// copy of the sheet several times with the release errors its level makes, and call the one whose
// lies are worth most on average. The same planner gives the player a hint.
import { RELEASE_POINT, SHEET, STONE_RADIUS, isInFreeGuardZone, isInHouse, distanceToButton } from '../core/sheet-geometry.js';
import { cloneStones, simulateUntilRest } from '../core/stone-physics.js';
import { judgeDelivery, snapshotStones, throwsPerEnd, isDecidingEnd, PROTECTED_THROWS } from '../core/match-rules.js';
import { releaseVelocity, solveDraw, solveHit } from '../core/shot-solver.js';
import { evaluatePosition } from './position-evaluator.js';

/** How cleanly each level delivers (spread of weight as a share of speed, and of line in radians) and how it chooses. */
export const AI_LEVELS = Object.freeze({
  club: { name: 'Club', weightError: 0.028, lineError: 0.0042, samples: 3, slip: 0.3 },
  provincial: { name: 'Provincial', weightError: 0.017, lineError: 0.0026, samples: 4, slip: 0.1 },
  champion: { name: 'Champion', weightError: 0.009, lineError: 0.0015, samples: 5, slip: 0 },
});

/** Draws are delivered a touch light so the sweepers can carry them: about this much speed is held back. */
const DRAW_HOLDBACK = 0.995;
const HIT_KINDS = new Set(['takeout', 'hit-and-roll', 'peel', 'raise', 'double']);

/** What ctx.team faces on this throw: its hammer, stones left after it, and the match situation. */
export function buildThrowContext(match, team) {
  return {
    team,
    hammerTeam: match.hammer,
    teamHasHammer: match.hammer === team,
    throwIndex: match.throwIndex,
    throwsLeftAfter: throwsPerEnd(match) - match.throwIndex - 1,
    deciding: isDecidingEnd(match),
    scoreDiff: match.totals[team] - match.totals[1 - team],
  };
}

export function isHitShot(plan) {
  return HIT_KINDS.has(plan.kind);
}

/** Every shot worth considering from this lie, each solved to a speed, line and turn. */
function listCandidates(stones, ctx) {
  const T = SHEET.farTeeX;
  const live = stones.filter((stone) => stone.inPlay);
  const theirs = live.filter((stone) => stone.team !== ctx.team);
  const ours = live.filter((stone) => stone.team === ctx.team);
  const theirHouse = theirs.filter(isInHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const guards = live.filter(isInFreeGuardZone).sort((a, b) => Math.abs(a.y) - Math.abs(b.y));
  const list = [];

  const draw = (x, y, kind, label) => {
    for (const spin of [1, -1]) list.push({ kind, label, target: { x, y }, ...solveDraw({ x, y }, spin) });
  };
  const hit = (stone, speed, offset, kind, label) => {
    const target = { x: stone.x, y: stone.y + offset };
    for (const spin of [1, -1]) list.push({ kind, label, target, targetStoneId: stone.id, ...solveHit(target, spin, speed) });
  };

  draw(T, 0, 'draw', 'Draw to the button');
  draw(T - 0.8, 0, 'draw', 'Draw to the top of the four-foot');
  draw(T - 0.15, 0.85, 'draw', 'Draw to the side of the four-foot');
  draw(T - 0.15, -0.85, 'draw', 'Draw to the side of the four-foot');
  if (ctx.throwsLeftAfter >= 3) {
    draw(T - 3.4, 0, 'guard', 'Centre guard');
    draw(T - 2.5, 0, 'guard', 'Tight centre guard');
    draw(T - 3.0, 0.95, 'guard', 'Corner guard');
    draw(T - 3.0, -0.95, 'guard', 'Corner guard');
  }
  for (const guard of guards.slice(0, 3)) {
    draw(Math.min(T, guard.x + 3.2), guard.y * 0.9, 'come-around', 'Come around the guard');
  }
  for (const stone of theirHouse.slice(0, 2)) {
    draw(stone.x - 2 * STONE_RADIUS - 0.04, stone.y, 'freeze', 'Freeze onto their stone');
  }
  const hitTargets = theirHouse.slice(0, 3);
  for (const stone of hitTargets) {
    hit(stone, 3.3, 0, 'takeout', 'Takeout');
    hit(stone, 2.8, 0.07, 'hit-and-roll', 'Hit and roll');
    hit(stone, 2.8, -0.07, 'hit-and-roll', 'Hit and roll');
  }
  if (ctx.throwIndex >= PROTECTED_THROWS) {
    for (const guard of guards.filter((stone) => stone.team !== ctx.team).slice(0, 2)) hit(guard, 4.1, 0, 'peel', 'Peel the guard');
  }
  for (const stone of ours.filter(isInFreeGuardZone).slice(0, 2)) {
    if (Math.abs(stone.y) < 0.9) hit(stone, 2.45, 0, 'raise', 'Raise our guard into the house');
  }
  if (ctx.teamHasHammer && ctx.throwsLeftAfter === 0) {
    for (const spin of [1, -1]) {
      const y = spin * -1.25;
      list.push({ kind: 'throw-through', label: 'Throw through to blank the end', target: { x: T, y }, ...solveHit({ x: T, y }, spin, 3.6) });
    }
  }
  return list;
}

/** Deliver `shot` with release errors drawn from `random` on a copy of the stones and value the lie it leaves. */
function playOut(stones, stoneId, shot, ctx, level, random, noiseScale) {
  const sim = cloneStones(stones);
  const thrown = sim.find((stone) => stone.id === stoneId);
  const before = snapshotStones(sim);
  const speed = shot.speed * (1 + random.gaussian(level.weightError * noiseScale));
  const angle = shot.angle + random.gaussian(level.lineError * noiseScale);
  const velocity = releaseVelocity(speed, angle);
  Object.assign(thrown, { x: RELEASE_POINT.x, y: RELEASE_POINT.y, vx: velocity.vx, vy: velocity.vy, spin: shot.spin, inPlay: true, moving: true, delivered: true, touchedStone: false });
  simulateUntilRest(sim, { dt: 1 / 90, maxTime: 45 });
  judgeDelivery(sim, thrown, before, ctx.throwIndex);
  return evaluatePosition(sim, ctx);
}

/** Value one candidate: a clean delivery counts 40%, the rest the mean of noisy ones (sweeping trims weight errors). */
function valueCandidate(stones, stoneId, shot, ctx, level, random) {
  let total = playOut(stones, stoneId, shot, ctx, level, random, 0) * 0.4;
  for (let i = 0; i < level.samples; i += 1) total += (playOut(stones, stoneId, shot, ctx, level, random, 0.6) * 0.6) / level.samples;
  shot.value = total;
}

/**
 * The shot to play with stone `stoneId` for ctx.team: { kind, label, spin, speed, angle, target,
 * targetStoneId, value, deliverSpeed }.
 */
export function planShot(stones, stoneId, ctx, level, random) {
  const job = beginShotPlan(stones, stoneId, ctx, level, random);
  let plan = null;
  while (!plan) plan = job.advance(Infinity);
  return plan;
}

/**
 * The same planning spread over frames: call advance(budgetMs) each frame until it returns the
 * plan, so the AI thinks without stalling the animation.
 */
export function beginShotPlan(stones, stoneId, ctx, level, random) {
  const frozen = cloneStones(stones);
  const all = listCandidates(frozen, ctx);
  // A drill asks only for its own kind of shot (ctx.only), when there is one to play.
  const fitting = ctx.only ? all.filter((shot) => ctx.only.includes(shot.kind)) : all;
  const candidates = fitting.length > 0 ? fitting : all;
  let next = 0;
  return {
    advance(budgetMs) {
      const start = performance.now();
      while (next < candidates.length) {
        valueCandidate(frozen, stoneId, candidates[next], ctx, level, random);
        next += 1;
        if (performance.now() - start > budgetMs) return null;
      }
      return chooseShot(candidates, level, random);
    },
  };
}

/** The best candidate by value, leaned by the skip's style (`level.bias`, points per kind); weaker levels sometimes slip to the next. */
function chooseShot(candidates, level, random) {
  const bias = level.bias ?? {};
  const leaned = (shot) => shot.value + (bias[shot.kind] ?? 0);
  candidates.sort((a, b) => leaned(b) - leaned(a));
  let choice = candidates[0];
  if (level.slip > 0 && candidates.length > 1 && random.next() < level.slip && leaned(candidates[1]) > leaned(choice) - 0.35) choice = candidates[1];
  const deliverSpeed = isHitShot(choice) || choice.kind === 'throw-through' ? choice.speed : choice.speed * DRAW_HOLDBACK;
  return { ...choice, deliverSpeed, turnName: choice.spin > 0 ? 'clockwise' : 'counter-clockwise', alternatives: candidates.length };
}

/** Where along the line of delivery the skip holds the broom for a shot: on that line, level with the tee. */
export function broomForShot(angle) {
  const x = SHEET.farTeeX;
  return { x, y: RELEASE_POINT.y + Math.tan(angle) * (x - RELEASE_POINT.x) };
}
