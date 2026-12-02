"""Собирает кадры облёта в спрайты 6×6 (один файл на зону) и копирует метаданные.
usage: python make_sprites.py <frames_dir> <site_static_scan_dir> <site_lib_data_dir> [quality]
"""
import sys, os, json, shutil
from PIL import Image

src, dst, data_dir = sys.argv[1], sys.argv[2], sys.argv[3]
q = int(sys.argv[4]) if len(sys.argv) > 4 else 70
meta = json.load(open(os.path.join(src, "spin.json")))
N, W, H = meta["frames"], meta["w"], meta["h"]
COLS = 6; ROWS = (N + COLS - 1) // COLS
os.makedirs(os.path.join(dst, "spin"), exist_ok=True)
sizes = {}
for z in ["head", "spine", "vessels", "abdomen", "soft", "joints", "bones"]:
    sheet = Image.new("RGB", (W * COLS, H * ROWS), (23, 47, 66))
    for i in range(N):
        im = Image.open(os.path.join(src, f"{z}_{i:02d}.png")).convert("RGB")
        sheet.paste(im, ((i % COLS) * W, (i // COLS) * H))
    out = os.path.join(dst, "spin", f"{z}.webp")
    sheet.save(out, "WEBP", quality=q, method=6)
    sizes[z] = os.path.getsize(out) // 1024
meta["cols"] = COLS; meta["rows"] = ROWS
json.dump(meta, open(os.path.join(data_dir, "spin.json"), "w", encoding="utf-8"), separators=(",", ":"))
print("sprites KB:", sizes, "total", sum(sizes.values()))
