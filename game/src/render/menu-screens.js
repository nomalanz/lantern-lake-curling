// The screens around the match: the title under the aurora (choose the match, the Ravens' skip
// and level, and the number of ends or the drill) beside the club crest, a house of ice framed in
// lantern gold; the how-to-play guide with the keys at a glance and a scoring diagram; the pause
// card; and the result with the Lantern Cup, the final linescore and the match in numbers, or the
// skills challenge's scored card.
import { STONE_RADIUS } from '../core/sheet-geometry.js';
import { AI_LEVELS } from '../ai/shot-planner.js';
import { SKIP_STYLES } from '../ai/skip-styles.js';
import { DRILLS, DRILL_MAX, DRILL_STAR_THRESHOLDS, drillStars } from '../game/skills-drills.js';
import { nextTourNight, tourWinsCount } from '../game/progress-store.js';
import { TOUR_NIGHTS } from '../game/match-session.js';
import { TEAMS, RINK, ROSTERS } from '../game/team-identity.js';
import { TITLE_ROWS, matchOverButtons, matchOverKind, pauseButtons, titleButtons } from '../input/menu-layout.js';
import { getPebblePattern, paintHouse, ICE_COLORS } from './ice-sheet.js';
import { TILT_COS, TILT_SIN } from '../game/rink-camera.js';
import { drawLinescore, linescoreWidth } from './scoreboard.js';
import { drawStone } from './stone-sprites.js';
import { FONT, UI, card, drawButton, drawLanternGlyph, drawStar, haloText, keycap, ornamentRule, pill, textWidth } from './ui-kit.js';

function hovered(button, mouse) {
  return mouse.x >= button.x && mouse.x <= button.x + button.w && mouse.y >= button.y && mouse.y <= button.y + button.h;
}

/** The night over Lantern Lake: stars, aurora curtains, two ranges of hills, the frozen lake mirroring the sky, pines and a string of lanterns. */
function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#030712');
  sky.addColorStop(0.5, '#0b1a3c');
  sky.addColorStop(0.68, '#16305c');
  sky.addColorStop(1, '#0a1630');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  // Stars, a few larger ones twinkling.
  for (let i = 0; i < 160; i += 1) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * 1280;
    const y = (Math.sin(i * 37.3) * 0.5 + 0.5) * 400;
    const big = i % 11 === 0;
    ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * (big ? 2.6 : 1.6) + i));
    ctx.fillStyle = i % 7 === 0 ? '#ffe9c0' : '#ffffff';
    if (big) {
      ctx.fillRect(x - 0.5, y - 3, 1, 6);
      ctx.fillRect(x - 3, y - 0.5, 6, 1);
    }
    ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  // Aurora curtains, with brighter rays falling from their upper hems.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const curtains = [
    ['61,255,176', 150, 0.0035, 0, 0.17],
    ['47,208,224', 205, 0.005, 2, 0.13],
    ['155,107,255', 118, 0.004, 4, 0.14],
  ];
  for (const [rgb, base, freq, phase, alpha] of curtains) {
    for (let x = 0; x < 1280; x += 5) {
      const top = base + Math.sin(x * freq + time * 0.3 + phase) * 50 + Math.sin(x * freq * 2.7 + time * 0.5) * 18;
      const ray = 0.7 + 0.3 * Math.sin(x * 0.09 + time * 0.8 + phase);
      const g = ctx.createLinearGradient(0, top, 0, top + 200);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(0.12, `rgba(${rgb},${alpha * 1.5 * ray})`);
      g.addColorStop(0.4, `rgba(${rgb},${alpha * ray})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x, top, 5, 200);
    }
  }
  ctx.restore();
  // Far hills, pale with snow, then the near range.
  ctx.fillStyle = '#16284e';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  for (let x = 0; x <= 1280; x += 32) ctx.lineTo(x, 404 - Math.abs(Math.sin(x * 0.004 + 1)) * 110 - Math.sin(x * 0.017) * 16);
  ctx.lineTo(1280, 470);
  ctx.fill();
  ctx.fillStyle = 'rgba(200,225,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  for (let x = 0; x <= 1280; x += 32) ctx.lineTo(x, 404 - Math.abs(Math.sin(x * 0.004 + 1)) * 110 - Math.sin(x * 0.017) * 16);
  for (let x = 1280; x >= 0; x -= 32) ctx.lineTo(x, 424 - Math.abs(Math.sin(x * 0.004 + 1)) * 96 - Math.sin(x * 0.017) * 14);
  ctx.fill();
  ctx.fillStyle = '#0b1630';
  ctx.beginPath();
  ctx.moveTo(0, 472);
  for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, 440 - Math.abs(Math.sin(x * 0.006)) * 90 - Math.sin(x * 0.021) * 16);
  ctx.lineTo(1280, 472);
  ctx.fill();
  // The frozen lake: dark ice holding a blurred copy of the aurora.
  const lake = ctx.createLinearGradient(0, 472, 0, 720);
  lake.addColorStop(0, '#13284e');
  lake.addColorStop(1, '#081226');
  ctx.fillStyle = lake;
  ctx.fillRect(0, 472, 1280, 248);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [rgb, freq, phase] of [
    ['61,255,176', 0.0035, 0],
    ['155,107,255', 0.004, 4],
  ]) {
    for (let x = 0; x < 1280; x += 8) {
      const depth = 60 + Math.sin(x * freq + time * 0.3 + phase) * 30;
      const g = ctx.createLinearGradient(0, 474, 0, 474 + depth);
      g.addColorStop(0, `rgba(${rgb},0.12)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x, 474, 8, depth);
    }
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(150,210,255,0.05)';
  for (let i = 0; i < 9; i += 1) ctx.fillRect(0, 484 + i * 26 + i * i, 1280, 1.5);
  // Pines along the shore.
  ctx.fillStyle = '#050b1a';
  for (let i = 0; i < 44; i += 1) {
    const x = i * 31 + Math.sin(i * 7) * 10;
    const h = 36 + Math.abs(Math.sin(i * 3.3)) * 54;
    ctx.beginPath();
    ctx.moveTo(x, 476);
    for (let k = 0; k <= 4; k += 1) {
      const ty = 476 - (h * k) / 4;
      const half = 13 * (1 - k / 4.4);
      ctx.lineTo(x + 13 - half, ty);
      ctx.lineTo(x + 13 - half * 0.45, ty - h * 0.08);
    }
    ctx.lineTo(x + 13, 476 - h);
    for (let k = 4; k >= 0; k -= 1) {
      const ty = 476 - (h * k) / 4;
      const half = 13 * (1 - k / 4.4);
      ctx.lineTo(x + 13 + half * 0.45, ty - h * 0.08);
      ctx.lineTo(x + 13 + half, ty);
    }
    ctx.closePath();
    ctx.fill();
  }
  // A string of lanterns along the near shore, each mirrored in the ice.
  ctx.strokeStyle = 'rgba(20,14,10,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -40; x < 1320; x += 160) {
    ctx.moveTo(x, 520);
    ctx.quadraticCurveTo(x + 80, 548, x + 160, 520);
  }
  ctx.stroke();
  for (let x = -40; x < 1320; x += 20) {
    const t = ((x + 40) % 160) / 160;
    const y = 520 + 4 * t * (1 - t) * 28 * 0.5;
    const flicker = 0.7 + 0.3 * Math.sin(time * 3 + x * 0.3);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 9);
    glow.addColorStop(0, `rgba(255,205,120,${0.7 * flicker})`);
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 9, y - 9, 18, 18);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    ctx.fillStyle = `rgba(255,190,110,${0.18 * flicker})`;
    ctx.fillRect(x - 1, y + 10, 2, 26);
  }
}

