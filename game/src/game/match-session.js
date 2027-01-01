// One sitting at Lantern Lake: the title menu, the coin toss for the hammer, and every throw of
// the match in phases (the skip calls the shot, the thrower slides out and releases, the stone
// runs while the sweepers work, everything settles and the rules are applied), the scoring of
// each end and the result. A skills challenge runs through the same phases, one shooter and a
// card of eight scored stones. Humans steer through intents; the AI skip plans across frames.
import { SHEET, RELEASE_POINT } from '../core/sheet-geometry.js';
import { anyStoneMoving, stepStones } from '../core/stone-physics.js';
import * as rules from '../core/match-rules.js';
import { releaseVelocity } from '../core/shot-solver.js';
import { speedForWeight, weightForSpeed, weightForStopX } from '../core/weight-scale.js';
import { createSeededRandom } from '../core/seeded-random.js';
import { AI_LEVELS, beginShotPlan, broomForShot, buildThrowContext } from '../ai/shot-planner.js';
import { DEFAULT_STYLE, SKIP_STYLES, styledLevel } from '../ai/skip-styles.js';
import { decideSweep, forecastStone } from '../ai/sweep-controller.js';
import { aimAngle, aimKey, computeAimPreview } from './aim-preview.js';
import { nameShotCall } from './shot-call.js';
import { judgeThrow, markForThrow, sweepersCall } from './sweep-talk.js';
import { DRILLS, DRILL_STONES, createDrill, drillStars, scoreDrillStone, setUpDrillStone } from './skills-drills.js';
import { emptyProgress, loadProgress, nextTourNight, recordDrillScore, recordTourMatch, resetTourRun, saveProgress } from './progress-store.js';
import { TEAMS, crewForStone } from './team-identity.js';

/** The three nights of Lantern Tour: Wren (steady), Corvin (hitter), Sable (architect). */
export const TOUR_NIGHTS = Object.freeze(['steady', 'hitter', 'architect']);

export const PHASE = Object.freeze({
  TITLE: 'title',
  TOSS: 'toss',
  AIM: 'aim',
  DELIVER: 'deliver',
  RUN: 'run',
  SETTLE: 'settle',
  END_REVIEW: 'end-review',
  MATCH_OVER: 'match-over',
});

/** Game seconds per real second: a draw that takes 29 s on real ice runs in under 10. */
export const TIME_SCALE = 3;
const FAST_FORWARD = 3.5;
const PHYSICS_STEP = 1 / 240;
/** The player's release is good but human: this spread of weight (share of speed) and line (radians). */
const PLAYER_RELEASE = { weightError: 0.011, lineError: 0.0016 };
const TOSS_PAUSE = 2.8;
const SETTLE_PAUSE = 1.2;
const REVIEW_PAUSE = 5;
const AI_AIM_TIME = 1.0;
const AI_MIN_THINK = 1.2;
const PLAN_BUDGET_MS = 7;
const SWEEP_RAMP = 6;
const SWEEP_CALLS = ['HARD!', 'HURRY HARD!', 'KEEP GOING!', 'SWEEP!'];
/** The sweepers hold a call this long before changing it, and repeat one that still stands. */
const SWEEPER_HOLD = 0.9;
const SWEEPER_REPEAT = 2.6;

const BUTTON_WEIGHT = weightForStopX(SHEET.farTeeX);

function defaultAim(team) {
  const spin = team === 0 ? 1 : -1;
  return { broom: { x: SHEET.farTeeX, y: -spin * 1.1 }, weight: BUTTON_WEIGHT, spin };
}

