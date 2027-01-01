// Short-lived marks and particles on the ice, in world metres: the scratchy brush marks a
// sweeper's pad leaves, frost thrown up by the brushes, chips and a ring of light where two stones
// crack together, a puff of snow where the thrower lets go, and a ripple where a stone comes to rest.
import { TILT_COS, projectPoint, traceWorldCircle, worldToScreen } from '../game/rink-camera.js';

const MARK_LIFE = 9;
const MAX_MARKS = 2400;
const MAX_PARTICLES = 700;

export function createIceEffects() {
  return { marks: [], particles: [], flashes: [], ripples: [], lastPads: null, seed: 1 };
}

const RIPPLE_LIFE = 0.9;

/** A stone has just come to rest at (x, y): a soft ring spreads out on the ice around it. */
export function rippleSettle(effects, x, y) {
  effects.ripples.push({ x, y, age: 0 });
}

function rand(effects) {
  effects.seed = (effects.seed * 16807) % 2147483647;
  return effects.seed / 2147483647;
}

export function clearIceEffects(effects) {
  effects.marks.length = 0;
  effects.particles.length = 0;
  effects.flashes.length = 0;
  effects.ripples.length = 0;
  effects.lastPads = null;
}

/** Brush pads moved from where they were last frame: scratch the ice between and throw a little frost. */
export function brushTheIce(effects, pads, intensity, stoneVelocity) {
  if (effects.lastPads && intensity > 0.1) {
    pads.forEach((pad, i) => {
      const last = effects.lastPads[i];
      if (!last) return;
      effects.marks.push({ x1: last.x, y1: last.y, x2: pad.x, y2: pad.y, age: 0, strength: intensity });
      for (let k = 0; k < 3; k += 1) {
        if (effects.particles.length >= MAX_PARTICLES) break;
        effects.particles.push({
          x: pad.x + (rand(effects) - 0.5) * 0.12,
          y: pad.y + (rand(effects) - 0.5) * 0.12,
          vx: stoneVelocity.vx * 0.7 + (rand(effects) - 0.5) * 0.6,
          vy: stoneVelocity.vy * 0.7 + (rand(effects) - 0.5) * 0.9,
          life: 0.5 + rand(effects) * 0.5,
          age: 0,
          size: 0.8 + rand(effects) * 1.9,
          color: rand(effects) < 0.5 ? '#ffffff' : '#bff1ff',
        });
      }
    });
    if (effects.marks.length > MAX_MARKS) effects.marks.splice(0, effects.marks.length - MAX_MARKS);
  }
  effects.lastPads = pads.map((pad) => ({ ...pad }));
}

export function liftBrushes(effects) {
  effects.lastPads = null;
}

/** Two stones struck at (x, y) with `impulse` (m/s): chips of ice and a flash. */
export function burstImpact(effects, x, y, impulse) {
  const count = Math.min(40, 10 + Math.round(impulse * 12));
  for (let i = 0; i < count; i += 1) {
    const a = rand(effects) * Math.PI * 2;
    const speed = (0.3 + rand(effects)) * (0.4 + impulse * 0.6);
    effects.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.35 + rand(effects) * 0.45, age: 0, size: 1 + rand(effects) * 2.2, color: rand(effects) < 0.3 ? '#fff6d8' : '#ffffff' });
  }
  effects.flashes.push({ x, y, age: 0, life: 0.45, strength: Math.min(1, 0.3 + impulse * 0.4) });
}

/** A spray of snow where the stone leaves the thrower's hand. */
export function puffRelease(effects, x, y) {
  for (let i = 0; i < 16; i += 1) {
    const a = Math.PI + (rand(effects) - 0.5) * 2.2;
    effects.particles.push({ x, y, vx: Math.cos(a) * 0.5 * rand(effects), vy: Math.sin(a) * 0.6 * rand(effects), life: 0.6 + rand(effects) * 0.4, age: 0, size: 1 + rand(effects) * 2, color: '#eef6ff' });
  }
}

export function updateIceEffects(effects, dt) {
  for (const mark of effects.marks) mark.age += dt;
  while (effects.marks.length > 0 && effects.marks[0].age > MARK_LIFE) effects.marks.shift();
  for (const p of effects.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.5 * dt;
    p.vy *= 1 - 2.5 * dt;
  }
  effects.particles = effects.particles.filter((p) => p.age < p.life);
  for (const flash of effects.flashes) flash.age += dt;
  effects.flashes = effects.flashes.filter((flash) => flash.age < flash.life);
  for (const ripple of effects.ripples) ripple.age += dt;
  effects.ripples = effects.ripples.filter((ripple) => ripple.age < RIPPLE_LIFE);
}

