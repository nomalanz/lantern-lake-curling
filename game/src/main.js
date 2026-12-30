// Lantern Lake: boot and the frame loop. Wires the canvas, input, sound, the match session, the
// camera and effects together and runs one step and one paint per animation frame.
//
// ?seed=N fixes every random draw (coin toss, releases, AI choices). ?shot=cover|aim|guard|drill|sweep|end
// stages that moment of a real match (or skills challenge) played by the game's own AI and paints
// it for a screenshot, then sets window.__shotReady; ?shot=title paints the menu.
import { drawScene } from './render/scene-renderer.js';
import { PHASE, createSession } from './game/match-session.js';
import { createCamera } from './game/rink-camera.js';
import { createFrameStepper } from './game/frame-stepper.js';
import { readPlayerControls } from './input/player-controls.js';
import { createInputDevices } from './input/input-devices.js';
import { createCanvasSurface } from './render/canvas-surface.js';
import { createIceEffects } from './render/ice-effects.js';
import { createSoundSynth } from './audio/sound-synth.js';

const MAX_FRAME = 0.05;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 2147483646) + 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
// Stills are painted at twice the resolution and shown at 1280x720, so lines and pebble stay crisp in the close-up.
const surface = createCanvasSurface(canvas, shot ? { fixedSize: { width: 1280, height: 720, ratio: 2 } } : {});
const audio = createSoundSynth();
const state = createSession(seed);
const camera = createCamera();
const effects = createIceEffects();
const step = createFrameStepper({ state, camera, effects, audio, onNotice: (text) => (status.textContent = text) });

function paint(time, dt) {
  surface.begin();
  drawScene(surface.ctx, state, camera, effects, devices ? devices.mouse : { x: -1, y: -1 }, time, dt);
  surface.end();
}

let devices = null;

function runGame() {
  devices = createInputDevices(canvas, surface.toLogical, () => audio.unlock());
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const intents = readPlayerControls(devices, state, camera, dt);
    if (intents.toggleMute) audio.toggleMute();
    if (intents.uiSound) audio.ui(intents.uiSound);
    step(dt, intents);
    paint(now / 1000, dt);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.match && state.phase !== PHASE.MATCH_OVER) state.paused = true;
  });
  status.textContent = 'Lantern Lake curling. Press Enter or click Start match.';
  // A read-only handle for automated play-tests (tools/play-test.mjs reads it, never writes it).
  window.__lantern = { state, camera };
  requestAnimationFrame(frame);
}

/** Stage a screenshot scene; its module loads only for ?shot=, so play never fetches it. */
async function runShot(name) {
  const { stageScene } = await import('./screenshot-scenes.js');
  const silent = new Proxy({}, { get: () => () => {} });
  const quietStep = createFrameStepper({ state, camera, effects, audio: silent });
  const { time } = stageScene(name, state, quietStep);
  let painted = 0;
  function frame() {
    paint(time, 0);
    painted += 1;
    if (painted < 3) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
