// Home banners generated through ChatGPT (assets/banners, prompts are next to the pictures) → public/img/b-<name>.webp and -m.webp.
// The same pictures give the stories: s-<name>.webp (tall slide) and st-<name>.webp (round cover).
// Usage: node scripts/banners.mjs ../../assets/banners   (from astro/)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const src = process.argv[2];
if (!src) throw new Error('Give the folder with the PNG files');
// Phone frame: left edge, top edge and width in the 1536×1024 picture (7:5). Faces and hands must stay in it.
const CROP = {
  neuro: [480, 20, 1056], trauma: [640, 130, 896], cardio: [600, 60, 936], eko: [640, 60, 896], kosmo: [640, 230, 896],
  tomo: [640, 80, 896], patronage: [460, 160, 1076], plastic: [640, 0, 896], phleb: [540, 110, 996], gastro: [600, 230, 936],
};
for (const [n, [left, top, width]] of Object.entries(CROP)) {
  const file = path.join(src, `${n}-1.png`);
  if (!fs.existsSync(file)) { console.log('no file', n); continue; }
  const full = await sharp(file).resize(1536, 1024).toBuffer();
  const out = (s) => path.resolve('public/img', `b-${n}${s}.webp`);
  await sharp(full).webp({ quality: 78 }).toFile(out(''));
  await sharp(full).extract({ left, top, width, height: Math.round((width * 5) / 7) }).resize(840, 600).webp({ quality: 76 }).toFile(out('-m'));
  console.log(n, ...['', '-m'].map((s) => Math.round(fs.statSync(out(s)).size / 1024) + ' KB'));
}

// Stories: left edge of the 600×1024 slide and the square of the cover [left, top, side].
const STORY = {
  trauma: [760, [820, 400, 440]], plastic: [760, [820, 20, 560]], neuro: [936, [1030, 260, 330]],
  cardio: [800, [1090, 140, 420]], kosmo: [760, [740, 270, 560]], tomo: [760, null],
};
for (const [n, [left, c]] of Object.entries(STORY)) {
  const file = path.join(src, `${n}-1.png`);
  if (!fs.existsSync(file)) { console.log('no file', n); continue; }
  const full = await sharp(file).resize(1536, 1024).toBuffer();
  await sharp(full).extract({ left, top: 0, width: 600, height: 1024 }).webp({ quality: 78 }).toFile(path.resolve('public/img', `s-${n}.webp`));
  if (c) await sharp(full).extract({ left: c[0], top: c[1], width: c[2], height: c[2] }).resize(160, 160).webp({ quality: 80 }).toFile(path.resolve('public/img', `st-${n}.webp`));
  console.log('story', n);
}
