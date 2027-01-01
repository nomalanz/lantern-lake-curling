// One frame of the game, layer by layer. Under the camera's zoom: the lake and the sheet, lantern
// light, brush marks and stone trails, the shot guides, the stones and their speed streaks, the
// curlers, flying frost and the measure. Then, at screen size: the guides' labels and the skip's
// shouts, snowfall and the night vignette, the call plate, the scoreboard, the control panel,
// announcements and whichever screen is over the match.
// (Imports run from the match itself to the paint that shows it, most telling first.)
import { PHASE, crewFor, currentAim, isHumanTurn, ravensSkip, thrower } from '../game/match-session.js';
import { nextStoneFor, scoreEnd } from '../core/match-rules.js';
import { SHEET, STONE_RADIUS } from '../core/sheet-geometry.js';
import { VIEW, applyZoom, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
import { drawIceSheet } from './ice-sheet.js';
import { drawCelebration, drawSkip, drawSweepers, drawThrower, sweeperPositions } from './curler-figures.js';
import { drawGuardZone, drawGuardZoneLabel, drawRingPoints } from './rule-overlays.js';
import { drawScoreboard } from './scoreboard.js';
import { drawStone, drawStoneStreak } from './stone-sprites.js';
import { drawAimPreview, drawAimPreviewLabels, drawCallout, drawCountingMarks, drawShotCallPlate, drawSpeedTag, drawStoneTrails, drawSweepForecast, drawSweepForecastLabels, drawSweeperCall, drawThrowVerdict } from './shot-guides.js';
import { drawLanternPools, drawNightVignette } from './night-lighting.js';
import { drawFestivalLanterns } from './festival-lanterns.js';
import { drawEndResultCard, drawMeasure, drawNotice } from './end-review.js';
import { drawLanterns, drawSnowfall, drawSurroundings } from './rink-surroundings.js';
import { drawHelpOverlay, drawMatchOver, drawPauseOverlay, drawTitleScreen } from './menu-screens.js';
import { drawControlPanel } from './control-panel.js';
import { drawBrushMarks, drawIceParticles, drawSettleRipples } from './ice-effects.js';
import { drawSheetMinimap } from './sheet-minimap.js';
import { AI_LEVELS } from '../ai/shot-planner.js';
import { nameShotCall } from '../game/shot-call.js';
import { TEAMS } from '../game/team-identity.js';

const STONE_PX = STONE_RADIUS * VIEW.scale;
const OUT_FADE = 0.9;
/** Club light under the stones: the one in play brightest, those at rest turned down. */
const GLOW_IN_PLAY = 1.5;
const GLOW_AT_REST = 0.55;

function drawStones(ctx, camera, state) {
  const live = state.phase === PHASE.DELIVER || state.phase === PHASE.RUN || state.phase === PHASE.SETTLE;
  const visible = [];
  for (const stone of state.match.stones) {
    let alpha = 1;
    if (!stone.inPlay) {
      if (!stone.delivered || !stone.outReason) continue;
      const age = state.clock - stone.outTime;
      if (age > OUT_FADE) continue;
      alpha = 1 - age / OUT_FADE;
    }
    const x = worldToScreenX(camera, stone.x);
    if (x < -60 || x > 1340) continue;
    visible.push({ stone, x, y: worldToScreenY(stone.y), alpha });
  }
  // Streaks first, so a running stone's wake never paints over a stone it passes.
  for (const { stone, x, y, alpha } of visible) if (stone.moving) drawStoneStreak(ctx, x, y, STONE_PX, stone.vx, stone.vy, alpha);
  for (const { stone, x, y, alpha } of visible) drawStone(ctx, x, y, STONE_PX, stone.team, stone.angle, alpha, live && stone === state.active ? GLOW_IN_PLAY : GLOW_AT_REST);
}

/** The shot on the plate: live while it is being called, then the call made at the release. */
function drawCallPlate(ctx, state) {
  let call = null;
  let grow = 1;
  if (state.phase === PHASE.AIM) {
    const team = thrower(state);
    const plan = state.humans[team] ? state.hint : state.plan;
    // The AI's plate waits until its skip has decided.
    if (state.humans[team] || plan) call = { team, ...nameShotCall(plan, currentAim(state), TEAMS[1 - team].name) };
  } else if (state.phase === PHASE.DELIVER || state.phase === PHASE.RUN) {
    call = state.call;
    // The call is stamped as the stone leaves the hack.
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
  return [-1.05, -0.35, 0.35, 1.05]
    .map((y) => ({ x: SHEET.farTeeX + 2.5, y, facing: Math.PI }))
    .map((spot) => ({ spot, room: room(spot) }))
    .sort((a, b) => b.room - a.room)
    .slice(0, 3)
    .map(({ spot }) => spot);
}

/** The skip, thrower and sweepers for the moment of the end, each the curler the rotation puts there. */
function drawCurlers(ctx, camera, state, time) {
  const phase = state.phase;
  const active = state.active;
  const throwing = phase === PHASE.AIM ? nextStoneFor(state.match, thrower(state)) : active;
  const crew = throwing ? crewFor(state, throwing) : null;
  if (crew && (phase === PHASE.AIM || phase === PHASE.DELIVER || phase === PHASE.RUN)) {
    const team = throwing.team;
    const callout = state.callout;
    const calling = phase === PHASE.RUN && callout !== null && callout.team === team && state.clock - callout.time < 1.5;
    drawSkip(ctx, camera, team, state.aim[team].broom, active, time, calling, crew.holder);
  }
  if ((phase === PHASE.DELIVER || phase === PHASE.RUN) && state.delivery) drawThrower(ctx, camera, state.delivery.stone.team, state.delivery.throwerX, phase === PHASE.DELIVER, crew.thrower);
  if (phase === PHASE.RUN && active.inPlay && active.moving) {
    drawSweepers(ctx, camera, active.team, sweeperPositions(active, state.sweepLevel, state.clock), state.clock, state.sweepLevel, true, crew.sweepers);
  }
  // Once the stone stops, its sweepers stay beside it: cheering if it left their club lying shot.
  if (phase === PHASE.SETTLE && active && active.inPlay) {
    const cheering = state.drill ? state.drill.scores[state.drill.scores.length - 1] > 0 : scoreEnd(state.match.stones).team === active.team;
    const beside = sweeperPositions(active, 0, state.clock);
    drawSkip(ctx, camera, active.team, state.aim[active.team].broom, null, time, cheering, crew.holder);
    if (cheering) drawCelebration(ctx, camera, active.team, beside.map(({ body, facing }) => ({ x: body.x, y: body.y, facing })), time, crew.sweepers);
    else drawSweepers(ctx, camera, active.team, beside, time, 0, false, crew.sweepers);
  }
}

/** The club that won the end, as its curlers: second, skip and third (the lead gathers the stones). */
function endLooks(state, team) {
  const crew = crewFor(state, { team, number: 8 });
  return [crew.sweepers[1], crew.thrower, crew.holder];
}

/** The match view: the sheet and everything on it under the camera's zoom, then labels and the HUD. */
function drawMatch(ctx, state, camera, effects, time, dt) {
  const phase = state.phase;
  ctx.save();
  applyZoom(ctx, camera);
  drawSurroundings(ctx, camera, time);
  drawIceSheet(ctx, camera);
  drawLanternPools(ctx, camera, time);
  drawGuardZone(ctx, camera, state, time);
  drawLanterns(ctx, camera, time);
  drawBrushMarks(ctx, camera, effects);
  drawSettleRipples(ctx, camera, effects);
  if (phase !== PHASE.END_REVIEW) drawStoneTrails(ctx, camera, state.endTrails, state.trail, state.active ? state.active.team : 0);
  if (phase === PHASE.AIM) drawAimPreview(ctx, camera, state.preview, currentAim(state), thrower(state), time);
  if (phase === PHASE.RUN && state.active) drawSweepForecast(ctx, camera, state.sweepGuide, state.active.team);
  drawStones(ctx, camera, state);
  if (phase === PHASE.AIM || phase === PHASE.SETTLE) {
    const result = scoreEnd(state.match.stones);
    drawCountingMarks(ctx, camera, result.counting, result.team, time);
  }
  drawCurlers(ctx, camera, state, time);
  drawIceParticles(ctx, camera, effects);
  if (phase === PHASE.END_REVIEW) {
    drawMeasure(ctx, camera, state, time);
    if (state.endResult && state.endResult.team >= 0) drawCelebration(ctx, camera, state.endResult.team, cheerSpots(state.match.stones), time, endLooks(state, state.endResult.team));
  }
  ctx.restore();

  drawGuardZoneLabel(ctx, camera, state);
  drawRingPoints(ctx, camera, state);
  if (phase === PHASE.AIM) drawAimPreviewLabels(ctx, camera, state.preview, state.match.stones);
  if (phase === PHASE.RUN && state.active) drawSweepForecastLabels(ctx, camera, state.sweepGuide, state.active.team);
  if (phase === PHASE.RUN) {
    drawCallout(ctx, camera, state.callout, state.active, state.clock);
    drawSweeperCall(ctx, camera, state.sweeperCall, state.active, state.sweepLevel, state.clock);
    drawSpeedTag(ctx, camera, state.active);
  }
  // The verdict stays through the settle, and into the next call unless a player is lining it up.
  if (phase === PHASE.SETTLE || (phase === PHASE.AIM && (!isHumanTurn(state) || state.phaseTime < 1.2))) drawThrowVerdict(ctx, camera, state.verdict, state.match.stones, state.clock);
  drawSnowfall(ctx, camera, time, dt);
  drawNightVignette(ctx);
  // Close up, the lanterns step back so the house and the stones lead.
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
