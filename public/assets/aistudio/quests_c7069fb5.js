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
