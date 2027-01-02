// One frame of the game, layer by layer under the gently tilted 2.5D camera: far lake/pines,
// snowbank, standing lantern posts and far board; the perspective ice sheet, lantern light,
// brush marks, stone trails, shot guides and counting rings; depth-sorted 3D stones and upright
// curlers (mixed together back-to-front by world y); flying frost; near board, lantern posts and
// snowbank; then screen-size labels, snowfall, festival lanterns, HUD and overlays.
// (Imports run from the match itself to the paint that shows it, most telling first.)
import { PHASE, crewFor, currentAim, isHumanTurn, ravensSkip, thrower } from '../game/match-session.js';
import { nextStoneFor, scoreEnd } from '../core/match-rules.js';
import { SHEET, STONE_RADIUS } from '../core/sheet-geometry.js';
import { TILT_COS, TILT_SIN, projectPoint } from '../game/rink-camera.js';
import { drawFarBoard, drawIceSheet, drawNearBoard } from './ice-sheet.js';
import { drawCelebrator, drawSkip, drawSweeper, drawThrower, skipWorldPos, sweeperPositions } from './curler-figures.js';
import { drawGuardZone, drawGuardZoneLabel, drawRingPoints } from './rule-overlays.js';
import { drawScoreboard } from './scoreboard.js';
import { drawStone, drawStoneStreak } from './stone-sprites.js';
import { drawAimPreview, drawAimPreviewLabels, drawCallout, drawCountingMarks, drawCountingRings, drawShotCallPlate, drawSpeedTag, drawStoneTrails, drawSweepForecast, drawSweepForecastLabels, drawSweeperCall, drawThrowVerdict } from './shot-guides.js';
import { drawLanternPools, drawNightVignette } from './night-lighting.js';
import { drawFestivalLanterns } from './festival-lanterns.js';
import { drawEndResultCard, drawMeasureBadges, drawMeasureIce, drawNotice } from './end-review.js';
import { drawFarLanterns, drawFarSurroundings, drawNearLanterns, drawNearSurroundings, drawSnowfall } from './rink-surroundings.js';
import { drawHelpOverlay, drawMatchOver, drawPauseOverlay, drawTitleScreen } from './menu-screens.js';
import { drawControlPanel } from './control-panel.js';
import { drawBrushMarks, drawIceParticles, drawSettleRipples } from './ice-effects.js';
import { drawSheetMinimap } from './sheet-minimap.js';
import { AI_LEVELS } from '../ai/shot-planner.js';
import { nameShotCall } from '../game/shot-call.js';
import { TEAMS } from '../game/team-identity.js';

const OUT_FADE = 0.9;
const TILT = { cos: TILT_COS, sin: TILT_SIN };
/** Club light under the stones: the one in play brightest, those at rest turned down. */
const GLOW_IN_PLAY = 1.75;
const GLOW_AT_REST = 0.45;

function visibleStones(camera, state) {
  const result = [];
  for (const stone of state.match.stones) {
    let alpha = 1;
    if (!stone.inPlay) {
      if (!stone.delivered || !stone.outReason) continue;
      const age = state.clock - stone.outTime;
      if (age > OUT_FADE) continue;
      alpha = 1 - age / OUT_FADE;
    }
    const p = projectPoint(camera, stone.x, stone.y, 0);
    if (p.x < -80 || p.x > 1360) continue;
    result.push({ stone, p, r: STONE_RADIUS * p.scale, alpha });
  }
  return result;
}

