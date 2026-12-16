#!/usr/bin/env python3
"""Packs the plugin into wordpress/dist/ilab-home.zip with forward-slash paths (WordPress rejects Windows ones)."""
import os, zipfile

here = os.path.dirname(os.path.abspath(__file__))
source = os.path.join(here, 'ilab-home')
os.makedirs(os.path.join(here, 'dist'), exist_ok=True)
path = os.path.join(here, 'dist', 'ilab-home.zip')
with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for folder, dirs, files in os.walk(source):
        dirs[:] = sorted(d for d in dirs if not d.startswith('.'))
        for file in sorted(files):
            if not file.startswith('.'):
                full = os.path.join(folder, file)
                z.write(full, 'ilab-home/' + os.path.relpath(full, source).replace(os.sep, '/'))
print(f'ilab-home.zip: {os.path.getsize(path) / 1048576:.1f} MB, {len(z.namelist())} files')
