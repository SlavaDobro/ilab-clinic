// Site pictures generated through ChatGPT (see PROGRESS.md) → public/img/*.webp.
// Usage: node scripts/site-images.mjs <folder with body-1.png, scan-1.png, mri-1.png, dental-1.png, kids-1.png, lab-1.png>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const src = process.argv[2];
if (!src) throw new Error('Give the folder with the PNG files');
const out = path.resolve('public/img');
fs.mkdirSync(out, { recursive: true });
const file = (n) => path.join(src, `${n}-1.png`);
const save = async (img, name, quality = 80, more = {}) => { const to = path.join(out, `${name}.webp`); await img.webp({ quality, ...more }).toFile(to); console.log(name, Math.round(fs.statSync(to).size / 1024) + ' KB'); };

// The body and its scan share one frame, so the scan can be laid over the body. CT is the same scan in the warm colour.
// The studio backdrop is divided out to white (row by row, from the left and right edges), then white is turned into
// transparency, so only the figure is left and it sits on any background.
const flat = await sharp(file('body')).resize(800, 1200).removeAlpha().raw().toBuffer({ resolveWithObject: true });
{
  const { width: w, height: h, channels: ch } = flat.info, d = flat.data, E = 24, R = 12;
  const edge = (y, x0, c) => { let sum = 0, n = 0; for (let yy = Math.max(0, y - R); yy <= Math.min(h - 1, y + R); yy++) for (let x = x0; x < x0 + E; x++) { sum += src0[(yy * w + x) * ch + c]; n++; } return sum / n; };
  const src0 = Buffer.from(d);
  for (let y = 0; y < h; y++) for (let c = 0; c < 3; c++) {
    const l = edge(y, 0, c), r = edge(y, w - E, c);
    for (let x = 0; x < w; x++) { const i = (y * w + x) * ch + c; d[i] = Math.min(255, (src0[i] * 262) / (l + ((r - l) * x) / w)); }
  }
}
const px = flat.info.width * flat.info.height, cut = Buffer.alloc(px * 4);
for (let i = 0; i < px; i++) {
  const c = [0, 1, 2].map((k) => flat.data[i * flat.info.channels + k]);
  let a = 1 - Math.min(...c) / 255; if (a < 0.06) a = 0;
  for (let k = 0; k < 3; k++) cut[i * 4 + k] = a ? Math.max(0, Math.min(255, (c[k] - 255 * (1 - a)) / a)) : 255;
  cut[i * 4 + 3] = Math.round(a * 255);
}
await save(sharp(cut, { raw: { width: flat.info.width, height: flat.info.height, channels: 4 } }), 'body', 72, { alphaQuality: 45, effort: 6 });
await save(sharp(file('scan')).resize(800, 1200), 'body-mri', 78);
const { data, info } = await sharp(file('scan')).resize(800, 1200).greyscale().raw().toBuffer({ resolveWithObject: true });
const ramp = [[0, [26, 12, 4]], [0.35, [150, 66, 8]], [0.7, [246, 150, 62]], [1, [255, 246, 234]]];
const rgb = Buffer.alloc(info.width * info.height * 3);
for (let i = 0; i < info.width * info.height; i++) {
  const v = data[i * info.channels] / 255;
  const k = ramp.findIndex(([t]) => v <= t) || 1;
  const [t0, a] = ramp[k - 1], [t1, b] = ramp[k];
  const m = (v - t0) / (t1 - t0);
  for (let c = 0; c < 3; c++) rgb[i * 3 + c] = a[c] + (b[c] - a[c]) * m;
}
await save(sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } }), 'body-ct', 78);

for (const n of ['mri', 'dental', 'kids', 'clinic', 'surgery', 'cardio']) {
  if (!fs.existsSync(file(n))) continue;
  await save(sharp(file(n)).resize(1536, 1024), n, 78);
  // Phones get the right part only: that is where the subject is.
  const full = await sharp(file(n)).resize(1536, 1024).toBuffer();
  await save(sharp(full).extract({ left: 640, top: 0, width: 896, height: 1024 }).resize(700, 800), `${n}-m`, 76);
}
for (const n of ['lab']) if (fs.existsSync(file(n))) await save(sharp(file(n)).resize(800, 1200), n, 78);
// Round covers for the stories.
const cover = async (n, box, name) => fs.existsSync(file(n)) && save(sharp(await sharp(file(n)).extract(box).toBuffer()).resize(160, 160), `st-${name}`, 80);
await cover('mri', { left: 840, top: 160, width: 680, height: 680 }, 'mri');
await cover('scan', { left: 352, top: 10, width: 320, height: 320 }, 'ct');
await cover('dental', { left: 880, top: 220, width: 560, height: 560 }, 'dental');
await cover('kids', { left: 900, top: 20, width: 560, height: 560 }, 'kids');
await cover('lab', { left: 100, top: 360, width: 520, height: 520 }, 'lab');
