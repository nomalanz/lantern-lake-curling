// The curlers seen from above, in their club jackets and toques: the skip holding the broom where
// the shot is aimed, the thrower sliding out of the hack in a low lunge, and the two sweepers who
// run beside the stone and scrub the ice in front of it, brushes swinging when they sweep.
import { SHEET } from '../core/sheet-geometry.js';
import { VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
import { TEAMS } from '../game/team-identity.js';

const K = VIEW.scale;
const PANTS = '#1b2030';
const GLOVE = '#15161c';
const SKIN = '#e8b48f';
const TOQUE_LIGHT = '#5a6378';

function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * A head seen from the top, looking along `facing`: the face peeks out in front of a knitted
 * toque with ribs running to a small pom-pom in the club colour.
 */
function drawHead(ctx, team, x, y, facing) {
  const colors = TEAMS[team];
  const r = 0.1 * K;
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(x + fx * r * 0.6, y + fy * r * 0.6, r * 0.62, r * 0.8, facing, 0, Math.PI * 2);
  ctx.fill();
  const cx = x - fx * r * 0.15;
  const cy = y - fy * r * 0.15;
  const knit = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  knit.addColorStop(0, TOQUE_LIGHT);
  knit.addColorStop(1, colors.toque);
  ctx.fillStyle = knit;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i += 1) {
    const a = facing + Math.PI * (0.45 + (i / 5) * 1.1);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3);
    ctx.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
    ctx.stroke();
  }
  ctx.fillStyle = colors.handle;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.1, cy - r * 0.1, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function drawBroom(ctx, team, from, pad) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(8,14,30,0.22)';
  ctx.lineWidth = 0.04 * K;
  ctx.beginPath();
  ctx.moveTo(from.x + 3, from.y + 4);
  ctx.lineTo(pad.x + 2, pad.y + 3);
  ctx.stroke();
  ctx.strokeStyle = '#23262f';
  ctx.lineWidth = 0.036 * K;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(pad.x, pad.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.01 * K;
  ctx.stroke();
  const angle = Math.atan2(pad.y - from.y, pad.x - from.x) + Math.PI / 2;
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(8,14,30,0.25)';
  ctx.beginPath();
  ctx.roundRect(-0.13 * K + 2, -0.05 * K + 3, 0.26 * K, 0.1 * K, 0.035 * K);
  ctx.fill();
  ctx.fillStyle = '#1b1e26';
  ctx.beginPath();
  ctx.roundRect(-0.13 * K, -0.05 * K, 0.26 * K, 0.1 * K, 0.035 * K);
  ctx.fill();
  ctx.fillStyle = TEAMS[team].handle;
  ctx.beginPath();
  ctx.roundRect(-0.11 * K, -0.025 * K, 0.22 * K, 0.05 * K, 0.02 * K);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-0.1 * K, -0.02 * K, 0.2 * K, 0.01 * K);
  ctx.restore();
}

