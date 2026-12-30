"""Build Piku's editable master, web meshes and transparent product views in Blender 5.3."""
import bpy
import bmesh
import math
import sys
from pathlib import Path
from math import pi, cos, sin, sqrt, radians
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / 'previews'
PREVIEW.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.name = "Piku | Classic"
bpy.context.preferences.filepaths.save_version = 0
S.render.engine = 'CYCLES'
S.cycles.device = 'CPU'
S.cycles.samples = 32
S.cycles.use_denoising = True
S.cycles.max_bounces = 4
S.cycles.diffuse_bounces = 2
S.cycles.use_adaptive_sampling = True
S.cycles.adaptive_threshold = .02
S.render.resolution_percentage = 100
S.render.resolution_x = S.render.resolution_y = 1600
S.render.film_transparent = True
S.render.image_settings.file_format = 'PNG'
S.render.image_settings.color_mode = 'RGBA'
S.view_settings.view_transform = 'Standard'
S.view_settings.look = 'None'
S.view_settings.exposure = -.87
S.render.fps = 24
S.frame_start, S.frame_end = 1, 120
S.world = bpy.data.worlds.new('Soft sky')

bg = S.world.node_tree.nodes['Background']
bg.inputs[0].default_value = (.88,.91,1,1)
bg.inputs[1].default_value = .55

def group(name):
    col = bpy.data.collections.new(name)
    S.collection.children.link(col)
    return col

body = group('01  Pencil and trim')
face = group('02  Smile and cheeks')
happy = group('03  Eyes | Happy')
curious = group('04  Eyes | Curious')
limbs = group('05  Arms')
brand = group('06  Arclivo pin')
anchors = group('07  Accessory mounts')
studio = group('08  Studio | excluded from GLB')

def linear(hexcode):
    def channel(v):
        x = int(v,16) / 255
        return x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4
    return tuple(channel(hexcode[i:i+2]) for i in (0,2,4)) + (1,)

def mat(name, color, rough=.46, metal=0, spec=.34):
    m = bpy.data.materials.new(name)

    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs["Base Color"].default_value = linear(color)
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Specular IOR Level"].default_value = spec
    m.diffuse_color = linear(color)
    m.roughness, m.metallic = rough, metal
    return m

sun = mat('01 | Mango lacquer','FFBC09',.48)
pink = mat('02 | Watermelon eraser','FD689A',.56)
silver = mat('03 | Satin silver','B2B5C7',.49,.45)
shadow = mat('04 | Pewter grooves','9396AC',.42,.39)
cedar = mat('05 | Honey cedar','FFDFB2',.58)
lead = mat('06 | Soft graphite','40404A',.48,.08)
espresso = mat('07 | Espresso','180E0F',.44,0,.065)
pupil = mat('08 | Cocoa glass','1C1020',.21,0,.22)
cream = mat('09 | Ivory enamel','FFFAEE',.32)
blush = mat('10 | Apricot','FF8E68',.54)
cavity = mat('11 | Plum velvet','631226',.62,0,.13)
tongue = mat('12 | Strawberry','FF5267',.49)
navy = mat('13 | Arclivo ink','0B2340',.38)
honey = mat('14 | Arclivo gold','FFBB3D',.4)
gold = mat('15 | Gold trim','DD8B20',.31,.55)

def place(name, data, col, parent, loc=(0,0,0)):
    o = bpy.data.objects.new(name,data)
    col.objects.link(o)
    o.parent = parent
    o.location = loc
    if data is None:
        o.empty_display_type = 'PLAIN_AXES'
        o.empty_display_size = .11
    return o

