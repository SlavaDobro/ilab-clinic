# Рендер облёта 360° для блока МРТ/КТ.
# blender -b ilab-anatomy-lite.blend --python spin_render.py -- <outdir> <frames> <width> [zone] [angle_index]
import bpy, math, os, sys, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index("--") + 1:]
OUT = argv[0]; N = int(argv[1]); W = int(argv[2])
ONLY_ZONE = argv[3] if len(argv) > 3 else None
ONLY_IDX = int(argv[4]) if len(argv) > 4 else None
os.makedirs(OUT, exist_ok=True)

scn = bpy.data.scenes["ILAB_Anatomy"]; bpy.context.window.scene = scn
M = bpy.data.materials; O = bpy.data.objects
G = {"bone":"G_bone","brain":"G_brain","organ":"G_organ","artery":"G_vessel","vein":"G_vessel","heart":"G_organ","nerve":"G_organ","muscle":"G_muscle","joint":"G_joint"}
A = {"bone":"A_bone","brain":"A_brain","artery":"A_artery","vein":"A_vein","heart":"A_heart","muscle":"A_muscle","joint":"A_joint","nerve":"A_nerve"}
ZONES = {
    "head":    {"p": (0.0, 0.017, 1.621),  "ring_z": 1.621, "r": 0.17, "x": 0.0},
    "spine":   {"p": (0.0, 0.067, 1.314),  "ring_z": 1.314, "r": 0.27, "x": 0.0},
    "vessels": {"p": (0.024, -0.003, 1.441), "ring_z": 1.287, "r": 0.27, "x": 0.0},
    "abdomen": {"p": (0.009, -0.05, 0.985), "ring_z": 0.985, "r": 0.25, "x": 0.0},
    "soft":    {"p": (0.19, 0.016, 1.229),  "ring_z": 0.66,  "r": 0.30, "x": 0.0},
    "joints":  {"p": (0.081, 0.012, 0.433), "ring_z": 0.433, "r": 0.25, "x": 0.0},
    "bones":   {"p": (-0.09, 0.02, 0.657),  "ring_z": 0.657, "r": 0.25, "x": 0.0},
}

def apply_zone(zone):
    for o in scn.objects:
        if o.type != 'MESH' or not o.get("kind"): continue
        k = o["kind"]
        if zone in o["zones"].split(","): m = M[o["orgmat"]] if k == "organ" else M[A[k]]
        elif zone in o["occ"].split(","): m = M["G_faint"]
        else: m = M[G[k]]
        for s in o.material_slots: s.link = 'OBJECT'; s.material = m

cam = O["AnaCam"]
D = 4.35; CZ = cam.location.z; BASE = cam.rotation_euler.z
# свет едет вместе с камерой, чтобы освещение не менялось при облёте
for ln in ("Key", "Fill", "Rim"):
    l = O[ln]; mw = l.matrix_world.copy(); l.parent = cam; l.matrix_parent_inverse = cam.matrix_world.inverted(); l.matrix_world = mw

r = scn.render
r.resolution_x = W; r.resolution_y = round(W * 1000 / 760); r.resolution_percentage = 100
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'
scn.eevee.taa_render_samples = 48

def place(theta):
    cam.location = (D * math.sin(theta), -D * math.cos(theta), CZ)
    cam.rotation_euler = (math.radians(90), 0, theta)
    bpy.context.view_layer.update()

angles = [BASE + 2 * math.pi * i / N for i in range(N)]
meta = {"frames": N, "w": r.resolution_x, "h": r.resolution_y, "hot": {}}
body_c = Vector((0, 0.01, 0.9))
for i, th in enumerate(angles):
    place(th)
    fwd = Vector((-math.sin(th), math.cos(th), 0))  # направление взгляда камеры
    row = {}
    for z, c in ZONES.items():
        p = Vector(c["p"]); s = world_to_camera_view(scn, cam, p)
        depth = (p - body_c).dot(fwd)
        row[z] = [round(s.x * 100, 1), round((1 - s.y) * 100, 1), 1 if depth < 0.03 else 0]
    meta["hot"][i] = row
json.dump(meta, open(os.path.join(OUT, "spin.json"), "w"))

for z, c in ZONES.items():
    if ONLY_ZONE and z != ONLY_ZONE: continue
    apply_zone(z)
    for i, th in enumerate(angles):
        if ONLY_IDX is not None and i != ONLY_IDX: continue
        place(th)
        a = math.atan((c["ring_z"] - CZ) / D); t = a - math.radians(14)
        for k, R in enumerate([c["r"], c["r"] * 1.13]):
            ring = O[f"AnaRing{k}"]; ring.scale = (R, R, R); ring.location = (c["x"], 0.02, c["ring_z"])
            ring.rotation_euler = (t, 0, th)
        r.filepath = os.path.join(OUT, f"{z}_{i:02d}.png")
        bpy.ops.render.render(write_still=True, scene=scn.name)
print("SPIN_DONE")
