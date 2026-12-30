"""Build the Phase 3 Blender wardrobe and local, mount-relative glTF library."""
import bpy, bmesh, json, sys
from pathlib import Path
from math import pi, tau, cos, sin, radians, sqrt
from mathutils import Vector, Matrix, Euler

OUT=Path(__file__).resolve().parents[1]
BASE=OUT.parent/'piku-rig'
for folder in ['pieces','previews']:
    (OUT/folder).mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(BASE/'Piku_Rig.blend'))
bpy.context.preferences.filepaths.save_version=0
S=bpy.context.scene
C=bpy.context
rig=bpy.data.objects['Piku']
rig['Outfit']=7
rig.id_properties_ui('Tilt').update(min=-20.,max=20.)
rig.id_properties_ui('Stretch').update(min=.85,max=1.14)
rig.id_properties_ui('Outfit').update(min=1,max=40,default=1,description='01 Classic to 40 Clacky Crab. See Wardrobe guide for numbers.')
wardrobe=bpy.data.collections.new('09  Wardrobe | select Outfit on Piku')
S.collection.children.link(wardrobe)
library={}
pieces={}
materials={}
swatches=dict(ink='162441',midnight='111B31',blue='2458CD',sky='51BAFF',azure='2377F0',ocean='23458B',white='FCF9EC',
  gold='FFBC22',honey='ED841B',metal='CAD7ED',mint='60E5C5',turquoise='11AA98',pine='05716B',forest='085651',
  pink='FF629B',rose='CF385D',red='ED3441',brick='AF203A',cream='FFDE9D',orange='FF771C',violet='6839C4',
  purple='47309B',lilac='C193FF',cyan='68F5FF',coal='101828',glass='263551',brown='985429',black='211527',lime='ACEC53')
def rgb(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
for k,hexcode in swatches.items():
    m=bpy.data.materials.new('Closet | '+k)
    p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=m.diffuse_color=rgb(hexcode)
    p.inputs['Roughness'].default_value=.22 if k in ('glass','coal') else .41
    p.inputs['Metallic'].default_value=.32 if k in ('metal','gold') else 0
    if k=='cyan':
        p.inputs['Emission Color'].default_value=rgb(hexcode)
        p.inputs['Emission Strength'].default_value=.6
    materials[k]=m

def start(key,name,slot,mount,blocks=()):
    global parts,current
    parts=[]
    current=key
    library[key]=dict(name=name,slot=slot,mount='Mount.'+mount,file='pieces/'+key+'.glb',blocks=list(blocks))

def add(data,colour,loc=(0,0,0),rot=(0,0,0),smooth=True,bevel=0):
    obj=bpy.data.objects.new(current+'.detail',data)
    wardrobe.objects.link(obj)
    data.materials.append(materials[colour])
    obj.location=loc
    obj.rotation_euler=rot
    if obj.type=='MESH':
        for face in data.polygons: face.use_smooth=smooth
    if bevel:
        mod=obj.modifiers.new('Soft corners','BEVEL')
        mod.width=bevel
        mod.segments=4
        mod.harden_normals=True
        obj.modifiers.new('Planar faces','WEIGHTED_NORMAL')
    parts.append(obj)
    return obj

def geo(v,f):
    data=bpy.data.meshes.new('Part')
    data.from_pydata(v,[],f)
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    return data

def oval(p,r,c,rot=(0,0,0),n=24):
    if isinstance(r,(float,int)): r=(r,r,r)
    bm=bmesh.new()
    bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=max(n//2,6),radius=1)
    for v in bm.verts:
        for j in range(3):v.co[j]*=r[j]
    data=bpy.data.meshes.new('Bead')
    bm.to_mesh(data)
    bm.free()
    return add(data,c,p,rot)

def plate(p,outline,depth,c,b=.03,rot=(0,0,0)):
    v=[(x,y,z) for y in (-depth/2,depth/2) for x,z in outline]
    n=len(outline)
    f=[tuple(range(n)),tuple(range(n,n*2))]
    f.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    return add(geo(v,f),c,p,rot,False,b)

def box(p,size,c,b=.035,rot=(0,0,0)):
    x,y,z=[a*.5 for a in size]
    return plate(p,[(-x,-z),(x,-z),(x,z),(-x,z)],2*y,c,b,rot)

def tube(points,width,c,loop=False,rounded=False):
    path=bpy.data.curves.new('Piping','CURVE')
    path.dimensions='3D'
    path.bevel_depth=width
    path.bevel_resolution=2
    path.resolution_u=5
    path.use_fill_caps=True
    spl=path.splines.new('POLY' if len(points)>10 or len(points)==2 else 'BEZIER')
    if spl.type=='POLY':
        spl.points.add(len(points)-1)
        for p,v in zip(spl.points,points):p.co=(*v,1)
    else:
        spl.bezier_points.add(len(points)-1)
        for p,v in zip(spl.bezier_points,points):
            p.co=v
            p.handle_left_type=p.handle_right_type='AUTO'
    spl.use_cyclic_u=loop
    add(path,c)
    if rounded:
        for p in [points[0],points[-1]]:oval(p,width,c,n=12)

def lathe(rows,c,n=48,loc=(0,0,0),rot=(0,0,0),rib=0):
    v=[]
    for r,z in rows:
        for i in range(n):
            a=tau*i/n
            rr=r+rib*cos(36*a)
            v.append((rr*sin(a),-rr*cos(a),z))
    f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j)
       for i in range(len(rows)-1) for j in range(n)]
    f.extend([tuple(range(n)),tuple(range(len(v)-n,len(v)))])
    return add(geo(v,f),c,loc,rot)

