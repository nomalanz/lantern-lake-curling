// The scoreboard along the top: a wooden club linescore with a column per end, the hammer marked
// beside the team holding last stone, totals in a brass-rimmed cell, and a freshly measured score
// springing onto the board in a glowing cell of the scorer's colour; to the right the end in big
// type, the stone being played, who lies shot right now, a hammer badge in the holder's colours,
// and each team's stones still in the rack.
import { isEndComplete, stonesLeft, throwsPerEnd } from '../core/match-rules.js';
import { PHASE, crewFor, describeLie } from '../game/match-session.js';
import { DRILLS, DRILL_MAX } from '../game/skills-drills.js';
import { TEAMS, RINK } from '../game/team-identity.js';
import { drawAuroraSky } from './rink-surroundings.js';
import { drawStoneIcon } from './stone-sprites.js';
import { FONT, UI, drawHammerIcon, glassPanel, haloText, pill, textWidth } from './ui-kit.js';

const BOARD = { x: 14, y: 9, rowHeight: 30, nameWidth: 146, hammerWidth: 30, totalWidth: 60 };
const INFO_X = 612;
/** Seconds into the measure when the score is posted on the board (the tapes have run by then). */
const SCORE_LANDS = 0.9;

/** Width of one end's column for a match of `columns` ends. */
function columnWidth(columns) {
  return Math.min(46, Math.max(30, 300 / columns));
}

/** Total width of the linescore for a match, at `scale`. */
export function linescoreWidth(match, scale = 1) {
  const columns = Math.max(match.endsPlanned, match.linescore[0].length + (match.finished ? 0 : 1));
  return (BOARD.nameWidth + BOARD.hammerWidth + columnWidth(columns) * columns + BOARD.totalWidth + 12) * scale;
}

