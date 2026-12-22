// runtime: walking swing for the player copy. Models are made in assets/generator/g2.py
const moving=mode!='Orbit'&&Math.hypot(joy.x,joy.y)>.1;hero.traverse(m=>{const k=m.name.match(/_(leg|arm)([01])$/);if(k)m.rotation.x=moving?.6*Math.sin(clock.elapsedTime*9+((k[1]=='leg')==(k[2]=='0')?0:Math.PI)):0});
    
// hero = world.getObjectByName('Character_1').clone()