def band(z,r,h,c,rib=0):
    w=min(.048,h*.23)
    lathe([(r-.13,z-h*.5),(r-w,z-h*.5),(r,z-h*.5+w),(r,z+h*.5-w),(r-w,z+h*.5),(r-.13,z+h*.5)],c,144 if rib else 56,rib=rib)

def circle(p,rx,rz,width,c,tilt=0):
    tube([(p[0]+rx*cos(t)*cos(tilt),p[1]+rx*cos(t)*sin(tilt),p[2]+rz*sin(t)) for t in (tau*j/48 for j in range(48))],width,c,True)

def star(p,r,d,c,b=.02):
    return plate(p,[(sin(pi*i/5)*r*(.56 if i%2 else 1),cos(pi*i/5)*r*(.56 if i%2 else 1)) for i in range(10)],d,c,b)

def finish():
    # Merge the trim and hard surfaces of one item. Local coordinates use its
    # original mount, so a web viewer can attach the asset without offsets.
    spec=library[current]
    mount=bpy.data.objects[spec['mount']]
    C.view_layer.update()
    deps=C.evaluated_depsgraph_get()
    dst=bmesh.new()
    slots=[]
    mat_ids=[]
    for ob in parts:
        evaluated=ob.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        mesh.transform(mount.matrix_world.inverted() @ ob.matrix_world)
        m=ob.data.materials[0]
        if m not in slots: slots.append(m)
        mat_ids.extend([slots.index(m)]*len(mesh.polygons))
        dst.from_mesh(mesh)
        evaluated.to_mesh_clear()
    data=bpy.data.meshes.new(current)
    dst.to_mesh(data)
    dst.free()
    for m in slots:data.materials.append(m)
    assert len(data.polygons)==len(mat_ids)
    data.polygons.foreach_set('material_index',mat_ids)
    data.update()
    for o in parts:bpy.data.objects.remove(o,do_unlink=True)
    obj=bpy.data.objects.new(current,data)
    wardrobe.objects.link(obj)
    pieces[current]=obj
    obj['socket']=mount.name
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    C.view_layer.objects.active=obj
    if '--new-only' not in sys.argv or len(library)>25 or not (OUT/spec['file']).is_file():
        bpy.ops.export_scene.gltf(filepath=str(OUT/spec['file']),export_format='GLB',use_selection=True,export_extras=True,export_texcoords=False,export_animations=False)
    obj.parent=mount
    obj.select_set(False)

