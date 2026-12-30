"""A separate keyed performance test for the Phase 2 rig. No audio."""
from pathlib import Path
import bpy
import math
import sys

ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'Piku_Rig.blend'))
s=bpy.context.scene
rig=bpy.data.objects['Piku']
bpy.context.preferences.filepaths.save_version=0
s.render.fps=20
s.render.resolution_x=s.render.resolution_y=540
s.frame_start=1
s.frame_end=320
s.cycles.samples=5
s.cycles.max_bounces=2
s.cycles.use_adaptive_sampling=False
s.render.use_persistent_data=True
s.render.film_transparent=False
s.camera.data.ortho_scale=5.05
bpy.ops.mesh.primitive_plane_add(size=90,location=(0,0,-.004))
plane=bpy.context.object
plane.name='Porcelain stage'
plane.visible_diffuse=False
plane.visible_glossy=False
mat=bpy.data.materials.new('Porcelain')
node=mat.node_tree.nodes['Principled BSDF']
node.inputs['Base Color'].default_value=(.5,.52,.54,1)
node.inputs['Roughness'].default_value=1
node.inputs['Specular IOR Level'].default_value=0
node.inputs['Emission Color'].default_value=(.83,.83,.84,1)
node.inputs['Emission Strength'].default_value=1.16
plane.data.materials.append(mat)

def prop(name,f,v):
    rig[name]=v
    rig.keyframe_insert(data_path='["'+name+'"]',frame=f)
def rotate(bone,f,x,y,z):
    b=rig.pose.bones[bone]
    b.rotation_euler=(x,y,z)
    b.keyframe_insert(data_path='rotation_euler',frame=f)

# Each pose holds long enough to read. Blend adjacent shape keys during the change.
poses=[0,5,-4,-7,3,-5,0,6,-7,5,-2,2,0,-5,4,-3]
colours=[0,0,2,3,4,5,6,10,1,9,8,7,11,1,2,0]
for i,(tilt,colour) in enumerate(zip(poses,colours)):
    f=1+i*20
    name=list(bpy.data.objects['Eyes'].data.shape_keys.key_blocks)[i].name if i else 'Neutral'
    s.timeline_markers.new(name,frame=f)
    prop('Expression',f,float(i))
    prop('Expression',f+13,float(i))
    prop('Colour',f,colour)
    # Palette indices are discrete. Hold each finish until the next pose.
    prop('Colour',f+19,colour)
    prop('Tilt',f+7,float(tilt))
    prop('Stretch',f,.974 if i else 1.)
    prop('Stretch',f+5,1.045 if i in (1,4,6,9,13) else 1.009)
    prop('Stretch',f+14,.979 if i in (5,8,10) else 1.)
    prop('Look X',f+7,[-.26,0,.23,.72,0,-.3,0,-.4,0,.2,.42,0,0,0,0,0][i])
    prop('Look Y',f+7,.55 if i==3 else -.58 if i in (5,10) else 0.)
    for side,k in [('L',1),('R',-1)]:
        lift=-.67 if i in (5,8,10,12) else .26 if i in (1,4,9,13) else -.22
        if i==3 and k==1: lift=-.6
        rotate('Arm.'+side,f+6,.05,k*-.096,k*lift)
        rotate('Hand.'+side,f+9,0,0,k*(lift*.55))
for f in [10,68,123,213,292,318]:
    for d,v in [(-3,0.),(0,1.),(3,0.)]:
        prop('Blink',f+d,v)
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
s.render.filepath='//Piku_Demo.mp4'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Piku_Demo.blend'),compress=True)
if '--save-only' not in sys.argv:
    bpy.ops.render.render(animation=True)
