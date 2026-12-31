#!/usr/bin/env node
/* Uses an HTML file in a real browser: opens every screen it can reach,
 * measures the design, tests it, and captures layers for Figma.
 *
 *   node design-scan.cjs FILE.html|FOLDER OUTDIR [--max-states 60] [--no-explore] [--theme dark] [--jobs 4] [--widths 1440,768,360]
 *
 * Needs playwright-core and axe-core installed in the current folder or in
 * ./.design-tools (npm i --prefix .design-tools playwright-core axe-core).
 * With a folder, every .html file in it is a page and a starting screen.
 * Writes OUTDIR/scan.json, layers.json, icons/ and shots/.
 */
const fs = require('fs'), path = require('path');
const { createRequire } = require('module');

function dep(name) {
  for (const d of ['.', '.design-tools']) {
    try { return createRequire(path.resolve(d, 'x.js'))(name); } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
  console.error(`Missing ${name}. Run: npm i --prefix .design-tools playwright-core axe-core`);
  process.exit(2);
}

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args.splice(i, 2)[1]; };
const maxStates = +opt('--max-states', 60);
const noExplore = args.includes('--no-explore') && args.splice(args.indexOf('--no-explore'), 1);
const theme = opt('--theme', ''), jobs = Math.max(1, +opt('--jobs', 4));
const [file, out] = args;
if (!file || !out) { console.error('usage: design-scan.cjs FILE.html OUTDIR'); process.exit(2); }
const WIDTHS = opt('--widths', '1440,768,360').split(',').map(Number), ORIGIN = 'http://template.localhost';
const isDir = fs.statSync(file).isDirectory();
const root = isDir ? path.resolve(file) : path.dirname(path.resolve(file));
// Same rule as inventory.py: every .html file, index.html first.
const htmlIn = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory()
  ? (/^(node_modules|__MACOSX|\..*)$/.test(d.name) ? [] : htmlIn(path.join(dir, d.name)))
  : /\.html?$/i.test(d.name) && !d.name.startsWith('._') ? [path.relative(root, path.join(dir, d.name)).split(path.sep).join('/')] : []);
const pages = isDir ? htmlIn(root).sort((a, b) => (b === 'index.html') - (a === 'index.html') || (a < b ? -1 : 1)) : [path.basename(file)];
if (!pages.length) { console.error('No .html files in ' + file); process.exit(2); }
const urlOf = p => '/' + p.split('/').map(encodeURIComponent).join('/');

