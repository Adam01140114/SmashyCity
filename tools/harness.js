// Headless test harness for SmashyCity: serves the folder on a spare port, opens Chrome, gives a page.
//   const H = require('./harness'); const t = await H.start(); ... await t.close();
// Env: CHROME=path to Chrome, PUPPETEER=path to a puppeteer-core install (if it isn't in node_modules), HEADFUL=1.
'use strict';
const path = require('path'), http = require('http'), fs = require('fs');
let puppeteer;
try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require(process.env.PUPPETEER || path.join(require('os').homedir(), 'Documents/Bogo-GTA-wanted/tools/node_modules/puppeteer-core')); }
const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function serve(){
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}
const launch = (opts) => puppeteer.launch({ executablePath: CHROME, headless: process.env.HEADFUL ? false : 'new', protocolTimeout: 300000,
  args: [`--window-size=${opts.w || 1280},${opts.h || 720}`, '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
async function start(opts = {}){
  const srv = await serve(), port = srv.address().port;
  const browser = await launch(opts), more = [];
  const t = { srv, port, browser, base: `http://127.0.0.1:${port}`, errors: [] };
  // o.own: a browser of its own (online play: like a second computer, never a background tab)
  t.open = async (o = {}) => {
    const b = o.own ? await launch(opts) : browser; if (o.own) more.push(b);
    const page = await b.newPage(); await page.setViewport({ width: o.w || opts.w || 1280, height: o.h || opts.h || 720 });
    // (the game pauses when its window loses focus or is hidden; a headless window can "lose" it on a busy computer -
    // when Chrome's graphics process restarts - and then every test after waits on a paused game. Nothing here
    // tests that pause, so the page never hears of it.)
    await page.evaluateOnNewDocument(() => {
      addEventListener('blur', (e) => e.stopImmediatePropagation(), true);
      document.addEventListener('visibilitychange', (e) => e.stopImmediatePropagation(), true);
    });
    page.on('pageerror', (e) => t.errors.push('PAGEERR ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') t.errors.push('console ' + m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) t.errors.push('HTTP ' + r.status() + ' ' + r.url().replace(t.base, '')); });
    await page.goto(t.base + '/' + (o.query || opts.query || ''), { waitUntil: 'load' });
    await page.waitForFunction(() => window.SC && !document.body.classList.contains('loading'), { timeout: 30000 }).catch(() => {});
    return page;
  };
  t.page = await t.open();
  t.close = async () => { for (const b of [browser, ...more]) { try { await b.close(); } catch (e) {} } srv.close(); };
  return t;
}
async function shot(page, name){ fs.mkdirSync(path.join(__dirname, '.out'), { recursive: true }); await page.screenshot({ path: path.join(__dirname, '.out', name + '.png') }); }
module.exports = { start, shot, sleep, ROOT };
