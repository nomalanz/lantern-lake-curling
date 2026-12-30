// Plays the other ways to play through real input in headless Chromium: every skills challenge
// drill (eight stones each, the skip's call then Space) and a two-player hotseat match where both
// clubs are thrown from the same keyboard. Clicks land on the title buttons where the menu draws
// them; the game state is only read (window.__lantern) to wait and to check the results.
// Run: node tools/play-modes.mjs [--seed 7] [--out /tmp/lantern-modes] [--only skills|duo]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openGameBrowser, sleep } from './cdp-browser.mjs';

const { titleButtons, matchOverButtons } = await import('../game/src/input/menu-layout.js');
const { DRILLS, DRILL_STONES } = await import('../game/src/game/skills-drills.js');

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

if (only !== 'duo') {
  for (const drill of Object.keys(DRILLS)) {
    console.log(`skills challenge: ${DRILLS[drill].name}`);
    await clickButton(titleButtons(await read('s.menu')), 'mode', 'skills');
    await clickButton(titleButtons(await read('s.menu')), 'drill', drill);
    await clickButton(titleButtons(await read('s.menu')), 'start');
    expect(await read(`s.mode === 'skills' && s.drill && s.drill.key === '${drill}'`), 'the challenge started from the title buttons');
    const throws = await playOut(drill);
    const card = await read('s.drill');
    expect(throws === DRILL_STONES, `eight stones thrown (${throws})`);
    expect(card.scores.length === DRILL_STONES && card.scores.reduce((a, b) => a + b, 0) === card.total, `the card adds up: ${card.scores.join(' ')} = ${card.total}`);
    expect(card.scores.every((p) => p >= 0 && p <= 4), 'every stone scored 0 to 4');
    writeFileSync(join(outDir, `skills-${drill}.jpg`), (await browser.screenshot()).data);
    await clickButton(matchOverButtons(true), 'title');
    await waitFor('s.phase === "title"', 5000);
  }
}

if (only !== 'skills') {
  console.log('two players, hotseat, 2 ends');
  await clickButton(titleButtons(await read('s.menu')), 'mode', 'duo');
  await clickButton(titleButtons(await read('s.menu')), 'ends', 2);
  await clickButton(titleButtons(await read('s.menu')), 'start');
  expect(await read("s.mode === 'duo' && s.humans[0] && s.humans[1]"), 'both clubs are human');
  const throws = await playOut('duo');
  const match = await read('s.match');
  expect(throws === match.linescore[0].length * 16, `every stone of both clubs thrown by the players (${throws} over ${match.linescore[0].length} ends)`);
  expect(match.finished && match.winner >= 0 && match.totals[0] !== match.totals[1], `a result: ${match.totals.join('-')} lines ${JSON.stringify(match.linescore)}`);
  writeFileSync(join(outDir, 'duo-result.jpg'), (await browser.screenshot()).data);
}

expect(browser.problems.length === 0, `no page problems${browser.problems.length ? ': ' + browser.problems.join('; ') : ''}`);
await browser.close();
console.log(failures.length ? `FAILED: ${failures.length}` : 'PASSED');
process.exitCode = failures.length ? 1 : 0;
