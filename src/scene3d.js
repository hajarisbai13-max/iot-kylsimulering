import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';

const canvas = document.querySelector('#cold-room');
if (!canvas) throw new Error('Missing 3D scene canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#10191b');
scene.fog = new THREE.Fog('#10191b', 15, 29);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
camera.position.set(11.5, 8.2, 14.2);
const controls = new OrbitControls(camera, canvas);
controls.target.set(1.35, 1.6, .1);
controls.enableDamping = true; controls.dampingFactor = .065;
controls.minDistance = 6.1; controls.maxDistance = 19;
controls.minPolarAngle = .18; controls.maxPolarAngle = Math.PI * .49;
controls.autoRotate = false;

scene.add(new THREE.HemisphereLight('#d4edff', '#25302c', 2.25));
const keyLight = new THREE.DirectionalLight('#fff1d8', 3.2); keyLight.position.set(-5, 10, 7); keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048); keyLight.shadow.camera.left = -10; keyLight.shadow.camera.right = 10; keyLight.shadow.camera.top = 10; keyLight.shadow.camera.bottom = -10; scene.add(keyLight);
const fillLight = new THREE.DirectionalLight('#91b9c9', 1.45); fillLight.position.set(7, 5, -6); scene.add(fillLight);

const mat = (color, roughness=.72, metalness=0, extra={}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const m = {
  floor: mat('#74817b',.86), concrete: mat('#c4cec8',.8), seam: mat('#89968f'), steel: mat('#758b8e',.38,.68), darkSteel: mat('#34464a',.42,.58), white: mat('#dce5df',.58,.15), trim: mat('#a8b7b2',.4,.42), blue: mat('#3c9fc1',.3,.28,{emissive:'#0b2b35',emissiveIntensity:.3}), wire: mat('#278bb1',.42,.25,{emissive:'#09617d',emissiveIntensity:.5}), warm: mat('#ec8b47',.3,.2,{emissive:'#7a310b',emissiveIntensity:.32}), green: mat('#5c9b73',.82), crate: mat('#879c86',.84), produce: mat('#d08745',.65), produce2: mat('#7e9c55',.68), red: mat('#a95243',.65), label: mat('#e9e4ca',.8), rubber: mat('#26302e',.92), glass: new THREE.MeshStandardMaterial({color:'#8bc5cd',roughness:.18,metalness:.1,transparent:true,opacity:.22}), panel: mat('#152326',.42,.4), led: mat('#62e0ab',.26,.15,{emissive:'#27c980',emissiveIntensity:2})
};
const sceneRoot = new THREE.Group(); scene.add(sceneRoot);
const architectureLayer=new THREE.Group();scene.add(architectureLayer);const routeLinks=[];let currentMode='architecture',routeState=null;
const clickable=[]; const components={};
function box(parent, name, size, pos, material, options={}) { const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material); mesh.name=name; mesh.position.set(...pos); mesh.castShadow=options.cast!==false; mesh.receiveShadow=true; parent.add(mesh); return mesh; }
function cyl(parent,name,r1,r2,len,pos,material,axis='y',segments=20){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,len,segments),material);mesh.name=name;mesh.position.set(...pos);if(axis==='x')mesh.rotation.z=Math.PI/2;if(axis==='z')mesh.rotation.x=Math.PI/2;mesh.castShadow=true;parent.add(mesh);return mesh;}
function tube(parent,name,points,radius,material){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(20,points.length*8),radius,8,false),material);mesh.name=name;mesh.castShadow=true;parent.add(mesh);return mesh;}
function component(id, title, icon, description, location, role, position, build){const group=new THREE.Group();group.name=id;group.position.set(...position);group.userData={id,title,icon,description,location,role};sceneRoot.add(group);build(group);components[id]=group;clickable.push(group);return group;}
// Store room floor, insulated wall sections, trims and a readable open-front cutaway.
box(sceneRoot,'Raised insulated floor',[6.5,.28,5.6],[0,-.17,0],m.floor);
for(let x=-3.05;x<=3.05;x+=.5)box(sceneRoot,'Floor anti-slip seam',[.012,.004,5.3],[x,-.022,0],m.seam,{cast:false});
for(let z=-2.55;z<=2.55;z+=.5)box(sceneRoot,'Floor anti-slip seam',[6.1,.004,.012],[0,-.021,z],m.seam,{cast:false});
// Rear insulated wall is tiled in panel modules with recessed joints.
box(sceneRoot,'Rear insulated panel',[6.25,4.2,.22],[0,2.0,-2.67],m.white);
for(let x=-2.65;x<=2.66;x+=1.32)box(sceneRoot,'Rear panel joint',[.018,4.05,.012],[x,2,-2.548],m.trim,{cast:false});
box(sceneRoot,'Left insulated wall',[.22,4.2,5.25],[-3.13,2,.02],m.white);
box(sceneRoot,'Right half wall cutaway',[.22,2.8,4.1],[3.13,1.38,-.55],m.white);
// Steel corner guards and floor cove trim.
for(const x of [-3.02,3.02]){box(sceneRoot,'Corner guard',[.07,3.92,.07],[x,1.94,-2.53],m.steel);box(sceneRoot,'Wall base trim',[.03,.12,4.85],[x<0?-3:3,.08,-.05],m.trim);}
box(sceneRoot,'Back base cove',[5.95,.12,.08],[0,.08,-2.51],m.trim);
// Door opening, insulated sliding door on the left outside edge, handle and gasket.
box(sceneRoot,'Door frame',[.16,3.8,.18],[-2.65,1.9,2.69],m.steel);
box(sceneRoot,'Door header',[1.18,.16,.18],[-2.02,3.72,2.69],m.steel);
const door=box(sceneRoot,'Insulated sliding cold-room door',[1.06,3.52,.16],[-1.95,1.83,2.73],m.white);
box(sceneRoot,'Door window',[.44,.65,.025],[-2,2.52,2.638],m.glass);
box(sceneRoot,'Door kick plate',[.76,.38,.025],[-2,0.42,2.638],m.steel);
box(sceneRoot,'Door handle',[.06,.5,.08],[-1.48,1.7,2.60],m.darkSteel);
for(const y of [.22,3.58])box(sceneRoot,'Door gasket',[1.1,.035,.04],[-1.96,y,2.59],m.rubber);
// Ceiling rails and cool-white sealed luminaires.
for(const z of [-2.25,2.18])box(sceneRoot,'Ceiling suspension rail',[5.9,.05,.06],[0,4.16,z],m.steel);
for(const x of [-1.6,1.45]){box(sceneRoot,'Sealed LED ceiling luminaire',[.2,.09,2.8],[x,4.04,-.15],mat('#eff8ef',.22,.1,{emissive:'#b7d9c6',emissiveIntensity:1.35}));}
// Evaporator unit: insulated casing, grille, three axial fans, coil fins and frost pipe.
component('evaporator','Förångare','❄','Förångaren tar upp värme från luften. Köldmediet kokar i batteriet och fläktarna för den avkylda luften tillbaka genom kylrummet.','Övre bakvägg','Kyla och luftcirkulation',[0,3.22,-2.05],g=>{
  box(g,'Evaporator casing',[2.55,.66,.82],[0,0,0],m.white);
  box(g,'Air outlet',[2.32,.08,.54],[0,-.27,.25],m.darkSteel);
  box(g,'Coil core',[1.8,.38,.14],[0,-.02,.45],m.steel);
  for(let x=-.82;x<=.83;x+=.09)box(g,'Evaporator coil fin',[.018,.33,.15],[x,-.02,.55],m.trim,{cast:false});
  const fans=[];
  for(const x of [-.78,0,.78]){const fan=new THREE.Group();fan.position.set(x,.04,-.47);g.add(fan);cyl(fan,'Axial fan motor',.12,.12,.22,[0,0,0],m.darkSteel,'z');for(let i=0;i<5;i++){const blade=box(fan,'Fan blade',[.06,.46,.035],[0,.24,.04],m.white);blade.rotation.z=i*Math.PI*2/5;fan.add(blade);}cyl(fan,'Fan hub',.12,.12,.08,[0,0,.1],m.steel,'z');fans.push(fan);}
  g.userData.fans=fans;
});
// Temperature probe and humidity sensor: wall-mounted, display face and blue beacon.
component('sensor','Temperaturgivare','◉','Givaren mäter lufttemperaturen nära varorna och skickar mätvärdet till styrenheten. Om mätningen är felaktig kan kylningen styras mot fel temperatur.','Bakre vägg · T-01','Mäter och rapporterar',[2.35,2.25,-2.42],g=>{
  box(g,'Sensor bracket',[.22,.16,.13],[0,-.08,0],m.darkSteel);
  box(g,'Sensor housing',[.28,.42,.18],[0,.17,.1],m.white);
  box(g,'Sensor display',[.2,.12,.018],[0,.22,.2],m.panel);
  box(g,'Sensor display value',[.1,.025,.02],[0,.22,.216],m.led);
  cyl(g,'Sensor intake',.055,.055,.03,[0,-.03,.21],m.blue,'z',12);
});
component('sensor_return','Returluftgivare','◉','Returluftgivaren mäter luften när den kommer tillbaka från kylrummet till förångaren. Jämförelsen med tilluft visar om kyleffekten räcker.','Vid förångarens luftintag · T-02','Kontrollmätning',[1.4,2.8,-1.48],g=>{
  cyl(g,'Return air sensor',.1,.1,.18,[0,0,0],m.white,'z');cyl(g,'Sensor tip',.045,.045,.04,[0,0,.11],m.blue,'z',12);
});
// Shelving, crates, pallets and varied produce create scale and a believable store cold room.
function makeCrate(parent,x,y,z,color,seed){const crate=new THREE.Group();crate.position.set(x,y,z);parent.add(crate);box(crate,'Ventilated produce crate',[.72,.42,.58],[0,0,0],color);for(let yy=-.12;yy<=.12;yy+=.12){box(crate,'Crate ventilation slot',[.4,.035,.012],[0,yy,.296],m.darkSteel,{cast:false});}box(crate,'Crate label',[.18,.11,.016],[.2,.03,.31],m.label,{cast:false});for(let i=0;i<5;i++)for(let j=0;j<3;j++){const fruit=new THREE.Mesh(new THREE.SphereGeometry(.085,12,10),[m.produce,m.produce2,m.red][(i+j+seed)%3]);fruit.position.set(-.26+i*.13,.19+(j%2)*.018,-.19+j*.16);fruit.castShadow=true;crate.add(fruit);}}
for(const z of [-1.85,-.55,.75]){
  for(const x of [-2.45,-1.55,1.52,2.42]){box(sceneRoot,'Pallet runner',[.08,.12,.56],[x,.08,z],m.rubber);}
  for(const y of [.18,1.05,1.92])for(const x of [-2.25,-1.45,1.45,2.25])makeCrate(sceneRoot,x,y,z,m.crate,Math.round((x+3)*5+y*3+z*2));
}
// Rack uprights and shelf rails at the room sides.
for(const x of [-2.92,2.92]){for(const z of [-2.1,-.7,.7,1.9]){box(sceneRoot,'Rack upright',[.07,3.0,.07],[x,1.56,z],m.steel);for(let y=.4;y<3.1;y+=.25)box(sceneRoot,'Rack upright perforation',[.075,.035,.075],[x,y,z+.04],m.darkSteel,{cast:false});}for(const y of [.62,1.48,2.34])for(const z of [-1.4,.3,1.6])box(sceneRoot,'Rack shelf',[.13,.08,1.3],[x<0?-2.76:2.76,y,z],m.steel);}
// Drain pan, insulated suction/liquid lines, and ceiling pipe run.
box(sceneRoot,'Condensate drain pan',[2.25,.07,.64],[0,2.72,-1.83],m.steel);
tube(sceneRoot,'Insulated refrigerant suction line',[[1.18,3.2,-2],[1.18,3.85,-2.5],[1.18,4.28,-2.78],[2.5,4.28,-2.78],[3.3,4.28,-2.35]],.07,m.darkSteel);
tube(sceneRoot,'Liquid refrigerant line',[[1.32,3.2,-2],[1.45,3.8,-2.48],[1.45,4.18,-2.7],[2.58,4.18,-2.7],[3.3,4.18,-2.32]],.035,m.copper||mat('#bd7950',.32,.65));
// Remote controller mounted on the cutaway outer wall, visible to the student.
component('controller','Styrenhet','▣','Styrenheten tar emot givarnas värden, jämför dem med temperaturmålet och styr kompressor, fläktar och avfrostning. Fjärråtkomst kan ändra börvärden och lägen.','Utsida · elskåp C-04','Tar beslut och styr',[3.32,2.05,.55],g=>{
  box(g,'Controller enclosure',[.68,1.06,.3],[0,0,0],m.steel);
  box(g,'Controller face',[.54,.9,.025],[0,0,.163],m.panel);
  box(g,'Controller screen',[.39,.24,.018],[0,.25,.185],mat('#183b38',.24,.15,{emissive:'#0c3231',emissiveIntensity:.8}));
  for(let i=0;i<3;i++){box(g,'Controller telemetry line',[.26,.018,.02],[0,.29-i*.07,.205],i===0?m.led:m.blue,{cast:false});}
  for(let i=0;i<3;i++)cyl(g,'Controller status LED',.025,.025,.026,[.18,-.18-i*.1,.2],i===0?m.led:m.warm,'z',12);
  box(g,'Controller keypad',[.34,.22,.025],[0,-.28,.19],m.darkSteel);
  for(let x=-1;x<=1;x++)for(let y=0;y<2;y++)cyl(g,'Keypad key',.018,.018,.014,[x*.09,-.23-y*.07,.21],m.white,'z',10);
});
// Outside condensing unit on a bracket. Its fan signals the heat-rejection side of the loop.
component('compressor','Kondensoraggregat','◈','Kompressor och kondensor sitter utanför kylrummet. Kompressorn cirkulerar köldmediet och kondensorn lämnar värmen till omgivningen. Vid drift hörs och syns normalt vibration och fläktrotation.','Utsida · aggregat K-04','Cirkulerar köldmedium',[3.35,3.35,-1.12],g=>{
  box(g,'Condenser unit cabinet',[1.05,.78,.62],[0,0,0],m.steel);
  box(g,'Condenser grille',[.78,.53,.025],[0,0,.33],m.darkSteel);
  const fan=new THREE.Group();fan.position.set(0,0,.36);g.add(fan);cyl(fan,'Condenser fan motor',.11,.11,.1,[0,0,0],m.darkSteel,'z');for(let i=0;i<7;i++){const b=box(fan,'Condenser fan blade',[.05,.35,.025],[0,.18,.04],m.white);b.rotation.z=i*Math.PI*2/7;fan.add(b);}g.userData.fan=fan;
  for(let y=-.2;y<=.2;y+=.1)box(g,'Condenser grille slat',[.82,.018,.03],[0,y,.38],m.trim,{cast:false});
});
// Defrost heater and drain, visually distinct warm circuit under the coil.
component('defrost','Avfrostningsvärmare','♨','Värmeelementet smälter frost som byggs upp på förångarens batteri. Under avfrostning pausas vanlig kylning och temperaturen stiger en stund.','Under förångarbatteriet','Tillfällig värmecykel',[0,2.64,-1.94],g=>{
  for(let x=-.75;x<=.76;x+=.25)cyl(g,'Defrost heating rod',.035,.035,1.35,[x,0,0],m.warm,'z',12);
  box(g,'Heater support',[1.8,.08,.08],[0,-.12,0],m.darkSteel);
});
component('actuator','Elektronisk ventil','⇢','Regulatorn skickar en signal som öppnar eller stänger ventilen. Ställdonet utför den fysiska åtgärden; det fattar inte själv beslutet.','Köldmedierör · vid förångaren','Ställdon',[1.25,3.58,-2.28],g=>{
  cyl(g,'Valve pipe inlet',.085,.085,.38,[-.3,0,0],m.steel,'x');cyl(g,'Valve pipe outlet',.085,.085,.38,[.3,0,0],m.steel,'x');
  const body=new THREE.Mesh(new THREE.OctahedronGeometry(.2,0),m.trim);body.position.y=-.02;body.castShadow=true;g.add(body);
  cyl(g,'Electronic valve actuator coil',.12,.12,.28,[0,.25,0],m.blue);cyl(g,'Valve indicator cap',.07,.07,.08,[0,.43,0],m.led);
});
// Status beacon and door alarm.
component('alarm','Dörr- och temperaturlarm','◉','Larmet uppmärksammar personal när temperaturen lämnar gränsvärden eller dörren står öppen för länge. Om larmet tystas kan en störning pågå obemärkt.','Vid dörrkarmen','Varnar personal',[ -2.72,3.1,2.45],g=>{
  cyl(g,'Alarm beacon base',.12,.12,.12,[0,-.08,0],m.darkSteel);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(.13,20,12,0,Math.PI*2,0,Math.PI/2),m.warm);dome.position.y=.02;dome.castShadow=true;g.add(dome);
});
// Network conduit is a physical teaching cue between the external controller and room probes.
tube(sceneRoot,'Low-voltage sensor conduit',[[3.28,2.45,.4],[3.43,2.7,.1],[3.43,3.45,-.2],[3.25,3.55,-1.1],[2.55,2.6,-2.2],[2.35,2.35,-2.36]],.035,m.wire);
for(const p of [[3.31,2.55,.25],[3.36,3.05,-.05],[3.2,3.5,-.82],[2.88,3.12,-1.5],[2.55,2.65,-2.2]]){const pulse=new THREE.Mesh(new THREE.SphereGeometry(.055,12,10),m.led);pulse.position.set(...p);sceneRoot.add(pulse);pulse.userData.pulse=true;}
// Surrounding dark studio plinth and subtle dimension lines.
const plinth=box(sceneRoot,'Presentation plinth',[10.7,.14,7.2],[1.15,-.4,0],mat('#283435',.55,.48));
const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),mat('#101719',.95));ground.rotation.x=-Math.PI/2;ground.position.y=-.49;ground.receiveShadow=true;scene.add(ground);

