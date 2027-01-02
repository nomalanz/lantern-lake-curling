// Upright stylized 2.5D curlers standing on the tilted sheet in tailored club jackets, each named
// player distinct by skin tone, hair style/colour, knit toque, accent band, pom-pom, and draped
// wool scarf: articulated legs and curling boots (with slider soles), shaded torso with yoke and
// club stripe, bent arms gripping slim graphite brooms with grounded heads, expressive faces, and
// distinct poses for the skip, leaning sweepers, lunging thrower, and celebrating trio.
// Depth-sorted alongside the stones by world y; zero per-frame shadowBlur in world figures.
import { SHEET } from '../core/sheet-geometry.js';
import { TILT_COS, projectPoint } from '../game/rink-camera.js';
import { TEAMS } from '../game/team-identity.js';

const PANTS = '#1b2234';
const PANTS_HI = '#364566';
const PANTS_DARK = '#111522';
const GLOVE = '#191d28';
const GLOVE_HI = '#353d52';
const OUTLINE = '#0a0d16';
const SHAFT = '#262b38';
const FIG_SCALE = 1.0;

/** Subtle visual traits per named curler (hair, skin, toque trim, scarf stripe, facial hair). */
const CHARACTER_PROFILES = Object.freeze({
  // Lantern Lake Loons
  'Maren Voss': { skin: '#f0c4a4', hair: '#7f3b22', hairStyle: 'bangs', facial: null, toqueBand: '#7fd3ff', scarfStripe: '#e9f6ff' },
  'Tobi Okafor': { skin: '#905834', hair: '#1c1512', hairStyle: 'coiled', facial: null, toqueBand: '#ffe066', scarfStripe: '#ff9f43' },
  'Ines Larkin': { skin: '#d0946d', hair: '#271916', hairStyle: 'ponytail', facial: null, toqueBand: '#ff8fb1', scarfStripe: '#ffe066' },
  'Oda Strand': { skin: '#f3cab0', hair: '#d4ad64', hairStyle: 'braid', facial: null, toqueBand: '#2d3f8f', scarfStripe: '#e9b23a' },
  // Ridgeback Ravens
  'Juno Pike': { skin: '#e8bda2', hair: '#2c2b35', hairStyle: 'bob', facial: null, toqueBand: '#ffd0d6', scarfStripe: '#ffffff' },
  'Bram Kettle': { skin: '#c98c66', hair: '#4e3120', hairStyle: 'short', facial: 'beard', toqueBand: '#f2f0e6', scarfStripe: '#ff7a8a' },
  'Lise Marrow': { skin: '#dfb08e', hair: '#6b4c32', hairStyle: 'wavy', facial: null, toqueBand: '#ffb35c', scarfStripe: '#3a2e25' },
  'Wren Adair': { skin: '#ebd0be', hair: '#181822', hairStyle: 'sweep', facial: null, toqueBand: '#e0384f', scarfStripe: '#f2f0e6' },
  'Corvin Hale': { skin: '#d29a76', hair: '#3e3c44', hairStyle: 'slick', facial: 'goatee', toqueBand: '#ffd0d6', scarfStripe: '#e0384f' },
  'Sable Quist': { skin: '#cfa07d', hair: '#15141f', hairStyle: 'bob', facial: null, toqueBand: '#7a2d8f', scarfStripe: '#f2f0e6' },
});

const FALLBACK_SKINS = ['#efc3a3', '#d49a74', '#e8bda2', '#9c623d'];
const FALLBACK_HAIRS = ['#2d1e18', '#5e3c24', '#1d1d26', '#8a4c2a'];

