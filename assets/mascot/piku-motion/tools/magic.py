"""Build six 1.2 second outfit changes. The browser samples this same animated Blender scene."""
from pathlib import Path
import json, math, bpy
from math import sin, cos, pi
from mathutils import Matrix

out = Path(__file__).resolve().parents[1]
wardrobe = out.parent / "piku-wardrobe"
looks = json.loads((wardrobe/"wardrobe.json").read_text())["characters"][0]["looks"]
bpy.ops.wm.open_mainfile(filepath=str(wardrobe/"Piku_Wardrobe.blend"))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
rig=scene.objects["Piku"]
scene.name="Piku | Magic changes"
scene.render.fps=24
scene.frame_start=1
scene.frame_end=174
scene.timeline_markers.clear()
scene.camera.data.ortho_scale=6.9
scene.camera.location.z=4.75
scene.render.resolution_x=scene.render.resolution_y=600
scene.render.resolution_percentage=100
assert not any("Foot." in o.name for o in scene.objects)
fx=bpy.data.collections.new("Piku | FX")
scene.collection.children.link(fx)
materials={}
def material(hexcode):
    if hexcode not in materials:
        m=bpy.data.materials.new("Magic "+hexcode)
        m.use_nodes=True
        bs=m.node_tree.nodes.get("Principled BSDF")
        rgba=tuple((int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        bs.inputs["Base Color"].default_value=rgba
        bs.inputs["Roughness"].default_value=.35
        bs.inputs["Emission Color"].default_value=rgba
        bs.inputs["Emission Strength"].default_value=.21
        materials[hexcode]=m
    return materials[hexcode]

def prop(name,shape,col):
    if shape=="puff":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12)
    elif shape=="ring":
        bpy.ops.mesh.primitive_torus_add(major_radius=1,minor_radius=.042,major_segments=56,minor_segments=8)
    elif shape=="box":
        bpy.ops.mesh.primitive_cube_add()
        o=bpy.context.object
        bevel=o.modifiers.new("Candy bevel","BEVEL")
        bevel.width=.14
        bevel.segments=4
        bpy.ops.object.modifier_apply(modifier=bevel.name)
    elif shape=="star":
        v=[(0,-.29,0),(0,.29,0)]
        for j in range(8):
            r=.35 if j%2 else 1
            v.append((r*cos(j*pi/4),0,r*sin(j*pi/4)))
        f=[]
        for j in range(8):
            a,b=2+j,2+(j+1)%8
            f.extend([(0,a,b),(1,b,a)])
        mesh=bpy.data.meshes.new("Star")
        mesh.from_pydata(v,[],f)
        obj=bpy.data.objects.new(name,mesh)
        fx.objects.link(obj)
        obj.data.materials.append(material(col))
        return obj
    obj=bpy.context.object
    obj.name=name
    if shape!="box": bpy.ops.object.shade_smooth()
    for collection in list(obj.users_collection): collection.objects.unlink(obj)
    fx.objects.link(obj)
    obj.data.materials.append(material(col))
    return obj

def key(obj,f,pos,size,rot=(0,0,0)):
    obj.location=pos
    obj.scale=[max(.0001,x) for x in size]
    obj.rotation_euler=rot
    for attr in ("location","scale","rotation_euler"):
        obj.keyframe_insert(data_path=attr,frame=f)

def ease(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)
def burst(t,start,end):
    u=(t-start)/(end-start)
    return sin(pi*u)**2 if 0<u<1 else 0

names=["Candy cloud","Orbit spin","Stardust","Sky dash","Gift pop","Bubble burst"]
costumes=[40,21,25,29,24,39,33]
pivot=bpy.data.objects.new("MorphPivot",None)
pivot.empty_display_size=.3
fx.objects.link(pivot)
pearl="fffaf1"
gold="ffbe27"
aqua="48e7ff"
rose="ff5788"
purple="a884ff"

def attach(shape,col,animation):
    obj=prop(names[k]+" | "+shape,shape,col)
    for j in range(29):
        key(obj,first+j,*animation(j/28))

def starburst(count,palette,start=.15,end=.95):
    for i in range(count):
        a=2*pi*i/count+.12
        def track(t):
            u=ease((t-start)/(end-start))
            r=.38+2.36*u
            s=(.38 if i%2==0 else .22)*burst(t,start+.04*(i%3),end)
            return (cos(a)*r,-1.23,2.15+r*sin(a)),(s,s,s*1.33),(0,u*pi+.3*a,0)
        attach("star",palette[i%len(palette)],track)

for k,title in enumerate(names):
    first=1+29*k
    scene.timeline_markers.new(title,frame=first)
    for j in range(29):
        t=j/28
        # The pencil contracts or leaves the frame at the concealed costume swap.
        x=y=roll=turn=0
        up=0
        mask=burst(t,.13,.87)
        size=1-mask
        if k==0:
            roll=.26*sin(4*pi*t)*sin(pi*t)
            up=.21*sin(3*pi*t)**2
        if k==1:
            turn=6*pi*ease(t)
            size=1-.19*sin(t*pi)**2
            up=.36*sin(t*pi)**2
        if k==2:
            turn=2*pi*ease(t)
            up=.35*mask
        if k==3:
            up=6.7*burst(t,.2,.8)-.28*burst(t,0,.23)-.18*burst(t,.76,1)
            size=1-.26*mask
            x=.57*sin(2*pi*t)*mask
            roll=.14*sin(4*pi*t)
        if k==4:
            up=-.5*mask+.57*burst(t,.55,.94)
            size=1-ease((t-.08)/.32)+ease((t-.52)/.27)
            roll=.23*burst(t,.57,.9)
        if k==5:
            size=1-.46*burst(t,0,1)-.54*burst(t,.32,.68)
            up=.52*mask
            roll=.42*sin(pi*2*t)*mask
        key(pivot,first+j,(x,y,2+up),(size,)*3,(0,roll,turn))
    if k==0:
        for i in range(13):
            a=2*pi*i/12
            def smoke(t):
                u=ease((t-.21)/.74)
                r=0 if i==12 else .38+1.7*u
                s=burst(t,.1+(i%4)*.025,.87+(i%3)*.055)*(1.32 if i==12 else .95+.14*sin(i*11))
                return (r*cos(a+.62*u),-.7-.12*(i%4),2.03+r*sin(a+.62*u)+.5*u),(s,s*.82,s)
            attach("puff",[pearl,"b2dcff","ffc9e6","dbcaff"][i%4],smoke)
        starburst(8,[gold,rose],.28,1)
    if k==1:
        for i in range(3):
            def ring(t):
                u=burst(t,.05,.95)**.5
                s=u*(1.95+.17*i)
                return (0,0,1.6+.61*i+.47*u),(s,s,s*.94),(.18+.08*i,.23*sin(2*pi*t+i),2*pi*t)
            attach("ring",[aqua,pearl,gold][i],ring)
        starburst(8,[aqua,gold])
    if k==2:
        starburst(14,[gold,pearl,aqua,rose],.09,.96)
        for i in range(6):
            def glint(t):
                u=ease((t-.27)/.54)
                s=(.62 if i else 1.15)*burst(t,.24,.78)
                a=i*2*pi/5+u
                r=.92 if i else 0
                return (r*cos(a),-1,2.1+r*sin(a)),(s,s,s*1.3),(0,pi*u,0)
            attach("star",[gold,pearl][i%2],glint)
    if k==3:
        for i in range(11):
            def trail(t):
                u=(t-.14-i%4*.04)/.61
                s=burst(u,0,1)
                return ((i-5)*.31,.35,-.32+5.4*ease(u)),(.08*s,.09*s,(1.2+i%3*.27)*s)
            attach("puff",[aqua,gold,pearl][i%3],trail)
        starburst(7,[gold,pearl],.29,.97)
    if k==4:
        def parcel(t):
            return ease((t-.03)/.28)*(1-ease((t-.64)/.28))
        for lid in (0,1):
            for part in range(3):
                def gift(t):
                    s=parcel(t)
                    pop=ease((t-.48)/.26)
                    h=.23 if lid else .8
                    size=[(1.27 if lid else 1.16,.86,h),(.16,.885,h*1.02),(1.18,.13,h*1.02)][part]
                    return (-.98*pop*lid,-.72, (2.46+1.44*pop if lid else 1.45)-.45*(1-s)),tuple(s*v for v in size),(0,-.45*pop*lid,0)
                attach("box",gold if part else ("ff5274" if lid else "df2364"),gift)
        for i in (-1,1):
            def bow(t):
                s=parcel(t)
                pop=ease((t-.48)/.26)
                return (.36*i-.81*pop,-.72,2.96+1.44*pop-.45*(1-s)+i*.13*pop),(.46*s,.23*s,2*s),(pi/2,0,.41*i+.45*pop)
            attach("ring",gold,bow)
        starburst(10,[gold,aqua,rose],.44,1)
    if k==5:
        for i in range(10):
            def bubble(t):
                a=i*2*pi/9
                u=ease((t-.36)/.56)
                s=(2.08*ease(t/.33)*(1-ease((t-.46)/.12)) if not i else (.26+.24*(i%2))*burst(t,.39,.98))
                r=2.55*u if i else 0
                return (cos(a)*r,-.33,2.16+sin(a)*r+.32*sin(pi*t)),(s,s,s),(pi/2-.16,0,0)
            attach("ring",[aqua,rose,pearl][i%3],bubble)
            def shine(t):
                (x,y,z),(s,*_),_=bubble(t)
                return (x-.59*s,y-.18,z+.59*s),(.082*s,.055*s,.18*s),(0,.8,0)
            attach("puff",pearl,shine)
        starburst(8,[aqua,pearl],.34,.92)

scene.frame_set(1)
bpy.ops.object.select_all(action="DESELECT")
for ob in fx.objects: ob.select_set(True)
bpy.context.view_layer.objects.active=pivot
bpy.ops.export_scene.gltf(filepath=str(out/"magic.glb"),export_format="GLB",use_selection=True,
    export_animations=True,export_animation_mode="SCENE",export_frame_range=True,
    export_force_sampling=True,export_texcoords=False,export_cameras=False,export_lights=False)
rig.parent=pivot
rig.matrix_parent_inverse=Matrix.Translation((0,0,-2))
guide=bpy.data.texts.new("Magic guide")
for k,name in enumerate(names):
    guide.write(f"{name}   {k*29+1}–{k*29+29}   swap at {k*29+15}\n")
    for j in (0,13,14,28):
        i=costumes[k+int(j>=14)]
        for prop,value in [("Outfit",i),("Colour",looks[i-1]["colour"]),("Expression",float(looks[i-1]["expression"]))]:
            rig[prop]=value
            rig.keyframe_insert(data_path='["'+prop+'"]',frame=1+k*29+j)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"Piku_Magic.blend"),compress=True)
(out/"magic.json").write_text(json.dumps(dict(names=names,frames=29,fps=24,bytes=(out/"magic.glb").stat().st_size),indent=2)+"\n")
print("Magic export",len(fx.objects),"objects")