/** The club crest beside the menu: a round window of pebbled ice framed in lantern gold, with a house, a few stones and a polished lane swept into the four-foot. */
function drawTitleCrest(ctx, time) {
  const cx = 985;
  const cy = 370;
  const radius = 186;
  const k = 81;
  ctx.save();
  // Warm light round the crest.
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.8, cx, cy, radius * 1.45);
  halo.addColorStop(0, 'rgba(255,190,100,0.22)');
  halo.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  const ice = ctx.createRadialGradient(cx - 60, cy - 70, 20, cx, cy, radius);
  ice.addColorStop(0, ICE_COLORS.iceMid);
  ice.addColorStop(0.7, ICE_COLORS.ice);
  ice.addColorStop(1, ICE_COLORS.iceEdge);
  ctx.fillStyle = ice;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  // Centre line and tee line under the paint's neighbours, echoing the tilted 3D house inside the gold bezel.
  const pebble = getPebblePattern(ctx);
  if (pebble) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    pebble.setTransform(new DOMMatrix().translate(cx - radius, cy - radius).scale(0.5, 0.5 * TILT_COS));
    ctx.fillStyle = pebble;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();
  }
  paintHouse(ctx, cx + 18, cy, k, TILT_COS);
  ctx.fillStyle = 'rgba(169,220,255,0.55)';
  ctx.fillRect(cx - radius, Math.round(cy) - 1, radius * 2, 2);
  ctx.fillRect(Math.round(cx + 18) - 1, cy - radius, 2, radius * 2);
  // A swept, polished lane into the house.
  const lane = ctx.createLinearGradient(cx - radius, 0, cx + 10, 0);
  lane.addColorStop(0, 'rgba(255,255,255,0.75)');
  lane.addColorStop(1, 'rgba(255,255,255,0.1)');
  ctx.strokeStyle = 'rgba(120,230,255,0.2)';
  ctx.lineWidth = 30 * TILT_COS;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - radius - 20, cy - 54 * TILT_COS);
  ctx.quadraticCurveTo(cx - 70, cy - 52 * TILT_COS, cx + 6, cy - 26 * TILT_COS);
  ctx.stroke();
  ctx.strokeStyle = lane;
  ctx.lineWidth = 16 * TILT_COS;
  ctx.stroke();
  ctx.strokeStyle = TEAMS[0].handle;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const r = STONE_RADIUS * k;
  const stones = [
    [6, -26, 0, 0.4],
    [64, 30, 1, 2.1],
    [-58, 44, 1, 1.2],
    [98, -60, 0, 5.5],
    [22, 70, 0, 3.3],
    [-112, -6, 1, 4.4],
  ].sort((a, b) => a[1] - b[1]);
  const crestTilt = { cos: TILT_COS, sin: TILT_SIN };
  for (const [x, y, team, angle] of stones) drawStone(ctx, cx + 18 + x, cy + y * TILT_COS, r, team, angle + time * 0.05, 1, 1, crestTilt);
  // Vignette inside the window.
  const edge = ctx.createRadialGradient(cx, cy, radius * 0.7, cx, cy, radius);
  edge.addColorStop(0, 'rgba(10,20,50,0)');
  edge.addColorStop(1, 'rgba(10,20,50,0.35)');
  ctx.fillStyle = edge;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
  // The gold frame with north stars round it, and the club lantern on top.
  const rim = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  rim.addColorStop(0, '#ffe3a0');
  rim.addColorStop(0.5, '#c8902e');
  rim.addColorStop(1, '#ffd27a');
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a1a06';
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (radius + 6), cy + Math.sin(a) * (radius + 6), i % 6 === 0 ? 2.6 : 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  drawLanternGlyph(ctx, cx, cy - radius - 8, 64, { glow: 0.9 + 0.1 * Math.sin(time * 6) });
  // The two clubs named on a ribbon under the crest.
  const ribbonY = cy + radius + 36;
  const text = `${TEAMS[0].longName.toUpperCase()}  ·  ${TEAMS[1].longName.toUpperCase()}`;
  const w = textWidth(ctx, text, 12, 'bold', 2) + 48;
  ctx.fillStyle = 'rgba(8,14,34,0.85)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, ribbonY - 15, w, 28, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,196,83,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  haloText(ctx, TEAMS[0].longName.toUpperCase(), cx - 10, ribbonY + 4, { size: 12, color: TEAMS[0].text, align: 'right', haloWidth: 0, spacing: 2 });
  haloText(ctx, '·', cx, ribbonY + 4, { size: 12, color: UI.dim, align: 'center', haloWidth: 0 });
  haloText(ctx, TEAMS[1].longName.toUpperCase(), cx + 10, ribbonY + 4, { size: 12, color: TEAMS[1].text, align: 'left', haloWidth: 0, spacing: 2 });
}