export function createSession(seed, { persist = true } = {}) {
  return {
    seed,
    random: createSeededRandom(seed),
    phase: PHASE.TITLE,
    phaseTime: 0,
    clock: 0,
    menu: { mode: 'cpu', level: 'provincial', ends: 4, skip: DEFAULT_STYLE, drill: 'draw' },
    mode: 'cpu',
    levelKey: 'provincial',
    /** The Ravens' skip (a key of SKIP_STYLES), the active drill scorecard, and any Lantern Tour run. */
    skipKey: DEFAULT_STYLE,
    drill: null,
    drillRecord: null,
    tour: null,
    persistProgress: persist,
    progress: persist ? loadProgress() : emptyProgress(),
    humans: [true, false],
    match: null,
    aim: [defaultAim(0), defaultAim(1)],
    preview: null,
    previewKey: '',
    plan: null,
    planJob: null,
    /** Milliseconds of planning per frame; the screenshot scenes lift it so stills never depend on CPU speed. */
    planBudgetMs: PLAN_BUDGET_MS,
    planReadyAt: 0,
    aiFrom: null,
    hint: null,
    hintJob: null,
    call: null,
    active: null,
    delivery: null,
    before: null,
    sweepWanted: 0,
    sweepLevel: 0,
    sweepTimer: 0,
    sweptAny: false,
    sweepGuide: null,
    guideTimer: 0,
    trail: [],
    trailTimer: 0,
    endTrails: [],
    events: [],
    notice: null,
    callout: null,
    /** The running throw's mark, the sweepers' latest call on it, and the verdict once it stops (see sweep-talk). */
    mark: null,
    sweeperCall: null,
    verdict: null,
    releaseNote: '',
    endResult: null,
    lie: null,
    fastForward: false,
    paused: false,
    helpOpen: false,
  };
}

function enterPhase(state, phase) {
  state.phase = phase;
  state.phaseTime = 0;
}

function showNotice(state, title, sub, tone = 'info', duration = 2.6) {
  state.notice = { title, sub, tone, time: state.clock, duration };
}

function showCallout(state, text, team) {
  state.callout = { text, team, time: state.clock };
}

export function thrower(state) {
  return rules.currentThrower(state.match);
}

export function isHumanTurn(state) {
  return state.match !== null && state.humans[thrower(state)];
}

/**
 * Start from the menu's choices. `mode`: 'cpu' (Loons vs the Ravens AI), 'tour' (three-night
 * Lantern Tour vs Wren, Corvin and Sable in sequence), 'duo' (two players on one keyboard),
 * 'demo' (AI vs AI) or 'skills' (a challenge card, `drill` a key of DRILLS); `skip` picks the
 * Ravens' skip (a key of SKIP_STYLES).
 */
export function startMatch(state, { mode = 'cpu', level = 'provincial', ends = 4, skip = DEFAULT_STYLE, drill = 'draw', tourNight = null, freshTour = false } = {}) {
  state.mode = mode;
  state.levelKey = level;
  if (mode === 'tour') {
    if (freshTour || (tourNight === null && state.progress.tour.wins.every(Boolean))) {
      resetTourRun(state.progress);
      if (state.persistProgress) saveProgress(state.progress);
    }
    const night = Number.isInteger(tourNight) ? Math.max(0, Math.min(TOUR_NIGHTS.length - 1, tourNight)) : nextTourNight(state.progress.tour);
    skip = TOUR_NIGHTS[night];
    state.tour = {
      night,
      wins: [...state.progress.tour.wins],
      results: state.progress.tour.results.map((r) => (r ? { ...r } : null)),
      champion: false,
      cups: state.progress.tour.cups,
    };
  } else {
    state.tour = null;
  }
  state.skipKey = SKIP_STYLES[skip] ? skip : DEFAULT_STYLE;
  state.humans = mode === 'cpu' || mode === 'tour' || mode === 'skills' ? [true, false] : mode === 'duo' ? [true, true] : [false, false];
  state.aim = [defaultAim(0), defaultAim(1)];
  state.endTrails = [];
  state.lie = null;
  state.endResult = null;
  state.verdict = null;
  state.drillRecord = null;
  resetThrowState(state);
  enterPhase(state, PHASE.TOSS);
  if (mode === 'skills') {
    // One shooter (the Loons throw every stone) and a card of eight.
    state.drill = createDrill(DRILLS[drill] ? drill : 'draw');
    state.match = rules.createMatch({ endsPlanned: 1, firstHammer: 1 });
    setUpDrillStone(state.drill, state.match.stones, 0);
    showNotice(state, 'SKILLS CHALLENGE', `${DRILLS[state.drill.key].name}: ${DRILLS[state.drill.key].blurb}`, 'gold', TOSS_PAUSE);
  } else {
    state.drill = null;
    const tossWinner = state.random.next() < 0.5 ? 0 : 1;
    state.match = rules.createMatch({ endsPlanned: ends, firstHammer: tossWinner });
    if (mode === 'tour') {
      const rival = SKIP_STYLES[state.skipKey];
      showNotice(state, `LANTERN TOUR · NIGHT ${state.tour.night + 1}/3`, `vs ${rival.name} (${rival.title}) · ${TEAMS[tossWinner].name} take the hammer`, 'gold', TOSS_PAUSE);
    } else {
      showNotice(state, 'COIN TOSS', `${TEAMS[tossWinner].name} win the toss and take the hammer`, 'gold', TOSS_PAUSE);
    }
  }
  state.events.push({ type: 'toss' });
}

