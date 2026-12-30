"""Check the saved driver setup and render wardrobe stills from three angles."""
from pathlib import Path
import bpy
import json, sys
from math import radians

OUT=Path(__file__).resolve().parents[1]
manifest=json.loads((OUT/'wardrobe.json').read_text())
looks=manifest['characters'][0]['looks']
bpy.ops.wm.open_mainfile(filepath=str(OUT/'Piku_Wardrobe.blend'))
s=bpy.context.scene
rig=bpy.data.objects['Piku']
s.render.use_persistent_data=True
s.cycles.max_bounces=3
s.cycles.samples=10
s.render.resolution_x=s.render.resolution_y=512
s.render.resolution_percentage=100
s.camera.location.z-=.16
s.camera.data.ortho_scale=5.26
for look in looks:
    i=look['id']
    rig['Outfit']=i
    rig['Expression']=float(look['expression'])
    rig['Colour']=look['colour']
    rig.update_tag()
    s.frame_set(i)
    bpy.context.view_layer.update()
    assert {k for k in manifest['pieces'] if not bpy.data.objects[k].hide_render}==set(look['items'])
    assert {k for k in manifest['pieces'] if bpy.data.objects[k].visible_get()}==set(look['items'])
    if '--check' in sys.argv or ('--new-only' in sys.argv and i<=20): continue
    s.camera.data.ortho_scale=5.9 if i>20 else {9:5.65,13:5.65,19:5.57,20:6.13}.get(i,5.26)
    s.camera.location.z=4.11+(s.camera.data.ortho_scale-4.78)*.5
    if '--angles' in sys.argv:
        folder=OUT/'previews'/'angles'
        folder.mkdir(exist_ok=True)
        s.render.resolution_x=s.render.resolution_y=288
        s.cycles.samples=5
        for a,suffix in [(-90,'side'),(180,'back')]:
            rig.rotation_euler.z=radians(a)
            s.render.filepath=str(folder/f'{i:02}-{suffix}.png')
            bpy.ops.render.render(write_still=True)
    else:
        rig.rotation_euler.z=radians({3:-18,4:-8,6:-29,7:-12,9:11,14:-6,16:-27,19:6}.get(i,0))
        s.render.filepath=str(OUT/look['preview'])
        bpy.ops.render.render(write_still=True)
print(len(looks),'Blender presets checked')
