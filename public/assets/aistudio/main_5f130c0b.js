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
