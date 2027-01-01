// What the player's keys and mouse mean at each moment. Calling a shot: the mouse places the
// skip's broom, the wheel or W/S sets the weight, right-click, Tab or Q/E picks the turn, 1-5 pick
// a named weight, T asks the skip for a call, and a click or Space throws. While a stone runs,
// holding Space or the left button sweeps it. P pauses, H opens the guide, M mutes, F fast-forwards,
// Z switches the house camera between close-up and wide.
import { SHEET } from '../core/sheet-geometry.js';
import { WEIGHT_MAX, weightForStopX } from '../core/weight-scale.js';
import { PHASE, currentAim, isHumanTurn, returnToTitle, startMatch } from '../game/match-session.js';
import { VIEW, screenToWorld } from '../game/rink-camera.js';
import { buttonAt, matchOverButtons, matchOverKind, pauseButtons, titleButtons } from './menu-layout.js';

const WEIGHT_PRESETS = {
  Digit1: weightForStopX(SHEET.farTeeX - 3.2),
  Digit2: weightForStopX(SHEET.farTeeX),
  Digit3: weightForStopX(SHEET.farTeeX + 2.6),
  Digit4: 80,
  Digit5: 95,
};
const BROOM_LIMITS = { minX: SHEET.farHogX - 1.5, maxX: SHEET.length - 0.3, maxY: SHEET.halfWidth - 0.1 };
let sweepArmed = false;

function onSheet(y) {
  return y > VIEW.top && y < VIEW.bottom;
}

function clampBroom(broom) {
  broom.x = Math.min(BROOM_LIMITS.maxX, Math.max(BROOM_LIMITS.minX, broom.x));
  broom.y = Math.min(BROOM_LIMITS.maxY, Math.max(-BROOM_LIMITS.maxY, broom.y));
}

function runMenuAction(state, action, value) {
  switch (action) {
    case 'mode':
      state.menu.mode = value;
      break;
    case 'level':
      state.menu.level = value;
      break;
    case 'ends':
      state.menu.ends = value;
      break;
    case 'skip':
      state.menu.skip = value;
      break;
    case 'drill':
      state.menu.drill = value;
      break;
    case 'start':
      startMatch(state, state.menu);
      break;
    case 'rematch':
    case 'restart':
    case 'tour-retry':
      // Play the same again: same mode, level, skip, length, drill or tour night.
      state.paused = false;
      startMatch(state, {
        mode: state.mode,
        level: state.levelKey,
        ends: state.match.endsPlanned,
        skip: state.skipKey,
        drill: state.drill ? state.drill.key : state.menu.drill,
        tourNight: state.tour ? state.tour.night : null,
      });
      break;
    case 'tour-next':
      state.paused = false;
      startMatch(state, { mode: 'tour', level: state.levelKey, ends: state.match.endsPlanned });
      break;
    case 'tour-new':
      state.paused = false;
      startMatch(state, { mode: 'tour', level: state.levelKey, ends: state.match.endsPlanned, freshTour: true });
      break;
    case 'help':
      state.helpOpen = true;
      break;
    case 'resume':
      state.paused = false;
      break;
    case 'title':
      returnToTitle(state);
      break;
    default:
      return false;
  }
  return true;
}

function handleTitle(state, pressed, clicks) {
  for (const click of clicks) {
    const button = buttonAt(titleButtons(state.menu, state.progress.tour), click.x, click.y);
    if (button) {
      runMenuAction(state, button.action, button.value);
      return 'menu';
    }
  }
  for (const code of pressed) {
    if (code === 'Enter' || code === 'Space') {
      startMatch(state, state.menu);
      return 'menu';
    }
    const ends = { Digit2: 2, Digit4: 4, Digit6: 6, Digit8: 8 }[code];
    if (ends) {
      state.menu.ends = ends;
      return 'menu';
    }
  }
  return '';
}