/** The Ravens' skip when the AI leads them, or null for the club's own skip (two players). */
export function ravensSkip(state) {
  return state.mode === 'cpu' || state.mode === 'tour' || state.mode === 'demo' ? SKIP_STYLES[state.skipKey] : null;
}

/** Who throws `stone`, who holds the broom and who sweeps, by the rotation (see crewForStone). */
export function crewFor(state, stone) {
  return crewForStone(stone.team, stone.number, stone.team === 1 ? ravensSkip(state) : null);
}

/**
 * What the planner weighs for `team`'s throw. A drill stone is played as a last stone with guards
 * still protected (so knocking the guard away scores badly), and only the drill's kinds of shot.
 */
export function throwContext(state, team) {
  if (!state.drill) return buildThrowContext(state.match, team);
  const only = DRILLS[state.drill.key].kinds;
  return { team, hammerTeam: 1, teamHasHammer: false, throwIndex: rules.PROTECTED_THROWS - 1, throwsLeftAfter: 0, deciding: false, scoreDiff: 0, only };
}

/** The planner's level for an AI team: the Ravens play in their skip's style. */
function aiLevel(state, team) {
  return styledLevel(AI_LEVELS[state.levelKey], team === 1 ? state.skipKey : DEFAULT_STYLE);
}

export function returnToTitle(state) {
  state.match = null;
  state.paused = false;
  enterPhase(state, PHASE.TITLE);
}

function resetThrowState(state) {
  state.plan = null;
  state.planJob = null;
  state.aiFrom = null;
  state.hint = null;
  state.hintJob = null;
  state.call = null;
  state.active = null;
  state.delivery = null;
  state.sweepWanted = 0;
  state.sweepLevel = 0;
  state.sweptAny = false;
  state.sweepGuide = null;
  state.mark = null;
  state.sweeperCall = null;
  state.trail = [];
  state.previewKey = '';
  state.preview = null;
  state.releaseNote = '';
}

/** The skip's broom, weight and turn for the team on the hack. */
export function currentAim(state) {
  return state.aim[thrower(state)];
}

function refreshPreview(state) {
  const aim = currentAim(state);
  const key = aimKey(aim, state.match.stones);
  if (key === state.previewKey) return;
  state.previewKey = key;
  state.preview = computeAimPreview(state.match.stones, aim);
}

/** Ask the planner for a shot for the human team (the skip's call); it is applied to the aim when ready. */
export function requestHint(state) {
  if (state.phase !== PHASE.AIM || !isHumanTurn(state) || state.hintJob) return;
  const team = thrower(state);
  const stone = rules.nextStoneFor(state.match, team);
  state.hintJob = beginShotPlan(state.match.stones, stone.id, throwContext(state, team), AI_LEVELS.champion, createSeededRandom(state.seed + state.match.throwIndex * 31 + state.match.endNumber * 977));
}

