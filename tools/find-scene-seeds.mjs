// Runs the screenshot scenes headlessly in Node (the session, rules, AI and physics need no DOM)
// for a range of seeds and reports which seeds reach each scene's moment and with what lie.
// Run: node tools/find-scene-seeds.mjs <scene> [firstSeed] [count]
const { createSession } = await import('../game/src/game/match-session.js');
const { createCamera } = await import('../game/src/game/rink-camera.js');
const { createIceEffects } = await import('../game/src/render/ice-effects.js');
const { createFrameStepper } = await import('../game/src/game/frame-stepper.js');
const { stageScene } = await import('../game/src/screenshot-scenes.js');

const scene = process.argv[2] ?? 'cover';
const first = Number(process.argv[3] ?? 1);
const count = Number(process.argv[4] ?? 8);
const silent = new Proxy({}, { get: () => () => {} });

for (let seed = first; seed < first + count; seed += 1) {
  const started = performance.now();
  const state = createSession(seed);
  const step = createFrameStepper({ state, camera: createCamera(), effects: createIceEffects(), audio: silent });
  const result = stageScene(scene, state, step);
  const extra = state.endResult ? ` result team ${state.endResult.team} +${state.endResult.points}` : '';
  console.log(`${scene} seed ${seed}: ${result.reached ? 'REACHED' : 'missed'} end ${result.end} throw ${result.throwIndex + 1} lie ${JSON.stringify(result.lie)}${extra} score ${state.match.totals.join('-')} (${((performance.now() - started) / 1000).toFixed(1)} s)`);
}
