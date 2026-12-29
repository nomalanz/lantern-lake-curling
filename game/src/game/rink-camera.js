// The overhead camera: the sheet runs left to right across the screen at a fixed scale, and the
// camera glides along it, resting on the house while a shot is called and scored, starting at
// the hack for the delivery and following the running stones down the ice.
import { PHASE } from './match-session.js';

/** Logical screen size every layer draws in (scaled to the window). */
export const SCREEN = Object.freeze({ width: 1280, height: 720 });
/** Where the sheet sits on screen: its centre line and how many pixels a metre is. */
export const VIEW = Object.freeze({ centerX: 640, centerY: 378, scale: 94, top: 112, bottom: 646 });

const HOUSE_VIEW_X = 38.95;
const HACK_VIEW_X = 7.4;
const FOLLOW_LEAD = 3.2;

export function createCamera() {
  return { x: HOUSE_VIEW_X, shake: 0 };
}

export function worldToScreenX(camera, x) {
  return (x - camera.x) * VIEW.scale + VIEW.centerX;
}

export function worldToScreenY(y) {
  return y * VIEW.scale + VIEW.centerY;
}

export function screenToWorld(camera, sx, sy) {
  return { x: (sx - VIEW.centerX) / VIEW.scale + camera.x, y: (sy - VIEW.centerY) / VIEW.scale };
}

/** Where the camera wants to be for the session's phase. */
function cameraTarget(state) {
  switch (state.phase) {
    case PHASE.DELIVER:
      return Math.max(HACK_VIEW_X, state.active.x + FOLLOW_LEAD);
    case PHASE.RUN: {
      const moving = state.match.stones.filter((stone) => stone.inPlay && stone.moving);
      const focus = moving.length > 0 ? Math.max(...moving.map((stone) => stone.x)) : state.active.x;
      return Math.min(HOUSE_VIEW_X, Math.max(HACK_VIEW_X, focus + FOLLOW_LEAD));
    }
    default:
      return HOUSE_VIEW_X;
  }
}

export function updateCamera(camera, state, dt) {
  if (!state.match) {
    camera.x = HOUSE_VIEW_X;
    return;
  }
  const target = cameraTarget(state);
  const following = state.phase === PHASE.RUN || state.phase === PHASE.DELIVER;
  const rate = following ? 7 : 2.6;
  // A new delivery starts at the hack: cut there rather than pan the whole sheet backwards.
  if (state.phase === PHASE.DELIVER && camera.x > target + 12) camera.x = target;
  camera.x += (target - camera.x) * (1 - Math.exp(-rate * dt));
  camera.shake = Math.max(0, camera.shake - dt * 3);
}

export function snapCamera(camera, state) {
  if (state.match) camera.x = cameraTarget(state);
}

export { HOUSE_VIEW_X };