# Eyewear wraps around the barrel and leaves room for facial morphs.
for kind,name,colour in [('specs','Smart glasses','blue'),('shades','Cool shades','ink'),('lab','Safety goggles','turquoise')]:
    start(kind,name,'Eyes','Glasses')
    for side in [-1,1]:
        x=.537*side
        tilt=.285*side
        p=(x,-1.116,2.094)
        if kind=='shades':
            oval(p,(.426,.072,.361),'coal',(0,0,tilt),32)
            for i in range(2):
                dx=-.18+.102*i
                tube([(x+dx,-1.19+dx*tilt,2.066),(x+dx+.167,-1.19+(dx+.167)*tilt,2.29)],.026 if not i else .012,'glass',rounded=True)
        circle(p,.427,.387 if kind!='shades' else .36,.055 if kind!='lab' else .079,colour,tilt)
        box((1.001*side,-.946,2.115),(.155,.16,.125),'gold' if kind!='lab' else 'sky',.045)
        tube([(side*.96,-.99,2.12),(side*1.055,-.64,2.137),(side*1.109,-.09,2.125),(side*1.006,.42,2.025)],.042,colour,rounded=True)
    tube([(-.14,-1.232,2.153),(0,-1.275,2.197),(.14,-1.232,2.153)],.047,colour)
    finish()

start('cap','Baseball cap','Head','Crown')
lathe([(1.01,3.13),(1.15,3.16),(1.18,3.23),(1.178,3.43),(1.12,3.69),(.993,3.88),(.806,4.042),(.536,4.151),(.25,4.194),(.04,4.205)],'blue')
band(3.22,1.197,.124,'ocean')
oval((.705,.79,3.17),(1.12,.989,.097),'blue',(.09,.09,-.43),32)
oval((0,0,4.205),(.123,.123,.061),'ocean')
for j in range(6):
    a=(j+.5)*tau/6
    tube([(r*sin(a),-r*cos(a),z) for r,z in [(1.17,3.26),(1.182,3.43),(1.12,3.69),(.991,3.88),(.806,4.044),(.54,4.151),(.08,4.201)]],.013,'ocean')
box((0,-1.152,3.357),(.77,.119,.261),'ocean',.055)
box((0,-1.214,3.364),(.68,.063,.15),'azure',.027)
for i in [-1,0,1]:oval((.169*i,-1.247,3.363),(.038,.016,.038),'ink',n=12)
finish()

start('mortarboard','Graduate cap','Head','Crown')
lathe([(1.045,3.147),(1.146,3.167),(1.164,3.27),(1.14,3.58),(1.061,3.807),(.84,3.967),(.32,4.033)],'ocean')
band(3.206,1.176,.115,'ink')
box((0,0,4.045),(2.49,2.49,.174),'ink',.072,(0,0,.785))
oval((0,0,4.15),(.136,.136,.064),'gold')
tube([(0,0,4.163),(.64,-.32,4.16),(1.15,-.555,4.154),(1.332,-.64,3.93),(1.409,-.703,3.53)],.047,'gold')
oval((1.414,-.704,3.521),.122,'gold')
lathe([(.154,-.49),(.185,-.455),(.149,-.17),(.07,-.06)],'gold',loc=(1.412,-.704,3.521),rot=(0,-.15,0))
for i in range(-2,3):
    tube([(1.41+.026*i,-.769,3.41),(1.486+.049*i,-.869+.012*i*i,3.05)],.014,'honey')
finish()

start('bow','Silk bow','Neck','Collar')
for side in [-1,1]:
    plate((side*.275,-1.031,1.265),[(side*x,z) for x,z in [(-.206,.083),(.17,.247),(.263,.218),(.274,-.19),(.207,-.24),(-.206,-.091)]],.198,'blue',.078,(0,0,side*.26))
    oval((side*.234,-1.145,1.255),(.135,.025,.038),'ocean')
box((0,-1.169,1.261),(.298,.2,.291),'azure',.084)
finish()

start('bag','School bag','Back','Backpack',('cape',))
box((0,1.27,1.61),(2.44,.936,1.99),'pine',.35)
box((0,1.583,1.677),(2.245,.476,1.73),'turquoise',.21)
box((0,1.844,1.304),(1.84,.23,.83),'pine',.111)
box((0,1.97,1.48),(1.602,.045,.043),'mint',.018)
box((-.53,2.008,1.391),(.082,.058,.197),'gold',.027)
tube([(-.36,1.285,2.49),(-.294,1.29,2.783),(0,1.29,2.829),(.294,1.29,2.783),(.36,1.28,2.49)],.076,'pine')
for k in [-1,1]:
    box((1.18*k,1.26,1.31),(.431,.686,.82),'turquoise',.17)
    box((1.317*k,1.26,1.497),(.212,.721,.104),'gold',.05)
    tube([(k*x,y,z) for x,y,z in [(.88,1.134,2.335),(1.048,.26,2.281),(1.03,-.446,2.07),
        (.872,-.687,1.652),(.827,-.61,1.146),(.995,.03,1.021),(.984,1.15,1.103)]],.108,'turquoise')
    box((k*.877,-.696,1.415),(.217,.164,.212),'gold',.048)
