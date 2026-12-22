import numpy as np, json, struct, math, random
from PIL import Image, ImageDraw
random.seed(7); pi=math.pi; OUT='/mnt/user-data/outputs/'
C={'stone':'8d8a86','stone2':'a7a199','roof':'33394a','gold':'d9a93c','glow':'ffc45e','wood':'6b4226','grass':'5f7f4a','path':'c9b48c','water':'2f8f93','leaf':'3f7a55','red':'b5473c','teal':'2aa7a0','blue':'4a6fa5','skin':'e8b98f','dark':'2a2326','cat':'e08a3c','petal':'f4a9c0','white':'e9e4da'}
M=list(C)
class N:
    def __init__(s,name,p=(0,0,0),parent=None):
        s.name,s.p,s.g,s.kids,s.mo=name,np.array(p,float),{},[],None
        if parent: parent.kids.append(s)
    def tri(s,m,*v): s.g.setdefault(m,[]).extend(v)
    def quad(s,m,a,b,c,d): s.tri(m,a,b,c); s.tri(m,a,c,d)
    def box(s,m,x,y,z,w,h,d):  # y = bottom
        P=[(x+i*w/2,y+j*h,z+k*d/2) for i in(-1,1) for j in(0,1) for k in(-1,1)]
        for f in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)): s.quad(m,*[P[i] for i in f])
    def cyl(s,m,x,y,z,r,h,n=10,t=None):
        t=r if t is None else t
        def p(i,rr,yy): a=2*pi*i/n; return (x+rr*math.cos(a),yy,z+rr*math.sin(a))
        for i in range(n):
            a,b,c,d=p(i,r,y),p(i,t,y+h),p(i+1,t,y+h),p(i+1,r,y)
            s.tri(m,a,b,c)
            if t: s.tri(m,a,c,d); s.tri(m,(x,y+h,z),p(i+1,t,y+h),b)
            else: s.tri(m,a,c,d)
root=N('Castle'); S=N('Static',parent=root)
def merlons(x0,x1,y,z):
    for i in range(int((x1-x0)/.8)+1): S.box('stone2',x0+i*.8,y,z,.45,.45,.5)
def win(x,y,z,w=.35,h=.8,n=S):
    n.box('glow',x,y,z,w,h,.08); n.tri('glow',(x-w/2,y+h,z+.04),(x+w/2,y+h,z+.04),(x,y+h+w,z+.04))
    n.box('gold',x,y-.08,z,w+.2,.08,.14); n.box('dark',x,y,z+.02,.04,h,.08)
def tower(x,z,r,h,roof,cren=False):
    S.cyl('stone',x,0,z,r,h); S.cyl('gold',x,h-.5,z,r*1.08,.15); S.cyl('stone2',x,h,z,r*1.2,.4)
    if cren:
        for i in range(8):
            a=i*pi/4; S.box('stone2',x+r*math.cos(a),h+.4,z+r*math.sin(a),.4,.5,.4)
    else:
        S.cyl('roof',x,h+.4,z,r*1.15,roof,t=0); S.cyl('gold',x,h+.3+roof,z,.07,.7,5,0)
    for y in (h*.45,h*.72): win(x,y,z+r*.99,.25,.6)
# ground, moat, path
S.box('grass',0,-.6,2,42,.6,30); S.box('water',0,0,6,34,.02,2)
S.box('path',0,0,11.5,3.2,.04,9); S.box('path',0,0,4,3.2,.04,2)
for i in range(16): S.box('path',1.5+i*.6,0,10+1.6*math.sin(i*.35),1,.05,1)
# outer walls, gate wall
for sx in(-1,1):
    S.box('stone',sx*9.2,0,4,14.4,4,.8); merlons(*sorted((sx*3,sx*16)),4,4.2)
    S.box('stone',sx*1.8,0,4,.4,4,.9); S.box('stone',sx*16,0,-2,.8,4,12)
    for x,z in((16,4),(16,-8),(9.5,4)): tower(sx*x,z,.9,5.5,0,True)
    for i in range(5): win(sx*(5+i*2),1.6,4.42,.3,.9)
    tower(sx*3,4.2,1.3,6.6,0,True)
