// The overhead camera: the sheet runs left to right across the screen, and the camera glides along
// it, starting at the hack for the delivery and following the running stones down the ice. At the
// house it moves in close: it zooms as far as it can (up to CLOSE_ZOOM) while every stone in play,
// and the skip's broom while a shot is called, stays in view, and eases back out when a stone or
// the broom heads for the side boards. Z switches the close-up off and on.
//
// Two mappings: worldToScreenX/Y give the sheet view before the zoom, which the world layers draw
// in under one canvas transform (applyZoom); worldToScreen gives the final screen point, for
// labels drawn on top at their normal size and for pointing at the sheet.
import { SHEET, STONE_RADIUS } from '../core/sheet-geometry.js';
import { PHASE, thrower } from './match-session.js';

/** Logical screen size every layer draws in (scaled to the window). */
export const SCREEN = Object.freeze({ width: 1280, height: 720 });
/** Where the sheet sits on screen: its centre line and how many pixels a metre is at zoom 1. */
export const VIEW = Object.freeze({ centerX: 640, centerY: 378, scale: 94, top: 112, bottom: 646 });

const HOUSE_VIEW_X = 38.95;
const HACK_VIEW_X = 7.4;
const FOLLOW_LEAD = 3.2;
/** How close the house camera comes: stones are 1.42 times their wide-view size. */
export const CLOSE_ZOOM = 1.42;
/** Where the far tee sits on screen, wide and close: close up, the house moves right to show the guards. */
const WIDE_TEE_X = (SHEET.farTeeX - HOUSE_VIEW_X) * VIEW.scale + VIEW.centerX;
const CLOSE_TEE_X = 850;
/** How much ice must show around a framed stone, in metres, and the screen margins kept clear. */
const STONE_ROOM = STONE_RADIUS + 0.08;
const EDGE = { side: 10, top: 4 };
const ZOOM_RATE = { follow: 2.4, settle: 1.8 };

export function createCamera() {
  return { x: HOUSE_VIEW_X, zoom: 1, closeUp: true, shake: 0 };
}

export function worldToScreenX(camera, x) {
  return (x - camera.x) * VIEW.scale + VIEW.centerX;
}

export function worldToScreenY(y) {
  return y * VIEW.scale + VIEW.centerY;
}

/** Scale the canvas about the view's centre so the sheet view below appears at the camera's zoom. */
export function applyZoom(ctx, camera) {
  ctx.translate(VIEW.centerX, VIEW.centerY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-VIEW.centerX, -VIEW.centerY);
}

/** A point in the sheet view (before the zoom) as it lands on screen. */
export function zoomedPoint(camera, px, py) {
  return { x: VIEW.centerX + (px - VIEW.centerX) * camera.zoom, y: VIEW.centerY + (py - VIEW.centerY) * camera.zoom };
}

/** Final screen position of world point (x, y). */
export function worldToScreen(camera, x, y) {
  return zoomedPoint(camera, worldToScreenX(camera, x), worldToScreenY(y));
}

export function screenToWorld(camera, sx, sy) {
  const k = VIEW.scale * camera.zoom;
  return { x: (sx - VIEW.centerX) / k + camera.x, y: (sy - VIEW.centerY) / k };
}

function teeScreenX(zoom) {
  return WIDE_TEE_X + ((CLOSE_TEE_X - WIDE_TEE_X) * (zoom - 1)) / (CLOSE_ZOOM - 1);
}

/** Camera x that puts the far tee where the house view wants it at `zoom`. */
function houseCameraX(zoom) {
  return SHEET.farTeeX - (teeScreenX(zoom) - VIEW.centerX) / (VIEW.scale * zoom);
}

/** Whether every point (world metres, each with the room it needs around it) is on screen at `zoom`. */
function framesAll(points, zoom) {
  const k = VIEW.scale * zoom;
  const tee = teeScreenX(zoom);
  const halfHeight = (VIEW.bottom - VIEW.top) / 2 - EDGE.top;
  for (const p of points) {
    if ((Math.abs(p.y) + p.room) * k > halfHeight) return false;
    const sx = tee + (p.x - SHEET.farTeeX) * k;
    if (sx - p.room * k < EDGE.side || sx + p.room * k > SCREEN.width - EDGE.side) return false;
  }
  return true;
}

/** The house view: as close as allowed while every point stays framed. */
function houseFraming(camera, points) {
  let zoom = camera.closeUp ? CLOSE_ZOOM : 1;
  while (zoom > 1 && !framesAll(points, zoom)) zoom = Math.max(1, zoom - 0.02);
  return { x: houseCameraX(zoom), zoom, house: true };
}

/** Stones in play, plus the skip and broom while a shot is being called. */
function pointsToFrame(state) {
  const points = state.match.stones.filter((stone) => stone.inPlay).map((stone) => ({ x: stone.x, y: stone.y, room: STONE_ROOM }));
  if (state.phase === PHASE.AIM) {
    const broom = state.aim[thrower(state)].broom;
    points.push({ x: Math.min(broom.x + 0.5, SHEET.length - 0.35), y: broom.y, room: 0.3 });
  }
  return points;
}

/** Where the camera wants to be, and how close, for the session's phase. */
function cameraTarget(state, camera) {
  switch (state.phase) {
    case PHASE.DELIVER:
      return { x: Math.max(HACK_VIEW_X, state.active.x + FOLLOW_LEAD), zoom: 1 };
    case PHASE.RUN: {
      const moving = state.match.stones.filter((stone) => stone.inPlay && stone.moving);
      const focus = moving.length > 0 ? Math.max(...moving.map((stone) => stone.x)) : state.active.x;
      if (focus + FOLLOW_LEAD < HOUSE_VIEW_X) return { x: Math.max(HACK_VIEW_X, focus + FOLLOW_LEAD), zoom: 1 };
      return houseFraming(camera, pointsToFrame(state));
    }
    default:
      return houseFraming(camera, pointsToFrame(state));
  }
}

export function updateCamera(camera, state, dt) {
  if (!state.match) {
    camera.x = HOUSE_VIEW_X;
    camera.zoom = 1;
    return;
  }
  const target = cameraTarget(state, camera);
  const following = state.phase === PHASE.RUN || state.phase === PHASE.DELIVER;
  const rate = following ? 7 : 2.6;
  // A new delivery starts at the hack: cut there rather than pan the whole sheet backwards.
  if (state.phase === PHASE.DELIVER && camera.x > target.x + 12) {
    camera.x = target.x;
    camera.zoom = target.zoom;
  }
  camera.zoom += (target.zoom - camera.zoom) * (1 - Math.exp(-(following ? ZOOM_RATE.follow : ZOOM_RATE.settle) * dt));
  // At the house the pan follows the zoom, so the house stays put while the camera moves in.
  const x = target.house ? houseCameraX(camera.zoom) : target.x;
  camera.x += (x - camera.x) * (1 - Math.exp(-rate * dt));
  camera.shake = Math.max(0, camera.shake - dt * 3);
}

export function snapCamera(camera, state) {
  if (!state.match) return;
  const target = cameraTarget(state, camera);
  camera.x = target.x;
  camera.zoom = target.zoom;
}

export { HOUSE_VIEW_X };
