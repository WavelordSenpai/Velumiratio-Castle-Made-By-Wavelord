# Grounds module v3 - code export for Gemini (lead integrator)
You may change anything here when the user asks. "Recommend keep" items are advice, not locks.

## Which file to use
- `play_grounds-v3.html`: MASTER and only runnable game. Embed by iframe (recommended).
- `src/`: readable excerpts cut from the master, by topic. They are NOT standalone modules; nothing loads them. Edit the master, or refactor them into modules and test.
- `src/config.json`: a copy of the values for reference. The game does not read it.
- `assets/grounds-v3.glb` / `.gltf`: scenery and animations only, no gameplay. Same model as v2. The .gltf is readable JSON; vertex data is base64.
- `assets/generator/`: Python that builds the model (c2.py helpers, g2.py grounds). Paths are from the build machine; adjust before running (needs numpy, pillow, data from c2.py).

## File sizes (bytes)
- assets/generator/c2.py: 13061
- assets/generator/g2.py: 7211
- assets/grounds-v3.glb: 985176
- assets/grounds-v3.gltf: 1343536
- play_grounds-v3.html: 1328684
- src/characters.js: 366
- src/config.json: 961
- src/controls.js: 3873
- src/main.js: 3795
- src/portal.js: 1046
- src/quests.js: 3927
- src/scene.js: 920
- src/style.css: 1110

## Suggested folder (change if the user wants)
`/grounds/play_grounds-v3.html`, `/grounds/grounds-v3.glb`

## GLB status
A custom check finds 0 problems. The official glTF Validator has NOT been run. A 1341-error count was seen and fixed on the first castle model (velumiratio.glb). If a viewer still reports errors on grounds-v3.glb, use the .html iframe only.

## Intent and recommendations (keep unless the user says otherwise)
- Scene: outdoor adventure, separate from the cosy indoor app. Root `Castle_Grounds_Claude`, clips prefixed `G_` (G_Alive, G_FlagWave loop; G_Drawbridge, G_GateOpen once).
- Characters: rounded, arm and leg swing, so the courtyard feels alive.
- Quests: bridge, 5 pens, 6 lanterns, guard. The guard opens the gate so crossing pays off.
- Coins: in memory only, `window.GroundsCoins` and event `grounds:coins`. Cooldowns stop tap farming.
- Controls: joystick, Move, drag look, pinch zoom (Orbit), Orbit/Walk/First-person, Drawbridge, Gate, sky (Dusk/Night/Day), Enter Castle, Back to App. WASD also works.
- Portal: buttons show "Coming Soon" and post `{portal:'Castle'}` or `{portal:'App'}`.
- v3: first-person keeps 1.2 m from lanterns, benches, trees, fountain, people and castle wall; 0.45 m from hedges (1.2 m cannot fit a 1.4 m path). Walk mode is unchanged.
- Untested on a phone. No save, no sound, FPS not measured.

## Exact values
```json
{
  "pens_xz": [
    [
      -5.6,
      15.5
    ],
    [
      -2.8,
      9.9
    ],
    [
      -2.8,
      21.1
    ],
    [
      2.8,
      23.9
    ],
    [
      -8.4,
      23.9
    ]
  ],
  "lanterns_xz": [
    [
      -2.2,
      -8
    ],
    [
      2.2,
      -8
    ],
    [
      -6.5,
      0
    ],
    [
      6.5,
      0
    ],
    [
      -3,
      3.6
    ],
    [
      3,
      3.6
    ]
  ],
  "coins": {
    "pen": 10,
    "lantern": 5,
    "bridge": 25,
    "guard": 25,
    "all_quests": 100,
    "flag": 10,
    "fountain": 5,
    "cooldown_s": 20
  },
  "quest_order": [
    "Lower the drawbridge",
    "Gold pens 5",
    "Lanterns 6",
    "Meet the guard (needs bridge)"
  ],
  "colors_hex": {
    "stone": "8d8a86",
    "stone2": "a7a199",
    "roof": "33394a",
    "gold": "d9a93c",
    "water": "2f8f93",
    "flag": "2aa7a0",
    "hedge": "3f6b45"
  },
  "first_person_clearance_m": {
    "open": 1.2,
    "maze": 0.45
  }
}
```

## HTML
```html
<div id="q" class="p"></div><div id="coins" class="p">🪙 0</div><div id="msg" class="p" hidden></div>
<div id="load" class="p" style="left:8px;right:8px;top:45%;text-align:center">Loading the grounds…</div>
<script>const fail=t=>{const l=document.getElementById("load");if(l){l.hidden=false;l.textContent="Problem: "+t}};onerror=m=>fail(m);setTimeout(()=>{if(!window.ready)fail("3D did not start. Open this file in Chrome with internet on.")},12000)</script>
<div id="joy"><div id="nub"></div></div>
<div id="bar"><button id="fwd">▲ Move</button><button id="gb">Gate</button><button id="bb">Drawbridge</button><button id="sky">Dusk</button><button data-m="Orbit">Orbit</button><button data-m="Walk">Walk</button><button data-m="First">First-person</button><button data-p="Castle">Enter Castle</button><button data-p="App">Back to App</button></div>


```

