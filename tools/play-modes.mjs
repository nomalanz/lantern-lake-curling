// Plays the other ways to play through real input in headless Chromium: every skills challenge
// drill (eight stones each, the skip's call then Space) and a two-player hotseat match where both
// clubs are thrown from the same keyboard. Clicks land on the title buttons where the menu draws
// them; the game state is only read (window.__lantern) to wait and to check the results.
// Run: node tools/play-modes.mjs [--seed 7] [--out /tmp/lantern-modes] [--only skills|duo|tour]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openGameBrowser, sleep } from './cdp-browser.mjs';

const { titleButtons, matchOverButtons, matchOverKind } = await import('../game/src/input/menu-layout.js');
const { DRILLS, DRILL_STONES, drillStars } = await import('../game/src/game/skills-drills.js');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const seed = Number(option('--seed', '7'));
const only = option('--only', null);
const outDir = resolve(option('--out', '/tmp/lantern-modes'));
mkdirSync(outDir, { recursive: true });

const KEYS = { Space: [' ', 32], KeyT: ['t', 84], KeyF: ['f', 70] };
const browser = await openGameBrowser(join(root, 'game'));
const { cdp, evaluate } = browser;
const failures = [];
const expect = (ok, what) => {
  if (!ok) failures.push(what);
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`);
};

async function key(type, code) {
  const [k, vk] = KEYS[code];
  await cdp.send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
async function press(code) {
  await key('keyDown', code);
  await sleep(60);
  await key('keyUp', code);
  await sleep(60);
}
async function click(x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(40);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(60);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(120);
}
async function clickButton(buttons, action, value) {
  const button = buttons.find((b) => b.action === action && (value === undefined || b.value === value));
  await click(button.x + button.w / 2, button.y + button.h / 2);
}
const read = (expr) => evaluate(`(() => { const s = window.__lantern.state; return ${expr}; })()`);
async function waitFor(expr, ms = 120000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await read(expr)) return true;
    await sleep(100);
  }
  return false;
}

/** Throw every human stone with the skip's call, fast-forward the run, skip the pauses, until the result. */
async function playOut(label) {
  let throws = 0;
  while ((await read('s.phase')) !== 'match-over') {
    const phase = await read('s.phase');
    if (phase === 'aim' && (await read('s.humans[window.__lantern.state.match.throwIndex % 2 === 0 ? 1 - s.match.hammer : s.match.hammer]'))) {
      await press('KeyT');
      if (!(await waitFor('s.hint !== null && s.hintJob === null', 30000))) {
        expect(false, `${label}: the skip's call arrived`);
        return throws;
      }
      await press('Space');
      throws += 1;
      await waitFor("s.phase === 'run'", 10000);
      await key('keyDown', 'KeyF');
      await waitFor("s.phase !== 'run'", 60000);
      await key('keyUp', 'KeyF');
    } else if (phase === 'settle' || phase === 'end-review' || phase === 'toss') {
      await press('Space');
      await sleep(150);
    } else {
      await sleep(100);
    }
  }
  return throws;
}

await browser.navigate(`?seed=${seed}`);
await waitFor('s.phase === "title"', 10000);