function rivet(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  g.addColorStop(0, '#fff0c0');
  g.addColorStop(1, '#8a6a2a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** How big a freshly posted score is drawn `age` seconds after it lands: it springs in and settles. */
function popScale(age) {
  return 1 + 0.6 * Math.exp(-5 * age) * Math.cos(10 * age);
}

/** A glowing cell behind a freshly posted score, in the scoring club's colour. */
function glowCell(ctx, x, y, w, h, team, age, scale) {
  const colors = TEAMS[team];
  const pulse = 0.75 + 0.25 * Math.cos(age * 4);
  ctx.save();
  ctx.shadowColor = colors.handle;
  ctx.shadowBlur = 14 * scale;
  ctx.fillStyle = `${colors.handleDark}e6`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5 * scale);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = colors.handleLight;
  ctx.lineWidth = 1.5 * scale;
  ctx.stroke();
  ctx.restore();
}

/** A score drawn centred at (x, y), scaled about its own centre. */
function drawScoreText(ctx, text, x, y, size, color, grow) {
  ctx.save();
  ctx.translate(x, y - size * 0.35);
  ctx.scale(grow, grow);
  haloText(ctx, text, 0, size * 0.35, { size, weight: '800', color, align: 'center', haloWidth: 0 });
  ctx.restore();
}

/**
 * The linescore board at (x, y); returns its width. `liveEnd` marks the end in play; `pending` is
 * an end result not yet posted, and `popAge` how long ago it landed (negative: not yet), which
 * springs its numbers in and makes their cells glow.
 */
export function drawLinescore(ctx, match, x, y, { liveEnd = true, scale = 1, pending: result = null, popAge = null } = {}) {
  const pending = popAge !== null && popAge < 0 ? null : result;
  const columns = Math.max(match.endsPlanned, match.linescore[0].length + (match.finished ? 0 : 1));
  const col = columnWidth(columns) * scale;
  const nameWidth = BOARD.nameWidth * scale;
  const hammerWidth = BOARD.hammerWidth * scale;
  const totalWidth = BOARD.totalWidth * scale;
  const row = BOARD.rowHeight * scale;
  const header = 22 * scale;
  const width = linescoreWidth(match, scale);
  const height = header + row * 2 + 10 * scale;
  woodBoard(ctx, x, y, width, height, scale);
  ctx.save();

  const left = x + 6 * scale;
  const endsX = left + nameWidth + hammerWidth;
  const totalX = endsX + col * columns;
  const headerY = y + 16 * scale;
  haloText(ctx, RINK.name, left + 10 * scale, headerY, { size: 11 * scale, color: '#f0d28a', family: FONT.sans, haloWidth: 0, spacing: 2 * scale });
  drawHammerIcon(ctx, left + nameWidth + hammerWidth / 2, headerY - 4 * scale, 10 * scale, '#e8c77d');
  const playing = match.finished ? -1 : match.endNumber - 1;
  for (let e = 0; e < columns; e += 1) {
    const cx = endsX + col * e + col / 2;
    if (liveEnd && e === playing) liveColumn(ctx, endsX + col * e, y, col, height, scale);
    else if (e > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(endsX + col * e, y + header, 1, row * 2 + 2 * scale);
    }
    haloText(ctx, e >= match.endsPlanned ? 'X' : String(e + 1), cx, headerY, { size: 12 * scale, color: e >= match.endsPlanned ? '#ff9b8a' : '#f0d28a', align: 'center', haloWidth: 0 });
  }
  totalsCell(ctx, totalX, y, totalWidth, height, scale);

  for (let team = 0; team < 2; team += 1) {
    const top = y + header + row * team + 2 * scale;
    const mid = top + row / 2;
    ctx.fillStyle = team === 0 ? 'rgba(0,0,0,0.26)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(left, top + 1 * scale, totalX - left, row - 2 * scale);
    drawStoneIcon(ctx, left + 14 * scale, mid, 9 * scale, team);
    haloText(ctx, TEAMS[team].name.toUpperCase(), left + 30 * scale, mid + 6.5 * scale, { size: 18 * scale, weight: '800', color: TEAMS[team].text, haloWidth: 0, spacing: 0.5 * scale });
    if (!match.finished && match.hammer === team) drawHammerIcon(ctx, left + nameWidth + hammerWidth / 2, mid + 2 * scale, 17 * scale);
    const popping = popAge !== null && pending && pending.team === team && pending.points > 0;
    const grow = popping ? popScale(popAge) : 1;
    for (let e = 0; e < columns; e += 1) {
      const cx = endsX + col * e + col / 2;
      let points = match.linescore[team][e];
      const fresh = points === undefined && pending && e === playing;
      if (fresh) points = pending.team === team ? pending.points : 0;
      if (points === undefined) continue;
      if (fresh && popping) glowCell(ctx, endsX + col * e + 3 * scale, top + 2 * scale, col - 6 * scale, row - 4 * scale, team, popAge, scale);
      drawScoreText(ctx, String(points), cx, mid + 7 * scale, 20 * scale, points > 0 ? '#ffffff' : 'rgba(255,255,255,0.3)', fresh ? grow : 1);
    }
    const total = match.totals[team] + (pending && pending.team === team ? pending.points : 0);
    if (popping) glowCell(ctx, totalX + 8 * scale, top + 2 * scale, totalWidth - 14 * scale, row - 4 * scale, team, popAge, scale);
    drawScoreText(ctx, String(total), totalX + totalWidth / 2 + 1 * scale, mid + 9 * scale, 25 * scale, '#fff4d6', grow);
  }
  ctx.restore();
  return width;
}

/** The highlighted column of the end (or stone) in play. */
function liveColumn(ctx, x, y, col, height, scale) {
  const live = ctx.createLinearGradient(0, y + 4 * scale, 0, y + height - 4 * scale);
  live.addColorStop(0, 'rgba(246,196,83,0.34)');
  live.addColorStop(1, 'rgba(246,196,83,0.14)');
  ctx.fillStyle = live;
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 4 * scale, col - 3, height - 8 * scale, 4 * scale);
  ctx.fill();
}

/** The totals cell: inset and rimmed in brass, headed TOTAL. */
function totalsCell(ctx, totalX, y, totalWidth, height, scale) {
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.roundRect(totalX + 4 * scale, y + 4 * scale, totalWidth - 6 * scale, height - 8 * scale, 6 * scale);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,90,0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();
  haloText(ctx, 'TOTAL', totalX + totalWidth / 2 + 1 * scale, y + 16 * scale, { size: 10 * scale, color: '#f0d28a', align: 'center', haloWidth: 0, spacing: 1 * scale });
}

/** The club's wooden board: a dark varnished plank with grain, a brass rim and rivets at the corners. */
function woodBoard(ctx, x, y, width, height, scale) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 12 * scale;
  ctx.shadowOffsetY = 3 * scale;
  const wood = ctx.createLinearGradient(0, y, 0, y + height);
  wood.addColorStop(0, '#5a3a24');
  wood.addColorStop(0.45, '#3f2716');
  wood.addColorStop(1, '#2a180c');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 9 * scale);
  ctx.fill();
  ctx.restore();
  ctx.save();
  // Wood grain.
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 9; i += 1) {
    ctx.beginPath();
    const gy = y + (height * i) / 9;
    ctx.moveTo(x + 6, gy);
    ctx.bezierCurveTo(x + width * 0.3, gy - 3, x + width * 0.6, gy + 3, x + width - 6, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,220,170,0.08)';
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 1.5);
  ctx.lineTo(x + width - 10, y + 1.5);
  ctx.stroke();
  ctx.strokeStyle = '#c9a45a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, width - 2, height - 2, 9 * scale);
  ctx.stroke();
  for (const [rx, ry] of [
    [x + 7 * scale, y + 7 * scale],
    [x + width - 7 * scale, y + 7 * scale],
    [x + 7 * scale, y + height - 7 * scale],
    [x + width - 7 * scale, y + height - 7 * scale],
  ]) {
    rivet(ctx, rx, ry, 2.2 * scale);
  }
  ctx.restore();
}

