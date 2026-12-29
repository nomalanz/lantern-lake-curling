// The weight a player calls, from 0 to 100, and what it means on the ice. Up to 60 it is draw
// weight, read as where an unswept stone would come to rest along the sheet (hog line, guard,
// top of the house, button, back line, hack, boards); above 60 it is hit weight, read as release
// speed (control, normal, peel). Each zone has the name a skip would call.
import { HOUSE, SHEET } from './sheet-geometry.js';
import { reachForSpeed, speedForReach } from './shot-solver.js';

export const WEIGHT_MAX = 100;
const DRAW_TOP = 60;
const SHORTEST_STOP = 32.4;
const LONGEST_STOP = SHEET.length;
const PEEL_SPEED = 4.4;

const boardSpeed = speedForReach(LONGEST_STOP - SHEET.releaseX);

/** Release speed for a called weight. */
export function speedForWeight(weight) {
  const w = Math.max(0, Math.min(WEIGHT_MAX, weight));
  if (w <= DRAW_TOP) {
    const stopX = SHORTEST_STOP + ((LONGEST_STOP - SHORTEST_STOP) * w) / DRAW_TOP;
    return speedForReach(stopX - SHEET.releaseX);
  }
  return boardSpeed + ((PEEL_SPEED - boardSpeed) * (w - DRAW_TOP)) / (WEIGHT_MAX - DRAW_TOP);
}

/** The called weight closest to a release speed. */
export function weightForSpeed(speed) {
  if (speed > boardSpeed) return Math.min(WEIGHT_MAX, DRAW_TOP + ((speed - boardSpeed) / (PEEL_SPEED - boardSpeed)) * (WEIGHT_MAX - DRAW_TOP));
  const stopX = reachForSpeed(speed) + SHEET.releaseX;
  return Math.max(0, ((stopX - SHORTEST_STOP) / (LONGEST_STOP - SHORTEST_STOP)) * DRAW_TOP);
}

/** Where along the sheet a draw weight rests unswept, or null for hit weight. */
export function stopXForWeight(weight) {
  if (weight > DRAW_TOP) return null;
  return SHORTEST_STOP + ((LONGEST_STOP - SHORTEST_STOP) * Math.max(0, weight)) / DRAW_TOP;
}

/** The weight that rests an unswept stone at `x` along the sheet. */
export function weightForStopX(x) {
  return Math.max(0, Math.min(DRAW_TOP, ((x - SHORTEST_STOP) / (LONGEST_STOP - SHORTEST_STOP)) * DRAW_TOP));
}

/** Named zones of the weight gauge, in order, each from its start weight. */
export const WEIGHT_ZONES = [
  { name: 'Short', from: 0, kind: 'short' },
  { name: 'Guard', from: weightForStopX(SHEET.farHogX + 0.3), kind: 'guard' },
  { name: 'Draw', from: weightForStopX(SHEET.farTeeX - HOUSE.twelveFoot), kind: 'draw' },
  { name: 'Tap', from: weightForStopX(SHEET.farBackX), kind: 'tap' },
  { name: 'Control', from: DRAW_TOP, kind: 'hit' },
  { name: 'Normal', from: 75, kind: 'hit' },
  { name: 'Peel', from: 88, kind: 'peel' },
];

/** The skip's call for a weight: zone name and a finer description such as "Button" or "Back 8". */
export function describeWeight(weight) {
  let zone = WEIGHT_ZONES[0];
  for (const candidate of WEIGHT_ZONES) if (weight >= candidate.from) zone = candidate;
  const stopX = stopXForWeight(weight);
  let detail = '';
  if (stopX !== null) {
    const fromTee = stopX - SHEET.farTeeX;
    if (stopX < SHEET.farHogX + 0.15) detail = 'Hog line';
    else if (fromTee < -HOUSE.twelveFoot) detail = fromTee < -4 ? 'Long guard' : 'Tight guard';
    else if (fromTee < -HOUSE.eightFoot) detail = 'Top 12';
    else if (fromTee < -HOUSE.fourFoot) detail = 'Top 8';
    else if (fromTee < -HOUSE.button) detail = 'Top 4';
    else if (fromTee <= HOUSE.button) detail = 'Button';
    else if (fromTee < HOUSE.fourFoot) detail = 'Back 4';
    else if (fromTee < HOUSE.eightFoot) detail = 'Back 8';
    else if (fromTee < HOUSE.twelveFoot) detail = 'Back 12';
    else if (stopX < SHEET.farHackX) detail = 'Back line';
    else detail = 'Hack';
  } else {
    detail = `${speedForWeight(weight).toFixed(2)} m/s`;
  }
  return { zone: zone.name, kind: zone.kind, detail };
}
