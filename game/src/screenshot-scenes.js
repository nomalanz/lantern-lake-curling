// The screenshot scenes behind ?shot=: each plays a real match (eight ends) or skills challenge
// forward with the game's own rules and physics, the Ravens AI on one side and an autopilot
// calling the Loons' shots with the same planner (and sweeping with the same sweep controller),
// until the moment the scene wants:
//   cover - a crowded house late in an end, a Loons draw swept hard right into it
//   aim   - the Loons calling a shot: the skip's call and its curling path on the ice
//   guard - an early stone of an end, the free guard zone marked on the ice
//   drill - the Come-Around challenge half played: the card, the ring points, the next call
//   delivery - mid-sheet in the wide view, a Loons draw running, its speed and a sweeper's call
//   sweep - a Loons takeout under the brooms against Corvin Hale (the hitter), as it strikes
//   end   - the measure at the end of an end, the score being announced
// The autopilot asks its skip for every call (as a player pressing T would), so the call plate
// names the shot being played.
import { AI_LEVELS, broomForShot, isHitShot, planShot } from './ai/shot-planner.js';
import { decideSweep } from './ai/sweep-controller.js';
import { nextStoneFor } from './core/match-rules.js';
import { RELEASE_POINT, SHEET, STONE_RADIUS, isInHouse } from './core/sheet-geometry.js';
import { createSeededRandom } from './core/seeded-random.js';
import { releaseVelocity, solveDraw } from './core/shot-solver.js';
import { traceSoloPath } from './core/stone-physics.js';
import { weightForSpeed } from './core/weight-scale.js';
import { PHASE, currentAim, isHumanTurn, startMatch, throwContext, thrower } from './game/match-session.js';

/** The match every scene plays unless it says otherwise. */
const MATCH = { mode: 'cpu', level: 'provincial', ends: 8, skip: 'steady' };

const TICK = 1 / 30;
const MAX_TICKS = 60000;
const DRAW_KINDS = new Set(['draw', 'come-around', 'freeze']);

/** Stones in play for each team, and how many lie in the house. */
function lieCounts(state) {
  const live = state.match.stones.filter((stone) => stone.inPlay && !stone.moving);
  return { total: live.length, loons: live.filter((s) => s.team === 0).length, ravens: live.filter((s) => s.team === 1).length, house: live.filter(isInHouse).length };
}

function busyHouse(state, minimum) {
  const lie = lieCounts(state);
  return lie.total >= minimum && lie.loons >= 2 && lie.ravens >= 2 && lie.house >= 2;
}

/** A stone other than the delivered one has just been set moving: the shooter has struck it. */
function justStruck(state) {
  return state.match.stones.some((stone) => stone.inPlay && stone !== state.active && stone.moving);
}

