// The curlers seen from above, in their club jackets, each in their own toque, pom-pom and scarf
// (a named curler's look from the rosters): the skip holding the broom where
// the shot is aimed (working it while they call the sweep), the thrower sliding out of the hack in
// a low lunge, the two sweepers who shuffle beside the stone and throw their weight into every
// stroke, and a club jumping and swinging its brooms when a shot or an end goes its way.
import { SHEET } from '../core/sheet-geometry.js';
import { VIEW, worldToScreenX, worldToScreenY } from '../game/rink-camera.js';
import { TEAMS } from '../game/team-identity.js';

/** Pixels per metre for the figures: drawn a fifth larger than life so the characters carry the scene. */
const K = VIEW.scale * 1.2;
const PANTS = '#1b2030';
const GLOVE = '#15161c';
const SKIN = '#e8b48f';

function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * A curler's portrait in a round medallion centred at screen (cx, cy), radius r: front on, in
 * their club jacket, their own toque (brim, ribs and pom-pom) and scarf, rosy from the cold.
 * Used on the call plate so the curler holding the broom has a face.
 */
export function drawPortrait(ctx, team, look, cx, cy, r) {
  const colors = TEAMS[team];
  ctx.save();
  // Medallion: a lantern-lit disc rimmed in the club colour.
  ctx.shadowColor = colors.handle;
  ctx.shadowBlur = 16;
  const back = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  back.addColorStop(0, '#ffe6a8');
  back.addColorStop(0.55, '#f0a14a');
  back.addColorStop(1, '#7a3412');
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.clip();
  // Shoulders in the club jacket.
  const jacket = ctx.createLinearGradient(cx, cy + r * 0.3, cx, cy + r);
  jacket.addColorStop(0, colors.jacket);
  jacket.addColorStop(1, colors.jacketDark);
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 1.05, r * 0.95, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Scarf wrapped at the neck, one end hanging down the chest.
  ctx.fillStyle = look.scarf;
  ctx.beginPath();
  ctx.roundRect(cx - r * 0.42, cy + r * 0.3, r * 0.84, r * 0.2, r * 0.1);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx + r * 0.12, cy + r * 0.38, r * 0.2, r * 0.48, r * 0.06);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(cx + r * 0.12, cy + r * 0.62, r * 0.2, r * 0.05);
  ctx.fillRect(cx + r * 0.12, cy + r * 0.74, r * 0.2, r * 0.05);
  ctx.restore();
  // Face.
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.05, r * 0.36, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(232,90,90,0.45)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * r * 0.2, cy + r * 0.15, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2a1a14';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * r * 0.14, cy + r * 0.02, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7a2e22';
  ctx.lineWidth = Math.max(1, r * 0.04);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.16, r * 0.12, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  // Toque: crown, ribbed brim and pom-pom.
  ctx.fillStyle = look.toque;
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.22, r * 0.42, r * 0.36, 0, Math.PI, 0);
  ctx.fill();
  const shade = ctx.createLinearGradient(cx - r * 0.4, 0, cx + r * 0.4, 0);
  shade.addColorStop(0, 'rgba(255,255,255,0.3)');
  shade.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.fillStyle = look.toque;
  ctx.beginPath();
  ctx.roundRect(cx - r * 0.45, cy - r * 0.27, r * 0.9, r * 0.17, r * 0.06);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx + i * r * 0.12, cy - r * 0.26);
    ctx.lineTo(cx + i * r * 0.12, cy - r * 0.11);
    ctx.stroke();
  }
  ctx.fillStyle = look.pom;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.62, r * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.stroke();
  // Rim.
  ctx.strokeStyle = colors.handle;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = colors.handleLight;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The club's own look, for a figure drawn without a named curler. */
function clubLook(team) {
  return { toque: TEAMS[team].toque, scarf: TEAMS[team].handleLight, pom: TEAMS[team].handle };
}

/**
 * The curler's scarf: wrapped round the neck, with a fringed tail trailing behind them that
 * flutters as they move (`flutter`, -1 to 1).
 */