function parseHex(hex) {
  const clean = hex && hex.startsWith('#') ? hex.slice(1) : '808080';
  const n = Number.parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(ar + (br - ar) * k)},${Math.round(ag + (bg - ag) * k)},${Math.round(ab + (bb - ab) * k)})`;
}

function profileFor(look) {
  if (look?.name && CHARACTER_PROFILES[look.name]) return CHARACTER_PROFILES[look.name];
  const h = look?.toque ? parseHex(look.toque).reduce((s, v) => s + v, 0) : 0;
  return {
    skin: FALLBACK_SKINS[h % FALLBACK_SKINS.length],
    hair: FALLBACK_HAIRS[(h >> 2) % FALLBACK_HAIRS.length],
    hairStyle: h % 2 === 0 ? 'short' : 'bangs',
    facial: null,
    toqueBand: look?.pom ?? '#ffffff',
    scarfStripe: '#ffffff',
  };
}

/** The club's own look, for a figure drawn without a named curler. */
function clubLook(team) {
  return { toque: TEAMS[team].toque, scarf: TEAMS[team].handleLight, pom: TEAMS[team].handle };
}

function lerp3(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

function dist3(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

/** Orthonormal horizontal basis for `facing` radians (`right` runs perpendicular clockwise in +y-near coords). */
function basis(facing) {
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  return { fx, fy, rx: -fy, ry: fx };
}

function local3(wx, wy, b, ahead, side, z) {
  return { x: wx + b.fx * ahead + b.rx * side, y: wy + b.fy * ahead + b.ry * side, z };
}

/** Draw a fluffy multi-tuft pom-pom centred at screen (px, py) with radius r. */
function drawPomPom(ctx, px, py, r, color, lineWidth = 1) {
  const shade = mixHex(color, '#131626', 0.34);
  const hi = mixHex(color, '#fff7e0', 0.42);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(px, py, r * 1.04, 0, Math.PI * 2);
  ctx.fill();
  const tufts = 6;
  ctx.fillStyle = color;
  for (let i = 0; i < tufts; i += 1) {
    const a = (i / tufts) * Math.PI * 2 + 0.35;
    ctx.beginPath();
    ctx.arc(px + Math.cos(a) * r * 0.44, py + Math.sin(a) * r * 0.44, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(px, py, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.arc(px - r * 0.28, py - r * 0.28, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,20,0.52)';
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(px, py, r * 1.04, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Shared expressive facial features for both the call-plate portrait and upright world heads.
 * `ox` shifts features horizontally for 3/4 and side views; `spread` compresses them near profile.
 */
function drawFaceFeatures(ctx, cx, cy, r, prof, { ox = 0, oy = 0, spread = 1, mood = 'calm', detail = 1 } = {}) {
  const eyeY = cy + oy - r * 0.06;
  const cheekY = cy + oy + r * 0.16;
  const noseY = cy + oy + r * 0.09;
  const mouthY = cy + oy + r * 0.28;
  const eyeSep = r * 0.31 * spread;
  const fx = cx + ox;

  // Soft cold-weather cheek blush (radial, never hard dots).
  for (const side of [-1, 1]) {
    const chX = fx + side * r * 0.42 * spread;
    if (Math.hypot(chX - cx, cheekY - cy) > r * 0.88) continue;
    const chR = r * (0.2 + 0.05 * (1 - detail));
    const blush = ctx.createRadialGradient(chX, cheekY, 0, chX, cheekY, chR);
    blush.addColorStop(0, 'rgba(226,92,98,0.42)');
    blush.addColorStop(1, 'rgba(226,92,98,0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(chX, cheekY, chR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Facial hair (beard / goatee) for character variety.
  if (prof.facial === 'beard' && detail >= 0.4) {
    ctx.fillStyle = mixHex(prof.hair, '#141114', 0.15);
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.ellipse(fx * 0.72 + cx * 0.28, cy + r * 0.56, r * (0.48 * spread + 0.16), r * 0.34, 0, 0, Math.PI);
    ctx.quadraticCurveTo(cx - r * 0.58 * spread, cy + r * 0.24, cx - r * 0.45 * spread, cy + r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (prof.facial === 'goatee' && detail >= 0.4) {
    ctx.fillStyle = mixHex(prof.hair, '#141114', 0.2);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(fx - r * 0.18 * spread, mouthY + r * 0.16);
    ctx.quadraticCurveTo(fx, cy + r * 0.78, fx + r * 0.18 * spread, mouthY + r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Eyebrows angled subtly with expression.
  const browTilt = mood === 'effort' || mood === 'call' ? 0.22 : mood === 'focus' ? 0.14 : mood === 'cheer' ? -0.14 : 0.04;
  ctx.strokeStyle = mixHex(prof.hair, '#0c0908', 0.4);
  ctx.lineWidth = Math.max(1, r * 0.085);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const bx = fx + side * eyeSep;
    if (Math.hypot(bx - cx, eyeY - r * 0.22 - cy) > r * 0.86) continue;
    const hw = r * (0.14 * spread + 0.04);
    const by = eyeY - r * (mood === 'cheer' ? 0.23 : 0.19);
    ctx.beginPath();
    ctx.moveTo(bx - hw, by - side * browTilt * hw);
    ctx.lineTo(bx + hw, by + side * browTilt * hw);
    ctx.stroke();
  }

  // Eyes: happy squinted arcs when cheering, bright crisp eyes with catchlights otherwise.
  for (const side of [-1, 1]) {
    const ex = fx + side * eyeSep;
    if (Math.hypot(ex - cx, eyeY - cy) > r * 0.82) continue;
    if (mood === 'cheer' && detail >= 0.45) {
      ctx.strokeStyle = '#1f1614';
      ctx.lineWidth = Math.max(1.1, r * 0.08);
      ctx.beginPath();
      ctx.arc(ex, eyeY + r * 0.04, r * (0.1 * spread + 0.03), Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      const ew = r * (0.095 * (0.55 + 0.45 * spread));
      const eh = r * 0.115;
      if (detail >= 0.75) {
        ctx.fillStyle = '#fbf6ee';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, ew * 1.28, eh * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#1e1512';
      ctx.beginPath();
      ctx.ellipse(ex + ox * 0.05, eyeY, ew * 0.92, eh * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();
      if (detail >= 0.55) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - ew * 0.28, eyeY - eh * 0.34, Math.max(0.7, r * 0.036), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle nose bridge/tip shading.
  const noseDir = ox >= 0 ? 1 : -1;
  const noseX = fx + noseDir * r * (detail >= 0.5 ? 0.04 : 0.06) * (1 - 0.5 * spread);
  ctx.fillStyle = mixHex(prof.skin, '#8c4e36', 0.34);
  ctx.beginPath();
  ctx.ellipse(noseX, noseY + r * 0.02, r * (0.075 + 0.04 * (1 - spread)), r * 0.062, 0, 0, Math.PI * 2);
  ctx.fill();
  if (detail >= 0.75) {
    ctx.fillStyle = mixHex(prof.skin, '#fff3e6', 0.38);
    ctx.beginPath();
    ctx.arc(noseX - noseDir * r * 0.02, noseY - r * 0.01, r * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive mouth.
  const mouthW = r * (0.2 * spread + 0.04);
  if (mood === 'call' || mood === 'cheer') {
    const mh = r * (mood === 'cheer' ? 0.17 : 0.15);
    ctx.fillStyle = '#5c1f22';
    ctx.beginPath();
    ctx.ellipse(fx, mouthY + r * 0.03, mouthW * 0.88, mh, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    if (detail >= 0.55) {
      ctx.fillStyle = '#f8f2e8';
      ctx.fillRect(fx - mouthW * 0.56, mouthY + r * 0.02, mouthW * 1.12, mh * 0.32);
    }
    ctx.strokeStyle = 'rgba(72,22,22,0.75)';
    ctx.lineWidth = Math.max(0.8, r * 0.04);
    ctx.stroke();
  } else if (mood === 'focus' || mood === 'effort') {
    ctx.strokeStyle = '#753129';
    ctx.lineWidth = Math.max(0.9, r * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx - mouthW * 0.65, mouthY + r * 0.03);
    ctx.quadraticCurveTo(fx, mouthY + r * (mood === 'effort' ? 0.07 : 0.04), fx + mouthW * 0.65, mouthY + r * 0.01);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#7d3028';
    ctx.lineWidth = Math.max(1, r * 0.062);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(fx, mouthY - r * 0.06, mouthW * 0.92, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }
}

/** Draw the knit toque (curved slouched crown, ribbed cuff band, accent stripe, fluffy pom-pom). */
function drawToqueShape(ctx, cx, cy, r, look, prof, { back = false, shiftX = 0, brimTilt = 0 } = {}) {
  const base = look.toque;
  const dark = mixHex(base, '#0b0e1c', 0.38);
  const hi = mixHex(base, '#fff3dc', 0.28);
  const brimY = back ? cy + r * 0.22 : cy - r * 0.32;
  const crownTopY = cy - r * 1.32;
  const bandH = r * 0.34;

  // Dome crown softly slouched slightly backward from face direction.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.06, brimY + r * 0.08);
  ctx.bezierCurveTo(cx - r * 1.12, cy - r * 0.95, cx - r * 0.45 + shiftX * r, crownTopY, cx + shiftX * r * 0.4, crownTopY);
  ctx.bezierCurveTo(cx + r * 0.45 + shiftX * r, crownTopY, cx + r * 1.12, cy - r * 0.95, cx + r * 1.06, brimY + r * 0.08);
  if (back) {
    ctx.quadraticCurveTo(cx, brimY + r * 0.62, cx - r * 1.06, brimY + r * 0.08);
  } else {
    ctx.quadraticCurveTo(cx, brimY - r * 0.12, cx - r * 1.06, brimY + r * 0.08);
  }
  ctx.closePath();

  const crownGrad = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.92, r * 0.08, cx, cy - r * 0.4, r * 1.25);
  crownGrad.addColorStop(0, hi);
  crownGrad.addColorStop(0.55, base);
  crownGrad.addColorStop(1, dark);
  ctx.fillStyle = crownGrad;
  ctx.fill();

  // Woven accent stripe across crown for crisp per-player distinction.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = prof.toqueBand;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = Math.max(1.5, r * 0.13);
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.15, brimY - r * 0.28);
  ctx.quadraticCurveTo(cx, brimY - r * 0.46 + brimTilt * r, cx + r * 1.15, brimY - r * 0.28);
  ctx.stroke();
  ctx.globalAlpha = 0.24;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(0.8, r * 0.045);
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.1, brimY - r * 0.42);
  ctx.quadraticCurveTo(cx, brimY - r * 0.6 + brimTilt * r, cx + r * 1.1, brimY - r * 0.42);
  ctx.stroke();
  // Subtle vertical knit seams on dome.
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#070912';
  ctx.lineWidth = Math.max(0.7, r * 0.032);
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx + shiftX * r * 0.35 + i * r * 0.09, crownTopY + r * 0.04);
    ctx.quadraticCurveTo(cx + i * r * 0.34, cy - r * 0.55, cx + i * r * 0.31, brimY + r * 0.1);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, r * 0.065);
  ctx.stroke();

  // Folded ribbed cuff arching smoothly over the brow / down the nape.
  const cuffTop = brimY - bandH * 0.62;
  const cuffBot = brimY + bandH * 0.38;
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.12, cuffTop + r * 0.12);
  ctx.quadraticCurveTo(cx, cuffTop - (back ? -r * 0.12 : r * 0.16) + brimTilt * r, cx + r * 1.12, cuffTop + r * 0.12);
  ctx.quadraticCurveTo(cx + r * 1.15, (cuffTop + cuffBot) / 2, cx + r * 1.09, cuffBot + r * 0.12);
  ctx.quadraticCurveTo(cx, cuffBot - (back ? -r * 0.2 : r * 0.12) + brimTilt * r, cx - r * 1.09, cuffBot + r * 0.12);
  ctx.quadraticCurveTo(cx - r * 1.15, (cuffTop + cuffBot) / 2, cx - r * 1.12, cuffTop + r * 0.12);
  ctx.closePath();

  const cuffGrad = ctx.createLinearGradient(cx - r * 1.1, cuffTop, cx + r * 1.1, cuffBot);
  cuffGrad.addColorStop(0, mixHex(base, '#fff3dc', 0.24));
  cuffGrad.addColorStop(0.5, base);
  cuffGrad.addColorStop(1, mixHex(base, '#0b0e1c', 0.44));
  ctx.fillStyle = cuffGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(0.75, r * 0.036);
  for (let i = -4; i <= 4; i += 1) {
    const rx = cx + i * r * 0.24;
    ctx.beginPath();
    ctx.moveTo(rx, cuffTop - r * 0.2);
    ctx.lineTo(rx - i * r * 0.015, cuffBot + r * 0.25);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(0.95, r * 0.06);
  ctx.stroke();

  // Fluffy pom-pom perched atop crown.
  drawPomPom(ctx, cx + shiftX * r * 0.45, crownTopY - r * 0.14, r * 0.34, look.pom, Math.max(0.9, r * 0.055));
  ctx.restore();
}

/**
 * A curler's portrait in a round medallion centred at screen (cx, cy), radius r: front on, in
 * their club jacket with yoke & zipper, distinctive hair/skin/features, knitted toque with accent
 * stripe and fluffy pom-pom, and draped scarf with knit stripes and fringe.
 */
export function drawPortrait(ctx, team, look, cx, cy, r) {
  const colors = TEAMS[team];
  const prof = profileFor(look);
  ctx.save();
  // Medallion: warm lantern disc rimmed in the club colour.
  ctx.shadowColor = colors.handle;
  ctx.shadowBlur = 16;
  const back = ctx.createRadialGradient(cx - r * 0.12, cy - r * 0.35, r * 0.08, cx, cy, r);
  back.addColorStop(0, '#fff0bd');
  back.addColorStop(0.55, '#efa046');
  back.addColorStop(1, '#6f2e12');
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.clip();

  // Tailored club jacket shoulders, yoke, zipper and club stripe.
  const jGrad = ctx.createLinearGradient(cx - r * 0.85, cy + r * 0.35, cx + r * 0.85, cy + r * 1.05);
  jGrad.addColorStop(0, mixHex(colors.jacket, colors.handleLight, 0.36));
  jGrad.addColorStop(0.45, colors.jacket);
  jGrad.addColorStop(1, mixHex(colors.jacketDark, '#12182b', 0.35));
  ctx.fillStyle = jGrad;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.96, cy + r * 1.15);
  ctx.quadraticCurveTo(cx - r * 0.82, cy + r * 0.44, cx - r * 0.34, cy + r * 0.38);
  ctx.lineTo(cx + r * 0.34, cy + r * 0.38);
  ctx.quadraticCurveTo(cx + r * 0.82, cy + r * 0.44, cx + r * 0.96, cy + r * 1.15);
  ctx.closePath();
  ctx.fill();
  // Dark shoulder yoke + club chest stripe + zipper.
  ctx.fillStyle = mixHex(colors.jacketDark, '#0f1426', 0.25);
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.56, r * 0.72, r * 0.17, 0, Math.PI, 0);
  ctx.lineTo(cx + r * 0.72, cy + r * 0.58);
  ctx.quadraticCurveTo(cx, cy + r * 0.66, cx - r * 0.72, cy + r * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = look.toque;
  ctx.lineWidth = r * 0.095;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.8, cy + r * 0.72);
  ctx.quadraticCurveTo(cx, cy + r * 0.8, cx + r * 0.8, cy + r * 0.72);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10,12,20,0.55)';
  ctx.lineWidth = Math.max(1.2, r * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.48);
  ctx.lineTo(cx, cy + r * 1.05);
  ctx.stroke();

  // Neck + shadow.
  ctx.fillStyle = mixHex(prof.skin, '#6e3a28', 0.24);
  ctx.fillRect(cx - r * 0.16, cy + r * 0.24, r * 0.32, r * 0.22);

  // Draped knit scarf wrap + tapered chest tail with stripes and fringe.
  const scarfDark = mixHex(look.scarf, '#0e1220', 0.34);
  ctx.fillStyle = mixHex(look.scarf, '#fff7e8', 0.18);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.1, r * 0.04);
  // Hanging tail.
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.1, cy + r * 0.44);
  ctx.quadraticCurveTo(cx + r * 0.34, cy + r * 0.54, cx + r * 0.32, cy + r * 0.88);
  ctx.lineTo(cx + r * 0.1, cy + r * 0.9);
  ctx.quadraticCurveTo(cx + r * 0.08, cy + r * 0.62, cx + r * 0.06, cy + r * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = prof.scarfStripe;
  ctx.fillRect(cx + r * 0.11, cy + r * 0.66, r * 0.21, r * 0.055);
  ctx.fillRect(cx + r * 0.11, cy + r * 0.77, r * 0.21, r * 0.045);
  // Wrapped collar.
  const scGrad = ctx.createLinearGradient(cx - r * 0.48, cy + r * 0.3, cx + r * 0.48, cy + r * 0.52);
  scGrad.addColorStop(0, mixHex(look.scarf, '#fff7e8', 0.25));
  scGrad.addColorStop(0.55, look.scarf);
  scGrad.addColorStop(1, scarfDark);
  ctx.fillStyle = scGrad;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.46, cy + r * 0.34);
  ctx.quadraticCurveTo(cx, cy + r * 0.44, cx + r * 0.46, cy + r * 0.34);
  ctx.quadraticCurveTo(cx + r * 0.5, cy + r * 0.48, cx + r * 0.38, cy + r * 0.52);
  ctx.quadraticCurveTo(cx, cy + r * 0.6, cx - r * 0.38, cy + r * 0.52);
  ctx.quadraticCurveTo(cx - r * 0.5, cy + r * 0.48, cx - r * 0.46, cy + r * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Ears peeking out either side.
  const hr = r * 0.36;
  const hy = cy + r * 0.04;
  ctx.fillStyle = mixHex(prof.skin, '#8a4c32', 0.22);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * hr * 0.98, hy + hr * 0.06, hr * 0.19, hr * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,12,20,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Hair peeking below toque (braid / ponytail / bob / side wisps).
  ctx.fillStyle = prof.hair;
  if (prof.hairStyle === 'braid') {
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(cx - hr * 0.86, hy + hr * (0.45 + i * 0.28), hr * 0.22, hr * 0.2, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prof.hairStyle === 'ponytail' || prof.hairStyle === 'bob' || prof.hairStyle === 'wavy') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * hr * 0.86, hy + hr * 0.28, hr * 0.24, hr * 0.52, side * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sculpted head / jawline.
  const faceGrad = ctx.createRadialGradient(cx - hr * 0.32, hy - hr * 0.28, hr * 0.08, cx, hy, hr * 1.15);
  faceGrad.addColorStop(0, mixHex(prof.skin, '#fff3e4', 0.28));
  faceGrad.addColorStop(0.65, prof.skin);
  faceGrad.addColorStop(1, mixHex(prof.skin, '#5f3220', 0.3));
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(cx, hy, hr * 0.96, hr * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brim cast shadow + front fringe hair wisps inside face clip.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(55,28,22,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, hy - hr * 0.34, hr * 1.1, hr * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = prof.hair;
  if (prof.hairStyle === 'bangs' || prof.hairStyle === 'bob' || prof.hairStyle === 'sweep') {
    ctx.beginPath();
    ctx.moveTo(cx - hr, hy - hr * 0.5);
    ctx.quadraticCurveTo(cx - hr * 0.35, hy - hr * 0.08, cx + hr * 0.15, hy - hr * 0.36);
    ctx.quadraticCurveTo(cx + hr * 0.65, hy - hr * 0.14, cx + hr, hy - hr * 0.5);
    ctx.lineTo(cx + hr, hy - hr * 1.1);
    ctx.lineTo(cx - hr, hy - hr * 1.1);
    ctx.closePath();
    ctx.fill();
  } else {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * hr * 0.85, hy - hr * 0.12, hr * 0.22, hr * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, hy, hr * 0.96, hr * 1.06, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Face contours: chin, nose, cheeks, brows, expressive eyes.
  drawFaceFeatures(ctx, cx, hy, hr, prof, { oy: hr * 0.09, spread: 0.94, mood: 'calm', detail: 1 });
  drawToqueShape(ctx, cx, hy, hr, look, prof, { back: false, shiftX: 0.05 });

  // Medallion bezel.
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

/**
 * Draw one continuous 2-segment tapered limb (hip→knee→ankle or shoulder→elbow→wrist) using a
 * smooth outer ink pass, solid dual-tone fill (upper vs lower segment + rounded joint), optional
 * wrist/ankle cuff, and directional highlight — zero bowtie winding artifacts or knee gaps.
 */
function drawTwoSegLimb(ctx, pA, pB, pC, wA, wB, wC, fillUpper, fillLower, hiColor = null, cuffColor = null) {
  const traceCapsule = (a, b, w1, w2) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.4) {
      ctx.beginPath();
      ctx.arc(a.x, a.y, Math.max(w1, w2) * 0.5, 0, Math.PI * 2);
      return null;
    }
    const nx = -dy / len;
    const ny = dx / len;
    const r1 = w1 * 0.5;
    const r2 = w2 * 0.5;
    const aOut = Math.atan2(ny, nx);
    const aIn = Math.atan2(-ny, -nx);
    ctx.beginPath();
    ctx.moveTo(a.x + nx * r1, a.y + ny * r1);
    ctx.lineTo(b.x + nx * r2, b.y + ny * r2);
    // anticlockwise = true sweeps outward past `b` and outward past `a` in screen y-down coords.
    ctx.arc(b.x, b.y, r2, aOut, aIn, true);
    ctx.lineTo(a.x - nx * r1, a.y - ny * r1);
    ctx.arc(a.x, a.y, r1, aIn, aOut, true);
    ctx.closePath();
    return { dx, dy, len, nx, ny, r1, r2 };
  };

  ctx.save();
  // Pass 1: clean outer ink silhouette for both segments combined (no internal knee/elbow line).
  ctx.fillStyle = OUTLINE;
  traceCapsule(pA, pB, wA + 2.4, wB + 2.4);
  ctx.fill();
  traceCapsule(pB, pC, wB + 2.4, wC + 2.4);
  ctx.fill();

  // Pass 2: solid fills (lower segment first so upper thigh/bicep slightly overlaps the joint).
  const lower = traceCapsule(pB, pC, wB, wC);
  ctx.fillStyle = fillLower;
  ctx.fill();
  const upper = traceCapsule(pA, pB, wA, wB);
  ctx.fillStyle = fillUpper;
  ctx.fill();

  // Pass 3: subtle directional rim highlight on the lit side.
  if (hiColor) {
    ctx.strokeStyle = hiColor;
    ctx.lineCap = 'round';
    if (upper && upper.len > 2) {
      ctx.lineWidth = Math.max(0.9, (wA + wB) * 0.14);
      ctx.beginPath();
      ctx.moveTo(pA.x - upper.nx * upper.r1 * 0.42, pA.y - upper.ny * upper.r1 * 0.42);
      ctx.lineTo(pB.x - upper.nx * upper.r2 * 0.42, pB.y - upper.ny * upper.r2 * 0.42);
      ctx.stroke();
    }
    if (lower && lower.len > 2) {
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = Math.max(0.8, (wB + wC) * 0.12);
      ctx.beginPath();
      ctx.moveTo(pB.x - lower.nx * lower.r1 * 0.38, pB.y - lower.ny * lower.r1 * 0.38);
      ctx.lineTo(pC.x - lower.nx * lower.r2 * 0.38, pC.y - lower.ny * lower.r2 * 0.38);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Optional tailored cuff band near wrist / ankle.
  if (cuffColor && lower && lower.len > 2) {
    const ux = lower.nx * lower.r2 * 1.05;
    const uy = lower.ny * lower.r2 * 1.05;
    const tx = pC.x - (lower.dx / lower.len) * wC * 0.35;
    const ty = pC.y - (lower.dy / lower.len) * wC * 0.35;
    ctx.strokeStyle = cuffColor;
    ctx.lineWidth = Math.max(1.5, wC * 0.28);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx - ux, ty - uy);
    ctx.lineTo(tx + ux, ty + uy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw an articulated leg (hip → bent knee → ankle) with curling pants shading and knee bend. */
function drawLeg3D(ctx, camera, hipW, kneeW, ankleW, k) {
  const hip = projectPoint(camera, hipW.x, hipW.y, hipW.z);
  const knee = projectPoint(camera, kneeW.x, kneeW.y, kneeW.z);
  const ankle = projectPoint(camera, ankleW.x, ankleW.y, ankleW.z);
  drawTwoSegLimb(ctx, hip, knee, ankle, 0.118 * k, 0.098 * k, 0.072 * k, PANTS, PANTS_DARK, PANTS_HI);
}

/** Shaped curling boot (foreshortened rounded toe-box for front/back views, sleek profile for side views). */
function drawBoot3D(ctx, camera, ankleW, facing, k, { isSlider = false, toeTilt = 0 } = {}) {
  const b = basis(facing);
  const soleColor = isSlider ? '#e4effa' : '#323c52';
  // Front or back view: draw a natural rounded foreshortened curling shoe instead of a vertical flipper.
  if (Math.abs(b.fx) < 0.45) {
    const c = projectPoint(camera, ankleW.x + b.fx * 0.03, ankleW.y + b.fy * 0.03, Math.max(0, ankleW.z - 0.008));
    const rx = 0.054 * k;
    const ry = 0.034 * k;
    ctx.save();
    ctx.translate(c.x, c.y + 0.012 * k);
    ctx.fillStyle = 'rgba(6,10,22,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.55, rx * 1.12, ry * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = soleColor;
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.3, rx * 1.05, ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = '#181e2e';
    ctx.beginPath();
    ctx.ellipse(0, -ry * 0.14, rx * 0.96, ry * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (b.fy > 0) {
      ctx.strokeStyle = 'rgba(186,212,246,0.38)';
      ctx.lineWidth = Math.max(0.8, 0.01 * k);
      ctx.beginPath();
      ctx.arc(0, -ry * 0.22, rx * 0.52, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  const toe = projectPoint(camera, ankleW.x + b.fx * 0.145, ankleW.y + b.fy * 0.145, Math.max(0, ankleW.z - 0.014 + toeTilt * 0.05));
  const heel = projectPoint(camera, ankleW.x - b.fx * 0.052, ankleW.y - b.fy * 0.052, ankleW.z - 0.006);
  const ang = Math.atan2(toe.y - heel.y, toe.x - heel.x);
  const len = Math.max(0.118 * k, Math.hypot(toe.x - heel.x, toe.y - heel.y));
  const midX = (heel.x + toe.x) * 0.5;
  const midY = (heel.y + toe.y) * 0.5 + 0.014 * k;
  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(6,10,22,0.42)';
  ctx.beginPath();
  ctx.ellipse(0.008 * k, 0.028 * k, len * 0.58, 0.028 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = soleColor;
  ctx.beginPath();
  ctx.roundRect(-len * 0.5, 0.008 * k, len * 1.04, 0.024 * k, 0.012 * k);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = '#181e2e';
  ctx.beginPath();
  ctx.moveTo(-len * 0.48, 0.014 * k);
  ctx.quadraticCurveTo(-len * 0.44, -0.048 * k, -len * 0.06, -0.05 * k);
  ctx.quadraticCurveTo(len * 0.38, -0.036 * k, len * 0.55, 0.008 * k);
  ctx.lineTo(len * 0.52, 0.016 * k);
  ctx.lineTo(-len * 0.48, 0.016 * k);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(186,212,246,0.4)';
  ctx.lineWidth = Math.max(0.8, 0.011 * k);
  ctx.beginPath();
  ctx.moveTo(-len * 0.14, -0.028 * k);
  ctx.lineTo(len * 0.24, -0.012 * k);
  ctx.stroke();
  ctx.restore();
}

/** Draw an articulated club-jacket sleeve from shoulder → bent elbow → wrist. */
function drawArm3D(ctx, camera, colors, shW, elW, handW, k, cuffColor = null) {
  const sh = projectPoint(camera, shW.x, shW.y, shW.z);
  const el = projectPoint(camera, elW.x, elW.y, elW.z);
  const wr = projectPoint(camera, handW.x, handW.y, handW.z);
  const upperColor = mixHex(colors.jacket, colors.handleLight, 0.08);
  const foreColor = mixHex(colors.jacket, colors.jacketDark, 0.55);
  const hiColor = mixHex(colors.handleLight, colors.jacket, 0.38);
  const cuff = cuffColor ? mixHex(colors.jacketDark, cuffColor, 0.45) : null;
  drawTwoSegLimb(ctx, sh, el, wr, 0.08 * k, 0.066 * k, 0.052 * k, upperColor, foreColor, hiColor, cuff);
}

/** Insulated curling glove gripping the broom shaft (or gesturing when celebrating). */
function drawGlove3D(ctx, camera, handW, k) {
  const p = projectPoint(camera, handW.x, handW.y, handW.z);
  ctx.fillStyle = GLOVE;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 0.036 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = GLOVE_HI;
  ctx.beginPath();
  ctx.arc(p.x - 0.01 * k, p.y - 0.01 * k, 0.014 * k, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Slim graphite curling broom running from `handTopW` (butt extends only ~0.11 m past top grip!)
 * down through `handBotW` to the broom head at `padW`. When `padW.z <= 0.01` the pad lies flat on
 * the tilted ice plane; when elevated (celebration) it paints in 3D with a separate cast shadow.
 */
function drawBroom3D(ctx, camera, team, handTopW, padW, { extraButt = 0.11, padAngle = null, padRaised = false } = {}) {
  const span = Math.max(0.25, dist3(padW, handTopW));
  const buttW = lerp3(padW, handTopW, 1 + extraButt / span);
  const pButt = projectPoint(camera, buttW.x, buttW.y, buttW.z);
  const pTop = projectPoint(camera, handTopW.x, handTopW.y, handTopW.z);
  const pPad = projectPoint(camera, padW.x, padW.y, padW.z);
  const k = pPad.scale * FIG_SCALE;

  // Ground shadow on the ice.
  const shFrom = projectPoint(camera, buttW.x + buttW.z * 0.22, buttW.y + buttW.z * 0.16, 0);
  const shPad = projectPoint(camera, padW.x + padW.z * 0.22 + 0.05, padW.y + padW.z * 0.16 + 0.05, 0);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(6,12,26,0.28)';
  ctx.lineWidth = Math.max(1.8, 0.028 * k);
  ctx.beginPath();
  ctx.moveTo(shFrom.x, shFrom.y);
  ctx.lineTo(shPad.x, shPad.y);
  ctx.stroke();

  // Slim graphite shaft with dark contour, club grip tape near top hand, sheen, and end cap.
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2.6, 0.036 * k);
  ctx.beginPath();
  ctx.moveTo(pButt.x, pButt.y);
  ctx.lineTo(pPad.x, pPad.y);
  ctx.stroke();
  ctx.strokeStyle = SHAFT;
  ctx.lineWidth = Math.max(1.6, 0.022 * k);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,220,248,0.38)';
  ctx.lineWidth = Math.max(0.7, 0.008 * k);
  ctx.stroke();

  // Grip sleeve near the upper hand + subtle end cap.
  ctx.strokeStyle = mixHex(TEAMS[team].handle, '#202636', 0.45);
  ctx.lineWidth = Math.max(2, 0.026 * k);
  ctx.beginPath();
  ctx.moveTo(pButt.x, pButt.y);
  ctx.lineTo(pTop.x, pTop.y);
  ctx.stroke();
  ctx.fillStyle = '#151924';
  ctx.beginPath();
  ctx.arc(pButt.x, pButt.y, Math.max(1.8, 0.02 * k), 0, Math.PI * 2);
  ctx.fill();

  // Neck ferrule joining shaft to broom head.
  const angle = padAngle ?? Math.atan2(padW.y - handTopW.y, padW.x - handTopW.x) + Math.PI / 2;
  ctx.fillStyle = '#2d3342';
  ctx.beginPath();
  ctx.arc(pPad.x, pPad.y, Math.max(1.6, 0.022 * k), 0, Math.PI * 2);
  ctx.fill();

  // Broom head: flat on the tilted ice, or slightly fuller silhouette when raised in celebration.
  ctx.translate(pPad.x, pPad.y);
  ctx.scale(1, padRaised ? 0.72 : TILT_COS);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(6,10,24,0.36)';
  ctx.beginPath();
  ctx.roundRect(-0.118 * k + 1.5, -0.044 * k + 1.5, 0.236 * k, 0.088 * k, 0.032 * k);
  ctx.fill();
  ctx.fillStyle = '#181c26';
  ctx.beginPath();
  ctx.roundRect(-0.118 * k, -0.044 * k, 0.236 * k, 0.088 * k, 0.032 * k);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = TEAMS[team].handle;
  ctx.beginPath();
  ctx.roundRect(-0.098 * k, -0.024 * k, 0.196 * k, 0.048 * k, 0.018 * k);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(-0.084 * k, -0.017 * k, 0.168 * k, 0.01 * k);
  ctx.restore();
}

/** Tapered draped cloth scarf tail with knit stripes and soft fringed tip (obeys gravity or streams in glide wind). */
function drawScarfTail3D(ctx, camera, look, prof, anchorW, facing, flutter = 0, drapeBack = false, streamBack = false) {
  const b = basis(facing);
  const sway = 0.036 * flutter;
  const p0 = projectPoint(camera, anchorW.x, anchorW.y, anchorW.z);
  let p1;
  let p2;
  if (streamBack) {
    // Thrower gliding down the ice: scarf floats smoothly backward over shoulder blade.
    p1 = projectPoint(camera, anchorW.x - b.fx * 0.16, anchorW.y - b.fy * 0.16 + 0.03, anchorW.z - 0.03 + flutter * 0.015);
    p2 = projectPoint(camera, anchorW.x - b.fx * 0.34, anchorW.y - b.fy * 0.34 + 0.04, anchorW.z - 0.09 + flutter * 0.025);
  } else {
    const sideBias = drapeBack ? 0.05 : -0.04;
    const dir = drapeBack ? -0.65 : 0.35;
    p1 = projectPoint(camera, anchorW.x + b.fx * dir * 0.06 + b.rx * (sideBias + sway * 0.45), anchorW.y + b.fy * dir * 0.06 + b.ry * (sideBias + sway * 0.45), anchorW.z - 0.13);
    p2 = projectPoint(camera, anchorW.x + b.fx * dir * 0.09 + b.rx * (sideBias + 0.018 + sway), anchorW.y + b.fy * dir * 0.09 + b.ry * (sideBias + 0.018 + sway), anchorW.z - 0.27);
  }
  const k = p0.scale * FIG_SCALE;
  const w0 = 0.026 * k;
  const w2 = 0.036 * k;

  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  const l = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / l;
  const ny = dx / l;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(p0.x - nx * w0, p0.y - ny * w0);
  ctx.quadraticCurveTo(p1.x - nx * (w0 * 1.1), p1.y - ny * (w0 * 1.1), p2.x - nx * w2, p2.y - ny * w2);
  ctx.lineTo(p2.x + nx * w2, p2.y + ny * w2);
  ctx.quadraticCurveTo(p1.x + nx * (w0 * 1.1), p1.y + ny * (w0 * 1.1), p0.x + nx * w0, p0.y + ny * w0);
  ctx.closePath();

  const sg = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
  sg.addColorStop(0, mixHex(look.scarf, '#fff7e8', 0.16));
  sg.addColorStop(0.7, look.scarf);
  sg.addColorStop(1, mixHex(look.scarf, '#0e1222', 0.28));
  ctx.fillStyle = sg;
  ctx.fill();

  // Knit stripe bands across tail.
  ctx.save();
  ctx.clip();
  for (const t of [0.58, 0.78]) {
    const sx = p0.x + dx * t;
    const sy = p0.y + dy * t;
    ctx.strokeStyle = prof.scarfStripe;
    ctx.lineWidth = Math.max(1.2, 0.018 * k);
    ctx.beginPath();
    ctx.moveTo(sx - nx * w2 * 1.4, sy - ny * w2 * 1.4);
    ctx.lineTo(sx + nx * w2 * 1.4, sy + ny * w2 * 1.4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tiny soft fringe threads at tip.
  ctx.strokeStyle = mixHex(look.scarf, '#fff4df', 0.25);
  ctx.lineWidth = Math.max(0.8, 0.009 * k);
  for (const u of [-0.65, -0.2, 0.25, 0.68]) {
    const fx = p2.x + nx * w2 * u;
    const fy = p2.y + ny * w2 * u;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + (dx / l) * 0.032 * k, fy + (dy / l) * 0.032 * k);
    ctx.stroke();
  }
  ctx.restore();
}

/** Curved wrapped knit scarf hugging the collar at `neckW`. */
function drawScarfCollar3D(ctx, camera, look, prof, neckW, k) {
  const p = projectPoint(camera, neckW.x, neckW.y, neckW.z);
  const rx = 0.098 * k;
  const ry = 0.044 * k;
  const g = ctx.createLinearGradient(p.x - rx, p.y - ry, p.x + rx, p.y + ry);
  g.addColorStop(0, mixHex(look.scarf, '#fff8e8', 0.25));
  g.addColorStop(0.55, look.scarf);
  g.addColorStop(1, mixHex(look.scarf, '#101424', 0.36));
  ctx.save();
  ctx.fillStyle = g;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(p.x - rx, p.y - ry * 0.45);
  ctx.quadraticCurveTo(p.x, p.y + ry * 0.35, p.x + rx, p.y - ry * 0.45);
  ctx.quadraticCurveTo(p.x + rx * 1.12, p.y + ry * 0.55, p.x + rx * 0.78, p.y + ry * 0.92);
  ctx.quadraticCurveTo(p.x, p.y + ry * 1.48, p.x - rx * 0.78, p.y + ry * 0.92);
  ctx.quadraticCurveTo(p.x - rx * 1.12, p.y + ry * 0.55, p.x - rx, p.y - ry * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Knit wrap stripe highlight.
  ctx.strokeStyle = prof.scarfStripe;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = Math.max(0.9, 0.014 * k);
  ctx.beginPath();
  ctx.moveTo(p.x - rx * 0.68, p.y + ry * 0.45);
  ctx.quadraticCurveTo(p.x, p.y + ry * 0.92, p.x + rx * 0.68, p.y + ry * 0.45);
  ctx.stroke();
  ctx.restore();
}

/**
 * Tailored athletic winter curling jacket spanning from `hipW` to `chestW` oriented in 3D along
 * `facing`. Width smoothly combines shoulder breadth and chest-to-back depth so side profiles
 * keep real athletic volume instead of flattening into paper.
 */
function drawTorso3D(ctx, camera, team, look, hipW, chestW, facing, k) {
  const colors = TEAMS[team];
  const b = basis(facing);
  const backView = b.fy < -0.22;
  const hip = projectPoint(camera, hipW.x, hipW.y, hipW.z);
  const chest = projectPoint(camera, chestW.x, chestW.y, chestW.z);

  // Projected screen half-widths blend athletic shoulder breadth with chest-back depth.
  const projSpan = (wSide, wDepth) => Math.hypot(b.rx * wSide, b.fx * wDepth) * k;
  const shHalf = projSpan(0.145, 0.105);
  const waistHalf = projSpan(0.105, 0.092);
  const hemHalf = projSpan(0.122, 0.098);

  const dx = chest.x - hip.x;
  const dy = chest.y - hip.y;
  const len = Math.max(8, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  // Ensure `nx` roughly points screen-right so gradients & shoulders align predictably.
  const s = nx >= 0 ? 1 : -1;
  const rnx = nx * s;
  const rny = ny * s;

  const waistC = { x: hip.x + dx * 0.34, y: hip.y + dy * 0.34 };
  const shTopL = { x: chest.x - rnx * shHalf * 0.92 + ux * 0.025 * k, y: chest.y - rny * shHalf * 0.92 + uy * 0.025 * k };
  const shTopR = { x: chest.x + rnx * shHalf * 0.92 + ux * 0.025 * k, y: chest.y + rny * shHalf * 0.92 + uy * 0.025 * k };
  const shL = { x: chest.x - rnx * shHalf - ux * 0.045 * k, y: chest.y - rny * shHalf - uy * 0.045 * k };
  const shR = { x: chest.x + rnx * shHalf - ux * 0.045 * k, y: chest.y + rny * shHalf - uy * 0.045 * k };
  const wL = { x: waistC.x - rnx * waistHalf, y: waistC.y - rny * waistHalf };
  const wR = { x: waistC.x + rnx * waistHalf, y: waistC.y + rny * waistHalf };
  const hL = { x: hip.x - rnx * hemHalf, y: hip.y - rny * hemHalf };
  const hR = { x: hip.x + rnx * hemHalf, y: hip.y + rny * hemHalf };

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(shTopL.x, shTopL.y);
  ctx.quadraticCurveTo(chest.x + ux * 0.068 * k, chest.y + uy * 0.068 * k, shTopR.x, shTopR.y);
  ctx.quadraticCurveTo(chest.x + rnx * shHalf * 1.06, chest.y + rny * shHalf * 1.06, shR.x, shR.y);
  ctx.quadraticCurveTo(wR.x, wR.y, hR.x, hR.y);
  ctx.quadraticCurveTo(hip.x - ux * 0.042 * k, hip.y - uy * 0.042 * k, hL.x, hL.y);
  ctx.quadraticCurveTo(wL.x, wL.y, shL.x, shL.y);
  ctx.quadraticCurveTo(chest.x - rnx * shHalf * 1.06, chest.y - rny * shHalf * 1.06, shTopL.x, shTopL.y);
  ctx.closePath();

  // Warm upper-left lantern key light -> vivid club midtone -> midnight-tinted shadow.
  const jGrad = ctx.createLinearGradient(shL.x, shL.y, hR.x, hR.y);
  jGrad.addColorStop(0, mixHex(colors.jacket, colors.handleLight, 0.34));
  jGrad.addColorStop(0.36, colors.jacket);
  jGrad.addColorStop(0.78, colors.jacketDark);
  jGrad.addColorStop(1, mixHex(colors.jacketDark, '#10152a', 0.42));
  ctx.fillStyle = jGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Dark tailored shoulder yoke.
  ctx.fillStyle = mixHex(colors.jacketDark, '#0f1426', 0.28);
  ctx.beginPath();
  ctx.moveTo(chest.x - rnx * shHalf * 1.2 + ux * 0.1 * k, chest.y - rny * shHalf * 1.2 + uy * 0.1 * k);
  ctx.lineTo(chest.x + rnx * shHalf * 1.2 + ux * 0.1 * k, chest.y + rny * shHalf * 1.2 + uy * 0.1 * k);
  ctx.lineTo(chest.x + rnx * shHalf * 1.2 - ux * 0.085 * k, chest.y + rny * shHalf * 1.2 - uy * 0.085 * k);
  ctx.quadraticCurveTo(chest.x - ux * 0.13 * k, chest.y - uy * 0.13 * k, chest.x - rnx * shHalf * 1.2 - ux * 0.085 * k, chest.y - rny * shHalf * 1.2 - uy * 0.085 * k);
  ctx.closePath();
  ctx.fill();

  // Club accent chevron / horizontal band across chest or back.
  const bandOff = backView ? -0.11 * k : -0.14 * k;
  ctx.strokeStyle = look.toque;
  ctx.lineWidth = Math.max(2, 0.044 * k);
  ctx.beginPath();
  ctx.moveTo(chest.x - rnx * shHalf * 1.1 + ux * bandOff, chest.y - rny * shHalf * 1.1 + uy * bandOff);
  ctx.quadraticCurveTo(chest.x + ux * (bandOff - 0.025 * k), chest.y + uy * (bandOff - 0.025 * k), chest.x + rnx * shHalf * 1.1 + ux * bandOff, chest.y + rny * shHalf * 1.1 + uy * bandOff);
  ctx.stroke();
  // Thin bright piping under stripe.
  ctx.strokeStyle = colors.handleLight;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = Math.max(0.8, 0.011 * k);
  ctx.beginPath();
  ctx.moveTo(chest.x - rnx * shHalf * 1.1 + ux * (bandOff - 0.028 * k), chest.y - rny * shHalf * 1.1 + uy * (bandOff - 0.028 * k));
  ctx.quadraticCurveTo(chest.x + ux * (bandOff - 0.053 * k), chest.y + uy * (bandOff - 0.053 * k), chest.x + rnx * shHalf * 1.1 + ux * (bandOff - 0.028 * k), chest.y + rny * shHalf * 1.1 + uy * (bandOff - 0.028 * k));
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Front zipper or back centre seam + crest pip.
  const frontShift = b.fx * 0.055 * k;
  if (!backView) {
    ctx.strokeStyle = 'rgba(10,12,20,0.48)';
    ctx.lineWidth = Math.max(1, 0.014 * k);
    ctx.beginPath();
    ctx.moveTo(chest.x + rnx * frontShift + ux * 0.04 * k, chest.y + rny * frontShift + uy * 0.04 * k);
    ctx.lineTo(hip.x + rnx * frontShift * 0.8 - ux * 0.04 * k, hip.y + rny * frontShift * 0.8 - uy * 0.04 * k);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(10,12,20,0.32)';
    ctx.lineWidth = Math.max(0.9, 0.011 * k);
    ctx.beginPath();
    ctx.moveTo(chest.x + ux * 0.03 * k, chest.y + uy * 0.03 * k);
    ctx.lineTo(hip.x - ux * 0.04 * k, hip.y - uy * 0.04 * k);
    ctx.stroke();
  }

  // Dark ribbed hem band terminating cleanly over the pants.
  ctx.fillStyle = mixHex(colors.jacketDark, '#0c1020', 0.48);
  ctx.beginPath();
  ctx.moveTo(hip.x - rnx * hemHalf * 1.2 + ux * 0.028 * k, hip.y - rny * hemHalf * 1.2 + uy * 0.028 * k);
  ctx.lineTo(hip.x + rnx * hemHalf * 1.2 + ux * 0.028 * k, hip.y + rny * hemHalf * 1.2 + uy * 0.028 * k);
  ctx.lineTo(hip.x + rnx * hemHalf * 1.2 - ux * 0.06 * k, hip.y + rny * hemHalf * 1.2 - uy * 0.06 * k);
  ctx.lineTo(hip.x - rnx * hemHalf * 1.2 - ux * 0.06 * k, hip.y - rny * hemHalf * 1.2 - uy * 0.06 * k);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

/**
 * Upright head with hair, ear, expressive face features, wrapped knit scarf, curved ribbed toque
 * and fluffy multi-tuft pom-pom. Scales gracefully so faces stay crisp in close-up and clean at wide view.
 */
function drawHead3D(ctx, camera, look, headW, neckW, facing, { mood = 'calm', flutter = 0, drapeBack = null, streamBack = false } = {}) {
  const prof = profileFor(look);
  const b = basis(facing);
  const backView = b.fy < -0.26;
  const isBackTail = drapeBack ?? backView;
  const c = projectPoint(camera, headW.x, headW.y, headW.z);
  const k = c.scale * FIG_SCALE;
  const r = 0.088 * k;
  const detail = Math.min(1, Math.max(0.35, (r - 6) / 10));

  // Front-facing: scarf tail tucks underneath head behind collar; back-facing: draped after head!
  if (!isBackTail) drawScarfTail3D(ctx, camera, look, prof, { x: neckW.x, y: neckW.y, z: neckW.z - 0.01 }, facing, flutter, false, streamBack);
  drawScarfCollar3D(ctx, camera, look, prof, neckW, k);

  // Back hair (braid, ponytail, bob, nape hair) visible behind/below head or toque.
  ctx.fillStyle = prof.hair;
  if (backView) {
    // Subtle ears peeking out left/right below toque brim.
    ctx.fillStyle = mixHex(prof.skin, '#7b442c', 0.28);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(c.x + side * r * 0.88, c.y + r * 0.14, r * 0.16, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
    ctx.fillStyle = prof.hair;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + r * 0.34, r * 0.94, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    // Subtle hair side locks / ponytail peeking behind head edge.
    const hairSide = b.fx >= 0 ? -1 : 1;
    if (prof.hairStyle === 'ponytail') {
      ctx.beginPath();
      ctx.ellipse(c.x + hairSide * r * 0.85, c.y + r * 0.36, r * 0.26, r * 0.46, hairSide * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    } else if (prof.hairStyle === 'braid') {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(c.x + hairSide * r * 0.74, c.y + r * (0.4 + i * 0.28), r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prof.hairStyle === 'bob' || prof.hairStyle === 'wavy') {
      ctx.beginPath();
      ctx.ellipse(c.x + hairSide * r * 0.72, c.y + r * 0.25, r * 0.28, r * 0.5, hairSide * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far ear if facing 3/4 or profile.
    if (Math.abs(b.fx) > 0.35) {
      const earSide = b.fx > 0 ? -1 : 1;
      ctx.fillStyle = mixHex(prof.skin, '#7b442c', 0.25);
      ctx.beginPath();
      ctx.ellipse(c.x + earSide * r * 0.82, c.y + r * 0.08, r * 0.19, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  // Head ellipse (slightly taller than wide for natural human proportions).
  const headGrad = ctx.createRadialGradient(c.x - r * 0.32, c.y - r * 0.25, r * 0.08, c.x, c.y, r * 1.15);
  if (backView) {
    headGrad.addColorStop(0, mixHex(look.toque, '#fff3dc', 0.18));
    headGrad.addColorStop(1, mixHex(look.toque, '#0b0e1c', 0.42));
  } else {
    headGrad.addColorStop(0, mixHex(prof.skin, '#fff3e4', 0.26));
    headGrad.addColorStop(0.65, prof.skin);
    headGrad.addColorStop(1, mixHex(prof.skin, '#5f3220', 0.3));
  }
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r * 0.94, r * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!backView) {
    ctx.save();
    ctx.clip();
    // Side hair patch behind ear on profile/3/4 angles.
    if (Math.abs(b.fx) > 0.38) {
      const sideSign = b.fx > 0 ? -1 : 1;
      ctx.fillStyle = prof.hair;
      ctx.beginPath();
      ctx.ellipse(c.x + sideSign * r * 0.68, c.y - r * 0.08, r * 0.48, r * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Forehead shadow cast softly by toque cuff.
    ctx.fillStyle = 'rgba(55,28,22,0.22)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - r * 0.32, r * 1.08, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    // Front fringe peeking under cuff.
    if (prof.hairStyle !== 'coiled' && prof.hairStyle !== 'short') {
      ctx.fillStyle = prof.hair;
      ctx.beginPath();
      ctx.moveTo(c.x - r, c.y - r * 0.48);
      ctx.quadraticCurveTo(c.x - r * 0.2 + b.fx * r * 0.25, c.y - r * 0.14, c.x + r * 0.45, c.y - r * 0.42);
      ctx.lineTo(c.x + r, c.y - r * 1.0);
      ctx.lineTo(c.x - r, c.y - r * 1.0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const spread = 0.52 + 0.44 * Math.max(0, b.fy);
    const ox = b.fx * r * 0.32;
    drawFaceFeatures(ctx, c.x, c.y, r, prof, { ox, oy: r * 0.1, spread, mood, detail });
  }

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r * 0.94, r * 1.04, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Knitted toque with slight slouch away from facing direction.
  drawToqueShape(ctx, c.x, c.y, r, look, prof, { back: backView, shiftX: -b.fx * 0.22, brimTilt: b.fx * 0.04 });

  // Back-facing scarf tail drapes cleanly down over shoulder/upper back BELOW the toque!
  if (isBackTail) drawScarfTail3D(ctx, camera, look, prof, { x: neckW.x - b.fx * 0.06, y: neckW.y - b.fy * 0.06, z: neckW.z - 0.02 }, facing, flutter, true, streamBack);
  // Draw back-view ponytail or braid AFTER scarf so it peeks visibly down the back!
  if (backView) {
    ctx.fillStyle = prof.hair;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.95;
    if (prof.hairStyle === 'ponytail') {
      ctx.beginPath();
      ctx.ellipse(c.x - b.fx * r * 0.12 - r * 0.26, c.y + r * 0.88, r * 0.26, r * 0.48, 0.18 + flutter * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (prof.hairStyle === 'braid') {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(c.x - r * 0.26, c.y + r * (0.68 + i * 0.28), r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}

/** Soft grounded shadow ellipse projected onto the tilted ice plane beneath a figure. */
function figureShadow3D(ctx, camera, wx, wy, rxM, ryM, hop = 0) {
  const c = projectPoint(camera, wx + 0.12 + hop * 0.05, wy + 0.1 + hop * 0.04, 0);
  const k = c.scale * FIG_SCALE * (1 - 0.22 * hop);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(1, TILT_COS);
  const shade = ctx.createRadialGradient(0, 0, rxM * k * 0.12, 0, 0, rxM * k);
  shade.addColorStop(0, `rgba(6,12,28,${0.5 * (1 - 0.32 * hop)})`);
  shade.addColorStop(1, 'rgba(6,12,28,0)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(0, 0, rxM * k, ryM * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Athletic upright curler at world `(wx, wy, 0)` facing `facing` radians, holding a slim 3D broom
 * whose pad rests at `padW` (default `z = 0`). Supports leaning (`lean`), vertical jump (`hop`),
 * mid-stride walking (`step`), raised victory brooms (`padW.z > 0`), and free-arm celebration gestures.
 */
function drawStandingCurler(ctx, camera, team, wx, wy, facing, padW, pose = {}) {
  const {
    hop = 0,
    step = 0,
    lean = 0,
    look = clubLook(team),
    flutter = 0,
    mood = 'calm',
    padRaised = false,
    extraButt = 0.09,
    handBias = null,
    freeHandW = null,
  } = pose;
  const colors = TEAMS[team];
  const b = basis(facing);
  const backView = b.fy < -0.22;
  const zHop = hop * 0.26;
  const base = projectPoint(camera, wx, wy, zHop);
  const k = base.scale * FIG_SCALE;

  figureShadow3D(ctx, camera, wx + b.fx * lean * 0.1, wy + b.fy * lean * 0.1, 0.31, 0.2, hop);

  // Articulated legs (hips → bent knees → curling boots).
  const hipZ = 0.48 - lean * 0.05 + zHop;
  const kneeZ = 0.25 + hop * 0.07 + zHop;
  const hipLW = local3(wx, wy, b, -0.02, -0.08, hipZ);
  const hipRW = local3(wx, wy, b, -0.02, 0.08, hipZ);
  const strideF = step * 0.09;
  const footLiftL = hop > 0.08 ? hop * 0.06 : Math.max(0, step) * 0.02;
  const footLiftR = hop > 0.08 ? hop * 0.06 : Math.max(0, -step) * 0.02;
  const bootLW = local3(wx, wy, b, 0.02 + strideF + lean * 0.03, -0.092, 0.025 + footLiftL + zHop);
  const bootRW = local3(wx, wy, b, 0.02 - strideF - lean * 0.02, 0.092, 0.025 + footLiftR + zHop);
  const kneeLW = local3(wx, wy, b, 0.065 + strideF * 0.5 + lean * 0.06 + hop * 0.06, -0.092, kneeZ);
  const kneeRW = local3(wx, wy, b, 0.065 - strideF * 0.5 + lean * 0.06 + hop * 0.06, 0.092, kneeZ);

  // Torso endpoints leaning smoothly forward from hip → chest → neck → head.
  const hipCW = local3(wx, wy, b, -0.02, 0, hipZ - 0.02);
  const chestW = local3(wx, wy, b, lean * 0.18, 0, 0.87 - lean * 0.12 + zHop);
  const neckW = local3(wx, wy, b, lean * 0.22, 0, 0.94 - lean * 0.14 + zHop);
  const headW = local3(wx, wy, b, lean * 0.26, 0, 1.07 - lean * 0.16 + zHop);

  // Shoulders tucked gently into jacket shoulder cap so sleeves never look pinned on.
  const shSpan = 0.125;
  const shLW = { x: chestW.x - b.rx * shSpan, y: chestW.y - b.ry * shSpan, z: chestW.z - 0.035 };
  const shRW = { x: chestW.x + b.rx * shSpan, y: chestW.y + b.ry * shSpan, z: chestW.z - 0.035 };

  // Two-handed broom grip positioned cleanly in front of chest toward the pad (no chest/face stabbing!).
  const pad3 = { x: padW.x, y: padW.y, z: padW.z ?? 0 };
  let handTopW;
  let handBotW;
  if (handBias) {
    handTopW = handBias.top;
    handBotW = handBias.bot;
  } else if (freeHandW) {
    handTopW = lerp3(shRW, pad3, 0.28);
    handTopW.z += 0.08;
    handBotW = freeHandW;
  } else {
    handTopW = local3(wx, wy, b, 0.18 + lean * 0.2, 0.11, 0.68 - lean * 0.12 + zHop);
    handBotW = lerp3(handTopW, pad3, 0.3);
  }

  // Elbows bend naturally without flaring outward like wings.
  const elbowFor = (sh, hand, side) => {
    const mid = lerp3(sh, hand, 0.52);
    return { x: mid.x + b.rx * side * 0.048 - b.fx * 0.02, y: mid.y + b.ry * side * 0.048 - b.fy * 0.02, z: mid.z - 0.04 };
  };
  const handLW = freeHandW ?? (handBias ? handBias.bot : handBotW);
  const handRW = handTopW;
  const elLW = elbowFor(shLW, handLW, -1);
  const elRW = elbowFor(shRW, handRW, 1);

  const legFarFirst = bootLW.y < bootRW.y;
  const broomBehind = backView || pad3.y < wy - 0.06;
  const leftIsFar = shLW.y < shRW.y - 0.025;
  const rightIsFar = shRW.y < shLW.y - 0.025;
  const drawBroomNow = () => drawBroom3D(ctx, camera, team, handTopW, pad3, { padRaised, extraButt });

  // Painter order: far arm behind torso → far broom → pelvis/legs/boots → torso → head → near broom/arms/gloves.
  if (broomBehind) drawBroomNow();
  if (leftIsFar) {
    drawArm3D(ctx, camera, colors, shLW, elLW, handLW, k, colors.handleLight);
    drawGlove3D(ctx, camera, handLW, k);
  } else if (rightIsFar) {
    drawArm3D(ctx, camera, colors, shRW, elRW, handRW, k, colors.handleLight);
    drawGlove3D(ctx, camera, handRW, k);
  }

  // Subtle pelvis/hip bridge behind hem so thighs never detach during mid-stride.
  const pHL = projectPoint(camera, hipLW.x, hipLW.y, hipLW.z);
  const pHR = projectPoint(camera, hipRW.x, hipRW.y, hipRW.z);
  ctx.save();
  ctx.strokeStyle = PANTS_DARK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.115 * k;
  ctx.beginPath();
  ctx.moveTo(pHL.x, pHL.y);
  ctx.lineTo(pHR.x, pHR.y);
  ctx.stroke();
  ctx.restore();

  if (legFarFirst) {
    drawBoot3D(ctx, camera, bootLW, facing, k, { isSlider: true, toeTilt: hop * 0.4 });
    drawLeg3D(ctx, camera, hipLW, kneeLW, bootLW, k);
    drawBoot3D(ctx, camera, bootRW, facing, k, { toeTilt: hop * 0.4 });
    drawLeg3D(ctx, camera, hipRW, kneeRW, bootRW, k);
  } else {
    drawBoot3D(ctx, camera, bootRW, facing, k, { toeTilt: hop * 0.4 });
    drawLeg3D(ctx, camera, hipRW, kneeRW, bootRW, k);
    drawBoot3D(ctx, camera, bootLW, facing, k, { isSlider: true, toeTilt: hop * 0.4 });
    drawLeg3D(ctx, camera, hipLW, kneeLW, bootLW, k);
  }

  drawTorso3D(ctx, camera, team, look, hipCW, chestW, facing, k);
  drawHead3D(ctx, camera, look, headW, neckW, facing, { mood, flutter });

  if (!broomBehind) drawBroomNow();
  if (!leftIsFar && (!backView || freeHandW)) {
    drawArm3D(ctx, camera, colors, shLW, elLW, handLW, k, colors.handleLight);
    drawGlove3D(ctx, camera, handLW, k);
  }
  if (!rightIsFar) {
    drawArm3D(ctx, camera, colors, shRW, elRW, handRW, k, colors.handleLight);
    drawGlove3D(ctx, camera, handRW, k);
  }
}

/** World position of the skip standing behind `broom` (shared between depth sorting and drawing). */
export function skipWorldPos(broom, stone) {
  let wx = broom.x + 0.56;
  let wy = broom.y;
  if (stone && stone.moving && stone.x > broom.x - 3.5) {
    const give = Math.min(1, (stone.x - (broom.x - 3.5)) * 0.4);
    wx += give * 0.85;
    wy += (broom.y >= 0 ? 1 : -1) * give * 0.55;
  }
  return { x: Math.min(wx, SHEET.length - 0.35), y: wy };
}

/**
 * The skip standing behind the broom in a composed 3/4 stance, holding it cleanly out in front on
 * the target spot. `calling` adds an animated bounce, forward lean, broom wave, and open-mouth shout.
 */
export function drawSkip(ctx, camera, team, broom, stone, time = 0, calling = false, look = clubLook(team)) {
  const pos = skipWorldPos(broom, stone);
  const pad = { x: broom.x, y: pos.y !== broom.y ? pos.y + (broom.y - pos.y) * 0.3 : broom.y, z: 0 };
  if (calling) pad.y += Math.sin(time * 2 * Math.PI * 2.6) * 0.16;
  // Subtle 3/4 turn toward the near camera so the skip's face, scarf, and jacket read clearly.
  const viewFacing = Math.PI - 0.34;
  const hop = calling ? Math.abs(Math.sin(time * 2 * Math.PI * 1.3)) * 0.24 : 0;
  const zHop = hop * 0.26;
  // Upper grip comfortably at waist-chest height with short butt so the shaft stays well below the chin.
  const topHand = { x: pos.x - 0.22, y: pos.y + 0.14, z: 0.72 + zHop };
  const botHand = lerp3(topHand, pad, 0.24);
  drawStandingCurler(ctx, camera, team, pos.x, pos.y, viewFacing, pad, {
    hop,
    lean: calling ? 0.2 : 0.06,
    look,
    flutter: Math.sin(time * 1.8) * 0.55,
    mood: calling ? 'call' : 'calm',
    extraButt: 0.05,
    handBias: { top: topHand, bot: botHand },
  });
}

/** Four-pointed glints of lantern light floating around a celebrating curler. */
function drawCheerGlints(ctx, camera, wx, wy, zHop, time, seed) {
  const center = projectPoint(camera, wx, wy, 0.8 + zHop);
  const k = center.scale * FIG_SCALE;
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 4; i += 1) {
    const a = time * 1.6 + seed + (i * Math.PI) / 2;
    const d = (0.35 + 0.06 * Math.sin(time * 3 + i)) * k;
    const gx = center.x + Math.cos(a) * d;
    const gy = center.y + Math.sin(a) * d * 0.72;
    const s = (0.025 + 0.018 * Math.abs(Math.sin(time * 4 + i + seed))) * k;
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
 * Draw one celebrating curler at `spot` (`{ x, y, facing }`), jumping upright in Z with one of
 * three varied victory poses (broom hoisted high overhead, angled cheer swing, or one-arm fist pump).
 */
export function drawCelebrator(ctx, camera, team, spot, index, time, look = clubLook(team)) {
  const hop = Math.abs(Math.sin(time * 4.4 + index * 1.3));
  const zHop = hop * 0.26;
  const viewFacing = Math.abs(Math.sin(spot.facing)) < 0.25 ? spot.facing - (spot.facing > 1 ? 0.36 : -0.36) : spot.facing;
  const b = basis(viewFacing);
  const wave = Math.sin(time * 5.2 + index * 1.9);
  const variant = index % 3;

  let padW;
  let handTop;
  let handBot;
  let freeHand = null;
  if (variant === 0) {
    // High one-arm broom raise + fist pump (kept cleanly below the festival lanterns).
    handTop = local3(spot.x, spot.y, b, 0.14, 0.16, 0.76 + zHop + wave * 0.03);
    padW = local3(spot.x, spot.y, b, 0.48 + wave * 0.08, 0.44, 0.9 + zHop + wave * 0.04);
    handBot = lerp3(handTop, padW, 0.24);
    freeHand = local3(spot.x, spot.y, b, 0.16, -0.24, 0.9 + zHop - wave * 0.06);
  } else if (variant === 1) {
    // Two-handed joyful diagonal hoist across body.
    handTop = local3(spot.x, spot.y, b, 0.14, 0.17, 0.82 + zHop);
    handBot = local3(spot.x, spot.y, b, 0.18, -0.02, 0.68 + zHop);
    padW = local3(spot.x, spot.y, b, 0.46, 0.34 + wave * 0.12, 1.02 + zHop + wave * 0.06);
  } else {
    // Energetic broom sweep cheer angled out forward-up.
    handTop = local3(spot.x, spot.y, b, 0.16, 0.14, 0.74 + zHop);
    handBot = local3(spot.x, spot.y, b, 0.22, -0.05, 0.62 + zHop);
    padW = local3(spot.x, spot.y, b, 0.52, -0.24 + wave * 0.14, 0.9 + zHop + wave * 0.07);
  }

  drawStandingCurler(ctx, camera, team, spot.x, spot.y, viewFacing, padW, {
    hop,
    lean: variant === 1 ? -0.05 : 0.08,
    look,
    flutter: wave * 0.85,
    mood: 'cheer',
    padRaised: true,
    handBias: freeHand ? null : { top: handTop, bot: handBot },
    freeHandW: freeHand,
  });
  drawCheerGlints(ctx, camera, spot.x, spot.y, zHop, time, index * 2.1);
}

/**
 * Curlers celebrating at world `spots` ({ x, y, facing }): jumping in turn, brooms hoisted and
 * swinging in triumph, lantern glints around them.
 */
export function drawCelebration(ctx, camera, team, spots, time, looks = []) {
  spots.forEach((spot, i) => drawCelebrator(ctx, camera, team, spot, i, time, looks[i] ?? clubLook(team)));
}

/**
 * Classic low curling delivery lunge out of the hack (`throwerX` sits 0.62 m behind the delivered
 * stone while `holding === true`): trailing leg extended long along the ice, sliding leg tucked
 * under the chest with a crisp white slider boot, stabilizer broom resting flat behind on the far
 * side, and delivery arm extended straight onto the stone handle (or open follow-through).
 */
export function drawThrower(ctx, camera, team, throwerX, holding, look = clubLook(team)) {
  const c = projectPoint(camera, throwerX, 0.02, 0);
  if (c.x < -160 || c.x > 1440) return;
  const colors = TEAMS[team];
  const k = c.scale * FIG_SCALE;
  const facing = 0.24; // Slight 3/4 turn toward camera so face & jacket read crisply.
  const b = basis(facing);

  figureShadow3D(ctx, camera, throwerX - 0.1, 0.04, 0.64, 0.22, 0);

  // Far-side stabilizer broom held neatly behind the torso, flat pad on ice.
  const stabHandW = { x: throwerX - 0.02, y: -0.2, z: 0.42 };
  const stabPadW = { x: throwerX + 0.08, y: -0.68, z: 0 };
  drawBroom3D(ctx, camera, team, stabHandW, stabPadW, { extraButt: 0.11 });
  const shFarW = { x: throwerX + 0.1, y: -0.11, z: 0.52 };
  const elFarW = { x: throwerX + 0.01, y: -0.19, z: 0.48 };
  drawArm3D(ctx, camera, colors, shFarW, elFarW, stabHandW, k, colors.handleLight);
  drawGlove3D(ctx, camera, stabHandW, k);

  // Trailing leg stretched low & slightly bent behind along the ice with dark gripper boot (toe-drag).
  const hipTrailW = { x: throwerX - 0.14, y: -0.04, z: 0.28 };
  const kneeTrailW = { x: throwerX - 0.44, y: -0.06, z: 0.1 };
  const footTrailW = { x: throwerX - 0.72, y: -0.07, z: 0.025 };
  drawBoot3D(ctx, camera, footTrailW, 0.08, k, { isSlider: false, toeTilt: 0.35 });
  drawLeg3D(ctx, camera, hipTrailW, kneeTrailW, footTrailW, k);

  // Lead sliding leg tucked deep underneath chest, white Teflon slider boot planted flat.
  const hipLeadW = { x: throwerX - 0.1, y: 0.08, z: 0.29 };
  const kneeLeadW = { x: throwerX + 0.12, y: 0.12, z: 0.21 };
  const footLeadW = { x: throwerX + 0.02, y: 0.1, z: 0.02 };
  drawBoot3D(ctx, camera, footLeadW, 0.05, k, { isSlider: true });
  drawLeg3D(ctx, camera, hipLeadW, kneeLeadW, footLeadW, k);

  // Low athletic forward-leaning club jacket torso.
  const hipCW = { x: throwerX - 0.14, y: 0.02, z: 0.29 };
  const chestW = { x: throwerX + 0.16, y: 0.03, z: 0.56 };
  const neckW = { x: throwerX + 0.21, y: 0.03, z: 0.62 };
  const headW = { x: throwerX + 0.25, y: 0.04, z: 0.76 };
  drawTorso3D(ctx, camera, team, look, hipCW, chestW, facing, k);

  // Head lifted watching down the sheet; scarf streams smoothly backward in the slide glide.
  drawHead3D(ctx, camera, look, headW, neckW, facing, { mood: 'focus', flutter: 0.45, drapeBack: true, streamBack: true });

  // Delivery arm extended straight forward to the stone handle (stone sits at throwerX + 0.62, y = 0, z ≈ 0.19).
  const shNearW = { x: throwerX + 0.15, y: 0.13, z: 0.52 };
  const handW = holding ? { x: throwerX + 0.59, y: 0.01, z: 0.19 } : { x: throwerX + 0.49, y: 0.07, z: 0.31 };
  const elNearW = lerp3(shNearW, handW, 0.48);
  elNearW.y += b.ry * 0.05;
  elNearW.z += 0.04;
  drawArm3D(ctx, camera, colors, shNearW, elNearW, handW, k, colors.handleLight);
  drawGlove3D(ctx, camera, handW, k);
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

/** Draw one sweeper from `sweeperPositions` leaning dynamically into the scrub stroke. */
export function drawSweeper(ctx, camera, team, entry, index, time = 0, sweepLevel = 0, walking = true, look = clubLook(team)) {
  const { body, pad, facing } = entry;
  const stroke = Math.sin(time * 2 * Math.PI * 4.2 + (index === 1 ? Math.PI : 0));
  const sway = stroke * sweepLevel;
  const wx = body.x + Math.cos(facing) * sway * 0.05;
  const wy = body.y + Math.sin(facing) * sway * 0.05;
  const step = walking ? Math.sin(time * 2 * Math.PI * 1.7 + index * 1.4) : 0;
  const activeSweep = sweepLevel > 0.05;
  const b = basis(facing + sway * 0.12);
  // Leaning forward when brushing hard, upright poised stride when holding off; grips stay close to waist-chest.
  const lean = activeSweep ? 0.32 : walking ? 0.1 : 0.04;
  const handTop = local3(wx, wy, b, activeSweep ? 0.2 : 0.14, 0.09, activeSweep ? 0.7 : 0.78);
  const handBot = lerp3(handTop, { x: pad.x, y: pad.y, z: 0 }, activeSweep ? 0.26 : 0.24);
  drawStandingCurler(ctx, camera, team, wx, wy, facing + sway * 0.12, pad, {
    step,
    lean,
    look,
    flutter: walking ? Math.sin(time * 2 * Math.PI * 1.9 + index) * 0.75 : stroke * 0.3,
    mood: activeSweep ? 'effort' : 'focus',
    extraButt: 0.06,
    handBias: { top: handTop, bot: handBot },
  });
}

/** The two sweepers at `positions` (from sweeperPositions). */
export function drawSweepers(ctx, camera, team, positions, time = 0, sweepLevel = 0, walking = true, looks = []) {
  positions.forEach((entry, i) => drawSweeper(ctx, camera, team, entry, i, time, sweepLevel, walking, looks[i] ?? clubLook(team)));
}
