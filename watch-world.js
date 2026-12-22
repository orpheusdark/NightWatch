import {makeRanger} from '/NightWatch/ranger.js';
import * as T from '/NightWatch/vendor/three.module.js';
import {activeStage,manuscripts,nightClock,realms,territories,threats,snowTrail} from '/NightWatch/chronicle.js';

const $=id=>document.getElementById(id);
const text=(tag,value)=>{
  const el=document.createElement(tag);
  el.textContent=value;
  return el;
};
const names={scout:'Watchtower',plan:'Great Hall',build:'Forge',verify:'Wall',report:'Ravenry'};
const stations={scout:[.9,1.8,3.4],plan:[-2.3,1.25,2.3],build:[2.8,1.46,-1.14],verify:[-1.9,1.62,2.9],report:[1.95,1.39,1.47]};
const travel=id=>{
  $('stronghold').value=id;
  $('stronghold').dispatchEvent(new Event('change'));
};

function warTable(scene){
  const palette={unknown:0x9cadbf,holding:0x75d9b5,watch:0xe4a74e,siege:0xff432c};
  const board=new T.Group();
  board.position.set(0,1.16,8);scene.add(board);
  const bronze=new T.MeshStandardMaterial({color:0xb99551,roughness:.6,metalness:.51});
  const map=new T.Mesh(new T.CylinderGeometry(1.65,1.65,.056,48),new T.MeshStandardMaterial({color:0xb39974,roughness:.9}));
  board.add(map);
  const pins=realms.map((area,index)=>{
    const marker=new T.Group();marker.position.x=index? .76:-.76;
    board.add(marker);
    const stone=new T.MeshStandardMaterial({color:0x293749});
    const banner=new T.MeshBasicMaterial();
    for(const x of [-.27,0,.27]){
      const h=x===0?.46:.29;
      const tower=new T.Mesh(new T.CylinderGeometry(.114,.135,h,8),stone);
      tower.position.set(x,h/2,0);marker.add(tower);
      const roof=new T.Mesh(new T.ConeGeometry(.148,.17,8),bronze);
      roof.position.set(x,h+.079,0);marker.add(roof);
    }
    const ring=new T.Mesh(new T.TorusGeometry(.55,.028,6,36),banner);
    ring.rotation.x=Math.PI/2;ring.position.y=.053;marker.add(ring);
    const pole=new T.Mesh(new T.CylinderGeometry(.014,.014,.49,6),bronze);
    pole.position.y=.71;marker.add(pole);
    const pennant=new T.Mesh(new T.BoxGeometry(.32,.18,.024),banner);
    pennant.position.set(.16,.87,0);marker.add(pennant);
    return banner;
  });
  return data=>territories(data).forEach((area,index)=>pins[index].color.setHex(palette[area.state]));
}

function renderAtlas(data){
  const map=$('territories');
  for(const area of territories(data)){
    const button=map.querySelector('[data-realm="'+area.id+'"]');
    button.dataset.condition=area.state;
    const count=area.sonar?.openIssues??'—';
    const github=area.github?' · GitHub '+area.github.githubIssues.total:'';
    const observed=area.sonar?.finishedAt??area.sonar?.startedAt;
    button.replaceChildren(text('span',area.state.toUpperCase()),text('strong',area.name),
      text('span','SonarQube '+count+github),text('small',observed?new Date(observed).toLocaleString():'No Sonar reading'));
    if(area.severity)button.append(text('b',area.severity+' critical'));
    if(area.github)button.append(text('small','GitHub · '+new Date(area.github.startedAt).toLocaleString()));
    button.onclick=()=>{$('atlas').close();travel(area.id);};
  }
}

function renderLibrary(data,repo){
  const filter=$('folio-kind').value;
  const items=manuscripts(data,repo).filter(entry=>!filter||entry.kind===filter);
  const list=$('folios');
  list.replaceChildren();
  $('archive-repo').textContent=repo;
  if(!items.length)list.append(text('p','No matching manuscripts in this stronghold.'));
  items.forEach(({run,kind,body},i)=>{
    const page=document.createElement('details');
    page.open=i===0;
    page.append(text('summary',kind+' · '+(run?.id??'Archived patch')),text('pre',body));
    if(run?.events?.length){
      const play=text('button','Replay patrol ↗');
      play.onclick=()=>{$('records').close();replayRun(run);};
      page.append(play);
    }
    list.append(page);
  });
}
function replayRun(run){
  if(run?.events?.length)document.dispatchEvent(new CustomEvent('watch:project',{detail:run.id}));
}

