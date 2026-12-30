// Where every clickable button sits on the title, pause and result screens, in logical pixels:
// one list that the menus draw from and the controls hit-test against.
import { AI_LEVELS } from '../ai/shot-planner.js';
import { SKIP_STYLES } from '../ai/skip-styles.js';
import { DRILLS } from '../game/skills-drills.js';

const LEFT = 96;

/** The title menu's rows, top to bottom: each label sits just above its buttons. */
export const TITLE_ROWS = Object.freeze({ mode: 296, skip: 370, level: 444, length: 518, start: 584 });

/** Title screen: mode, the Ravens' skip, AI level, number of ends (or the drill), then start and help. */
export function titleButtons(menu) {
  const buttons = [];
  const modes = [
    ['cpu', 'vs Ravens AI'],
    ['duo', 'Two players'],
    ['demo', 'Watch AI vs AI'],
    ['skills', 'Skills challenge'],
  ];
  const noAI = menu.mode === 'duo' || menu.mode === 'skills';
  modes.forEach(([id, label], i) => buttons.push({ action: 'mode', value: id, label, x: LEFT + i * 130, y: TITLE_ROWS.mode, w: 124, h: 38, selected: menu.mode === id, size: 14 }));
  Object.entries(SKIP_STYLES).forEach(([id, style], i) =>
    buttons.push({ action: 'skip', value: id, label: `${style.short} · ${style.title.replace('The ', '')}`, x: LEFT + i * 174, y: TITLE_ROWS.skip, w: 166, h: 38, selected: menu.skip === id, disabled: noAI, size: 14 }),
  );
  Object.entries(AI_LEVELS).forEach(([id, level], i) =>
    buttons.push({ action: 'level', value: id, label: level.name, x: LEFT + i * 174, y: TITLE_ROWS.level, w: 166, h: 38, selected: menu.level === id, disabled: noAI }),
  );
  if (menu.mode === 'skills') {
    Object.entries(DRILLS).forEach(([id, drill], i) => buttons.push({ action: 'drill', value: id, label: drill.name, x: LEFT + i * 174, y: TITLE_ROWS.length, w: 166, h: 38, selected: menu.drill === id, size: 14 }));
  } else {
    [2, 4, 6, 8].forEach((ends, i) => buttons.push({ action: 'ends', value: ends, label: `${ends} ends`, x: LEFT + i * 130, y: TITLE_ROWS.length, w: 124, h: 38, selected: menu.ends === ends }));
  }
  buttons.push({ action: 'start', label: menu.mode === 'skills' ? 'START CHALLENGE' : 'START MATCH', x: LEFT, y: TITLE_ROWS.start, w: 330, h: 52, primary: true });
  buttons.push({ action: 'help', label: 'How to play', x: LEFT + 344, y: TITLE_ROWS.start, w: 166, h: 52 });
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

export function matchOverButtons(drill = false) {
  return [
    { action: 'rematch', label: drill ? 'Again  (Enter)' : 'Rematch  (Enter)', x: 640 - 250, y: 560, w: 240, h: 50, primary: true },
    { action: 'title', label: 'Main menu', x: 640 + 10, y: 560, w: 240, h: 50 },
  ];
}

export function buttonAt(buttons, x, y) {
  return buttons.find((b) => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
}
