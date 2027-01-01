"""Reopen the delivery and compare every frame to its exported clip."""
from pathlib import Path
from math import radians, isclose
import bpy, json, sys
from mathutils import Vector

out = Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(out / 'Piku_Motion.blend'))
rig = bpy.data.objects['Piku']
scene = bpy.context.scene
library = json.loads((out / 'motion.json').read_text())
assert not any("Foot." in o.name for o in scene.objects)
assert len(scene.timeline_markers) == 51 == sum(bool(a.asset_data) for a in bpy.data.actions)
assert scene.frame_end == sum(c['frames'] for c in library['clips'])
assert len(rig.pose.bones) == 7
assert not any('Foot' in b.name for b in rig.pose.bones)
assert rig.animation_data.action.name == 'Piku | All 51'
for i,c in enumerate(library['clips'],1):
    a = bpy.data.actions[f"{i:02}  {c['name']}"]
    assert tuple(a.frame_range)==(1,c['frames'])
    data = json.loads((out/c['file']).read_text())
    assert data['id']==c['id'] and len(data['samples'])==c['frames']
    for j,sample in enumerate(data['samples']):
        scene.frame_set(c['start']+j)
        p = {**library['defaults'],**dict(zip(data['channels'],sample,strict=True))}
        assert rig['Outfit']==c['outfit'] and rig['Expression']==data['expression'],(c['name'],j)
        assert abs(rig['Tilt']-p['tilt'])<.0002, (c['id'],j,rig['Tilt'],p['tilt'])
        assert abs(rig['Stretch']-p['stretch']*.01)<.0002
        assert isclose(rig.rotation_euler.x,radians(p['pitch']),abs_tol=1e-5)
        assert isclose(rig.rotation_euler.z,radians(p['turn']),abs_tol=1e-5)
        centre = rig.matrix_world @ Vector((0,0,2))
        assert (centre-Vector((p['shift'],0,2+p['lift']))).length < .0002
        for side,sign in [('L',1),('R',-1)]:
            for part in ('Arm','Hand'):
                v = rig.pose.bones[part+'.'+side].rotation_euler.z
                assert abs(v-radians(sign*p[part.lower()+side]))<.0002
    if '--proof' in sys.argv and ('--new-only' not in sys.argv or i > 25):
        path = out / 'previews'
        path.mkdir(exist_ok=True)
        scene.frame_set(c['start']+int(c['frames']*(.5 if c['id'] in ['flip','backflip','jump'] else .33)))
        scene.render.resolution_x=scene.render.resolution_y=420
        scene.cycles.samples=8
        scene.cycles.max_bounces=2
        scene.render.use_persistent_data=True
        scene.render.filepath=str(path/(c['id']+'.png'))
        bpy.ops.render.render(write_still=True)
print('PASS',len(library['clips']),'action assets and',scene.frame_end,'frames')
