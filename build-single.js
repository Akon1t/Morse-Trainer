'use strict';

const fs = require('fs');
const path = require('path');

const dir = __dirname;
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');
const svg = fs.readFileSync(path.join(dir, 'icons', 'icon.svg'), 'utf8').trim();
const svgDataUri = 'data:image/svg+xml,' + encodeURIComponent(svg);

// Replace favicon & strip external manifest / apple-touch-icon for standalone file
html = html.replace(/<link rel="manifest"[^>]*>\r?\n?/g, '');
html = html.replace(/<link rel="apple-touch-icon"[^>]*>\r?\n?/g, '');
html = html.replace(/<link rel="icon"[^>]*>/g, `<link rel="icon" href="${svgDataUri}" type="image/svg+xml">`);

// Inline CSS
html = html.replace(/<link rel="stylesheet" href="styles\.css">/, () => `<style>\n${css}\n</style>`);

// Collect and inline all <script src="..."> in exact order
const scripts = [];
html = html.replace(/<script src="([^"]+)"><\/script>\r?\n?/g, (_, relPath) => {
  const full = path.join(dir, relPath);
  const code = fs.readFileSync(full, 'utf8');
  scripts.push(`/* === ${relPath} === */\n${code}`);
  return '';
});

const combined = scripts.join('\n').replace(/<\/script>/gi, '<\\/script>');
html = html.replace(/<\/body>/, () => `<script>\n${combined}\n</script>\n</body>`);

const outPath = path.join(dir, 'morse-trainer.html');
fs.writeFileSync(outPath, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outPath} (${kb} KB, ${scripts.length} scripts inlined)`);
