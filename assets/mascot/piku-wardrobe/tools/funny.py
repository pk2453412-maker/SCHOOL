"""Twenty original, floating Piku characters. Dimensions match the pencil master."""
from math import cos, sin, pi, tau

def build(start,finish,oval,lathe,band,box,plate,tube,circle,star):
    presets=[]
    sides=(-1,1)
    def look(key,name,face,colour,props=''):
        start(key,name,'Head','Crown',('Audio',))
        presets.append((name,(key+' '+props).strip(),face,colour))

    def hood(c,edge=None):
        lathe([(1.04,3.04),(1.18,3.08),(1.235,3.23),(1.205,3.56),(1.08,3.85),
               (.82,4.075),(.48,4.185),(.05,4.22)],c)
        band(3.135,1.25,.18,edge or c)

    def bead(x,y,z,r,c):
        oval((x,y,z),(r,r*.55,r),'ink')
        oval((x-r*.26,y-r*.51,z+r*.29),r*.23,c,n=12)

    def smile(x,y,z,r):
        tube([(x-r,y,z),(x,y-.024,z-r*.45),(x+r,y,z)],.026,'ink',rounded=True)

    def mini(y,z,spacing=.29,r=.078):
        for k in sides:
            bead(k*spacing,y,z,r,'white')
        smile(0,y-.046,z-.05,.11)

    def fluff(x,y,z,r,c):
        oval((x,y,z),(r,.88*r,r),c,n=20)

    # 21. Bulging frog eyes and a tiny three-point gold crown.
    look('froggy','Prince Ribbit',13,2,'bow')
    hood('turquoise','mint')
    for k in sides:
        oval((k*.68,-.54,4.06),.47,'turquoise')
        oval((k*.68,-.88,4.08),(.355,.19,.35),'white')
        bead(k*.64,-1.061,4.1,.211,'white')
        oval((k*.64,-1.055,3.49),(.17,.055,.081),'pink')
    smile(0,-1.224,3.56,.28)
    plate((0,-.13,4.36),[(-.29,-.21),(-.37,.19),(-.15,.07),(0,.34),(.15,.07),(.37,.19),(.29,-.21)],.29,'gold',.045)
    oval((0,-.29,4.36),.075,'rose')
    finish()

    # 22. Puffy toque, cherry tomato button and curled moustache.
    look('chef','Chef Momo',2,6)
    band(3.49,1.175,.76,'white')
    band(3.22,1.187,.14,'red')
    for i in range(8):
        a=tau*i/8
        oval((.81*sin(a),-.81*cos(a),4.03),(.59,.55,.57),'white')
    oval((0,0,4.3),(.84,.82,.48),'white')
    oval((0,-1.223,3.5),.185,'red')
    for k in sides:
        oval((.09*k,-1.278,3.678),(.118,.05,.049),'pine',(0,-.37*k,0))
        tube([(k*.055,-1.16,1.84),(k*.295,-1.179,1.755),(k*.49,-1.122,1.834),(k*.47,-1.121,1.871)],.068,'brown',rounded=True)
    finish()

    # 23. Honeybee with striped helmet and translucent-looking blue wing trim.
    look('bumble','Buzz Babu',1,0)
    hood('gold','ink')
    band(3.53,1.217,.182,'ink')
    for k in sides:
        tube([(k*.35,-.25,4.12),(k*.54,-.32,4.46),(k*.79,-.42,4.565)],.057,'ink')
        oval((k*.79,-.42,4.565),.172,'honey')
        oval((k*1.24,.37,2.851),(.40,.16,.745),'cyan',(0,k*.72,0))
        oval((k*1.31,.40,2.36),(.329,.15,.491),'sky',(0,k*1.15,0))
    finish()

    # 24. Three-eyed visitor in a tiny flying saucer.
    look('martian','Ziggy UFO',6,3)
    hood('mint')
    band(3.185,1.497,.235,'purple')
    for i in range(14):
        a=tau*i/14
        oval((1.48*sin(a),-1.48*cos(a),3.189),.073,'cyan')
    for x in (-.69,0,.69):
        z=4.435-abs(x)*.4
        tube([(x*.78,-.52,3.774),(x,-.65,z)],.077,'turquoise')
        oval((x,-.65,z),.327,'mint')
        oval((x,-.91,z),(.258,.146,.258),'white')
        bead(x,-1.042,z,.15,'white')
    finish()

    # 25. A floppy bunny DJ.
    look('bunny','DJ Bun Bun',2,5)
    hood('white','pink')
    for k in sides:
        for y,w,h,c in [(0,.291,.764,'white'),(-.191,.166,.605,'pink')]:
            oval((k*.66,y,4.42),(w,.214 if y==0 else .069,h),c,(0,k*(.34 if k<0 else .78),0))
        oval((k*1.152,0,2.814),(.34,.568,.508),'purple')
        oval((k*1.281,-.302,2.818),(.237,.263,.366),'violet')
        star((k*1.264,-.57,2.84),.144,.05,'cyan')
    mini(-1.162,3.54,.43)
    oval((0,-1.223,3.614),(.1,.069,.073),'pink')
    finish()

    # 26. Spiky dinosaur chomping over the eraser.
    look('dino','Dino Chomp',4,1)
    hood('turquoise','pine')
    for i in range(4):
        oval((0,-.72+i*.49,4.15-.15*abs(i-1.5)),(.133,.266,.461),'orange',(i*.19-.2,0,0))
    oval((0,-1.006,3.352),(1.097,.477,.334),'mint')
    for k in sides:
        bead(k*.587,-.982,3.881,.133,'white')
        oval((k*.42,-1.442,3.46),(.065,.038,.075),'pine')
        for x in (.33,.79):
            plate((k*x,-1.21,3.014),[(-.153,.11),(.153,.11),(0,-.167)],.126,'white',.042)
    finish()

    # 27. A tub of fresh popcorn with butter-yellow puff centres.
    look('popcorn','Popcorn Pop',13,7)
    lathe([(1.1,3.05),(1.185,3.113),(1.302,4.006)],'red')
    for i in range(12):
        a=tau*i/12
        box((1.226*sin(a),-1.226*cos(a),3.556),(.276,.067,.891),'white',.021,(-.134,0,a))
    band(3.149,1.229,.143,'white')
    band(3.989,1.363,.136,'gold')
    for i in range(15):
        a=tau*i/15
        x,y,z=1.059*sin(a),-1.059*cos(a),4.091+.072*sin(i*4)
        for j in range(3):
            fluff(x+.139*cos(a+j*2.1),y+.14*sin(a+j*2.1),z+.116*(j%2),.192,'cream' if j==0 else 'white')
    for i in range(6):
        fluff(.56*cos(i),.56*sin(i),4.28,.343,'cream' if i%2 else 'white')
    star((0,-1.32,3.57),.347,.106,'gold',.04)
    finish()

    # 28. Duck in a little sailor hat.
    look('ducky','Captain Quack',15,1,'tie')
    hood('gold','cream')
    for k in sides:bead(k*.485,-1.091,3.661,.128,'white')
    oval((0,-1.287,3.375),(.505,.336,.139),'orange')
    oval((0,-1.33,3.287),(.408,.253,.084),'honey')
    lathe([(.46,4.08),(.599,4.126),(.653,4.382),(.541,4.49),(.08,4.516)],'white')
    band(4.195,.613,.164,'blue')
    star((0,-.615,4.242),.131,.06,'gold')
    finish()

    # 29. Crooked nightcap, crescent and constellation.
    look('magic','Professor Poof',3,3,'specs')
    lathe([(1.49,3.096),(1.556,3.156),(1.512,3.24),(1.151,3.284),(1.004,3.75),(.754,4.084),(.498,4.339),(.28,4.593)],'violet')
    band(3.444,1.122,.204,'purple')
    tube([(0,0,4.38),(.166,0,4.61),(.596,-.072,4.682),(.794,-.183,4.54)],.217,'violet',rounded=True)
    star((.848,-.354,4.412),.268,.17,'gold')
    for x,y,z,r in [(-.49,-.844,3.824,.187),(.383,-.927,3.757,.14),(.05,-.7,4.099,.102)]:
        star((x,y,z),r,.098,'cream')
    box((0,-1.15,3.447),(.39,.121,.313),'gold',.046)
    box((0,-1.221,3.451),(.198,.039,.145),'purple',.025)
    finish()

    # 30. Rusty fox, white cheek tufts and pointed ears.
    look('foxy','Foxy Fizz',2,4)
    hood('orange','cream')
    for k in sides:
        for y,r,c in [(-.263,1,'orange'),(-.476,.68,'brown')]:
            plate((k*.793,y,4.123),[(k*x*r,z*r) for x,z in [(-.458,-.294),(.375,-.42),(.414,.671)]],.342 if r==1 else .081,c,.072)
        oval((k*.421,-1.095,3.448),(.514,.135,.254),'white',(0,-k*.298,0))
        bead(k*.49,-1.189,3.781,.108,'white')
    oval((0,-1.273,3.484),(.17,.102,.118),'ink')
    finish()

    # 31. Tiny detective with a magnifying monocle.
    look('sleuth','Inspector Oops',3,11)
    hood('brown','honey')
    oval((0,-.932,3.16),(1.255,.617,.099),'brown')
    for a in (-.77,-.34,0,.34,.77):
        tube([(r*sin(a),-r*cos(a),z) for r,z in [(1.225,3.23),(1.21,3.56),(1.086,3.85),(.826,4.08),(.48,4.191),(.05,4.232)]],.026,'cream')
    oval((0,0,4.225),(.188,.187,.103),'honey')
    circle((.456,-1.178,2.122),.455,.458,.061,'gold')
    tube([(.76,-1.147,1.775),(1.186,-1.001,1.192)],.093,'brown',rounded=True)
    finish()

    # 32. Berry with raised seeds and a leafy crown.
    look('berry','Berry Blush',1,5)
    hood('red','rose')
    for z,r,n in [(3.375,1.213,19),(3.675,1.167,16),(3.925,1.017,13)]:
        for i in range(n):
            a=tau*(i+.37)/n
            oval((r*sin(a),-r*cos(a),z),(.042,.059,.081),'cream',(0,.14,a),n=12)
    for i in range(7):
        a=tau*i/7
        oval((.443*sin(a),-.443*cos(a),4.175),(.215,.603,.104),'pine' if i%2 else 'turquoise',(.238,0,a))
    tube([(0,0,4.14),(.077,0,4.464),(.213,-.09,4.518)],.109,'forest',rounded=True)
    finish()

    # 33. Eight floppy tentacles at different heights.
    look('octopus','Inky Wiggles',6,9)
    hood('violet','purple')
    for i in range(8):
        a=tau*(i+.5)/8
        tube([(r*sin(a),-r*cos(a),z) for r,z in [(1,3.49),(1.14,3.275),(1.34,3.116),(1.493,3.29+.072*sin(i*4))]],.139,'lilac',rounded=True)
    for k in sides:
        bead(k*.382,-1.118,3.698,.124,'white')
        oval((k*.633,-1.057,3.564),(.133,.065,.079),'pink')
    circle((0,-1.239,3.58),.122,.1,.056,'rose')
    finish()

    # 34. Circus curls with a little top hat and a red nose.
    look('jester','Giggle Bean',13,0,'bow')
    for k in sides:
        for i in range(7):
            a=tau*i/7
            fluff(k*(1.103+.272*cos(a)),-.27,3.195+.361*sin(a),.292,['pink','rose','orange'][i%3])
    lathe([(.786,3.978),(.78,4.074),(.502,4.091),(.581,4.692),(.506,4.766)],'blue')
    band(4.242,.54,.178,'gold')
    oval((0,-1.132,1.898),.182,'red')
    oval((-.057,-1.288,1.971),.044,'white',n=12)
    finish()

    # 35. Sleepy panda and a fresh bamboo sprig.
    look('panda','Panda Nap',8,6)
    for k in sides:oval((k*.877,0,4.011),(.438,.346,.448),'ink')
    hood('white')
    for k in sides:
        oval((k*.486,-1.09,3.624),(.274,.155,.329),'ink',(0,-k*.451,0))
        oval((k*.465,-1.237,3.666),.056,'white')
    oval((0,-1.247,3.527),(.127,.066,.089),'ink')
    smile(0,-1.237,3.399,.128)
    for k in sides:oval((1.036+k*.157,-.719,4.096),(.129,.083,.342),'lime',(0,k*.657,0))
    finish()

    # 36. A terracotta pot with a happy flowering cactus.
    look('cactus','Prickly Pete',4,4)
    lathe([(1.094,3.078),(1.138,3.128),(1.254,3.75)],'honey')
    band(3.722,1.31,.186,'orange')
    band(3.25,1.183,.095,'cream')
    oval((0,0,3.958),(.748,.755,.855),'pine')
    for k in sides:
        tube([(k*.51,0,3.931),(k*.997,0,4.034),(k*1.038,0,4.321)],.19,'turquoise',rounded=True)
        for i in range(3):
            oval((k*(.216+i*.18),-.658+i*.077,4.457-i*.07),.039,'mint',n=10)
    mini(-.737,4.099,.261)
    for i in range(5):fluff(.34+.156*cos(tau*i/5),-.343,4.727+.156*sin(tau*i/5),.112,'pink')
    oval((.34,-.456,4.727),.095,'gold')
    finish()

    # 37. Mushroom cap with sugar-white spots.
    look('mushroom','Mushroom Max',1,6)
    oval((0,0,3.227),(1.55,1.495,.259),'cream')
    lathe([(1.45,3.203),(1.558,3.265),(1.504,3.567),(1.294,3.941),(.986,4.22),(.555,4.413),(.039,4.482)],'red')
    for j in range(9):
        a=tau*j/9
        oval((1.431*sin(a),-1.431*cos(a),3.651),(.243,.103,.247),'white',(.417,0,a))
    for j in range(5):
        a=tau*(j+.48)/5
        oval((.938*sin(a),-.938*cos(a),4.213),(.251,.12,.279),'white',(.887,0,a))
    finish()

    # 38. Shark hood, curved dorsal fin and little triangular teeth.
    look('shark','Sharky Snack',6,9)
    hood('azure','white')
    plate((0,0,4.302),[(-.47,-.313),(-.235,.2),(.333,.681),(.285,.121),(.472,-.324)],.281,'blue',.084)
    for k in sides:
        bead(k*.651,-.975,3.748,.141,'white')
        for j in range(3):
            tube([(k*(.96+.102*j),-.751+.121*j,3.453),(k*(.981+.102*j),-.68+.121*j,3.65)],.025,'ocean')
    for i in range(-3,4):
        x=.319*i
        plate((x,-(1.189**2-x*x)**.5,3.015),[(-.146,.088),(.146,.088),(0,-.195)],.105,'white',.026)
    finish()

    # 39. Monkey with a curl and a banana on its head.
    look('monkey','Banana Boss',13,11)
    hood('brown')
    for k in sides:
        oval((k*1.204,-.138,3.48),.439,'brown')
        oval((k*1.259,-.433,3.48),(.295,.148,.308),'cream')
        oval((k*.339,-1.079,3.559),(.469,.17,.432),'cream')
        bead(k*.356,-1.242,3.664,.098,'white')
    smile(0,-1.249,3.397,.161)
    tube([(-.706,-.235,4.483),(-.328,-.41,4.279),(.323,-.407,4.318),(.741,-.373,4.693)],.169,'gold',rounded=True)
    tube([(.737,-.371,4.67),(.822,-.361,4.795)],.071,'forest',rounded=True)
    finish()

    # 40. Little crab balancing its claws over the hood.
    look('crabby','Clacky Crab',2,0)
    hood('red','orange')
    for k in sides:
        tube([(k*.404,-.521,3.927),(k*.402,-.521,4.327)],.104,'red')
        oval((k*.402,-.515,4.41),.29,'white')
        bead(k*.391,-.784,4.391,.158,'white')
        tube([(k*.914,-.167,3.39),(k*1.32,-.211,3.433),(k*1.493,-.28,3.799)],.093,'orange')
        plate((k*1.415,-.333,4.063),[(k*x,z) for x,z in [(-.25,-.299),(-.401,.163),(-.21,.483),(-.029,.108),(.264,.515),(.481,.15),(.324,-.3),(.037,-.411)]],.372,'red',.093)
        oval((k*.55,-1.097,3.481),(.18,.053,.076),'pink')
    smile(0,-1.246,3.569,.173)
    finish()
    return presets