S.box('stone',0,0,-8,32,4,.8); S.box('stone',0,3.3,4,3.3,1.2,.9); merlons(-1.6,1.6,4.5,4.2)
for i in range(12):  # pointed gold arch
    t=i/11; x=-1.6+3.2*t; S.box('gold',x,2.5+1.1*(1-abs(2*t-1))**.7,4.5,.36,.22,.12)
# Sanctum Lounge (x -4..4, z -3..4)
S.box('wood',0,.01,.5,8,.05,7); S.box('red',0,.07,.3,3.4,.02,3)
for sx in(-1,1):
    S.box('stone2',sx*4,0,.5,.3,4.2,7); S.box('teal',sx*2.8,.05,0,1,.45,2.4); S.box('teal',sx*3.3,.5,0,.3,.7,2.4)
    S.cyl('gold',sx*3.3,0,2.6,.06,1.3,6); S.cyl('glow',sx*3.3,1.3,2.6,.3,.35,8,.18)
    win(sx*2.2,1.7,-2.8,.6,1.2)
S.box('stone2',0,0,-3,8,4.2,.3); S.box('dark',0,0,-2.75,1.5,1.1,.2); S.cyl('glow',0,.05,-2.6,.4,.7,6,0); S.box('gold',0,1.15,-2.7,2,.15,.4)
S.cyl('wood',0,.05,0,.7,.45); S.cyl('gold',0,.5,0,.12,.25,6); S.box('stone',0,4.2,0,9,.4,7.4)
# keep, gothic front, spires
S.box('stone',0,4.6,-.5,7,6,5); S.box('stone',0,10.6,-.5,4,4,3.5)
for y,d,w in((10.6,2.05,7),(14.6,1.3,4)):
    S.tri('roof',(-w/2,y,d),(w/2,y,d),(0,y+w*.45,d))
    for sx in(-1,1): S.quad('roof',(sx*w/2,y,d),(0,y+w*.45,d),(0,y+w*.45,-3),(sx*w/2,y,-3))
win(0,6,2.05,1.8,3); win(0,11.2,1.3,1,1.9)
for x in(-2.4,2.4):
    for y in(5.4,8): win(x,y,2.05,.5,1.3)
S.cyl('stone2',0,14.6,-.7,1.3,3.2,8); S.cyl('roof',0,17.8,-.7,1.5,6,8,0); S.cyl('gold',0,23.6,-.7,.06,1.2,5,0)
for x,z,r,h,rf in((2,1,.6,13,3.5),(3.7,2,.55,11.5,3),(1.8,-2,.5,16,3),(9,-3,.8,11,3.8),(12.5,0,.7,7,2.8),(6,-6,.7,9,3)):
    for sx in(-1,1): tower(sx*x,z,r,h+(.8 if sx>0 and x==9 else 0),rf)
for sx in(-1,1):
    for x0,x1 in((4,7.2),):
        S.box('stone',sx*6.5,0,-2,5,6,4); S.quad('roof',(sx*4,6,.2),(sx*9,6,.2),(sx*9,8.3,-2),(sx*4,8.3,-2)); S.quad('roof',(sx*4,8.3,-2),(sx*9,8.3,-2),(sx*9,6,-4.2),(sx*4,6,-4.2))
    for i in range(4): win(sx*(4.8+i*1.2),4.4,.05,.4,1)
    for i in range(12):  # flying buttress
        t=i/11; S.box('stone2',sx*(3.5+3.4*t),9.6-2.4*t*t,.6,.4,.3,.35)
# interactive parts (separate nodes)
for side,sx in(('L',-1),('R',1)):
    g=N('Gate_'+side,(sx*1.6,0,4),root)
    g.box('wood',-sx*.8,.05,0,1.58,2.7,.18)
    for i in range(4): g.box('dark',-sx*(.2+i*.4),.05,.11,.06,2.9,.05)
    for y in(.5,2.1): g.box('gold',-sx*.8,y,.13,1.55,.12,.05)
