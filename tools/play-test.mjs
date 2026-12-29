// Plays a whole match in headless Chromium through real input only: DevTools key, mouse and wheel
// events land on the canvas exactly as a player's would. The Loons throw with four styles in turn
// (mouse draw, the skip's call, keyboard-only guard, wheel-weighted takeout), sweep with Space or
// the mouse button, fast-forward the Ravens' stones with F, and open help, pause and mute on the
// way. The game state is only read (window.__lantern) to decide what to press and to check it.
// Run: node tools/play-test.mjs [--seed 5] [--ends 2] [--size 1280x720] [--out /tmp/lantern-play]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openGameBrowser, sleep } from './cdp-browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const seed = Number(option('--seed', '5'));
const ends = Number(option('--ends', '2'));
const [width, height] = option('--size', '1280x720').split('x').map(Number);
const outDir = resolve(option('--out', '/tmp/lantern-play'));
const TIME_LIMIT_MS = 20 * 60 * 1000;
mkdirSync(outDir, { recursive: true });

const KEYS = {
  Enter: ['Enter', 13], Space: [' ', 32], Escape: ['Escape', 27], Tab: ['Tab', 9],
  Digit1: ['1', 49], Digit2: ['2', 50], Digit4: ['4', 52],
  KeyD: ['d', 68], KeyF: ['f', 70], KeyH: ['h', 72], KeyM: ['m', 77], KeyP: ['p', 80], KeyT: ['t', 84],
};
const FAR_TEE = 40.234;

const browser = await openGameBrowser(join(root, 'game'));
const { cdp, evaluate } = browser;
const failures = [];
const log = (line) => console.log(line);
const expect = (ok, what) => {
  if (!ok) failures.push(what);
  log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`);
};

// Logical 1280x720 game pixels to page pixels (the canvas letterboxes to fit the window).
const fit = Math.min(width / 1280, height / 720);
const toPage = (p) => ({ x: (width - 1280 * fit) / 2 + p.x * fit, y: (height - 720 * fit) / 2 + p.y * fit });

async function keyDown(code) {
  const [key, vk] = KEYS[code];
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
async function keyUp(code) {
  const [key, vk] = KEYS[code];
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
async function press(code, holdMs = 60) {
  await keyDown(code);
  await sleep(holdMs);
  await keyUp(code);
  await sleep(60);
}
async function mouse(type, p, extra = {}) {
  const q = toPage(p);
  await cdp.send('Input.dispatchMouseEvent', { type, x: q.x, y: q.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
}
async function click(p) {
  await mouse('mouseMoved', p);
  await sleep(50);
  await mouse('mousePressed', p);
  await sleep(70);
  await mouse('mouseReleased', p);
  await sleep(60);
}
async function wheel(p, notches) {
  const q = toPage(p);
  for (let i = 0; i < Math.abs(notches); i += 1) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: q.x, y: q.y, deltaX: 0, deltaY: notches < 0 ? -100 : 100 });
    await sleep(15);
  }
}
/** Logical screen position of a point on the sheet, from the game's own camera. */
const sheetPoint = (x, y) => evaluate(`import('/src/game/rink-camera.js').then((m) => ({ x: m.worldToScreenX(window.__lantern.camera, ${x}), y: m.worldToScreenY(${y}) }))`);

async function snapshot() {
  return evaluate(`(() => {
    const s = window.__lantern?.state;
    if (!s) return null;
    const m = s.match;
    const team = m ? (m.throwIndex % 2 === 0 ? 1 - m.hammer : m.hammer) : -1;
    const aim = m ? s.aim[team] : null;
    return {
      phase: s.phase, phaseTime: s.phaseTime, paused: s.paused, helpOpen: s.helpOpen, ends: s.menu.ends,
      end: m ? m.endNumber : 0, throwIndex: m ? m.throwIndex : 0, hammer: m ? m.hammer : -1, team, human: m ? s.humans[team] : false,
      totals: m ? m.totals : [0, 0], linescore: m ? m.linescore : [[], []], finished: m ? m.finished : false, winner: m ? m.winner : -1,
      active: s.active ? { team: s.active.team, x: s.active.x, y: s.active.y, moving: s.active.moving, inPlay: s.active.inPlay } : null,
      sweepLevel: s.sweepLevel, fastForward: s.fastForward, hint: s.hint ? s.hint.label || s.hint.kind || 'call' : '', hintJob: Boolean(s.hintJob),
      aim: aim ? { x: aim.broom.x, y: aim.broom.y, weight: aim.weight, spin: aim.spin } : null,
      lie: s.lie ? s.lie.text : '', notice: s.notice ? s.notice.title : '', releaseNote: s.releaseNote || '',
      endResult: s.endResult, preview: Boolean(s.preview),
      stones: m ? m.stones.filter((st) => st.delivered && st.inPlay).map((st) => ({ team: st.team, x: st.x, y: st.y })) : [],
    };
  })()`);
}
async function waitFor(test, what, timeoutMs = 60000) {
  const started = Date.now();
  for (;;) {
    const s = await snapshot();
    if (s && test(s)) return s;
    if (Date.now() - started > timeoutMs) throw new Error(`timed out waiting for ${what} (phase ${s?.phase})`);
    await sleep(50);
  }
}
async function grab(name) {
  const { data } = await browser.screenshot();
  writeFileSync(join(outDir, name), data);
}

// The Loons' four throwing styles; each returns how this stone should be swept.
const STYLES = [
  async function mouseDraw(s) {
    await press('Digit2');
    const target = await sheetPoint(FAR_TEE, -s.aim.spin * 1.0 + (s.throwIndex % 3 - 1) * 0.3);
    await click(target);
    return { by: 'Space', from: 14, to: 27 };
  },
  async function skipsCall() {
    await press('KeyT');
    const ready = await waitFor((n) => n.hint || n.phase !== 'aim', "the skip's call", 15000);
    log(`    skip's call: ${ready.hint} (weight ${ready.aim.weight.toFixed(0)}, turn ${ready.aim.spin > 0 ? 'in' : 'out'})`);
    await press('Space');
    return ready.aim.weight < 60 ? { by: 'mouse', from: 20, to: 29 } : null;
  },
  async function keyboardGuard(s) {
    const spinBefore = s.aim.spin;
    await press('Tab');
    await press('Digit1');
    await press('KeyD', 260);
    const after = await snapshot();
    expect(after.aim.spin === -spinBefore, 'Tab flips the turn');
    await press('Enter');
    return null;
  },
  async function wheelTakeout(s) {
    const theirs = s.stones.filter((st) => st.team !== s.team && Math.hypot(st.x - FAR_TEE, st.y) < 2.2);
    if (theirs.length === 0) return STYLES[1](s);
    const shot = theirs.sort((a, b) => Math.hypot(a.x - FAR_TEE, a.y) - Math.hypot(b.x - FAR_TEE, b.y))[0];
    const spot = await sheetPoint(shot.x, shot.y);
    await mouse('mouseMoved', spot);
    await sleep(80);
    const before = (await snapshot()).aim.weight;
    await wheel(spot, -Math.ceil(82 - before));
    const after = await snapshot();
    expect(after.aim.weight > before + 20, `wheel raises the weight (${before.toFixed(0)} -> ${after.aim.weight.toFixed(0)})`);
    await press('Space');
    return null;
  },
];

