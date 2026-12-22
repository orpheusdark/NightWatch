import {createWatchWorld} from '/NightWatch/watch-world.js';
import {winterLight} from '/NightWatch/winter-light.js';
import {HDRLoader} from '/NightWatch/addons/loaders/HDRLoader.js';
import {makeRanger} from '/NightWatch/ranger.js';
import {createExplorer} from '/NightWatch/exploration.js';
import {bindDispatch} from '/NightWatch/dispatch.js';
import * as THREE from '/NightWatch/vendor/three.module.js';
import { createFortress, stations, interiors } from '/NightWatch/fortress-world.js';

const host = document.getElementById('fortress-scene');
const mount = document.getElementById('map-render');
const pins = new Map([...document.querySelectorAll('.map-pin')].map(pin => [pin.dataset.stage, pin]));
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const colors = { completed: 0x8be0b0, active: 0xffc477, failed: 0xff847c, skipped: 0xd9b683, waiting: 0x9cb6c5 };
let stageStates = Object.fromEntries([...pins].map(([stage, pin]) => [stage, pin.dataset.state || 'waiting']));

const makeMaterial = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const vector = (x,y,z) => new THREE.Vector3(x,y,z);
const clamp = THREE.MathUtils.clamp;

function makeRaven(scene) {
  const bird=new THREE.Group();
  const feather=makeMaterial(0x17202a,.88), beak=makeMaterial(0x3d4448,.6);
  const body=new THREE.Mesh(new THREE.SphereGeometry(.25,14,9),feather);
  body.scale.set(.79,.86,1.65);bird.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.15,12,8),feather);
  head.position.set(0,.08,.36);bird.add(head);
  const bill=new THREE.Mesh(new THREE.ConeGeometry(.077,.25,6),beak);
  bill.rotation.x=Math.PI/2;bill.position.set(0,.055,.52);bird.add(bill);
  const wings=[-1,1].map(side=>{
    const wing=new THREE.Group();wing.position.x=side*.13;
    const shape=new THREE.Shape();shape.moveTo(0,.11);shape.lineTo(.45*side,.18);shape.lineTo(.98*side,-.14);
    shape.lineTo(.83*side,-.18);shape.lineTo(.64*side,-.41);shape.lineTo(.38*side,-.24);shape.lineTo(0,-.13);shape.closePath();
    const surface=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.026,bevelEnabled:false}),feather);
    surface.rotation.x=Math.PI/2;wing.add(surface);
    bird.add(wing);return {wing,side};
  });
  const tail=new THREE.Mesh(new THREE.BoxGeometry(.29,.025,.35),feather);
  tail.position.z=-.41;bird.add(tail);
  bird.scale.setScalar(1.85);bird.visible=false;scene.add(bird);
  return {bird,wings};
}

function flameTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const context=canvas.getContext('2d');
  const gradient=context.createRadialGradient(32,38,2,32,32,31);
  gradient.addColorStop(0,'#fff1bc');gradient.addColorStop(.25,'#ffae53');
  gradient.addColorStop(.55,'#e34e21a0');gradient.addColorStop(1,'#b93e1000');
  context.fillStyle=gradient;context.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(canvas);
}