star((0,1.84,2.037),.243,.065,'cream')
finish()

start('headset','Support headphones','Audio','Ear.L',('Head','Eyes','Back'))
arch=[(1.25,0,2.152),(1.278,0,2.857),(1.227,0,3.516),(.92,0,3.996),(0,0,4.175)]
tube(arch+[(-x,y,z) for x,y,z in arch[-2::-1]],.112,'blue')
tube([(x*1.065,y-.032,2+(z-2)*1.045) for x,y,z in arch+[(-x,y,z) for x,y,z in arch[-2::-1]]],.035,'sky')
for k in [-1,1]:
    for x,r,c in [(1.096,.425,'ink'),(1.253,.458,'white'),(1.39,.362,'azure'),(1.465,.237,'blue')]:
        oval((x*k,-.01,2.046),(.157,r*.886,r),c,n=28)
    oval((k*1.608,-.011,2.054),(.023,.088,.088),'sky')
tube([(1.405,-.22,1.98),(1.378,-.676,1.809),(.986,-1.039,1.639),(.564,-1.197,1.601)],.052,'ink')
oval((.519,-1.224,1.591),(.201,.121,.127),'blue')
oval((.49,-1.34,1.612),(.064,.017,.032),'sky')
finish()

start('journal','Spiral notebook','Hand','Hand.L')
box((1.385,-.567,1.476),(.967,.22,1.163),'ocean',.086)
box((1.396,-.651,1.474),(.954,.158,1.117),'cream',.045)
box((1.38,-.769,1.475),(.984,.105,1.165),'blue',.042)
box((1.435,-.837,1.704),(.599,.048,.296),'white',.022)
for z in [1.67,1.761]:box((1.436,-.862,z),(.39,.014,.021),'azure',.006)
for i in range(5):
    tube([(.991,-.829,1.056+i*.206),(.845,-.834,1.056+i*.206),(.797,-.652,1.056+i*.206),(.937,-.454,1.056+i*.206)],.035,'metal',rounded=True)
box((1.695,-.742,.867),(.104,.05,.225),'pink',.023)
finish()

start('beanie','Winter hat','Head','Crown')
lathe([(1.095,3.21),(1.18,3.42),(1.134,3.68),(1.032,3.885),(.796,4.103),(.457,4.225),(.065,4.283)],'turquoise',144,rib=.014)
band(3.293,1.241,.42,'pine',.02)
for i in range(36):
    a=tau*i/36
    tube([(1.248*sin(a+.036*z),-1.248*cos(a+.036*z),3.288+.143*z) for z in (-1,0,1)],.034,'turquoise',rounded=True)
oval((0,0,4.422),.288,'pine')
for i in range(34):
    h=1-(i+.5)/17
    a=i*2.4
    oval((.25*sqrt(1-h*h)*cos(a),.25*sqrt(1-h*h)*sin(a),4.422+.25*h),.102,'turquoise' if i%3 else 'pine',n=12)
box((.577,-1.151,3.254),(.217,.068,.205),'cream',.026,(0,0,.47))
finish()

start('scarf','Striped scarf','Neck','Collar')
band(1.158,1.124,.327,'blue')
band(1.319,1.105,.193,'azure')
band(1.067,1.126,.046,'sky')
for x,z,ang in [(-.903,.838,.298),(-.635,.788,-.137)]:
    box((x,-.702,z),(.354,.209,.822),'blue',.09,(0,ang,0))
    for dz in [-.271,-.187]:
        box((x+sin(ang)*dz,-.808,z+cos(ang)*dz),(.346,.029,.041),'sky',.012,(0,ang,0))
    for k in range(-2,3):
        tube([(x+sin(ang)*a+.064*k,-.731,z+cos(ang)*a-.064*k*sin(ang)) for a in [-.359,-.538]],.025,'azure',rounded=True)
finish()

start('star','Celebration star','Hand','Hand.L')
star((1.396,-.593,1.542),.712,.3,'gold',.09)
for side in [-1,1]:
    x=1.396+.164*side
    tube([(x-.057,-.75,1.574),(x,-.75,1.626),(x+.057,-.75,1.574)],.023,'black',rounded=True)
    oval((x+side*.078,-.749,1.504),(.063,.014,.034),'orange',n=14)