/** A soft shadow on the ice under a figure, cast away from the lanterns. */
function figureShadow(ctx, x, y, rx, ry, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, ry / rx);
  const shade = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
  shade.addColorStop(0, 'rgba(8,14,34,0.32)');
  shade.addColorStop(1, 'rgba(8,14,34,0)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A standing curler at screen (x, y) facing `facing` radians, holding a broom whose pad is at screen `pad`. */
function drawStandingCurler(ctx, team, x, y, facing, pad) {
  const colors = TEAMS[team];
  figureShadow(ctx, x + 0.1 * K, y + 0.12 * K, 0.36 * K, 0.27 * K, facing);
  const toPad = Math.atan2(pad.y - y, pad.x - x);
  const reach = { x: x + Math.cos(toPad) * 0.12 * K, y: y + Math.sin(toPad) * 0.12 * K };
  const handA = lerp(reach, pad, 0.16);
  const handB = lerp(reach, pad, 0.4);
  const cos = Math.cos(facing);
  const sin = Math.sin(facing);
  const local = (ahead, side) => ({ x: x + cos * ahead * K - sin * side * K, y: y + sin * ahead * K + cos * side * K });
  // Boots planted apart, toes showing in front of the body.
  ctx.fillStyle = PANTS;
  for (const side of [-1, 1]) {
    const boot = local(0.1, side * 0.13);
    ctx.beginPath();
    ctx.ellipse(boot.x, boot.y, 0.1 * K, 0.055 * K, facing, 0, Math.PI * 2);
    ctx.fill();
  }
  drawBroom(ctx, team, { x: reach.x - Math.cos(toPad) * 0.25 * K, y: reach.y - Math.sin(toPad) * 0.25 * K }, pad);
  // Sleeves from the shoulders to the hands on the handle, under the jacket's shoulders.
  ctx.lineCap = 'round';
  for (const [side, hand] of [
    [-1, handA],
    [1, handB],
  ]) {
    const s = local(0.02, side * 0.18);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 0.085 * K;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(hand.x, hand.y);
    ctx.stroke();
    ctx.strokeStyle = colors.jacketDark;
    ctx.lineWidth = 0.06 * K;
    ctx.stroke();
    ctx.strokeStyle = colors.jacket;
    ctx.lineWidth = 0.025 * K;
    ctx.stroke();
  }
  ctx.fillStyle = GLOVE;
  for (const hand of [handA, handB]) {
    ctx.beginPath();
    ctx.arc(hand.x, hand.y, 0.042 * K, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  // Shoulders and back: a rounded block wider across than deep, lit from up-left.
  const jacket = ctx.createLinearGradient(0.14 * K, -0.24 * K, -0.14 * K, 0.26 * K);
  jacket.addColorStop(0, colors.handleLight);
  jacket.addColorStop(0.25, colors.jacket);
  jacket.addColorStop(1, colors.jacketDark);
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.roundRect(-0.17 * K, -0.26 * K, 0.3 * K, 0.52 * K, 0.13 * K);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,6,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Collar seam behind the neck.
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 0.02 * K;
  ctx.beginPath();
  ctx.arc(0.01 * K, 0, 0.12 * K, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  // Club stripe across the back of the shoulders.
  ctx.strokeStyle = TEAMS[team].toque;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 0.03 * K;
  ctx.beginPath();
  ctx.moveTo(-0.1 * K, -0.22 * K);
  ctx.quadraticCurveTo(-0.15 * K, 0, -0.1 * K, 0.22 * K);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHead(ctx, team, x + cos * 0.015 * K, y + sin * 0.015 * K, facing);
}

/** The skip standing behind the broom, holding it on the spot the shot is aimed at. */
export function drawSkip(ctx, camera, team, broom, stone) {
  let wx = broom.x + 0.5;
  let wy = broom.y;
  // Step aside as a running stone comes near.
  if (stone && stone.moving && stone.x > broom.x - 3.5) wy += (broom.y >= 0 ? 1 : -1) * Math.min(1.2, (stone.x - (broom.x - 3.5)) * 0.5);
  wx = Math.min(wx, SHEET.length - 0.35);
  const x = worldToScreenX(camera, wx);
  const y = worldToScreenY(wy);
  const pad = { x: worldToScreenX(camera, broom.x), y: worldToScreenY(broom.y) };
  if (wy !== broom.y) pad.y = y + (pad.y - y) * 0.3;
  drawStandingCurler(ctx, team, x, y, Math.PI, pad);
}

/** The thrower sliding out of the hack in a lunge, hand on the stone until the release. */
export function drawThrower(ctx, camera, team, throwerX, holding) {
  const colors = TEAMS[team];
  const x = worldToScreenX(camera, throwerX);
  const y = worldToScreenY(0.02);
  if (x < -80 || x > 1360) return;
  figureShadow(ctx, x - 0.15 * K, y + 0.12 * K, 0.7 * K, 0.26 * K, 0);
  // Trailing leg stretched back along the ice.
  ctx.strokeStyle = PANTS;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.11 * K;
  ctx.beginPath();
  ctx.moveTo(x - 0.1 * K, y + 0.08 * K);
  ctx.lineTo(x - 0.8 * K, y + 0.16 * K);
  ctx.stroke();
  // Broom held out to the side for balance.
  drawBroom(ctx, team, { x: x - 0.1 * K, y: y - 0.2 * K }, { x: x + 0.15 * K, y: y - 0.85 * K });
  const jacket = ctx.createLinearGradient(x, y - 0.22 * K, x, y + 0.22 * K);
  jacket.addColorStop(0, colors.jacket);
  jacket.addColorStop(1, colors.jacketDark);
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.ellipse(x, y, 0.27 * K, 0.2 * K, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.jacketDark;
  ctx.lineWidth = 0.08 * K;
  ctx.beginPath();
  ctx.moveTo(x + 0.1 * K, y + 0.1 * K);
  ctx.lineTo(x + (holding ? 0.5 : 0.42) * K, y + (holding ? 0 : 0.12) * K);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 0.05 * K, y - 0.12 * K);
  ctx.lineTo(x - 0.05 * K, y - 0.24 * K);
  ctx.stroke();
  drawHead(ctx, team, x + 0.2 * K, y - 0.01 * K, 0);
}

/**
 * Where the two sweepers stand beside a running stone and where their brush pads are (world
 * metres): pads scrub back and forth across the stone's path while sweeping, and ride high
 * beside it while holding off.
 */
export function sweeperPositions(stone, sweepLevel, time) {
  const speed = Math.hypot(stone.vx, stone.vy);
  const heading = speed > 0.02 ? Math.atan2(stone.vy, stone.vx) : 0;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const toWorld = (ahead, side) => ({ x: stone.x + cos * ahead - sin * side, y: stone.y + sin * ahead + cos * side });
  return [-1, 1].map((side) => {
    const scrub = Math.sin(time * 2 * Math.PI * 4.2 + (side > 0 ? Math.PI : 0)) * 0.14 * sweepLevel;
    const body = toWorld(side < 0 ? 0.35 : 0.75, side * 0.7);
    const pad = sweepLevel > 0.05 ? toWorld((side < 0 ? 0.36 : 0.62) + scrub * 0.3, side * 0.06 + scrub) : toWorld(side < 0 ? 0.55 : 0.95, side * 0.38);
    return { body, pad, facing: heading - (side * Math.PI) / 2 };
  });
}

/** The two sweepers at `positions` (from sweeperPositions). */
export function drawSweepers(ctx, camera, team, positions) {
  for (const { body, pad, facing } of positions) {
    const x = worldToScreenX(camera, body.x);
    const y = worldToScreenY(body.y);
    drawStandingCurler(ctx, team, x, y, facing, { x: worldToScreenX(camera, pad.x), y: worldToScreenY(pad.y) });
  }
}