function createCamera(camera, canvas) {
  const target=vector(0,7,-5), desiredTarget=target.clone();
  const initial=new THREE.Spherical(56,1.32,.37);
  const spherical=initial.clone(), desired=initial.clone();
  const points=new Map(), keys=new Set();
  let flight=false, flightRate=2.7, room=null;
  const offset=new THREE.Vector3();

  function frame(position, radius, phi, theta) {
    room=null;camera.fov=47;camera.updateProjectionMatrix();
    desiredTarget.copy(position);desired.radius=radius;desired.phi=phi;desired.theta=theta;flight=true;flightRate=2.7;
    if(motionPreference.matches){target.copy(desiredTarget);spherical.copy(desired);}
  }
  function reset(){frame(vector(0,7,-5),56,1.32,.37);}
  function pan(dx,dy) {
    const scale=desired.radius*.0016;
    desiredTarget.x+=(-Math.cos(desired.theta)*dx-Math.sin(desired.theta)*dy)*scale;
    desiredTarget.z+=(Math.sin(desired.theta)*dx-Math.cos(desired.theta)*dy)*scale;
  }
  function bound() {
    if(room) {
      const [minX,maxX,minZ,maxZ]=room.bounds;
      desiredTarget.x=clamp(desiredTarget.x,minX+.6,maxX-.6);
      desiredTarget.z=clamp(desiredTarget.z,minZ+.6,maxZ-.6);
      desiredTarget.y=clamp(desiredTarget.y,1.2,2.2);
      desired.radius=clamp(desired.radius,.7,5.5);desired.phi=clamp(desired.phi,.6,1.55);
      return;
    }
    desiredTarget.x=clamp(desiredTarget.x,-55,55);desiredTarget.z=clamp(desiredTarget.z,-58,35);
    desiredTarget.y=clamp(desiredTarget.y,1,25);
    desired.radius=clamp(desired.radius,5,125);desired.phi=clamp(desired.phi,.13,1.48);
  }
  function zoom(delta){desired.radius*=Math.exp(delta);bound();}
  function rotate(dx,dy){desired.theta-=dx*.006;desired.phi-=dy*.005;bound();}
  function pointerDown(event) {
    if(event.button!==0&&event.button!==1&&event.button!==2)return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY,pan:event.button!==0||event.shiftKey});
    flight=false;canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
  }
  function pointerMove(event) {
    const previous=points.get(event.pointerId);if(!previous)return;
    const dx=event.clientX-previous.x,dy=event.clientY-previous.y;
    if(points.size>1){
      const other=[...points.entries()].find(([id])=>id!==event.pointerId)?.[1];
      if(other){
        const oldDistance=Math.hypot(previous.x-other.x,previous.y-other.y);
        const newDistance=Math.hypot(event.clientX-other.x,event.clientY-other.y);
        if(oldDistance>1&&newDistance>1)zoom(Math.log(oldDistance/newDistance));
        pan(dx*.5,dy*.5);
      }
    } else if(previous.pan)pan(dx,dy);
    else rotate(dx,dy);
    previous.x=event.clientX;previous.y=event.clientY;bound();
  }
  function release(event){points.delete(event.pointerId);if(!points.size)canvas.classList.remove('dragging');}
  canvas.addEventListener('pointerdown',pointerDown);
  canvas.addEventListener('pointermove',pointerMove);
  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  canvas.addEventListener('wheel',event=>{event.preventDefault();flight=false;zoom(event.deltaY*.0015);},{passive:false});
  const supported=new Set(['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright','+','-','=']);
  canvas.addEventListener('keydown',event=>{
    const key=event.key.toLowerCase();if(!supported.has(key))return;
    event.preventDefault();flight=false;keys.add(key);
  });
  canvas.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('blur',()=>keys.clear());
  function update(dt) {
    const movement=dt*180;
    if(keys.has('w')||keys.has('arrowup'))pan(0,movement);
    if(keys.has('s')||keys.has('arrowdown'))pan(0,-movement);
    if(keys.has('a')||keys.has('arrowleft'))pan(movement,0);
    if(keys.has('d')||keys.has('arrowright'))pan(-movement,0);
    if(keys.has('q'))desiredTarget.y-=dt*6;
    if(keys.has('e'))desiredTarget.y+=dt*6;
    if(keys.has('+')||keys.has('='))zoom(-dt);
    if(keys.has('-'))zoom(dt);
    bound();
    const blend=motionPreference.matches?1:1-Math.exp(-dt*(flight?flightRate:10));
    target.lerp(desiredTarget,blend);spherical.radius=THREE.MathUtils.lerp(spherical.radius,desired.radius,blend);
    spherical.phi=THREE.MathUtils.lerp(spherical.phi,desired.phi,blend);
    spherical.theta=THREE.MathUtils.lerp(spherical.theta,desired.theta,blend);
    offset.setFromSpherical(spherical);
    camera.position.copy(target).add(offset);
    if(room){const [minX,maxX,minZ,maxZ]=room.bounds;camera.position.x=clamp(camera.position.x,minX,maxX);camera.position.z=clamp(camera.position.z,minZ,maxZ);camera.position.y=clamp(camera.position.y,1.05,2.75);}
    camera.lookAt(target);camera.updateMatrixWorld();
  }
  function enter(roomInfo) {
    room=roomInfo;camera.fov=68;camera.updateProjectionMatrix();desiredTarget.set(...roomInfo.camera);target.copy(desiredTarget);
    desired.set(roomInfo.radius,1.49,roomInfo.theta);spherical.copy(desired);
    flight=false;
  }
  function descend(){
    if(motionPreference.matches){reset();return;}
    target.set(0,11,-7);spherical.set(110,.33,.53);reset();flightRate=1.25;
  }
  function nudge(action){
    flight=false;
    if(action==='left')rotate(85,0);
    if(action==='right')rotate(-85,0);
    if(action==='up')rotate(0,75);
    if(action==='down')rotate(0,-75);
    if(action==='closer')zoom(-.24);
    if(action==='farther')zoom(.24);
  }
  return {frame,reset,update,descend,nudge,enter,inRoom:()=>Boolean(room)};
}

