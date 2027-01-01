// The gently tilted 2.5D camera: looking down across the sheet from the near (bottom) side at
// CAMERA_TILT_DEG off straight overhead (56° elevation above the ice), with gentle pinhole
// perspective so the far board converges subtly, house rings read as ellipses, and stones, boards,
// lanterns and curlers show height and depth. The camera glides along x from the hack to the
// house and zooms in close up to CLOSE_ZOOM while every stone in play (and the skip's broom while
// calling a shot) stays in view. Z switches the close-up off and on.
//
// projectPoint(camera, x, y, z) maps world metres (with elevation z above the ice) directly to
// logical screen pixels plus the local px/m scale; worldToScreen and screenToWorld are exact
// closed-form inverses on the ice plane (z = 0).
import { SHEET, STONE_RADIUS } from '../core/sheet-geometry.js';
import { PHASE, thrower } from './match-session.js';

/** Logical screen size every layer draws in (scaled to the window). */
export const SCREEN = Object.freeze({ width: 1280, height: 720 });
/** Where the sheet sits on screen: its centre line and how many pixels a metre is at zoom 1. */
export const VIEW = Object.freeze({ centerX: 640, centerY: 378, scale: 94, top: 112, bottom: 646 });

/** Camera tilt from straight overhead (degrees): 34° off zenith = 56° elevation above the ice. */
export const CAMERA_TILT_DEG = 34;
export const CAMERA_TILT = (CAMERA_TILT_DEG * Math.PI) / 180;
export const TILT_COS = Math.cos(CAMERA_TILT);
export const TILT_SIN = Math.sin(CAMERA_TILT);
/** Virtual distance from camera eye to focus point (metres) driving perspective convergence. */
export const CAMERA_DIST = 14;
const PERSP = TILT_SIN / CAMERA_DIST;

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
const EDGE = { side: 10, top: 6 };
const ZOOM_RATE = { follow: 2.4, settle: 1.8 };

export function createCamera() {
  return { x: HOUSE_VIEW_X, zoom: 1, closeUp: true, shake: 0 };
}

/**
 * Project world point (x, y, z) in metres (z = elevation above the ice) to logical screen pixels
 * `{ x, y, scale, persp }`, where `scale` is local pixels per metre at that depth.
 */
export function projectPoint(camera, x, y, z = 0) {
  const denom = Math.max(0.2, 1 - (y * TILT_SIN + z * TILT_COS) / CAMERA_DIST);
  const persp = 1 / denom;
  const scale = VIEW.scale * camera.zoom * persp;
  return {
    x: VIEW.centerX + (x - camera.x) * scale,
    y: VIEW.centerY + (y * TILT_COS - z * TILT_SIN) * scale,
    scale,
    persp,
  };
}

/** Final screen position of world point (x, y, z). */
export function worldToScreen(camera, x, y, z = 0) {
  const p = projectPoint(camera, x, y, z);
  return { x: p.x, y: p.y };
}

/** Exact inverse of worldToScreen on the ice plane (z = 0). */
export function screenToWorld(camera, sx, sy) {
  const k = VIEW.scale * camera.zoom;
  const qx = (sx - VIEW.centerX) / k;
  const qy = (sy - VIEW.centerY) / k;
  const denom = Math.max(0.15, TILT_COS + qy * PERSP);
  const y = qy / denom;
  const persp = denom / TILT_COS;
  return { x: camera.x + qx / persp, y };
}

/** Trace a horizontal circle on elevation plane `z` through perspective projection. */
export function traceWorldCircle(ctx, camera, cx, cy, r, z = 0, segments = 64, anticlockwise = false) {
  for (let i = 0; i <= segments; i += 1) {
    const a = ((anticlockwise ? segments - i : i) / segments) * Math.PI * 2;
    const p = projectPoint(camera, cx + Math.cos(a) * r, cy + Math.sin(a) * r, z);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

/** Trace the ice rectangle `[x0..x1, -halfWidth..+halfWidth]` as a projected perspective quad. */
export function traceIceQuad(ctx, camera, x0 = 0, x1 = SHEET.length, y0 = -SHEET.halfWidth, y1 = SHEET.halfWidth, z = 0) {
  const tl = projectPoint(camera, x0, y0, z);
  const tr = projectPoint(camera, x1, y0, z);
  const br = projectPoint(camera, x1, y1, z);
  const bl = projectPoint(camera, x0, y1, z);
  ctx.moveTo(tl.x, tl.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(bl.x, bl.y);
  ctx.closePath();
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
  const probe = { x: houseCameraX(zoom), zoom };
  const topLimit = VIEW.top + EDGE.top;
  const bottomLimit = VIEW.bottom - EDGE.top;
  for (const p of points) {
    const far = projectPoint(probe, p.x, p.y - p.room, 0.22);
    const near = projectPoint(probe, p.x, p.y + p.room, 0);
    const left = projectPoint(probe, p.x - p.room, p.y, 0);
    const right = projectPoint(probe, p.x + p.room, p.y, 0);
    if (far.y < topLimit || near.y > bottomLimit) return false;
    if (left.x < EDGE.side || right.x > SCREEN.width - EDGE.side) return false;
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
