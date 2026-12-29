// The curling sheet in metres, laid out along x from the delivering end's backboard (x = 0) to the
// playing end's backboard, with y across the sheet (0 on the centre line, positive toward the
// bottom of the screen). Distances follow the sport's standard sheet: 45.72 m long, the tee line
// 6 ft in front of the back line, 21 ft to the hog line and 72 ft between the hog lines.
// Every rule about where a stone lies (in the house, in the free guard zone, out of play) lives here.

export const SHEET = Object.freeze({
  length: 45.72,
  halfWidth: 2.375,
  hackX: 1.829,
  nearBackX: 3.658,
  nearTeeX: 5.487,
  nearHogX: 11.888,
  farHogX: 33.833,
  farTeeX: 40.234,
  farBackX: 42.063,
  farHackX: 43.892,
  /** Where the thrower lets go of the stone, a few metres before the near hog line. */
  releaseX: 8.6,
});

export const HOUSE = Object.freeze({
  twelveFoot: 1.829,
  eightFoot: 1.219,
  fourFoot: 0.61,
  button: 0.152,
});

/** A granite stone is about 0.91 m round: 0.29 m across. */
export const STONE_RADIUS = 0.1455;

/** The skip aims from here: the point of release on the centre line. */
export const RELEASE_POINT = Object.freeze({ x: SHEET.releaseX, y: 0 });

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.farTeeX, stone.y);
}

/** A stone counts as in the house when any part of it touches the twelve-foot ring. */
export function isInHouse(stone) {
  return distanceToButton(stone) < HOUSE.twelveFoot + STONE_RADIUS;
}

/** Wholly past the far hog line: only then is a delivered stone in play. */
export function hasClearedHogLine(stone) {
  return stone.x - STONE_RADIUS > SHEET.farHogX;
}

/** Between the far hog line and the tee line, and not in the house: guards here are protected early in an end. */
export function isInFreeGuardZone(stone) {
  return hasClearedHogLine(stone) && stone.x < SHEET.farTeeX && !isInHouse(stone);
}

/** Wholly beyond the back line: out of play. */
export function isPastBackLine(stone) {
  return stone.x - STONE_RADIUS > SHEET.farBackX;
}

/** Touching a side line (the boards): out of play. */
export function touchesSideLine(stone) {
  return Math.abs(stone.y) + STONE_RADIUS > SHEET.halfWidth;
}
