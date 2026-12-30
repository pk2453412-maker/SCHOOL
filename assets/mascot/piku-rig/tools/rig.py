"""Create the Phase 2 controls from the unmodified Piku master. Blender 5.3."""
from pathlib import Path
import bpy
import bmesh
import json
import sys
from math import cos, sin, pi, sqrt
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[1]
PREVIEWS = ROOT / 'previews'
PREVIEWS.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(ROOT.parent/'piku'/'Piku_Master.blend'))
S = bpy.context.scene
S.name = 'Piku | Performance'
bpy.context.preferences.filepaths.save_version = 0
S.render.resolution_x = S.render.resolution_y = 1000
S.render.filepath = '//previews/Portrait.png'
S.cycles.samples = 20
C = bpy.context
objects = bpy.data.objects

# Eye profiles specify width, height, arch, slope, elevation, glint size and brow.
eyes = {
    'round': (.193,.209,0,0,0,1,0,0),
    'joy': (.228,.051,.178,0,-.05,0,0,0),
    'wink': (.196,.048,.088,-.082,-.014,0,0,0),
    'big': (.208,.225,0,0,.013,1.12,0,0),
    'sparkle': (.202,.216,0,0,.012,1.44,0,0),
    'narrow': (.176,.117,0,-.03,.016,.66,.105,.025),
    'raised': (.18,.175,0,0,.035,1,.119,.059),
    'down': (.182,.151,0,0,-.057,.88,.113,-.052),
    'worry': (.165,.169,0,0,-.042,1.12,.132,-.065),
    'wide': (.141,.176,0,0,.009,1.05,.112,.016),
    'snooze': (.178,.035,-.059,0,-.013,0,0,0),
    'calm': (.166,.035,-.104,0,.025,0,0,0),
    'firm': (.164,.15,0,0,-.016,.72,.139,.048),
    'squeeze': (.179,.059,.112,.035,.024,0,0,0),
    'blink': (.178,.032,-.022,0,0,0,0,0),
}
# left eye on screen, right eye, mouth half width / height / smile / lift / slant, tongue
looks = {
    'Neutral': ('round','round',.151,.027,.057,-.022,0,0),
    'Happy': ('joy','joy',.261,.177,.139,0,0,.92),
    'Wink': ('big','wink',.232,.153,.123,.012,.022,.88),
    'Thinking': ('raised','narrow',.122,.029,.018,-.009,.046,0),
    'Excited': ('sparkle','sparkle',.245,.186,.093,.008,0,.92),
    'Sad': ('worry','worry',.144,.029,-.080,-.031,0,0),
    'Surprised': ('wide','wide',.114,.14,0,-.014,0,.43),
    'Cool': ('narrow','round',.184,.033,.082,-.005,.05,0),
    'Sleepy': ('snooze','snooze',.065,.078,0,-.049,0,0),
    'Celebration': ('joy','big',.266,.191,.135,.022,-.018,1),
    'Reading': ('down','down',.123,.028,.015,-.044,0,0),
    'Polite': ('calm','calm',.15,.027,.061,-.027,0,0),
    'Serious': ('firm','firm',.152,.026,.001,-.042,0,0),
    'Laughing': ('squeeze','squeeze',.306,.207,.131,.013,0,1),
    'Relaxed': ('calm','calm',.19,.065,.088,-.009,0,.38),
    'Welcome': ('big','big',.218,.151,.104,-.014,0,.95),
}
palette = {
    'Classic Yellow':'FFBC09','Sky Blue':'64AEFF','Mint Green':'80DAAA',
    'Lavender':'B49AFB','Orange':'FF903E','Pink':'FF89AF','Cream':'FFE5BE',
    'Red':'F45054','Chocolate':'B57652','Turquoise':'43D2C6',
    'Navy Blue':'384E7F','Golden':'EAA022',
}
default = list(looks).index('Welcome')
controls = bpy.data.collections.new('00  Performance controls')
S.collection.children.link(controls)
facecol = bpy.data.collections['02  Smile and cheeks']
facecol.name = '02  Expression meshes'
for ob in list(objects):
    if ob.name.startswith(('Happy.','Curious.','Glimmer.','Catchlight.','Mouth.')):
        objects.remove(ob,do_unlink=True)
