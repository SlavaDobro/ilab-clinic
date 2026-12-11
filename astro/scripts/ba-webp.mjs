// Before/after illustrations (generated through ChatGPT, see PROGRESS.md) → public/ba/<name>.webp, 1200×750.
// Usage: node scripts/ba-webp.mjs <folder with PNG files>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const src = process.argv[2];
if (!src) throw new Error('Give the folder with the PNG files');
const out = path.resolve('public/ba');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.png'))) {
  const to = path.join(out, f.replace(/\.png$/, '.webp'));
  // White margins some generations add around the picture are trimmed first.
  await sharp(await sharp(path.join(src, f)).trim({ background: '#ffffff', threshold: 25 }).toBuffer()).resize(1200, 750, { fit: 'cover', position: 'centre' }).webp({ quality: 78 }).toFile(to);
  console.log(f, '→', path.relative(process.cwd(), to), Math.round(fs.statSync(to).size / 1024) + ' KB');
}