function bootprints(scene){
  const sole=new T.CapsuleGeometry(.061,.124,3,7);
  sole.rotateX(Math.PI/2);sole.scale(1,.14,1);
  const mesh=new T.InstancedMesh(sole,
    new T.MeshStandardMaterial({color:0x425565,roughness:1,transparent:true,opacity:.65}),20);
  mesh.count=0;mesh.frustumCulled=false;
  scene.add(mesh);
  const boot=new T.Object3D();
  return (events,nodes,stage,stride)=>{
    mesh.count=0;
    for(const {stage:originStage} of events.slice(-2)){
      const origin=nodes.find(node=>node.stage===originStage).workerOrigin;
      const steps=stage===events.at(-1)?.stage&&stage===originStage?Math.floor(8*stride):8;
      for(let i=0;i<steps;i++){
        const foot=i%2?1:-1;
        boot.position.copy(origin);
        boot.position.x+=i*.235-.82;
        boot.position.z+=foot*.103;
        boot.position.y+=originStage==='scout'?.042:.018;
        boot.rotation.y=Math.PI/2+foot*.13;
        boot.updateMatrix();mesh.setMatrixAt(mesh.count++,boot.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

function fortify(scene){
  const iron=new T.MeshStandardMaterial({color:0x292c2c,metalness:.6,roughness:.58});
  const grille=new T.Group();grille.position.set(0,3.44,16);
  for(let i = -6;i<=6;i++){
    const spike=new T.Mesh(new T.CylinderGeometry(.053,.04,3.38,6),iron);
    spike.position.set(i*.35,1.69,0);grille.add(spike);
  }
  for(const y of [.45,2.8]){
    const cross=new T.Mesh(new T.BoxGeometry(4.45,.14,.15),iron);
    cross.position.y=y;grille.add(cross);
  }
  const alarm=new T.PointLight(0xff471d,0,12);
  alarm.position.set(0,3.3,14.6);scene.add(grille,alarm);
  return (count,dt,reduced)=>{
    const height=count?0:3.44;
    grille.position.y=reduced?height:T.MathUtils.damp(grille.position.y,height,3,dt);
    alarm.intensity=count?14+Math.min(6,count)*6:0;
  };
}

function cameraRig(scene,camera,nodes,reduced){
  const lamp=new T.PointLight(0xffcd92,0,5.2);
  scene.add(lamp);
  const companion=makeRanger('visitor');
  companion.group.visible=false;scene.add(companion.group);
  const across=new T.Vector3(),facing=new T.Vector3();
  const eye=new T.Vector3(),look=new T.Vector3(),target=new T.Vector3(),offset=new T.Vector3();
  let previous=null,elapsed=0;
  return (mode,stage,dt)=>{
    const worker=nodes.find(node=>node.stage===stage)?.worker;
    companion.group.visible=Boolean(mode==='ranger'&&worker);
    if(!mode||!worker){previous=null;lamp.intensity=0;return;}
    const key=mode+stage;
    const cut=key!==previous;
    elapsed=cut?0:elapsed+dt;
    previous=key;
    target.copy(worker.group.position);target.y+=1.22;
    offset.fromArray(stations[stage]);
    if(mode==='ranger'){
      offset.multiplyScalar(.86);
      target.y+=.13;
    }
    const pan=reduced?0:Math.sin(elapsed*.24)*.2;
    eye.copy(worker.group.position).add(offset);
    eye.y+=.38+pan*.21;eye.x+=pan;
    if(companion.group.visible){
      facing.subVectors(target,eye);facing.y=0;facing.normalize();
      across.set(facing.z,0,-facing.x);
      const guide=companion.group;
      guide.position.copy(eye).addScaledVector(facing,.92).addScaledVector(across,.5);
      guide.position.y=worker.group.position.y;
      guide.rotation.y=Math.atan2(facing.x,facing.z);
      companion.pose('rest',0);
    }
    // Cut across opaque walls, then dolly within each room.
    const blend=cut||reduced?1:1-Math.exp(-dt*5);
    camera.position.lerp(eye,blend);
    look.lerp(target,blend);
    camera.lookAt(look);
    lamp.position.copy(eye).lerp(look,.44);
    lamp.position.y+=.55;
    lamp.position.x+=.62;
    lamp.intensity=['scout','verify'].includes(stage)?5.6:2.2;
    camera.fov=mode==='ranger'?66:54-(reduced?0:4*Math.min(elapsed/5,1));
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  };
}

export function createWatchWorld({scene,camera,nodes,explorer,controls,canvas,reduced}){
  let data={runs:[],shifts:[]},run=null,cursor=null,mode='',stage=null,count=0;
  let clock=nightClock(data,run),expiry=0,sequence='',stride=0,trail=[],lastPrint='';
  let replayTime=0;
  function acting(node){
    if(cursor)return node.stage===stage&&node.state==='completed';
    return node.stage===stage&&node.state==='active';
  }
  const prints=bootprints(scene),defend=fortify(scene),film=cameraRig(scene,camera,nodes,reduced);
  const table=warTable(scene);
  const repo=()=>run?.repository??realms.find(r=>r.id===$('stronghold').value)?.repo;
  function announce(){
    let phase='Night';
    if(clock.phase<.22)phase='Dusk';
    if(clock.phase>=.78)phase='Dawn';
    $('night-phase').textContent=phase+' · '+clock.label;
    $('sky-progress').value=clock.phase;
    $('siege').hidden = !count;
    const context=run?.status==='running'?'Patrol':'Recorded';
    $('siege').textContent=(cursor?'Replay':context)+' · '+count+' critical ↗';
    $('cinema-caption').hidden = !mode;
    let source=stage?'Live':'Standby';
    if(cursor)source='Replay';
    const label=mode==='ranger'?'Ranger':'Spectator';
    const caption=cursor?$('director-caption').textContent:'Waiting for an agent';
    $('cinema-label').textContent=label+' · '+source+' · '+(names[stage]??caption);
    $('cinema-time').textContent=phase+' · '+clock.label;
    $('cinema-inspect').disabled = !stage;
    $('cinema-pause').hidden = !cursor;
    $('cinema-pause').textContent=$('director-playpause').textContent;
    $('cinema-replay').hidden=Boolean(cursor||stage||!run?.events?.length);
    $('replay-here').disabled = !run?.events?.length;
    for(const b of document.querySelectorAll('[data-direct]'))b.setAttribute('aria-pressed',String(mode===b.dataset.direct));
  }
  function refresh(){
    const record=cursor?.record??run;
    clock=nightClock(data,record,cursor);
    const event=cursor?.events.at(-1);
    stage=cursor?event?.stage:activeStage(record,data.updatedAt);
    if(!cursor&&stage)expiry=performance.now()+30000-(Date.parse(data.updatedAt)-Date.parse(record.activity.at));
    const key=cursor?record.id+'-'+cursor.events.length:'';
    if(sequence!==key){
      replayTime=cursor?.playing?0:1.8;
      sequence=key;
      lastPrint='';
    }
    if(cursor&&record.stages?.[stage]?.status==='skipped')stage=null;
    count=threats(record,cursor).length;
    trail=snowTrail(cursor,record);
    if($('atlas').open)renderAtlas(data);
    announce();
  }
  function direct(next){
    if(mode===next)return;
    mode=next;
    if(mode){
      explorer.exit();
      delete $('fortress-scene').dataset.room;
      $('camera-exit-room').hidden=true;
      $('camera-station').value='';
      controls.reset();
      $('castle-tools').classList.remove('rail-open');
      $('castle-tools').classList.add('rail-dismissed');
      $('castle-tools-toggle').setAttribute('aria-expanded','false');
      canvas.focus({preventScroll:true});
    }else{
      camera.fov=47;camera.updateProjectionMatrix();
    }
    announce();
  }
  function manual(){if(mode)direct('');}
  for(const b of document.querySelectorAll('[data-direct]'))b.onclick=()=>{
    direct(b.dataset.direct);
    if(!cursor&&$('follow-watch').getAttribute('aria-pressed')==='false')travel($('stronghold').value);
  };
  for(const b of document.querySelectorAll('[data-viewpoint],[data-camera],#reset-map,#camera-exit-room'))b.addEventListener('click',manual,true);
  $('camera-station').addEventListener('change',manual,true);
  canvas.addEventListener('keydown',e=>{if(['Escape','KeyV'].includes(e.code))manual();},true);
  canvas.addEventListener('wheel',manual,{passive:true});
  $('cinema-exit').onclick=()=>{if(cursor)$('director-stop').click();manual();};
  $('cinema-pause').onclick=()=>$('director-playpause').click();
  $('cinema-inspect').onclick=()=>{if(stage)document.dispatchEvent(new CustomEvent('watch:inspect',{detail:stage}));};
  $('cinema-replay').onclick=$('replay-here').onclick=()=>replayRun(run);
  $('siege').onclick=()=>document.dispatchEvent(new CustomEvent('nightwatch:inspect-run',{detail:{runId:run.id,kind:'critical'}}));
  $('map-open').onclick=()=>{renderAtlas(data);$('atlas').showModal();};
  $('records-open').onclick=()=>{renderLibrary(data,repo());$('records').showModal();};
  $('folio-kind').onchange=()=>renderLibrary(data,repo());
  document.addEventListener('watch:frame',e=>{
    const start = !cursor&&e.detail;
    cursor=e.detail;
    if(start&&!mode)direct('spectator');
    if(!cursor)manual();
    refresh();
  });
  document.addEventListener('nightwatch:evidence',e=>{
    data=e.detail.data;run=e.detail.run;
    table(data);refresh();
  });
  function frame(dt,now){
    if(stage&&!cursor&&now>expiry){stage=null;announce();}
    if(cursor?.playing)replayTime+=dt;
    stride=reduced?1:Math.min(1,replayTime/1.6);
    const printKey=sequence+'-'+Math.floor(stride*8);
    if(lastPrint!==printKey){
      prints(trail,nodes,stage,stride);
      lastPrint=printKey;
    }
    defend(count,dt,reduced);
    film(mode,stage,cursor&&!cursor.playing?0:dt);
    const watching=Boolean(mode&&stage);
    for(const node of nodes)node.group.visible = !explorer.playing()&&!watching;
    return {phase:clock.phase,watching,inside:watching&&['plan','build','report'].includes(stage)};
  }
  return {frame,acting,following:()=>Boolean(mode),siege:()=>count,
    time:t=>cursor?replayTime:t,trailPosition:()=>cursor?stride:null,
    paused:()=>Boolean(cursor&&!cursor.playing)};
}
