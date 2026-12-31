#!/usr/bin/env node
/* Opens the running app at phone, tablet and desktop widths and fails on layout problems.
 *
 *   node responsive-check.cjs PAGES.txt [--start "npm run dev"] [--storage state.json] [--shots DIR] [--widths 1440]
 *
 * PAGES.txt: one full URL per line, # for comments. --storage is a Playwright
 * storage state, for pages behind sign-in. Needs playwright-core in the current
 * folder or ./.design-tools.
 */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { createRequire } = require('module');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args.splice(i, 2)[1]; };
const start = opt('--start'), storageState = opt('--storage'), shots = opt('--shots', 'docs/qa/screenshots/layout');
const WIDTHS = opt('--widths', '360,768,1024,1440').split(',').map(Number);
const stop = msg => { console.error(msg); process.exit(2); };
if (!args[0] || !fs.existsSync(args[0])) stop('usage: responsive-check.cjs PAGES.txt [--start CMD] [--storage FILE] [--shots DIR]');
const pages = fs.readFileSync(args[0], 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
if (!pages.length) stop(`${args[0]} lists no pages`);

let chromium;
for (const d of ['.', '.design-tools']) try { ({ chromium } = createRequire(path.resolve(d, 'x.js'))('playwright-core')); break; } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
if (!chromium) stop('Missing playwright-core. Run: npm i --prefix .design-tools playwright-core');

/* runs inside the page */
function inspect(width) {
  const out = [], name = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList[0] ? '.' + e.classList[0] : '')) + ` "${(e.getAttribute('aria-label') || e.textContent || e.getAttribute('alt') || '').trim().slice(0, 30)}"`;
  const meta = document.querySelector('meta[name=viewport]');
  if (width < 1024 && (!meta || !/width\s*=\s*device-width/.test(meta.content))) out.push('no <meta name="viewport" content="width=device-width, initial-scale=1">');
  const wide = document.documentElement.scrollWidth;
  if (wide > width + 1) out.push(`page is ${wide}px wide`);
  for (const e of document.body.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.width <= 1 || r.height <= 1 || s.visibility !== 'visible' || +s.opacity === 0) continue;
    const control = e.matches('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab]');
    const content = control || e.matches('img,video') || [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (!content) continue;
    let srOnly = false; // inside a 1px clipped box: hidden on purpose, for screen readers only
    for (let p = e; p && !srOnly; p = p.parentElement) { const b = p.getBoundingClientRect(); srOnly = b.width <= 1 && b.height <= 1 && /hidden|clip/.test(getComputedStyle(p).overflow); }
    if (srOnly) continue;
    if (width <= 768 && control && (r.width < 24 || r.height < 24) && !(e.tagName === 'A' && s.display === 'inline') && !(/^(checkbox|radio)$/.test(e.type) && (s.appearance !== 'none' || [...e.labels].some(l => l.getBoundingClientRect().height >= 24)))) out.push(`control under 24px: ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.right <= 0 || r.left >= width) continue; // closed off-screen menus
    if (s.textOverflow === 'ellipsis') continue;
    let cut = r.left < -1 || r.right > width + 1;
    for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const c = getComputedStyle(p);
      if (/auto|scroll/.test(c.overflowX)) { cut = false; break; } // the user can scroll to it
      if (c.textOverflow === 'ellipsis') { cut = false; break; }
      const b = p.getBoundingClientRect();
      if (/hidden|clip/.test(c.overflowX) && (r.right > b.right + 1 || r.left < b.left - 1)) { cut = true; break; }
    }
    if (cut) out.push(`cut off: ${name(e)}`);
  }
  return [...new Set(out)];
}

(async () => {
  let server, browser, code = 1;
  const up = () => fetch(pages[0]).then(() => true, () => false);
  try {
    const running = await up();
    if (running) console.log(`Testing the server already running at ${pages[0]}; make sure it is this app.`);
    if (start && !running) {
      server = spawn(start, { shell: true, detached: true, stdio: 'ignore' });
      for (let i = 0; i < 120 && !await up(); i++) await new Promise(r => setTimeout(r, 1000));
    }
    if (!await up()) throw new Error(`nothing answers at ${pages[0]}`);
    let err;
    for (const p of [process.env.CHROME_PATH, undefined, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']) {
      if (p !== undefined && !fs.existsSync(p)) continue;
      try { browser = await chromium.launch({ executablePath: p }); break; } catch (e) { err = e; }
    }
    if (!browser) throw new Error('No usable Chromium browser: ' + err);
    fs.mkdirSync(shots, { recursive: true });
    let bad = 0;
    for (const [i, url] of pages.entries()) for (const width of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 1024, hasTouch: width < 1024, reducedMotion: 'reduce', storageState });
      const page = await ctx.newPage(), res = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      const found = !res || res.status() < 400 ? [] : [`HTTP ${res.status()}`];
      const at = new URL(page.url()).pathname, want = new URL(url).pathname;
      if (at.replace(/\/$/, '') !== want.replace(/\/$/, '')) found.push(`redirected to ${at}; list the final address, or pass --storage for signed-in pages`);
      found.push(...await page.evaluate(inspect, width));
      await page.screenshot({ path: path.join(shots, `${i + 1}-${width}.png`), fullPage: true });
      if (found.length) { bad += found.length; console.log(`${url} at ${width}px:\n  - ${found.slice(0, 10).join('\n  - ')}${found.length > 10 ? `\n  - and ${found.length - 10} more` : ''}`); }
      await ctx.close();
    }
    console.log(bad ? `LAYOUT: ${bad} problem(s)` : `LAYOUT: OK (${pages.length} page(s) at ${WIDTHS.join(', ')}px)`);
    code = bad ? 1 : 0;
  } catch (e) { console.error(e.message); code = 2; }
  if (browser) await browser.close().catch(() => {});
  if (server) try { process.kill(-server.pid); } catch (e) { server.kill(); }
  process.exit(code);
})();