db=N('Drawbridge',(0,.08,5),root)
for i in range(8): db.box('wood',0,0,.14+i*.26,3.1,.12,.24)
for x in(-1.45,1.45): db.box('gold',x,.12,1,.1,.1,2.1)
# flag + W, one morphing mesh
S.cyl('gold',.9,17,-.7,.07,8,6)
fl=N('Flag',(.9,23.4,-.7),root); L=4.2
def strip(m,a,b,th,z,k=12):
    a,b=np.array(a,float),np.array(b,float); d=b-a; n=np.array((-d[1],d[0])); n=n/np.linalg.norm(n)*th/2
    for i in range(k):
        p,q=a+d*i/k,a+d*(i+1)/k
        fl.quad(m,(*(p-n),z),(*(q-n),z),(*(q+n),z),(*(p+n),z))
strip('teal',(0,.75),(L,.75),1.5,0,16)
for y in(.04,1.46): strip('gold',(0,y),(L,y),.09,.02); strip('gold',(0,y),(L,y),.09,-.02)
for z in(.03,-.03):
    W=[(.5,1.2),(.9,.3),(1.3,.95),(1.7,.3),(2.1,1.2)]
    for a,b in zip(W,W[1:]): strip('gold',a,b,.15,z,5)
fl.mo=[lambda v,f=f:(0,0,.45*v[0]/L*f(2.4*v[0])) for f in(math.sin,math.cos)]
# life
T=24; K=97; ts=np.linspace(0,T,K); anim=[]
def key(n,path,fn,group='Alive',times=ts): anim.append((group,n,path,times,np.array([fn(t) for t in times])))
def qy(a): return (0,math.sin(a/2),0,math.cos(a/2))
def qx(a): return (math.sin(a/2),0,0,math.cos(a/2))
def qz(a): return (0,0,math.sin(a/2),math.cos(a/2))
def person(name,col,f,laps):
    n=N(name,f(0)[0],root); n.box(col,0,.32,0,.3,.42,.22); n.cyl('skin',0,.76,0,.15,.25,8); n.cyl('dark',0,.98,0,.17,.1,8,.08)
    key(n,'translation',lambda t:f(t*laps/T)[0]); key(n,'rotation',lambda t:qy(f(t*laps/T)[1]))
    for i,x in enumerate((-.08,.08)):
        leg=N(name+'_leg%d'%i,(x,.34,0),n); leg.box('dark',0,-.34,0,.11,.34,.13)
        key(leg,'rotation',lambda t:qx(.6*math.sin(2*pi*t*1.5+i*pi)))
def loop(cx,cz,rx,rz,ph,d=1):
    def f(u):
        a=d*2*pi*u+ph; return (cx+rx*math.cos(a),.06,cz+rz*math.sin(a)), math.atan2(-d*rx*math.sin(a),d*rz*math.cos(a))
    return f
for i,col in enumerate(['red','blue','teal','white','red','blue']):
    person('Character_%d'%(i+1),col,loop((-6,6,0)[i%3],(10,11,12.5)[i%3],2+i*.3,1.5+i*.12,i*1.7,1 if i%2 else -1),1)
person('Character_Guard','dark',lambda u:((2.6*math.sin(2*pi*u),.06,7.9),pi/2 if math.cos(2*pi*u)>=0 else -pi/2),2)
cat=N('Cat',(-3,0,8),root); cat.box('cat',0,.16,0,.22,.2,.5); cat.box('cat',0,.28,.3,.24,.22,.2); cat.box('cat',0,.3,-.3,.07,.35,.07)
for x in(-.07,.07):
    cat.cyl('cat',x,.48,.3,.06,.1,4,0)
    for z in(-.18,.18): cat.box('dark',x,0,z,.07,.16,.07)
