// Takes the entry's screenshots: opens each query from shots.json in headless Chromium at
// 1280x720 (see cdp-browser.mjs for how game/ is served), waits for window.__shotReady, reports
// console errors and failed loads, and saves a JPEG under 256 KiB.
// Run: node tools/capture-screenshots.mjs [--out screenshots] [--only 1-cover.jpg] [--query "?shot=aim&seed=3" --name test.jpg]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openGameBrowser, sleep } from './cdp-browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const outDir = resolve(root, option('--out', 'screenshots'));
const only = option('--only', null);

let shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
if (option('--query', null)) shots = [{ name: option('--name', 'probe.jpg'), query: option('--query'), wait: Number(option('--wait', '1500')) }];
if (only) shots = shots.filter((shot) => shot.name === only);
mkdirSync(outDir, { recursive: true });

let failed = false;
const browser = await openGameBrowser(join(root, 'game'));
try {
  for (const shot of shots) {
    browser.problems.length = 0;
    const started = Date.now();
    await browser.navigate(shot.query);
    const readyCheck = shot.query.includes('shot=') ? 'window.__shotReady === true' : `performance.now() > ${shot.wait ?? 1500}`;
    let ready = false;
    for (let i = 0; i < 1800 && !ready; i += 1) {
      await sleep(100);
      ready = (await browser.evaluate(readyCheck)) === true;
    }
    if (!ready) {
      console.error(`${shot.name}: not ready after 180 s`);
      failed = true;
    }
    const { data, quality } = await browser.screenshot();
    writeFileSync(join(outDir, shot.name), data);
    console.log(`${shot.name}: ${data.length} bytes (quality ${quality}) in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    for (const problem of browser.problems) console.log(`  ${problem}`);
    if (browser.problems.length > 0) failed = true;
  }
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