tube([(1.329,-.751,1.514),(1.4,-.751,1.465),(1.471,-.751,1.514)],.022,'black',rounded=True)
finish()

start('visor','Robot visor','Eyes','Glasses',('Audio',))
box((0,-.933,2.081),(1.917,.47,.869),'white',.216)
box((0,-1.128,2.079),(1.723,.273,.729),'ink',.13)
for side in [-1,1]:
    x=side*.445
    tube([(x-.129,-1.272,2.029),(x,-1.272,2.157),(x+.129,-1.272,2.029)],.04,'cyan',rounded=True)
    oval((side*1.092,0,2.076),(.171,.343,.351),'white')
    oval((side*1.199,0,2.076),(.123,.272,.283),'blue')
    tube([(side*.921,-.87,2.102),(side*1.055,-.521,2.086),(side*1.124,0,2.076)],.099,'blue')
tube([(-.114,-1.267,2.007),(0,-1.267,1.952),(.114,-1.267,2.007)],.025,'cyan',rounded=True)
finish()

start('antenna','Signal antenna','Head','Crown')
oval((0,0,3.967),(.252,.252,.117),'blue')
tube([(0,0,4),(.056,0,4.297),(.256,0,4.462)],.054,'ink')
oval((.262,0,4.493),.176,'gold')
finish()

start('pointer','Class pointer','Hand','Hand.L',('headset',))
tube([(1.395,-.404,1.081),(2.12,-.412,2.94)],.039,'brown',rounded=True)
tube([(1.395,-.404,1.081),(1.586,-.407,1.571)],.071,'ink',rounded=True)
oval((1.594,-.411,1.597),.079,'gold')
star((2.151,-.411,3.037),.192,.126,'gold',.032)
finish()

start('tie','School tie','Neck','Collar')
for k in [-1,1]:
    plate((.245*k,-1.02,1.272),[(k*x,z) for x,z in [(-.237,.096),(.221,.14),(.17,-.177),(-.039,-.111)]],.09,'white',.029,(0,0,k*.234))
plate((0,-1.071,.964),[(-.071,.219),(-.135,-.112),(0,-.256),(.135,-.112),(.071,.219)],.116,'gold',.024)
box((0,-1.132,1.236),(.221,.135,.181),'honey',.041)
finish()

start('suit','Tailored jacket','Neck','Collar',('Back',))
lathe([(.629,.593),(.704,.652),(.917,.867),(1.031,1.088),(1.084,1.327),(1.064,1.409),(.993,1.417)],'ink')
plate((0,-1.039,1.168),[(-.401,.207),(.401,.207),(0,-.328)],.082,'white',.028)
for k in [-1,1]:
    plate((.332*k,-1.027,1.161),[(x*k,z) for x,z in [(-.325,-.311),(.228,.043),(.086,.084),(.177,.237),(-.036,.237)]],.081,'ocean',.023,(0,0,.36*k))
plate((0,-1.117,1.187),[(-.085,.168),(-.055,.061),(-.091,-.104),(0,-.227),(.091,-.104),(.055,.061),(.085,.168)],.067,'red',.022)
oval((0,-.84,.767),(.052,.055,.052),'gold',n=16)
box((.629,-.829,1.217),(.268,.051,.069),'cream',.017,(0,0,.658))
finish()


start('cape','Adventure cape','Back','Backpack',('Neck','bag'))
# Flare and fold the fabric away from the body along its length.
v=[]
for i in range(12):
    t=i/11
    for j in range(49):
        u=j/24-1
        v.append(((.939+.684*t)*u,1.242+.345*t-.376*u*u+(.04+.068*t)*cos(4*pi*u),
                  2.118+.206*(1-u*u)*(1-t)-1.947*t+.074*t*cos(4*pi*u)-.082*u*u))
f=[(49*i+j,49*i+j+1,49*i+j+50,49*i+j+49) for i in range(11) for j in range(48)]
cloth=add(geo(v,f),'red')
cloth.modifiers.new('Lined fabric','SOLIDIFY').thickness=.053
tube(v[-49:],.03,'gold')
for side in [-1,1]:
    tube([(side*.851,.963,2.052),(side*1.041,.359,1.625),(side*.834,-.606,1.308),(side*.14,-1.021,1.224)],.105,'red')
    oval((side*.325,-1.016,1.268),(.082,.061,.081),'gold')