if (only !== 'duo' && only !== 'tour') {
  for (const drill of Object.keys(DRILLS)) {
    console.log(`skills challenge: ${DRILLS[drill].name}`);
    await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'mode', 'skills');
    await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'drill', drill);
    if (drill === 'comeAround') {
      await sleep(150);
      writeFileSync(join(outDir, 'skills-title.jpg'), (await browser.screenshot()).data);
    }
    await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'start');
    expect(await read(`s.mode === 'skills' && s.drill && s.drill.key === '${drill}'`), 'the challenge started from the title buttons');
    const throws = await playOut(drill);
    const card = await read('s.drill');
    const rec = await read('s.drillRecord');
    const expectedStars = drillStars(card.total);
    expect(throws === DRILL_STONES, `eight stones thrown (${throws})`);
    expect(card.scores.length === DRILL_STONES && card.scores.reduce((a, b) => a + b, 0) === card.total, `the card adds up: ${card.scores.join(' ')} = ${card.total}`);
    expect(card.scores.every((p) => p >= 0 && p <= 4), 'every stone scored 0 to 4');
    expect(rec && rec.best === card.total && rec.stars === expectedStars && rec.earnedStars === expectedStars, `stars & best recorded (${rec?.best}, ${rec?.stars}*)`);
    const stored = await evaluate(`JSON.parse(localStorage.getItem('lantern-lake.progress.v1') || '{}')`);
    expect(stored.drills && stored.drills[drill] && stored.drills[drill].best === card.total && stored.drills[drill].stars === expectedStars, `saved in localStorage (${drill}: ${stored.drills?.[drill]?.best}, ${stored.drills?.[drill]?.stars}*)`);
    writeFileSync(join(outDir, `skills-${drill}.jpg`), (await browser.screenshot()).data);
    await clickButton(matchOverButtons(true), 'title');
    await waitFor('s.phase === "title"', 5000);
  }
}

if (only !== 'skills' && only !== 'tour') {
  console.log('two players, hotseat, 2 ends');
  await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'mode', 'duo');
  await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'ends', 2);
  await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'start');
  expect(await read("s.mode === 'duo' && s.humans[0] && s.humans[1]"), 'both clubs are human');
  const throws = await playOut('duo');
  const match = await read('s.match');
  expect(throws === match.linescore[0].length * 16, `every stone of both clubs thrown by the players (${throws} over ${match.linescore[0].length} ends)`);
  expect(match.finished && match.winner >= 0 && match.totals[0] !== match.totals[1], `a result: ${match.totals.join('-')} lines ${JSON.stringify(match.linescore)}`);
  writeFileSync(join(outDir, 'duo-result.jpg'), (await browser.screenshot()).data);
  await clickButton(matchOverButtons('match'), 'title');
  await waitFor('s.phase === "title"', 5000);
}

if (only !== 'skills' && only !== 'duo') {
  console.log('lantern tour: night 1 vs Wren (2 ends)');
  await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'mode', 'tour');
  await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'ends', 2);
  await clickButton(titleButtons(await read('s.menu'), await read('s.progress.tour')), 'start');
  expect(await read("s.mode === 'tour' && s.tour && s.tour.night === 0 && s.skipKey === 'steady'"), 'tour started on night 1 vs Wren');
  if (await waitFor("s.phase === 'aim' && s.humans[s.match.throwIndex % 2 === 0 ? 1 - s.match.hammer : s.match.hammer]", 10000)) {
    await sleep(300);
    writeFileSync(join(outDir, 'tour-play.jpg'), (await browser.screenshot()).data);
  }
  await playOut('tour-night-1');
  const match = await read('s.match');
  const tour = await read('s.tour');
  const won = match.winner === 0;
  expect(match.finished && tour.results[0] !== null && tour.wins[0] === won, `night 1 recorded honestly (${won ? 'won, lantern lit' : 'lost, retry'} ${match.totals.join('-')})`);
  const stored = await evaluate(`JSON.parse(localStorage.getItem('lantern-lake.progress.v1') || '{}')`);
  expect(stored.tour && stored.tour.wins[0] === won && stored.tour.results[0]?.loons === match.totals[0], 'tour progress persisted to localStorage');
  writeFileSync(join(outDir, 'tour-result.jpg'), (await browser.screenshot()).data);
  await clickButton(matchOverButtons(matchOverKind({ drill: null, tour, match })), 'title');
  await waitFor('s.phase === "title"', 5000);
  await sleep(200);
  writeFileSync(join(outDir, 'tour-title-after.jpg'), (await browser.screenshot()).data);
}

expect(browser.problems.length === 0, `no page problems${browser.problems.length ? ': ' + browser.problems.join('; ') : ''}`);
await browser.close();
console.log(failures.length ? `FAILED: ${failures.length}` : 'PASSED');
process.exitCode = failures.length ? 1 : 0;
