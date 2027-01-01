// Lantern Lake: Midnight Bonspiel. A top-down curling game on a 2D canvas: vanilla ES modules, no
// libraries, no image or font files, no network; every sound is synthesised with WebAudio.
//
// THE GAME. Two clubs on a frozen lake under the aurora: the Lantern Lake Loons (gold, the player)
// and the Ridgeback Ravens (crimson), four named curlers each, throwing in the real rotation (lead,
// second, third, skip). Each throw: the skip holds the broom where the mouse points, the player
// sets the weight (wheel, W/S, presets 1-5) and the turn, can ask the skip for a call (T: the AI
// planner picks the shot), and releases with a touch of human error. Then they sweep (hold Space):
// sweeping carries the stone farther and curls it less. The ice shows where it stops left alone
// (WHOA) and swept all the way (HURRY), the sweepers call the weight and line as it runs
// ("LIGHT · BRUSH!", "HEAVY · OFF!", "LINE'S GOOD"), and every stone that stops gets a verdict:
// metres heavy or light, wide or narrow of the call.
// MODES. Against the Ravens AI (three skips: Wren the steady percentage player, Corvin the hitter,
// Sable the architect who builds with guards; club, provincial or champion level), Lantern Tour
// (three nights in sequence vs Wren, Corvin and Sable, lighting a lantern for each win), two
// players on one keyboard, AI against AI, and a skills challenge (Draw to the Button, Takeout
// Ladder, Come-Around: eight stones scored 0-4, out of 32, earning 1-3 stars with best scores and
// tour progress saved in localStorage). Matches run 2, 4, 6 or 8 ends.
// RULES. Stones nearer the button than the other club's best score; the club that scores throws
// first next end, so the hammer (last stone) passes, and a blank end keeps it; hog line, back line
// and boards; the five-rock free guard zone; an extra end on a tie.
// MODULES. core/ (sheet geometry, stone physics with curl, sweeping and collisions, the release
// solver, rules), ai/ (shot planner over ten kinds of shot, position evaluator, sweep controller,
// skip styles), game/ (the match session's phases, camera, rosters, drills, progress store, shot
// calls, sweepers' talk), input/, render/ (one layer per file, ordered by scene-renderer) and audio/.
//
// This file boots the game: it wires the canvas, input, sound, the match session, the camera and
// effects together and runs one step and one paint per animation frame.
//
// ?seed=N fixes every random draw (coin toss, releases, AI choices).
// ?shot=cover|aim|guard|drill|delivery|sweep|end stages that moment of a real match (or skills
// challenge) played by the game's own AI and paints it for a screenshot, then sets
// window.__shotReady; ?shot=title paints the menu.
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
const state = createSession(seed, { persist: !shot });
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
