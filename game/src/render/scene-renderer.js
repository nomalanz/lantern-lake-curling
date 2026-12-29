// One frame of the game, layer by layer: the lake and the sheet, lantern light, brush marks and
// stone trails, the shot guides, the stones and their speed streaks, the curlers, flying frost,
// snowfall and the night vignette, then the scoreboard, the control panel, announcements and
// whichever screen is over the match.
import { STONE_RADIUS } from '../core/sheet-geometry.js';
import { scoreEnd } from '../core/match-rules.js';
import { PHASE, currentAim, thrower } from '../game/match-session.js';
import { VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
import { drawSkip, drawSweepers, drawThrower, sweeperPositions } from './curler-figures.js';
import { drawControlPanel } from './control-panel.js';
import { drawEndReview, drawNotice } from './end-review.js';
import { drawBrushMarks, drawIceParticles, drawSettleRipples } from './ice-effects.js';
import { drawIceSheet } from './ice-sheet.js';
import { drawHelpOverlay, drawMatchOver, drawPauseOverlay, drawTitleScreen } from './menu-screens.js';
import { drawLanternPools, drawNightVignette } from './night-lighting.js';
import { drawLanterns, drawSnowfall, drawSurroundings } from './rink-surroundings.js';
import { drawScoreboard } from './scoreboard.js';
import { drawSheetMinimap } from './sheet-minimap.js';
import { AI_LEVELS } from '../ai/shot-planner.js';
import { nameShotCall } from '../game/shot-call.js';
import { TEAMS } from '../game/team-identity.js';
import { drawAimPreview, drawAimPreviewLabels, drawCallout, drawCountingMarks, drawShotCallPlate, drawStoneTrails, drawSweepForecast, drawSweepForecastLabels } from './shot-guides.js';
import { drawStone, drawStoneStreak } from './stone-sprites.js';

const STONE_PX = STONE_RADIUS * VIEW.scale;
const OUT_FADE = 0.9;

function drawStones(ctx, camera, state) {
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
  for (const { stone, x, y, alpha } of visible) drawStone(ctx, x, y, STONE_PX, stone.team, stone.angle, alpha);
}

/** The shot on the plate: live while it is being called, then the call made at the release. */
function drawCallPlate(ctx, state) {
  let call = null;
  if (state.phase === PHASE.AIM) {
    const team = thrower(state);
    const plan = state.humans[team] ? state.hint : state.plan;
    // The AI's plate waits until its skip has decided.
    if (state.humans[team] || plan) call = { team, ...nameShotCall(plan, currentAim(state), TEAMS[1 - team].name) };
  } else if (state.phase === PHASE.DELIVER || state.phase === PHASE.RUN) {
    call = state.call;
  }
  if (!call) return;
  const aiTeam = state.humans.indexOf(false);
  const note = state.mode === 'cpu' && aiTeam >= 0 ? `${TEAMS[aiTeam].name.toUpperCase()} AI · ${AI_LEVELS[state.levelKey].name.toUpperCase()}` : null;
  drawShotCallPlate(ctx, call, call.team, note);
}

/** The match view: everything on and around the sheet, then the HUD. */
function drawMatch(ctx, state, camera, effects, time, dt) {
  const phase = state.phase;
  drawSurroundings(ctx, camera, time);
  drawIceSheet(ctx, camera);
  drawLanternPools(ctx, camera, time);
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
  if (phase === PHASE.AIM || phase === PHASE.DELIVER || phase === PHASE.RUN) {
    const team = phase === PHASE.AIM ? thrower(state) : state.active.team;
    drawSkip(ctx, camera, team, state.aim[team].broom, state.active);
  }
  if ((phase === PHASE.DELIVER || phase === PHASE.RUN) && state.delivery) drawThrower(ctx, camera, state.delivery.stone.team, state.delivery.throwerX, phase === PHASE.DELIVER);
  if (phase === PHASE.RUN && state.active.inPlay && state.active.moving) {
    drawSweepers(ctx, camera, state.active.team, sweeperPositions(state.active, state.sweepLevel, state.clock));
  }
  drawIceParticles(ctx, camera, effects);
  if (phase === PHASE.AIM) drawAimPreviewLabels(ctx, camera, state.preview, state.match.stones);
  if (phase === PHASE.RUN && state.active) drawSweepForecastLabels(ctx, camera, state.sweepGuide, state.active.team);
  if (phase === PHASE.RUN) drawCallout(ctx, camera, state.callout, state.active, state.clock);
  drawSnowfall(ctx, camera, time, dt);
  drawNightVignette(ctx);
  drawCallPlate(ctx, state);
  if (phase === PHASE.END_REVIEW) drawEndReview(ctx, camera, state, time);
  drawScoreboard(ctx, state);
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