const SCENES = {
  cover: {
    target: (s) => s.match.endNumber >= 2 && s.match.throwIndex >= 9 && busyHouse(s, 6),
    openDraw: true,
    // Light enough that the sweepers' read agrees with the skip's HURRY HARD.
    light: 0.979,
    // The brooms go down where the house view begins, so the whole swept lane is on screen.
    sweepFrom: 32,
    // Brooms down at the top of the house with pace still on the stone, ideally just as the skip calls.
    done: (s, target) => {
      if (!target || s.phase !== PHASE.RUN || s.active.team !== 0 || s.sweepLevel < 0.9) return false;
      const freshCall = s.callout && s.clock - s.callout.time < 0.8;
      return (s.active.x >= 37.2 && Math.hypot(s.active.vx, s.active.vy) > 0.25 && freshCall) || s.active.x >= 38.3;
    },
  },
  aim: {
    target: (s) => s.match.endNumber >= 2 && busyHouse(s, 5),
    stopInAim: true,
    openDraw: true,
  },
  guard: {
    // Early in an end, while the five-rock rule protects the guards.
    target: (s) => s.match.throwIndex >= 2 && s.match.stones.some((stone) => stone.inPlay),
    stopInAim: true,
  },
  drill: {
    start: { mode: 'skills', drill: 'comeAround' },
    target: (s) => s.drill.scores.length >= 4 && s.drill.scores.filter((points) => points > 0).length >= 2,
    stopInAim: true,
  },
  delivery: {
    // Later in the match, so the linescore has a few ends on it; a draw thrown a touch light.
    target: (s) => s.match.endNumber >= 3 && s.match.throwIndex >= 4,
    openDraw: true,
    light: 0.975,
    // Between the hog lines, a moment after a sweeper has made a call.
    done: (s, target) => {
      if (!target || s.phase !== PHASE.RUN || s.active.team !== 0 || !s.sweeperCall) return false;
      const age = s.clock - s.sweeperCall.time;
      return s.active.x >= 19 && s.active.x <= 27 && age > 0.15 && age < 0.7;
    },
  },
  sweep: {
    start: { ...MATCH, skip: 'hitter' },
    target: (s) => s.match.throwIndex >= 5 && busyHouse(s, 4),
    // Only a throw the skip calls as a hit into the house.
    planFits: (plan) => isHitShot(plan) && plan.kind !== 'peel',
    sweepFrom: 27,
    done: (s, target) => target && s.phase === PHASE.RUN && s.active.team === 0 && s.sweepLevel > 0.5 && justStruck(s),
  },
  end: {
    holdReview: (s) => s.endResult && s.endResult.points >= 2 && lieCounts(s).total >= 5,
    done: (s) => s.phase === PHASE.END_REVIEW && s.phaseTime >= 2.2 && SCENES.end.holdReview(s),
  },
};

/** A draw into the house whose path stays clear of every stone until it reaches the house. */
function openDraw(state, preferredSpin) {
  const live = state.match.stones.filter((stone) => stone.inPlay);
  const T = SHEET.farTeeX;
  const targets = [
    [T - 0.25, 0.3],
    [T - 0.25, -0.3],
    [T, 0.65],
    [T, -0.65],
    [T - 0.7, 0],
    [T + 0.4, 0.9],
    [T + 0.4, -0.9],
    [T - 0.9, 0.5],
    [T - 0.9, -0.5],
    [T + 0.9, 0.2],
    [T + 0.9, -0.2],
    [T - 1.2, 1.0],
    [T - 1.2, -1.0],
  ];
  for (const spin of [preferredSpin, -preferredSpin]) {
    for (const [x, y] of targets) {
      const shot = solveDraw({ x, y }, spin);
      const v = releaseVelocity(shot.speed, shot.angle);
      const path = traceSoloPath(RELEASE_POINT.x, RELEASE_POINT.y, v.vx, v.vy, spin, { sampleEvery: 0.05 });
      const gap = (p) => Math.min(...live.map((stone) => Math.hypot(stone.x - p.x, stone.y - p.y)));
      const blocked = path.points.some((p) => gap(p) < 2 * STONE_RADIUS + 0.06);
      if (blocked) continue;
      const passesGuard = path.points.some((p) => p.x > SHEET.farHogX && p.x < 38.2 && gap(p) < 0.75);
      const label = passesGuard ? 'Come around the guard' : y === 0 ? 'Draw to the top of the four-foot' : 'Draw into the four-foot';
      return { ...shot, kind: passesGuard ? 'come-around' : 'draw', label, target: { x, y }, targetStoneId: undefined, deliverSpeed: shot.speed };
    }
  }
  return null;
}

/** Whether a planned shot's unswept path runs into a stone before reaching the house. */
function pathIsBlocked(state, plan) {
  const v = releaseVelocity(plan.deliverSpeed, plan.angle);
  const path = traceSoloPath(RELEASE_POINT.x, RELEASE_POINT.y, v.vx, v.vy, plan.spin, { sampleEvery: 0.05 });
  const live = state.match.stones.filter((stone) => stone.inPlay);
  return path.points.some((p) => live.some((stone) => Math.hypot(stone.x - p.x, stone.y - p.y) < 2 * STONE_RADIUS));
}