/**
 * The skills challenge card in place of the linescore: a cell per stone (the one in play lit, a
 * freshly scored one glowing), and the running total out of 32.
 */
function drawDrillCard(ctx, state, x, y) {
  const drill = state.drill;
  const cells = 8;
  const col = 38;
  const nameWidth = 176;
  const totalWidth = 74;
  const width = nameWidth + col * cells + totalWidth + 12;
  const height = 22 + 60 + 10;
  woodBoard(ctx, x, y, width, height, 1);
  const left = x + 6;
  const cellsX = left + nameWidth;
  const totalX = cellsX + col * cells;
  const playing = state.phase === PHASE.SETTLE ? drill.scores.length - 1 : drill.scores.length;
  haloText(ctx, 'SKILLS CHALLENGE', left + 10, y + 16, { size: 11, color: '#f0d28a', haloWidth: 0, spacing: 2 });
  haloText(ctx, DRILLS[drill.key].short.toUpperCase(), left + 10, y + 50, { size: 20, weight: '800', color: TEAMS[0].text, haloWidth: 0, spacing: 0.5 });
  haloText(ctx, 'stone by stone', left + 10, y + 72, { size: 12, weight: 'normal', color: '#c8a85a', haloWidth: 0 });
  for (let i = 0; i < cells; i += 1) {
    const cx = cellsX + col * i + col / 2;
    if (i === playing && state.phase !== PHASE.MATCH_OVER) liveColumn(ctx, cellsX + col * i, y, col, height, 1);
    else if (i > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(cellsX + col * i, y + 22, 1, 62);
    }
    haloText(ctx, String(i + 1), cx, y + 16, { size: 12, color: '#f0d28a', align: 'center', haloWidth: 0 });
    const points = drill.scores[i];
    if (points === undefined) continue;
    const fresh = i === drill.scores.length - 1 && state.phase === PHASE.SETTLE;
    if (fresh && points > 0) glowCell(ctx, cellsX + col * i + 3, y + 30, col - 6, 46, 0, state.phaseTime, 1);
    drawScoreText(ctx, String(points), cx, y + 62, 26, points > 0 ? '#ffffff' : 'rgba(255,255,255,0.3)', fresh ? popScale(state.phaseTime) : 1);
  }
  totalsCell(ctx, totalX, y, totalWidth, height, 1);
  drawScoreText(ctx, String(drill.total), totalX + totalWidth / 2 + 1, y + 60, 30, '#fff4d6', 1);
  haloText(ctx, `of ${DRILL_MAX}`, totalX + totalWidth / 2 + 1, y + 80, { size: 11, color: '#c8a85a', align: 'center', haloWidth: 0 });
}

function drawRack(ctx, match, team, x, y) {
  haloText(ctx, TEAMS[team].name.toUpperCase(), x, y + 4, { size: 11, color: TEAMS[team].text, spacing: 1.2 });
  const left = stonesLeft(match, team);
  for (let i = 0; i < match.stonesPerTeam; i += 1) drawStoneIcon(ctx, x + 66 + i * 14, y, 5.5, team, i < left);
}

/** The hammer badge: icon and holder on a pill tinted in the holder's colours, right-aligned at `right`. */
function drawHammerBadge(ctx, team, right, y) {
  const colors = TEAMS[team];
  const name = colors.name.toUpperCase();
  const nameWidth = textWidth(ctx, name, 16, '800', 1);
  const labelWidth = textWidth(ctx, 'HAMMER', 11, 'bold', 1.5);
  const w = 16 + 24 + labelWidth + 10 + nameWidth + 16;
  const h = 32;
  const x = right - w;
  const fill = ctx.createLinearGradient(x, 0, right, 0);
  fill.addColorStop(0, 'rgba(10,18,40,0.9)');
  fill.addColorStop(1, `${colors.handleDark}cc`);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = colors.handle;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawHammerIcon(ctx, x + 22, y + 2, 17);
  haloText(ctx, 'HAMMER', x + 40, y + 4, { size: 11, color: '#c9d3ea', haloWidth: 0, spacing: 1.5 });
  haloText(ctx, name, x + 40 + labelWidth + 10, y + 6, { size: 16, weight: '800', color: colors.text, haloWidth: 2, spacing: 1 });
}