/** Collect stones and upright curlers as `{ y, draw }` items so they depth-sort cleanly back-to-front. */
function collectWorldEntities(ctx, camera, state, time, stones) {
  const live = state.phase === PHASE.DELIVER || state.phase === PHASE.RUN || state.phase === PHASE.SETTLE;
  const countingSet = state.phase === PHASE.END_REVIEW && state.endResult ? new Set(state.endResult.counting) : null;
  const items = [];
  for (const { stone, p, r, alpha } of stones) {
    const glow = countingSet?.has(stone) ? 1 : live && stone === state.active ? GLOW_IN_PLAY : GLOW_AT_REST;
    items.push({
      y: stone.y,
      draw: () => drawStone(ctx, p.x, p.y, r, stone.team, stone.angle, alpha, glow, TILT),
    });
  }
  const phase = state.phase;
  const active = state.active;
  const throwing = phase === PHASE.AIM ? nextStoneFor(state.match, thrower(state)) : active;
  const crew = throwing ? crewFor(state, throwing) : null;
  if (crew && (phase === PHASE.AIM || phase === PHASE.DELIVER || phase === PHASE.RUN)) {
    const team = throwing.team;
    const callout = state.callout;
    const calling = phase === PHASE.RUN && callout !== null && callout.team === team && state.clock - callout.time < 1.5;
    const pos = skipWorldPos(state.aim[team].broom, active);
    items.push({ y: pos.y, draw: () => drawSkip(ctx, camera, team, state.aim[team].broom, active, time, calling, crew.holder) });
  }
  if ((phase === PHASE.DELIVER || phase === PHASE.RUN) && state.delivery) {
    items.push({ y: 0.02, draw: () => drawThrower(ctx, camera, state.delivery.stone.team, state.delivery.throwerX, phase === PHASE.DELIVER, crew.thrower) });
  }
  if (phase === PHASE.RUN && active.inPlay && active.moving) {
    sweeperPositions(active, state.sweepLevel, state.clock).forEach((entry, i) => {
      items.push({ y: entry.body.y, draw: () => drawSweeper(ctx, camera, active.team, entry, i, state.clock, state.sweepLevel, true, crew.sweepers[i]) });
    });
  }
  if (phase === PHASE.SETTLE && active && active.inPlay) {
    const cheering = state.drill ? state.drill.scores[state.drill.scores.length - 1] > 0 : scoreEnd(state.match.stones).team === active.team;
    const beside = sweeperPositions(active, 0, state.clock);
    const skipPos = skipWorldPos(state.aim[active.team].broom, null);
    items.push({ y: skipPos.y, draw: () => drawSkip(ctx, camera, active.team, state.aim[active.team].broom, null, time, cheering, crew.holder) });
    beside.forEach((entry, i) => {
      if (cheering) items.push({ y: entry.body.y, draw: () => drawCelebrator(ctx, camera, active.team, { x: entry.body.x, y: entry.body.y, facing: entry.facing }, i, time, crew.sweepers[i]) });
      else items.push({ y: entry.body.y, draw: () => drawSweeper(ctx, camera, active.team, entry, i, time, 0, false, crew.sweepers[i]) });
    });
  }
  if (phase === PHASE.END_REVIEW && state.endResult && state.endResult.team >= 0) {
    const looks = endLooks(state, state.endResult.team);
    cheerSpots(state.match.stones).forEach((spot, i) => {
      items.push({ y: spot.y, draw: () => drawCelebrator(ctx, camera, state.endResult.team, spot, i, time, looks[i]) });
    });
  }
  items.sort((a, b) => a.y - b.y);
  return items;
}

/** The shot on the plate: live while it is being called, then the call made at the release. */
function drawCallPlate(ctx, state) {
  let call = null;
  let grow = 1;
  if (state.phase === PHASE.AIM) {
    const team = thrower(state);
    const plan = state.humans[team] ? state.hint : state.plan;
    if (state.humans[team] || plan) call = { team, ...nameShotCall(plan, currentAim(state), TEAMS[1 - team].name) };
  } else if (state.phase === PHASE.DELIVER || state.phase === PHASE.RUN) {
    call = state.call;
    if (state.phase === PHASE.DELIVER) grow = 1 + 0.14 * Math.max(0, 1 - state.phaseTime / 0.3);
  }
  if (!call) return;
  const skip = ravensSkip(state);
  const note =
    state.mode === 'tour' && skip && state.tour
      ? `TOUR NIGHT ${state.tour.night + 1}/3 · ${skip.name.toUpperCase()} · ${AI_LEVELS[state.levelKey].name.toUpperCase()}`
      : state.mode === 'cpu' && skip
        ? `RAVENS SKIP ${skip.name.toUpperCase()} · ${skip.title.replace('The ', '').toUpperCase()} · ${AI_LEVELS[state.levelKey].name.toUpperCase()}`
        : null;
  const stone = state.phase === PHASE.AIM ? nextStoneFor(state.match, call.team) : state.active;
  const holder = stone ? crewFor(state, stone).holder : null;
  drawShotCallPlate(ctx, call, call.team, note, grow, holder ? holder.name : '', holder, state.tour);
}

/** Behind the house, where a club gathers to celebrate the end it has won: the three spots clearest of stones. */
function cheerSpots(stones) {
  const inPlay = stones.filter((stone) => stone.inPlay);
  const room = (spot) => Math.min(9, ...inPlay.map((stone) => Math.hypot(stone.x - spot.x, stone.y - spot.y)));
  return [-0.78, -0.18, 0.42, 1.02]
    .map((y) => ({ x: SHEET.farTeeX + 2.5, y, facing: Math.PI }))
    .map((spot) => ({ spot, room: room(spot) }))
    .sort((a, b) => b.room - a.room)
    .slice(0, 3)
    .map(({ spot }) => spot);
}

