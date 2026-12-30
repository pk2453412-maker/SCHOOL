"""Build reusable actions, web tracks and an editable 24 fps reel from the wardrobe."""
import bpy
import json
import sys
from math import radians
from mathutils import Vector
from pathlib import Path

OUT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(OUT / "tools"))
from actions import ACTIONS

base = OUT.parent / "piku-wardrobe"
looks = json.loads((base / "wardrobe.json").read_text())["characters"][0]["looks"]
bpy.ops.wm.open_mainfile(filepath=str(base / "Piku_Wardrobe.blend"))
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
rig = bpy.data.objects["Piku"]
rig.rotation_mode = "XYZ"
scene.name = "Piku | Motion"
scene.render.fps = 24
scene.render.resolution_x = scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.filepath = "//frames/Piku_"
scene.camera.data.ortho_scale = 7.1
scene.camera.location.z = 4.83
scene.frame_start = 1
scene.frame_end = sum(a[2] for a in ACTIONS)
scene.timeline_markers.clear()
assert len(rig.pose.bones) == 7
assert not any("Foot." in o.name for o in scene.objects)
assert len({a[0] for a in ACTIONS}) == len(ACTIONS) == 45
channels = dict(tilt=0, stretch=100, armL=0, armR=0, handL=0, handR=0,
                x=0, y=0, turn=0, pitch=0, shift=0, lift=0, blink=0)
frames = []
(OUT / "clips").mkdir(exist_ok=True)

def sample(curve, at, default):
    """Cubic Hermite interpolation with level tangents at direction changes."""
    points = sorted({0:default, 100:default, **curve}.items())
    slopes = [(y1-y0)/(x1-x0) for (x0,y0),(x1,y1) in zip(points,points[1:])]
    tangents = [0.]
    for a,b in zip(slopes,slopes[1:]):
        tangents.append(2*a*b/(a+b) if a*b>0 else 0.)
    tangents.append(0.)
    for i, ((x,a),(y,b)) in enumerate(zip(points,points[1:])):
        if at <= y:
            t = (at-x)/(y-x)
            return round(a+(b-a)*t*t*(3-2*t)+(y-x)*t*(1-t)*(
                (1-t)*tangents[i]-t*tangents[i+1]), 5)
    return points[-1][1]

def key(prop, value, f):
    rig[prop] = value
    rig.keyframe_insert(data_path='["'+prop+'"]', frame=f)

def pose(p, f):
    # Rotate around the barrel centre in the air. The tip remains free.
    rig.rotation_euler = (radians(p["pitch"]), 0, radians(p["turn"]))
    rig.location = Vector((p["shift"],0,2+p["lift"])) - rig.rotation_euler.to_matrix() @ Vector((0,0,2))
    for path in ("rotation_euler","location"):
        rig.keyframe_insert(data_path=path,frame=f)
    for track,prop,scale in [("tilt","Tilt",1.),("stretch","Stretch",.01),
                             ("x","Look X",.01),("y","Look Y",.01),("blink","Blink",1.)]:
        key(prop,float(p[track]*scale),f)
    for side,sign in [("L",1),("R",-1)]:
        for part in ("Arm","Hand"):
            bone = rig.pose.bones[part+"."+side]
            bone.rotation_euler.z = radians(p[part.lower()+side]*sign)
            bone.keyframe_insert(data_path="rotation_euler",index=2,frame=f)

def action(title):
    a = bpy.data.actions.new(title)
    a.use_fake_user = True
    rig.animation_data_create().action = a
    return a

guide = bpy.data.texts.new("Motion guide")
guide.write("Piku | Select an Action in the Action Editor. Use the indicated frame range.\n")
catalog = []
for i,(name,label,n,face,look,tracks) in enumerate(ACTIONS,1):
    assert tracks.keys() <= channels.keys()
    title = f"{i:02}  {label}"
    a = action(title)
    start = len(frames)+1
    scene.timeline_markers.new(title,frame=start)
    guide.write(f"{title}   1-{n}   Reel {start}-{start+n-1}\n")
    samples = []
    for j in range(n):
        p = {k:sample(tracks[k],100*j/(n-1),v) if k in tracks else v for k,v in channels.items()}
        pose(p,j+1)
        samples.append([p[k] for k in tracks])
        frames.append((p,face,look))
    key("Expression",float(face),1)
    a.asset_mark()
    a.asset_data.description = f"Piku • {label} • {n} frames at 24 fps"
    data = dict(id=name, fps=24, expression=face, channels=list(tracks), samples=samples)
    file = "clips/"+name+".json"
    (OUT/file).write_text(json.dumps(data,separators=(',',':'))+'\n')
    catalog.append(dict(id=name,name=label,file=file,frames=n,outfit=look,start=start,
                        group="Gestures" if i<=5 else "Support" if i<=15 else "Stunts"))
(OUT/"motion.json").write_text(json.dumps(dict(fps=24,defaults=channels,clips=catalog),indent=2)+'\n')
reel = action("Piku | All 45")
for f,(p,face,look) in enumerate(frames,1):
    pose(p,f)
    if f==1 or f==len(frames) or (face,look)!=frames[f-2][1:] or (face,look)!=frames[f][1:]:
        key("Expression",float(face),f)
        key("Outfit",look,f)
        key("Colour",looks[look-1]["colour"],f)
scene.frame_set(1)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"Piku_Motion.blend"),compress=True)
print("Saved",len(catalog),"actions and",len(frames),"frames")
