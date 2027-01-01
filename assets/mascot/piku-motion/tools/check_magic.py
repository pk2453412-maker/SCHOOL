"""Reopen the transition reel and check each frame, costume and visible effect."""
import bpy,json
from pathlib import Path
from math import isfinite
from mathutils import Vector
out=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(out/'Piku_Magic.blend'))
scene=bpy.context.scene
rig=scene.objects['Piku']
pivot=scene.objects['MorphPivot']
catalog=json.loads((out/'magic.json').read_text())
assert len(scene.timeline_markers)==len(catalog['names'])==6
assert scene.frame_end==catalog['frames']*6
assert rig.parent==pivot and not any("Foot" in ob.name for ob in scene.objects)
costumes=[40,21,25,29,24,39,33]
for k,name in enumerate(catalog['names']):
    for j in range(catalog['frames']):
        scene.frame_set(k*catalog['frames']+j+1)
        assert rig['Outfit']==costumes[k+int(j>=14)],(k,j,rig['Outfit'])
        active=[o for o in bpy.data.collections['Piku | FX'].objects if o.type=='MESH' and o.scale.length>.001]
        assert all(o.name.startswith(name) for o in active)
        assert all(isfinite(n) for row in rig.matrix_world for n in row)
        if j in (0,28):
            assert not active and (rig.matrix_world @ Vector((0,0,2))-Vector((0,0,2))).length<.001
        if j==14: assert active and (pivot.scale.x<.01 or k in (1,3))
    print("PASS",name)
print("PASS",scene.frame_end,"frames")