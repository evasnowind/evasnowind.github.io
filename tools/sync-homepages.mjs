import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Run after Hexo. Only publish the gallery and its browser dependencies.
const [input] = process.argv.slice(2);
if (!input) throw new Error('Usage: node tools/sync-homepages.mjs <homepage-preview-collection>');
const source = path.resolve(input);
const output = path.resolve('public/homepage-preview-collection');
const files = new Map();

async function load(name) {
  const file = path.join(source, name);
  if (!(await lstat(file)).isFile()) throw new Error('Expected regular file: ' + name);
  return readFile(file);
}

for (const folder of ['assets', 'designs']) {
  if (!(await lstat(path.join(source, folder))).isDirectory()) throw new Error('Invalid folder: ' + folder);
}

const designs = JSON.parse(await load('designs.json'));
if (!Array.isArray(designs) || !designs.length) throw new Error('Missing gallery data');
const index = (await load('index.html')).toString();
const brand = '<span class="gallery-monogram">P</span>';
files.set('index.html', index
  .replace(brand, '<a class="gallery-monogram" href="/" aria-label="返回首页" title="返回首页">P</a>')
  .replace('风格预览 · 未发布', '<a href="/">返回首页</a>'));
files.set('assets/designs-data.js', 'window.HOME_DESIGNS = ' + JSON.stringify(designs) + ';\n');
for (const name of ['assets/favicon.ico', 'assets/gallery.css', 'assets/gallery.js']) {
  files.set(name, await load(name));
}
for (const { id } of designs) {
  const name = 'designs/' + id + '.html';
  if (!/^\d+-[a-z0-9-]+$/.test(id) || files.has(name)) throw new Error('Invalid design: ' + id);
  const html = (await load(name)).toString();
  // The root now serves the castle landing page. Only the exact blog link moves.
  files.set(name, html.replaceAll('href="https://prayerlaputa.com/"', 'href="/blog/"')
    .replaceAll('href="https://prayerlaputa.com/', 'href="/'));
  for (const [, asset] of html.matchAll(/(?:src|href)=["']\.\.\/assets\/([^"']+)["']/g)) {
    if (!/^[a-zA-Z0-9_-]+\.(css|webp|png|jpg|ico|svg)$/.test(asset)) {
      throw new Error('Unexpected gallery asset: ' + asset);
    }
    const key = 'assets/' + asset;
    if (!files.has(key)) files.set(key, await load(key));
  }
}

for (const [name, content] of files) {
  const target = path.join(output, name);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}
console.log('Published ' + designs.length + ' designs (' + files.size + ' files) to ' + output);
