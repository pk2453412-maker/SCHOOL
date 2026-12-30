"""Render a short silent wardrobe turn and save the editable outfit timeline."""
import bpy, json, math,sys
from pathlib import Path
OUT=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(OUT/'Piku_Wardrobe.blend'))
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
rig=bpy.data.objects['Piku']
s.render.resolution_x=s.render.resolution_y=540
s.render.fps=15
s.frame_start=1
s.frame_end=300
s.render.use_persistent_data=True
s.cycles.samples=5
s.cycles.max_bounces=2
s.render.film_transparent=False
s.camera.data.ortho_scale=6.03
s.camera.location.z=4.735
bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,-.006))
floor=bpy.context.object
floor.visible_diffuse=False
floor.visible_glossy=False
mat=bpy.data.materials.new('Pearl')
p=mat.node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value=(.46,.47,.56,1)
p.inputs['Emission Color'].default_value=(.78,.79,.89,1)
p.inputs['Emission Strength'].default_value=1.2
p.inputs['Roughness'].default_value=1
floor.data.materials.append(mat)
def prop(name,f,value):
    rig[name]=value
    rig.keyframe_insert(data_path='["'+name+'"]',frame=f)
looks=json.loads((OUT/'wardrobe.json').read_text())['characters'][0]['looks']
for look in looks:
    i=look['id']
    start=15*i-14
    s.timeline_markers.new(look['name'],frame=start)
    for f in [start,start+14]:
        prop('Outfit',f,i)
        prop('Colour',f,look['colour'])
        prop('Expression',f,float(look['expression']))
    for j,stretch in [(0,.985),(4,1.023),(9,1.),(14,.985)]:
        prop('Stretch',start+j,stretch)
    angle={3:-21,6:-34,7:-12,9:9,16:-36}.get(i,(-1)**i*6)
    for j,a in [(0,0),(8,angle),(14,0)]:
        rig.rotation_euler.z=math.radians(a)
        rig.keyframe_insert(data_path='rotation_euler',index=2,frame=start+j)
    if i in (2,4,8,14,18,19):
        for j,value in [(2,0.),(4,1.),(6,0.)]:prop('Blink',start+j,value)
prop('Blink',1,0.)
s.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
s.render.image_settings.media_type='VIDEO'
s.render.image_settings.file_format='FFMPEG'
s.render.ffmpeg.format='MPEG4'
s.render.ffmpeg.codec='H264'
s.render.ffmpeg.constant_rate_factor='HIGH'
s.render.ffmpeg.audio_codec='NONE'
s.render.filepath='//Wardrobe_Demo.mp4'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Wardrobe_Demo.blend'),compress=True)
for f in range(1,301):
    s.frame_set(f)
    expected=looks[(f-1)//15]
    assert rig['Outfit']==expected['id'] and rig['Colour']==expected['colour']
    assert {o.name for o in bpy.data.collections['09  Wardrobe | select Outfit on Piku'].objects if not o.hide_render}==set(expected['items'])
if '--save-only' not in sys.argv:
    bpy.ops.render.render(animation=True)