function handleAim(state, devices, pressed, clicks, camera, dt, intents) {
  const aim = currentAim(state);
  const fine = devices.isHeld('ShiftLeft') || devices.isHeld('ShiftRight');
  if (devices.takeMoved() && onSheet(devices.mouse.y)) {
    aim.broom = screenToWorld(camera, devices.mouse.x, devices.mouse.y);
    clampBroom(aim.broom);
  }
  const notches = devices.takeWheel();
  if (notches) aim.weight -= notches * (fine ? 0.25 : 1);
  const weightRate = (fine ? 3 : 14) * dt;
  if (devices.isHeld('KeyW') || devices.isHeld('ArrowUp')) aim.weight += weightRate;
  if (devices.isHeld('KeyS') || devices.isHeld('ArrowDown')) aim.weight -= weightRate;
  const broomRate = (fine ? 0.15 : 0.9) * dt;
  if (devices.isHeld('KeyA') || devices.isHeld('ArrowLeft')) aim.broom.y -= broomRate;
  if (devices.isHeld('KeyD') || devices.isHeld('ArrowRight')) aim.broom.y += broomRate;
  clampBroom(aim.broom);
  for (const code of pressed) {
    if (code === 'KeyQ') aim.spin = -1;
    else if (code === 'KeyE') aim.spin = 1;
    else if (code === 'Tab') aim.spin = -aim.spin;
    else if (WEIGHT_PRESETS[code] !== undefined) aim.weight = WEIGHT_PRESETS[code];
    else if (code === 'KeyT') intents.hintPressed = true;
    else if (code === 'Space' || code === 'Enter') intents.throwPressed = true;
  }
  aim.weight = Math.min(WEIGHT_MAX, Math.max(0, aim.weight));
  for (const click of clicks) {
    if (click.button === 2) aim.spin = -aim.spin;
    else if (click.button === 0 && onSheet(click.y)) {
      aim.broom = screenToWorld(camera, click.x, click.y);
      clampBroom(aim.broom);
      intents.throwPressed = true;
    }
  }
}

/**
 * Read this frame's input for `state` and return the session intents { throwPressed, sweepHeld,
 * skipPressed, hintPressed, toggleMute, uiSound }. Menu, pause and aim changes are applied here.
 */
export function readPlayerControls(devices, state, camera, dt) {
  const intents = { throwPressed: false, sweepHeld: false, skipPressed: false, hintPressed: false, toggleMute: false, uiSound: '' };
  const pressed = devices.takePressed();
  const clicks = devices.takeClicks();
  if (pressed.includes('KeyM')) intents.toggleMute = true;

  if (state.helpOpen) {
    if (pressed.some((code) => ['KeyH', 'Escape', 'Enter', 'Space', 'Slash'].includes(code)) || clicks.length > 0) {
      state.helpOpen = false;
      intents.uiSound = 'close';
    }
    devices.takeWheel();
    return intents;
  }
  if (pressed.includes('KeyH') || pressed.includes('Slash')) {
    state.helpOpen = true;
    intents.uiSound = 'open';
    return intents;
  }
  if (state.phase === PHASE.TITLE) {
    intents.uiSound = handleTitle(state, pressed, clicks);
    devices.takeWheel();
    return intents;
  }
  if (state.paused) {
    let action = '';
    for (const click of clicks) action = buttonAt(pauseButtons(), click.x, click.y)?.action ?? action;
    if (pressed.includes('KeyP') || pressed.includes('Escape')) action = 'resume';
    if (pressed.includes('KeyR')) action = 'restart';
    if (pressed.includes('KeyQ')) action = 'title';
    if (action && runMenuAction(state, action)) intents.uiSound = 'menu';
    devices.takeWheel();
    return intents;
  }
  if (state.phase === PHASE.MATCH_OVER) {
    const kind = matchOverKind(state);
    const buttons = matchOverButtons(kind);
    let action = '';
    for (const click of clicks) action = buttonAt(buttons, click.x, click.y)?.action ?? action;
    if (pressed.includes('Enter') || pressed.includes('Space')) action = buttons[0].action;
    if (action && runMenuAction(state, action)) intents.uiSound = 'menu';
    devices.takeWheel();
    return intents;
  }
  if (pressed.includes('KeyP') || pressed.includes('Escape')) {
    state.paused = true;
    intents.uiSound = 'open';
    return intents;
  }

  state.fastForward = devices.isHeld('KeyF');
  if (pressed.includes('KeyZ')) {
    camera.closeUp = !camera.closeUp;
    state.notice = { title: '', sub: camera.closeUp ? 'House camera: close-up' : 'House camera: wide', tone: 'info', time: state.clock, duration: 1.4 };
    intents.uiSound = 'menu';
  }
  if (state.phase === PHASE.AIM && isHumanTurn(state)) {
    handleAim(state, devices, pressed, clicks, camera, dt, intents);
    return intents;
  }
  devices.takeWheel();
  devices.takeMoved();
  if (state.phase === PHASE.RUN || state.phase === PHASE.DELIVER) {
    // The press that threw the stone must be let go before sweeping counts.
    const held = devices.isHeld('Space') || devices.mouse.left;
    if (!held) sweepArmed = true;
    intents.sweepHeld = sweepArmed && held;
  } else {
    sweepArmed = false;
  }
  if (pressed.some((code) => code === 'Space' || code === 'Enter') || clicks.some((click) => click.button === 0)) intents.skipPressed = true;
  return intents;
}