root = place("Piku",None,body,None)
root["edition"] = "Classic | 01"
root["front"] = "-Y in Blender, +Z in glTF"
root["pose"] = "Welcome"
# All mesh coordinates below are in rest space. Give the joints local pivots.
def mesh(name,v,f,m,col,parent=root,pivot=(0,0,0),smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata([Vector(p)-Vector(pivot) for p in v],[],f)
    data.validate()
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    data.materials.append(m)
    for p in data.polygons:
        p.use_smooth = smooth
    return place(name,data,col,parent,pivot)

def rings(name,rows,m,col,pivot=(0,0,0)):
    n = len(rows[0])
    v = [p for row in rows for p in row]
    f = []
    for i in range(len(rows)-1):
        for j in range(n):
            a,b=i*n+j,i*n+(j+1)%n
            f.append((a,b,b+n,a+n))
    last = len(v)-n
    f.extend([tuple(reversed(range(n))),tuple(range(last,last+n))])
    return mesh(name,v,f,m,col,pivot=pivot)

def lathe(name,profile,m,col=body,n=64,zpivot=0):
    rows = []
    for radius,z,*flute in profile:
        row = []
        for j in range(n):
            t = 2*pi*j/n
            # Ten hand-sharpened scallops, with a rounded boundary.
            ridge = (sqrt(.028+cos(5*t)**2)-.16733)/.8466
            dz = ridge*flute[0] if flute else 0
            row.append((radius*sin(t),-radius*cos(t),z+dz))
        rows.append(row)
    return rings(name,rows,m,col,(0,0,zpivot))

def oval(name,pos,scale,m,col,rot=(0,0,0),n=32,slices=18):
    bm=bmesh.new()
    bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=slices,radius=1)
    for vert in bm.verts:
        vert.co.x *= scale[0]
        vert.co.y *= scale[1]
        vert.co.z *= scale[2]
    data=bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    data.materials.append(m)
    for p in data.polygons:
        p.use_smooth=True
    o=place(name,data,col,root,pos)
    o.rotation_euler=rot
    return o

def arc(name,path,m,col,pivot,n=16):
    rows=[]
    for i,(*p,r) in enumerate(path):
        d=Vector(path[min(i+1,len(path)-1)][:3])-Vector(path[max(i-1,0)][:3])
        d.normalize()
        u=d.cross(Vector((0,1,0))).normalized()
        v=d.cross(u)
        rows.append([Vector(p)+r*(cos(2*pi*j/n)*u+sin(2*pi*j/n)*v) for j in range(n)])
    return rings(name,rows,m,col,pivot)

# Lacquer and wood interlock along their wavy seam.
lathe('Barrel',[(.83,.99,.128),(.914,1.022,.128),(.943,1.054,.128),
 (.958,1.087,.125),(.973,1.134,.117),(.992,1.216,.086),(1.014,1.35,.036),
 (1.036,1.60),(1.049,1.91),(1.05,2.23),(1.044,2.51),(1.023,2.66),(.96,2.71)],sun,n=120,zpivot=1.82)
lathe('Cedar',[(.317,.35),(.353,.392),(.407,.452),(.527,.585),(.67,.74),
 (.79,.879,.023),(.872,.985,.06),(.929,1.057,.118),(.951,1.084,.127),(.966,1.111,.128),(.963,1.125,.128),(.918,1.16,.126)],cedar,n=120,zpivot=.72)
lathe('Point',[(.018,0),(.063,.007),(.104,.026),(.15,.067),(.253,.194),(.341,.34),(.366,.393),(.361,.409),(.331,.423)],lead,n=48,zpivot=.2)
lathe('Eraser',[(.97,3.017),(1.045,3.1),(1.09,3.26),(1.092,3.42),
 (1.077,3.56),(1.043,3.677),(.982,3.782),(.898,3.853),(.774,3.911),
 (.61,3.951),(.425,3.98),(.208,3.997),(.032,4)],pink,zpivot=3.24)
lathe('Ferrule.Inset',[(1.002,2.485),(1.079,2.512),(1.118,2.6),(1.115,3.136),(1.065,3.195)],shadow,zpivot=2.83)
for name,z in [('Lower',2.649),('Upper',3.008)]:
    lathe('Ferrule.'+name,[(r,z+dz) for r,dz in [(1.027,-.167),(1.092,-.167),(1.133,-.146),
        (1.161,-.095),(1.174,-.028),(1.172,.04),(1.154,.105),(1.119,.149),(1.069,.165),(1.026,.166)]],silver,zpivot=z)
