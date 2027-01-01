// Shared pieces of the interface look: the fonts, the dark-glass panels with their aurora edge,
// cards, pills, keycaps, buttons, and the small icons (the hammer, the turn arrows, the club
// lantern) the HUD and menus reuse. One palette for the whole of Lantern Lake: midnight indigo,
// lantern amber, aurora teal and violet.

export const FONT = Object.freeze({
  sans: '"Segoe UI", "Noto Sans", "Trebuchet MS", "Liberation Sans", "DejaVu Sans", sans-serif',
  serif: '"Noto Serif Display", Georgia, "DejaVu Serif", "Liberation Serif", serif',
});

export const UI = Object.freeze({
  gold: '#f6c453',
  amber: '#ffb347',
  ink: '#0a1226',
  text: '#eef3fd',
  dim: '#9aa8c7',
  faint: '#6f7ea3',
  teal: '#7fe8d0',
  aurora: ['#3dffb0', '#2fd0e0', '#9b6bff'],
});

export function font(size, weight = 'bold', family = FONT.sans) {
  return `${weight} ${size}px ${family}`;
}

/** Text with a dark halo so it reads over ice or sky. `spacing` tracks the letters out (px). */
export function haloText(ctx, text, x, y, { size = 14, weight = 'bold', color = UI.text, align = 'left', family = FONT.sans, halo = 'rgba(5,10,24,0.85)', haloWidth = 3, spacing = 0 } = {}) {
  ctx.font = font(size, weight, family);
  ctx.textAlign = align;
  ctx.letterSpacing = `${spacing}px`;
  if (haloWidth > 0) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = haloWidth;
    ctx.strokeStyle = halo;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

/** Width of `text` at a size and weight, with optional letter tracking. */
export function textWidth(ctx, text, size, weight = 'bold', spacing = 0, family = FONT.sans) {
  ctx.font = font(size, weight, family);
  ctx.letterSpacing = `${spacing}px`;
  const width = ctx.measureText(text).width;
  ctx.letterSpacing = '0px';
  return width;
}

/** A strip of dark glass with a thin aurora edge on `edge` ('top' or 'bottom'). */
export function glassPanel(ctx, x, y, w, h, edge) {
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, 'rgba(7,13,32,0.96)');
  fill.addColorStop(1, 'rgba(10,19,44,0.92)');
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  // A faint lift of light along the inner side so the strip reads as glass, not a hole.
  const lift = ctx.createLinearGradient(0, edge === 'bottom' ? y + h : y, 0, edge === 'bottom' ? y + h - 26 : y + 26);
  lift.addColorStop(0, 'rgba(120,160,255,0.08)');
  lift.addColorStop(1, 'rgba(120,160,255,0)');
  ctx.fillStyle = lift;
  ctx.fillRect(x, edge === 'bottom' ? y + h - 26 : y, w, 26);
  const line = ctx.createLinearGradient(x, 0, x + w, 0);
  line.addColorStop(0, UI.aurora[0]);
  line.addColorStop(0.5, UI.aurora[1]);
  line.addColorStop(1, UI.aurora[2]);
  ctx.fillStyle = line;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(x, edge === 'bottom' ? y + h - 2 : y, w, 2);
  ctx.globalAlpha = 0.25;
  ctx.fillRect(x, edge === 'bottom' ? y + h - 6 : y + 2, w, 4);
  ctx.globalAlpha = 1;
}

/** A floating card with rounded corners, a soft drop shadow and a fine amber rim. */
export function card(ctx, x, y, w, h, { radius = 18, rim = 'rgba(246,196,83,0.6)' } = {}) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 8;
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, 'rgba(18,30,66,0.97)');
  fill.addColorStop(1, 'rgba(8,14,34,0.97)');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  const glow = ctx.createRadialGradient(x + w / 2, y - h * 0.2, 10, x + w / 2, y, Math.max(w, h) * 0.7);
  glow.addColorStop(0, 'rgba(61,255,176,0.10)');
  glow.addColorStop(1, 'rgba(61,255,176,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5, radius);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, radius - 3);
  ctx.stroke();
}

