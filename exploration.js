import * as T from '/NightWatch/vendor/three.module.js';
import {makeRanger} from '/NightWatch/ranger.js';
import {canStand, halls, insideHall} from '/NightWatch/terrain.js';

const $=id=>document.getElementById(id);
const wood=new T.MeshStandardMaterial({color:0x674333});
const iron=new T.MeshStandardMaterial({color:0x737d84,metalness:.5});
const box=new T.BoxGeometry();
function beam(parent,x,y,z,w,h,d,material=wood){
  const mesh=new T.Mesh(box,material);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  parent.add(mesh);
  return mesh;
}
function door(scene,hall){
  const hinge=new T.Group();
  hinge.position.set(hall.x-.9,0,hall.front+.22);
  scene.add(hinge);
  for(let i=0;i<8;i++)beam(hinge,.112+i*.225,1.25,0,.216,2.5,.12);
  for(const y of [.34,1.91])beam(hinge,.89,y,0,1.78,.135,.17,iron);
  beam(hinge,1.55,1.04,0,.096,.25,.29,iron);
  return {...hall,hinge,open:false};
}
function machinery(scene){
  const cage=new T.Group();
  scene.add(cage);
  cage.position.set(14.5,0,-19.8);
  beam(cage,0,-.04,0,2.52,.22,1.94);
  for(const side of [-1,1]){
    for(const z of [-.86,.86])beam(cage,side*1.15,1.12,z,.077,2.3,.077,iron);
    for(const y of [.55,1,2.24])beam(cage,side*1.15,y,0,.08,.067,1.84,iron);
    beam(scene,11+side*.44,9.85,-20.5,.11,19.7,.13);
  }
  for(let i=0;i<60;i++)beam(scene,11,.28+i*.325,-20.48,.88,.074,.12,iron);
  beam(scene,12.64,19.21,-21.67,7.1,.22,3.25);
  return cage;
}
function attachInput(canvas,game){
  let drag;
  const keys=new Set();
  const clear=()=>{keys.clear();drag=null;};
  window.addEventListener('blur',clear);
  canvas.addEventListener('blur',clear);
  canvas.addEventListener('keydown',e=>{
    if(!['KeyV','KeyE','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Escape'].includes(e.code))return;
    if(!game.playing()&&e.code!=='KeyV')return;
    e.stopImmediatePropagation();e.preventDefault();
    keys.add(e.code);
    if(e.repeat)return;
    if(e.code==='KeyV')game.cycle();
    if(e.code==='KeyE')game.interact();
    if(e.code==='Escape')game.mode('survey');
  },true);
  canvas.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('pointerdown',e=>{
    drag={x:e.clientX,y:e.clientY,distance:0};
    if(!game.playing())return;
    e.stopImmediatePropagation();
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.distance+=Math.hypot(dx,dy);
    drag.x=e.clientX;drag.y=e.clientY;
    if(game.playing())game.look(dx,dy);
  },true);
  canvas.addEventListener('pointercancel',clear);
  canvas.addEventListener('pointerup',e=>{
    if(drag?.distance<6)game.pick(e);
    drag=null;
  },true);
  for(const button of document.querySelectorAll('[data-walk]')){
    button.addEventListener('pointerdown',e=>{
      button.setPointerCapture(e.pointerId);keys.add(button.dataset.walk);
    });
    button.addEventListener('lostpointercapture',()=>keys.delete(button.dataset.walk));
  }
  return keys;
}
export function createExplorer(scene,camera,canvas,nodes,fortress){
  const avatar=makeRanger('visitor');
  scene.add(avatar.group);
  const lantern=new T.PointLight(0xffbb78,0,5,2);
  scene.add(lantern);
  const player=avatar.group.position;
  player.set(3.65,.03,10.9);
  const doors=halls.map(h=>door(scene,h));
  const cage=machinery(scene);
  const ray=new T.Raycaster();
  const eye=new T.Vector3(),forward=new T.Vector3();
  const hud=$('walk-hud'), prompt=$('walk-action');
  let mode='survey',yaw=0,pitch=-.04,ride=null,realm='';
  const playing=()=>mode!=='survey';
  const inspect=stage=>document.dispatchEvent(new CustomEvent('watch:inspect',{detail:stage}));
  function setMode(next){
    mode=next;
    $('fortress-scene').classList.remove('indoors');
    camera.fov=playing()?62:($('fortress-scene').dataset?.room?68:47);
    camera.updateProjectionMatrix();
    hud.hidden=!playing();
    lantern.intensity=playing()?3.3:0;
    for(const n of nodes)n.group.visible=!playing();
    avatar.group.visible=mode==='third';
    for(const b of document.querySelectorAll('[data-viewpoint]'))b.setAttribute('aria-pressed',String(b.dataset.viewpoint===mode));
    if(playing()){
      document.getElementById('fortress-scene').classList.remove('entering-room');
      $('castle-tools').classList.remove('rail-open');
      $('castle-tools').classList.add('rail-dismissed');
      $('castle-tools-toggle').setAttribute('aria-expanded','false');
      canvas.focus({preventScroll:true});
    }
    $('walk-mode').textContent=mode==='third'?'Third person':'First person';
  }
  function pick(e){
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
    const hit=ray.intersectObjects(nodes.filter(n=>n.worker.group.visible).map(n=>n.worker.group),true)[0];
    if(!hit)return;
    ray.far=hit.distance;
    const blocked=ray.intersectObjects([fortress,...doors.map(d=>d.hinge)],true).length;
    ray.far=Infinity;
    if(blocked)return;
    let part=hit.object;
    while(!part.userData.stage)part=part.parent;
    inspect(part.userData.stage);
  }
  function transport(lift){
    const top=player.y>10;
    if(lift&&Math.abs(cage.position.y-player.y)>2){
      ride={lift,call:true,to:top?19.35:0};return;
    }
    player.x=lift?14.5:11;player.z=lift?-19.8:-19.98;
    ride={lift,to:top?0:19.35};
    yaw=0;pitch=top?-.45:.38;
  }
  function tickRide(dt){
    const obj=ride.lift?cage.position:player;
    obj.y=T.MathUtils.clamp(obj.y+Math.sign(ride.to-obj.y)*dt*4.3,0,19.35);
    if(!ride.call)player.y=obj.y;
    if(obj.y!==ride.to)return;
    if(!ride.call){
      player.z=ride.to?-21.6:-17.6;
      yaw=ride.to?0:Math.PI;pitch=-.06;
    }
    ride=null;
  }
  function nearest(){
    let match=null,best=Infinity;
    function offer(x,y,z,label,action,range=2.35){
      const dist=Math.hypot(player.x-x,player.z-z,player.y-y);
      if(dist<range&&dist<best){best=dist;match={label,action};}
    }
    for(const d of doors)offer(d.x,0,d.front,(d.open?'Close ':'Open ')+d.title,()=>{
      if(!d.open||Math.abs(player.z-d.front)>.62)d.open=!d.open;
    });
    const high=player.y>10,level=high?19.35:0;
    offer(14.5,level,-19.8,Math.abs(cage.position.y-level)>2?'Call lift':'Ride lift',()=>transport(true),3.2);
    offer(11,level,-20,high?'Descend ladder':'Climb ladder',()=>transport(false),3);
    offer(0,0,8,'Open living war map',()=>$('map-open').click(),3.8);
    offer(0,0,-10.5,'Read living war map',()=>$('map-open').click(),3.2);
    offer(-13,0,2.35,'Hall of Records',()=>$('records-open').click(),1.85);
    offer(-12.65,0,1.2,'Read morning dispatch',()=>$('morning-open').click(),2.6);
    offer(-16,0,9,'Visit memory tree',()=>location.hash='memory-tree',3.4);
    offer(16.5,0,3.2,'Inspect anvil',()=>inspect('build'));
    offer(-19,0,-9,'Consult the scout',()=>inspect('scout'),3);
    if(high&&player.x>13&&player.x<14.96&&player.z>=-21.75)return match;
    for(const node of nodes){
      if(!node.worker.group.visible)continue;
      const {x,y,z}=node.worker.group.position;
      offer(x,y,z,'Inspect · '+node.stage,()=>inspect(node.stage));
    }
    return match;
  }
  function interact(){if(!ride)nearest()?.action();}
  const keys=attachInput(canvas,{playing,interact,pick,mode:setMode,
    cycle:()=>setMode(({survey:'first',first:'third',third:'survey'})[mode]),
    look:(dx,dy)=>{yaw-=dx*.005;pitch=T.MathUtils.clamp(pitch-dy*.004,-1.18,1.18);}
  });
  function move(dt){
    const dx=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const dz=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
    const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?6:3.4;
    const step=dt*speed/Math.max(1,Math.hypot(dx,dz));
    const x=player.x+step*(dx*Math.cos(yaw)+dz*Math.sin(yaw));
    const z=player.z+step*(dz*Math.cos(yaw)-dx*Math.sin(yaw));
    if(canStand(x,player.y,player.z,doors))player.x=x;
    if(canStand(player.x,player.y,z,doors))player.z=z;
    if(player.y<1)player.y=insideHall(player.x,player.z)?.18:.03;
    return dx||dz;
  }
  function follow(){
    eye.copy(player);eye.y+=1.61;
    lantern.position.copy(eye);lantern.position.x+=.52;
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.position.copy(eye);
    if(mode!=='third')return;
    camera.getWorldDirection(forward).negate();
    forward.y+=.19;forward.normalize();
    for(let d=.12;d<3.55;d+=.12){
      const x=eye.x+forward.x*d,z=eye.z+forward.z*d;
      if(!canStand(x,player.y,z,doors)||eye.y+forward.y*d<player.y+.45)break;
      camera.position.copy(eye).addScaledVector(forward,d);
    }
    avatar.group.visible=camera.position.distanceTo(eye)>.9;
    if(avatar.group.visible)camera.rotation.x-=.32;
  }
  function update(dt,t){
    for(const d of doors)d.hinge.rotation.y=T.MathUtils.damp(d.hinge.rotation.y,d.open?-1.55:0,10,dt);
    if(ride)tickRide(dt);
    if(!playing())return;
    document.getElementById('fortress-scene').classList.toggle('indoors',insideHall(player.x,player.z));
    const walking=!ride&&move(dt);
    avatar.group.rotation.y=yaw+Math.PI;
    avatar.group.visible=mode==='third';
    let gait='rest';
    if(walking)gait=keys.has('ShiftLeft')||keys.has('ShiftRight')?'run':'walk';
    if(ride&&!ride.lift)gait='climb';
    avatar.pose(gait,t);
    follow();
    const near=ride?null:nearest();
    let label=near?'E · '+near.label:'WASD · Drag to look';
    if(ride)label='In transit';
    if(prompt.textContent!==label)prompt.textContent=label;
    prompt.disabled=!near;
  }
  prompt.onclick=()=>{
    canvas.focus({preventScroll:true});
    interact();
  };
  for(const b of document.querySelectorAll('[data-viewpoint]'))b.onclick=()=>setMode(b.dataset.viewpoint);
  $('walk-mode').onclick=()=>setMode(mode==='first'?'third':'first');
  $('walk-exit').onclick=()=>setMode('survey');
  setMode('survey');
  function changeRealm(id){
    if(id===realm)return;
    realm=id;ride=null;keys.clear();
    player.set(3.65,.03,10.9);yaw=0;pitch=-.04;cage.position.y=0;
    for(const d of doors)d.open=false;
  }
  return {playing,update,changeRealm,exit:()=>setMode('survey'),indoors:()=>insideHall(player.x,player.z)};
}