lathe("Ferrule.Thread",[(1.10,2.796),(1.123,2.814),(1.127,2.831),(1.12,2.845),(1.09,2.85)],silver,zpivot=2.825)

for sign,side in [(-1,'R'),(1,'L')]:
    shoulder=(sign*.94,.01,1.38)
    # One high wave and a relaxed counter-gesture.
    path=[(.874,0,1.359,.109),(.981,-.001,1.377,.181),(1.088,-.014,1.405,.204),
          (1.198,-.04,1.454,.218),(1.289,-.076,1.52,.234),(1.368,-.12,1.603,.245),
          (1.429,-.161,1.69,.25),(1.473,-.19,1.781,.242),(1.502,-.219,1.861,.214),
          (1.524,-.24,1.928,.161),(1.539,-.253,1.97,.097),(1.546,-.26,1.991,.035),(1.548,-.261,1.994,.008)]
    arc("Arm."+side,[(sign*(x+(x-.9)*.075 if sign==1 else x),y,z-max(0,x-.88)**1.5*.37 if sign==1 else z,r) for x,y,z,r in path],sun,limbs,shoulder,24)

def skin(x,z):
    return -sqrt(max(.01,(1.049-.095*(z-2.01)**2)**2-x*x))

for sign,side in [(-1,'R'),(1,'L')]:
    x=sign*.673
    oval("Blush."+side,(x,skin(x,1.706)+.011,1.706),(.187,.025,.118),blush,face,(0,0,sign*.70))
    x=sign*.515
    z=2.065
    path=[]
    for i in range(27):
        t=(i+1)*pi/28
        dx=-.212*cos(t)
        h=z-.055+.185*sin(t)
        r=.051*(.93+.07*sin(t))
        path.append((x+dx,skin(x+dx,h)-.019,h,r))
    for at_start in [True,False]:
        p=Vector(path[0 if at_start else -1][:3])
        diff=(p-Vector(path[1 if at_start else -2][:3])).normalized()
        for a in [.4,.8,1.19,1.52]:
            pt=(*tuple(p+.047*sin(a)*diff),.047*cos(a))
            if at_start: path.insert(0,pt)
            else: path.append(pt)
    arc("Happy."+side,path,espresso,happy,(x,skin(x,z),z))
    oval("Curious."+side,(x,skin(x,z)-.005,z),(.197,.092,.215),pupil,curious,(0,0,sign*.51))
    oval("Catchlight."+side,(x-.039,skin(x-.039,z+.082)-.09,z+.082),(.052,.032,.053),cream,curious,n=18,slices=12)
    oval("Glimmer."+side,(x+.048,skin(x+.048,z-.073)-.089,z-.073),(.022,.012,.022),cream,curious,n=14,slices=10)

# Nested lips follow the curvature of the barrel. Each is a closed, rounded patch.
def smile(name,w,center,profile,m,depth):
    def ring(f,d):
        row=[]
        for j in range(56):
            a=2*pi*j/56
            u=sin(a)
            c=cos(a)
            x=f*w*u
            z=center+.082+f*profile(u,c)
            row.append((x,skin(x,z)-d,z))
        return row
    rows=[ring(.16,depth-.011),ring(.65,depth-.011),ring(.88,depth-.011),ring(.974,depth-.0115),ring(1,depth-.008),
          ring(.985,depth-.0035),ring(.945,depth-.0007)]
    rows.extend(ring(f,depth) for f in [.82,.65,.47,.28,.1])
    rings(name,rows,m,face,(0,-1.05,center))

def grin(u,c):
    return .055*u*u + c*(.12+.117*u*u if c>0 else .229)

smile("Mouth.Rim",.263,1.691,grin,espresso,.008)
smile("Mouth.Smile",.241,1.691,grin,cavity,.017)
smile("Mouth.Tongue",.177,1.579,lambda u,c: (.091*c if c>0 else .091*c)+.016*u*u,tongue,.026)

