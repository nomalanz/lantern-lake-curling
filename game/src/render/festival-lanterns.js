// The lantern festival over the sheet: strings of paper lanterns slung in scallops across the top
// of the view, glowing in festival red, amber and aurora violet, each one swaying a little on its
// cord with its light falling on the ice below. Drawn at screen size, over the ice and under the
// HUD, so the whole match is framed as a night out on the lake.
import { SCREEN, VIEW } from '../game/rink-camera.js';

const SPAN = 256;
const SAG = 16;
const ROPE_Y = VIEW.top - 2;
const PAPERS = [
  { body: '#ff5a4a', deep: '#a3161f', glow: '255,96,70' },
  { body: '#ffc14d', deep: '#b0620e', glow: '255,190,90' },
  { body: '#b07bff', deep: '#4d1fa8', glow: '176,123,255' },
  { body: '#ff8a3d', deep: '#a8400c', glow: '255,150,70' },
];

/** Height of the scalloped cord at screen x: it dips between the pegs. */
function ropeY(x) {
  const t = (((x % SPAN) + SPAN) % SPAN) / SPAN;
  return ROPE_Y + Math.sin(t * Math.PI) * SAG;
}

/** One paper lantern hanging from (x, y): a ribbed, glowing globe with dark caps and a tassel. */
function drawPaperLantern(ctx, x, y, paper, sway, flicker, size) {
  const w = 11 * size;
  const h = 14 * size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  // Cord and its light on the ice below.
  ctx.strokeStyle = 'rgba(20,14,10,0.9)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 6 * size);
  ctx.stroke();
  const cy = 6 * size + h;
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(0, cy, 2, 0, cy, w * 3.2);
  glow.addColorStop(0, `rgba(${paper.glow},${0.55 * flicker})`);
  glow.addColorStop(0.4, `rgba(${paper.glow},${0.18 * flicker})`);
  glow.addColorStop(1, `rgba(${paper.glow},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, cy, w * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // The paper globe, lit from within.
  const body = ctx.createRadialGradient(-w * 0.25, cy - h * 0.2, 1, 0, cy, w * 1.1);
  body.addColorStop(0, '#fff3cf');
  body.addColorStop(0.35, paper.body);
  body.addColorStop(1, paper.deep);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, cy, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bamboo ribs.
  ctx.strokeStyle = 'rgba(80,20,10,0.35)';
  ctx.lineWidth = 0.9;
  for (const k of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(0, cy, w * Math.abs(k) + 0.01, h, 0, -Math.PI / 2, Math.PI / 2, k < 0);
    ctx.stroke();
  }
  for (const k of [-0.5, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(-w * Math.sqrt(1 - k * k), cy + h * k);
    ctx.lineTo(w * Math.sqrt(1 - k * k), cy + h * k);
    ctx.stroke();
  }
  // Caps and tassel.
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.roundRect(-w * 0.55, cy - h - 2.5, w * 1.1, 4, 1.5);
  ctx.roundRect(-w * 0.5, cy + h - 1.5, w, 4, 1.5);
  ctx.fill();
  ctx.strokeStyle = paper.body;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, cy + h + 2);
  ctx.lineTo(Math.sin(sway * 3) * 1.5, cy + h + 9 * size);
  ctx.stroke();
  ctx.restore();
}

/**
 * The festival strings across the top of the view, the cords and every lantern on them. `dim`
 * (0 to 1) turns them down so the play stays the brightest thing on screen (the house close-up).
 */
export function drawFestivalLanterns(ctx, time, dim = 0) {
  ctx.save();
  ctx.globalAlpha = 1 - 0.35 * dim;
  ctx.strokeStyle = 'rgba(16,12,10,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = -10; x <= SCREEN.width + 10; x += 8) {
    if (x === -10) ctx.moveTo(x, ropeY(x));
    else ctx.lineTo(x, ropeY(x));
  }
  ctx.stroke();
  // Pegs where the cord is tied off.
  ctx.fillStyle = '#2a1d14';
  for (let x = 0; x <= SCREEN.width; x += SPAN) {
    ctx.beginPath();
    ctx.arc(x, ROPE_Y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  let i = 0;
  for (let x = SPAN / 8; x < SCREEN.width; x += SPAN / 4) {
    const paper = PAPERS[i % PAPERS.length];
    const sway = Math.sin(time * 1.3 + i * 1.7) * 0.07;
    const flicker = 0.85 + 0.15 * Math.sin(time * 6 + i * 2.3);
    const size = i % 2 === 0 ? 1.15 : 0.9;
    drawPaperLantern(ctx, x, ropeY(x), paper, sway, flicker, size);
    i += 1;
  }
  ctx.restore();
}