plate((0,-1.144,1.202),[(-.269,.17),(.269,.17),(.23,-.073),(0,-.248),(-.23,-.073)],.121,'blue',.047)
star((0,-1.21,1.229),.159,.056,'gold')
finish()

start('band','Team headband','Head','Crown')
band(3.345,1.175,.328,'red')
band(3.351,1.18,.073,'white')
oval((0,-1.189,3.35),(.18,.058,.18),'white')
star((0,-1.254,3.356),.129,.059,'red')
finish()

start('ball','Basketball','Hand','Hand.L',('headset',))
p=(1.587,-.581,1.632)
oval(p,.456,'orange',n=32)
for axis in [0,1,2]:
    line=[]
    for i in range(48):
        a=tau*i/48
        pt=[0,.454*cos(a),.454*sin(a)]
        pt[0],pt[axis]=pt[axis],pt[0]
        line.append(tuple(Vector(p)+Vector(pt)))
    tube(line,.015,'ink',True)
for k in [-1,1]:
    tube([(p[0]+k*.312,p[1]+.329*cos(tau*i/40),p[2]+.329*sin(tau*i/40)) for i in range(40)],.016,'ink',True)
finish()

start('flask','Experiment flask','Hand','Hand.L',('headset',))
x,y=1.531,-.541
lathe([(.342,1.064),(.409,1.085),(.42,1.171),(.209,1.611),(.146,1.698),(.144,2.104)],'white',loc=(x,y,0))
lathe([(.356,1.06),(.422,1.098),(.429,1.171),(.265,1.524),(.247,1.545)],'turquoise',loc=(x,y,0))
lathe([(.153,2.015),(.206,2.025),(.212,2.127),(.19,2.149),(.14,2.163)],'mint',loc=(x,y,0))
oval((x,y,2.153),(.143,.143,.036),'pine')
for i in range(3):
    z=1.245+i*.178
    box((x+.052,-.958+.076*i,z),(.159,.048,.035),'white',.012)
for dx,z,r in [(.094,2.29,.068),(-.073,2.423,.095),(.106,2.635,.056)]:
    oval((x+dx,y,z),r,'mint',n=16)
finish()

start('turban','Festive turban','Head','Crown')
lathe([(1.117,3.157),(1.232,3.26),(1.262,3.625),(1.179,3.876),(.919,4.14),(.48,4.24),(.06,4.26)],'rose')
for j in range(3):
    lathe([(1.144,-.141),(1.239,-.109),(1.27,.016),(1.219,.13),(1.13,.145)],['red','rose','red'][j],
          loc=(0,0,3.397+.183*j),rot=(0,.15,0))
tube([(1.244*sin(t),-1.244*cos(t),3.394-.19*sin(t)) for t in [i*tau/64 for i in range(64)]],.033,'gold',True)
oval((-.361,-1.199,3.707),(.235,.121,.313),'gold',(0,-.21,-.284))
oval((-.389,-1.287,3.713),(.132,.089,.197),'turquoise',(0,-.21,-.284))
for i in range(3):
    oval((-.587-.155*i,-.885,4.032+i*.107),(.134,.118,.386),'cream',(0,-.37-.18*i,0))
finish()

start('diya','Festival lamp','Hand','Hand.L',('headset',))
lathe([(.186,1.239),(.294,1.264),(.467,1.532),(.454,1.593),(.403,1.608)],'honey',loc=(1.47,-.568,0))
lathe([(.42,1.523),(.477,1.541),(.471,1.619),(.426,1.627)],'gold',loc=(1.47,-.568,0))
oval((1.47,-.568,1.598),(.421,.421,.064),'brown')
plate((1.47,-.574,1.86),[(-.188,-.048),(-.115,.138),(.04,.371),(.09,.123),(.178,-.07),(.093,-.247),(-.114,-.24)],.19,'orange',.072)
oval((1.476,-.685,1.811),(.087,.05,.159),'gold',(0,-.09,0))
for j in range(7):
    a=(j-3)*.299
    oval((1.47+.39*sin(a),-.568-.39*cos(a),1.423),.048,'cream',n=12)
finish()

