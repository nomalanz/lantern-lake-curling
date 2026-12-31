// The screens around the match: the title under the aurora (choose the match, the Ravens' skip
// and level, and the number of ends or the drill) beside the club crest, a house of ice framed in
// lantern gold; the how-to-play guide with the keys at a glance and a scoring diagram; the pause
// card; and the result with the Lantern Cup, the final linescore and the match in numbers, or the
// skills challenge's scored card.
import { STONE_RADIUS } from '../core/sheet-geometry.js';
import { AI_LEVELS } from '../ai/shot-planner.js';
import { SKIP_STYLES } from '../ai/skip-styles.js';
import { DRILLS, DRILL_MAX } from '../game/skills-drills.js';
import { TEAMS, RINK, ROSTERS } from '../game/team-identity.js';
import { TITLE_ROWS, matchOverButtons, pauseButtons, titleButtons } from '../input/menu-layout.js';
import { paintHouse, ICE_COLORS } from './ice-sheet.js';
import { drawLinescore, linescoreWidth } from './scoreboard.js';
import { drawStone } from './stone-sprites.js';
import { FONT, UI, card, drawButton, drawLanternGlyph, haloText, keycap, ornamentRule, textWidth } from './ui-kit.js';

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
  const cy = 392;
  const radius = 196;
  const k = 84;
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
  // Centre line and tee line under the paint's neighbours.
  paintHouse(ctx, cx + 18, cy, k);
  ctx.fillStyle = 'rgba(169,220,255,0.55)';
  ctx.fillRect(cx - radius, Math.round(cy) - 1, radius * 2, 2);
  ctx.fillRect(Math.round(cx + 18) - 1, cy - radius, 2, radius * 2);
  // A swept, polished lane into the house.
  const lane = ctx.createLinearGradient(cx - radius, 0, cx + 10, 0);
  lane.addColorStop(0, 'rgba(255,255,255,0.75)');
  lane.addColorStop(1, 'rgba(255,255,255,0.1)');
  ctx.strokeStyle = 'rgba(120,230,255,0.2)';
  ctx.lineWidth = 30;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - radius - 20, cy - 54);
  ctx.quadraticCurveTo(cx - 70, cy - 52, cx + 6, cy - 26);
  ctx.stroke();
  ctx.strokeStyle = lane;
  ctx.lineWidth = 16;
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
  ];
  for (const [x, y, team, angle] of stones) drawStone(ctx, cx + 18 + x, cy + y, r, team, angle + time * 0.05);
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
  const ribbonY = cy + radius + 34;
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