## CSS (src/style.css)
```css
body{margin:0;overflow:hidden;background:#4d7580;font:14px Georgia,serif;color:#ffe2a6;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.pop{position:fixed;right:20px;top:52px;font-size:24px;color:#ffd34d;pointer-events:none;animation:up .9s forwards}@keyframes up{to{transform:translateY(40px);opacity:0}}
.p{position:fixed;background:#16333bdd;border:1px solid #d9a93c;border-radius:8px;padding:8px 10px}
button{font:inherit;color:#ffe2a6;background:#1d3f49;border:1px solid #d9a93c;border-radius:6px;padding:9px}
#q{left:8px;top:8px;line-height:1.5}#coins{right:8px;top:8px;font-size:18px}#bar{position:fixed;left:138px;right:6px;bottom:8px;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:5px;font-size:12px}
#joy{position:fixed;left:16px;bottom:24px;width:110px;height:110px;border-radius:50%;background:#16333b88;border:2px solid #d9a93c;touch-action:none}
#nub{position:absolute;left:33px;top:33px;width:44px;height:44px;border-radius:50%;background:#d9a93c;pointer-events:none}
#msg{left:50%;top:38%;transform:translateX(-50%);width:70%;text-align:center}
```

## JS - Imports and startup (src/main.js)
```js
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const DATA={"grid": [[1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1], [1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], [1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1], [1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1], [1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1], [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1], [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]], "pens": [[-5.6, 15.5], [-2.8, 9.9], [-2.8, 21.1], [2.8, 23.9], [-8.4, 23.9]], "lan": [[-2.2, -8], [2.2, -8], [-6.5, 0], [6.5, 0], [-3, 3.6], [3, 3.6]], "trees": [[-8, -7], [-12, -3], [-9, 2], [-14, 4], [-13, 10], [-14, 16], [-13, 22], [-15, -8], [-10, 29], [-4, 29], [8, -7], [12, -3], [9, 2], [14, 4], [13, 10], [14, 16], [13, 22], [15, -8], [10, 29], [4, 29]]}, V=THREE.Vector3, $=s=>document.querySelector(s);
let mode='Walk',yaw=Math.PI,pitch=-.15,mixer,world,hero,coins=0,down=false,open=false,met=false,won=false,bridged=false,flagAt=-99,fountAt=-99,treeAt=-99;
const pos=new V(0,0,-8),joy={x:0,y:0},acts={},pens=new Set(),lit=new Set(),fx=[],clock=new THREE.Clock(),ray=new THREE.Raycaster();
const bytes=Uint8Array.from(atob($('#glb').textContent.trim()),c=>c.charCodeAt(0));
new GLTFLoader().parse(bytes.buffer,'',g=>{
  scene.add(g.scene);world=g.scene.getObjectByName('Castle_Grounds_Claude');mixer=new THREE.AnimationMixer(g.scene);
  g.animations.forEach(c=>acts[c.name]=mixer.clipAction(c));acts.G_Alive.play();acts.G_FlagWave.play();
  acts.G_Drawbridge.play().paused=true;
  hero=world.getObjectByName('Character_1').clone();scene.add(hero);window.ready=1;$('#load').hidden=true;
  say('Welcome! Tap things. Lower the drawbridge, search the maze, light the lanterns.',6)},e=>fail('model did not load. '+e.message));
oncontextmenu=e=>e.preventDefault();
function frame(){
  const dt=Math.min(clock.getDelta(),.05);mixer?.update(dt);
  if(hero){
    if(mode!='Orbit'&&Math.hypot(joy.x,joy.y)>.1){const s=Math.sin(yaw),c=Math.cos(yaw),dx=(s*joy.y+c*joy.x)*3.5*dt,dz=(c*joy.y-s*joy.x)*3.5*dt;
      if(free(pos.x+dx,pos.z)&&roomy(pos.x+dx,pos.z))pos.x+=dx;if(free(pos.x,pos.z+dz)&&roomy(pos.x,pos.z+dz))pos.z+=dz;hero.rotation.y=Math.atan2(dx,dz)}
    hero.position.set(pos.x,.05,pos.z);
    DATA.pens.forEach((p,i)=>{if(at(...p)<.8)collect(i)});
    const guard=world.getObjectByName('Character_Guard');if(at(guard.position.x,guard.position.z)<1.8)meet();
    const moving=mode!='Orbit'&&Math.hypot(joy.x,joy.y)>.1;hero.traverse(m=>{const k=m.name.match(/_(leg|arm)([01])$/);if(k)m.rotation.x=moving?.6*Math.sin(clock.elapsedTime*9+((k[1]=='leg')==(k[2]=='0')?0:Math.PI)):0});
    if(mode!='Orbit'){cam.rotation.set(pitch-(mode=='Walk'?.3:0),yaw,0,'YXZ');cam.position.set(pos.x,1,pos.z);
      if(mode=='Walk')cam.position.add(new V(Math.sin(yaw)*3.2,1.8,Math.cos(yaw)*3.2))}else orbit.update();
  }
  for(let i=fx.length-1;i>=0;i--){const f=fx[i],a=f.o.geometry.attributes.position;f.t-=dt;
    f.v.forEach((v,j)=>{v.y-=f.g*dt;a.setXYZ(j,a.getX(j)+v.x*dt,a.getY(j)+v.y*dt,a.getZ(j)+v.z*dt)});a.needsUpdate=true;
    if(f.t<0){scene.remove(f.o);f.o.geometry.dispose();f.o.material.dispose();fx.splice(i,1)}}
  quests();R.render(scene,cam)}
onresize=()=>{R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};onresize();R.setAnimationLoop(frame);

```

