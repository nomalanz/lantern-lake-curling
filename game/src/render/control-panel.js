// The panel along the bottom: whose shot it is and what is called, the weight gauge with its
// named zones (guard, draw, tap, control, normal, peel) and the called zone lit, the turn, and the
// keys. While a stone runs it becomes the sweep meter, with the stone's speed, who is on the
// brooms, and a legend for the WHOA and HURRY marks on the ice.
import { nextStoneFor, stonesLeft } from '../core/match-rules.js';
import { WEIGHT_MAX, WEIGHT_ZONES, describeWeight } from '../core/weight-scale.js';
import { PHASE, crewFor, currentAim, isHumanTurn, thrower } from '../game/match-session.js';
import { TEAMS } from '../game/team-identity.js';
import { UI, drawTurnIcon, glassPanel, haloText, keycap, pill, textWidth } from './ui-kit.js';

const GAUGE = { x: 372, y: 679, w: 500, h: 16 };
const ZONE_COLORS = { short: ['#5a6684', '#3e4760'], guard: ['#2cc4a8', '#14806d'], draw: ['#4f74e8', '#2a45a8'], tap: ['#9a72f0', '#6440b8'], hit: ['#f0a33a', '#b86e14'], peel: ['#ec5068', '#a8203a'] };
const KEY_HINTS = [
  ['Mouse', 'broom'],
  ['Wheel · W S', 'weight'],
  ['Right-click · Q E', 'turn'],
  ['Click · Space', 'throw'],
  ['Z', 'close-up'],
  ['H', 'help'],
  ['P', 'pause'],
];

