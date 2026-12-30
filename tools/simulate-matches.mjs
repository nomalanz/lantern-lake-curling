// Plays whole AI-versus-AI matches headlessly with the game's own rules, physics, planner and
// sweepers, and prints each end, the shots called and how long planning took.
// With a skip style the Ravens (team 1) play in it, and the shot kinds are counted per club.
// Run: node tools/simulate-matches.mjs [matches] [level] [steady|hitter|architect]
const { createSeededRandom } = await import('../game/src/core/seeded-random.js');
const rules = await import('../game/src/core/match-rules.js');
const { RELEASE_POINT } = await import('../game/src/core/sheet-geometry.js');
const { stepStones, anyStoneMoving } = await import('../game/src/core/stone-physics.js');
const { releaseVelocity } = await import('../game/src/core/shot-solver.js');
const { planShot, buildThrowContext, AI_LEVELS } = await import('../game/src/ai/shot-planner.js');
const { decideSweep } = await import('../game/src/ai/sweep-controller.js');

const { styledLevel } = await import('../game/src/ai/skip-styles.js');

const matches = Number(process.argv[2] ?? 2);
const level = AI_LEVELS[process.argv[3] ?? 'provincial'];
const style = process.argv[4] ?? null;
const levels = [level, style ? styledLevel(level, style) : level];
const kinds = {};
const kindsByClub = [{}, {}];
let planMs = 0;
let plans = 0;
let hammerScores = 0;
let steals = 0;
let blanks = 0;
let ends = 0;
let liveAtEnd = 0;
let liveMid = 0;
let midSamples = 0;

for (let m = 0; m < matches; m += 1) {
  const random = createSeededRandom(1000 + m);
  const match = rules.createMatch({ endsPlanned: 4, firstHammer: m % 2 });
  while (!match.finished) {
    while (!rules.isEndComplete(match)) {
      const team = rules.currentThrower(match);
      const stone = rules.nextStoneFor(match, team);
      const ctx = buildThrowContext(match, team);
      const t0 = performance.now();
      const plan = planShot(match.stones, stone.id, ctx, levels[team], random);
      kindsByClub[team][plan.kind] = (kindsByClub[team][plan.kind] ?? 0) + 1;
      planMs += performance.now() - t0;
      plans += 1;
      kinds[plan.kind] = (kinds[plan.kind] ?? 0) + 1;
      const before = rules.snapshotStones(match.stones);
      const speed = plan.deliverSpeed * (1 + random.gaussian(level.weightError));
      const angle = plan.angle + random.gaussian(level.lineError);
      const v = releaseVelocity(speed, angle);
      Object.assign(stone, { x: RELEASE_POINT.x, y: RELEASE_POINT.y, vx: v.vx, vy: v.vy, spin: plan.spin, inPlay: true, moving: true, delivered: true });
      let time = 0;
      let sweepLevel = 0;
      let sweptSeconds = 0;
      while (anyStoneMoving(match.stones) && time < 60) {
        if (Math.round(time * 240) % 24 === 0) sweepLevel = decideSweep(stone, plan, match.stones);
        stepStones(match.stones, 1 / 240, { stoneId: stone.id, level: sweepLevel }, null);
        if (sweepLevel) sweptSeconds += 1 / 240;
        time += 1 / 240;
      }
      const violation = rules.judgeDelivery(match.stones, stone, before, match.throwIndex);
      if (m === 0) console.log(`  E${match.endNumber} #${match.throwIndex + 1} team ${team}: ${plan.label} (${plan.kind}, ${plan.turnName}) value ${plan.value.toFixed(2)} swept ${sweptSeconds.toFixed(1)}s ${violation ? 'VIOLATION ' + violation : ''}`);
      if (match.throwIndex >= 8 && match.throwIndex <= 12) {
        liveMid += match.stones.filter((s) => s.inPlay).length;
        midSamples += 1;
      }
      match.throwIndex += 1;
    }
    liveAtEnd += match.stones.filter((s) => s.inPlay).length;
    const result = rules.scoreEnd(match.stones);
    const hammer = match.hammer;
    ends += 1;
    if (result.team === -1) blanks += 1;
    else if (result.team === hammer) hammerScores += 1;
    else steals += 1;
    console.log(`match ${m} end ${match.endNumber}: ${result.team === -1 ? 'blank' : `team ${result.team} scores ${result.points}`} (hammer was team ${hammer})`);
    rules.recordEnd(match, result);
  }
  console.log(`match ${m} final ${match.totals.join('-')} winner team ${match.winner} lines ${JSON.stringify(match.linescore)}`);
}
console.log(`plans: ${plans}, mean ${(planMs / plans).toFixed(0)} ms; ends ${ends}: hammer scored ${hammerScores}, steals ${steals}, blanks ${blanks}`);
console.log('shot kinds', kinds);
console.log(`stones in play: after throws 9-13 ${(liveMid / midSamples).toFixed(1)}, at end of end ${(liveAtEnd / ends).toFixed(1)}`);
if (style) {
  console.log('Loons (plain) shot kinds', kindsByClub[0]);
  console.log(`Ravens (${style}) shot kinds`, kindsByClub[1]);
}