## JS - Scene Setup and sky (src/scene.js)
```js
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));document.body.prepend(R.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x4d7580);scene.fog=new THREE.Fog(0x4d7580,35,90);
const cam=new THREE.PerspectiveCamera(65,1,.05,200);
const sun=new THREE.DirectionalLight(0xffc98a,2.2);sun.position.set(-15,25,18);const hemi=new THREE.HemisphereLight(0x8fe0dc,0x4a3a30,1.5);scene.add(sun,hemi);
const orbit=new OrbitControls(cam,R.domElement);orbit.enabled=false;orbit.maxPolarAngle=1.5;
const skies=[['Dusk',0x4d7580,0xffc98a,2.2,1.5],['Night',0x0d1830,0x8aa8ff,.6,.55],['Day',0x9fd4e8,0xfff4e0,2.8,2]];let sky=0;
$('#gb').onclick=gate;$('#bb').onclick=bridge;
$('#sky').onclick=()=>{const k=skies[sky=(sky+1)%3];scene.background.set(k[1]);scene.fog.color.set(k[1]);sun.color.set(k[2]);sun.intensity=k[3];hemi.intensity=k[4];$('#sky').textContent=k[0]};

```

## JS - Characters (src/characters.js)
```js
// runtime: walking swing for the player copy. Models are made in assets/generator/g2.py
const moving=mode!='Orbit'&&Math.hypot(joy.x,joy.y)>.1;hero.traverse(m=>{const k=m.name.match(/_(leg|arm)([01])$/);if(k)m.rotation.x=moving?.6*Math.sin(clock.elapsedTime*9+((k[1]=='leg')==(k[2]=='0')?0:Math.PI)):0});
    
// hero = world.getObjectByName('Character_1').clone()

```