const started = Date.now();
let style = 0;
let sawHelp = false;
let sweepPeak = 0;
let endsSeen = 0;
let throwsSeen = 0;
let holding = '';
try {
  if (width !== 1280 || height !== 720) await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await browser.navigate(`?seed=${seed}`);
  await waitFor((s) => s.phase === 'title', 'the title screen', 15000);
  await sleep(800);
  await grab('00-title.jpg');
  log(`title screen up (seed ${seed}, window ${width}x${height})`);
  await press(`Digit${ends}`);
  expect((await snapshot()).ends === ends, `title: ${ends} ends chosen with the number key`);
  await press('Enter');
  const toss = await waitFor((s) => s.phase === 'toss', 'the coin toss', 5000);
  log(`coin toss: ${toss.hammer === 0 ? 'Loons' : 'Ravens'} take the hammer`);
  await sleep(700);
  await press('Space');

  let lastThrow = '';
  for (;;) {
    if (Date.now() - started > TIME_LIMIT_MS) throw new Error('the match did not finish in time');
    const s = await snapshot();
    const throwKey = `${s.end}:${s.throwIndex}`;
    const bad = s.stones.filter((st) => !Number.isFinite(st.x) || !Number.isFinite(st.y) || Math.abs(st.y) > 2.4 || st.x > 45.8);
    if (bad.length) throw new Error(`a stone in play is off the sheet: ${JSON.stringify(bad)}`);

    if (s.phase === 'aim' && s.human && throwKey !== lastThrow && s.phaseTime > 1.2) {
      lastThrow = throwKey;
      throwsSeen += 1;
      if (!sawHelp && s.throwIndex >= 2) {
        sawHelp = true;
        await press('KeyH');
        expect((await snapshot()).helpOpen, 'H opens the guide');
        await sleep(400);
        await grab('02-help.jpg');
        await press('Escape');
        expect(!(await snapshot()).helpOpen, 'Esc closes the guide');
        await press('KeyP');
        const paused = await snapshot();
        expect(paused.paused, 'P pauses');
        await sleep(400);
        await grab('03-pause.jpg');
        await sleep(300);
        expect((await snapshot()).phaseTime === paused.phaseTime, 'the clock stops while paused');
        await press('KeyP');
        expect(!(await snapshot()).paused, 'P resumes');
        await press('KeyM');
        await press('KeyM');
      }
      const pick = STYLES[style % STYLES.length];
      style += 1;
      log(`end ${s.end} stone ${s.throwIndex + 1}: Loons, ${pick.name}`);
      if (throwsSeen === 1) await grab('01-first-aim.jpg');
      const sweep = await pick(s);
      const thrown = await waitFor((n) => n.phase !== 'aim', 'the release', 8000);
      expect(thrown.phase === 'deliver' || thrown.phase === 'run', `${pick.name} released the stone`);
      if (sweep) {
        await waitFor((n) => n.phase === 'run' && n.active && n.active.x >= sweep.from, 'the stone to reach the sweepers', 30000);
        if (sweep.by === 'Space') await keyDown('Space');
        else await mouse('mousePressed', { x: 640, y: 380 });
        holding = sweep.by;
        let swept = 0;
        let shotTaken = false;
        for (;;) {
          const n = await snapshot();
          swept = Math.max(swept, n.sweepLevel);
          if (!shotTaken && n.sweepLevel > 0.9) {
            shotTaken = true;
            await grab(`sweep-${String(throwsSeen).padStart(2, '0')}.jpg`);
          }
          if (n.phase !== 'run' || !n.active || n.active.x >= sweep.to || !n.active.moving) break;
          await sleep(40);
        }
        if (sweep.by === 'Space') await keyUp('Space');
        else await mouse('mouseReleased', { x: 640, y: 380 });
        holding = '';
        sweepPeak = Math.max(sweepPeak, swept);
        expect(swept > 0.9, `${sweep.by === 'Space' ? 'holding Space' : 'holding the mouse button'} sweeps (level ${swept.toFixed(2)})`);
      }
      const settled = await waitFor((n) => n.phase === 'settle' || n.phase === 'end-review', 'the stone to settle', 60000);
      log(`    ${settled.releaseNote || 'released'}; ${settled.notice && settled.notice !== `END ${s.end}` ? `${settled.notice}; ` : ''}${settled.lie || ''}`);
      continue;
    }
    if (s.phase === 'run' && !s.human && !holding) {
      await keyDown('KeyF');
      holding = 'KeyF';
      if ((await snapshot()).fastForward !== true) failures.push('F did not fast-forward');
    } else if (holding === 'KeyF' && s.phase !== 'run') {
      await keyUp('KeyF');
      holding = '';
    }
    if (s.phase === 'settle' && s.phaseTime > 0.5 && !s.human) await press('Space');
    if (s.phase === 'end-review' && s.phaseTime > 1.6) {
      endsSeen += 1;
      const r = s.endResult;
      log(`END ${s.end} scored: ${r.team < 0 ? 'blank end' : `${r.team === 0 ? 'Loons' : 'Ravens'} ${r.points}`}`);
      await grab(`end-${s.end}.jpg`);
      await press('Space');
      const next = await waitFor((n) => n.phase !== 'end-review', 'the next end', 10000);
      log(`    linescore Loons ${next.linescore[0].join(' ')} = ${next.totals[0]} | Ravens ${next.linescore[1].join(' ')} = ${next.totals[1]}`);
      expect(next.linescore[0].length === s.end, `end ${s.end} recorded in the linescore`);
      if (r.team >= 0 && !next.finished) expect(next.hammer === 1 - r.team, 'the hammer passes to the team that did not score');
      continue;
    }
    if (s.phase === 'match-over') {
      await sleep(1500);
      await grab('match-over.jpg');
      log(`MATCH OVER: ${s.winner === 0 ? 'Loons' : 'Ravens'} win ${s.totals[0]}-${s.totals[1]} after ${s.end} ends`);
      expect(s.totals[s.winner] > s.totals[1 - s.winner], 'the winner has more points');
      await press('Enter');
      expect((await waitFor((n) => n.phase === 'toss', 'the rematch', 5000)).phase === 'toss', 'Enter starts a rematch');
      break;
    }
    await sleep(60);
  }
} catch (error) {
  failures.push(String(error.message ?? error));
  await grab('failure.jpg').catch(() => {});
} finally {
  const problems = [...browser.problems];
  await browser.close();
  log(`\n${throwsSeen} Loons stones thrown, ${endsSeen} ends reviewed, peak sweep ${sweepPeak.toFixed(2)}, ${((Date.now() - started) / 1000).toFixed(0)} s`);
  for (const problem of problems) log(`page problem: ${problem}`);
  for (const failure of failures) log(`FAILED: ${failure}`);
  log(failures.length + problems.length === 0 ? 'PLAY-TEST PASSED' : 'PLAY-TEST FAILED');
  log(`probe screenshots in ${outDir}`);
  process.exitCode = failures.length + problems.length === 0 ? 0 : 1;
}