/** Whether the aim is still the one `plan` set (the player took the skip's call without changing it). */
function aimFollowsPlan(aim, plan) {
  if (!plan) return false;
  const broom = broomForShot(plan.angle);
  return aim.spin === plan.spin && Math.hypot(aim.broom.x - broom.x, aim.broom.y - broom.y) < 0.01 && Math.abs(aim.weight - weightForSpeed(plan.deliverSpeed)) < 0.25;
}

function applyPlanToAim(aim, plan) {
  aim.broom = broomForShot(plan.angle);
  aim.weight = weightForSpeed(plan.deliverSpeed);
  aim.spin = plan.spin;
}

function updateAim(state, intents) {
  const team = thrower(state);
  const aim = state.aim[team];
  if (state.humans[team]) {
    if (intents.hintPressed) requestHint(state);
    if (state.hintJob) {
      const plan = state.hintJob.advance(state.planBudgetMs);
      if (plan) {
        state.hintJob = null;
        state.hint = plan;
        applyPlanToAim(aim, plan);
        state.events.push({ type: 'hint' });
      }
    }
    refreshPreview(state);
    if (intents.throwPressed) beginDelivery(state, speedForWeight(aim.weight), aimAngle(aim.broom), aim.spin);
    return;
  }
  if (!state.plan && !state.planJob) {
    const stone = rules.nextStoneFor(state.match, team);
    state.planJob = beginShotPlan(state.match.stones, stone.id, throwContext(state, team), aiLevel(state, team), state.random);
  }
  if (state.planJob) {
    const plan = state.planJob.advance(state.planBudgetMs);
    if (plan) {
      state.plan = plan;
      state.planJob = null;
      state.planReadyAt = Math.max(state.phaseTime, AI_MIN_THINK * 0.5);
      state.aiFrom = { broom: { ...aim.broom }, weight: aim.weight };
      aim.spin = plan.spin;
    }
  }
  if (state.plan) {
    const share = Math.min(1, Math.max(0, (state.phaseTime - state.planReadyAt) / AI_AIM_TIME));
    const ease = share * share * (3 - 2 * share);
    const target = broomForShot(state.plan.angle);
    aim.broom = { x: state.aiFrom.broom.x + (target.x - state.aiFrom.broom.x) * ease, y: state.aiFrom.broom.y + (target.y - state.aiFrom.broom.y) * ease };
    aim.weight = state.aiFrom.weight + (weightForSpeed(state.plan.deliverSpeed) - state.aiFrom.weight) * ease;
    refreshPreview(state);
    if (share >= 1 && state.phaseTime > AI_MIN_THINK + AI_AIM_TIME) beginDelivery(state, state.plan.deliverSpeed, state.plan.angle, state.plan.spin);
  }
}

/** Describe a release error the way a skip would: heavy or light, and wide or narrow of the broom. */
function describeRelease(weightShare, lineShift, spin) {
  const weight = Math.abs(weightShare) < 0.006 ? 'weight right on' : weightShare > 0 ? 'a touch heavy' : 'a touch light';
  // Wide is away from the way the stone curls; inside (narrow) is toward it.
  const wide = lineShift * -spin;
  const line = Math.abs(lineShift) < 0.0012 ? 'on the broom' : wide > 0 ? 'wide of the broom' : 'inside the broom';
  return `Release: ${weight}, ${line}`;
}

