/* Runs inside Figma. DATA is added above this line by figma-build.cjs. */
const report = {};
const say = m => { report[m] = (report[m] || 0) + 1; };
const hex = h => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: h.length > 7 ? parseInt(h.slice(7, 9), 16) / 255 : 1 });
const hexOf = c => '#' + c.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('') + (c[3] < 1 ? Math.round(c[3] * 255).toString(16).padStart(2, '0') : '');
const colorVars = new Map(), sizeVars = { gap: new Map(), radius: new Map() }, textStyles = new Map(), effectStyles = new Map(), masters = new Map();
let fonts = [], tokensOn = true;

/* ---------- fonts ---------- */
const WEIGHT = [[150, ['Thin', 'Hairline']], [250, ['Extra Light', 'ExtraLight', 'UltraLight']], [350, ['Light']], [450, ['Regular', 'Roman', 'Book', 'Normal']], [550, ['Medium']], [650, ['Semi Bold', 'SemiBold', 'Demi Bold', 'DemiBold']], [750, ['Bold']], [850, ['Extra Bold', 'ExtraBold', 'Heavy']], [1000, ['Black', 'Heavy']]];
const chosen = new Map();
async function font(f) {
  const key = f.family.join() + f.weight + f.italic;
  if (chosen.has(key)) return chosen.get(key);
  const generic = /^(system-ui|-apple-system|blinkmacsystemfont|sans-serif|serif|monospace|ui-.*|inherit)$/i;
  const wanted = f.family.filter(x => !generic.test(x)), mono = f.family.some(x => /mono/i.test(x));
  let pick = null;
  for (const fam of [...wanted, mono ? 'Roboto Mono' : 'Inter', 'Inter', 'Roboto']) {
    const have = fonts.filter(x => x.fontName.family.toLowerCase() === fam.toLowerCase()).map(x => x.fontName);
    if (!have.length) continue;
    const at = WEIGHT.findIndex(w => f.weight < w[0]), order = WEIGHT.map((w, i) => i).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
    for (const i of order) {
      const names = WEIGHT[i][1].flatMap(n => f.italic ? [n + ' Italic', n === 'Regular' ? 'Italic' : n + ' Italic', n] : [n]);
      pick = names.map(n => have.find(h => h.style.toLowerCase() === n.toLowerCase())).find(Boolean);
      if (pick) { if (i !== at) say(`Weight ${f.weight} of ${pick.family} replaced with ${pick.style}`); break; }
    }
    pick = pick || have[0];
    if (wanted.length && fam !== wanted[0]) say(`Font ${wanted[0]} is not available in Figma; used ${pick.family}`);
    break;
  }
  pick = pick || { family: 'Inter', style: 'Regular' };
  await figma.loadFontAsync(pick);
  chosen.set(key, pick); return pick;
}

/* ---------- styles and variables ---------- */
function makeVariables() {
  if (DATA.colors.length) {
    const c = figma.variables.createVariableCollection('Color'), light = c.modes[0].modeId; c.renameMode(light, 'Light');
    const hasDark = DATA.colors.some(x => x.dark !== x.light); let dark = null, dc = null;
    if (hasDark) try { dark = c.addMode('Dark'); } catch (e) { say('Your Figma plan allows one mode, so dark colors are in a separate "Color (Dark)" collection'); dc = figma.variables.createVariableCollection('Color (Dark)'); }
    for (const t of DATA.colors) {
      const v = figma.variables.createVariable(t.name, c, 'COLOR'); v.setValueForMode(light, hex(t.light)); v.setVariableCodeSyntax('WEB', `var(${t.css})`);
      if (dark) v.setValueForMode(dark, hex(t.dark));
      if (dc) figma.variables.createVariable(t.name, dc, 'COLOR').setValueForMode(dc.modes[0].modeId, hex(t.dark));
      if (!colorVars.has(t.light)) colorVars.set(t.light, []);
      colorVars.get(t.light).push(v);
    }
  }
  if (DATA.sizes.length) {
    const c = figma.variables.createVariableCollection('Size');
    for (const t of DATA.sizes) {
      const v = figma.variables.createVariable(t.name, c, 'FLOAT'); v.setValueForMode(c.modes[0].modeId, t.value); v.setVariableCodeSyntax('WEB', `var(${t.css})`);
      if (/space|spacing|gap/i.test(t.name) && !sizeVars.gap.has(t.value)) sizeVars.gap.set(t.value, v);
      if (/radius|round/i.test(t.name) && !sizeVars.radius.has(t.value)) sizeVars.radius.set(t.value, v);
    }
  }
}
function paint(c, use) {
  const p = { type: 'SOLID', color: { r: c[0], g: c[1], b: c[2] }, opacity: c[3] };
  const list = tokensOn && colorVars.get(hexOf(c)); if (!list) return p;
  const want = { text: /text|foreground|ink|on-/i, border: /border|line|divider|outline/i, fill: /surface|background|bg|fill|primary|accent/i }[use];
  return figma.variables.setBoundVariableForPaint(Object.assign(p, { opacity: 1 }), 'color', list.find(v => want.test(v.name)) || list[0]);
}
function effects(sh) {
  return sh.map(s => ({ type: s.inset ? 'INNER_SHADOW' : 'DROP_SHADOW', color: { r: s.c[0], g: s.c[1], b: s.c[2], a: s.c[3] }, offset: { x: s.v[0] || 0, y: s.v[1] || 0 }, radius: Math.max(0, s.v[2] || 0), spread: s.v[3] || 0, visible: true, blendMode: 'NORMAL' }));
}