/**
 * The whole top bar, on a strip of aurora-lit night sky: linescore on the left; the end in big
 * type with who lies shot beside it, and the hammer on the right; the stone count, racks and the
 * minimap quieter underneath.
 */
export function drawScoreboard(ctx, state, time = 0) {
  const match = state.match;
  glassPanel(ctx, 0, 0, 1280, 112, 'bottom');
  drawAuroraSky(ctx, 0, 0, 1280, 106, time);
  if (state.drill) {
    drawDrillCard(ctx, state, BOARD.x, BOARD.y);
    const played = state.drill.scores.length;
    const n = Math.min(8, played + (state.phase === PHASE.SETTLE || state.phase === PHASE.MATCH_OVER ? 0 : 1));
    const label = state.phase === PHASE.MATCH_OVER ? 'CARD COMPLETE' : `STONE ${n}`;
    haloText(ctx, label, INFO_X, 40, { size: 30, weight: '800', color: UI.gold, spacing: 1 });
    let cursor = INFO_X + textWidth(ctx, label, 30, '800', 1) + 7;
    if (state.phase !== PHASE.MATCH_OVER) {
      haloText(ctx, 'OF 8', cursor, 40, { size: 15, weight: 'bold', color: '#c8a85a', spacing: 1 });
      cursor += textWidth(ctx, 'OF 8', 15, 'bold', 1) + 14;
      const stone = match.stones.filter((s) => s.team === 0)[n - 1];
      const crew = crewFor(state, stone);
      pill(ctx, `${crew.thrower.name.toUpperCase()} · ${crew.position.toUpperCase()}`, cursor, 30, { size: 14, weight: '800', color: TEAMS[0].text, fill: `${TEAMS[0].handleDark}e0`, border: TEAMS[0].handle, align: 'left', spacing: 1, height: 26 });
    }
    drawRack(ctx, match, 0, INFO_X, 67);
    haloText(ctx, DRILLS[state.drill.key].rule, INFO_X, 95, { size: 12, weight: 'bold', color: '#c9d3ea', haloWidth: 2, spacing: 0.5 });
    return;
  }
  drawLinescore(ctx, match, BOARD.x, BOARD.y, { pending: state.endResult, popAge: state.endResult ? state.phaseTime - SCORE_LANDS : null });

  const extra = match.endNumber > match.endsPlanned;
  let cursor = INFO_X;
  if (match.finished) {
    haloText(ctx, 'FINAL', cursor, 40, { size: 30, weight: '800', color: UI.gold, spacing: 2 });
  } else if (extra) {
    haloText(ctx, 'EXTRA END', cursor, 40, { size: 26, weight: '800', color: UI.gold, spacing: 1 });
    cursor += textWidth(ctx, 'EXTRA END', 26, '800', 1) + 14;
  } else {
    const endLabel = `END ${match.endNumber}`;
    haloText(ctx, endLabel, cursor, 40, { size: 30, weight: '800', color: UI.gold, spacing: 1 });
    cursor += textWidth(ctx, endLabel, 30, '800', 1) + 7;
    haloText(ctx, `OF ${match.endsPlanned}`, cursor, 40, { size: 15, weight: 'bold', color: '#c8a85a', spacing: 1 });
    cursor += textWidth(ctx, `OF ${match.endsPlanned}`, 15, 'bold', 1) + 14;
  }
  if (!match.finished) {
    const lie = describeLie(match.stones);
    if (lie.team >= 0) {
      const text = lie.points === 1 ? `${TEAMS[lie.team].name.toUpperCase()} SHOT` : `${TEAMS[lie.team].name.toUpperCase()} LIE ${lie.points}`;
      cursor += pill(ctx, text, cursor, 30, { size: 14, weight: '800', color: TEAMS[lie.team].text, fill: `${TEAMS[lie.team].handleDark}e0`, border: TEAMS[lie.team].handle, align: 'left', spacing: 1, height: 26 }) + 12;
    }
    // The stone count is quiet text: the racks below show the same thing stone by stone.
    const thrown = Math.min(match.throwIndex + (isEndComplete(match) ? 0 : 1), throwsPerEnd(match));
    haloText(ctx, `STONE ${thrown}/${throwsPerEnd(match)}`, cursor, 35, { size: 12, weight: 'bold', color: '#9fb0d6', haloWidth: 2, spacing: 1.5 });
    drawHammerBadge(ctx, match.hammer, 1264, 28);
  }
  drawRack(ctx, match, 0, INFO_X, 67);
  drawRack(ctx, match, 1, INFO_X, 91);
}