/** A rounded label chip: `fill` background, `color` text, centred on (x, y) unless align says otherwise. Returns its width. */
export function pill(ctx, text, x, y, { size = 12, color = UI.text, fill = 'rgba(8,14,32,0.86)', border = null, align = 'center', padX = 9, height = null, spacing = 0.5, weight = 'bold' } = {}) {
  const w = textWidth(ctx, text, size, weight, spacing) + padX * 2;
  const h = height ?? size + 10;
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(left, y - h / 2, w, h, h / 2);
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  haloText(ctx, text, left + w / 2, y + size * 0.36, { size, color, align: 'center', haloWidth: 0, spacing, weight });
  return w;
}

/** A keyboard key (or mouse control) drawn as a small raised cap. Returns its width. */
export function keycap(ctx, label, x, y, { size = 12, minWidth = 26 } = {}) {
  const w = Math.max(minWidth, textWidth(ctx, label, size) + 14);
  const h = size + 12;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y - h / 2 + 2, w, h, 6);
  ctx.fill();
  const face = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  face.addColorStop(0, '#2c3a66');
  face.addColorStop(1, '#1a2448');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(x, y - h / 2, w, h - 2, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  haloText(ctx, label, x + w / 2, y + size * 0.3, { size, color: '#f2f5ff', align: 'center', haloWidth: 0 });
  return w;
}