cf=loop(-4.5,8.4,1.8,.7,0); key(cat,'translation',lambda t:cf(t/T)[0]); key(cat,'rotation',lambda t:qy(cf(t/T)[1]))
for i in range(7):
    b=N('Bird_%d'%i,parent=root); f=loop(0,0,7+i,5+i*.5,i*.9)
    for sx in(-1,1):
        w=N('Bird_%d_wing%d'%(i,sx),parent=b); w.tri('white',(0,0,.15),(sx*.6,0,-.1),(0,0,-.15))
        key(w,'rotation',lambda t:qz(sx*.6*math.sin(2*pi*t*2+i)))
    key(b,'translation',lambda t:(f(t/T)[0][0],15+i*.7+math.sin(2*pi*t*3/T+i),f(t/T)[0][2])); key(b,'rotation',lambda t:qy(f(t/T)[1]))
for i,(x,z) in enumerate([(-13,9),(-10,12),(-7.5,8.5),(7.5,8.5),(10,12),(13,9),(-15,14),(15,14),(5,14),(-5,14)]):
    n=N('Tree_%d'%i,(x,0,z),root); n.cyl('wood',0,0,0,.18,1,6)
    for y,r in((.8,1),(1.5,.8),(2.2,.55)): n.cyl('leaf',0,y,0,r,1.1,8,0)
    key(n,'rotation',lambda t:qz(.04*math.sin(2*pi*t*4/T+i)))
for i in range(40):
    p=N('Petal_%d'%i,parent=root); p.tri('petal',(-.09,0,0),(0,0,.14),(.09,0,0))
    x,z,o=random.uniform(-13,13),random.uniform(6,14),random.random()
    u=lambda t,o=o:(t*3/T+o)%1
    key(p,'translation',lambda t:(x+math.sin(u(t)*9),5*(1-u(t)),z)); key(p,'rotation',lambda t:qx(u(t)*12))
    key(p,'scale',lambda t:[min(1,u(t)*10,(1-u(t))*10)]*3)
# one-shot open/raise clips
tt=np.linspace(0,2,21); ease=lambda t:(1-math.cos(pi*t/2))/2
for n in root.kids:
    if n.name.startswith('Gate'): key(n,'rotation',lambda t:qy((1.75 if n.name[-1]=='L' else -1.75)*ease(t)),'GateOpen',tt)
key(db,'rotation',lambda t:qx(-1.5*ease(t)),'DrawbridgeRaise',tt)
# ---- glb writer
B=bytearray(); views=[]; acc=[]
def add(a,typ):
    a=np.asarray(a,np.float32); views.append({'buffer':0,'byteOffset':len(B),'byteLength':a.nbytes}); B.extend(a.tobytes())
    r=a.reshape(len(a),-1) if typ!='SCALAR' else a.reshape(-1,1)
    acc.append({'bufferView':len(views)-1,'componentType':5126,'count':len(r),'type':typ,'min':r.min(0).tolist(),'max':r.max(0).tolist()}); return len(acc)-1
lin=lambda h:[(int(h[i:i+2],16)/255)**2.2 for i in(0,2,4)]
mats=[{'name':k,'doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':lin(v)+[1],'metallicFactor':.6 if k=='gold' else 0,'roughnessFactor':.45 if k in('gold','water') else .9},**({'emissiveFactor':lin(v)} if k=='glow' else {})} for k,v in C.items()]
nodes=[];meshes=[];idx={}
def flat(v):
    v=np.array(v,float).reshape(-1,3,3); n=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]); l=np.linalg.norm(n,axis=1); k=l>1e-7; v,n=v[k],n[k]/l[k,None]
    return v.reshape(-1,3),np.repeat(n,3,0)
