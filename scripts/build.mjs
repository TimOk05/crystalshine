import { cp, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'dist');
await mkdir(out, { recursive: true });
const files = ['index.html', 'styles.css', 'app.js', 'glass.js', 'assets'];
await Promise.all(files.map(file => cp(path.join(root, file), path.join(out, file), { recursive: true })));
await writeFile(path.join(out, '.nojekyll'), '');
console.log('Built CrystalShine into dist.');