function architectureNode(id,title,icon,description,location,role,pos,color,kind){return component(id,title,icon,description,location,role,pos,g=>{
  const shell=mat(kind==='cloud'?'#425d68':kind==='remote'?'#566c69':'#34494b',.36,.48,{emissive:color,emissiveIntensity:.13});
  if(kind==='cloud'){
    const cloud=new THREE.Group();g.add(cloud);for(const [x,y,z,r] of [[-.22,.02,0,.24],[0,.14,0,.3],[.24,.02,0,.22]]){const s=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),shell);s.position.set(x,y,z);s.castShadow=true;cloud.add(s);}box(g,'Cloud service base',[.68,.1,.36],[0,-.21,0],m.darkSteel);for(let i=0;i<2;i++)cyl(g,'Cloud activity light',.035,.035,.025,[i*.13-.065,-.19,.2],m.led,'z',10);
  }else if(kind==='remote'){
    box(g,'Remote access terminal base',[.65,.08,.42],[0,-.18,0],m.darkSteel);box(g,'Remote access screen',[.58,.44,.07],[0,.12,-.06],shell);box(g,'Remote access display',[.48,.31,.02],[0,.13,-.018],mat('#183b38',.22,.1,{emissive:color,emissiveIntensity:.5}));for(let i=0;i<3;i++)box(g,'Remote dashboard row',[.31,.025,.012],[0,.22-i*.08,-.003],i===0?m.led:m.blue,{cast:false});
  }else{
    box(g,'Network cabinet',[.62,.75,.48],[0,0,0],shell);box(g,'Network face',[.48,.6,.025],[0,0,.25],m.panel);for(let i=0;i<4;i++){box(g,'Network port',[.27,.045,.02],[0,.19-i*.13,.27],m.blue,{cast:false});cyl(g,'Network activity LED',.025,.025,.025,[.19,.19-i*.13,.29],m.led,'z',10);}
  }
});}
architectureNode('network','Butiksnätverk','⌁','Nätverket förbinder regulatorer och systemhanterare. Segmentering kan begränsa vilka delar som kan kommunicera med varandra.','Nätverksgräns · OT','Kommunikation',[4.2,2.15,.35],'#4abfe0','network');
architectureNode('cloud','Molntjänst','☁','Molntjänsten kan samla och analysera data från flera butiker. Den externa anslutningen behöver skyddas.','Extern tjänst · simulerad','Samlad övervakning',[5.45,3.8,-1.2],'#5bbbe0','cloud');
architectureNode('remote','Fjärråtkomst','↗','Fjärråtkomst kan låta servicepersonal se larm och ändra inställningar på distans. En för öppen väg kan bli en möjlig ingång.','Utanför butikens nät','Övervakning och styrning',[5.45,1.65,2.15],'#da9a62','remote');
function route(points){const material=new THREE.MeshStandardMaterial({color:'#53c89a',emissive:'#1c7957',emissiveIntensity:.65,roughness:.35});const line=tube(architectureLayer,'Simulated architecture link',points,.035,material);routeLinks.push(line);return line;}
route([[3.68,2.1,.55],[3.95,2.15,.45]]);route([[4.48,2.55,.25],[4.95,3.65,-.95]]);route([[4.5,1.85,.58],[4.98,1.68,2.02]]);route([[3.3,2.1,.75],[3.1,2.65,.1],[2.5,2.7,-1.9]]);
const gateway=new THREE.Group();architectureLayer.add(gateway);const gateMat=mat('#57d79a',.28,.25,{emissive:'#168251',emissiveIntensity:1});
const gateFrame=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.12,1.9,1.85)),new THREE.LineBasicMaterial({color:'#5bd49a',transparent:true,opacity:.8}));gateFrame.position.set(3.75,2.18,.1);gateway.add(gateFrame);
const routePulse=new THREE.Mesh(new THREE.SphereGeometry(.09,14,10),m.led);architectureLayer.add(routePulse);