export function drawTitleScreen(ctx, state, mouse, time) {
  drawSky(ctx, time);
  drawTitleCrest(ctx, time);
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,80,0.65)';
  ctx.shadowBlur = 34;
  haloText(ctx, RINK.name, 92, 148, { size: 82, color: UI.gold, family: FONT.serif, haloWidth: 0, spacing: 4 });
  ctx.restore();
  haloText(ctx, RINK.name, 92, 148, { size: 82, color: '#ffd570', family: FONT.serif, haloWidth: 0, spacing: 4 });
  ornamentRule(ctx, 96 + 250, 170, 250);
  haloText(ctx, `${RINK.tagline.toUpperCase()}  ·  A CURLING GAME UNDER THE AURORA`, 96, 200, { size: 16, color: '#bfe3ff', spacing: 2.5 });
  haloText(ctx, 'Eight stones an end. Call the line, set the weight, sweep it home, and take the hammer.', 96, 232, { size: 15, weight: 'normal', color: UI.text });
  card(ctx, 72, 250, 572, 404, { radius: 18, rim: 'rgba(140,170,230,0.35)' });
  const menu = state.menu;
  const skills = menu.mode === 'skills';
  const noAI = skills || menu.mode === 'duo';
  const level = AI_LEVELS[menu.level];
  const skip = SKIP_STYLES[menu.skip];
  const modeNotes = {
    cpu: 'You skip the Loons against the Ravens AI.',
    duo: 'Hotseat: two players share the mouse and keys, a club each.',
    demo: 'Two AI skips play it out. Sit back and watch.',
    skills: 'Practice night: one shooter, eight stones, a scored card.',
  };
  const labels = [
    ['MATCH', TITLE_ROWS.mode, modeNotes[menu.mode]],
    ['RAVENS SKIP', TITLE_ROWS.skip, noAI ? '' : `${skip.name}: ${skip.blurb}`],
    ['RAVENS LEVEL', TITLE_ROWS.level, noAI ? '' : `Delivers within about ${(level.weightError * 100).toFixed(1)}% of the called weight.`],
    [skills ? 'DRILL' : 'LENGTH', TITLE_ROWS.length, skills ? DRILLS[menu.drill].blurb : 'Five-rock free guard zone. A tie after the last end plays an extra end.'],
  ];
  for (const [text, y, note] of labels) {
    haloText(ctx, text, 96, y - 10, { size: 12, color: noAI && (text.startsWith('RAVENS')) ? UI.faint : UI.teal, spacing: 2, haloWidth: 0 });
    if (note) haloText(ctx, note, 96 + textWidth(ctx, text, 12, 'bold', 2) + 14, y - 10, { size: 12, weight: 'normal', color: UI.dim, haloWidth: 0 });
  }
  for (const button of titleButtons(menu)) drawButton(ctx, button, hovered(button, mouse));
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
    'Skills challenge: eight stones at a drill, each scored, out of 32.',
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
  ctx.fillStyle = 'rgba(3,6,16,0.72)';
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

/** A skills challenge's card: the drill, the total out of 32, each stone's score and who threw it. */
function drawDrillResult(ctx, state, mouse, time) {
  const drill = state.drill;
  const info = DRILLS[drill.key];
  card(ctx, 250, 118, 780, 524);
  drawLanternCup(ctx, 640, 182, 58, time);
  haloText(ctx, `SKILLS CHALLENGE · ${info.name.toUpperCase()}`, 640, 252, { size: 28, color: UI.gold, align: 'center', family: FONT.serif, haloWidth: 0, spacing: 1.5 });
  haloText(ctx, `${drill.total}`, 628, 322, { size: 58, weight: '800', color: '#fff4d6', align: 'right', haloWidth: 0 });
  haloText(ctx, `/ ${DRILL_MAX}`, 640, 322, { size: 26, weight: 'bold', color: UI.dim, haloWidth: 0 });
  const rating = DRILL_RATINGS.find(([min]) => drill.total >= min)[1];
  haloText(ctx, rating, 640, 356, { size: 17, color: TEAMS[0].text, align: 'center', haloWidth: 0, spacing: 1 });
  const cell = 80;
  const left = 640 - (cell * drill.scores.length) / 2;
  drill.scores.forEach((points, i) => {
    const x = left + i * cell;
    ctx.fillStyle = points > 0 ? `${TEAMS[0].handleDark}cc` : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x + 4, 384, cell - 8, 80, 10);
    ctx.fill();
    ctx.strokeStyle = points > 0 ? TEAMS[0].handle : 'rgba(140,170,230,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    haloText(ctx, `STONE ${i + 1}`, x + cell / 2, 402, { size: 10, color: UI.dim, align: 'center', haloWidth: 0, spacing: 1 });
    haloText(ctx, String(points), x + cell / 2, 436, { size: 28, weight: '800', color: points > 0 ? '#ffffff' : 'rgba(255,255,255,0.35)', align: 'center', haloWidth: 0 });
    haloText(ctx, ROSTERS[0][Math.floor(i / 2)].short, x + cell / 2, 456, { size: 11, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0 });
  });
  haloText(ctx, info.blurb, 640, 506, { size: 14, weight: 'normal', color: UI.dim, align: 'center', haloWidth: 0 });
  for (const button of matchOverButtons(true)) drawButton(ctx, button, hovered(button, mouse));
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
  for (const button of matchOverButtons()) drawButton(ctx, button, hovered(button, mouse));
}