start('party','Party cone','Head','Crown')
lathe([(.597,3.791),(.655,3.839),(.576,4.032),(.071,5.069)],'violet')
band(3.897,.657,.114,'lilac')
for j in range(3):
    r=.56-.138*j
    lathe([(r+.028,4.028+.282*j),(r-.023,4.151+.282*j)],['gold','pink','mint'][j])
oval((0,0,5.086),.184,'gold')
for side in [-1,1]:
    tube([(side*.57,-.235,3.938),(side*.806,-.708,3.812),(side*.954,-.718,3.594),
          (side*.846,-.873,3.354),(side*.646,-1.012,3.457)],.037,'mint' if side==1 else 'azure',rounded=True)
finish()

start('gift','Wrapped present','Hand','Hand.L',('headset',))
box((1.439,-.649,1.401),(.889,.591,.706),'violet',.076)
box((1.439,-.653,1.739),(.996,.656,.185),'lilac',.048)
box((1.439,-.656,1.445),(.164,.691,.8),'gold',.031)
for side in [-1,1]:
    circle((1.439+.153*side,-.647,1.939),.169,.117,.048,'gold')
oval((1.439,-.699,1.875),.104,'honey')
finish()

# The same indices are used in the .blend driver, thumbnails and offline preview.
styles=[
 ('Classic','',1,0),('Smart Glasses','specs',15,0),('Baseball Cap','cap',2,0),
 ('Graduate','mortarboard',15,0),('Bow Tie','bow',13,0),('School Bag','bag',4,0),
 ('Support Headset','headset',1,0),('Notebook','journal',15,0),('Winter Hat','beanie',1,0),
 ('Scarf','scarf',2,0),('Cool Shades','shades',0,0),('Celebration Star','star',2,0),
 ('Robot','antenna visor',0,6),('Teacher','specs tie pointer',15,1),
 ('Business Suit','suit',7,3),('Superhero','cape',4,1),('Sports','band ball',2,4),
 ('Scientist','lab flask',4,2),('Festival','turban diya',15,0),('Birthday','party gift',9,5)]
sys.dont_write_bytecode=True
sys.path.insert(0,str(OUT/'tools'))
from funny import build
styles.extend(build(start,finish,oval,lathe,band,box,plate,tube,circle,star))
assert len(styles)==40
looks=[dict(id=i,name=name,items=key.split(),expression=e,colour=c,preview=f'previews/{i:02}.png')
       for i,(name,key,e,c) in enumerate(styles,1)]
manifest=dict(version=1,characters=[dict(id='piku',name='Piku',model='Piku_Rig.glb',preview='previews/01.png',
       controls='controls.json',fallback=1,looks=looks)],pieces=library)
(OUT/'wardrobe.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
for key,obj in pieces.items():
    ids=[look['id'] for look in looks if key in look['items']]
    for prop in ['hide_viewport','hide_render']:
        d=obj.driver_add(prop).driver
        var=d.variables.new()
        var.name='outfit'
        var.type='SINGLE_PROP'
        var.targets[0].id=rig
        var.targets[0].data_path='["Outfit"]'
        d.expression=' and '.join('outfit!='+str(i) for i in ids)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
C.view_layer.objects.active=rig
# Keep the resting hands clear of ear cups during playback.
for side in ['R','L']:
    joint=rig.pose.bones['Arm.'+side]
    limit=joint.constraints.new('LIMIT_ROTATION')
    limit.name='Headphone clearance'
    limit.owner_space='LOCAL'
    limit.use_limit_z=True
    limit.min_z,limit.max_z=(radians(38),pi) if side=='R' else (-pi,radians(-22))
    d=limit.driver_add('influence').driver
    var=d.variables.new()
    var.name='outfit'
    var.type='SINGLE_PROP'
    var.targets[0].id=rig
    var.targets[0].data_path='["Outfit"]'
    d.expression='outfit==7 or outfit==13 or outfit==25'

guide=bpy.data.texts.new('Wardrobe guide')
guide.write('Piku > Object Properties > Custom Properties > Outfit\n\n')
for look in looks:guide.write('%02d   %s\n'%(look['id'],look['name']))
S.camera.data.ortho_scale=5.91
S.camera.location.z+=.37
S.render.filepath='//previews/portrait.png'
S.name='Piku | Wardrobe'
rig.update_tag()
S.frame_set(1)
C.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Piku_Wardrobe.blend'),compress=True)