for name in ['03  Eyes | Happy','04  Eyes | Curious']:
    bpy.data.collections.remove(bpy.data.collections[name])
oldroot=objects['Piku']
for ob in list(oldroot.children):
    world=ob.matrix_world.copy()
    ob.parent=None
    ob.matrix_world=world
objects.remove(oldroot,do_unlink=True)

skeleton = bpy.data.armatures.new('Piku | Skeleton')
rig = objects.new('Piku',skeleton)
controls.objects.link(rig)
C.view_layer.objects.active=rig
rig.select_set(True)
skeleton.display_type='STICK'
rig.show_in_front=True
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,loc,size,parent=None):
    b=skeleton.edit_bones.new(name)
    b.head=Vector(loc)
    b.tail=b.head+Vector((0,0,size))
    if parent:
        b.parent=skeleton.edit_bones[parent]

bone('Root',(0,0,0),.26)
bone('Body',(0,0,.26),1.22,'Root')
bone('Gaze',(0,0,1.94),.26,'Body')
for side,k in [('L',1),('R',-1)]:
    bone('Arm.'+side,(.94*k,.01,1.38),.30,'Body')
    bone('Hand.'+side,(1.30*k,-.06,1.49),.24,'Arm.'+side)
bpy.ops.object.mode_set(mode='OBJECT')
for b in rig.pose.bones:
    b.rotation_mode='XYZ'

def prop(name,value,low,high,desc):
    rig[name]=value
    rig.id_properties_ui(name).update(min=low,max=high,default=value,description=desc)
prop('Expression',float(default),0.,15.,'0 Neutral. See the Face Guide text for indices. Fractional values blend neighbours.')
prop('Colour',0,0,11,'0 Classic Yellow. See the Face Guide text for all 12 finishes.')
prop('Blink',0.,0.,1.,'Close both eyes while preserving the mouth.')
prop('Look X',0.,-1.,1.,'Look left or right.')
prop('Look Y',0.,-1.,1.,'Look down or up.')
prop('Tilt',0.,-12.,12.,'Body tilt in degrees from the pencil tip pivot.')
prop('Stretch',1.,.86,1.14,'Vertical stretch with compensating width.')

def drive(target,channel,expression,names,index=None):
    fcurve=target.driver_add(channel) if index is None else target.driver_add(channel,index)
    d=fcurve.driver
    d.type='SCRIPTED'
    for short,long in names.items():
        v=d.variables.new()
        v.type='SINGLE_PROP'
        v.name=short
        v.targets[0].id=rig
        v.targets[0].data_path='["'+long+'"]'
    d.expression=expression
    return d

body=rig.pose.bones['Body']
drive(body,'rotation_euler','-tilt*0.017453293',{'tilt':'Tilt'},2)
for axis in range(3):
    drive(body,'scale','s' if axis==1 else '1/sqrt(s)',{'s':'Stretch'},axis)
gaze=rig.pose.bones['Gaze']
drive(gaze,'rotation_euler','-0.125*x',{'x':'Look X'},2)
drive(gaze,'location','0.074*y',{'y':'Look Y'},1)
# The controlled lacquer is shared by the barrel and arms.
lacquer=bpy.data.materials['01 | Mango lacquer']
def linear(h):
    val=int(h,16)/255
    return val/12.92 if val<=.04045 else ((val+.055)/1.055)**2.4
for axis in range(3):
    values=[linear(h[2*axis:2*axis+2]) for h in palette.values()]
    expr=''.join(f'{v:.6f} if c=={i} else ' for i,v in enumerate(values[:-1]))+f'{values[-1]:.6f}'
    assert len(expr)<256
    drive(lacquer.node_tree.nodes['Principled BSDF'].inputs['Base Color'],'default_value',expr,{'c':'Colour'},axis)
    drive(lacquer,'diffuse_color',expr,{'c':'Colour'},axis)

