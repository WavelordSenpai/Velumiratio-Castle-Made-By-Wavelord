const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));document.body.prepend(R.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x4d7580);scene.fog=new THREE.Fog(0x4d7580,35,90);
const cam=new THREE.PerspectiveCamera(65,1,.05,200);
const sun=new THREE.DirectionalLight(0xffc98a,2.2);sun.position.set(-15,25,18);const hemi=new THREE.HemisphereLight(0x8fe0dc,0x4a3a30,1.5);scene.add(sun,hemi);
const orbit=new OrbitControls(cam,R.domElement);orbit.enabled=false;orbit.maxPolarAngle=1.5;
const skies=[['Dusk',0x4d7580,0xffc98a,2.2,1.5],['Night',0x0d1830,0x8aa8ff,.6,.55],['Day',0x9fd4e8,0xfff4e0,2.8,2]];let sky=0;
$('#gb').onclick=gate;$('#bb').onclick=bridge;
$('#sky').onclick=()=>{const k=skies[sky=(sky+1)%3];scene.background.set(k[1]);scene.fog.color.set(k[1]);sun.color.set(k[2]);sun.intensity=k[3];hemi.intensity=k[4];$('#sky').textContent=k[0]};
