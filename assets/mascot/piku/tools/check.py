"""Round-trip the editable master and both web variants without changing any files."""
import bpy
import bmesh
import struct
import json
import math
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(BASE/'Piku_Master.blend'))
source = bpy.context.scene
assert source.camera is not None
assert len([o for o in source.objects if o.type=='LIGHT'])==5
assert bpy.data.objects['Happy.L'].visible_get()
assert not bpy.data.objects['Curious.L'].visible_get()
expected = {o.name: o.matrix_world.copy() for o in bpy.data.objects['Piku'].children_recursive}
for obj in source.objects:
    if obj.type != 'MESH':
        continue
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    assert all(e.is_manifold for e in bm.edges),obj.name
    assert bm.calc_volume(signed=True)>0, obj.name
    bm.free()

for key,eye in [('Base','Happy'),('Curious','Curious')]:
    path=BASE/('Piku_'+key+'.glb')
    blob=path.read_bytes()
    magic,version,length,n,kind=struct.unpack_from('<4sIII4s',blob)
    assert (magic,version,length,kind)==(b'glTF',2,len(blob),b'JSON')
    doc=json.loads(blob[20:20+n])
    assert not any('uri' in spec for spec in doc['buffers']+doc.get('images',[]))
    assert not doc.get('cameras') and not doc.get('animations')
    assert len(blob)<1024*1024
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects=bpy.context.scene.objects
    names=set(objects.keys())
    assert not any(n.startswith(('Foot.', 'Leg.')) for n in names)
    mounts={n for n in names if n.startswith('Mount.')}
    assert len(mounts)==8
    assert {'Piku','Barrel','Eraser','Cedar','Point','Mouth.Smile','Blush.R','Arm.R','Arm.L',eye+'.L',eye+'.R'}<=names
    assert not any(n.startswith('Happy.' if eye=='Curious' else 'Curious.') for n in names)
    assert not any(o.type in {'LIGHT','CAMERA'} for o in objects)
    for name in mounts:
        assert (expected[name].translation-objects[name].matrix_world.translation).length < 1e-4
    verts=[o.matrix_world @ v.co for o in objects if o.type=='MESH' for v in o.data.vertices]
    assert all(math.isfinite(f) for v in verts for f in v)
    assert abs(max(v.z for v in verts)-4)<.003
    assert abs(min(v.z for v in verts))<.01
    triangles=sum(len(p.vertices)-2 for o in objects if o.type=='MESH' for p in o.data.polygons)
    assert triangles < 40000
    print(f'{key} round-trip OK | {len(mounts)} mounts | {triangles} triangles | {len(blob)} bytes')

if '--delivery' in __import__('sys').argv:
    for name in ['Front','Side','Back','Curious']:
        im=bpy.data.images.load(str(BASE/'previews'/('Piku_'+name+'.png')))
        assert im.size[0]>=1200 and im.size[0]==im.size[1] and im.pixels[3]==0
    movie=bpy.data.movieclips.load(str(BASE/'previews'/'Piku_360.mp4'))
    assert movie.frame_duration==120 and tuple(movie.size)==(720,720)
    print('Transparent renders and 120-frame movie OK')