function drawWeightGauge(ctx, weight) {
  const { x, y, w, h } = GAUGE;
  const called = describeWeight(weight).zone;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 3, w + 6, h + 6, (h + 6) / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,180,240,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.clip();
  WEIGHT_ZONES.forEach((zone, i) => {
    const from = x + (zone.from / WEIGHT_MAX) * w;
    const to = x + ((WEIGHT_ZONES[i + 1]?.from ?? WEIGHT_MAX) / WEIGHT_MAX) * w;
    const [light, dark] = ZONE_COLORS[zone.kind];
    const fill = ctx.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, light);
    fill.addColorStop(1, dark);
    ctx.fillStyle = fill;
    ctx.globalAlpha = zone.name === called ? 1 : 0.5;
    ctx.fillRect(from, y, to - from - 1.5, h);
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y + 1, w, h * 0.35);
  ctx.restore();
  WEIGHT_ZONES.forEach((zone, i) => {
    const from = x + (zone.from / WEIGHT_MAX) * w;
    const to = x + ((WEIGHT_ZONES[i + 1]?.from ?? WEIGHT_MAX) / WEIGHT_MAX) * w;
    const lit = zone.name === called;
    haloText(ctx, zone.name.toUpperCase(), (from + to) / 2, y - 7, { size: lit ? 11 : 10, align: 'center', color: lit ? '#ffffff' : '#8f9cbd', haloWidth: 2, spacing: 0.8 });
  });
  const mx = x + (weight / WEIGHT_MAX) * w;
  ctx.shadowColor = 'rgba(255,255,255,0.7)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(8,14,34,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(mx - 3, y - 5, 6, h + 10, 3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx - 6, y + h + 13);
  ctx.lineTo(mx + 6, y + h + 13);
  ctx.lineTo(mx, y + h + 6);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

function drawTurn(ctx, spin, team, x) {
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.arc(x + 20, 682, 19, 0, Math.PI * 2);
  ctx.fill();
  drawTurnIcon(ctx, x + 20, 682, 12, spin, TEAMS[team].text);
  haloText(ctx, spin > 0 ? 'CLOCKWISE' : 'COUNTER-CLOCKWISE', x + 48, 678, { size: 14, weight: '800', color: UI.text, spacing: 0.8 });
  haloText(ctx, spin > 0 ? 'turns right, curls down the sheet' : 'turns left, curls up the sheet', x + 48, 696, { size: 11, weight: 'normal', color: UI.dim });
}

/** The keys, each name bright and its job dim, in one centred line along the bottom edge. */
function drawKeyHints(ctx, y) {
  const parts = KEY_HINTS.map(([key, job]) => ({ key, job, kw: textWidth(ctx, key, 11, 'bold'), jw: textWidth(ctx, job, 11, 'normal') }));
  const gap = 18;
  const total = parts.reduce((sum, p) => sum + p.kw + 5 + p.jw, 0) + gap * (parts.length - 1);
  let x = 640 - total / 2;
  for (const p of parts) {
    haloText(ctx, p.key, x, y, { size: 11, color: '#c6d2ee', haloWidth: 0 });
    haloText(ctx, p.job, x + p.kw + 5, y, { size: 11, weight: 'normal', color: '#7584a8', haloWidth: 0 });
    x += p.kw + 5 + p.jw + gap;
  }
}

function drawAimPanel(ctx, state) {
  const team = thrower(state);
  const aim = currentAim(state);
  const human = isHumanTurn(state);
  const colors = TEAMS[team];
  const stoneNumber = state.match.stonesPerTeam - stonesLeft(state.match, team) + 1;
  // Who is in the hack by the rotation, their club and position, and whose turn it is.
  const crew = crewFor(state, nextStoneFor(state.match, team));
  const name = crew.thrower.name.toUpperCase();
  haloText(ctx, name, 16, 676, { size: 18, weight: '800', color: colors.text, spacing: 0.8 });
  let role = `${colors.name} ${crew.position.toLowerCase()}`;
  if (state.mode === 'duo') role += team === 0 ? ' · player 1' : ' · player 2';
  else if (human) role += ' · your shot';
  haloText(ctx, role, 16 + textWidth(ctx, name, 18, '800', 0.8) + 10, 676, { size: 13, weight: 'bold', color: UI.dim, haloWidth: 2 });
  // The call is on the plate and the lie in the top bar; this line says which stone and what to do.
  let status = `Stone ${stoneNumber} of ${state.match.stonesPerTeam} · ${human ? 'T asks your skip for a call' : 'the broom is set'}`;
  if (state.hintJob || (!human && !state.plan)) status = 'The skip is reading the ice...';
  haloText(ctx, status, 16, 698, { size: 13, weight: 'normal', color: UI.text });

  drawWeightGauge(ctx, aim.weight);
  const weight = describeWeight(aim.weight);
  haloText(ctx, weight.zone.toUpperCase(), GAUGE.x + GAUGE.w + 18, 680, { size: 17, weight: '800', color: UI.gold, spacing: 1.2 });
  haloText(ctx, weight.detail, GAUGE.x + GAUGE.w + 18, 698, { size: 13, color: UI.text });
  drawTurn(ctx, aim.spin, team, 1030);
  if (human) drawKeyHints(ctx, 715);
}

function drawRunPanel(ctx, state) {
  const stone = state.active;
  const team = stone.team;
  const colors = TEAMS[team];
  const human = state.humans[team];
  const crew = crewFor(state, stone);
  const heading = state.phase === PHASE.DELIVER ? `${crew.thrower.short} delivering` : `${crew.sweepers[0].short} & ${crew.sweepers[1].short} sweeping`;
  haloText(ctx, heading.toUpperCase(), 16, 676, { size: 18, weight: '800', color: colors.text, spacing: 0.8 });
  const speed = Math.hypot(stone.vx, stone.vy);
  haloText(ctx, state.phase === PHASE.DELIVER ? 'Out of the hack...' : `Stone speed ${speed.toFixed(2)} m/s${state.fastForward ? ' · fast-forward' : ''}`, 16, 698, { size: 13, weight: 'normal', color: UI.text });
  const x = GAUGE.x;
  const hard = state.sweepLevel > 0.4;
  haloText(ctx, 'SWEEP', x, 684, { size: 14, weight: '800', color: hard ? UI.gold : UI.dim, spacing: 1.5 });
  const bx = x + 68;
  const bw = 300;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(bx - 3, 668, bw + 6, 22, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,180,240,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (state.sweepLevel > 0.01) {
    if (hard) {
      ctx.shadowColor = 'rgba(255,214,110,0.7)';
      ctx.shadowBlur = 14;
    }
    const bar = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    bar.addColorStop(0, '#2fd0e0');
    bar.addColorStop(0.6, '#8fe6a8');
    bar.addColorStop(1, '#f6c453');
    ctx.fillStyle = bar;
    ctx.beginPath();
    ctx.roundRect(bx, 671, bw * state.sweepLevel, 16, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Brush strokes racing along the bar while the brooms are down.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    const shift = (state.clock * 140) % 24;
    for (let sx = bx - 24 + shift; sx < bx + bw; sx += 24) {
      ctx.beginPath();
      ctx.moveTo(sx, 687);
      ctx.lineTo(sx + 8, 671);
      ctx.lineTo(sx + 14, 671);
      ctx.lineTo(sx + 6, 687);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  const prompt = human ? (hard ? 'HURRY HARD! release to stop' : 'Hold SPACE or LEFT MOUSE to sweep') : hard ? `${colors.name} sweeping hard` : `${colors.name} holding the brooms`;
  haloText(ctx, prompt, bx + bw + 16, 684, { size: 14, weight: hard || human ? '800' : 'bold', color: human ? UI.gold : UI.text });
  // One quiet line under the meter: what the marks on the ice mean, and fast-forward.
  if (state.phase === PHASE.RUN) {
    let lx = bx;
    lx += pill(ctx, 'WHOA', lx, 707, { size: 10, color: '#bfe6ff', fill: 'rgba(8,14,34,0.9)', border: 'rgba(168,220,255,0.55)', align: 'left', spacing: 1, padX: 7, height: 17 }) + 6;
    haloText(ctx, 'left alone', lx, 711, { size: 11, weight: 'normal', color: UI.dim, haloWidth: 0 });
    lx += textWidth(ctx, 'left alone', 11, 'normal') + 14;
    lx += pill(ctx, 'HURRY', lx, 707, { size: 10, color: colors.text, fill: 'rgba(8,14,34,0.9)', border: `${colors.handle}99`, align: 'left', spacing: 1, padX: 7, height: 17 }) + 6;
    haloText(ctx, 'swept all the way', lx, 711, { size: 11, weight: 'normal', color: UI.dim, haloWidth: 0 });
  }
  const fw = textWidth(ctx, 'fast-forward', 11, 'normal');
  haloText(ctx, 'fast-forward', 1264 - fw, 711, { size: 11, weight: 'normal', color: UI.dim, haloWidth: 0 });
  keycap(ctx, 'F', 1264 - fw - 6 - 26, 707, { size: 10, minWidth: 22 });
}

function drawSettledPanel(ctx, state) {
  let lie = state.lie ?? { team: -1, text: '' };
  if (state.drill) {
    // In a drill the card is what counts: the stone just scored and the running total.
    const scores = state.drill.scores;
    lie = { team: 0, text: scores.length ? `Stone ${scores.length}: ${scores[scores.length - 1]} · total ${state.drill.total}` : '' };
  }
  haloText(ctx, state.phase === PHASE.END_REVIEW ? `END ${state.match.endNumber} COMPLETE` : 'STONES AT REST', 16, 676, { size: 18, weight: '800', color: UI.gold, spacing: 1 });
  haloText(ctx, lie.text, 16, 698, { size: 14, color: lie.team >= 0 ? TEAMS[lie.team].text : UI.text });
  const label = 'to continue';
  const lw = textWidth(ctx, label, 13, 'normal');
  haloText(ctx, label, 1264 - lw, 688, { size: 13, weight: 'normal', color: UI.dim });
  const kw = textWidth(ctx, 'Space', 12, 'bold') + 14;
  keycap(ctx, 'Space', 1264 - lw - 8 - kw, 683, { size: 12 });
  const ow = textWidth(ctx, 'Click or', 13, 'normal');
  haloText(ctx, 'Click or', 1264 - lw - 8 - kw - 8 - ow, 688, { size: 13, weight: 'normal', color: UI.dim });
}

export function drawControlPanel(ctx, state) {
  glassPanel(ctx, 0, 646, 1280, 74, 'top');
  switch (state.phase) {
    case PHASE.AIM:
      drawAimPanel(ctx, state);
      break;
    case PHASE.DELIVER:
    case PHASE.RUN:
      drawRunPanel(ctx, state);
      break;
    case PHASE.TOSS:
      haloText(ctx, 'The coin is in the air...', 16, 690, { size: 16, color: UI.text });
      break;
    default:
      drawSettledPanel(ctx, state);
  }
}