/** The autopilot's call for the Loons: the planner's shot, or for a scene throw an open draw for the sweepers to carry. */
function pilotPlan(state, random, scene, isTarget) {
  const team = thrower(state);
  const stone = nextStoneFor(state.match, team);
  let plan = planShot(state.match.stones, stone.id, throwContext(state, team), AI_LEVELS.champion, random);
  if (isTarget && scene.openDraw && (!DRAW_KINDS.has(plan.kind) || pathIsBlocked(state, plan))) plan = openDraw(state, plan.spin) ?? plan;
  if (isTarget && scene.light) plan = { ...plan, deliverSpeed: plan.deliverSpeed * scene.light };
  return plan;
}

/**
 * Play the match forward to the scene's moment. Returns { time, reached, end, throwIndex }: the
 * clock to paint at and whether the moment was found.
 */
export function stageScene(name, state, step) {
  if (name === 'title' || name === 'help') {
    // The title menu itself, set up for Lantern Tour (Night 1 lit, Night 2 up next) with sample
    // drill bests in memory only (persist is false for ?shot=, so localStorage is never touched).
    Object.assign(state.menu, { ...MATCH, mode: 'tour', skip: 'hitter' });
    state.progress = {
      drills: {
        draw: { best: 18, stars: 1 },
        takeout: { best: 31, stars: 3 },
        comeAround: { best: 20, stars: 2 },
      },
      tour: {
        wins: [true, false, false],
        results: [{ loons: 5, ravens: 3, won: true }, null, null],
        cups: 0,
      },
    };
    state.helpOpen = name === 'help';
    return { time: 4, reached: true };
  }
  const scene = SCENES[name] ?? SCENES.cover;
  startMatch(state, scene.start ?? MATCH);
  // Plan each AI shot within one tick, so when it throws (and so every animation's clock) never
  // depends on how fast this machine is. The shots chosen are the same either way.
  state.planBudgetMs = Infinity;
  const random = createSeededRandom(state.seed * 7 + 3);
  const finish = (reached) => ({ time: state.clock, reached, end: state.match.endNumber, throwIndex: state.match.throwIndex, lie: lieCounts(state) });
  let plan = null;
  let planFor = '';
  let fittingThrow = '';
  for (let tick = 0; tick < MAX_TICKS && state.phase !== PHASE.MATCH_OVER; tick += 1) {
    const key = `${state.match.endNumber}:${state.match.throwIndex}`;
    const wanted = scene.target ? scene.target(state) : false;
    const intents = { throwPressed: false, sweepHeld: false, skipPressed: true, hintPressed: false };
    if (state.phase === PHASE.AIM && isHumanTurn(state) && planFor !== key) {
      plan = pilotPlan(state, random, scene, wanted);
      planFor = key;
      fittingThrow = wanted && (!scene.planFits || scene.planFits(plan)) ? key : '';
      const aim = currentAim(state);
      aim.broom = broomForShot(plan.angle);
      aim.weight = weightForSpeed(plan.deliverSpeed);
      aim.spin = plan.spin;
      state.hint = plan;
    }
    // A scene that wants a certain kind of call targets only the throw that got one.
    const target = scene.planFits ? fittingThrow === key : wanted;
    if (state.phase === PHASE.AIM && isHumanTurn(state)) {
      if (scene.stopInAim && target) {
        // The player takes a moment over the call: the camera settles on the house and the broom.
        for (let t = 0; t < 2.5; t += 1 / 60) step(1 / 60, intents);
        return finish(true);
      }
      intents.throwPressed = true;
    }
    if (state.phase === PHASE.RUN && state.active && state.active.team === 0) {
      intents.sweepHeld = target && scene.sweepFrom ? state.active.x > scene.sweepFrom : decideSweep(state.active, plan, state.match.stones) > 0;
    }
    if (scene.holdReview && state.phase === PHASE.END_REVIEW && scene.holdReview(state)) intents.skipPressed = false;
    state.fastForward = !target && state.phase === PHASE.RUN;
    step(TICK, intents);
    if (scene.done && scene.done(state, target)) return finish(true);
  }
  return finish(false);
}