# Shared closed ellipsoids are parameterised in barrel coordinates. Every key
# keeps identical vertex order so Blender and glTF interpolate the same mesh.
def skin(x,z):
    r=1.048-min(.022,.086*(z-2.02)**2)
    return -sqrt(r*r-x*x)

def parametric(name,parts,poses,point):
    data=bpy.data.meshes.new(name)
    obj=objects.new(name,data)
    facecol.objects.link(obj)
    params=[]
    faces=[]
    indices=[]
    for part,material,n,h in parts:
        base=len(params)
        bm=bmesh.new()
        bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=h,radius=1)
        bm.verts.index_update()
        params.extend((part,*v.co) for v in bm.verts)
        data.materials.append(bpy.data.materials[material])
        for f in bm.faces:
            faces.append(tuple(base+v.index for v in f.verts))
            indices.append(len(data.materials)-1)
        bm.free()
    data.from_pydata([point('Neutral',*p) for p in params],[],faces)
    for f,i in zip(data.polygons,indices):
        f.material_index=i
        f.use_smooth=True
    data.update()
    obj.shape_key_add(name='Basis')
    for i,pose in enumerate(poses):
        if pose=='Neutral':
            continue
        key=obj.shape_key_add(name=pose,from_mix=False)
        for v,p in zip(key.data,params):
            v.co=point(pose,*p)
        if pose=='Blink':
            drive(key,'value','b',{'b':'Blink'})
        elif name=='Eyes':
            drive(key,'value',f'(1-b)*max(0,1-abs(e-{i}))',{'b':'Blink','e':'Expression'})
        else:
            drive(key,'value',f'max(0,1-abs(e-{i}))',{'e':'Expression'})
    return obj

def eye_point(pose,part,u,v,w):
    kind,k=part
    style='blink' if pose=='Blink' else looks[pose][int(k==1)]
    width,height,curve,slope,offset,shine,brow,rise=eyes[style]
    x=.513*k
    z=2.053+offset
    if style=='down':
        x-=.035*k
    if style=='raised':
        x+=.037
    if kind=='eye':
        # Round the ends of the closed eyelids along the normal to the arc.
        if shine:
            x+=u*width
            z+=w*height
        else:
            a=u*1.40
            t=sin(a)
            tangent=(-2*curve*t+k*slope)/width
            thick=height*w/sqrt(1-.84*u*u)/sqrt(1+tangent*tangent)
            x+=t*width-tangent*thick
            z+=thick+curve*(1-t*t)+k*slope*t
        depth=.012-v*(.073 if shine else .034)
    elif kind=='brow':
        x+=u*max(.004,brow)
        z+=.246+.026*(1-u*u)+rise*k*u+(.024 if brow else .004)*w
        depth=(.012 if brow else -.085)-.016*v
    else:
        big=kind=='light'
        r=max(.002,(.046 if big else .019)*shine)
        x+=(-.042 if big else .053)+u*r
        z+=(.34 if big else -.29)*height+w*r
        depth=(.086 if shine else -.08)-v*r*.56
    return x,skin(x,z)-depth,z

eye_parts=[]
for k in [-1,1]:
    for name,mat,n,h in [('eye','08 | Cocoa glass',28,18),('brow','07 | Espresso',16,10),
            ('light','09 | Ivory enamel',14,10),('dot','09 | Ivory enamel',12,8)]:
        eye_parts.append(((name,k),mat,n,h))
parametric('Eyes',eye_parts,[*looks,'Blink'],eye_point)

def lip_point(pose,part,u,v,w):
    _,_,width,height,curve,offset,slope,show=looks[pose]
    shift=.067 if pose=='Thinking' else 0
    cx,cz=shift,1.748+offset
    if part=='tongue':
        rad=max(.003,show*.695)
        x=cx+rad*u*width
        z=cz+height*(-.468+w*.435*show)+slope*rad*u+.027*rad*u*u
        depth=(.042 if show else -.06)-.011*v
    else:
        f=1 if part=='edge' else .911
        x=cx+width*f*u
        z=cz+curve*u*u+slope*u+height*f*w*(1+.32*u*u)
        depth=.004-.018*v if part=='edge' else (.017 if height>.04 else -.056)-.018*v
    return x,skin(x,z)-depth,z

