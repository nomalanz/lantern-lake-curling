// Where every clickable button sits on the title, pause and result screens, in logical pixels:
// one list that the menus draw from and the controls hit-test against.
import { AI_LEVELS } from '../ai/shot-planner.js';

const LEFT = 96;

/** Title screen: mode, AI level, number of ends, then start and help. */
export function titleButtons(menu) {
  const buttons = [];
  const modes = [
    ['cpu', 'vs Ravens AI'],
    ['duo', 'Two players'],
    ['demo', 'Watch AI vs AI'],
  ];
  modes.forEach(([id, label], i) => buttons.push({ action: 'mode', value: id, label, x: LEFT + i * 172, y: 330, w: 162, h: 40, selected: menu.mode === id }));
  Object.entries(AI_LEVELS).forEach(([id, level], i) =>
    buttons.push({ action: 'level', value: id, label: level.name, x: LEFT + i * 172, y: 414, w: 162, h: 40, selected: menu.level === id, disabled: menu.mode === 'duo' }),
  );
  [2, 4, 6, 8].forEach((ends, i) => buttons.push({ action: 'ends', value: ends, label: `${ends} ends`, x: LEFT + i * 128, y: 498, w: 118, h: 40, selected: menu.ends === ends }));
  buttons.push({ action: 'start', label: 'START MATCH', x: LEFT, y: 572, w: 330, h: 56, primary: true });
  buttons.push({ action: 'help', label: 'How to play', x: LEFT + 344, y: 572, w: 162, h: 56 });
  return buttons;
}

export function pauseButtons() {
  const x = 640 - 150;
  return [
    { action: 'resume', label: 'Resume  (P)', x, y: 300, w: 300, h: 48, primary: true },
    { action: 'help', label: 'How to play  (H)', x, y: 360, w: 300, h: 48 },
    { action: 'restart', label: 'Restart match  (R)', x, y: 420, w: 300, h: 48 },
    { action: 'title', label: 'Main menu  (Q)', x, y: 480, w: 300, h: 48 },
  ];
}

export function matchOverButtons() {
  return [
    { action: 'rematch', label: 'Rematch  (Enter)', x: 640 - 250, y: 560, w: 240, h: 50, primary: true },
    { action: 'title', label: 'Main menu', x: 640 + 10, y: 560, w: 240, h: 50 },
  ];
}

export function buttonAt(buttons, x, y) {
  return buttons.find((b) => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
}