/* ---------- nodes ---------- */
const size = (n, w, h) => n.resize(Math.max(0.01, w), Math.max(0.01, h));
async function makeText(d, t) {
  const f = await font(d.font); t = t || figma.createText();
  t.fontName = f; t.characters = d.caps ? d.s.toUpperCase() : d.s; t.name = d.n; t.fontSize = Math.max(1, d.font.size);
  if (d.font.lh) t.lineHeight = { unit: 'PIXELS', value: d.font.lh };
  if (d.font.ls) t.letterSpacing = { unit: 'PIXELS', value: d.font.ls };
  if (tokensOn) {
    const k = [f.family, f.style, d.font.size, d.font.lh, d.font.ls].join('/');
    if (!textStyles.has(k)) {
      const s = figma.createTextStyle(); s.name = `${d.font.size >= 20 ? 'Heading' : d.font.size >= 14 ? 'Body' : 'Caption'}/${d.font.size} ${f.style}${d.font.lh ? ' / ' + Math.round(d.font.lh) : ''}`;
      s.fontName = f; s.fontSize = Math.max(1, d.font.size); if (d.font.lh) s.lineHeight = { unit: 'PIXELS', value: d.font.lh }; if (d.font.ls) s.letterSpacing = { unit: 'PIXELS', value: d.font.ls };
      textStyles.set(k, s);
    }
    await t.setTextStyleIdAsync(textStyles.get(k).id);
  }
  t.fills = d.fill ? [paint(d.fill, 'text')] : [];
  if (d.under) t.textDecoration = 'UNDERLINE'; if (d.strike) t.textDecoration = 'STRIKETHROUGH';
  t.textAlignHorizontal = { center: 'CENTER', right: 'RIGHT', end: 'RIGHT', justify: 'JUSTIFIED' }[d.align] || 'LEFT';
  if (d.lines > 1) { t.textAutoResize = 'HEIGHT'; size(t, d.w + 1, d.h); } else t.textAutoResize = 'WIDTH_AND_HEIGHT';
  return t;
}
async function style(d, f) {
  f.name = d.n || 'Frame'; f.fills = d.fill ? [paint(d.fill, 'fill')] : [];
  size(f, d.w, d.h); f.clipsContent = !!d.clip; if (d.op) f.opacity = d.op;
  if (d.stroke) { f.strokes = [paint(d.stroke.c, 'border')]; f.strokeAlign = 'INSIDE'; [f.strokeTopWeight, f.strokeRightWeight, f.strokeBottomWeight, f.strokeLeftWeight] = d.stroke.w; }
  if (d.r) {
    [f.topLeftRadius, f.topRightRadius, f.bottomRightRadius, f.bottomLeftRadius] = d.r;
    const v = tokensOn && d.r.every(x => x === d.r[0]) && sizeVars.radius.get(d.r[0]);
    if (v) for (const k of ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius']) f.setBoundVariable(k, v);
  }
  if (d.sh && d.sh.length) {
    const e = effects(d.sh), k = JSON.stringify(e);
    if (tokensOn) { if (!effectStyles.has(k)) { const s = figma.createEffectStyle(); s.name = `Shadow/${effectStyles.size + 1}`; s.effects = e; effectStyles.set(k, s); } await f.setEffectStyleIdAsync(effectStyles.get(k).id); } else f.effects = e;
  }
}
const texts = d => d.t === 't' ? [d] : (d.ch || []).flatMap(texts);
// Everything except text and size, to tell whether a library component really looks the same.
const look = d => d.t === 't' ? ['t', d.fill] : [d.t, d.fill, d.stroke, d.svg && d.svg.replace(/ (width|height)="[^"]*"/g, ''), (d.ch || []).map(look)];
async function build(d, master) {
  if (d.t === 't') return makeText(d);
  if (d.t === 's') { try { const s = figma.createNodeFromSvg(d.svg); s.name = 'Icon'; size(s, d.w, d.h); return s; } catch (e) { say('An icon could not be converted'); const r = figma.createRectangle(); size(r, d.w, d.h); return r; } }
  if (d.t === 'i') { const r = figma.createRectangle(); r.name = 'Image: ' + d.n; size(r, d.w, d.h); r.fills = [{ type: 'SOLID', color: { r: 0.85, g: 0.86, b: 0.88 } }]; if (d.r) r.cornerRadius = d.r[0]; return r; }
  if (d.comp && !master && tokensOn) {
    const m = masters.get(d.comp.name + '|' + d.comp.props);
    if (!m) say(`Component ${d.comp.name} (${d.comp.props || 'default'}) is not in the library; drawn as a frame`);
    else {
      const i = m.node.createInstance(), a = i.findAllWithCriteria({ types: ['TEXT'] }), b = texts(d);
      if (a.length === b.length && JSON.stringify(look(d)) === m.look) {
        for (let n = 0; n < a.length; n++) { const s = b[n].caps ? b[n].s.toUpperCase() : b[n].s; if (a[n].characters !== s) { await figma.loadFontAsync(a[n].fontName); a[n].characters = s; } }
        if (Math.abs(i.width - d.w) > 1 || Math.abs(i.height - d.h) > 1) size(i, d.w, d.h);
        return i;
      }
      i.remove(); say(`${d.comp.name}: looks different from the library version in places; drawn as a frame`);
    }
  }
  const f = figma.createFrame(); await style(d, f);
  if (d.layout) {
    const l = d.layout; f.layoutMode = l.dir === 'H' ? 'HORIZONTAL' : 'VERTICAL'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED';
    f.counterAxisAlignItems = l.al; f.itemSpacing = l.gap; [f.paddingTop, f.paddingRight, f.paddingBottom, f.paddingLeft] = l.pad;
    if (tokensOn) { const b = (k, v) => { const x = v && sizeVars.gap.get(v); if (x) f.setBoundVariable(k, x); }; b('itemSpacing', l.gap); ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].forEach((k, i) => b(k, l.pad[i])); }
  }
  for (const k of d.ch || []) { const n = await build(k); f.appendChild(n); if (!d.layout) { n.x = k.x; n.y = k.y; if (k.t === 't' && k.lines === 1) { if (k.align === 'center') n.x = k.x + (k.w - n.width) / 2; if (/right|end/.test(k.align)) n.x = k.x + k.w - n.width; } } }
  size(f, d.w, d.h); return f;
}

/* ---------- pages ---------- */
let first = true, shift = 0;
async function page(name) {
  let p;
  if (first && !figma.currentPage.children.length) { p = figma.currentPage; p.name = name; } else try { p = figma.createPage(); p.name = name; } catch (e) { say('Your Figma plan allows 3 pages, so later pages were placed side by side on the last one'); p = figma.currentPage; shift = Math.max(0, ...p.children.map(c => c.x + c.width)) + 800; first = false; await label(p, name, shift, -160, 64); return p; }
  first = false; shift = 0; await figma.setCurrentPageAsync(p); return p;
}
async function label(p, s, x, y, px = 16, w = 0) {
  const t = figma.createText(); t.fontName = await font({ family: ['Inter'], weight: px > 24 ? 700 : 500, italic: false }); t.fontSize = px; t.characters = String(s) || ' '; if (w) { t.textAutoResize = 'HEIGHT'; size(t, w, t.height); }
  p.appendChild(t); t.x = x; t.y = y; return t;
}
async function screens(p, list) {
  let y = 0; const states = [...new Set(list.map(f => f.state))];
  for (const s of states) {
    let x = shift, h = 0; const set = list.filter(f => f.state === s);
    await label(p, `${s}  ${set[0].title}`, x, y - 48, 28);
    for (const f of set) { figma.notify(`Building ${f.title} (${f.width}px)`, { timeout: 800 }); const n = await build(f.tree); n.name = `${f.title} / ${f.width}`; p.appendChild(n); n.x = x; n.y = y; x += n.width + 120; h = Math.max(h, n.height); }
    y += h + 200;
  }
}

async function run() {
  fonts = await figma.listAvailableFontsAsync(); await font({ family: ['Inter'], weight: 500, italic: false });
  makeVariables();
  let p = await page('Cover and foundations'), y = 0;
  await label(p, DATA.project, 0, y, 64); await label(p, `Design system, ${DATA.date}`, 0, y + 90, 20); y += 200;
  await label(p, 'Color', 0, y, 32); y += 60;
  for (let i = 0; i < DATA.colors.length; i++) {
    const t = DATA.colors[i], x = (i % 6) * 220, yy = y + Math.floor(i / 6) * 170, r = figma.createRectangle(), v = colorVars.get(t.light).find(q => q.name === t.name);
    r.name = t.name; size(r, 200, 90); r.cornerRadius = 8; r.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)]; p.appendChild(r); r.x = x; r.y = yy;
    await label(p, t.name, x, yy + 98, 14); await label(p, t.light + (t.dark !== t.light ? '  dark ' + t.dark : ''), x, yy + 120, 12);
  }
  y += Math.ceil(DATA.colors.length / 6) * 170 + 40; await label(p, 'Spacing and radius', 0, y, 32); y += 60;
  for (const t of DATA.sizes) { const r = figma.createRectangle(); r.name = t.name; size(r, Math.max(1, Math.min(t.value, 600)), 16); p.appendChild(r); r.x = 0; r.y = y; await label(p, `${t.name}  ${t.value}px`, 640, y, 14); y += 32; }
  const typeY = y + 40, foundations = p;
  await label(p, 'Icons', 1500, 200, 32);
  for (let i = 0; i < DATA.icons.length; i++) try { const s = figma.createNodeFromSvg(DATA.icons[i].svg), c = figma.createComponentFromNode(s); c.name = 'Icon/' + DATA.icons[i].name.replace(/\//g, '-'); p.appendChild(c); c.x = 1500 + (i % 8) * 80; c.y = 270 + Math.floor(i / 8) * 80; } catch (e) { say('An icon could not be converted'); }

  p = await page('Components'); y = 0; const groups = new Map();
  for (const d of DATA.components) {
    const f = await build(d, true), c = figma.createComponentFromNode(f); p.appendChild(c); c.name = d.comp.props || 'Type=Default';
    masters.set(d.comp.name + '|' + d.comp.props, { node: c, look: JSON.stringify(look(d)) }); if (!groups.has(d.comp.name)) groups.set(d.comp.name, []); groups.get(d.comp.name).push(c);
  }
  for (const [name, list] of groups) {
    await label(p, name, shift, y, 24); y += 48; let x = 24, row = 24, h = 0;
    for (const c of list) { if (x + c.width > 1400 && x > 24) { x = 24; row += h + 24; h = 0; } c.x = shift + x; c.y = y + row; x += c.width + 24; h = Math.max(h, c.height); }
    if (list.length > 1) try { const w = Math.max(...list.map(c => c.x - shift + c.width)) + 24, s = figma.combineAsVariants(list, p); s.name = name; const rel = list.map(c => [c, c.absoluteTransform[0][2] - shift, c.absoluteTransform[1][2] - y]); s.x = shift; s.y = y; size(s, w, row + h + 24); for (const [c, cx, cy] of rel) { c.x = cx; c.y = cy; } } catch (e) { say(`${name}: variants could not be combined`); } else list[0].name = name;
    y += row + h + 80;
  }
  p = await page('Screens - Enhanced'); await screens(p, DATA.enhanced);
  if (DATA.original.length) { p = await page('Screens - Original'); tokensOn = false; await screens(p, DATA.original); tokensOn = true; }
  p = await page('Change log and build report'); y = 0; await label(p, 'UX improvements', shift, y, 32); y += 60;
  for (const c of DATA.changes) { const t = await label(p, `${c.problem}\nChange: ${c.change}\nExpected benefit: ${c.benefit}`, shift, y, 16, 800); y += t.height + 24; }
  await label(p, 'Build report', shift, y + 20, 32); y += 80;
  for (const m of Object.keys(report).length ? Object.keys(report) : ['Nothing was replaced or left out']) { const t = await label(p, `- ${m}${report[m] > 1 ? ` (${report[m]} times)` : ''}`, shift, y, 16, 800); y += t.height + 8; }
  await figma.setCurrentPageAsync(foundations); shift = 0; let ty = typeY; await label(foundations, 'Typography', 0, ty, 32); ty += 60;
  for (const s of textStyles.values()) { const t = figma.createText(); await figma.loadFontAsync(s.fontName); t.fontName = s.fontName; t.characters = s.name; await t.setTextStyleIdAsync(s.id); foundations.appendChild(t); t.x = 0; t.y = ty; ty += t.height + 20; }
  return `Design built: ${DATA.colors.length + DATA.sizes.length} variables, ${textStyles.size} text styles, ${groups.size} components, ${DATA.enhanced.length + DATA.original.length} screens`;
}
run().then(m => figma.closePlugin(m), e => { console.error(e); figma.closePlugin('Stopped: ' + (e && e.message || e)); });
