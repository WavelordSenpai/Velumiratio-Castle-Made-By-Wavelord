const fw=$('#fwd');fw.onpointerdown=()=>joy.y=-1;fw.onpointerup=fw.onpointercancel=fw.onpointerleave=()=>joy.y=0;
const keys={},kj=()=>{joy.x=(keys.KeyD?1:0)-(keys.KeyA?1:0);joy.y=(keys.KeyS?1:0)-(keys.KeyW?1:0)};
onkeydown=e=>{keys[e.code]=1;kj()};onkeyup=e=>{keys[e.code]=0;kj()};
const at=(x,z)=>Math.hypot(pos.x-x,pos.z-z);
function blocked(x,z){
  if(Math.abs(x)>16||z>30||z<-16)return true;
  if(z<-10&&z>-13&&!(down&&Math.abs(x)<1.3))return true;
  if(z<-14.9&&!(open&&Math.abs(x)<1.2))return true;
  const c=Math.floor((x+10.5)/1.4),r=Math.floor((z-5)/1.4);if(DATA.grid[r]?.[c])return true;
  if(Math.hypot(x,z+3)<2)return true;
  return DATA.trees.some(t=>Math.hypot(x-t[0],z-t[1])<.5)||DATA.lan.some(t=>Math.hypot(x-t[0],z-t[1])<.2)}
const free=(x,z)=>![[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]].some(([a,b])=>blocked(x+a,z+b));
// v3 first-person clearance (metres). Maze paths are 1.4 wide, so maze walls use less.
const CLEAR=1.2, MAZE_CLEAR=.45;
function gaps(x,z){const g=[],circ=(cx,cz,r,c=CLEAR)=>g.push(Math.hypot(x-cx,z-cz)-r-c),
  box=(cx,cz,hx,hz,c)=>g.push(Math.hypot(Math.max(Math.abs(x-cx)-hx,0),Math.max(Math.abs(z-cz)-hz,0))-c);
  DATA.grid.forEach((row,r)=>row.forEach((w,c)=>{if(w)box(-10.5+(c+.5)*1.4,5+(r+.5)*1.4,.7,.7,MAZE_CLEAR)}));
  DATA.lan.forEach(t=>circ(t[0],t[1],0));DATA.trees.forEach(t=>circ(t[0],t[1],0));circ(0,-3,1.8);
  box(-5.18,-3,.55,1.1,CLEAR);box(5.18,-3,.55,1.1,CLEAR);[-3,3].forEach(t=>circ(t,-15.6,1.3));
  g.push(open&&Math.abs(x)<1.2?1:z+15.2-CLEAR);
  for(const n of ['1','2','3','4','5','6','Guard']){const o=world?.getObjectByName('Character_'+n);if(o)circ(o.position.x,o.position.z,0)}
  return g}
// a step is refused only if it takes you further inside a clearance, so you never get stuck
function roomy(x,z){if(mode!='First')return true;const was=gaps(pos.x,pos.z);return gaps(x,z).every((v,i)=>v>=0||v>=was[i]-1e-6)}
function setMode(m){mode=m;orbit.enabled=m=='Orbit';$('#joy').hidden=m=='Orbit';if(hero)hero.visible=m=='Walk';
  if(m=='Orbit'){cam.position.set(18,22,26);orbit.target.set(0,1,4)}}
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
const J=$('#joy');let jid=null;
function stick(e){const r=J.getBoundingClientRect();let x=(e.clientX-r.left-55)/45,y=(e.clientY-r.top-55)/45;const l=Math.max(1,Math.hypot(x,y));joy.x=x/l;joy.y=y/l;$('#nub').style.transform=`translate(${joy.x*33}px,${joy.y*33}px)`}
J.onpointerdown=e=>{jid=e.pointerId;J.setPointerCapture(jid);stick(e)};J.onpointermove=e=>{if(e.pointerId===jid)stick(e)};
J.onpointerup=J.onpointercancel=()=>{jid=null;joy.x=joy.y=0;$('#nub').style.transform=''};
const look={},el=R.domElement;
el.addEventListener('pointerdown',e=>look[e.pointerId]={x:e.clientX,y:e.clientY,d:0});
el.addEventListener('pointermove',e=>{const l=look[e.pointerId];if(!l)return;const dx=e.clientX-l.x,dy=e.clientY-l.y;l.x=e.clientX;l.y=e.clientY;l.d+=Math.abs(dx)+Math.abs(dy);
  if(mode!='Orbit'){yaw+=dx*.006;pitch=Math.max(-1,Math.min(.9,pitch+dy*.004))}});
el.addEventListener('pointerup',e=>{const l=look[e.pointerId];delete look[e.pointerId];if(!l||l.d>20||!world)return;
  if(mode!='Orbit'){let best,bd=55;for(const [n,c] of [['Pen_',pens],['Lantern_',lit]])for(let i=0;i<(n=='Pen_'?5:6);i++){if(c.has(i))continue;
    const o=world.getObjectByName(n+i),w=o.getWorldPosition(new V());if(at(w.x,w.z)>3.5)continue;w.y+=n=='Pen_'?0:1.5;w.project(cam);
    const d=Math.hypot((w.x+1)/2*innerWidth-e.clientX,(1-w.y)/2*innerHeight-e.clientY);if(w.z<1&&d<bd){bd=d;best=o}}
    if(best)return tap(best)}
  ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);
  const h=ray.intersectObject(world,true).find(h=>{let n=h.object;while(n.parent&&n.parent!==world)n=n.parent;return n.visible&&!/^(Petal|Bird)/.test(n.name)});if(h)tap(h.object)});
el.addEventListener('pointercancel',e=>delete look[e.pointerId]);