/** Settle rings, under the stones: two thin ellipses spreading and fading on the tilted ice. */
export function drawSettleRipples(ctx, camera, effects) {
  if (effects.ripples.length === 0) return;
  ctx.save();
  for (const ripple of effects.ripples) {
    const t = ripple.age / RIPPLE_LIFE;
    for (const [lag, width] of [
      [0, 2.2],
      [0.18, 1.2],
    ]) {
      const k = Math.max(0, t - lag) / (1 - lag);
      if (k <= 0) continue;
      const rM = 0.15 * (1.05 + k * 1.6);
      ctx.globalAlpha = (1 - k) * 0.55;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = width * camera.zoom;
      ctx.beginPath();
      traceWorldCircle(ctx, camera, ripple.x, ripple.y, rM, 0, 32);
      ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.25;
      ctx.strokeStyle = 'rgba(60,110,180,1)';
      ctx.beginPath();
      traceWorldCircle(ctx, camera, ripple.x + 0.01, ripple.y + 0.015, rM, 0, 32);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const MARK_BUCKETS = 6;

/** The marks grouped by age, so each fade level is one path: [{ alpha, marks }]. */
function marksByFade(effects) {
  const buckets = Array.from({ length: MARK_BUCKETS }, (_, i) => ({ fade: 1 - (i + 0.5) / MARK_BUCKETS, strength: 0, count: 0, marks: [] }));
  for (const mark of effects.marks) {
    const bucket = buckets[Math.min(MARK_BUCKETS - 1, Math.floor((mark.age / MARK_LIFE) * MARK_BUCKETS))];
    bucket.marks.push(mark);
    bucket.strength += mark.strength;
    bucket.count += 1;
  }
  return buckets.filter((b) => b.count > 0).map((b) => ({ alpha: b.fade * (b.strength / b.count), marks: b.marks }));
}

function strokeMarks(ctx, camera, marks, offsetY = 0) {
  ctx.beginPath();
  for (const mark of marks) {
    const a = worldToScreen(camera, mark.x1, mark.y1, 0);
    const b = worldToScreen(camera, mark.x2, mark.y2, 0);
    ctx.moveTo(a.x, a.y + offsetY);
    ctx.lineTo(b.x, b.y + offsetY);
  }
  ctx.stroke();
}

/** Brush marks, under the stones: a frosted scuff with a bright scratch in it and a cool shadow edge. */
export function drawBrushMarks(ctx, camera, effects) {
  if (effects.marks.length === 0) return;
  const s = projectPoint(camera, camera.x, 0, 0).scale;
  ctx.save();
  ctx.lineCap = 'round';
  for (const { alpha, marks } of marksByFade(effects)) {
    ctx.strokeStyle = 'rgba(90,135,200,1)';
    ctx.lineWidth = 0.05 * s * TILT_COS;
    ctx.globalAlpha = 0.16 * alpha;
    strokeMarks(ctx, camera, marks, 1.8);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.085 * s * TILT_COS;
    ctx.globalAlpha = 0.34 * alpha;
    strokeMarks(ctx, camera, marks);
    ctx.lineWidth = 0.022 * s + 0.5;
    ctx.globalAlpha = 0.7 * alpha;
    strokeMarks(ctx, camera, marks);
  }
  ctx.restore();
}

/** A four-pointed glint of frost. */
function glint(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y - size * 1.8);
  ctx.lineTo(x + size * 0.35, y - size * 0.35);
  ctx.lineTo(x + size * 1.8, y);
  ctx.lineTo(x + size * 0.35, y + size * 0.35);
  ctx.lineTo(x, y + size * 1.8);
  ctx.lineTo(x - size * 0.35, y + size * 0.35);
  ctx.lineTo(x - size * 1.8, y);
  ctx.lineTo(x - size * 0.35, y - size * 0.35);
  ctx.closePath();
  ctx.fill();
}

/** Frost, chips and flashes, lifted slightly above the tilted ice plane. */
export function drawIceParticles(ctx, camera, effects) {
  ctx.save();
  for (const flash of effects.flashes) {
    const t = flash.age / flash.life;
    const p = projectPoint(camera, flash.x, flash.y, 0.09);
    const z = camera.zoom;
    ctx.globalAlpha = (1 - t) * flash.strength;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 46 * z);
    glow.addColorStop(0, 'rgba(255,252,232,1)');
    glow.addColorStop(0.35, 'rgba(255,236,180,0.6)');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 46 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, TILT_COS);
    ctx.strokeStyle = 'rgba(8,14,34,0.35)';
    ctx.lineWidth = (3 * (1 - t) + 3) * z;
    ctx.beginPath();
    ctx.arc(0, 0, (8 + t * 56) * z, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = (3 * (1 - t) + 1.2) * z;
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 2 * z;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const inner = (12 + t * 34) * z;
      const outer = ((i % 2 === 0 ? 26 : 20) + t * 52) * z;
      ctx.moveTo(p.x + Math.cos(a) * inner, p.y + Math.sin(a) * inner * TILT_COS);
      ctx.lineTo(p.x + Math.cos(a) * outer, p.y + Math.sin(a) * outer * TILT_COS);
    }
    ctx.stroke();
  }
  for (const p of effects.particles) {
    const life = Math.max(0, 1 - p.age / p.life);
    const arcZ = 0.04 + Math.sin((p.age / p.life) * Math.PI) * 0.24;
    const ground = worldToScreen(camera, p.x, p.y, 0);
    const pt = projectPoint(camera, p.x, p.y, arcZ);
    const sz = p.size * camera.zoom;
    ctx.fillStyle = 'rgba(40,70,130,1)';
    ctx.globalAlpha = life * 0.22;
    ctx.beginPath();
    ctx.arc(ground.x + 0.8, ground.y + 1.2, sz * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    if (p.size > 2.1) {
      ctx.globalAlpha = life;
      glint(ctx, pt.x, pt.y, sz * 0.55);
    } else {
      ctx.globalAlpha = life * 0.35;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, sz * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = life;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, sz * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
