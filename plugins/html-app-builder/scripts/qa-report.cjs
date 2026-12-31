#!/usr/bin/env node
/* Turns a QA report.json into one self-contained report.html next to it.
 *   node qa-report.cjs docs/qa/report.json
 */
const fs = require('fs'), path = require('path');
const file = process.argv[2]; if (!file) { console.error('usage: qa-report.cjs REPORT.json'); process.exit(2); }
const { rounds = 0, checks = [], bugs = [] } = JSON.parse(fs.readFileSync(file, 'utf8')), dir = path.dirname(file);
const SEV = ['Critical', 'High', 'Medium', 'Low'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const bad = bugs.filter(b => !SEV.includes(b.severity)); if (bad.length) { console.error('unknown severity: ' + bad.map(b => b.id).join(', ')); process.exit(1); }
const shot = (p, label) => {
  if (!p) return '';
  const f = path.resolve(dir, p);
  return `<figure><figcaption>${label}</figcaption>${fs.existsSync(f) ? `<img alt="${label}" src="data:image/png;base64,${fs.readFileSync(f, 'base64')}">` : `missing screenshot: ${esc(p)}`}</figure>`;
};
const count = (s, st) => bugs.filter(b => b.severity === s && (!st || b.status === st)).length;
const out = path.join(dir, 'report.html');
fs.writeFileSync(out, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>QA report</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:.25rem .75rem;text-align:left}article{border-top:1px solid #ccc;margin-top:2rem}img{max-width:100%;max-height:600px;border:1px solid #ccc}figure{margin:1rem 0}</style>
<h1>QA report</h1><p>Fix rounds: ${esc(rounds)}. Bugs: ${bugs.length}.</p>
<table><tr><th>Severity</th><th>Found</th><th>Fixed</th><th>Open</th><th>Kept</th></tr>${SEV.map(s => `<tr><td>${s}</td><td>${count(s)}</td><td>${count(s, 'fixed')}</td><td>${count(s, 'open')}</td><td>${count(s, 'kept')}</td></tr>`).join('')}</table>
<h2>Checks</h2><table><tr><th>Check</th><th>Result</th><th>Note</th></tr>${checks.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(String(c.result).toUpperCase().replace('_', ' '))}</td><td>${esc(c.note)}</td></tr>`).join('')}</table>
<h2>Bugs</h2>${[...bugs].sort((a, b) => SEV.indexOf(a.severity) - SEV.indexOf(b.severity)).map(b => `<article><h3>${esc(b.id)}: ${esc(b.title)}</h3><p><b>${b.severity}</b> · ${esc(b.status)} · ${esc(b.page)}</p><p>Steps: ${esc(b.steps)}</p><p>Cause: ${esc(b.cause)}</p>${shot(b.before, 'Before')}${shot(b.after, 'After')}</article>`).join('') || '<p>No bugs found.</p>'}
</html>`);
console.log(out);