/** A thin ornamental rule with a diamond in the middle, for card headings. */
export function ornamentRule(ctx, cx, y, halfWidth, color = 'rgba(246,196,83,0.7)') {
  ctx.save();
  const fade = (from, to) => {
    const g = ctx.createLinearGradient(from, 0, to, 0);
    g.addColorStop(0, 'rgba(246,196,83,0)');
    g.addColorStop(1, color);
    return g;
  };
  ctx.fillStyle = fade(cx - halfWidth, cx - 10);
  ctx.fillRect(cx - halfWidth, y - 0.75, halfWidth - 10, 1.5);
  ctx.fillStyle = fade(cx + halfWidth, cx + 10);
  ctx.fillRect(cx + 10, y - 0.75, halfWidth - 10, 1.5);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, y - 5);
  ctx.lineTo(cx + 5, y);
  ctx.lineTo(cx, y + 5);
  ctx.lineTo(cx - 5, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawButton(ctx, button, hovered) {
  const { x, y, w, h } = button;
  ctx.save();
  let fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, 'rgba(30,48,98,0.92)');
  fill.addColorStop(1, 'rgba(16,28,62,0.92)');
  let border = 'rgba(140,170,230,0.38)';
  let color = UI.text;
  if (button.selected) {
    fill = ctx.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, 'rgba(246,196,83,0.30)');
    fill.addColorStop(1, 'rgba(246,196,83,0.12)');
    border = UI.gold;
    color = '#ffe08a';
  }
  if (button.primary) {
    fill = ctx.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, '#ffdc78');
    fill.addColorStop(0.55, '#f5b23e');
    fill.addColorStop(1, '#d98a22');
    border = '#fff0c2';
    color = '#2a1704';
  }
  if (button.disabled) {
    fill = 'rgba(20,30,55,0.5)';
    border = 'rgba(120,140,180,0.15)';
    color = 'rgba(150,165,200,0.4)';
  }
  if (!button.disabled && (hovered || button.primary)) {
    ctx.shadowColor = button.primary ? 'rgba(255,190,80,0.55)' : 'rgba(255,214,110,0.6)';
    ctx.shadowBlur = hovered ? 22 : 14;
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = border;
  ctx.lineWidth = hovered && !button.disabled ? 2 : 1.5;
  ctx.stroke();
  // Glassy top highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h * 0.42, 8);
  ctx.fill();
  const dot = button.selected && !button.primary;
  if (dot) {
    ctx.fillStyle = UI.gold;
    ctx.beginPath();
    ctx.arc(x + 9.5, y + h / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const spacing = button.primary ? 2 : 0.3;
  // A long label steps its type down rather than run under the selection dot or the edge.
  let size = button.size ?? (button.primary ? 20 : 15);
  const room = w - (dot ? 24 : 16);
  while (size > 10 && textWidth(ctx, button.label, size, 'bold', spacing) > room) size -= 1;
  const labelY = button.labelY !== undefined ? y + button.labelY : y + h / 2 + size / 3;
  haloText(ctx, button.label, x + w / 2 + (dot ? 4 : 0), labelY, { size, color, align: 'center', haloWidth: 0, spacing });
  ctx.restore();
}

/** A five-pointed star centred at (cx, cy): glowing gold when filled, crisp outline when empty. */
export function drawStar(ctx, cx, cy, r, filled, { color = UI.gold, emptyColor = 'rgba(155,178,224,0.42)' } = {}) {
  const inner = r * 0.44;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : inner;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    ctx.shadowColor = 'rgba(255,205,90,0.65)';
    ctx.shadowBlur = r * 0.9;
    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#fff2b8');
    g.addColorStop(0.55, color);
    g.addColorStop(1, '#cf881c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,244,196,0.75)';
    ctx.lineWidth = Math.max(0.8, r * 0.08);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(12,20,44,0.55)';
    ctx.fill();
    ctx.strokeStyle = emptyColor;
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

/** The hammer: last stone of the end. */
export function drawHammerIcon(ctx, x, y, size, color = UI.gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#7a5532';
  ctx.beginPath();
  ctx.roundRect(-size * 0.09, -size * 0.12, size * 0.18, size * 0.98, size * 0.06);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-size * 0.52, -size * 0.43, size * 1.04, size * 0.4, size * 0.09);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-size * 0.5, -size * 0.47, size, size * 0.38, size * 0.08);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-size * 0.42, -size * 0.43, size * 0.84, size * 0.08);
  ctx.restore();
}

/** A circular arrow showing the stone's turn: clockwise for spin 1, counter-clockwise for -1. */
export function drawTurnIcon(ctx, x, y, r, spin, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const start = spin > 0 ? -Math.PI * 0.9 : -Math.PI * 0.1;
  const end = spin > 0 ? Math.PI * 0.45 : -Math.PI * 1.45;
  ctx.beginPath();
  ctx.arc(x, y, r, start, end, spin < 0);
  ctx.stroke();
  const tipX = x + Math.cos(end) * r;
  const tipY = y + Math.sin(end) * r;
  const tangent = end + (spin > 0 ? Math.PI / 2 : -Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(tipX + Math.cos(tangent) * 7, tipY + Math.sin(tangent) * 7);
  ctx.lineTo(tipX + Math.cos(tangent + 2.4) * 7, tipY + Math.sin(tangent + 2.4) * 7);
  ctx.lineTo(tipX + Math.cos(tangent - 2.4) * 7, tipY + Math.sin(tangent - 2.4) * 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The club lantern, Lantern Lake's mark: an iron-capped lantern with a warm flame, `size` px tall. */
export function drawLanternGlyph(ctx, x, y, size, { glow = 1, iron = '#1c2340' } = {}) {
  const s = size / 60;
  ctx.save();
  ctx.translate(x, y);
  if (glow > 0) {
    const halo = ctx.createRadialGradient(0, 2 * s, 2 * s, 0, 2 * s, 46 * s);
    halo.addColorStop(0, `rgba(255,200,110,${0.55 * glow})`);
    halo.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 2 * s, 46 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = iron;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.arc(0, -26 * s, 6 * s, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = iron;
  ctx.beginPath();
  ctx.roundRect(-14 * s, -22 * s, 28 * s, 7 * s, 2 * s);
  ctx.fill();
  const glass = ctx.createLinearGradient(-12 * s, 0, 12 * s, 0);
  glass.addColorStop(0, '#f39a2e');
  glass.addColorStop(0.5, '#ffd27a');
  glass.addColorStop(1, '#e8852a');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.roundRect(-11 * s, -15 * s, 22 * s, 30 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = '#fff6d6';
  ctx.beginPath();
  ctx.ellipse(0, 1 * s, 4 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = iron;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  for (const bar of [-7, 7]) {
    ctx.moveTo(bar * s, -15 * s);
    ctx.lineTo(bar * s, 15 * s);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = iron;
  ctx.beginPath();
  ctx.roundRect(-13 * s, 15 * s, 26 * s, 6 * s, 2 * s);
  ctx.fill();
  ctx.restore();
}
