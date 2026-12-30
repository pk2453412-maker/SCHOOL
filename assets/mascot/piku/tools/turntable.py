"""Render a silent H.264 turntable from the saved master. Use -- --test for one frame."""
from pathlib import Path
import sys
import math
import bpy

ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/"Piku_Master.blend"))
s=bpy.context.scene
piku=bpy.data.objects["Piku"]
s.render.resolution_x=s.render.resolution_y=720
s.cycles.samples=10
s.cycles.max_bounces=2
s.cycles.use_adaptive_sampling=False
s.render.use_persistent_data=True
s.render.film_transparent=False
s.camera.data.ortho_scale=5.12
bpy.ops.mesh.primitive_plane_add(size=90,location=(0,0,-.002))
plane=bpy.context.object
plane.name="Chalk | seamless"
plane.visible_diffuse=False
plane.visible_glossy=False
mat=bpy.data.materials.new("Pearl white")
node=mat.node_tree.nodes["Principled BSDF"]
node.inputs['Base Color'].default_value=(.532,.552,.59,1)
node.inputs['Roughness'].default_value=1
node.inputs['Specular IOR Level'].default_value=0
node.inputs['Emission Color'].default_value=(.76,.8,.88,1)
node.inputs['Emission Strength'].default_value=1.16
plane.data.materials.append(mat)
for i in range(s.frame_end+1):
    a=2*math.pi*i/s.frame_end
    piku.rotation_euler.z=-a+.21*math.sin(2*a)
    piku.keyframe_insert('rotation_euler',index=2,frame=1+i)
if '--test' in sys.argv:
    s.frame_set(9)
    s.render.filepath=str(ROOT/'previews'/'Proof_Movie.png')
    bpy.ops.render.render(write_still=True)
else:
    s.render.image_settings.media_type='VIDEO'
    s.render.image_settings.file_format='FFMPEG'
    s.render.ffmpeg.format='MPEG4'
    s.render.ffmpeg.codec='H264'
    s.render.ffmpeg.constant_rate_factor='PERC_LOSSLESS'
    s.render.ffmpeg.audio_codec='NONE'
    s.render.filepath=str(ROOT/'previews'/'Piku_360.mp4')
    bpy.ops.render.render(animation=True)