## JS - Quests and Coins (src/quests.js)
```js
function say(t,s=2.5){const m=$('#msg');m.textContent=t;m.hidden=false;clearTimeout(say.t);say.t=setTimeout(()=>m.hidden=true,s*1000)}
function pay(n){coins+=n;const p=document.createElement('div');p.className='pop';p.textContent='+'+n;document.body.append(p);setTimeout(()=>p.remove(),900);$('#coins').textContent='🪙 '+coins;window.GroundsCoins=coins;dispatchEvent(new CustomEvent('grounds:coins',{detail:coins}))}
function quests(){const row=(ok,t)=>(ok?'✅ ':'⬜ ')+t;
  let near=99;DATA.pens.forEach((p,i)=>{if(!pens.has(i))near=Math.min(near,Math.hypot(p[0]-pos.x,p[1]-pos.z))});
  $('#q').innerHTML=[row(bridged,'Lower the drawbridge'),row(pens.size==5,`Gold pens ${pens.size}/5`+(near<99?` · ${near|0} m`:'')),row(lit.size==6,`Lanterns ${lit.size}/6`),row(met,'Meet the guard')].join('<br>');
  if(!won&&bridged&&met&&pens.size==5&&lit.size==6){won=true;pay(100);burst(new V(pos.x,2,pos.z),[0xffd700,0x2aa7a0,0xff6b81],200);say(`All quests done in ${clock.elapsedTime|0} s! +100`,6)}}
function burst(at,cols,n=60,g=6,life=2){const p=new Float32Array(n*3),c=new Float32Array(n*3),v=[],k=new THREE.Color();
  for(let i=0;i<n;i++){at.toArray(p,i*3);k.set(cols[i%cols.length]).toArray(c,i*3);v.push(new V(Math.random()-.5,Math.random(),Math.random()-.5).multiplyScalar(g?5:1.2))}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setAttribute('color',new THREE.BufferAttribute(c,3));
  const o=new THREE.Points(geo,new THREE.PointsMaterial({size:.13,vertexColors:true}));o.frustumCulled=false;scene.add(o);fx.push({o,v,g,t:life})}
function run(name,f){const a=acts[name];a.reset();a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;a.timeScale=f?1:-1;a.time=f?0:a.getClip().duration;a.play()}
function bridge(){if(!hero)return;if(at(0,-10)>7)return say('Walk closer to the moat');if(down&&pos.z<-9.5&&pos.z>-13.5)return say('Step off the bridge first');
  down=!down;run('G_Drawbridge',down);if(down&&!bridged){bridged=true;pay(25);say('The drawbridge is down. Find the guard.')}}
function gate(){if(!met)return say('The guard holds the key. Meet him first.');if(open&&pos.z<-14.2)return say('Step out of the doorway first');open=!open;run('G_GateOpen',open)}
function collect(i){if(pens.has(i))return;pens.add(i);world.getObjectByName('Pen_'+i).visible=false;pay(10);burst(new V(DATA.pens[i][0],1,DATA.pens[i][1]),[0xffd700],50);say(`Gold pen ${pens.size}/5`)}
function meet(){if(met||!down)return;met=open=true;run('G_GateOpen',true);pay(25);say('Guard: welcome! I will open the gate. Peek inside.',5)}
function tap(o){let n=o;while(n.parent&&n.parent!==world)n=n.parent;const name=n.name,i=+name.split('_')[1],w=n.getWorldPosition(new V()),now=clock.elapsedTime;
  if(mode=='Orbit')return say('Switch to Walk and get close');
  if(name=='Drawbridge'){bridge()}
  else if(name.startsWith('Gate'))gate();
  else if(name.startsWith('Lantern')){if(lit.has(i))return burst(w.setY(1.5),[0xccff66],40,0,5);if(at(w.x,w.z)>4)return say('Too far to light it');lit.add(i);pay(5);
    n.traverse(m=>{if(m.isMesh&&m.material.name=='lamp'){m.material=m.material.clone();m.material.emissive.set(0xffb43c)}});
    const l=new THREE.PointLight(0xffa544,6,8);l.position.set(w.x,1.8,w.z);scene.add(l);burst(w.setY(1.5),[0xccff66,0xfff2a0],40,0,5)}
  else if(name=='Flag'&&now-flagAt>20){flagAt=now;pay(10);burst(new V(4,9,-15),[0xffd700,0x2aa7a0,0xff6b81,0xffffff],180)}
  else if(name=='Fountain'&&now-fountAt>20){fountAt=now;pay(5);burst(new V(0,2,-3),[0xffd700],70)}
  else if(name.startsWith('Tree')&&now-treeAt>1){treeAt=now;burst(w.setY(2.5),[0xf4a9c0,0xffd1dc],70,2)}
  else if(name.startsWith('Pen')){if(at(...DATA.pens[i])<4)collect(i);else say('Get closer to the pen')}
  else if(name=='Character_Guard'){if(met)say('Guard: enjoy the grounds!');else if(!down)say('Guard: lower the bridge first!');else if(at(w.x,w.z)<6)meet();else say('Guard: come closer, traveller.')}}

```

## JS - Controls (src/controls.js)
```js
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

```

## JS - Portal PostMessage and Coins (src/portal.js)
```js
// PARENT APP side (not part of the game file)
function openGrounds(onReturn) {
  const f = document.createElement('iframe');
  f.src = 'play_grounds-v3.html';
  f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9999';
  document.body.appendChild(f);
  function listen(e) {
    if (e.source !== f.contentWindow || !e.data?.portal) return;
    const coins = f.contentWindow.GroundsCoins || 0;
    removeEventListener('message', listen);
    f.remove();
    onReturn(e.data.portal, coins);   // 'Castle' or 'App'
  }
  addEventListener('message', listen);
}
// GAME side
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{parent.postMessage({portal:b.dataset.p},'*');say('Portal to Gemini Castle App - Coming Soon')});
function pay(n){coins+=n;const p=document.createElement('div');p.className='pop';p.textContent='+'+n;document.body.append(p);setTimeout(()=>p.remove(),900);$('#coins').textContent='🪙 '+coins;window.GroundsCoins=coins;dispatchEvent(new CustomEvent('grounds:coins',{detail:coins}))}

```
