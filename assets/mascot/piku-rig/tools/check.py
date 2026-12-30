"""Test the Blender control surface, the keyed example and the imported skin."""
from pathlib import Path
import bpy
import sys
import json
import math

ROOT=Path(__file__).resolve().parents[1]
cfg=json.loads((ROOT/'controls.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'Piku_Rig.blend'))
rig=bpy.data.objects['Piku']
def set_controls(**values):
    for name,v in values.items():
        rig[name]=v
    rig.update_tag()
    bpy.context.view_layer.update()
    bpy.context.scene.frame_set(1)

def value(part,key):
    return bpy.data.objects[part].data.shape_keys.key_blocks[key].value

def position(name,vid):
    obj=bpy.data.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
    return obj.matrix_world @ obj.data.vertices[vid].co

assert len(rig.pose.bones)==7
assert not any('Foot.' in o.name for o in bpy.data.objects)
assert sum(o.name.startswith('Mount.') for o in rig.children)==8
assert len(cfg['expressions'])==16
for i,key in enumerate(cfg['expressions']):
    set_controls(Expression=float(i),Blink=0.)
    for part in ('Eyes','Mouth'):
        for other in cfg['expressions'][1:]:
            assert value(part,other)==float(other==key),(part,key,other)
    assert (ROOT/'previews'/(key+'.png')).exists()
    set_controls(Blink=1.)
    assert value('Eyes','Blink')==1.
    if i:
        assert value('Eyes',key)==0 and value('Mouth',key)==1
set_controls(Expression=2.5,Blink=.5)
assert abs(value('Eyes','Wink')-.25)<1e-6 and abs(value('Mouth','Thinking')-.5)<1e-6
set_controls(Expression=0.,Blink=0.)
for i,colour in enumerate(cfg['colours'].values()):
    set_controls(Colour=i)
    m=bpy.data.materials['01 | Mango lacquer']
    expected=[]
    for n in [0,2,4]:
        x=int(colour[n:n+2],16)/255
        expected.append(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4)
    for rgba in (m.diffuse_color,m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value):
        assert all(abs(a-b)<.00001 for a,b in zip(expected,rgba)),(i,list(rgba))
eye=position('Eyes',0)
top=position('Eraser',0)
set_controls(**{'Look X':1.,'Look Y':1.})
assert (position('Eyes',0)-eye).length>.09
assert (position('Eraser',0)-top).length<.0001
set_controls(Tilt=10.,Stretch=1.1)
assert (position('Eraser',0)-top).length>.4
for side in ['L','R']:
    for joint in ['Arm','Hand']:
        bone=rig.pose.bones[joint+'.'+side]
        part='Skin.Arm.'+side
        index=len(bpy.data.objects[part].data.vertices)-1
        old=position(part,index)
        bone.rotation_euler.z=.24
        bpy.context.view_layer.update()
        assert (position(part,index)-old).length>.01,(part,joint)
print('OK all 16 faces, crossfades, eyelids, 12 finishes, gaze and limb deformation')
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'Piku_Demo.blend'))
s=bpy.context.scene
assert len(s.timeline_markers)==16
rig=bpy.data.objects['Piku']
for i,name in enumerate(cfg['expressions']):
    s.frame_set(i*20+6)
    assert abs(rig['Expression']-i)<.0001
    if i:
        assert value('Mouth',name)>.99
palette=set()
for start in range(1,321,20):
    colours=set()
    for f in range(start,start+20):
        s.frame_set(f)
        colours.add(rig['Colour'])
    assert len(colours)==1
    palette.update(colours)
assert palette==set(range(12))
print('OK keyed example, 16 poses and stable palette for each pose')
if '--delivery' in sys.argv:
    movie=bpy.data.movieclips.load(str(ROOT/'Piku_Demo.mp4'))
    assert movie.frame_duration==320 and tuple(movie.size)==(540,540)
    print('OK 320 video frames')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'Piku_Rig.glb'))
all_objects=bpy.context.scene.objects
assert len([o for o in all_objects if o.type=='ARMATURE'])==1
assert sum(o.name.startswith('Mount.') for o in all_objects)==8
for part in ['Eyes','Mouth']:
    mesh=all_objects[part]
    assert all(key in mesh.data.shape_keys.key_blocks for key in cfg['expressions'][1:])
    assert any(mod.type=='ARMATURE' for mod in mesh.modifiers)
    assert all(math.isfinite(n) for v in mesh.data.vertices for n in v.co)
assert 'Blink' in all_objects['Eyes'].data.shape_keys.key_blocks
print('OK GLB reimport, skin, mounts and morphs')
