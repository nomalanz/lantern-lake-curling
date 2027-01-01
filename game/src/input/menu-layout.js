// Where every clickable button sits on the title, pause and result screens, in logical pixels:
// one list that the menus draw from and the controls hit-test against.
import { AI_LEVELS } from '../ai/shot-planner.js';
import { SKIP_STYLES } from '../ai/skip-styles.js';
import { DRILLS } from '../game/skills-drills.js';
import { nextTourNight } from '../game/progress-store.js';

const LEFT = 96;

/** The title menu's rows, top to bottom: each label sits just above its buttons. */
export const TITLE_ROWS = Object.freeze({ mode: 296, skip: 370, level: 444, length: 518, start: 584 });

function tourStartLabel(tour) {
  if (!tour) return 'START TOUR';
  if (tour.wins.every(Boolean)) return 'NEW LANTERN TOUR';
  const night = nextTourNight(tour);
  const names = ['WREN', 'CORVIN', 'SABLE'];
  if (night === 2) return `FINALE · NIGHT 3 · ${names[night]}`;
  return `${night === 0 ? 'START' : 'PLAY'} NIGHT ${night + 1} · ${names[night]}`;
}

/** Title screen: mode, the Ravens' skip (replaced by the tour card in Lantern Tour), AI level, number of ends (or the drill), then start and help. */
export function titleButtons(menu, tour = null) {
  const buttons = [];
  const modes = [
    ['cpu', 'Ravens AI'],
    ['tour', 'Lantern Tour'],
    ['duo', '2 Players'],
    ['demo', 'AI vs AI'],
    ['skills', 'Skills'],
  ];
  const noAI = menu.mode === 'duo' || menu.mode === 'skills';
  modes.forEach(([id, label], i) => buttons.push({ action: 'mode', value: id, label, x: LEFT + i * 110, y: TITLE_ROWS.mode, w: 104, h: 38, selected: menu.mode === id, size: 13 }));
  if (menu.mode !== 'tour') {
    Object.entries(SKIP_STYLES).forEach(([id, style], i) =>
      buttons.push({ action: 'skip', value: id, label: `${style.short} · ${style.title.replace('The ', '')}`, x: LEFT + i * 184, y: TITLE_ROWS.skip, w: 176, h: 38, selected: menu.skip === id, disabled: noAI, size: 14 }),
    );
  }
  Object.entries(AI_LEVELS).forEach(([id, level], i) =>
    buttons.push({ action: 'level', value: id, label: level.name, x: LEFT + i * 184, y: TITLE_ROWS.level, w: 176, h: 38, selected: menu.level === id, disabled: noAI }),
  );
  if (menu.mode === 'skills') {
    Object.entries(DRILLS).forEach(([id, drill], i) => buttons.push({ action: 'drill', value: id, label: drill.name, x: LEFT + i * 184, y: TITLE_ROWS.length - 4, w: 176, h: 48, selected: menu.drill === id, size: 14 }));
  } else {
    [2, 4, 6, 8].forEach((ends, i) => buttons.push({ action: 'ends', value: ends, label: `${ends} ends`, x: LEFT + i * 138, y: TITLE_ROWS.length, w: 130, h: 38, selected: menu.ends === ends }));
  }
  const startLabel = menu.mode === 'skills' ? 'START CHALLENGE' : menu.mode === 'tour' ? tourStartLabel(tour) : 'START MATCH';
  buttons.push({ action: 'start', label: startLabel, x: LEFT, y: TITLE_ROWS.start, w: 364, h: 52, primary: true, size: startLabel.length > 18 ? 17 : 20 });
  buttons.push({ action: 'help', label: 'How to play', x: LEFT + 378, y: TITLE_ROWS.start, w: 166, h: 52 });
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

export function matchOverKind(state) {
  if (state.drill) return 'drill';
  if (state.tour) {
    if (state.tour.champion) return 'tour-won';
    return state.match.winner === 0 ? 'tour-next' : 'tour-retry';
  }
  return 'match';
}

export function matchOverButtons(kind = 'match') {
  const mode = kind === true ? 'drill' : kind === false ? 'match' : kind;
  const primary = {
    drill: { action: 'rematch', label: 'Again  (Enter)' },
    'tour-next': { action: 'tour-next', label: 'Next night  (Enter)' },
    'tour-retry': { action: 'tour-retry', label: 'Retry night  (Enter)' },
    'tour-won': { action: 'tour-new', label: 'New tour  (Enter)' },
    match: { action: 'rematch', label: 'Rematch  (Enter)' },
  }[mode] ?? { action: 'rematch', label: 'Rematch  (Enter)' };
  return [
    { ...primary, x: 640 - 250, y: 560, w: 240, h: 50, primary: true },
    { action: 'title', label: 'Main menu', x: 640 + 10, y: 560, w: 240, h: 50 },
  ];
}

export function buttonAt(buttons, x, y) {
  return buttons.find((b) => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
}
