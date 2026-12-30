// The three skips who can lead the Ravens, each with a way of reading an end. The planner values
// every shot the same way for all of them; a skip's style then leans their choice toward the
// shots they like (in points, the planner's own unit), so a hitter keeps the house clean and an
// architect fills the front of it, while the steady hand plays the plain best percentage.
import { ROSTERS } from '../game/team-identity.js';

const look = (toque, scarf, pom) => ({ toque, scarf, pom });

export const SKIP_STYLES = Object.freeze({
  steady: Object.freeze({
    name: 'Wren Adair',
    short: 'Wren',
    title: 'The Steady Hand',
    blurb: 'Plays the percentages: whichever shot is worth most.',
    ...look(ROSTERS[1][3].toque, ROSTERS[1][3].scarf, ROSTERS[1][3].pom),
    bias: Object.freeze({}),
  }),
  hitter: Object.freeze({
    name: 'Corvin Hale',
    short: 'Corvin',
    title: 'The Hitter',
    blurb: 'Keeps the house clean: takeouts, peels and doubles.',
    ...look('#6e1020', '#2b2b38', '#ffd0d6'),
    bias: Object.freeze({ takeout: 0.3, 'hit-and-roll': 0.18, peel: 0.4, double: 0.25, guard: -0.3, 'come-around': -0.15, freeze: -0.1 }),
  }),
  architect: Object.freeze({
    name: 'Sable Quist',
    short: 'Sable',
    title: 'The Architect',
    blurb: 'Builds the end: guards, come-arounds and freezes.',
    ...look('#f2f0e6', '#7a2d8f', '#e0384f'),
    bias: Object.freeze({ guard: 0.35, 'come-around': 0.3, freeze: 0.3, raise: 0.15, takeout: -0.2, peel: -0.3, 'hit-and-roll': -0.1 }),
  }),
});

export const DEFAULT_STYLE = 'steady';

/** The planner's level with a skip's style folded in: what chooseShot reads as `level.bias`. */
export function styledLevel(level, styleKey) {
  const style = SKIP_STYLES[styleKey] ?? SKIP_STYLES[DEFAULT_STYLE];
  return { ...level, bias: style.bias };
}