parametric('Mouth',[('edge','07 | Espresso',32,18),('inside','11 | Plum velvet',32,18),
           ('tongue','12 | Strawberry',24,14)],list(looks),lip_point)

# Give each mesh an explicit rest transform and skin weights. The soft wrist
# transition lets hands pose independently, while the pin and trim stay rigid.
C.view_layer.update()
for obj in list(S.objects):
    if obj.name.startswith('Mount.'):
        m=obj.matrix_world.copy()
        obj.parent=rig
        obj.parent_type='BONE'
        obj.parent_bone=obj.name[6:] if obj.name.startswith('Mount.Hand.') else 'Body'
        obj.matrix_world=m
    if obj.type!='MESH':
        continue
    if obj.modifiers:
        C.view_layer.objects.active=obj
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.transform(obj.matrix_world,shape_keys=True)
    obj.matrix_world=Matrix.Identity(4)
    obj.parent=rig
    if obj.name.startswith('Arm.'):
        arm=obj.vertex_groups.new(name=obj.name)
        hand=obj.vertex_groups.new(name='Hand.'+obj.name[-1])
        for vertex in obj.data.vertices:
            t=min(1,max(0,(abs(vertex.co.x)-1.11)/.37))
            f=t*t*(3-2*t)
            if f<1: arm.add([vertex.index],1-f,'REPLACE')
            if f>0: hand.add([vertex.index],f,'REPLACE')
    else:
        joint='Gaze' if obj.name=='Eyes' else 'Body'
        group=obj.vertex_groups.new(name=joint)
        group.add(list(range(len(obj.data.vertices))),1,'REPLACE')
    if obj.name.startswith('Arm.'):
        obj.name='Skin.'+obj.name
    obj.modifiers.new('Piku skin','ARMATURE').object=rig

C.view_layer.objects.active=rig
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
config={'expressions':list(looks),'colours':palette,'defaultExpression':default}
(ROOT/'controls.json').write_text(json.dumps(config,indent=2)+'\n',encoding='utf-8')
text=bpy.data.texts.new('Face Guide')
text.write('PIKU   /   Phase 2\nSelect Piku > Object Properties > Custom Properties.\n'
   'Expression blends adjacent faces. Neutral is 0. Use Blink, Look X, Look Y, Tilt and Stretch.\n'
   'Use Pose Mode for Arm and Hand controls. F12 renders the current look.\n\n')
for index,name in enumerate(looks):
    text.write(f'{index:2}   {name}\n')
text.write('\nColour\n')
for index,name in enumerate(palette):
    text.write(f'{index:2}   {name}\n')
for area in C.screen.areas:
    if area.type=='PROPERTIES':
        area.spaces.active.context='OBJECT'
    if area.type=='VIEW_3D':
        area.spaces.active.overlay.show_overlays=False

def update(**values):
    for k,v in values.items():
        rig[k]=v
    rig.update_tag()
    C.view_layer.update()
    S.frame_set(1)

update(Expression=0.)
# Export neutral weights for viewers. The Blender control panel opens on Welcome.
for obj in rig.children:
    obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'Piku_Rig.glb'),export_format='GLB',
    use_selection=True,export_animations=False,export_apply=False,export_extras=True,
    export_texcoords=False,export_cameras=False,export_lights=False,export_skins=True,export_armature_object_remove=True,
    export_morph=True,export_morph_normal=True,export_morph_tangent=False)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
update(Expression=float(default))
assert objects['Eyes'].data.shape_keys.key_blocks['Welcome'].value==1
assert objects['Mouth'].data.shape_keys.key_blocks['Welcome'].value==1
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Piku_Rig.blend'),compress=True)
if '--model-only' not in sys.argv:
    S.render.resolution_x=S.render.resolution_y=480
    S.cycles.samples=10
    S.render.use_persistent_data=True
    for i,name in enumerate(looks):
        update(Expression=float(i),Colour=[0,0,2,3,4,5,6,10,1,9,8,7,11,1,2,0][i])
        S.render.filepath=str(PREVIEWS/(name+'.png'))
        bpy.ops.render.render(write_still=True)