const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2(); let selected=null, hovered=null;
const defaults=new Map();
for(const group of clickable)group.traverse(o=>{if(o.isMesh&&o.material?.emissive)defaults.set(o,o.material.emissive.clone());});
function setInfo(group){if(!group)return;window.dispatchEvent(new CustomEvent('kylvakt:component',{detail:group.userData}));}
function hitComponent(event){const r=canvas.getBoundingClientRect();pointer.set(((event.clientX-r.left)/r.width)*2-1,-((event.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(clickable,true);return hits.length?hits[0].object.parent?.userData?.id?hits[0].object.parent:findRoot(hits[0].object):null;}
function findRoot(obj){let node=obj;while(node&& !node.userData?.id)node=node.parent;return node;}
canvas.addEventListener('pointermove',e=>{const found=hitComponent(e);hovered=found;canvas.style.cursor=found?'pointer':'grab';});
canvas.addEventListener('click',e=>{if(controls.state!==-1&&e.detail===0)return;const found=hitComponent(e);if(found){selected=found;setInfo(found);focusOn(found);}});
function focusOn(group){const p=new THREE.Vector3();group.getWorldPosition(p);controls.target.copy(p);const offset=new THREE.Vector3().subVectors(camera.position,controls.target).normalize().multiplyScalar(5.2);camera.position.copy(p).add(offset);controls.update();}
function frame(){requestAnimationFrame(frame);controls.update();const t=performance.now()*.001;for(const group of Object.values(components)){if(group.userData.fans)group.userData.fans.forEach((f,i)=>f.rotation.z=t*(i%2?7:-7));if(group.userData.fan)group.userData.fan.rotation.z=t*6;}
  sceneRoot.traverse(o=>{if(o.userData.pulse){const q=(t*.22+(o.position.x*.13+o.position.z*.09))%1;o.material=m.led;o.scale.setScalar(.78+Math.sin(t*5+o.position.x)*.25);}});
  const travel=(t*.16)%1;routePulse.position.set(3.75+Math.sin(travel*Math.PI*2)*1.5,2.1+Math.sin(travel*Math.PI*4)*.7,.3+Math.cos(travel*Math.PI*2)*1.15);
  renderer.render(scene,camera);
}
function resize(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(canvas.parentElement);resize();frame();

const presets={overview:{target:new THREE.Vector3(1.35,1.6,.1),position:new THREE.Vector3(11.5,8.2,14.2)},sensors:{target:new THREE.Vector3(2.35,2.25,-2.42),position:new THREE.Vector3(.55,3.7,2.35)},machine:{target:new THREE.Vector3(3.35,3.35,-1.12),position:new THREE.Vector3(7,5.15,.45)}};
function setPreset(name='overview'){const view=presets[name];if(!view)return;selected=null;controls.target.copy(view.target);camera.position.copy(view.position);controls.update();if(name==='sensors')setInfo(components.sensor);if(name==='machine')setInfo(components.compressor);if(name==='overview')window.dispatchEvent(new CustomEvent('kylvakt:component',{detail:{icon:'◎',title:'Välj en komponent',description:'Klicka direkt på en del av 3D-modellen så visas dess funktion här.',location:'—',role:'Systemdel'}}));}
document.querySelector('#scene-reset').addEventListener('click',()=>setPreset('overview'));
window.addEventListener('kylvakt:reset-view',()=>setPreset('overview'));

export function setVisualizationMode(mode,security={},routeOverride=undefined){currentMode=mode;if(routeOverride!==undefined)routeState=routeOverride;const blocked=routeState==='blocked';gateway.visible=mode==='improved'||mode==='measures';const base=mode==='attack'||routeState==='attack'?'#ed715d':mode==='improved'||mode==='measures'?'#53d59a':'#59c9a0';routeLinks.forEach(link=>{link.material.color.set(blocked?'#59d59d':base);link.material.emissive.set(blocked?'#247b55':mode==='attack'?'#893e31':'#1c7957');link.material.emissiveIntensity=blocked?1.2:.62;});routePulse.material.color.set(blocked?'#7ce4ae':mode==='attack'?'#ff785f':'#65d8a1');routePulse.material.emissive.set(routePulse.material.color);routePulse.visible=true;canvas.parentElement.dataset.mode=mode;}

let liveState={defrost:false,temperature:4};
export function updateScene(state){liveState={...liveState,...state};const heat=liveState.defrost;const emissive=heat?'#fc7234':'#7a361a';m.warm.emissive.set(emissive);m.warm.emissiveIntensity=heat?2.6:.32;const heater=components.defrost;if(heater)heater.scale.setScalar(heat?1.12:1);}

export function destroyScene(){controls.dispose();renderer.dispose();}