/* ---------- code that runs inside the page ---------- */
function initPage() {
  const seen = new WeakSet(), add = EventTarget.prototype.addEventListener;
  window.__delegated = 0;
  EventTarget.prototype.addEventListener = function (type, ...r) {
    if (/^(click|mousedown|pointerdown|pointerup|mouseup|dblclick|dragstart)$/.test(type)) {
      if (this instanceof Element && this !== document.body) seen.add(this);
      else window.__delegated++;
    }
    return add.call(this, type, ...r);
  };
  window.__hasListener = e => seen.has(e);
  window.__visible = e => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    if (r.width < 1 || r.height < 1 || c.visibility !== 'visible' || c.display === 'none') return false;
    if (r.right <= 0 || r.bottom + scrollY <= 0) return false;
    for (let p = e; p; p = p.parentElement) if (+getComputedStyle(p).opacity < 0.05) return false;
    return true;
  };
  window.__path = e => {
    const s = [];
    for (; e && e !== document.documentElement; e = e.parentElement) {
      if (e.id && document.querySelectorAll('#' + CSS.escape(e.id)).length === 1) { s.unshift('#' + CSS.escape(e.id)); break; }
      const same = e.parentElement ? [...e.parentElement.children].filter(x => x.tagName === e.tagName) : [e];
      s.unshift(e.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(e) + 1})` : ''));
    }
    return s.join(' > ');
  };
  const rgba = c => { const m = c.match(/[\d.]+/g); return m && /^rgb/.test(c) ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : null; };
  const over = (t, b) => t.slice(0, 3).map((v, i) => v * t[3] + b[i] * (1 - t[3])).concat(1);
  const lum = c => { const f = c.slice(0, 3).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  window.__rgba = rgba;
  window.__hex = c => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('') + (c[3] < 1 ? Math.round(c[3] * 255).toString(16).padStart(2, '0') : '');
  window.__contrast = e => {
    const c = getComputedStyle(e), layers = []; let image = false;
    for (let p = e; p; p = p.parentElement) {
      const s = getComputedStyle(p), b = rgba(s.backgroundColor);
      if (s.backgroundImage !== 'none') { image = true; break; }
      if (b && b[3] > 0) { layers.push(b); if (b[3] === 1) break; }
    }
    if (image) return null;
    const bg = layers.reverse().reduce((a, l) => over(l, a), [255, 255, 255, 1]);
    const t = rgba(c.color); if (!t) return null;
    const fg = over(t, bg), a = lum(fg), b = lum(bg);
    const size = parseFloat(c.fontSize), big = size >= 24 || (size >= 18.66 && +c.fontWeight >= 700);
    return { fg: __hex(fg), bg: __hex(bg), ratio: Math.floor((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100, need: big ? 3 : 4.5 };
  };
  window.__label = e => (e.getAttribute('aria-label') || (e.labels && e.labels[0] && e.labels[0].innerText) || e.innerText || e.title || e.placeholder || e.name || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

function collect() {
  const TAGS = 'a,button,input,select,textarea,summary,form,table,dialog,[role=button],[role=tab],[role=switch],[role=menuitem],[role=option],[role=combobox],[role=dialog],[contenteditable=true],[draggable=true]';
  const els = [], struct = [];
  for (const e of document.body.querySelectorAll('*')) {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(e.tagName) || (e.closest('svg') && e.tagName !== 'svg') || !__visible(e)) continue;
    const cls = [...e.classList].join('.'), sig = e.tagName + '.' + cls + (/^H[1-3]$/.test(e.tagName) ? e.innerText : '');
    if (struct[struct.length - 1] !== sig) struct.push(sig);
    const cur = getComputedStyle(e).cursor === 'pointer' && (!e.parentElement || getComputedStyle(e.parentElement).cursor !== 'pointer');
    const act = [...e.attributes].find(a => /^on(click|change|input|submit|mousedown|pointerdown)$/.test(a.name));
    if (!e.matches(TAGS) && !act && !__hasListener(e) && !(cur && !e.closest('label'))) continue;
    const kind = e.getAttribute('role') || (e.matches(TAGS) ? e.tagName.toLowerCase() : 'clickable');
    const label = /^(form|table|dialog)$/.test(kind) ? (e.getAttribute('aria-label') || e.id || '') : __label(e), r = e.getBoundingClientRect();
    const typeable = e.matches('textarea,select,input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=reset])');
    els.push({
      kind, label, type: e.type || '', html_id: e.id, class: String(e.getAttribute('class') || '').slice(0, 80),
      action: (act ? act.value : e.getAttribute('href') || '').slice(0, 120), path: __path(e),
      key: kind + '|' + (e.id || '') + '|' + cls.replace(/\b(active|selected|open|current)\b/g, '') + '|' + label,
      click: !typeable && !/^(form|table|dialog)$/.test(kind) && !e.disabled, w: Math.round(r.width), h: Math.round(r.height),
      small: !typeable && !/^(form|table|dialog)$/.test(kind) && (r.width < 24 || r.height < 24) && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline')
        && !(e.labels && e.labels[0] && e.labels[0].getBoundingClientRect().height >= 24),
    });
  }
  const box = [...document.querySelectorAll('[role=dialog],[role=alertdialog],dialog[open]')].filter(__visible).pop();
  const top = box || [...document.querySelectorAll('[class*=modal],[class*=drawer],[class*=popup]')].filter(e => __visible(e) && e.querySelector('h1,h2,h3')).pop();
  const scr = [...document.querySelectorAll('[data-screen]')].filter(__visible).pop();
  const h = [...(top || document).querySelectorAll('h1,h2,h3')].find(__visible);
  return { els, sig: struct.join('\n'), title: ((scr && !top && scr.dataset.screen) || (h && h.innerText) || document.title || 'Screen').replace(/\s+/g, ' ').trim().slice(0, 50) };
}

function measure() {
  const count = {}, bad = {}, icons = {}, fonts = {};
  const inc = (g, k) => { (count[g] ||= {})[k] = (count[g][k] || 0) + 1; };
  let unknown = 0, pseudo = 0, images = 0;
  for (const e of document.body.querySelectorAll('*')) {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) continue;
    if (e.tagName === 'svg') { if (__visible(e)) { const s = e.outerHTML.replace(/\s(id|class|style|width|height)="[^"]*"/g, ''); icons[s] ||= { label: __label(e.closest('button,a') || e), size: Math.round(e.getBoundingClientRect().width), html: e.outerHTML }; } continue; }
    if (e.closest('svg') || !__visible(e)) continue;
    const c = getComputedStyle(e), col = (g, v) => { const r = __rgba(v); if (r && r[3] > 0) inc(g, __hex(r)); };
    col('background', c.backgroundColor);
    if (c.backgroundImage !== 'none') inc('background_image', c.backgroundImage.slice(0, 160));
    if (parseFloat(c.borderTopWidth) || parseFloat(c.borderBottomWidth)) col('border', parseFloat(c.borderBottomWidth) ? c.borderBottomColor : c.borderTopColor);
    for (const p of ['paddingTop', 'paddingLeft', 'marginBottom', 'rowGap', 'columnGap']) { const v = parseFloat(c[p]); if (v > 0) inc('spacing', v + 'px'); }
    if (parseFloat(c.borderTopLeftRadius)) inc('radius', c.borderTopLeftRadius);
    if (c.boxShadow !== 'none') inc('shadow', c.boxShadow);
    if (/^(IMG|CANVAS|VIDEO)$/.test(e.tagName)) images++;
    for (const p of ['::before', '::after']) { const s = getComputedStyle(e, p).content; if (s !== 'none' && s !== 'normal') pseudo++; }
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) {
      col('text', c.color);
      const f = `${c.fontFamily.split(',')[0].replace(/["']/g, '')} | ${c.fontSize} | ${c.fontWeight} | ${c.lineHeight}`; inc('type', f); fonts[c.fontFamily] = 1;
      if (!e.closest('[disabled],[aria-disabled=true]')) {
        const k = __contrast(e);
        if (!k) unknown++; else if (k.ratio < k.need) bad[k.fg + ' on ' + k.bg] ||= { ...k, example: e.innerText.trim().slice(0, 40), where: __path(e) };
      }
    }
  }
  return { count, contrast: Object.values(bad), unknown, pseudo, images, icons, fonts: Object.keys(fonts), delegated: window.__delegated };
}

function readTokens() {
  const names = new Set();
  const walk = rules => { for (const r of rules) { if (r.style) for (const p of r.style) if (p.startsWith('--')) names.add(p); if (r.cssRules) walk(r.cssRules); } };
  for (const s of document.styleSheets) try { walk(s.cssRules); } catch (e) { /* other site */ }
  const probe = document.body.appendChild(document.createElement('i')), read = () => {
    const o = {}, cs = getComputedStyle(document.documentElement);
    for (const n of names) {
      const v = cs.getPropertyValue(n).trim(); if (!v) continue;
      probe.style.color = ''; probe.style.color = v;
      if (probe.style.color && !/^(inherit|initial|unset)$/.test(v)) { const r = __rgba(getComputedStyle(probe).color); if (r) { o[n] = { type: 'color', value: __hex(r) }; continue; } }
      o[n] = /^-?[\d.]+(px|rem)$/.test(v) ? { type: 'size', value: parseFloat(v) * (v.endsWith('rem') ? parseFloat(cs.fontSize) : 1) } : { type: 'other', value: v };
    }
    return o;
  };
  const d = document.documentElement, light = read(), had = [d.dataset.theme, d.className];
  d.dataset.theme = 'dark'; d.classList.add('dark'); const dark = read();
  if (had[0] === undefined) delete d.dataset.theme; else d.dataset.theme = had[0]; d.className = had[1]; probe.remove();
  const out = {};
  for (const n in light) out[n] = { ...light[n], ...(dark[n] && dark[n].value !== light[n].value ? { dark: dark[n].value } : {}) };
  return out;
}

function layers() {
  const px = v => parseFloat(v) || 0, col = v => { const c = __rgba(v); return c && c[3] > 0 ? [c[0] / 255, c[1] / 255, c[2] / 255, c[3]] : null; };
  const R = v => Math.round(v * 100) / 100, notes = {}, note = k => { notes[k] = (notes[k] || 0) + 1; };
  const text = (s, r, c, ox, oy) => ({
    t: 't', n: s.slice(0, 40), x: R(r.left - ox), y: R(r.top - oy), w: R(r.width), h: R(r.height), s,
    font: { family: c.fontFamily.split(',').map(f => f.trim().replace(/["']/g, '')), size: px(c.fontSize), weight: +c.fontWeight, italic: c.fontStyle === 'italic', lh: px(c.lineHeight) || null, ls: px(c.letterSpacing) },
    fill: col(c.color), align: c.textAlign, lines: Math.max(1, Math.round(r.height / (px(c.lineHeight) || px(c.fontSize) * 1.2))),
    caps: c.textTransform === 'uppercase', under: c.textDecorationLine.includes('underline'), strike: c.textDecorationLine.includes('line-through'),
  });
  const layout = (n, c) => {
    const k = n.ch; if (!k.length || k.some(x => x.abs)) return;
    let dir = c.display.includes('flex') ? (c.flexDirection.startsWith('row') ? 'H' : 'V') : 'V';
    if (c.display.includes('grid') && k.length > 1) dir = k[1].x >= k[0].x + k[0].w - 1 ? 'H' : 'V';
    const [p, s, cp, cs] = dir === 'H' ? ['x', 'w', 'y', 'h'] : ['y', 'h', 'x', 'w'];
    const gaps = k.slice(1).map((x, i) => x[p] - k[i][p] - k[i][s]);
    if (gaps.some(g => g < -0.5 || Math.abs(g - gaps[0]) > 1)) return;
    const near = f => k.every(x => Math.abs(f(x) - f(k[0])) <= 1);
    const al = near(x => x[cp]) ? 'MIN' : near(x => x[cp] + x[cs] / 2) ? 'CENTER' : near(x => x[cp] + x[cs]) ? 'MAX' : null;
    if (!al) return;
    const last = k[k.length - 1], a = k[0][p], b = n[s] - last[p] - last[s], lo = Math.min(...k.map(x => x[cp])), hi = n[cs] - Math.max(...k.map(x => x[cp] + x[cs]));
    if (Math.min(a, lo) < -0.5) return;
    const z = v => R(Math.max(0, v));
    n.layout = { dir, gap: z(gaps[0] || 0), al, pad: dir === 'H' ? [z(lo), z(b), z(hi), z(a)] : [z(a), z(hi), z(b), z(lo)] };
  };
  const walk = (e, ox, oy) => {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|OPTION|BR)$/.test(e.tagName)) return null;
    const c = getComputedStyle(e); if (c.display === 'none' || +c.opacity < 0.02) return null;
    const r = e.getBoundingClientRect(), vis = c.visibility === 'visible';
    const n = { t: 'f', n: e.dataset.component || e.getAttribute('aria-label') || e.id || e.classList[0] || e.tagName.toLowerCase(), x: R(r.left - ox), y: R(r.top - oy), w: R(r.width), h: R(r.height), ch: [] };
    if (/absolute|fixed/.test(c.position)) n.abs = true;
    if (+c.opacity < 1) n.op = +c.opacity;
    if (e.dataset.component) n.comp = { name: e.dataset.component, props: e.dataset.props || '' };
    if (e.tagName === 'svg') {
      if (!vis || r.width < 1) return null;
      const cl = e.cloneNode(true), a = [e, ...e.querySelectorAll('*')], b = [cl, ...cl.querySelectorAll('*')];
      a.forEach((x, i) => { const s = getComputedStyle(x); for (const p of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity']) { const v = s.getPropertyValue(p); if (v) b[i].setAttribute(p, v); } b[i].removeAttribute('style'); b[i].removeAttribute('class'); });
      cl.setAttribute('width', r.width); cl.setAttribute('height', r.height); cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      return { ...n, t: 's', n: 'Icon', svg: cl.outerHTML, ch: undefined };
    }
    if (vis) {
      n.fill = col(c.backgroundColor);
      if (c.backgroundImage !== 'none') { note('background images or gradients simplified'); const g = c.backgroundImage.match(/rgba?\([^)]+\)/); if (!n.fill && g) n.fill = col(g[0]); }
      const bw = ['Top', 'Right', 'Bottom', 'Left'].map(s => c['border' + s + 'Style'] === 'none' ? 0 : px(c['border' + s + 'Width']));
      if (bw.some(Boolean)) { const i = bw.findIndex(Boolean), bc = col(c['border' + ['Top', 'Right', 'Bottom', 'Left'][i] + 'Color']); if (bc) n.stroke = { c: bc, w: bw }; }
      const rad = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(s => { const v = c['border' + s + 'Radius']; return Math.min(v.includes('%') ? r.width * px(v) / 100 : px(v), r.width / 2, r.height / 2); });
      if (rad.some(Boolean)) n.r = rad.map(R);
      if (c.boxShadow !== 'none') n.sh = c.boxShadow.split(/,(?![^(]*\))/).map(s => { const cc = s.match(/rgba?\([^)]+\)/), v = s.replace(/rgba?\([^)]+\)/, '').match(/-?[\d.]+px/g) || []; return { c: cc && col(cc[0]), v: v.map(px), inset: /inset/.test(s) }; }).filter(s => s.c);
      if (/hidden|clip|auto|scroll/.test(c.overflowX + c.overflowY)) n.clip = true;
      for (const p of ['::before', '::after']) { const s = getComputedStyle(e, p).content; if (s !== 'none' && s !== 'normal') note('CSS ::before/::after decorations left out'); }
    }
    if (/^(IMG|CANVAS|VIDEO|IFRAME)$/.test(e.tagName)) { note('images shown as grey boxes'); return { ...n, t: 'i', n: e.alt || e.tagName.toLowerCase() }; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) {
      if (/checkbox|radio|range|color|file/.test(e.type)) { note('native checkboxes, radios and sliders simplified'); n.stroke ||= { c: [0.5, 0.5, 0.5, 1], w: [1, 1, 1, 1] }; if (e.checked) n.fill = col(c.accentColor) || [0.1, 0.4, 0.9, 1]; return n; }
      const v = e.tagName === 'SELECT' ? (e.selectedOptions[0] || {}).text : e.type === 'password' && e.value ? '••••••••' : e.value || e.placeholder;
      if (v && vis) { const lh = px(c.lineHeight) || px(c.fontSize) * 1.2, area = e.tagName === 'TEXTAREA', y = area ? px(c.paddingTop) : (r.height - lh) / 2; n.ch.push(text(v, { left: r.left + px(c.paddingLeft) + px(c.borderLeftWidth), top: r.top + y, width: Math.max(1, r.width - px(c.paddingLeft) - px(c.paddingRight)), height: lh }, c, r.left, r.top)); layout(n, c); }
      return n;
    }
    for (const k of e.childNodes) {
      if (k.nodeType === 3 && vis && k.data.trim()) {
        const g = document.createRange(); g.selectNodeContents(k); const b = g.getBoundingClientRect();
        if (b.width) {
          const rows = [...g.getClientRects()], gh = rows[0].height, lh = px(c.lineHeight) || gh, tops = new Set(rows.map(q => Math.round(q.top)));
          const x = text(k.data.replace(/\s+/g, ' ').trim(), { left: b.left, top: b.top - (lh - gh) / 2, width: b.width, height: b.height + lh - gh }, c, r.left, r.top);
          x.lines = tops.size; n.ch.push(x);
        }
      } else if (k.nodeType === 1) { const x = walk(k, r.left, r.top); if (x) n.ch.push(x); }
    }
    if (!n.ch.length && !n.fill && !n.stroke && !n.sh) return null;
    if ((r.width < 0.5 || r.height < 0.5) && !n.ch.length) return null;
    layout(n, c); return n;
  };
  scrollTo(0, 0);
  const n = walk(document.body, 0, 0) || { t: 'f', ch: [] };
  Object.assign(n, { x: 0, y: 0, w: innerWidth, h: Math.max(innerHeight, document.documentElement.scrollHeight), clip: true, layout: undefined }); n.fill ||= col(getComputedStyle(document.documentElement).backgroundColor) || [1, 1, 1, 1];
  return { tree: n, notes };
}

/* ---------- driver ---------- */
(async () => {
  const { chromium } = dep('playwright-core');
  const axeSrc = fs.readFileSync(createRequire(path.resolve(fs.existsSync('.design-tools') ? '.design-tools' : '.', 'x.js')).resolve('axe-core/axe.min.js'), 'utf8');
  let browser, err, exe;
  for (const p of [process.env.CHROME_PATH, undefined, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']) {
    if (p !== undefined && !fs.existsSync(p)) continue;
    try { browser = await chromium.launch({ executablePath: p }); exe = p; break; } catch (e) { err = e; }
  }
  if (!browser) { console.error('No usable Chromium browser: ' + (err || '')); process.exit(2); }
  fs.rmSync(path.join(out, 'shots'), { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'shots'), { recursive: true }); fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
  const blocked = new Set(), errors = new Set(), dialogs = new Set(), exits = new Set();
  const types = { '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.html': 'text/html' };

  let relaunch = null;
  async function open(start, steps, width = 1440) {
    if (!browser.isConnected()) { relaunch ||= chromium.launch({ executablePath: exe }).then(b => { browser = b; relaunch = null; }); await relaunch; }
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-01-15T10:00:00Z')); // same names and dates on every run
    await ctx.addInitScript(initPage);
    const page = await ctx.newPage(); let loaded = false;
    page.setDefaultTimeout(4000);
    page.on('dialog', d => { dialogs.add(d.type() + ': ' + d.message().slice(0, 100)); d.accept().catch(() => {}); });
    page.on('pageerror', e => errors.add(String(e.message).slice(0, 160)));
    ctx.on('page', p => { if (p !== page) { exits.add('new tab: ' + p.url().slice(0, 120)); p.close().catch(() => {}); } });
    await ctx.route('**/*', r => {
      const q = r.request(), u = new URL(q.url());
      if (u.origin === ORIGIN) {
        if (q.isNavigationRequest() && q.frame() === page.mainFrame() && loaded) { if (!pages.includes(decodeURIComponent(u.pathname).slice(1))) exits.add(u.pathname + u.search); return r.fulfill({ status: 204 }); }
        const f = path.resolve(root, '.' + decodeURIComponent(u.pathname));
        if (f.startsWith(root + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f).toLowerCase()] || 'application/octet-stream' });
        blocked.add('missing file: ' + u.pathname); return r.fulfill({ status: 404, body: '' });
      }
      if (q.isNavigationRequest() && q.frame() === page.mainFrame()) { exits.add(u.href.slice(0, 120)); return r.fulfill({ status: 204 }); }
      if (q.method() === 'GET' && /^(stylesheet|font|image|script)$/.test(q.resourceType())) return r.continue();
      blocked.add('blocked request: ' + u.origin); return r.abort();
    });
    page.on('requestfailed', q => { const u = new URL(q.url()); if (u.origin !== ORIGIN) blocked.add('could not load: ' + u.origin); });
    await page.goto(ORIGIN + urlOf(start), { waitUntil: 'load', timeout: 20000 });
    loaded = true;
    if (theme) await page.evaluate(t => { document.documentElement.dataset.theme = t; document.documentElement.classList.add(t); }, theme);
    await page.waitForTimeout(250);
    try { for (const s of steps) await step(page, s); } catch (e) { await ctx.close().catch(() => {}); throw e; }
    return { page, ctx };
  }
  async function step(page, s) {
    if (s.fill) await page.evaluate(() => {
      for (const e of document.querySelectorAll('input,textarea,select')) {
        if (!__visible(e) || e.disabled || e.readOnly || e.value) { if (e.tagName !== 'SELECT' || e.value) continue; }
        if (/checkbox|radio|file|hidden|search/.test(e.type) || e.closest('[role=search]') || /search/i.test(e.placeholder + e.id + e.name)) continue;
        const v = { email: 'test@example.com', password: 'Passw0rd!23', number: '1', tel: '5550100', url: 'https://example.com', date: '2026-01-15', time: '10:00' }[e.type] || 'Sample';
        const o = e.tagName === 'SELECT' ? [...e.options].find(x => x.value) : null, p = Object.getPrototypeOf(e);
        Object.getOwnPropertyDescriptor(p, 'value').set.call(e, o ? o.value : v);
        e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    // If the control sits in a closed menu at this width, open the menu first, as a person would.
    const opener = await page.evaluate(sel => {
      const t = document.querySelector(sel); if (!t || __visible(t)) return null;
      for (const b of document.querySelectorAll('[aria-controls][aria-expanded="false"]')) { const c = document.getElementById(b.getAttribute('aria-controls')); if (c && c.contains(t) && __visible(b)) return __path(b); }
      return null;
    }, s.path);
    if (opener) { await page.locator(opener).first().click({ timeout: 1500 }); await page.waitForTimeout(250); }
    await page.locator(s.path).first().click({ timeout: 1500 });
    await page.waitForTimeout(250);
  }

  const states = [], sigs = new Set(), tried = new Set(), items = new Map(), failed = new Map(), queue = [];
  // With a folder, the same control or layout on two pages counts for each page.
  const tag = (c, at) => { if (isDir) { c.sig = at + '\n' + c.sig; for (const e of c.els) { e.file = at; e.key = at + '|' + e.key; } } return c; };
  const note = (els, id) => { for (const e of els) { if (!items.has(e.key)) items.set(e.key, { ...e, state: id }); else if (e.small) items.get(e.key).small = true; } };
  function record(c, steps, how, at) {
    if (sigs.has(c.sig)) { note(c.els, states.find(s => s.sig === c.sig).id); return; }
    sigs.add(c.sig);
    const st = { id: 'S' + String(states.length + 1).padStart(2, '0'), title: c.title, how, steps, sig: c.sig, els: c.els, ...(isDir ? { file: at } : {}) };
    states.push(st); queue.push(st); note(c.els, st.id);
  }
  for (const at of pages) { const { page, ctx } = await open(at, []); record(tag(await page.evaluate(collect), at), [], isDir ? at : 'start', at); await ctx.close(); }
  const pool = async (list, fn) => { let i = 0; await Promise.all(Array.from({ length: Math.min(jobs, list.length) }, async () => { while (i < list.length) await fn(list[i++]); })); };
  let clicks = 0, stopped = false; const started = Date.now();
  while (queue.length && !noExplore && !stopped) {
    const work = [];
    for (const st of queue.splice(0)) for (const e of st.els.filter(x => x.click && !tried.has(x.key))) {
      tried.add(e.key);
      const empty = st.els.some(x => /^(input|textarea)$/.test(x.kind) && !x.click && !/search/i.test(x.label + x.html_id)) && /^(button|input)$/.test(e.kind);
      work.push({ st, e, fill: false }); if (empty) work.push({ st, e, fill: true });
    }
    // Open pages in parallel, but record the results in a fixed order so numbering stays the same.
    const found = new Map();
    await pool(work, async w => {
      if (states.length >= maxStates || clicks >= maxStates * 12) return;
      clicks++; let o; const s = { path: w.e.path, fill: w.fill };
      for (let go = 0; go < 2 && !found.has(w); go++) try {
        o = await open(w.st.file || pages[0], w.st.steps); await step(o.page, s); found.set(w, { c: tag(await o.page.evaluate(collect), w.st.file), s });
      } catch (x) { w.err = String(x.message).split('\n')[0].slice(0, 100); if (!/closed|crash/i.test(w.err)) go = 2; } finally { if (o) await o.ctx.close().catch(() => {}); o = null; }
    });
    const worked = new Set([...found.keys()].map(w => w.e.key));
    for (const w of work) {
      const r = found.get(w);
      if (r) { if (states.length < maxStates || sigs.has(r.c.sig)) record(r.c, [...w.st.steps, r.s], `${w.st.id} > ${w.e.label || w.e.kind}${w.fill ? ' (form filled in)' : ''}`, w.st.file); else stopped = true; }
      else if (!w.err) stopped = true;
      else if (!worked.has(w.e.key)) failed.set(w.e.key, `${w.e.kind} "${w.e.label}" in ${w.st.id}: ${w.err}`);
    }
    console.error(`${Math.round((Date.now() - started) / 1000)}s: ${states.length} screens and states, ${clicks} clicks, ${queue.length} still to explore`);
  }

  /* measure every state at every width */
  const total = {}, contrast = {}, axe = {}, icons = {}, overflow = [], small = {}, fonts = new Set(), trees = [], notes = {};
  let unknown = 0, pseudo = 0, images = 0, delegated = 0, tokens = {}; const used = {};
  await pool(states.flatMap(st => WIDTHS.map(w => ({ st, w }))), async ({ st, w }) => {
      let o, last; for (let go = 0; go < 2 && !o; go++) try { o = await open(st.file || pages[0], st.steps, w); } catch (e) { last = String(e.message); if (!/closed|crash/i.test(last)) break; }
      if (!o) { overflow.push({ state: st.id, width: w, problem: 'could not reach this screen at this width' }); return; }
      const { page, ctx } = o;
      await page.screenshot({ path: path.join(out, 'shots', `${st.id}-${w}.png`), fullPage: true });
      const x = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: innerWidth }));
      if (x.s > x.w + 1) overflow.push({ state: st.id, width: w, problem: `page is ${x.s}px wide` });
      const col = await page.evaluate(collect); for (const e of col.els) if (e.small) small[e.key] ||= { control: `${e.kind} "${e.label}"`, size: `${e.w}x${e.h}`, state: st.id, width: w };
      const m = await page.evaluate(measure);
      for (const c of m.contrast) contrast[c.fg + c.bg] ||= { ...c, state: st.id };
      if (w === WIDTHS[0]) {
        for (const g in m.count) for (const k in m.count[g]) (total[g] ||= {})[k] = (total[g][k] || 0) + m.count[g][k];
        Object.assign(icons, m.icons); m.fonts.forEach(f => fonts.add(f)); unknown += m.unknown; pseudo += m.pseudo; images += m.images; delegated = m.delegated;
        if (!st.steps.length) { const t = await page.evaluate(readTokens); tokens = st === states[0] ? { ...tokens, ...t } : { ...t, ...tokens }; }
      }
      const L = await page.evaluate(layers); trees.push({ state: st.id, title: st.title, how: st.how, width: w, tree: L.tree }); for (const k in L.notes) notes[k] = (notes[k] || 0) + L.notes[k];
      await page.evaluate(axeSrc);
      const v = await page.evaluate(() => axe.run(document, { resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then(r => r.violations.map(q => ({ id: q.id, impact: q.impact, help: q.help, where: q.nodes.slice(0, 3).map(n => n.target.join(' ')), n: q.nodes.length }))));
      for (const q of v) (axe[q.id] ||= { ...q, states: [] }).states.push(`${st.id}@${w}`);
      await ctx.close();
  });
  const order = x => x.state + String(9999 - x.width); trees.sort((a, b) => order(a) < order(b) ? -1 : 1); overflow.sort((a, b) => order(a) < order(b) ? -1 : 1);
  await browser.close();
  const sorted = o => Object.fromEntries(Object.entries(o || {}).sort((a, b) => b[1] - a[1]));
  fs.rmSync(path.join(out, 'icons'), { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'icons'));
  const iconList = Object.values(icons).map((i, n) => { const name = `icon-${String(n + 1).padStart(2, '0')}`; fs.writeFileSync(path.join(out, 'icons', name + '.svg'), i.html.includes('xmlns=') ? i.html : i.html.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')); return { name, used_by: i.label, size: i.size }; });
  const scan = {
    source: isDir ? path.basename(root) : pages[0], ...(isDir ? { pages } : {}), theme, states: states.map(({ sig, els, ...s }) => ({ ...s, steps: s.steps.length })), explored_fully: !stopped && !noExplore, clicks,
    controls: [...items.values()].map(({ key, click, path: p, ...e }) => ({ ...e, path: p })), not_clickable: [...failed.values()],
    measured: Object.fromEntries(Object.entries(total).map(([k, v]) => [k, sorted(v)])), tokens, fonts: [...fonts], icons: iconList, images,
    problems: { contrast: Object.values(contrast), accessibility: Object.values(axe), overflow, small_targets: Object.values(small), script_errors: [...errors] },
    could_not_check: { text_over_images: unknown, before_after_decorations: pseudo, page_wide_click_handlers: delegated, network: [...blocked], left_the_page: [...exits], browser_dialogs: [...dialogs] }, layer_notes: notes,
  };
  fs.writeFileSync(path.join(out, 'scan.json'), JSON.stringify(scan, null, 1)); fs.writeFileSync(path.join(out, 'layers.json'), JSON.stringify(trees));
  const p = scan.problems;
  console.log(`Screens and states: ${states.length}${stopped ? ' (STOPPED at the limit: raise --max-states)' : ''} | controls: ${scan.controls.length} | icons: ${iconList.length} | tokens: ${Object.keys(tokens).length}`);
  console.log(`Problems: ${p.contrast.length} contrast, ${p.accessibility.length} accessibility rules, ${p.overflow.length} overflow, ${p.small_targets.length} small targets, ${p.script_errors.length} script errors`);
  if (failed.size) console.log(`Could not click ${failed.size}: see not_clickable`);
  if (blocked.size) console.log('Network: ' + [...blocked].slice(0, 5).join('; '));
})().catch(e => { console.error(e); process.exit(1); });