# The split arch on the reverse uses the proportions of the project brand symbol.
oval("Pin.Rim",(0,1.041,1.898),(.331,.054,.331),gold,brand,n=48,slices=24)
oval("Pin.Enamel",(0,1.071,1.898),(.306,.041,.306),cream,brand,n=48,slices=24)
def badge_part(name,outline,m):
    coords=[((20-x)*.014,y,1.898+(20-z)*.014) for y in (1.083,1.116) for x,z in outline]
    n=len(outline)
    faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    item=mesh(name,coords,faces,m,brand,pivot=(0,1.1,1.898),smooth=False)
    bevel=item.modifiers.new('Enamel edges','BEVEL')
    bevel.width=.006
    bevel.segments=3

badge_part("Pin.ArchA",[(6,34),(6,15.5),(19,6.5),(19,17.5),(13.5,21.2),(13.5,34)],navy)
badge_part("Pin.ArchB",[(21,6.5),(34,15.5),(34,34),(26.5,34),(26.5,21.2),(21,17.5)],honey)
badge_part("Pin.Dash",[(15.5,23.5),(24.5,23.5),(24.5,28),(15.5,28)],navy)
oval("Pin.Dot",(0,1.11,1.73),(.032,.016,.032),honey,brand,n=16,slices=10)

for name,point in {
        'Crown':(0,0,3.955),'Glasses':(0,-1.11,2.065),'Collar':(0,-.993,1.245),
        'Backpack':(0,1.107,1.61),'Ear.L':(1.062,0,1.95),'Ear.R':(-1.062,0,1.95),
        'Hand.L':(1.484,-.218,1.542),'Hand.R':(-1.48,-.215,1.799)}.items():
    mount=place('Mount.'+name,None,anchors,root,point)
    mount.empty_display_type='SPHERE'
    mount.empty_display_size=.042

def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

cam=place('Portrait',bpy.data.cameras.new('Product lens'),studio,None)
S.camera=cam
cam.data.type='ORTHO'
cam.data.ortho_scale=4.78
cam.location=(0,-12,4.11)
aim(cam,(0,0,2.008))
cam.data.lens=60

def light(name,xyz,power,size,color):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.shape='DISK'
    data.size=size
    data.color=color
    o=place(name,data,studio,None,xyz)
    aim(o,(0,0,1.96))

light('Key | softbox',(-4.3,-4.6,7.1),635,4.4,(1,.905,.80))
light('Fill | cool',(4.2,-3.9,4.5),415,4.2,(.83,.9,1))
light('Hair | warm',(1,2.4,6.8),673,3.5,(1,.84,.8))
light('Edge | skylight',(-3.6,1,3.7),203,3.2,(.88,.9,1))
light('Bounce',(0,-4,.36),169,5.4,(1,.85,.73))

def expression(opened=False):
    happy.hide_viewport=happy.hide_render=opened
    curious.hide_viewport=curious.hide_render=not opened
    bpy.context.view_layer.update()

def still(name,yaw,size,samples=32):
    root.rotation_euler.z=radians(yaw)
    S.render.resolution_x=S.render.resolution_y=size
    S.cycles.samples=samples
    S.render.filepath=str(PREVIEW/(name+'.png'))
    bpy.ops.render.render(write_still=True)

def export(filename):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in list(root.children_recursive)+[root]:
        if obj.visible_get():
            obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(ROOT/filename),export_format='GLB',
        use_selection=True,export_animations=False,export_apply=True,
        export_extras=True,export_texcoords=False,export_cameras=False,export_lights=False)

expression()
if '--proof' in sys.argv:
    still('Proof',0,600,8)
    expression(True)
    still('Proof_Open',-22,600,8)
    still('Proof_Back',155,500,6)
else:
    export('Piku_Base.glb')
    expression(True)
    export('Piku_Curious.glb')
    expression()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.shading.type='SOLID'
            space.shading.light='STUDIO'
            space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True
            space.shading.cavity_type='WORLD'
            space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=12
    S.render.filepath='//previews/Piku_Front.png'
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=root
    root.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Piku_Master.blend'),compress=True)
    if '--model-only' not in sys.argv:
        still("Piku_Front",0,1800,40)
        still("Piku_Side",90,1200,24)
        still("Piku_Back",180,1200,24)
        expression(True)
        still("Piku_Curious",-19,1400,32)
