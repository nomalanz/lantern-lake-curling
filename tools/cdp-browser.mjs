// Headless Chromium driven over the DevTools protocol, for the screenshot and play-test tools.
// This machine's browser refuses loopback (local network access checks), so pages open on a
// placeholder origin and every request is answered from game/ on disk through request
// interception: the same static files a server would send, and no network at all. Console
// errors, exceptions, failed loads and any request outside the game are collected as problems.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

export const ORIGIN = 'http://lantern-lake.test';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function connect(url) {
  const socket = new WebSocket(url);
  let nextId = 1;
  const pending = new Map();
  const listeners = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { ok, fail } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) fail(new Error(message.error.message));
      else ok(message.result);
    } else if (message.method) for (const listener of listeners) listener(message);
  });
  return new Promise((ready) => {
    socket.addEventListener('open', () =>
      ready({
        send: (method, params = {}) =>
          new Promise((ok, fail) => {
            const id = nextId++;
            pending.set(id, { ok, fail });
            socket.send(JSON.stringify({ id, method, params }));
          }),
        on: (listener) => listeners.push(listener),
        close: () => socket.close(),
      }),
    );
  });
}

function fileResponse(gameDir, url) {
  let path = decodeURIComponent(new URL(url).pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(gameDir, normalize(path)));
  if (!file.startsWith(gameDir + sep) || !existsSync(file) || !statSync(file).isFile()) return { responseCode: 404, body: '' };
  return { responseCode: 200, contentType: MIME[extname(file)] ?? 'application/octet-stream', body: readFileSync(file).toString('base64') };
}

/** Launch Chromium at 1280x720 serving `gameDir`; returns { cdp, problems, navigate, evaluate, screenshot, close }. */
export async function openGameBrowser(gameDir, { chromePath = '/opt/meta-chromium/chrome' } = {}) {
  const debugPort = 9300 + Math.floor(Math.random() * 600);
  const profile = `/tmp/lantern-chrome-${process.pid}-${debugPort}`;
  mkdirSync(profile, { recursive: true });
  // This Chromium build only starts with a WebGL domain allow-list; the game draws with canvas 2D,
  // so the list names a single unrelated domain and keeps WebGL locked down.
  const policyFile = join(profile, 'webgl-domains.txt');
  writeFileSync(policyFile, 'hatch-webgl-allowed-domains-v1\nexample.com\n');
  const policySha = createHash('sha256').update(readFileSync(policyFile)).digest('hex');
  const chrome = spawn(
    chromePath,
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', `--hatch-webgl-allowed-domains-file=${policyFile}`, `--hatch-webgl-allowed-domains-sha256=${policySha}`, `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--window-size=1280,720', 'about:blank'],
    { stdio: 'ignore' },
  );
  let pageUrl = null;
  for (let i = 0; i < 100 && !pageUrl; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      pageUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null;
    } catch {
      // Chrome is still starting.
    }
    if (!pageUrl) await sleep(200);
  }
  if (!pageUrl) {
    chrome.kill('SIGKILL');
    throw new Error('Chromium did not open its debugging port');
  }
  const cdp = await connect(pageUrl);
  const problems = [];
  cdp.on((message) => {
    if (message.method === 'Fetch.requestPaused') {
      const { requestId, request } = message.params;
      if (!request.url.startsWith(ORIGIN)) {
        problems.push(`blocked request outside the game: ${request.url}`);
        cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
        return;
      }
      const answer = fileResponse(gameDir, request.url);
      if (answer.responseCode !== 200) problems.push(`404 ${request.url}`);
      cdp.send('Fetch.fulfillRequest', { requestId, responseCode: answer.responseCode, responseHeaders: answer.contentType ? [{ name: 'Content-Type', value: answer.contentType }] : [], body: answer.body });
    }
    if (message.method === 'Runtime.exceptionThrown') problems.push(`exception: ${message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text}`);
    if (message.method === 'Runtime.consoleAPICalled' && (message.params.type === 'error' || message.params.type === 'warning')) problems.push(`console.${message.params.type}: ${message.params.args.map((a) => a.value ?? a.description).join(' ')}`);
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') problems.push(`log: ${message.params.entry.text} ${message.params.entry.url ?? ''}`);
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  const evaluate = async (expression) => (await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  return {
    cdp,
    problems,
    evaluate,
    navigate: (query) => cdp.send('Page.navigate', { url: `${ORIGIN}/${query}` }),
    /** A JPEG of the page, lowering quality until it fits in `maxBytes`. */
    async screenshot(maxBytes = 262144) {
      let quality = 90;
      let data;
      do {
        data = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality })).data, 'base64');
        quality -= 4;
      } while (data.length > maxBytes && quality > 40);
      return { data, quality: quality + 4 };
    },
    async close() {
      cdp.close();
      chrome.kill('SIGKILL');
      await sleep(300);
      rmSync(profile, { recursive: true, force: true });
    },
  };
}

export { sleep };
