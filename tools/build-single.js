'use strict';
// Bundles the site into ONE self-contained HTML file (CSS, JS modules, images, hero video inlined)
// so it can be opened on a phone without a server. Usage: node tools/build-single.js

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist');
const OUT = path.join(OUT_DIR, 'alpine-black-preview.html');
const MODULE_ORDER = ['depth', 'tilt', 'car-fx', 'ui', 'main'];
const MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const dataUri = (rel) => `data:${MIME[path.extname(rel)]};base64,${fs.readFileSync(path.join(ROOT, rel)).toString('base64')}`;

/** Wrap each ES module in its own scope, exposing its exports as __m_<name>. */
function bundleModules() {
  return MODULE_ORDER.map((name) => {
    let src = read(`js/${name}.js`);
    src = src.replace(/^import\s*\{([^}]+)\}\s*from\s*'\.\/([\w-]+)\.js';\s*$/gm, (_, names, mod) => `const {${names}} = __m_${mod.replace(/-/g, '_')};`);
    const exported = [...src.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
    src = src.replace(/^export\s+/gm, '');
    return `const __m_${name.replace(/-/g, '_')} = (() => {\n${src}\nreturn { ${exported.join(', ')} };\n})();`;
  }).join('\n\n');
}

function inlineAssets(text) {
  return text.replace(/assets\/([\w.-]+\.(?:webp|jpg|png|svg))/g, (m, file) => dataUri(`assets/${file}`));
}

function build() {
  let html = read('index.html');
  const css = read('css/base.css') + '\n' + read('css/sections.css');
  html = html.replace(/<link rel="preload" as="image"[^>]*>\s*/, '');
  html = html.replace(/<link rel="stylesheet" href="css\/base\.css">\s*<link rel="stylesheet" href="css\/sections\.css">/, () => `<style>\n${css}\n</style>`);
  // hero video: inline as base64, turned into a blob URL at runtime (data: video is unreliable on iOS)
  html = html.replace('src="assets/hero-loop.mp4" ', '');
  const videoB64 = fs.readFileSync(path.join(ROOT, 'assets/hero-loop.mp4')).toString('base64');
  const videoBoot = `<script type="text/plain" id="heroVideoData">${videoB64}</script>
<script>
(() => {
  try {
    const b64 = document.getElementById('heroVideoData').textContent;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    document.getElementById('heroVideo').src = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
  } catch (e) { /* poster image stays */ }
})();
</script>`;
  const js = inlineAssets(bundleModules());
  html = html.replace(/<script type="module" src="js\/main\.js"><\/script>/, () => `${videoBoot}\n<script>\n${js}\n</script>`);
  html = inlineAssets(html);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT, html);
  const leftovers = (html.match(/["'(]assets\//g) || []).length;
  process.stdout.write(`built ${OUT} (${(fs.statSync(OUT).size / 1048576).toFixed(2)} MiB), unresolved asset refs: ${leftovers}\n`);
}

build();
