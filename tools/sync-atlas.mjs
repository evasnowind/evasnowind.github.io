import { copyFile, mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const [sourceArg, destinationArg] = process.argv.slice(2);
if (!sourceArg || !destinationArg) throw new Error('Usage: node tools/sync-atlas.mjs <atlas-dir> <destination-dir>');
const source = path.resolve(sourceArg);
const destination = path.resolve(destinationArg);
const blogRoot = process.cwd();
if (destination !== path.join(blogRoot, 'source', 'snowy-realm')) {
  throw new Error('Destination must be source/snowy-realm in the blog directory');
}

const dataFiles = ['journey', 'geography', 'chronology', 'candidate-coverage',
  'route-xufengnian', 'chapter-clues', 'scene-reviews'].map(name => `data/${name}.json`);
const html = await readFile(path.join(source, 'index.html'), 'utf8');
const documents = [...html.matchAll(/href="([^"/]+\.md)"/g)].map(match => match[1]);
const files = [...new Set(['index.html', 'app.js', 'style.css', ...dataFiles, ...documents])];
// Validate all inputs before touching the destination, so missing files fail the build.
for (const file of files) {
  if (!(await stat(path.join(source, file))).isFile()) throw new Error(`Not a file: ${file}`);
  if (file.endsWith('.json')) JSON.parse(await readFile(path.join(source, file), 'utf8'));
}
await rm(destination, { recursive: true, force: true });
for (const file of files) {
  const target = path.join(destination, file);
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(path.join(source, file), target);
}
console.log(`Prepared ${files.length} atlas files in ${destination}`);
