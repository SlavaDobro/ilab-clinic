// Department header photos generated through ChatGPT (assets/dept-photos, see PROGRESS.md) → public/dept/photo/.
// Usage: node scripts/dept-photos.mjs <folder with <id>-1.png>
// <id>.webp: wide crop for the panel (3:2), <id>-m.webp: the phone strip (760×420) with the subject kept in view.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const src = process.argv[2];
if (!src) throw new Error('Give the folder with the PNG files');
const out = path.resolve('public/dept/photo');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(src).filter((x) => /-1\.png$/.test(x))) {
  const id = f.replace(/-1\.png$/, ''), from = path.join(src, f);
  await sharp(from).resize(1200, 800, { fit: 'cover' }).webp({ quality: 78, effort: 6 }).toFile(path.join(out, `${id}.webp`));
  await sharp(from).resize(760, 420, { fit: 'cover', position: 'attention' }).webp({ quality: 76, effort: 6 }).toFile(path.join(out, `${id}-m.webp`));
  console.log(id, ['', '-m'].map((s) => Math.round(fs.statSync(path.join(out, `${id}${s}.webp`)).size / 1024) + ' KB').join(' / '));
}