function drawScarf(ctx, look, x, y, facing, flutter) {
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  const r = 0.1 * K;
  const neck = { x: x - fx * r * 0.9, y: y - fy * r * 0.9 };
  const side = { x: -fy, y: fx };
  const sway = 0.08 * K * flutter;
  const tip = { x: neck.x - fx * 0.34 * K + side.x * (0.12 * K + sway), y: neck.y - fy * 0.34 * K + side.y * (0.12 * K + sway) };
  const bend = { x: neck.x - fx * 0.12 * K + side.x * (0.02 * K - sway), y: neck.y - fy * 0.12 * K + side.y * (0.02 * K - sway) };
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 0.09 * K;
  ctx.beginPath();
  ctx.moveTo(neck.x, neck.y);
  ctx.quadraticCurveTo(bend.x, bend.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = look.scarf;
  ctx.lineWidth = 0.068 * K;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.012 * K;
  ctx.setLineDash([0.03 * K, 0.035 * K]);
  ctx.stroke();
  ctx.setLineDash([]);
  // The wrap round the neck, under the toque's brim.
  ctx.strokeStyle = look.scarf;
  ctx.lineWidth = 0.05 * K;
  ctx.beginPath();
  ctx.arc(x - fx * r * 0.2, y - fy * r * 0.2, r * 0.95, facing + Math.PI * 0.35, facing + Math.PI * 1.65);
  ctx.stroke();
}

/**
 * A head seen from the top, looking along `facing`: the face peeks out in front of a knitted
 * toque in the curler's own colour, ribs running to their pom-pom, a scarf round the neck.
 */
function drawHead(ctx, team, x, y, facing, look = clubLook(team), flutter = 0) {
  const r = 0.1 * K;
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  drawScarf(ctx, look, x, y, facing, flutter);
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(x + fx * r * 0.6, y + fy * r * 0.6, r * 0.62, r * 0.8, facing, 0, Math.PI * 2);
  ctx.fill();
  const cx = x - fx * r * 0.15;
  const cy = y - fy * r * 0.15;
  ctx.fillStyle = look.toque;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
  ctx.fill();
  const knit = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r * 1.08);
  knit.addColorStop(0, 'rgba(255,255,255,0.38)');
  knit.addColorStop(0.6, 'rgba(255,255,255,0.05)');
  knit.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = knit;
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
  ctx.fillStyle = look.pom;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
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

/**
 * A standing curler at screen (x, y) facing `facing` radians, holding a broom whose pad is at
 * screen `pad`. `pose.hop` (0 to 1) lifts them off the ice in a jump, so they grow and their
 * shadow stays behind; `pose.step` (-1 to 1) shuffles the boots as they walk.
 */
function drawStandingCurler(ctx, team, x, y, facing, pad, pose = {}) {
  const { hop = 0, step = 0, look = clubLook(team), flutter = 0 } = pose;
  const colors = TEAMS[team];
  figureShadow(ctx, x + 0.1 * K, y + 0.12 * K, 0.36 * K * (1 - 0.18 * hop), 0.27 * K * (1 - 0.18 * hop), facing);
  ctx.save();
  if (hop > 0) {
    const lift = 1 + 0.16 * hop;
    ctx.translate(x - 0.05 * K * hop, y - 0.08 * K * hop);
    ctx.scale(lift, lift);
    ctx.translate(-x, -y);
  }
  const toPad = Math.atan2(pad.y - y, pad.x - x);
  const reach = { x: x + Math.cos(toPad) * 0.12 * K, y: y + Math.sin(toPad) * 0.12 * K };
  const handA = lerp(reach, pad, 0.16);
  const handB = lerp(reach, pad, 0.4);
  const cos = Math.cos(facing);
  const sin = Math.sin(facing);
  const local = (ahead, side) => ({ x: x + cos * ahead * K - sin * side * K, y: y + sin * ahead * K + cos * side * K });
  // Boots planted apart, toes showing in front of the body; walking, they shuffle in turn.
  ctx.fillStyle = PANTS;
  for (const side of [-1, 1]) {
    const boot = local(0.1 + side * step * 0.05, side * 0.13 + step * 0.04);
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
  drawHead(ctx, team, x + cos * 0.015 * K, y + sin * 0.015 * K, facing, look, flutter || step || hop);
  ctx.restore();
}

/**
 * The skip standing behind the broom, holding it on the spot the shot is aimed at. `calling`
 * makes them work the broom side to side while they shout for the sweepers (or cheer a good shot).
 */
export function drawSkip(ctx, camera, team, broom, stone, time = 0, calling = false, look = clubLook(team)) {
  let wx = broom.x + 0.5;
  let wy = broom.y;
  // Step back and aside as a running stone comes near, staying on the house end of the shot.
  if (stone && stone.moving && stone.x > broom.x - 3.5) {
    const give = Math.min(1, (stone.x - (broom.x - 3.5)) * 0.4);
    wx += give * 0.9;
    wy += (broom.y >= 0 ? 1 : -1) * give * 0.55;
  }
  wx = Math.min(wx, SHEET.length - 0.35);
  const x = worldToScreenX(camera, wx);
  const y = worldToScreenY(wy);
  const pad = { x: worldToScreenX(camera, broom.x), y: worldToScreenY(broom.y) };
  if (wy !== broom.y) pad.y = y + (pad.y - y) * 0.3;
  if (calling) pad.y += Math.sin(time * 2 * Math.PI * 2.6) * 0.2 * K;
  drawStandingCurler(ctx, team, x, y, Math.PI, pad, { hop: calling ? Math.abs(Math.sin(time * 2 * Math.PI * 1.3)) * 0.35 : 0, look, flutter: Math.sin(time * 1.7) * 0.5 });
}

/** Four-pointed glints of lantern light around a celebrating curler. */
function drawCheerGlints(ctx, x, y, time, seed) {
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 4; i += 1) {
    const a = time * 1.6 + seed + (i * Math.PI) / 2;
    const d = (0.42 + 0.08 * Math.sin(time * 3 + i)) * K;
    const gx = x + Math.cos(a) * d;
    const gy = y + Math.sin(a) * d * 0.8;
    const s = (0.035 + 0.025 * Math.abs(Math.sin(time * 4 + i + seed))) * K;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(gx, gy - s * 2);
    ctx.lineTo(gx + s * 0.45, gy - s * 0.45);
    ctx.lineTo(gx + s * 2, gy);
    ctx.lineTo(gx + s * 0.45, gy + s * 0.45);
    ctx.lineTo(gx, gy + s * 2);
    ctx.lineTo(gx - s * 0.45, gy + s * 0.45);
    ctx.lineTo(gx - s * 2, gy);
    ctx.lineTo(gx - s * 0.45, gy - s * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Curlers celebrating at world `spots` ({ x, y, facing }): jumping in turn, brooms swinging in a
 * wide arc over the ice, lantern glints around them. `looks` dresses each one (by spot).
 */
export function drawCelebration(ctx, camera, team, spots, time, looks = []) {
  spots.forEach((spot, i) => {
    const x = worldToScreenX(camera, spot.x);
    const y = worldToScreenY(spot.y);
    const swing = spot.facing + Math.sin(time * 5.2 + i * 1.9) * 1.1;
    const pad = { x: x + Math.cos(swing) * 0.62 * K, y: y + Math.sin(swing) * 0.62 * K };
    const hop = Math.abs(Math.sin(time * 4.4 + i * 1.3));
    drawStandingCurler(ctx, team, x, y, spot.facing, pad, { hop, look: looks[i] ?? clubLook(team), flutter: Math.sin(time * 4.4 + i) });
    drawCheerGlints(ctx, x, y, time, i * 2.1);
  });
}

/** The thrower sliding out of the hack in a lunge, hand on the stone until the release. */
export function drawThrower(ctx, camera, team, throwerX, holding, look = clubLook(team)) {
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
  drawHead(ctx, team, x + 0.2 * K, y - 0.01 * K, 0, look, 0.4);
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

/**
 * The two sweepers at `positions` (from sweeperPositions). While they sweep they put their weight
 * into each stroke: the body sways toward the brush and the shoulders twist with it, in time with
 * the scrub; while the stone runs they shuffle along beside it. `looks` dresses each sweeper.
 */
export function drawSweepers(ctx, camera, team, positions, time = 0, sweepLevel = 0, walking = true, looks = []) {
  positions.forEach(({ body, pad, facing }, i) => {
    const stroke = Math.sin(time * 2 * Math.PI * 4.2 + (i === 1 ? Math.PI : 0));
    const sway = stroke * sweepLevel;
    const x = worldToScreenX(camera, body.x) + Math.cos(facing) * sway * 0.05 * K;
    const y = worldToScreenY(body.y) + Math.sin(facing) * sway * 0.05 * K;
    const step = walking ? Math.sin(time * 2 * Math.PI * 1.7 + i * 1.4) : 0;
    drawStandingCurler(ctx, team, x, y, facing + sway * 0.16, { x: worldToScreenX(camera, pad.x), y: worldToScreenY(pad.y) }, { step, look: looks[i] ?? clubLook(team), flutter: walking ? Math.sin(time * 2 * Math.PI * 1.7 + i) : stroke * 0.3 });
  });
}