/** A row of keycaps and what they do: items are { keys: [...], text }. */
function drawKeyRow(ctx, x, y, items) {
  let cursor = x;
  for (const { keys, text, lead } of items) {
    if (lead) {
      haloText(ctx, lead, cursor, y + 4, { size: 13, weight: 'normal', color: UI.dim, haloWidth: 0 });
      cursor += textWidth(ctx, lead, 13, 'normal') + 6;
    }
    keys.forEach((key, i) => {
      cursor += keycap(ctx, key, cursor, y) + (i < keys.length - 1 ? 4 : 0);
    });
    haloText(ctx, text, cursor + 8, y + 4, { size: 13, weight: 'normal', color: UI.text, haloWidth: 0 });
    cursor += 8 + textWidth(ctx, text, 13, 'normal') + 22;
  }
}

/** Three stars in a horizontal row centred on (cx, cy). */
function drawStarRow(ctx, cx, cy, earned, r = 6, gap = r * 2.55) {
  for (let i = 0; i < 3; i += 1) {
    drawStar(ctx, cx + (i - 1) * gap, cy, r, i < earned);
  }
}

/** A glass strip under the title crest showing saved best scores and 1-3 stars for all three drills. */
function drawSkillsBestStrip(ctx, drills, cx, y) {
  const w = 472;
  const h = 50;
  const left = cx - w / 2;
  ctx.save();
  // Broken top border around the DRILL BESTS label so no solid box covers the lake gradient.
  const tag = 'DRILL BESTS';
  const tw = textWidth(ctx, tag, 9, 'bold', 1.8) + 14;
  ctx.fillStyle = 'rgba(8,14,34,0.88)';
  ctx.beginPath();
  ctx.roundRect(left, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,196,83,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx + tw / 2, y);
  ctx.lineTo(left + w - 14, y);
  ctx.arcTo(left + w, y, left + w, y + 14, 14);
  ctx.lineTo(left + w, y + h - 14);
  ctx.arcTo(left + w, y + h, left + w - 14, y + h, 14);
  ctx.lineTo(left + 14, y + h);
  ctx.arcTo(left, y + h, left, y + h - 14, 14);
  ctx.lineTo(left, y + 14);
  ctx.arcTo(left, y, left + 14, y, 14);
  ctx.lineTo(cx - tw / 2, y);
  ctx.stroke();
  haloText(ctx, tag, cx, y + 3, { size: 9, color: UI.teal, align: 'center', haloWidth: 0, spacing: 1.8 });
  const keys = Object.keys(DRILLS);
  const col = w / keys.length;
  keys.forEach((key, i) => {
    const mx = left + col * i + col / 2;
    if (i > 0) {
      ctx.fillStyle = 'rgba(140,170,230,0.2)';
      ctx.fillRect(left + col * i, y + 11, 1, h - 20);
    }
    const saved = drills[key];
    const stars = saved ? saved.stars : 0;
    const score = saved ? `${saved.best}/${DRILL_MAX}` : '—';
    haloText(ctx, DRILLS[key].short.toUpperCase(), mx, y + 22, { size: 10, color: UI.dim, align: 'center', haloWidth: 0, spacing: 1.2 });
    drawStarRow(ctx, mx - 25, y + 36, stars, 5.8, 14.5);
    haloText(ctx, score, mx + 26, y + 40, { size: 12, weight: '800', color: saved ? UI.gold : UI.faint, align: 'center', haloWidth: 0 });
  });
  ctx.restore();
}

