// One step of the running game, shared by the live loop and the screenshot scenes: advance the
// session, turn what happened (strikes, stones out, releases, stones coming to rest, scores) into
// ice effects and sound, let the sweepers' brushes mark the ice, move the camera and age the effects.
import { RELEASE_POINT } from '../core/sheet-geometry.js';
import { brushTheIce, burstImpact, clearIceEffects, liftBrushes, puffRelease, rippleSettle, updateIceEffects } from '../render/ice-effects.js';
import { sweeperPositions } from '../render/curler-figures.js';
import { PHASE, updateSession } from './match-session.js';
import { updateCamera } from './rink-camera.js';

const STROKES_PER_SECOND = 8.4;

export function createFrameStepper({ state, camera, effects, audio, onNotice = () => {} }) {
  let strokeClock = 0;
  let lastNotice = null;
  const wasMoving = new Map();

  /** A ripple wherever a stone that was sliding has just stopped. */
  function rippleStonesAtRest() {
    if (!state.match) return;
    for (const stone of state.match.stones) {
      if (stone.inPlay && !stone.moving && wasMoving.get(stone.id)) rippleSettle(effects, stone.x, stone.y);
      wasMoving.set(stone.id, stone.inPlay && stone.moving);
    }
  }

  function handleEvents() {
    for (const event of state.events) {
      switch (event.type) {
        case 'hit':
          burstImpact(effects, event.x, event.y, event.impulse);
          audio.clack(event.impulse);
          break;
        case 'out':
          event.stone.outTime = state.clock;
          audio.thud();
          break;
        case 'push':
          audio.push();
          break;
        case 'release':
          puffRelease(effects, RELEASE_POINT.x, RELEASE_POINT.y);
          audio.release();
          break;
        case 'settle':
          if (event.violation) {
            state.active.outTime = state.clock;
            audio.warn();
          }
          break;
        case 'end-scored':
          audio.chime(event.result.points);
          if (event.result.points >= 2 || (event.result.team >= 0 && event.result.team !== event.hammer)) audio.cheer(event.result.points);
          break;
        case 'match-over':
          audio.victory(state.mode !== 'cpu' || event.winner === 0);
          break;
        case 'toss':
          audio.coin();
          break;
        case 'hint':
          audio.ui('open');
          break;
        default:
          break;
      }
    }
    state.events.length = 0;
  }

  /** Advance everything by `dt` real seconds with the player's `intents`. */
  return function step(dt, intents) {
    const phaseBefore = state.phase;
    updateSession(state, dt, intents);
    handleEvents();
    rippleStonesAtRest();
    if (phaseBefore === PHASE.END_REVIEW && state.phase !== PHASE.END_REVIEW) clearIceEffects(effects);
    if (state.notice !== lastNotice) {
      lastNotice = state.notice;
      if (state.notice) onNotice(`${state.notice.title} ${state.notice.sub}`.trim());
    }
    updateCamera(camera, state, dt);

    const stone = state.active;
    const running = state.phase === PHASE.RUN && stone && stone.inPlay && stone.moving;
    if (running && !state.paused) {
      brushTheIce(effects, sweeperPositions(stone, state.sweepLevel, state.clock).map((p) => p.pad), state.sweepLevel, stone);
      if (state.sweepLevel > 0.3) {
        strokeClock += dt * STROKES_PER_SECOND;
        while (strokeClock >= 1) {
          strokeClock -= 1;
          audio.brushStroke(state.sweepLevel);
        }
      }
    } else {
      liftBrushes(effects);
    }
    let speed = 0;
    if (state.match && !state.paused) for (const s of state.match.stones) if (s.inPlay && s.moving) speed += Math.hypot(s.vx, s.vy);
    if (state.phase === PHASE.DELIVER && state.delivery) speed += state.delivery.carried;
    audio.setRumble(Math.min(1, speed / 3.2));
    if (!state.paused && !state.helpOpen) updateIceEffects(effects, dt);
  };
}
