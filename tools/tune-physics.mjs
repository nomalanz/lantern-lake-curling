// Prints the numbers that tune the ice: draw speed and time, curl of draws and hits, how far
// sweeping carries a stone, and how exactly the solver lands a draw. Run: node tools/tune-physics.mjs
const t0 = performance.now();
const { SHEET, RELEASE_POINT } = await import('../game/src/core/sheet-geometry.js');
const { traceSoloPath } = await import('../game/src/core/stone-physics.js');
const solver = await import('../game/src/core/shot-solver.js');
const weights = await import('../game/src/core/weight-scale.js');
console.log(`load + tables: ${(performance.now() - t0).toFixed(0)} ms`);

const buttonReach = SHEET.farTeeX - SHEET.releaseX;
const drawSpeed = solver.speedForReach(buttonReach);
const draw = traceSoloPath(0, 0, drawSpeed, 0, 1, { ignoreBounds: true });
console.log(`draw to button: ${drawSpeed.toFixed(3)} m/s, ${draw.time.toFixed(1)} s, rest (${draw.rest.x.toFixed(2)}, curl ${draw.rest.y.toFixed(2)})`);

// Hog-to-hog time for the draw.
let hogIn = 0;
let hogOut = 0;
for (const p of draw.points) {
  if (!hogIn && p.x + SHEET.releaseX >= SHEET.nearHogX) hogIn = p.t;
  if (!hogOut && p.x + SHEET.releaseX >= SHEET.farHogX) hogOut = p.t;
}
console.log(`draw hog-to-hog: ${(hogOut - hogIn).toFixed(1)} s`);

for (const speed of [2.8, 3.3, 3.9, 4.4]) {
  const hit = traceSoloPath(0, 0, speed, 0, 1, { ignoreBounds: true, sampleEvery: 1 / 60 });
  const atTee = hit.points.find((p) => p.x >= buttonReach);
  console.log(`hit ${speed} m/s: curl at tee ${atTee ? atTee.y.toFixed(3) : '-'} m, arrives in ${atTee ? atTee.t.toFixed(1) : '-'} s at ${atTee ? 'speed?' : ''}`);
}

const swept = traceSoloPath(0, 0, drawSpeed, 0, 1, { ignoreBounds: true, sweepLevel: 1 });
console.log(`draw swept all the way: rest ${(swept.rest.x - draw.rest.x).toFixed(2)} m farther, curl ${swept.rest.y.toFixed(2)}`);

for (let w = 0; w <= 100; w += 10) {
  const d = weights.describeWeight(w);
  console.log(`weight ${w}: ${weights.speedForWeight(w).toFixed(3)} m/s  ${d.zone} / ${d.detail}`);
}

// Solver accuracy.
for (const target of [{ x: SHEET.farTeeX, y: 0 }, { x: SHEET.farTeeX - 1, y: 0.8 }, { x: SHEET.farTeeX + 1.2, y: -1.1 }]) {
  for (const spin of [1, -1]) {
    const shot = solver.solveDraw(target, spin);
    const v = solver.releaseVelocity(shot.speed, shot.angle);
    const path = traceSoloPath(RELEASE_POINT.x, RELEASE_POINT.y, v.vx, v.vy, spin, { ignoreBounds: true, dt: 1 / 240 });
    console.log(`draw to (${target.x.toFixed(2)}, ${target.y.toFixed(2)}) spin ${spin}: miss ${Math.hypot(path.rest.x - target.x, path.rest.y - target.y).toFixed(3)} m, angle ${(shot.angle * 180 / Math.PI).toFixed(2)} deg`);
  }
}
const hitShot = solver.solveHit({ x: SHEET.farTeeX, y: 0.5 }, -1, 3.3);
const hv = solver.releaseVelocity(hitShot.speed, hitShot.angle);
const hitPath = traceSoloPath(RELEASE_POINT.x, RELEASE_POINT.y, hv.vx, hv.vy, -1, { ignoreBounds: true, dt: 1 / 240, sampleEvery: 1 / 240 });
let closest = Infinity;
for (const p of hitPath.points) closest = Math.min(closest, Math.hypot(p.x - SHEET.farTeeX, p.y - 0.5));
console.log(`hit through (tee, 0.5): passes within ${closest.toFixed(3)} m`);
