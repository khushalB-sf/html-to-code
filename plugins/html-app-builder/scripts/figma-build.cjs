#!/usr/bin/env node
/* Turns scans into a small Figma plugin that builds the design file.
 * It runs inside the user's own Figma, so no connection is needed.
 *
 *   node figma-build.cjs docs/design "Project name"
 *
 * Reads original/, enhanced/ and components/ (made by design-scan.cjs) and
 * optional changes.json. Writes figma-plugin/manifest.json and code.js.
 */
const fs = require('fs'), path = require('path');
const [dir, project = 'App design'] = process.argv.slice(2);
if (!dir) { console.error('usage: figma-build.cjs DESIGN_DIR "Project name"'); process.exit(2); }
const read = (...p) => { const f = path.join(dir, ...p); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const enh = read('enhanced', 'scan.json');
if (!enh) { console.error('Missing enhanced/scan.json. Run design-scan.cjs first.'); process.exit(2); }
const name = n => n.replace(/^--/, '').replace(/^([a-z]+)-/i, '$1/').replace(/[.{}]/g, '-');
const tokens = Object.entries(enh.tokens);
const comps = [], find = n => { if (n.comp) comps.push(n); (n.ch || []).forEach(find); };
const cl = read('components', 'layers.json'); if (cl) find(cl.find(f => f.width === 1440).tree);
const level = n => Math.max(0, ...(n.ch || []).map(k => level(k) + (k.comp ? 1 : 0)));
const seen = new Set();
const icons = fs.existsSync(path.join(dir, 'enhanced', 'icons')) ? fs.readdirSync(path.join(dir, 'enhanced', 'icons')).filter(f => f.endsWith('.svg')).sort().map((f, i) => ({ name: (enh.icons[i] && enh.icons[i].used_by) || f.replace('.svg', ''), svg: fs.readFileSync(path.join(dir, 'enhanced', 'icons', f), 'utf8') })) : [];
const data = {
  project, date: new Date().toISOString().slice(0, 10),
  colors: tokens.filter(([, t]) => t.type === 'color').map(([n, t]) => ({ name: name(n), css: n, light: t.value, dark: t.dark || t.value })),
  sizes: tokens.filter(([, t]) => t.type === 'size').map(([n, t]) => ({ name: name(n), css: n, value: t.value })),
  components: comps.filter(c => { const k = c.comp.name + '|' + c.comp.props; return !seen.has(k) && seen.add(k); }).sort((a, b) => level(a) - level(b)),
  icons, original: read('original', 'layers.json') || [], enhanced: read('enhanced', 'layers.json'),
  changes: (read('changes.json') || {}).improvements || [],
};
const out = path.join(dir, 'figma-plugin'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ name: `Build: ${project}`, id: 'html-app-builder-design', api: '1.0.0', main: 'code.js', editorType: ['figma'], documentAccess: 'dynamic-page', networkAccess: { allowedDomains: ['none'] } }, null, 2));
const json = JSON.stringify(data).replace(/\u2028|\u2029/g, ' ');
fs.writeFileSync(path.join(out, 'code.js'), `const DATA = ${json};\n` + fs.readFileSync(path.join(__dirname, 'figma-runtime.js'), 'utf8'));
fs.writeFileSync(path.join(out, 'HOW TO USE.txt'), `1. Open the Figma desktop app (Mac or Windows) and create a new, empty design file.
2. In the menu choose Plugins > Development > Import plugin from manifest...
3. Select manifest.json from this folder.
4. Run Plugins > Development > Build: ${project}
5. Wait for the message "Design built". A page or section named "Build report" lists anything that was changed, such as replaced fonts.

It only adds to the open file. It has no internet access.
Running it twice creates a second copy, so use an empty file each time.
`);
console.log(`Figma plugin: ${data.colors.length} colors, ${data.sizes.length} sizes, ${data.components.length} component variants, ${icons.length} icons, ${data.original.length} original and ${data.enhanced.length} enhanced frames, ${(json.length / 1e6).toFixed(1)} MB`);
