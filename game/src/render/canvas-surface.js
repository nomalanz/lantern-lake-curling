// The drawing surface: one canvas filling the window, drawn in logical 1280x720 pixels scaled to
// fit (letterboxed) and sharp on high-density screens, with the mapping from page pixels back to
// logical ones for the mouse.
import { SCREEN } from '../game/rink-camera.js';

export function createCanvasSurface(canvas, { fixedSize = null } = {}) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, offsetX: 0, offsetY: 0, ratio: 1 };

  function resize() {
    const width = fixedSize ? fixedSize.width : window.innerWidth;
    const height = fixedSize ? fixedSize.height : window.innerHeight;
    // A fixed-size still may ask for extra pixels (supersampled, then shown at its size).
    view.ratio = fixedSize ? (fixedSize.ratio ?? 1) : Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * view.ratio);
    canvas.height = Math.round(height * view.ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    view.scale = Math.min(width / SCREEN.width, height / SCREEN.height);
    view.offsetX = (width - SCREEN.width * view.scale) / 2;
    view.offsetY = (height - SCREEN.height * view.scale) / 2;
  }

  /** Clear the letterbox and set the transform so drawing uses logical pixels. */
  function begin() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050a16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const s = view.scale * view.ratio;
    ctx.setTransform(s, 0, 0, s, view.offsetX * view.ratio, view.offsetY * view.ratio);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, SCREEN.width, SCREEN.height);
    ctx.clip();
  }

  function end() {
    ctx.restore();
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: (clientX - rect.left - view.offsetX) / view.scale, y: (clientY - rect.top - view.offsetY) / view.scale };
  }

  resize();
  if (!fixedSize) window.addEventListener('resize', resize);
  return { ctx, begin, end, toLogical };
}
