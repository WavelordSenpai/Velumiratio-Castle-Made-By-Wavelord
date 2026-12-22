import random, collections
src=open('c2.py').read()
def part(a,b): return src[src.index(a):src.index(b)]
exec(part('import numpy',"root=N('Castle')"))
root=N('Castle_Grounds_Claude'); S=N('G_Static',parent=root)
exec(part('def merlons','# ground, moat'))
exec(part('# life','for i,col in enumerate').replace("group='Alive'","group='G_Alive'"))
C.update({'hedge':'3f6b45','lamp':'6f7f86'}); M=list(C)
# land, moat, castle facade
S.box('grass',0,-.6,7,34,.6,50); S.box('water',0,0,-11.5,34,.03,3); S.box('path',0,0,-4,3,.05,12); S.box('path',0,0,-14,6,.05,2)
for s in(-1,1):
    S.box('stone',s*9.2,0,-15.6,15.4,5,.8); merlons(*sorted((s*2,s*16)),5,-15.6); tower(s*3,-15.6,1.3,6.6,0,True); tower(s*12,-16,1.4,9,4)
    for i in range(4): win(s*(5.5+i*1.8),2,-15.15,.4,1)
S.box('stone',0,3.2,-15.6,3.6,2,.8); S.box('glow',0,0,-16.4,3,3.2,.1); tower(0,-20,2.4,13,6)
for s,sx in(('L',-1),('R',1)):
    g=N('Gate_'+s,(sx*1.5,0,-15.2),root); g.box('wood',-sx*.75,.05,0,1.48,3.1,.16)
    for y in(.6,2.4): g.box('gold',-sx*.75,y,.1,1.45,.14,.05)
db=N('Drawbridge',(0,.08,-13),root)
for i in range(12): db.box('wood',0,0,.14+i*.265,3,.12,.25)
for x in(-1.4,1.4): db.box('gold',x,.12,1.6,.1,.1,3.1)
exec(part('# flag + W','# life').replace("S.cyl('gold',.9,17,-.7,.07,8,6)","S.cyl('gold',3,7,-15.6,.07,4.4,6)").replace('(.9,23.4,-.7)','(3,9.7,-15.6)'))
# fountain, benches, lanterns
f=N('Fountain',(0,0,-3),root); f.cyl('stone2',0,0,0,1.8,.5,14); f.cyl('water',0,.5,0,1.55,.05,14); f.cyl('stone',0,0,0,.3,1.6); f.cyl('gold',0,1.6,0,.8,.18); f.cyl('water',0,1.78,0,.6,.05)
for x in(-5,5): S.box('wood',x,.35,-3,.7,.12,2.2); S.box('wood',x*1.07,.45,-3,.12,.6,2.2)
lanterns=[(-2.2,-8),(2.2,-8),(-6.5,0),(6.5,0),(-3,3.6),(3,3.6)]
for i,(x,z) in enumerate(lanterns):
    n=N('Lantern_%d'%i,(x,0,z),root); n.cyl('dark',0,0,0,.08,1.3,6); n.box('lamp',0,1.3,0,.34,.42,.34); n.cyl('gold',0,1.72,0,.3,.25,4,0)