/** The three-night Lantern Tour card on the title menu: Wren, Corvin and Sable on a lantern cord. */
function drawTitleTourCard(ctx, tour, x, y, w, h, time) {
  const allWon = tour.wins.every(Boolean);
  const next = nextTourNight(tour);
  ctx.save();
  ctx.fillStyle = 'rgba(6,11,28,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = allWon ? 'rgba(246,196,83,0.85)' : 'rgba(246,196,83,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Short connecting cords between the three nights so no line crosses the labels.
  const slotW = (w - 16) / TOUR_NIGHTS.length;
  ctx.strokeStyle = 'rgba(246,196,83,0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < TOUR_NIGHTS.length - 1; i += 1) {
    const ex = x + 8 + (i + 1) * slotW;
    ctx.beginPath();
    ctx.moveTo(ex - 4, y + h / 2);
    ctx.lineTo(ex + 4, y + h / 2);
    ctx.stroke();
  }
  TOUR_NIGHTS.forEach((styleKey, i) => {
    const skip = SKIP_STYLES[styleKey];
    const won = tour.wins[i];
    const current = !allWon && i === next;
    const result = tour.results[i];
    const sx = x + 8 + i * slotW;
    ctx.save();
    if (won || current) {
      ctx.fillStyle = won ? 'rgba(246,196,83,0.14)' : 'rgba(127,232,208,0.08)';
      ctx.beginPath();
      ctx.roundRect(sx + 3, y + 5, slotW - 6, h - 10, 8);
      ctx.fill();
      ctx.strokeStyle = won ? 'rgba(246,196,83,0.75)' : `rgba(127,232,208,${0.45 + 0.25 * Math.sin(time * 4)})`;
      ctx.lineWidth = current ? 1.5 : 1;
      ctx.stroke();
    }
    const lx = sx + 26;
    const ly = y + h / 2 + 1;
    if (won) {
      const pool = ctx.createRadialGradient(lx, ly, 2, lx, ly, 22);
      pool.addColorStop(0, 'rgba(255,205,110,0.45)');
      pool.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(lx, ly, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = won ? 1 : current ? 0.9 : 0.36;
    drawLanternGlyph(ctx, lx, ly, 31, { glow: won ? 1 : current ? 0.38 + 0.14 * Math.sin(time * 4.5) : 0, iron: won ? '#2c1c08' : '#2a3656' });
    ctx.restore();
    const tx = sx + 48;
    haloText(ctx, `N${i + 1} · ${skip.short.toUpperCase()}`, tx, y + 25, { size: 12, weight: '800', color: won ? UI.gold : current ? '#e8fff9' : UI.dim, haloWidth: 0, spacing: 0.6 });
    const status = won
      ? result
        ? `LIT · ${result.loons}–${result.ravens}`
        : 'LANTERN LIT'
      : current
        ? result && !result.won
          ? `RETRY (${result.loons}–${result.ravens})`
          : 'UP NEXT'
        : 'UNLIT';
    haloText(ctx, status, tx, y + 43, { size: 10, color: won ? '#ffd866' : current ? UI.teal : UI.faint, haloWidth: 0, spacing: 0.8 });
  });
  ctx.restore();
}

export function drawTitleScreen(ctx, state, mouse, time) {
  drawSky(ctx, time);
  drawTitleCrest(ctx, time);
  drawSkillsBestStrip(ctx, state.progress.drills, 985, 636);
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,80,0.65)';
  ctx.shadowBlur = 34;
  haloText(ctx, RINK.name, 92, 148, { size: 82, color: UI.gold, family: FONT.serif, haloWidth: 0, spacing: 4 });
  ctx.restore();
  haloText(ctx, RINK.name, 92, 148, { size: 82, color: '#ffd570', family: FONT.serif, haloWidth: 0, spacing: 4 });
  ornamentRule(ctx, 96 + 250, 170, 250);
  haloText(ctx, `${RINK.tagline.toUpperCase()}  ·  A CURLING GAME UNDER THE AURORA`, 96, 200, { size: 16, color: '#bfe3ff', spacing: 2.5 });
  haloText(ctx, 'Eight stones an end. Call the line, set the weight, sweep it home, and take the hammer.', 96, 232, { size: 15, weight: 'normal', color: UI.text });
  card(ctx, 72, 250, 592, 404, { radius: 18, rim: 'rgba(140,170,230,0.35)' });
  const menu = state.menu;
  const skills = menu.mode === 'skills';
  const isTour = menu.mode === 'tour';
  const noAI = skills || menu.mode === 'duo';
  const level = AI_LEVELS[menu.level];
  const skip = SKIP_STYLES[menu.skip];
  const tour = state.progress.tour;
  const lit = tourWinsCount(tour);
  const modeNotes = {
    cpu: 'You skip the Loons against the Ravens AI.',
    tour: 'Three nights: Wren, Corvin, then Sable. Win to light each lantern.',
    duo: 'Hotseat: two players share the mouse and keys, a club each.',
    demo: 'Two AI skips play it out. Sit back and watch.',
    skills: 'Practice night: one shooter, eight stones, 1–3 stars saved.',
  };
  const tourNote = tour.wins.every(Boolean)
    ? `All 3 lit! ${tour.cups} ${tour.cups === 1 ? 'Cup' : 'Cups'} won · Start resets the lanterns.`
    : `${lit}/3 lanterns lit${tour.cups ? ` · ${tour.cups} ${tour.cups === 1 ? 'Cup' : 'Cups'} won` : ''} · Progress saved locally.`;
  const labels = [
    ['MATCH', TITLE_ROWS.mode, modeNotes[menu.mode]],
    [isTour ? 'TOUR CARD' : 'RAVENS SKIP', TITLE_ROWS.skip, isTour ? tourNote : noAI ? '' : `${skip.name}: ${skip.blurb}`],
    ['RAVENS LEVEL', TITLE_ROWS.level, noAI ? '' : `Delivers within about ${(level.weightError * 100).toFixed(1)}% of the called weight.`],
    [skills ? 'DRILL' : 'LENGTH', TITLE_ROWS.length, skills ? `Stars: ${DRILL_STAR_THRESHOLDS.join(' · ')} pts · ${DRILLS[menu.drill].short} best ${state.progress.drills[menu.drill]?.best ?? '—'}` : 'Five-rock free guard zone. A tie after the last end plays an extra end.'],
  ];
  for (const [text, y, note] of labels) {
    haloText(ctx, text, 96, y - 10, { size: 12, color: noAI && text.startsWith('RAVENS') ? UI.faint : UI.teal, spacing: 2, haloWidth: 0 });
    if (note) haloText(ctx, note, 96 + textWidth(ctx, text, 12, 'bold', 2) + 14, y - 10, { size: 12, weight: 'normal', color: UI.dim, haloWidth: 0 });
  }
  if (isTour) drawTitleTourCard(ctx, tour, 96, TITLE_ROWS.skip - 5, 544, 52, time);
  for (const button of titleButtons(menu, tour)) {
    const isDrill = button.action === 'drill';
    drawButton(ctx, isDrill ? { ...button, labelY: 19 } : button, hovered(button, mouse));
    if (isDrill) {
      const saved = state.progress.drills[button.value];
      const cx = button.x + button.w / 2;
      drawStarRow(ctx, cx - 22, button.y + 34, saved ? saved.stars : 0, 5.5, 14);
      haloText(ctx, saved ? `${saved.best}/${DRILL_MAX}` : '—', cx + 26, button.y + 38, { size: 11, weight: '800', color: saved ? UI.gold : UI.faint, align: 'center', haloWidth: 0 });
    }
  }
  drawKeyRow(ctx, 96, 682, [
    { keys: ['Enter'], text: 'start' },
    { keys: ['H'], text: 'how to play' },
    { keys: ['M'], text: 'sound on / off' },
  ]);
}

const HELP_COLUMNS = [
  [
    'CALLING THE SHOT',
    'Hold the skip\'s broom with the mouse: the stone is aimed at it. Shift for fine weight.',
    'Clockwise curls down, counter-clockwise curls up. T asks your skip for a call.',
    'The dotted path shows an unswept stone. Releases are human: a touch heavy or light.',
    '',
    'SWEEPING',
    'Hold Space or the left mouse button while your stone runs.',
    'Sweeping makes it slide farther and curl less. The gold band shows where it can still go:',
    'WHOA (left alone) to HURRY (swept all the way). Throw a touch light and sweep it home.',
    '',
    'THE CLUBS',
    'Each rink throws in turn: lead stones 1-2, second 3-4, third 5-6, skip 7-8.',
    'Ravens skips: Wren plays the percentages, Corvin hits, Sable builds with guards.',
    'Lantern Tour: beat all three skips in sequence. Drills save stars (1–3) & bests.',
  ],
  [
    'SCORING',
    'After 16 stones, the team with the stone nearest the button scores one',
    'point for each stone nearer than the other team\'s best stone.',
    'Only stones touching the house count.',
    '',
    'THE HAMMER',
    'The team that did not score throws last next end. A blank end keeps it where it is.',
    'With the hammer: keep the centre open, aim for two, blank rather than take one.',
    'Without it: centre guards, force them to one point, or steal.',
    '',
    'RULES OF THE ICE',
    'A delivered stone must clear the far hog line or it is removed (unless it hits a stone).',
    'Stones over the back line or touching the boards are out of play.',
    'Five-rock rule: before the 6th stone of an end, guards cannot be knocked out of play.',
  ],
];

/** A small house showing a count: two gold stones inside the best crimson one score two. */
function drawScoringDiagram(ctx, cx, cy) {
  const k = 50;
  ctx.save();
  ctx.fillStyle = ICE_COLORS.ice;
  ctx.beginPath();
  ctx.roundRect(cx - 120, cy - 98, 240, 196, 14);
  ctx.fill();
  ctx.clip();
  paintHouse(ctx, cx, cy, k);
  ctx.fillStyle = 'rgba(169,220,255,0.55)';
  ctx.fillRect(cx - 120, cy - 1, 240, 2);
  ctx.fillRect(cx - 1, cy - 98, 2, 196);
  const r = STONE_RADIUS * k;
  const stones = [
    [0.3, -0.3, 0, 0.5, 1],
    [-0.55, 0.3, 0, 2.2, 2],
    [0.78, 0.44, 1, 1.4, 0],
    [-1.05, -0.8, 1, 3.9, 0],
    [2.12, -0.35, 0, 4.4, 0],
  ];
  // The measure from the button to the best crimson stone.
  const best = Math.hypot(0.78, 0.44) * k;
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(224,56,79,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, best, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, y, team, angle, count] of stones) {
    const sx = cx + x * k;
    const sy = cy + y * k;
    drawStone(ctx, sx, sy, r, team, angle);
    if (count) {
      ctx.strokeStyle = TEAMS[0].text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = TEAMS[0].handleDark;
      ctx.beginPath();
      ctx.arc(sx + r + 4, sy - r - 4, 7, 0, Math.PI * 2);
      ctx.fill();
      haloText(ctx, String(count), sx + r + 4, sy - r, { size: 10, weight: '800', color: '#ffffff', align: 'center', haloWidth: 0 });
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,170,230,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cx - 120, cy - 98, 240, 196, 14);
  ctx.stroke();
}

export function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(3,6,16,0.8)';
  ctx.fillRect(0, 0, 1280, 720);
  card(ctx, 60, 54, 1160, 612);
  haloText(ctx, 'HOW TO PLAY AT LANTERN LAKE', 640, 104, { size: 28, color: UI.gold, align: 'center', family: FONT.serif, haloWidth: 0, spacing: 2 });
  drawLanternGlyph(ctx, 640 - 290, 92, 34, { glow: 0.7 });
  drawLanternGlyph(ctx, 640 + 290, 92, 34, { glow: 0.7 });
  ornamentRule(ctx, 640, 124, 300);
  HELP_COLUMNS.forEach((lines, column) => {
    let y = 158;
    for (const line of lines) {
      const heading = line === line.toUpperCase() && line.length > 0;
      if (heading) haloText(ctx, line, 96 + column * 560, y, { size: 14, color: UI.teal, spacing: 2, haloWidth: 0 });
      else if (line) haloText(ctx, line, 96 + column * 560, y, { size: 13, weight: 'normal', color: UI.text, haloWidth: 0 });
      y += heading ? 24 : line ? 21 : 12;
    }
  });
  ctx.fillStyle = 'rgba(140,170,230,0.18)';
  ctx.fillRect(96, 440, 1088, 1);
  haloText(ctx, 'KEYS AT A GLANCE', 96, 472, { size: 14, color: UI.teal, spacing: 2, haloWidth: 0 });
  drawKeyRow(ctx, 96, 506, [
    { keys: ['Mouse'], text: 'move the broom' },
    { keys: ['Wheel', 'W', 'S'], text: 'weight' },
    { keys: ['1 – 5'], text: 'presets' },
    { keys: ['Z'], text: 'house close-up' },
  ]);
  drawKeyRow(ctx, 96, 544, [
    { keys: ['Right-click'], text: 'turn' },
    { keys: ['Tab'], text: 'turn' },
    { keys: ['T'], text: "skip's call" },
    { keys: ['Click'], text: 'throw' },
  ]);
  drawKeyRow(ctx, 96, 582, [
    { lead: 'hold', keys: ['Space'], text: 'sweep' },
    { lead: 'hold', keys: ['F'], text: 'fast-forward' },
    { keys: ['P'], text: 'pause' },
    { keys: ['M'], text: 'sound' },
  ]);
  haloText(ctx, 'SCORING AT A GLANCE', 728, 472, { size: 14, color: UI.teal, spacing: 2, haloWidth: 0 });
  haloText(ctx, 'Two gold stones lie inside', 728, 504, { size: 13, weight: 'normal', color: UI.text, haloWidth: 0 });
  haloText(ctx, 'the best crimson one:', 728, 524, { size: 13, weight: 'normal', color: UI.text, haloWidth: 0 });
  haloText(ctx, 'the Loons score 2.', 728, 544, { size: 13, color: TEAMS[0].text, haloWidth: 0 });
  haloText(ctx, 'The gold stone outside', 728, 572, { size: 13, weight: 'normal', color: UI.dim, haloWidth: 0 });
  haloText(ctx, 'the house does not count.', 728, 592, { size: 13, weight: 'normal', color: UI.dim, haloWidth: 0 });
  drawScoringDiagram(ctx, 1052, 544);
  haloText(ctx, 'click or press H to close', 640, 648, { size: 13, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0, spacing: 0.5 });
}