function beginDelivery(state, speed, angle, spin) {
  const match = state.match;
  const team = thrower(state);
  const stone = rules.nextStoneFor(match, team);
  state.before = rules.snapshotStones(match.stones);
  const spread = state.humans[team] ? PLAYER_RELEASE : AI_LEVELS[state.levelKey];
  const weightShare = state.random.gaussian(spread.weightError);
  const lineShift = state.random.gaussian(spread.lineError);
  Object.assign(stone, { delivered: true, inPlay: true, moving: false, spin, x: SHEET.hackX + 0.5, y: 0, vx: 0, vy: 0, angle: 0, touchedStone: false, outReason: '' });
  state.active = stone;
  state.delivery = { stone, speed: speed * (1 + weightShare), angle: angle + lineShift, spin, carried: 0, throwerX: SHEET.hackX, throwerSpeed: 0, released: false };
  state.releaseNote = state.humans[team] ? describeRelease(weightShare, lineShift, spin) : '';
  // The call plate keeps naming the shot while the stone runs.
  state.call = { team, ...nameShotCall(state.humans[team] ? state.hint : state.plan, state.aim[team], TEAMS[1 - team].name) };
  // What the sweepers will judge it against: the AI's plan, the skip's call if the player threw it
  // as called, or else the path the player released on.
  const called = state.humans[team] ? (aimFollowsPlan(state.aim[team], state.hint) ? state.hint : null) : state.plan;
  state.mark = markForThrow(called, state.preview, match.stones);
  state.sweeperCall = null;
  state.verdict = null;
  state.trail = [];
  state.trailTimer = 0;
  state.sweepLevel = 0;
  state.sweepWanted = 0;
  state.sweptAny = false;
  state.hint = null;
  state.hintJob = null;
  state.preview = null;
  state.previewKey = '';
  enterPhase(state, PHASE.DELIVER);
  state.events.push({ type: 'push', team });
}

function updateDelivery(state, dt) {
  const game = dt * TIME_SCALE;
  const d = state.delivery;
  const stone = d.stone;
  d.carried = Math.min(d.speed, d.carried + (d.speed / 0.8) * game);
  stone.x += d.carried * game;
  d.throwerX = stone.x - 0.62;
  if (stone.x >= RELEASE_POINT.x) {
    stone.x = RELEASE_POINT.x;
    stone.y = RELEASE_POINT.y;
    const velocity = releaseVelocity(d.speed, d.angle);
    stone.vx = velocity.vx;
    stone.vy = velocity.vy;
    stone.moving = true;
    d.released = true;
    d.throwerSpeed = d.carried * 0.85;
    enterPhase(state, PHASE.RUN);
    state.events.push({ type: 'release', team: stone.team });
    if (state.releaseNote) showNotice(state, '', state.releaseNote, 'quiet', 2.2);
  }
}

function updateSweeping(state, dt, game, intents) {
  const stone = state.active;
  const team = stone.team;
  if (state.humans[team]) {
    state.sweepWanted = intents.sweepHeld ? 1 : 0;
  } else {
    state.sweepTimer -= game;
    if (state.sweepTimer <= 0) {
      state.sweepWanted = decideSweep(stone, state.plan, state.match.stones);
      state.sweepTimer = 0.25;
    }
  }
  if (!stone.moving || !stone.inPlay || stone.x > SHEET.farBackX) state.sweepWanted = 0;
  const was = state.sweepLevel;
  const step = SWEEP_RAMP * dt;
  state.sweepLevel = state.sweepWanted > state.sweepLevel ? Math.min(state.sweepWanted, state.sweepLevel + step) : Math.max(state.sweepWanted, state.sweepLevel - step);
  if (was < 0.5 && state.sweepLevel >= 0.5) {
    if (!state.callout || state.clock - state.callout.time > 1.4) showCallout(state, state.sweptAny ? 'SWEEP!' : 'HURRY HARD!', team);
    state.sweptAny = true;
  } else if (was >= 0.5 && state.sweepLevel < 0.5 && stone.moving) {
    showCallout(state, 'WHOA! OFF!', team);
  } else if (state.sweepLevel >= 0.5 && state.callout && state.clock - state.callout.time > 2.4) {
    // The skip keeps calling while the brooms are down.
    showCallout(state, SWEEP_CALLS[Math.floor(state.clock * 1.7) % SWEEP_CALLS.length], team);
  }
}

