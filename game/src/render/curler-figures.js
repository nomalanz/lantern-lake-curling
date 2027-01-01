// Upright miniature curlers standing on the tilted sheet in their club jackets, each in their own
// toque, pom-pom and scarf (a named curler's look from the rosters): boots planted on the ice,
// legs, shaded torso, arms gripping a diagonal broom whose pad rests flat on the ice, scarf
// trailing behind, and head with knitted toque & pom-pom. Supports real depth sorting by world y
// alongside the stones and vertical jump height (zHop) when celebrating.
import { SHEET } from '../core/sheet-geometry.js';
import { TILT_COS, projectPoint } from '../game/rink-camera.js';
import { TEAMS } from '../game/team-identity.js';

const PANTS = '#1b2030';
const GLOVE = '#15161c';
const SKIN = '#e8b48f';
const FIG_SCALE = 1.15;

function lerp3(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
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
 * The curler's scarf wrapped neatly around the neck at elevation `zNeck`, with a fringed tail
 * draping softly downward behind them (`flutter`, -1 to 1).
 */
function drawScarfTail(ctx, camera, look, wx, wy, zNeck, facing, flutter) {
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  const sideX = -fy;
  const sideY = fx;
  const sway = 0.05 * flutter;
  const neck = projectPoint(camera, wx - fx * 0.09, wy - fy * 0.09, zNeck - 0.02);
  const mid = projectPoint(camera, wx - fx * 0.19 + sideX * (0.04 + sway * 0.6), wy - fy * 0.19 + sideY * (0.04 + sway * 0.6), zNeck - 0.14);
  const tip = projectPoint(camera, wx - fx * 0.25 + sideX * (0.09 + sway), wy - fy * 0.25 + sideY * (0.09 + sway), zNeck - 0.26);
  const k = neck.scale * FIG_SCALE;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.48)';
  ctx.lineWidth = 0.062 * k;
  ctx.beginPath();
  ctx.moveTo(neck.x, neck.y);
  ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = look.scarf;
  ctx.lineWidth = 0.044 * k;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 0.011 * k;
  ctx.setLineDash([0.026 * k, 0.03 * k]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawScarfCollar(ctx, camera, look, wx, wy, zNeck) {
  const collar = projectPoint(camera, wx, wy, zNeck);
  const k = collar.scale * FIG_SCALE;
  ctx.save();
  ctx.fillStyle = look.scarf;
  ctx.strokeStyle = 'rgba(0,0,0,0.48)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(collar.x - 0.125 * k, collar.y - 0.03 * k, 0.25 * k, 0.068 * k, 0.032 * k);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(collar.x - 0.095 * k, collar.y - 0.018 * k, 0.19 * k, 0.014 * k);
  ctx.restore();
}

/**
 * An upright head with knitted toque, ribs and pom-pom at world `(wx, wy, zHead)`.
 * Back-facing figures show the knitted toque over the rear of the head; front/side figures show
 * the face oriented along `facing`. The scarf always sits underneath at neck level.
 */
function drawHead3D(ctx, camera, team, wx, wy, zHead, facing, look = clubLook(team), flutter = 0) {
  const c = projectPoint(camera, wx, wy, zHead);
  const k = c.scale * FIG_SCALE;
  const r = 0.122 * k;
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  const backView = fy < -0.25;
  const zNeck = zHead - 0.13;

  // Tail behind the head when facing toward the camera; collar hugs the neck beneath the chin.
  if (!backView) drawScarfTail(ctx, camera, look, wx, wy, zNeck, facing, flutter);
  drawScarfCollar(ctx, camera, look, wx, wy, zNeck);

  // Head sphere with crisp contour.
  ctx.fillStyle = backView ? look.toque : SKIN;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  ctx.fill();
  if (!backView) {
    const faceShade = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.25, r * 0.1, c.x, c.y, r);
    faceShade.addColorStop(0, 'rgba(255,244,230,0.22)');
    faceShade.addColorStop(1, 'rgba(70,36,20,0.32)');
    ctx.fillStyle = faceShade;
    ctx.fill();
    // Side hair/ear shadow when turned sideways so profile reads clearly.
    if (Math.abs(fx) > 0.55) {
      ctx.fillStyle = look.toque;
      ctx.beginPath();
      ctx.arc(c.x - fx * r * 0.2, c.y, r * 0.96, fx > 0 ? Math.PI * 0.55 : -Math.PI * 0.45, fx > 0 ? Math.PI * 1.45 : Math.PI * 0.45);
      ctx.fill();
    }
    const spread = 0.3 + 0.32 * Math.max(0, fy);
    const ox = fx * r * 0.44;
    const oy = r * 0.14;
    ctx.fillStyle = 'rgba(232,96,96,0.38)';
    for (const side of [-1, 1]) {
      const cx = c.x + ox + side * r * spread * 1.15;
      if (Math.hypot(cx - c.x, oy + r * 0.12) > r * 0.85) continue;
      ctx.beginPath();
      ctx.arc(cx, c.y + oy + r * 0.12, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#241712';
    for (const side of [-1, 1]) {
      const ex = c.x + ox + side * r * spread * 0.82;
      if (Math.hypot(ex - c.x, oy - r * 0.08) > r * 0.82) continue;
      ctx.beginPath();
      ctx.arc(ex, c.y + oy - r * 0.08, r * 0.082, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(110,42,30,0.65)';
    ctx.lineWidth = Math.max(0.9, r * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(c.x + ox, c.y + oy + r * 0.14, r * 0.16, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(8,10,18,0.6)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Knitted toque crown, brim band, ribs, and fluffy pom-pom on top.
  const crown = projectPoint(camera, wx, wy, zHead + 0.08);
  const brimY = backView ? c.y + r * 0.36 : c.y - r * 0.14;
  ctx.fillStyle = look.toque;
  ctx.beginPath();
  ctx.ellipse(crown.x, crown.y, r * 1.04, r * 0.9, 0, Math.PI, 0);
  ctx.lineTo(c.x + r * 1.04, brimY);
  ctx.lineTo(c.x - r * 1.04, brimY);
  ctx.closePath();
  ctx.fill();
  const knit = ctx.createRadialGradient(crown.x - r * 0.35, crown.y - r * 0.35, r * 0.1, crown.x, crown.y, r * 1.15);
  knit.addColorStop(0, 'rgba(255,255,255,0.34)');
  knit.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  knit.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = knit;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,10,18,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Ribbed brim band.
  const bandTop = backView ? c.y + r * 0.12 : c.y - r * 0.34;
  ctx.fillStyle = look.toque;
  ctx.beginPath();
  ctx.roundRect(c.x - r * 1.07, bandTop, r * 2.14, r * 0.32, r * 0.13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 0.9;
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(c.x + i * r * 0.28, bandTop + 1);
    ctx.lineTo(c.x + i * r * 0.28, bandTop + r * 0.3 - 1);
    ctx.stroke();
  }
  const pom = projectPoint(camera, wx, wy, zHead + 0.2);
  ctx.fillStyle = look.pom;
  ctx.beginPath();
  ctx.arc(pom.x, pom.y, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.44)';
  ctx.beginPath();
  ctx.arc(pom.x - r * 0.1, pom.y - r * 0.1, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Back-facing scarf tail drapes cleanly down the back of the jacket below the toque.
  if (backView) drawScarfTail(ctx, camera, look, wx, wy, zNeck, facing, flutter);
}

/** A diagonal 3D broom from shaft butt `fromW` ({x,y,z}) down to the pad lying flat on the ice at `padW`. */
function drawBroom3D(ctx, camera, team, fromW, padW) {
  const pFrom = projectPoint(camera, fromW.x, fromW.y, fromW.z);
  const pPad = projectPoint(camera, padW.x, padW.y, 0);
  const k = pPad.scale * FIG_SCALE;
  const shPad = projectPoint(camera, padW.x + 0.06, padW.y + 0.06, 0);
  const shFrom = projectPoint(camera, fromW.x + fromW.z * 0.22, fromW.y + fromW.z * 0.18, 0);
  ctx.lineCap = 'round';
  // Shadow laid on the ice.
  ctx.strokeStyle = 'rgba(6,12,26,0.28)';
  ctx.lineWidth = 0.036 * k;
  ctx.beginPath();
  ctx.moveTo(shFrom.x, shFrom.y);
  ctx.lineTo(shPad.x, shPad.y);
  ctx.stroke();
  // Shaft.
  ctx.strokeStyle = '#20242e';
  ctx.lineWidth = 0.034 * k;
  ctx.beginPath();
  ctx.moveTo(pFrom.x, pFrom.y);
  ctx.lineTo(pPad.x, pPad.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.01 * k;
  ctx.stroke();
  // Broom pad flattened on the tilted ice plane.
  const angle = Math.atan2(padW.y - fromW.y, padW.x - fromW.x) + Math.PI / 2;
  ctx.save();
  ctx.translate(pPad.x, pPad.y);
  ctx.scale(1, TILT_COS);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(6,10,24,0.34)';
  ctx.beginPath();
  ctx.roundRect(-0.125 * k + 2, -0.048 * k + 2, 0.25 * k, 0.096 * k, 0.034 * k);
  ctx.fill();
  ctx.fillStyle = '#1b1e26';
  ctx.beginPath();
  ctx.roundRect(-0.125 * k, -0.048 * k, 0.25 * k, 0.096 * k, 0.034 * k);
  ctx.fill();
  ctx.fillStyle = TEAMS[team].handle;
  ctx.beginPath();
  ctx.roundRect(-0.105 * k, -0.024 * k, 0.21 * k, 0.048 * k, 0.02 * k);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.36)';
  ctx.fillRect(-0.09 * k, -0.018 * k, 0.18 * k, 0.01 * k);
  ctx.restore();
}

/** A soft elongated shadow cast on the tilted ice under a standing figure. */
function figureShadow3D(ctx, camera, wx, wy, rxM, ryM, hop = 0) {
  const c = projectPoint(camera, wx + 0.14 + hop * 0.06, wy + 0.12 + hop * 0.04, 0);
  const k = c.scale * FIG_SCALE * (1 - 0.18 * hop);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(1, TILT_COS);
  const shade = ctx.createRadialGradient(0, 0, rxM * k * 0.15, 0, 0, rxM * k);
  shade.addColorStop(0, `rgba(6,12,28,${0.48 * (1 - 0.28 * hop)})`);
  shade.addColorStop(1, 'rgba(6,12,28,0)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(0, 0, rxM * k, ryM * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * An upright standing curler at world `(wx, wy, 0)` facing `facing` radians, holding a diagonal
 * broom whose pad rests on the ice at world `padW`. `pose.hop` (0..1) lifts the whole body in Z
 * while the cast shadow remains grounded on the ice.
 */
function drawStandingCurler(ctx, camera, team, wx, wy, facing, padW, pose = {}) {
  const { hop = 0, step = 0, look = clubLook(team), flutter = 0 } = pose;
  const colors = TEAMS[team];
  const zHop = hop * 0.28;
  const cos = Math.cos(facing);
  const sin = Math.sin(facing);
  const localW = (ahead, side, z) => ({ x: wx + cos * ahead - sin * side, y: wy + sin * ahead + cos * side, z });

  figureShadow3D(ctx, camera, wx, wy, 0.34, 0.24, hop);

  const base = projectPoint(camera, wx, wy, zHop);
  const k = base.scale * FIG_SCALE;
  const hipL = projectPoint(camera, wx - sin * -0.08, wy + cos * -0.08, 0.26 + zHop);
  const hipR = projectPoint(camera, wx - sin * 0.08, wy + cos * 0.08, 0.26 + zHop);
  const bootLW = localW(0.06 + step * 0.06, -0.1, 0.02 + zHop);
  const bootRW = localW(0.06 - step * 0.06, 0.1, 0.02 + zHop);
  const bootL = projectPoint(camera, bootLW.x, bootLW.y, bootLW.z);
  const bootR = projectPoint(camera, bootRW.x, bootRW.y, bootRW.z);

  // Legs and curling boots.
  ctx.lineCap = 'round';
  for (const [hip, boot] of [
    [hipL, bootL],
    [hipR, bootR],
  ]) {
    ctx.strokeStyle = PANTS;
    ctx.lineWidth = 0.105 * k;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(boot.x, boot.y);
    ctx.stroke();
    ctx.fillStyle = '#0d1018';
    ctx.beginPath();
    ctx.ellipse(boot.x + cos * 0.03 * k, boot.y + 0.01 * k, 0.072 * k, 0.038 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,220,245,0.2)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Broom 3D endpoints and hands on the shaft.
  const reachW = localW(0.14, 0.02, 0.44 + zHop);
  const pad3 = { x: padW.x, y: padW.y, z: 0 };
  const buttW = lerp3(pad3, reachW, 1.32);
  const handAW = lerp3(reachW, pad3, 0.12);
  const handBW = lerp3(reachW, pad3, 0.36);
  const broomBehind = padW.y < wy;

  if (broomBehind) drawBroom3D(ctx, camera, team, buttW, pad3);

  // Upright club jacket torso from hips to shoulders, wider at the shoulders with a hem trim.
  const waist = projectPoint(camera, wx, wy, 0.24 + zHop);
  const chest = projectPoint(camera, wx, wy, 0.56 + zHop);
  const torsoH = Math.max(8, waist.y - chest.y);
  const torsoW = 0.34 * k;
  const halfTop = torsoW * 0.52;
  const halfBot = torsoW * 0.43;
  const jacket = ctx.createLinearGradient(chest.x - halfTop, chest.y, chest.x + halfTop, waist.y);
  jacket.addColorStop(0, colors.handleLight);
  jacket.addColorStop(0.28, colors.jacket);
  jacket.addColorStop(1, colors.jacketDark);
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.moveTo(chest.x - halfTop, chest.y + torsoH * 0.24);
  ctx.quadraticCurveTo(chest.x - halfTop, chest.y, chest.x - halfTop * 0.5, chest.y);
  ctx.lineTo(chest.x + halfTop * 0.5, chest.y);
  ctx.quadraticCurveTo(chest.x + halfTop, chest.y, chest.x + halfTop, chest.y + torsoH * 0.24);
  ctx.lineTo(waist.x + halfBot, waist.y - torsoH * 0.14);
  ctx.quadraticCurveTo(waist.x + halfBot, waist.y, waist.x + halfBot * 0.55, waist.y);
  ctx.lineTo(waist.x - halfBot * 0.55, waist.y);
  ctx.quadraticCurveTo(waist.x - halfBot, waist.y, waist.x - halfBot, waist.y - torsoH * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,8,12,0.68)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // Front zipper or back club stripe depending on camera-facing direction.
  if (sin > 0.15) {
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = Math.max(1, 0.018 * k);
    ctx.beginPath();
    ctx.moveTo(chest.x + cos * torsoW * 0.18, chest.y + torsoH * 0.14);
    ctx.lineTo(chest.x + cos * torsoW * 0.18, waist.y - torsoH * 0.08);
    ctx.stroke();
    ctx.strokeStyle = TEAMS[team].toque;
    ctx.lineWidth = Math.max(1.5, 0.045 * k);
    ctx.beginPath();
    ctx.moveTo(chest.x - torsoW * 0.42, chest.y + torsoH * 0.48);
    ctx.lineTo(chest.x + torsoW * 0.42, chest.y + torsoH * 0.48);
    ctx.stroke();
  } else {
    ctx.strokeStyle = TEAMS[team].toque;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(2, 0.055 * k);
    ctx.beginPath();
    ctx.moveTo(chest.x - torsoW * 0.42, chest.y + torsoH * 0.36);
    ctx.quadraticCurveTo(chest.x, chest.y + torsoH * 0.48, chest.x + torsoW * 0.42, chest.y + torsoH * 0.36);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (!broomBehind) drawBroom3D(ctx, camera, team, buttW, pad3);

  // Arms from shoulders to gloved hands gripping the broom shaft.
  const shL = projectPoint(camera, wx - sin * -0.17, wy + cos * -0.17, 0.49 + zHop);
  const shR = projectPoint(camera, wx - sin * 0.17, wy + cos * 0.17, 0.49 + zHop);
  const hA = projectPoint(camera, handAW.x, handAW.y, handAW.z);
  const hB = projectPoint(camera, handBW.x, handBW.y, handBW.z);
  for (const [sh, hand] of [
    [shL, hA],
    [shR, hB],
  ]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.48)';
    ctx.lineWidth = 0.08 * k;
    ctx.beginPath();
    ctx.moveTo(sh.x, sh.y);
    ctx.lineTo(hand.x, hand.y);
    ctx.stroke();
    ctx.strokeStyle = colors.jacketDark;
    ctx.lineWidth = 0.056 * k;
    ctx.stroke();
    ctx.strokeStyle = colors.jacket;
    ctx.lineWidth = 0.024 * k;
    ctx.stroke();
  }
  ctx.fillStyle = GLOVE;
  for (const hand of [hA, hB]) {
    ctx.beginPath();
    ctx.arc(hand.x, hand.y, 0.036 * k, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHead3D(ctx, camera, team, wx + cos * 0.02, wy + sin * 0.02, 0.69 + zHop, facing, look, flutter || step || hop);
}

/** World position of the skip standing behind `broom` (shared between depth sorting and drawing). */
export function skipWorldPos(broom, stone) {
  let wx = broom.x + 0.5;
  let wy = broom.y;
  if (stone && stone.moving && stone.x > broom.x - 3.5) {
    const give = Math.min(1, (stone.x - (broom.x - 3.5)) * 0.4);
    wx += give * 0.9;
    wy += (broom.y >= 0 ? 1 : -1) * give * 0.55;
  }
  return { x: Math.min(wx, SHEET.length - 0.35), y: wy };
}

/**
 * The skip standing behind the broom, holding it on the spot the shot is aimed at. `calling`
 * makes them work the broom side to side while they shout for the sweepers (or cheer a good shot).
 */
export function drawSkip(ctx, camera, team, broom, stone, time = 0, calling = false, look = clubLook(team)) {
  const pos = skipWorldPos(broom, stone);
  const pad = { x: broom.x, y: pos.y !== broom.y ? pos.y + (broom.y - pos.y) * 0.3 : broom.y };
  if (calling) pad.y += Math.sin(time * 2 * Math.PI * 2.6) * 0.18;
  drawStandingCurler(ctx, camera, team, pos.x, pos.y, Math.PI, pad, {
    hop: calling ? Math.abs(Math.sin(time * 2 * Math.PI * 1.3)) * 0.38 : 0,
    look,
    flutter: Math.sin(time * 1.7) * 0.5,
  });
}

/** Four-pointed glints of lantern light floating around a celebrating curler. */
function drawCheerGlints(ctx, camera, wx, wy, zHop, time, seed) {
  const center = projectPoint(camera, wx, wy, 0.55 + zHop);
  const k = center.scale * FIG_SCALE;
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 4; i += 1) {
    const a = time * 1.6 + seed + (i * Math.PI) / 2;
    const d = (0.38 + 0.07 * Math.sin(time * 3 + i)) * k;
    const gx = center.x + Math.cos(a) * d;
    const gy = center.y + Math.sin(a) * d * 0.72;
    const s = (0.03 + 0.022 * Math.abs(Math.sin(time * 4 + i + seed))) * k;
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

/** Draw one celebrating curler at `spot` (`{ x, y, facing }`), jumping upright in Z. */
export function drawCelebrator(ctx, camera, team, spot, index, time, look = clubLook(team)) {
  const swing = spot.facing + Math.sin(time * 5.2 + index * 1.9) * 1.05;
  const pad = { x: spot.x + Math.cos(swing) * 0.56, y: spot.y + Math.sin(swing) * 0.56 };
  const hop = Math.abs(Math.sin(time * 4.4 + index * 1.3));
  drawStandingCurler(ctx, camera, team, spot.x, spot.y, spot.facing, pad, { hop, look, flutter: Math.sin(time * 4.4 + index) });
  drawCheerGlints(ctx, camera, spot.x, spot.y, hop * 0.28, time, index * 2.1);
}

/**
 * Curlers celebrating at world `spots` ({ x, y, facing }): jumping in turn, brooms swinging in a
 * wide arc over the ice, lantern glints around them.
 */
export function drawCelebration(ctx, camera, team, spots, time, looks = []) {
  spots.forEach((spot, i) => drawCelebrator(ctx, camera, team, spot, i, time, looks[i] ?? clubLook(team)));
}

/** The thrower sliding out of the hack in a low lunge, hand on the stone handle until release. */
export function drawThrower(ctx, camera, team, throwerX, holding, look = clubLook(team)) {
  const c = projectPoint(camera, throwerX, 0.02, 0);
  if (c.x < -120 || c.x > 1400) return;
  const colors = TEAMS[team];
  const k = c.scale * FIG_SCALE;
  figureShadow3D(ctx, camera, throwerX - 0.16, 0.06, 0.62, 0.22, 0);

  // Trailing leg stretched back along the ice.
  const hip = projectPoint(camera, throwerX - 0.12, 0.02, 0.18);
  const footBack = projectPoint(camera, throwerX - 0.78, 0.1, 0.04);
  ctx.strokeStyle = PANTS;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.105 * k;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(footBack.x, footBack.y);
  ctx.stroke();

  // Stabilizer broom held out to the side touching the ice.
  drawBroom3D(ctx, camera, team, { x: throwerX - 0.08, y: -0.14, z: 0.34 }, { x: throwerX + 0.12, y: -0.78, z: 0 });

  // Low crouching club jacket torso.
  const torso = projectPoint(camera, throwerX, 0.02, 0.32);
  const jacket = ctx.createLinearGradient(torso.x - 0.24 * k, torso.y - 0.16 * k, torso.x + 0.24 * k, torso.y + 0.16 * k);
  jacket.addColorStop(0, colors.handleLight);
  jacket.addColorStop(0.3, colors.jacket);
  jacket.addColorStop(1, colors.jacketDark);
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.ellipse(torso.x, torso.y, 0.25 * k, 0.16 * k, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,8,12,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Reaching arm to the stone handle.
  const sh = projectPoint(camera, throwerX + 0.12, 0.12, 0.32);
  const hand = projectPoint(camera, throwerX + (holding ? 0.52 : 0.42), holding ? 0 : 0.12, holding ? 0.2 : 0.24);
  ctx.strokeStyle = colors.jacketDark;
  ctx.lineWidth = 0.072 * k;
  ctx.beginPath();
  ctx.moveTo(sh.x, sh.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();
  drawHead3D(ctx, camera, team, throwerX + 0.18, -0.01, 0.48, 0, look, 0.4);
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

/** Draw one sweeper from `sweeperPositions`. */
export function drawSweeper(ctx, camera, team, entry, index, time = 0, sweepLevel = 0, walking = true, look = clubLook(team)) {
  const { body, pad, facing } = entry;
  const stroke = Math.sin(time * 2 * Math.PI * 4.2 + (index === 1 ? Math.PI : 0));
  const sway = stroke * sweepLevel;
  const wx = body.x + Math.cos(facing) * sway * 0.05;
  const wy = body.y + Math.sin(facing) * sway * 0.05;
  const step = walking ? Math.sin(time * 2 * Math.PI * 1.7 + index * 1.4) : 0;
  drawStandingCurler(ctx, camera, team, wx, wy, facing + sway * 0.16, pad, {
    step,
    look,
    flutter: walking ? Math.sin(time * 2 * Math.PI * 1.7 + index) : stroke * 0.3,
  });
}

/** The two sweepers at `positions` (from sweeperPositions). */
export function drawSweepers(ctx, camera, team, positions, time = 0, sweepLevel = 0, walking = true, looks = []) {
  positions.forEach((entry, i) => drawSweeper(ctx, camera, team, entry, i, time, sweepLevel, walking, looks[i] ?? clubLook(team)));
}
