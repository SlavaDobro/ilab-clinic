// Department icons (generated through ChatGPT, transparent PNG) → public/dept/<id>.webp, 320×320 with alpha.
// Usage: node scripts/dept-icons.mjs <folder with PNG files>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const src = process.argv[2];
if (!src) throw new Error('Give the folder with the PNG files');
const out = path.resolve('public/dept');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.png') && !x.startsWith('ref-'))) {
  const to = path.join(out, f.replace(/\.png$/, '.webp'));
  const meta = await sharp(path.join(src, f)).metadata();
  if (!meta.hasAlpha) console.warn('no alpha:', f);
  // Trim the empty edges so every object fills the square the same way, then pad back to a square.
  const trimmed = await sharp(path.join(src, f)).trim().toBuffer();
  await sharp(trimmed)
    .resize(296, 296, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 12, bottom: 12, left: 12, right: 12, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 82, alphaQuality: 90 })
    .toFile(to);
  console.log(f, '→', path.relative(process.cwd(), to), Math.round(fs.statSync(to).size / 1024) + ' KB');
}