def emit(n):
    i=len(nodes); d={'name':n.name,'translation':n.p.tolist()}; nodes.append(d); idx[n]=i
    if n.g:
        pr=[]
        for m,v in n.g.items():
            P,No=flat(v); q={'attributes':{'POSITION':add(P,'VEC3'),'NORMAL':add(No,'VEC3')},'material':M.index(m)}
            if n.mo: q['targets']=[{'POSITION':add([f(p) for p in P],'VEC3')} for f in n.mo]
            pr.append(q)
        d['mesh']=len(meshes); meshes.append({'name':n.name,'primitives':pr,**({'weights':[0,1]} if n.mo else {})})
    if n.kids: d['children']=[emit(k) for k in n.kids]
    return i
emit(root)
for v in views: v['target']=34962
key(fl,'weights',lambda t:(math.sin(2*pi*t*12/T),math.cos(2*pi*t*12/T)),times=np.linspace(0,T,193))
A={}
for g,n,path,times,vals in anim:
    a=A.setdefault(g,{'name':g,'samplers':[],'channels':[]})
    a['channels'].append({'sampler':len(a['samplers']),'target':{'node':idx[n],'path':path}})
    a['samplers'].append({'input':add(times,'SCALAR'),'output':add(vals.ravel() if path=='weights' else vals,'SCALAR' if path=='weights' else 'VEC%d'%vals.shape[1])})
J=json.dumps({'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':nodes,'meshes':meshes,'materials':mats,'accessors':acc,'bufferViews':views,'buffers':[{'byteLength':len(B)}],'animations':list(A.values())},separators=(',',':')).encode()
J+=b' '*(-len(J)%4)
open(OUT+'velumiratio-v2.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(J)+len(B))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(B),b'BIN\0')+B)
# ---- preview renders
def render(name,eye,at,fov,W=1600,H=1100):
    img=np.zeros((H,W,3))+np.linspace(0,1,H)[:,None,None]*(np.array((235,170,120))-(40,90,110))+(40,90,110); zb=np.full((H,W),1e9)
    f=np.subtract(at,eye); f=f/np.linalg.norm(f); r=np.cross(f,(0,1,0)); r/=np.linalg.norm(r); R=np.array((r,np.cross(r,f),f)); k=H/2/math.tan(math.radians(fov)/2)
    def walk(n,o):
        o=o+n.p
        for m,v in n.g.items():
            P,No=flat(v); P=P+o
            if n.name.startswith('Petal'): P=P+(random.uniform(-12,12),random.uniform(0,4),random.uniform(6,14))
            if n.name.startswith('Bird'): P=P+(random.uniform(-9,9),random.uniform(16,20),0)
            q=(P-eye)@R.T; X=W/2+k*q[:,0]/q[:,2]; Y=H/2-k*q[:,1]/q[:,2]
            col=np.array([int(C[m][i:i+2],16) for i in(0,2,4)],float)
            for i in range(0,len(P),3):
                x,y,z=X[i:i+3],Y[i:i+3],q[i:i+3,2]
                x0,x1,y0,y1=max(int(x.min()),0),min(int(x.max())+2,W),max(int(y.min()),0),min(int(y.max())+2,H)
                D=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
                if x0>=x1 or y0>=y1 or abs(D)<1e-6 or z.min()<.1: continue
                gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1))
                a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/D; b=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/D; c=1-a-b
                d=1/(a/z[0]+b/z[1]+c/z[2]+1e-12); ok=(a>=0)&(b>=0)&(c>=0)&(d<zb[y0:y1,x0:x1])
                nn=No[i] if No[i]@(eye-P[i])>0 else -No[i]
                li=np.array((.36,.46,.52))+np.array((1,.8,.55))*.8*max(0,nn@np.array((-.5,.6,.62)))
                zb[y0:y1,x0:x1][ok]=d[ok]; img[y0:y1,x0:x1][ok]=col*1.1 if m=='glow' else col*li
        for c in n.kids: walk(c,o)
    walk(root,np.zeros(3))
    Image.fromarray(img.clip(0,255).astype(np.uint8)).resize((W//2*1,H//2),Image.LANCZOS).save(OUT+name)
render('render_front_v2.png',np.array((0,11,50.)),(0,10.5,0),36)