function startScene() {
  let renderer;
  try { renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'}); }
  catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','Explore the three-dimensional castle. Drag to orbit, shift-drag to pan, scroll to zoom, and use arrow keys to move.');
  mount.append(renderer.domElement);host.classList.add('interactive-world');
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x364857);scene.fog=new THREE.FogExp2(0x536b7e,.0075);
  const camera=new THREE.PerspectiveCamera(47,1,.1,260);
  const controls=createCamera(camera,renderer.domElement);
  const ambient=new THREE.HemisphereLight(0xa4c0df,0x3b414b,1.26);scene.add(ambient);
  const moon=new THREE.DirectionalLight(0xbad6fc,3.2);moon.position.set(-32,35,21);
  moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);
  Object.assign(moon.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:1,far:110});
  moon.shadow.bias=-.00018;moon.shadow.normalBias=.045;
  scene.add(moon);
  const warmth=new THREE.DirectionalLight(0xffbb7d,.31);warmth.position.set(22,12,-15);scene.add(warmth);
  const fortress=new THREE.Group();
  scene.add(fortress);
  const keeps=new Map();
  function showKeep(id){
    if(!keeps.has(id)){
      const keep=new THREE.Group();
      createFortress(keep,id==='test');
      keeps.set(id,keep);
    }
    if(fortress.children[0]===keeps.get(id))return;
    fortress.clear().add(keeps.get(id));
    renderer.shadowMap.needsUpdate=true;
    if(scene.background.isColor)scene.background.setHex(id==='test'?0x805c50:0x364857);
    scene.fog.color.setHex(id==='test'?0x94796b:0x536b7e);
  }
  showKeep('nightwatch');
  new HDRLoader().load('/NightWatch/assets/winter.hdr',sky=>{
    sky.mapping=THREE.EquirectangularReflectionMapping;
    scene.environment=sky;
    // Keep the photographed ground out of aerial views. Blend the upper sky into distant haze.
    const skyMaterial=new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,
      uniforms:{winter:{value:sky},haze:{value:scene.fog.color}},
      vertexShader:`varying vec3 bearing;
        void main(){
          bearing=position;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        }`,
      fragmentShader:`uniform sampler2D winter;
        uniform vec3 haze;
        varying vec3 bearing;
        void main(){
          vec3 d=normalize(bearing);
          float y=clamp(d.y,0.,1.);
          vec2 uv=vec2(atan(d.z,d.x)*.15915494+.667, .535+.46*asin(y)*.63662);
          vec3 cloud=texture2D(winter,uv).rgb*vec3(.095,.14,.225);
          vec3 light=mix(haze*.76,cloud,smoothstep(-.06,.23,d.y));
          vec3 moon=normalize(vec3(-.34,.36,-.9));
          float disc=length(d-moon);
          light+=vec3(.6,.8,1.)*(.16*exp(-disc*8.)+1.6*(1.-smoothstep(.018,.02,disc)));
          gl_FragColor=vec4(light,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const dome=new THREE.Mesh(new THREE.SphereGeometry(225,48,32),skyMaterial);
    dome.frustumCulled=false;dome.renderOrder=-1;
    scene.add(dome);
    scene.environmentIntensity=.36;
    scene.environmentRotation.y=1.05;
  });
  for(const [x,y,z,intensity] of [[-4,3,-4,23],[18,2,7,25],[-17,2,8,23],[0,3,15,19],[0,2,-13,7],[0,2.4,-10.5,6],[18,2,.7,8],[19.9,2.2,4,5],[-11,2,.5,5],[-8.9,2.1,1.5,4]]){
    const lantern=new THREE.PointLight(0xff9f4d,intensity,12,2);lantern.position.set(x,y,z);scene.add(lantern);
  }

  const nodes=stations.map(point=>{
    const group=new THREE.Group();group.position.set(point.x,point.y,point.z);
    const mat=new THREE.MeshStandardMaterial({color:colors.waiting,emissive:colors.waiting,emissiveIntensity:.65,metalness:.4,roughness:.3});
    const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.23,1),mat);group.add(orb);
    const ringMat=new THREE.MeshBasicMaterial({color:colors.waiting,transparent:true,opacity:.75});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.5,.035,6,32),ringMat);ring.rotation.x=Math.PI/2;group.add(ring);
    const worker=makeRanger(point.stage);
    const room=interiors[point.stage];
    const workerOrigin=room ? vector(room.worker[0],room.ground,room.worker[1]) : vector(point.x,point.ground,point.z+1.6);
    worker.group.position.copy(workerOrigin);
    scene.add(group,worker.group);
    return {...point,group,mat,orb,ring,ringMat,worker,workerOrigin,state:'waiting'};
  });
  const paths=nodes.slice(0,-1).map((source,index)=>{
    const destination=nodes[index+1];
    const a=source.group.position.clone(),b=destination.group.position.clone();
    const mid=a.clone().lerp(b,.5);mid.y=Math.max(a.y,b.y)+5;
    const curve=new THREE.QuadraticBezierCurve3(a,mid,b);
    const mat=new THREE.LineBasicMaterial({color:0xb2c6d1,transparent:true,opacity:.15});
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)),mat);
    const signal=new THREE.Mesh(new THREE.SphereGeometry(.16,8,6),new THREE.MeshBasicMaterial({color:0xffca7a}));
    signal.visible=false;scene.add(line,signal);return {source,destination,curve,mat,signal,line};
  });
  const fireMap=flameTexture();
  const beacons=[vector(-19,11,-12),vector(15,20.8,-23)].map(position=>{
    const group=new THREE.Group();group.position.copy(position);group.visible=false;
    const sparks=Array.from({length:14},(_,index)=>{
      const mat=new THREE.SpriteMaterial({map:fireMap,color:index<4?0xffe1aa:0xff8e43,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
      const sprite=new THREE.Sprite(mat);group.add(sprite);return {sprite,index};
    });
    const lamp=new THREE.PointLight(0xff981c,15,11,2);group.add(lamp);scene.add(group);return {group,sparks};
  });
  const raven=makeRaven(scene);
  const flightReadout=document.getElementById('flight-readout');
  const stageNames={scout:'Watchtower',plan:'War Table',build:'Forge',verify:'Ice Wall',report:'Memory Tree'};
  let queue=[],flight=null,signalLit=host.classList.contains('critical-lit');
  function cancelFlights(){queue=[];flight=null;raven.bird.visible=false;flightReadout.hidden=true;}
  function dispatch(routes,replay){if(!motionPreference.matches)queue.push(...routes.map(route=>({...route,replay})));}
  function startFlight(now) {
    const route=queue.shift();if(!route)return;
    const source=nodes.find(node=>node.stage===route.from),destination=nodes.find(node=>node.stage===route.to);
    if(!source||!destination)return;
    const a=source.group.position.clone().add(vector(0,2,0)),b=destination.group.position.clone().add(vector(0,2,0));
    const mid=a.clone().lerp(b,.5);mid.y=Math.max(24,a.y,b.y)+7;
    const curve=new THREE.QuadraticBezierCurve3(a,mid,b);
    flight={curve,started:now,duration:3500};

    if(route.replay&&!cinema.following()&&!controls.inRoom()){const center=a.clone().lerp(b,.5);center.y=19;controls.frame(center,Math.max(47,a.distanceTo(b)*1.55),.95,.30);}
    flightReadout.textContent=(route.replay?'Recorded raven':'Live raven')+' · '+stageNames[route.from]+' → '+stageNames[route.to];
    flightReadout.hidden=false;
    raven.bird.visible=true;document.dispatchEvent(new CustomEvent('nightwatch:raven-in-flight',{detail:{route}}));
  }
  const portal=new THREE.Group();
  const portalRings=Array.from({length:10},(_,index)=>{
    const material=new THREE.MeshBasicMaterial({color:0x9ac8e2,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.8+index*.6,.046,7,36),material);
    ring.position.z=index*.12;portal.add(ring);return {ring,material,index};
  });
  portal.visible=false;scene.add(portal);
  let portalStart=0;
  const explorer=createExplorer(scene,camera,renderer.domElement,nodes,fortress);
  const cinema=createWatchWorld({scene,camera,nodes,explorer,controls,canvas:renderer.domElement,reduced:motionPreference.matches});
  const draw=winterLight({scene,camera,renderer,moon,warmth,ambient,reduced:motionPreference.matches});
  let hasRecord=false,lastSound=0,lastRun,training=false;
  bindDispatch((realm,run)=>{
    hasRecord=Boolean(run);training=realm==='test';
    if(lastRun!==run?.id){cancelFlights();lastRun=run?.id;}
    showKeep(realm);explorer.changeRealm(realm);
  });
  function focus(stage){
    if(cinema.following())return;
    explorer.exit();
    if(document.body.dataset.replay==='true'&&interiors[stage]){
      transitionRoom(stage,true);
      return;
    }
    clearTimeout(roomTimer);
    host.classList.remove('entering-room');
    document.getElementById('camera-exit-room').hidden=true;delete host.dataset.room;
    const node=nodes.find(item=>item.stage===stage);
    if(!node){controls.reset();return;}
    controls.frame(vector(node.x,Math.max(2,node.y-2),node.z),stage==='verify'?29:31,1.08,.45);
  }
  function travel(stage){
    const node=nodes.find(item=>item.stage===stage);if(!node||motionPreference.matches)return;
    portal.position.copy(node.group.position);portal.visible=true;portalStart=performance.now();
    for(const item of portalRings)item.material.color.setHex(colors[node.state]??colors.waiting);
    controls.frame(vector(node.x,node.y,node.z),5,1.23,.42);
  }
  function updateStates(states) {
    for(const node of nodes){
      node.state=states[node.stage]||'waiting';
      const color=colors[node.state]??colors.waiting;
      node.mat.color.setHex(color);node.mat.emissive.setHex(color);node.ringMat.color.setHex(color);
      node.mat.emissiveIntensity=node.state==='active'?2.3:.6;
    }
    for(const path of paths){
      const active=path.destination.state==='active';
      const complete=path.source.state==='completed'&&['completed','skipped'].includes(path.destination.state);
      path.mat.color.setHex(active?colors.active:complete?colors.completed:colors.waiting);
      path.mat.opacity=active?.65:complete?.25:.07;path.signal.visible=active;
    }
  }
  const snowCount=650, snowPositions=new Float32Array(snowCount*3);
  const snowSeeds=crypto.getRandomValues(new Uint32Array(snowPositions.length));
  const unitRandom=index=>snowSeeds[index]/0x100000000;
  for(let i=0;i<snowCount;i++){
    snowPositions[i*3]=(unitRandom(i*3)-.5)*150;
    snowPositions[i*3+1]=unitRandom(i*3+1)*44;
    snowPositions[i*3+2]=(unitRandom(i*3+2)-.5)*135;
  }
  const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPositions,3));
  const snow=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:0xe5f4ff,size:.075,transparent:true,opacity:.65,depthWrite:false}));
  scene.add(snow);
  let width=1,height=1,last=performance.now();
  const projected=new THREE.Vector3();
  function resize(){
    width=host.clientWidth||800;height=host.clientHeight||400;
    camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);
  }
  function animateWorkers(t){
    for(const node of nodes){
      const active=cinema.acting(node);

      const worker=node.worker;
      worker.group.visible=hasRecord;
      const working=active&&!motionPreference.matches;
      const indoor=Boolean(interiors[node.stage]);
      worker.group.position.copy(node.workerOrigin);
      worker.group.rotation.y=indoor?Math.PI:0;
      let action='rest';
      if(working&&indoor)action=node.stage==='build'?'forge':'write';
      if(node.stage==='plan')worker.group.rotation.y=-Math.PI/2;
      if(working&&!indoor){
        action=signalLit?'guard':'walk';
        if(!signalLit){
          const progress=cinema.trailPosition();
          const x=progress===null?Math.sin(t*1.7)*.86:progress*1.65-.82;
          worker.group.position.x+=x;
          worker.group.rotation.y=(progress===null?Math.sign(Math.cos(t*1.7)):1)*Math.PI/2;
        }
      }
      worker.pose(action,motionPreference.matches?0:t);
      if(node.group.userData.costume!==worker.group.userData.costume){
        node.group.userData.costume=worker.group.userData.costume;
        host.dataset.armoured=String(nodes.filter(n=>n.worker.group.userData.costume).length);
      }
      if(active&&!motionPreference.matches){node.ring.scale.setScalar(1+.23*Math.sin(t*3.2));node.orb.rotation.y=t*.9;}
      else node.ring.scale.setScalar(1);
      projected.copy(node.group.position).project(camera);
      const pin=pins.get(node.stage);
      const visible=projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<.97&&Math.abs(projected.y)<.98;
      pin.hidden=!visible;
      if(visible){
        pin.style.left=(projected.x*.5+.5)*width+'px';pin.style.top=(.5-projected.y*.5)*height+'px';
      }
    }
  }
  const smith=nodes.find(n=>n.stage==='build');
  const sparks=new THREE.BufferGeometry();
  const embers=new THREE.BufferAttribute(new Float32Array(36*3),3);
  sparks.setAttribute('position',embers);
  const shower=new THREE.Points(sparks,new THREE.PointsMaterial({
    color:0xffb553,size:.028,toneMapped:false,blending:THREE.AdditiveBlending,transparent:true
  }));
  shower.position.set(16.5,1.31,3.2);shower.frustumCulled=false;
  const flare=new THREE.PointLight(0xff7a28,0,4);
  flare.position.copy(shower.position);flare.position.y+=.23;
  scene.add(shower,flare);
  function strike(t,enabled){
    shower.visible=enabled&&!motionPreference.matches;
    flare.intensity=enabled?2:0;
    if(!shower.visible)return;
    const age=t%0.78;
    flare.intensity+=7*Math.exp(-age*11);
    for(let i=0;i<embers.count;i++){
      const angle=i*2.4;
      const radius=age*(.44+(i%7)*.32);
      const height=age*(1.7+i%5*.35)-4.91*age*age;
      embers.setXYZ(i,Math.sin(angle)*radius,height,Math.cos(angle)*radius);
    }
    embers.needsUpdate=true;
  }
  function animateBeacon(t){
    for(const {group,sparks} of beacons){
      group.visible=signalLit;if(!signalLit)continue;
      group.scale.setScalar(1+Math.min(5,cinema.siege())*.16);
      for(const {sprite,index} of sparks){
        const phase=motionPreference.matches?index/14:(t*1.3+index*.137)%1;
        sprite.position.set(Math.sin(index*2.4+phase)*.55,phase*2.1,.08);
        sprite.scale.set(.85*(1-phase)+.15,1.35*(1-phase)+.2,1);sprite.material.opacity=.82*(1-phase);
      }
    }
  }
  function animateRaven(now,t){
    if(motionPreference.matches){cancelFlights();return;}
    if(cinema.paused()){
      if(flight){flight.started+=now-(flight.pausedAt??now);flight.pausedAt=now;}
      return;
    }
    if(flight)delete flight.pausedAt;
    if(!flight&&queue.length)startFlight(now);
    if(!flight)return;
    const progress=Math.min(1,(now-flight.started)/flight.duration);
    const tangent=flight.curve.getTangent(progress);
    raven.bird.position.copy(flight.curve.getPoint(progress));
    raven.bird.rotation.y=Math.atan2(tangent.x,tangent.z);
    raven.bird.rotation.x=-tangent.y*.42;
    for(const {wing,side} of raven.wings)wing.rotation.z=side*Math.sin(t*12)*.73;
    if(progress===1){flight=null;raven.bird.visible=false;flightReadout.hidden=true;}
  }
  function animate(now) {
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(document.hidden||host.offsetParent===null||!document.getElementById('opening-seal').hidden){requestAnimationFrame(animate);return;}
    const t=now/1000;

    explorer.update(dt,t);
    const shot=cinema.frame(dt,now);
    // A directed shot must retain its previous pose, including when paused.
    if(!shot.watching&&!explorer.playing())controls.update(dt);
    for(const path of paths)path.line.visible=!explorer.playing()&&!shot.watching;
    const localRoom=explorer.playing()?explorer.indoors():controls.inRoom();
    const indoors=shot.watching?shot.inside:localRoom;
    host.classList.toggle('inside-shot',shot.inside);
    snow.visible = !indoors;
    const striking = !cinema.paused()&&cinema.acting(smith);
    strike(t,striking);
    if(now-lastSound>85){
      lastSound=now;
      document.dispatchEvent(new CustomEvent('watch:sound',{detail:{
        position:camera.position,forward:camera.getWorldDirection(vector(0,0,0)),
        indoor:!snow.visible,raven:raven.bird.visible?raven.bird.position:null,
        striking
      }}));
    }
    if(portal.visible){
      portal.quaternion.copy(camera.quaternion);
      const elapsed=clamp((now-portalStart)/900,0,1);
      for(const {ring,material,index} of portalRings){ring.rotation.z=elapsed*(1+index*.12);ring.scale.setScalar(.7+elapsed*2.4);material.opacity=Math.sin(elapsed*Math.PI)*(.6-index*.03);}
    }
    animateWorkers(cinema.time(t));
    if(!motionPreference.matches){
      for(const path of paths)if(path.signal.visible)path.signal.position.copy(path.curve.getPoint((t*.24)%1));
      const wind=.38+3.8*Math.pow(Math.max(0,Math.sin(t*.33)),6);
      for(let i=0;i<snowCount;i++){
        snowPositions[i*3]+=dt*wind;snowPositions[i*3+1]-=dt*.8;
        if(snowPositions[i*3+1]<0)snowPositions[i*3+1]=44;
        if(snowPositions[i*3]>75)snowPositions[i*3]=-75;
      }
      snowGeo.attributes.position.needsUpdate=true;
    }
    animateBeacon(t);animateRaven(now,t);draw(now,shot.phase,indoors,training);
    if(!renderer.getContext().isContextLost())replayFrame(now);
    requestAnimationFrame(animate);
  }
  document.querySelectorAll('[data-camera]').forEach(button=>button.addEventListener('click',()=>{
    explorer.exit();
    const action=button.dataset.camera;
    if(['overview','courtyard','wall'].includes(action)){document.getElementById('camera-exit-room').hidden=true;delete host.dataset.room;document.getElementById('camera-station').value='';}
    if(action==='overview')controls.reset();
    else if(action==='courtyard')controls.frame(vector(0,2,6),19,1.32,.24);
    else if(action==='wall')controls.frame(vector(12,18,-24),33,1.19,.13);
    else controls.nudge(action);
  }));
  const roomExit=document.getElementById('camera-exit-room');
  const roomSelector=document.getElementById('camera-station');
  const roomTitles={plan:'Great Hall',build:'Forge Interior',report:'Ravenry'};
  let roomTimer;
  function transitionRoom(stage, enter) {
    clearTimeout(roomTimer);
    const apply=()=>{
      if(enter){controls.enter(interiors[stage]);host.dataset.room=stage;}
      else {controls.reset();delete host.dataset.room;roomSelector.value='';}
      roomExit.hidden=!enter;
      host.classList.remove('entering-room');
      document.getElementById('camera-mode').textContent=enter?roomTitles[stage]:'CASTLE BLACK · 3D EXPLORATION';
    };
    if(motionPreference.matches){apply();return;}
    host.classList.add('entering-room');roomTimer=setTimeout(apply,260);
  }
  roomSelector.addEventListener('change',event=>{
    explorer.exit();
    const value=event.target.value;
    if(value.startsWith('inside-')){
      const stage=value.slice(7);
      if(interiors[stage])transitionRoom(stage,true);
      return;
    }
    const node=nodes.find(item=>item.stage===value);
    if(!node)return;
    roomExit.hidden=true;delete host.dataset.room;
    controls.frame(vector(node.x,Math.max(2,node.y-1),node.z),node.stage==='verify'?24:18,1.18,.32);
  });
  roomExit.addEventListener('click',()=>transitionRoom('',false));
  const hud=document.getElementById('camera-hud');
  hud.addEventListener('click',()=>{
    const clear=document.getElementById('castle-view').classList.toggle('explore-mode');
    hud.setAttribute('aria-pressed',String(clear));hud.textContent=clear?'Show metrics':'Hide metrics';
  });
  new ResizeObserver(resize).observe(host);resize();
  updateStates(stageStates);controls.reset();requestAnimationFrame(animate);
  return {update:updateStates,focus,dispatch,cancelFlights,travel,endTravel:()=>{portal.visible=false;},descend:controls.descend,setSignal:lit=>{signalLit=lit;}};
}

function replayFrame(now){
  if(document.body.dataset.replay==='true'){
    document.dispatchEvent(new CustomEvent('watch:rendered',{detail:now}));
  }
}
const controller=startScene();
if(!controller){
  document.querySelector('.camera-controls').hidden=true;
  document.getElementById('camera-mode').textContent='Panorama fallback';
  requestAnimationFrame(function panorama(now){
    if(!document.hidden&&host.offsetParent!==null)replayFrame(now);
    requestAnimationFrame(panorama);
  });
}
document.addEventListener('nightwatch:map-state',event=>{stageStates=event.detail.states;controller?.update(stageStates);});
document.addEventListener('nightwatch:focus',event=>controller?.focus(event.detail.stage));
document.getElementById('reset-map').addEventListener('click',()=>controller?.focus(null));
document.addEventListener('nightwatch:signal',event=>controller?.setSignal(event.detail.lit));
document.addEventListener('nightwatch:dispatches',event=>controller?.dispatch(event.detail.routes,event.detail.replay));
document.addEventListener('nightwatch:cancel-dispatches',()=>controller?.cancelFlights());
document.addEventListener('nightwatch:portal',event=>controller?.travel(event.detail.stage));
document.addEventListener('nightwatch:portal-end',()=>controller?.endTravel());
document.addEventListener('nightwatch:castle-arrival',()=>controller?.descend());

// These original metal artifacts remain usable shortcuts while the viewer travels.
function createRelic(hostElement, kind) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); }
  catch { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setSize(74,74,false);
  hostElement.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36,1,.1,20);
  camera.position.set(0,0,4.8);
  scene.add(new THREE.AmbientLight(0xa9c9e0,2.2));
  const light = new THREE.DirectionalLight(0xffd5a8,4);
  light.position.set(-3,4,5); scene.add(light);
  const metal = new THREE.MeshStandardMaterial({ color: 0xb7a074, metalness: .82, roughness: .28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x273848, metalness: .54, roughness: .39 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3d9e3, metalness: .9, roughness: .22 });
  const object = new THREE.Group();
  function mesh(geometry, material, x=0, y=0, z=0) {
    const item = new THREE.Mesh(geometry,material); item.position.set(x,y,z); object.add(item); return item;
  }
  if (kind === 'compass') {
    mesh(new THREE.TorusGeometry(.78,.09,10,48),metal);
    mesh(new THREE.TorusGeometry(.60,.025,8,48),steel,0,0,.025);
    mesh(new THREE.CylinderGeometry(.68,.68,.07,48),dark).rotation.x = Math.PI / 2;
    for (let index=0;index<8;index++) {
      const angle = index * Math.PI / 4;
      mesh(new THREE.BoxGeometry(.045,.15,.05),metal,Math.sin(angle)*.59,Math.cos(angle)*.59,.08).rotation.z = -angle;
    }
    mesh(new THREE.ConeGeometry(.13,.65,4),steel,0,.26,.12);
    mesh(new THREE.ConeGeometry(.11,.49,4),metal,0,-.23,.12).rotation.z = Math.PI;
    mesh(new THREE.SphereGeometry(.075,12,8),metal,0,0,.13);
  } else {
    mesh(new THREE.ConeGeometry(.13,1.25,4),steel,0,.29,0);
    mesh(new THREE.BoxGeometry(.22,.47,.1),steel,0,-.32,0);
    mesh(new THREE.BoxGeometry(.7,.13,.17),metal,0,-.58,0);
    mesh(new THREE.CylinderGeometry(.08,.08,.42,10),dark,0,-.84,0);
    for (let index=0;index<4;index++) mesh(new THREE.TorusGeometry(.082,.018,6,14),metal,0,-.72-index*.08,0).rotation.x = Math.PI/2;
    mesh(new THREE.SphereGeometry(.13,12,8),metal,0,-1.09,0);
    object.rotation.z = -.48;
  }
  scene.add(object);
  function animate(now) {
    if (!document.hidden && !document.body.classList.contains('opening-active')) {
      if (!motionPreference.matches) { object.rotation.y = Math.sin(now / 1600) * .52; object.rotation.x = Math.sin(now / 2100) * .13; }
      renderer.render(scene,camera);
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
for (const [id,kind] of [['relic-compass','compass'],['relic-sword','sword']]) {
  const mountPoint = document.querySelector('#' + id + ' .relic-model');
  if (mountPoint) createRelic(mountPoint,kind);
}
