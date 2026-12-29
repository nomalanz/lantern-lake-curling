// Names the shot being played, for the call plate over the sheet: the skip's call when one was
// made (the AI's plan, or the planner's hint the player asked for), otherwise what the called
// weight means on its own (a guard, a draw to a spot in the house, a tap, a hit, a peel).
import { describeWeight } from '../core/weight-scale.js';

const KIND_TAGS = {
  draw: 'DRAW',
  guard: 'GUARD',
  'come-around': 'COME-AROUND',
  freeze: 'FREEZE',
  takeout: 'TAKEOUT',
  'hit-and-roll': 'HIT AND ROLL',
  peel: 'PEEL',
  raise: 'RAISE',
  double: 'DOUBLE',
  'throw-through': 'BLANK',
};

/** What a call means when the planner's label would only repeat its tag. */
const KIND_MEANINGS = {
  takeout: (them) => `Remove the ${them} stone from the house`,
  'hit-and-roll': (them) => `Hit the ${them} stone and roll in behind cover`,
  double: (them) => `Take out two ${them} stones`,
};

/** { tag, label, called }: a short shot-type tag, the full call, and whether a skip called it. `opponent` names the other club. */
export function nameShotCall(plan, aim, opponent = 'their') {
  if (plan) {
    const tag = KIND_TAGS[plan.kind] ?? 'CALL';
    const repeats = plan.label.toUpperCase().replace(/-/g, ' ') === tag.replace(/-/g, ' ');
    const label = repeats && KIND_MEANINGS[plan.kind] ? KIND_MEANINGS[plan.kind](opponent) : plan.label;
    return { tag, label, called: true };
  }
  const weight = describeWeight(aim.weight);
  switch (weight.kind) {
    case 'short':
      return { tag: 'LIGHT', label: 'Short of the far hog line', called: false };
    case 'guard':
      return { tag: 'GUARD', label: `${weight.detail} weight`, called: false };
    case 'draw':
      return { tag: 'DRAW', label: `Draw weight to the ${weight.detail.toLowerCase()}`, called: false };
    case 'tap':
      return { tag: 'TAP', label: 'Tap-back weight', called: false };
    case 'peel':
      return { tag: 'PEEL', label: `Peel weight, ${weight.detail}`, called: false };
    default:
      return { tag: 'HIT', label: `${weight.zone} weight hit, ${weight.detail}`, called: false };
  }
}