# maze: 7x7 cells, braided so there are loops
W=15; grid=[[1]*W for _ in range(W)]
def carve(x,y):
    grid[y][x]=0
    d=[(2,0),(-2,0),(0,2),(0,-2)]; random.shuffle(d)
    for dx,dy in d:
        a,b=x+dx,y+dy
        if 0<a<W and 0<b<W and grid[b][a]: grid[y+dy//2][x+dx//2]=0; carve(a,b)
carve(7,1); grid[0][7]=0
walls=[(x,y) for x in range(1,W-1) for y in range(1,W-1) if grid[y][x] and (x+y)%2]
for x,y in random.sample(walls,6): grid[y][x]=0
T0,X0,Z0=1.4,-10.5,5
pos=lambda x,y:(round(X0+(x+.5)*T0,2),round(Z0+(y+.5)*T0,2))
dist={(7,0):0}; q=collections.deque(dist)
while q:
    x,y=q.popleft()
    for a,b in((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
        if 0<=a<W and 0<=b<W and not grid[b][a] and (a,b) not in dist: dist[a,b]=dist[x,y]+1; q.append((a,b))
pens=[]
for c in sorted([c for c in dist if c[0]%2 and c[1]%2],key=lambda c:-dist[c]):
    if len(pens)<5 and all(abs(c[0]-p[0])+abs(c[1]-p[1])>=6 for p in pens): pens.append(c)
assert len(pens)==5
mz=N('Maze_Walls',parent=root)
for y in range(W):
    for x in range(W):
        if grid[y][x]: px,pz=pos(x,y); mz.box('hedge',px,0,pz,T0,1.5,T0)
for i,c in enumerate(pens):
    px,pz=pos(*c); n=N('Pen_%d'%i,(px,.6,pz),root); n.cyl('gold',0,0,0,.09,.6,6); n.cyl('gold',0,.6,0,.09,.2,6,0); n.cyl('dark',0,-.12,0,.09,.12,6)
    key(n,'rotation',lambda t:qy(2*pi*(t*6/T%1)))
# people, guard, cat, birds, trees, petals
def smooth(P,No):
    K=np.round(P,4); _,i=np.unique(K,axis=0,return_inverse=True); i=i.ravel(); S=np.zeros((i.max()+1,3)); np.add.at(S,i,No)
    l=np.linalg.norm(S,axis=1)[:,None]; return np.where(l[i]>1e-6,S[i]/np.maximum(l[i],1e-6),No)
def person(name,col,f,laps):
    n=N(name,f(0)[0],root); n.cyl(col,0,.34,0,.17,.42,10,.12)
    def p(i,j): a,b=2*pi*i/12,pi*j/8; return (.165*math.sin(b)*math.cos(a),.91-.165*math.cos(b),.165*math.sin(b)*math.sin(a))
    for i in range(12):
        for j in range(8): n.quad('skin',p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j))
    n.cyl('dark',0,1.0,0,.17,.1,12,.06)
    key(n,'translation',lambda t:f(t*laps/T)[0]); key(n,'rotation',lambda t:qy(f(t*laps/T)[1]))
    for i,x in enumerate((-.08,.08)):
        leg=N(name+'_leg%d'%i,(x,.35,0),n); leg.cyl('dark',0,-.35,0,.055,.35,8)
        arm=N(name+'_arm%d'%i,(x*2.4,.71,0),n); arm.cyl(col,0,-.26,0,.04,.28,8); arm.cyl('skin',0,-.33,0,.045,.07,8)
        for limb,ph in((leg,i*pi),(arm,(1-i)*pi)): key(limb,'rotation',lambda t,ph=ph:qx(.6*math.sin(2*pi*t*1.5+ph)))
for i,col in enumerate(['red','blue','teal','white','red','blue']):
    person('Character_%d'%(i+1),col,loop(0,-3,2.6+i*.55,2.6+i*.5,i*1.1,1 if i%2 else -1),1)
person('Character_Guard','dark',lambda u:((2.4*math.sin(2*pi*u),.06,-14.2),pi/2 if math.cos(2*pi*u)>=0 else -pi/2),2)
cat=N('Cat',(-4,0,1),root); cat.box('cat',0,.16,0,.22,.2,.5); cat.box('cat',0,.28,.3,.24,.22,.2); cat.box('cat',0,.3,-.3,.07,.35,.07)
cf=loop(-4.5,0,1.3,.8,0); key(cat,'translation',lambda t:cf(t/T)[0]); key(cat,'rotation',lambda t:qy(cf(t/T)[1]))
for i in range(5):
    b=N('Bird_%d'%i,parent=root); b.tri('white',(-.6,0,-.1),(0,0,.15),(0,0,-.15)); b.tri('white',(.6,0,-.1),(0,0,-.15),(0,0,.15)); bf=loop(0,4,8+i,7+i,i*1.3)
    key(b,'translation',lambda t:(bf(t/T)[0][0],8+i*.6,bf(t/T)[0][2])); key(b,'rotation',lambda t:qy(bf(t/T)[1]))
trees=[(s*x,z) for s in(-1,1) for x,z in((8,-7),(12,-3),(9,2),(14,4),(13,10),(14,16),(13,22),(15,-8),(10,29),(4,29))]
for i,(x,z) in enumerate(trees):
    n=N('Tree_%d'%i,(x,0,z),root); n.cyl('wood',0,0,0,.2,1,6)
    for y,r in((.8,1.1),(1.6,.85),(2.4,.55)): n.cyl('leaf',0,y,0,r,1.2,8,0)
    key(n,'rotation',lambda t:qz(.04*math.sin(2*pi*t*4/T+i)))
for i in range(24):
    p=N('Petal_%d'%i,parent=root); p.tri('petal',(-.09,0,0),(0,0,.14),(.09,0,0))
    x,z,o=random.uniform(-9,9),random.uniform(-8,3),random.random(); u=lambda t:(t*3/T+o)%1
    key(p,'translation',lambda t:(x+math.sin(u(t)*9),4*(1-u(t)),z)); key(p,'scale',lambda t:[min(1,u(t)*10,(1-u(t))*10)]*3)
tt=np.linspace(0,2,21); ease=lambda t:(1-math.cos(pi*t/2))/2
for n in root.kids:
    if n.name.startswith('Gate'): key(n,'rotation',lambda t:qy((1.7 if n.name[-1]=='L' else -1.7)*ease(t)),'G_GateOpen',tt)
key(db,'rotation',lambda t:qx(-pi/2*(1-ease(t))),'G_Drawbridge',tt)
used=set()
def scan(n):
    used.update(n.g)
    for k in n.kids: scan(k)
scan(root); C={k:v for k,v in C.items() if k in used}; M=list(C)
exec(part('# ---- glb writer','# ---- preview').replace('P,No=flat(v); q=',"P,No=flat(v); No=smooth(P,No) if m=='skin' else No; q=").replace('velumiratio-v2.glb','grounds-v2.glb').replace('np.linspace(0,T,193))',"group='G_FlagWave',times=np.linspace(0,T,193))").replace('times=group=','group=').replace("12/T),math","12/T),math"))
exec(src[src.index('# ---- preview'):src.index("render('render_front")])
render('grounds_front.png',np.array((0,17,35.)),(0,0,-4),44)
# top-down maze map
k=28; im=Image.new('RGB',(W*k,W*k+40),'#c9b48c'); d=ImageDraw.Draw(im)
for y in range(W):
    for x in range(W):
        if grid[y][x]: d.rectangle((x*k,y*k+40,x*k+k-1,y*k+k+39),fill='#3f6b45')
for i,(x,y) in enumerate(pens): d.ellipse((x*k+4,y*k+44,x*k+24,y*k+64),fill='#d9a93c'); d.text((x*k+11,y*k+48),str(i+1),fill='black')
d.text((7*k-40,14),'ENTRANCE (courtyard)',fill='black'); im.save(OUT+'maze_map.png')
json.dump({'grid':grid,'pens':[pos(*c) for c in pens],'lan':lanterns,'trees':trees},open('data.json','w'))
