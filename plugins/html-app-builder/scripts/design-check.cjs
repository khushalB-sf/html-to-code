#!/usr/bin/env node
/* Decides whether the improved design is ready to show.
 *   node design-check.cjs docs/design
 * Reads original/, enhanced/, enhanced-dark/ and components/ scans and
 * changes.json. Writes check.json. */
const fs = require('fs'), path = require('path');
const dir = process.argv[2]; if (!dir) { console.error('usage: design-check.cjs DESIGN_DIR'); process.exit(2); }
const read = (...p) => { const f = path.join(dir, ...p); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const o = read('original', 'scan.json'), e = read('enhanced', 'scan.json'), d = read('enhanced-dark', 'scan.json'), c = read('components', 'scan.json'), changes = read('changes.json') || {};
const fail = [], look = [], list = (a, f = x => x) => a.slice(0, 8).map(f).join('; ') + (a.length > 8 ? ` and ${a.length - 8} more` : '');
for (const [n, s, h] of [['original', o], ['enhanced', e, 'enhanced.html'], ['components', c, 'components.html']]) {
  if (!s) fail.push(`${n}: not scanned`);
  else if (h && fs.existsSync(path.join(dir, h)) && fs.statSync(path.join(dir, h)).mtimeMs > fs.statSync(path.join(dir, n, 'scan.json')).mtimeMs) fail.push(`${n}: changed after its scan`);
}
// "Match exactly": contrast and control sizes the original already has are kept and only suggested.
const exact = changes.mode === 'exact', had = (o && o.problems) || { contrast: [], small_targets: [] };
const problems = (n, s) => {
  const p = { ...s.problems };
  if (exact) {
    const keep = (kind, same, show) => { const old = p[kind].filter(x => had[kind].some(y => same(x, y))); if (old.length) look.push(`${n}: kept from the original, suggest a fix: ` + list(old, show)); p[kind] = p[kind].filter(x => !old.includes(x)); };
    const before = p.contrast.length;
    keep('contrast', (x, y) => x.fg === y.fg && x.bg === y.bg, x => `${x.fg} on ${x.bg} is ${x.ratio}`);
    keep('small_targets', (x, y) => x.control === y.control, x => `${x.control} ${x.size}`);
    if (before && !p.contrast.length) p.accessibility = p.accessibility.filter(x => x.id !== 'color-contrast');
  }
  if (p.contrast.length) fail.push(`${n}: low contrast: ` + list(p.contrast, x => `${x.fg} on ${x.bg} is ${x.ratio}, needs ${x.need} ("${x.example}")`));
  const hard = p.accessibility.filter(x => x.id !== 'color-contrast' || !p.contrast.length); if (hard.length) fail.push(`${n}: accessibility: ` + list(hard, x => `${x.help} (${x.where[0]})`));
  if (p.overflow.length) fail.push(`${n}: does not fit: ` + list(p.overflow, x => `${x.state} at ${x.width}px, ${x.problem}`));
  if (p.small_targets.length) fail.push(`${n}: controls under 24px: ` + list(p.small_targets, x => `${x.control} ${x.size}`));
  if (p.script_errors.length) fail.push(`${n}: script errors: ` + list(p.script_errors));
  if (s.not_clickable.length) look.push(`${n}: could not click: ` + list(s.not_clickable));
  if (s.could_not_check.text_over_images) look.push(`${n}: check contrast of text over images or gradients by eye (${s.could_not_check.text_over_images})`);
};
if (o) { if (!o.explored_fully) fail.push('original: not fully explored; raise --max-states'); if (o.could_not_check.page_wide_click_handlers) look.push('original: clicks are partly handled page-wide, so a few controls may be missed'); if (o.not_clickable.length) look.push('original: could not click: ' + list(o.not_clickable)); }
if (e) {
  if (!e.explored_fully) fail.push('enhanced: not fully explored; raise --max-states');
  problems('enhanced', e);
  const values = Object.values(e.tokens), colors = new Set(values.filter(t => t.type === 'color').map(t => t.value));
  if (!colors.size) fail.push('enhanced: no color tokens on :root');
  const loose = ['background', 'text', 'border'].flatMap(g => Object.keys(e.measured[g] || {})).filter(v => !colors.has(v)); if (loose.length) fail.push('enhanced: colors that are not tokens: ' + list([...new Set(loose)]));
  const sizes = new Set(values.filter(t => t.type === 'size').map(t => t.value)), off = Object.keys(e.measured.spacing || {}).filter(v => !sizes.has(parseFloat(v))); if (off.length) look.push('enhanced: spacing outside the scale: ' + list(off));
  if (values.some(t => t.dark)) d ? problems('dark theme', d) : fail.push('dark theme: not scanned (--theme dark)');
}
if (o && e) {
  const norm = s => (s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), now = new Set(e.controls.map(x => norm(x.label)));
  const lost = [], blank = [];
  for (const x of o.controls) {
    if (!norm(x.label)) { blank.push(`${x.kind} ${x.html_id || x.class || x.path}`); continue; }
    if (now.has(norm(x.label))) continue;
    const m = (changes.controls || {})[x.label];
    if (m && m.why && (m.removed || now.has(norm(m.now)))) { if (m.removed) look.push(`REMOVED, ask the user: "${x.label}" (${m.why})`); continue; }
    lost.push(`${x.kind} "${x.label}"`);
  }
  if (lost.length) fail.push(`lost functions (${lost.length}): ` + list(lost));
  if (e.states.length < o.states.length && !changes.states_note) fail.push(`fewer screens and states than the original (${e.states.length} of ${o.states.length}: ` + list(o.states, x => x.how) + '). Add them, or explain in "states_note"');
  if (blank.length) look.push('original controls without a name, compare by hand: ' + list(blank));
}
if (c) {
  const lib = new Map(), used = new Set(), walk = (n, f) => { if (n.comp) f(n.comp); (n.ch || []).forEach(k => walk(k, f)); };
  for (const f of read('components', 'layers.json') || []) walk(f.tree, x => { if (!lib.has(x.name)) lib.set(x.name, new Set()); lib.get(x.name).add(x.props); });
  for (const f of read('enhanced', 'layers.json') || []) walk(f.tree, x => used.add(x.name + '|' + x.props));
  if (!lib.size) fail.push('components: none marked with data-component');
  if (!used.size) fail.push('enhanced: screens use no marked components');
  const miss = [...used].filter(k => { const [n, p] = k.split('|'); return !(lib.get(n) || new Set()).has(p); }); if (miss.length) fail.push('used on screens but not in the library: ' + list(miss));
  for (const [n, p] of lib) if (/^(button|icon ?button|input|text ?field|select|checkbox|radio|switch|toggle|tab|link)$/i.test(n)) { const t = [...p].join(',').toLowerCase(), m = ['hover', 'focus', 'disabled'].filter(s => !t.includes(s)); if (m.length) fail.push(`component ${n}: missing states ${m.join(', ')}`); }
  problems('components', c);
}
if (!exact && !(changes.improvements || []).length) fail.push('changes.json: no improvements recorded');
fs.writeFileSync(path.join(dir, 'check.json'), JSON.stringify({ pass: !fail.length, at: new Date().toISOString(), fail, look_at: look }, null, 1));
console.log(fail.length ? 'DESIGN CHECK: NOT READY\n  - ' + fail.join('\n  - ') : 'DESIGN CHECK: PASS'); if (look.length) console.log('Look at by hand:\n  - ' + look.join('\n  - '));
process.exit(fail.length ? 1 : 0);