/** The sweepers read the forecast against the mark; a sweeper of the running club calls it. */
function updateSweeperCall(state) {
  const stone = state.active;
  const said = stone.moving && stone.inPlay && stone.x < SHEET.farBackX ? sweepersCall(state.mark, state.sweepGuide, stone, state.match.stones) : null;
  if (!said) return;
  const last = state.sweeperCall;
  const age = last ? state.clock - last.time : Infinity;
  const same = last !== null && last.text === said.text;
  if (age < (same ? SWEEPER_REPEAT : SWEEPER_HOLD)) return;
  const turn = last ? last.turn + (same ? 0 : 1) : 0;
  const sweepers = crewFor(state, stone).sweepers;
  state.sweeperCall = { ...said, team: stone.team, who: sweepers[turn % 2].short, turn, time: state.clock };
}

function updateRun(state, dt, intents) {
  const game = dt * TIME_SCALE * (state.fastForward ? FAST_FORWARD : 1);
  const stones = state.match.stones;
  updateSweeping(state, dt, game, intents);
  const steps = Math.max(1, Math.ceil(game / PHYSICS_STEP));
  const h = game / steps;
  const sweep = { stoneId: state.active.id, level: state.sweepLevel };
  for (let i = 0; i < steps; i += 1) stepStones(stones, h, sweep, state.events);
  const d = state.delivery;
  d.throwerX += d.throwerSpeed * game;
  d.throwerSpeed = Math.max(0, d.throwerSpeed - 0.9 * game);

  state.trailTimer -= game;
  if (state.trailTimer <= 0 && state.active.inPlay && state.active.moving) {
    state.trail.push({ x: state.active.x, y: state.active.y, swept: state.sweepLevel > 0.4 });
    state.trailTimer = 0.08;
  }
  state.guideTimer -= dt;
  if (state.guideTimer <= 0) {
    state.sweepGuide = state.active.moving && state.active.inPlay ? forecastStone(state.active) : null;
    state.guideTimer = 0.12;
    updateSweeperCall(state);
  }
  for (const event of state.events) {
    if (event.type === 'out' && !event.noticed) {
      event.noticed = true;
      showNotice(state, 'OUT OF PLAY', `${TEAMS[event.stone.team].name} stone over the ${event.reason}`, 'warn', 1.8);
    }
  }
  if (!anyStoneMoving(stones)) settleThrow(state);
}

/** "Loons lie 2", "Ravens shot stone" or "House empty": who would score if the end stopped now. */
export function describeLie(stones) {
  const result = rules.scoreEnd(stones);
  if (result.team === -1) return { team: -1, points: 0, text: 'House empty' };
  const name = TEAMS[result.team].name;
  return { team: result.team, points: result.points, text: result.points === 1 ? `${name} shot stone` : `${name} lie ${result.points}` };
}

function settleThrow(state) {
  const match = state.match;
  const stone = state.active;
  // A drill's set pieces are there to be hit: the five-rock rule does not guard them.
  const ruleIndex = state.drill ? rules.PROTECTED_THROWS : match.throwIndex;
  const violation = rules.judgeDelivery(match.stones, stone, state.before, ruleIndex);
  if (violation === 'hog') showNotice(state, 'HOG LINE', 'The stone did not clear the far hog line and is removed', 'warn');
  if (violation === 'guard zone') showNotice(state, 'FREE GUARD ZONE', 'Five-rock rule: the guard goes back, the delivered stone is removed', 'warn', 3.2);
  if (state.drill) {
    const result = scoreDrillStone(state.drill, match.stones, stone);
    if (!violation) showNotice(state, result.points > 0 ? `+${result.points}` : 'NO SCORE', result.text, result.points > 0 ? 'gold' : 'quiet', 2);
  }
  const cells = judgeThrow(state.mark, stone, match.stones, state.trail);
  state.verdict = cells ? { cells, team: stone.team, stoneId: stone.id, time: state.clock } : null;
  state.endTrails.push({ team: stone.team, points: state.trail });
  state.lie = describeLie(match.stones);
  state.sweepGuide = null;
  state.sweepWanted = 0;
  state.sweepLevel = 0;
  enterPhase(state, PHASE.SETTLE);
  state.events.push({ type: 'settle', violation });
}