export function drawPauseOverlay(ctx, mouse) {
  ctx.fillStyle = 'rgba(3,6,16,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  card(ctx, 440, 196, 400, 360);
  haloText(ctx, 'PAUSED', 640, 268, { size: 34, color: UI.gold, align: 'center', family: FONT.serif, haloWidth: 0, spacing: 4 });
  drawLanternGlyph(ctx, 640 - 104, 256, 30, { glow: 0.6 });
  drawLanternGlyph(ctx, 640 + 104, 256, 30, { glow: 0.6 });
  for (const button of pauseButtons()) drawButton(ctx, button, hovered(button, mouse));
}

/** The Lantern Cup: a gold bowl on a stem with a lantern flame burning inside it. */
function drawLanternCup(ctx, x, y, size, time) {
  const s = size / 80;
  ctx.save();
  ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, -6 * s, 4 * s, 0, -6 * s, 70 * s);
  halo.addColorStop(0, 'rgba(255,205,110,0.55)');
  halo.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -6 * s, 70 * s, 0, Math.PI * 2);
  ctx.fill();
  const gold = ctx.createLinearGradient(-30 * s, 0, 30 * s, 0);
  gold.addColorStop(0, '#a8711c');
  gold.addColorStop(0.35, '#ffe7a6');
  gold.addColorStop(0.6, '#f2b844');
  gold.addColorStop(1, '#9a6214');
  ctx.strokeStyle = gold;
  ctx.lineWidth = 5 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 30 * s, -16 * s, 11 * s, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Flame rising from the bowl.
  const flicker = 1 + 0.08 * Math.sin(time * 9);
  const flame = ctx.createRadialGradient(0, -34 * s, 1, 0, -30 * s, 16 * s);
  flame.addColorStop(0, '#fffbe8');
  flame.addColorStop(0.5, '#ffd36a');
  flame.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(0, -32 * s, 10 * s, 16 * s * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-32 * s, -28 * s);
  ctx.lineTo(32 * s, -28 * s);
  ctx.quadraticCurveTo(30 * s, 2 * s, 6 * s, 8 * s);
  ctx.lineTo(5 * s, 22 * s);
  ctx.lineTo(18 * s, 30 * s);
  ctx.lineTo(-18 * s, 30 * s);
  ctx.lineTo(-5 * s, 22 * s);
  ctx.lineTo(-6 * s, 8 * s);
  ctx.quadraticCurveTo(-30 * s, 2 * s, -32 * s, -28 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3a12';
  ctx.beginPath();
  ctx.ellipse(0, -28 * s, 32 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.ellipse(0, -28 * s, 26 * s, 3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(-20 * s, -22 * s, 4 * s, 18 * s);
  ctx.restore();
}

/** The match in numbers from the linescore: ends each club scored, the biggest end, and blanks. */
function matchNumbers(match) {
  const ends = match.linescore[0].length;
  const scored = [0, 0];
  let biggest = { points: 0, team: -1, end: 0 };
  let blanks = 0;
  for (let e = 0; e < ends; e += 1) {
    const a = match.linescore[0][e] ?? 0;
    const b = match.linescore[1][e] ?? 0;
    if (a > 0) scored[0] += 1;
    if (b > 0) scored[1] += 1;
    if (a === 0 && b === 0) blanks += 1;
    for (const team of [0, 1]) {
      const points = team === 0 ? a : b;
      if (points > biggest.points) biggest = { points, team, end: e + 1 };
    }
  }
  return { scored, biggest, blanks };
}

function statTile(ctx, x, y, w, label, value, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,230,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  haloText(ctx, label, x + w / 2, y + 20, { size: 11, color: UI.dim, align: 'center', haloWidth: 0, spacing: 1.5 });
  haloText(ctx, value, x + w / 2, y + 45, { size: 19, weight: '800', color, align: 'center', haloWidth: 0 });
}

const DRILL_RATINGS = [
  [26, 'Lantern Cup form'],
  [19, 'Club champion'],
  [12, 'Solid night on the ice'],
  [0, 'Keep at it: the ice rewards practice'],
];

/** A skills challenge's card: the drill, the total out of 32, stars, saved best, and each stone. */
function drawDrillResult(ctx, state, mouse, time) {
  const drill = state.drill;
  const info = DRILLS[drill.key];
  const record = state.drillRecord ?? { best: drill.total, stars: drillStars(drill.total), earnedStars: drillStars(drill.total), prevBest: null, isNewBest: false };
  card(ctx, 250, 108, 780, 534);
  drawLanternCup(ctx, 640, 166, 52, time);
  haloText(ctx, `SKILLS CHALLENGE · ${info.name.toUpperCase()}`, 640, 228, { size: 26, color: UI.gold, align: 'center', family: FONT.serif, haloWidth: 0, spacing: 1.5 });
  // Big score on the left, earned 1-3 stars and best score pill beside it.
  haloText(ctx, `${drill.total}`, 548, 294, { size: 54, weight: '800', color: '#fff4d6', align: 'right', haloWidth: 0 });
  haloText(ctx, `/ ${DRILL_MAX}`, 558, 294, { size: 24, weight: 'bold', color: UI.dim, haloWidth: 0 });
  drawStarRow(ctx, 720, 274, record.earnedStars, 15, 38);
  const bestText = record.prevBest !== null && drill.total > record.prevBest ? `NEW BEST!  (PREV ${record.prevBest})` : `BEST  ${record.best} / ${DRILL_MAX}`;
  pill(ctx, bestText, 720, 304, { size: 11, color: record.isNewBest ? '#241404' : UI.gold, fill: record.isNewBest ? UI.gold : 'rgba(246,196,83,0.14)', border: UI.gold, spacing: 1, height: 22 });
  const rating = DRILL_RATINGS.find(([min]) => drill.total >= min)[1];
  haloText(ctx, rating, 640, 344, { size: 16, color: TEAMS[0].text, align: 'center', haloWidth: 0, spacing: 1 });
  haloText(ctx, `Star goals: ${DRILL_STAR_THRESHOLDS.map((n, i) => `${i + 1}★ ${n}`).join('   ·   ')}`, 640, 368, { size: 12, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0 });
  const cell = 80;
  const left = 640 - (cell * drill.scores.length) / 2;
  drill.scores.forEach((points, i) => {
    const x = left + i * cell;
    ctx.fillStyle = points > 0 ? `${TEAMS[0].handleDark}cc` : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x + 4, 390, cell - 8, 80, 10);
    ctx.fill();
    ctx.strokeStyle = points > 0 ? TEAMS[0].handle : 'rgba(140,170,230,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    haloText(ctx, `STONE ${i + 1}`, x + cell / 2, 408, { size: 10, color: UI.dim, align: 'center', haloWidth: 0, spacing: 1 });
    haloText(ctx, String(points), x + cell / 2, 442, { size: 28, weight: '800', color: points > 0 ? '#ffffff' : 'rgba(255,255,255,0.35)', align: 'center', haloWidth: 0 });
    haloText(ctx, ROSTERS[0][Math.floor(i / 2)].short, x + cell / 2, 462, { size: 11, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0 });
  });
  haloText(ctx, info.blurb, 640, 514, { size: 14, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0 });
  for (const button of matchOverButtons('drill')) drawButton(ctx, button, hovered(button, mouse));
}

/** The three-night Lantern Tour progress card shown after a tour match, lighting lanterns as you win. */
function drawMatchTourCard(ctx, tour, cx, y, w, h, time) {
  const left = cx - w / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(6,11,28,0.88)';
  ctx.beginPath();
  ctx.roundRect(left, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = tour.champion ? UI.gold : 'rgba(246,196,83,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Scalloped cord holding the three festival lanterns.
  const slot = w / TOUR_NIGHTS.length;
  ctx.strokeStyle = 'rgba(210,180,120,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left + 32, y + 18);
  for (let i = 0; i < TOUR_NIGHTS.length; i += 1) {
    const sx = left + i * slot;
    ctx.quadraticCurveTo(sx + slot / 2, y + 32, i === TOUR_NIGHTS.length - 1 ? left + w - 32 : sx + slot, y + 18);
  }
  ctx.stroke();
  TOUR_NIGHTS.forEach((styleKey, i) => {
    const skip = SKIP_STYLES[styleKey];
    const sx = left + i * slot + slot / 2;
    const won = tour.wins[i];
    const justPlayed = i === tour.night;
    const result = tour.results[i];
    const next = !tour.champion && i === nextTourNight(tour);
    const pulse = justPlayed && won ? 0.85 + 0.15 * Math.sin(time * 7) : 1;
    if (won) {
      const halo = ctx.createRadialGradient(sx, y + 54, 4, sx, y + 54, 44 * pulse);
      halo.addColorStop(0, 'rgba(255,205,110,0.48)');
      halo.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, y + 54, 44 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha = won ? 1 : next ? 0.8 : 0.34;
    drawLanternGlyph(ctx, sx, y + 52, 42, { glow: won ? pulse : next ? 0.3 : 0, iron: won ? '#2c1c08' : '#2a3656' });
    ctx.restore();
    haloText(ctx, `NIGHT ${i + 1}`, sx, y + 92, { size: 10, color: won ? UI.gold : next ? UI.teal : UI.faint, align: 'center', haloWidth: 0, spacing: 1.5 });
    haloText(ctx, skip.name, sx, y + 111, { size: 14, weight: '800', color: won || next ? UI.text : UI.dim, align: 'center', haloWidth: 0 });
    const status = won
      ? result
        ? `LIT · ${result.loons}–${result.ravens}`
        : 'LANTERN LIT'
      : justPlayed && result && !result.won
        ? `LOST ${result.loons}–${result.ravens} · RETRY`
        : next
          ? 'NEXT NIGHT'
          : 'AWAITING';
    haloText(ctx, status, sx, y + 129, { size: 11, color: won ? '#ffd866' : justPlayed && !won ? '#ff8a9a' : next ? UI.teal : UI.faint, align: 'center', haloWidth: 0, spacing: 0.8 });
  });
  ctx.restore();
}

/** The result: the Lantern Cup, champion banner, final score, the linescore, the match in numbers, and rematch. */
export function drawMatchOver(ctx, state, mouse, time) {
  const match = state.match;
  ctx.fillStyle = 'rgba(3,6,16,0.64)';
  ctx.fillRect(0, 0, 1280, 720);
  if (state.drill) {
    drawDrillResult(ctx, state, mouse, time);
    return;
  }
  const celebrate = !state.tour || state.tour.champion || match.winner === 0;
  if (celebrate) {
    // Sky lanterns rising for the winners.
    for (let i = 0; i < 26; i += 1) {
      const x = ((i * 97) % 1280) + Math.sin(time + i) * 12;
      const y = 720 - ((time * (22 + (i % 5) * 6) + i * 53) % 820);
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 18);
      glow.addColorStop(0, 'rgba(255,214,120,0.9)');
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcf7a';
      ctx.beginPath();
      ctx.roundRect(x - 3.5, y - 5, 7, 9, 2);
      ctx.fill();
    }
  }
  if (state.tour) {
    const tour = state.tour;
    const skip = SKIP_STYLES[state.skipKey];
    const won = match.winner === 0;
    const lit = tourWinsCount(tour);
    card(ctx, 250, 108, 780, 534);
    drawLanternCup(ctx, 640, 166, tour.champion ? 62 : 48, time);
    const title = tour.champion
      ? 'LANTERN TOUR CHAMPION!'
      : won
        ? `NIGHT ${tour.night + 1} WON · LANTERN LIT!`
        : `NIGHT ${tour.night + 1} TO ${skip.short.toUpperCase()}`;
    haloText(ctx, title, 640, 236, { size: tour.champion ? 32 : 30, color: won ? UI.gold : TEAMS[1].text, align: 'center', family: FONT.serif, haloWidth: 0, spacing: 1.5 });
    haloText(ctx, `Loons ${match.totals[0]}  –  ${match.totals[1]} ${skip.name} (${skip.title})`, 640, 270, { size: 20, weight: '800', color: UI.text, align: 'center', haloWidth: 0 });
    drawMatchTourCard(ctx, tour, 640, 294, 660, 146, time);
    const summary = tour.champion
      ? `All three lanterns burn bright across Lantern Lake. Tour Cups won: ${tour.cups}.`
      : won
        ? `${lit}/3 lanterns lit · ${SKIP_STYLES[TOUR_NIGHTS[nextTourNight(tour)]].name} awaits on the ice.`
        : `${lit}/3 lanterns lit · Progress is saved. Step back out and beat ${skip.short}.`;
    haloText(ctx, summary, 640, 502, { size: 15, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0 });
    haloText(ctx, `${AI_LEVELS[state.levelKey].name} AI · ${match.linescore[0].length} ends played`, 640, 528, { size: 12, color: UI.teal, align: 'center', haloWidth: 0, spacing: 1.2 });
    for (const button of matchOverButtons(matchOverKind(state))) drawButton(ctx, button, hovered(button, mouse));
    return;
  }
  card(ctx, 250, 118, 780, 524);
  const winner = TEAMS[match.winner];
  drawLanternCup(ctx, 640, 182, 66, time);
  haloText(ctx, `${winner.name.toUpperCase()} WIN ${RINK.cup.toUpperCase()}`, 640, 258, { size: 34, color: winner.text, align: 'center', family: FONT.serif, haloWidth: 0, spacing: 1.5 });
  haloText(ctx, `${TEAMS[0].name} ${match.totals[0]}  –  ${match.totals[1]} ${TEAMS[1].name}`, 640, 296, { size: 26, weight: '800', color: UI.text, align: 'center', haloWidth: 0 });
  drawLinescore(ctx, match, 640 - linescoreWidth(match, 1.2) / 2, 316, { liveEnd: false, scale: 1.2 });
  const numbers = matchNumbers(match);
  const tiles = [
    ['ENDS SCORED', `${numbers.scored[0]}  –  ${numbers.scored[1]}`, UI.text],
    ['BIGGEST END', numbers.biggest.team >= 0 ? `${numbers.biggest.points} · ${TEAMS[numbers.biggest.team].name}` : '—', numbers.biggest.team >= 0 ? TEAMS[numbers.biggest.team].text : UI.text],
    ['BLANK ENDS', String(numbers.blanks), UI.text],
  ];
  tiles.forEach(([label, value, color], i) => statTile(ctx, 302 + i * 230, 440, 216, label, value, color));
  const human = state.mode === 'cpu' ? (match.winner === 0 ? 'A fine night on the lake. The Ravens tip their toques.' : 'The Ravens take it tonight. Call a rematch and steal one back.') : 'Good curling!';
  haloText(ctx, human, 640, 532, { size: 15, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0 });
  for (const button of matchOverButtons(matchOverKind(state))) drawButton(ctx, button, hovered(button, mouse));
}
