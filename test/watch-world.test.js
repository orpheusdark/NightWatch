import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';

async function loadDirector(){
  const hooks=registerHooks({resolve(name,context,next){
    if(name==='/vendor/three.module.js')return next('three',context);
    if(['/ranger.js','/chronicle.js'].includes(name))return next(new URL('../web'+name,import.meta.url).href,context);
    return next(name,context);
  }});
  try{return (await import('../web/watch-world.js')).createWatchWorld;}
  finally{hooks.deregister();}
}

function surface(){
  const elements=new Map();
  const ui=new EventTarget();
  ui.getElementById=id=>{
    if(!elements.has(id))elements.set(id,Object.assign(new EventTarget(),{
      dataset:{},setAttribute(){},getAttribute(){return 'true';},classList:{add(){},remove(){}}
    }));
    return elements.get(id);
  };
  const spectator=ui.getElementById('spectator');
  spectator.dataset.direct='spectator';
  ui.querySelectorAll=selector=>selector==='[data-direct]'?[spectator]:[];
  return ui;
}

test('spectator follows live handoffs, releases a stale heartbeat and resets siege on clean evidence',async()=>{
  const createWatchWorld=await loadDirector();
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const nodes=['plan','build'].map((stage,i)=>{
    const group=new T.Group();
    group.position.set(18*i,0,2);
    return {stage,worker:{group},group:new T.Group(),state:'active'};
  });
  globalThis.document=surface();
  const el=document.getElementById;
  try{
    const canvas=Object.assign(new EventTarget(),{focus(){}});
    const world=createWatchWorld({scene,camera,nodes,canvas,controls:{reset(){}},explorer:{playing:()=>false,exit(){}},reduced:true});
    function publish(stage,issues){
      const at=new Date().toISOString();
      const run={id:'patrol',repository:'orpheusdark/NightWatch',status:'running',activity:{at,stage},startedAt:at,issues};
      document.dispatchEvent(new CustomEvent('nightwatch:evidence',{detail:{run,data:{updatedAt:at,runs:[run],shifts:[]}}}));
    }
    el('spectator').onclick();
    publish('plan',[{severity:'CRITICAL'}]);
    assert.equal(world.frame(.04,performance.now()).watching,true);
    assert.match(el('cinema-label').textContent,/Live · Great Hall/);
    assert.equal(world.siege(),1);
    const x=camera.position.x;
    publish('build',[]);
    world.frame(.04,performance.now());
    assert.ok(camera.position.x>x+10);
    assert.match(el('cinema-label').textContent,/Live · Forge/);
    assert.equal(world.siege(),0);
    assert.equal(world.frame(.04,performance.now()+31000).watching,false);
    assert.equal(world.acting(nodes[1]),false);
    assert.match(el('cinema-label').textContent,/Standby/);
  }finally{delete globalThis.document;}
});