/** The next stone of a skills challenge, or the final card after the eighth. */
function advanceDrill(state) {
  const match = state.match;
  // The Loons throw every stone: step past the Ravens' turns.
  match.throwIndex += 2;
  resetThrowState(state);
  state.endTrails = [];
  if (state.drill.scores.length >= DRILL_STONES) {
    state.drillRecord = recordDrillScore(state.progress, state.drill.key, state.drill.total, drillStars(state.drill.total));
    if (state.persistProgress) saveProgress(state.progress);
    match.finished = true;
    match.winner = 0;
    enterPhase(state, PHASE.MATCH_OVER);
    state.events.push({ type: 'match-over', winner: 0 });
    return;
  }
  setUpDrillStone(state.drill, match.stones, state.drill.scores.length);
  enterPhase(state, PHASE.AIM);
}

function advanceThrow(state) {
  const match = state.match;
  if (state.drill) {
    advanceDrill(state);
    return;
  }
  match.throwIndex += 1;
  resetThrowState(state);
  if (rules.isEndComplete(match)) {
    state.endResult = rules.scoreEnd(match.stones);
    enterPhase(state, PHASE.END_REVIEW);
    state.events.push({ type: 'end-scored', result: state.endResult, hammer: match.hammer });
    return;
  }
  enterPhase(state, PHASE.AIM);
}

function finishEnd(state) {
  const match = state.match;
  const result = state.endResult;
  rules.recordEnd(match, result);
  state.endTrails = [];
  state.endResult = null;
  state.lie = null;
  if (match.finished) {
    if (state.tour) {
      const updated = recordTourMatch(state.progress, state.tour.night, match.totals[0], match.totals[1], match.winner === 0);
      state.tour = { ...state.tour, ...updated };
      if (state.persistProgress) saveProgress(state.progress);
    }
    enterPhase(state, PHASE.MATCH_OVER);
    state.events.push({ type: 'match-over', winner: match.winner });
    return;
  }
  resetThrowState(state);
  state.aim = [defaultAim(0), defaultAim(1)];
  enterPhase(state, PHASE.AIM);
  const extra = match.endNumber > match.endsPlanned;
  showNotice(state, extra ? 'EXTRA END' : `END ${match.endNumber}`, `${TEAMS[match.hammer].name} have the hammer`, 'gold', 2.4);
}

/**
 * Advance the session by `dt` real seconds. `intents`: { throwPressed, sweepHeld, skipPressed,
 * hintPressed } from the player's controls.
 */
export function updateSession(state, dt, intents) {
  if (state.paused || state.helpOpen) return;
  state.clock += dt;
  state.phaseTime += dt;
  switch (state.phase) {
    case PHASE.TOSS:
      if (state.phaseTime > TOSS_PAUSE || (intents.skipPressed && state.phaseTime > 0.5)) enterPhase(state, PHASE.AIM);
      break;
    case PHASE.AIM:
      updateAim(state, intents);
      break;
    case PHASE.DELIVER:
      updateDelivery(state, dt);
      break;
    case PHASE.RUN:
      updateRun(state, dt, intents);
      break;
    case PHASE.SETTLE:
      if (state.phaseTime > SETTLE_PAUSE || (intents.skipPressed && state.phaseTime > 0.3)) advanceThrow(state);
      break;
    case PHASE.END_REVIEW:
      if (state.phaseTime > REVIEW_PAUSE || (intents.skipPressed && state.phaseTime > 1)) finishEnd(state);
      break;
    default:
      break;
  }
}