/** The club that won the end, as its curlers: second, skip and third (the lead gathers the stones). */
function endLooks(state, team) {
  const crew = crewFor(state, { team, number: 8 });
  return [crew.sweepers[1], crew.thrower, crew.holder];
}

/** The match view: tilted 2.5D world layers depth-sorted back-to-front, then screen-size HUD and labels. */
function drawMatch(ctx, state, camera, effects, time, dt) {
  const phase = state.phase;
  drawFarSurroundings(ctx, camera, time);
  drawFarLanterns(ctx, camera, time);
  drawFarBoard(ctx, camera);
  drawIceSheet(ctx, camera);
  drawLanternPools(ctx, camera, time);
  drawGuardZone(ctx, camera, state, time);
  drawBrushMarks(ctx, camera, effects);
  drawSettleRipples(ctx, camera, effects);
  if (phase !== PHASE.END_REVIEW) drawStoneTrails(ctx, camera, state.endTrails, state.trail, state.active ? state.active.team : 0);
  if (phase === PHASE.AIM) drawAimPreview(ctx, camera, state.preview, currentAim(state), thrower(state), time);
  if (phase === PHASE.RUN && state.active) drawSweepForecast(ctx, camera, state.sweepGuide, state.active.team);

  const liveResult = phase === PHASE.AIM || phase === PHASE.SETTLE ? scoreEnd(state.match.stones) : null;
  if (liveResult) drawCountingRings(ctx, camera, liveResult.counting, liveResult.team, time);
  if (phase === PHASE.END_REVIEW) drawMeasureIce(ctx, camera, state, time);

  const stones = visibleStones(camera, state);
  // Wake streaks stay on the ice behind every stone wall.
  for (const { stone, p, r, alpha } of stones) if (stone.moving) drawStoneStreak(ctx, p.x, p.y, r, stone.vx, stone.vy, alpha, TILT_COS);
  // Depth-sorted 3D stones and upright standing curlers.
  for (const item of collectWorldEntities(ctx, camera, state, time, stones)) item.draw();

  drawIceParticles(ctx, camera, effects);
  drawNearBoard(ctx, camera);
  drawNearLanterns(ctx, camera, time);
  drawNearSurroundings(ctx, camera);

  if (liveResult) drawCountingMarks(ctx, camera, liveResult.counting, liveResult.team);
  if (phase === PHASE.END_REVIEW) drawMeasureBadges(ctx, camera, state);
  drawGuardZoneLabel(ctx, camera, state);
  drawRingPoints(ctx, camera, state);
  if (phase === PHASE.AIM) drawAimPreviewLabels(ctx, camera, state.preview, state.match.stones);
  if (phase === PHASE.RUN && state.active) drawSweepForecastLabels(ctx, camera, state.sweepGuide, state.active.team);
  if (phase === PHASE.RUN) {
    drawCallout(ctx, camera, state.callout, state.active, state.clock);
    drawSweeperCall(ctx, camera, state.sweeperCall, state.active, state.sweepLevel, state.clock);
    drawSpeedTag(ctx, camera, state.active);
  }
  if (phase === PHASE.SETTLE || (phase === PHASE.AIM && (!isHumanTurn(state) || state.phaseTime < 1.2))) drawThrowVerdict(ctx, camera, state.verdict, state.match.stones, state.clock);
  drawSnowfall(ctx, camera, time, dt);
  drawNightVignette(ctx);
  // Close up, the festival lanterns step back so the house and the stones lead.
  drawFestivalLanterns(ctx, time, Math.min(1, Math.max(0, (camera.zoom - 1) / 0.42)));
  drawCallPlate(ctx, state);
  if (phase === PHASE.END_REVIEW) drawEndResultCard(ctx, state);
  drawScoreboard(ctx, state, time);
  drawSheetMinimap(ctx, state, camera);
  drawControlPanel(ctx, state);
  drawNotice(ctx, state);
}

export function drawScene(ctx, state, camera, effects, mouse, time, dt) {
  if (state.phase === PHASE.TITLE) {
    drawTitleScreen(ctx, state, mouse, time);
  } else {
    drawMatch(ctx, state, camera, effects, time, dt);
    if (state.phase === PHASE.MATCH_OVER) drawMatchOver(ctx, state, mouse, time);
    if (state.paused) drawPauseOverlay(ctx, mouse);
  }
  if (state.helpOpen) drawHelpOverlay(ctx);
}
