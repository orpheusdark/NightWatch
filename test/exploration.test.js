import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from 'three';

test('ranger walks, opens gates, climbs to the Wall and rides a summoned lift',async()=>{
  const hooks=registerHooks({
    resolve(specifier,context,next){
      if(specifier==='/vendor/three.module.js')return next('three',context);
      if(['/terrain.js','/ranger.js'].includes(specifier))return next(new URL('../web'+specifier,import.meta.url).href,context);
      return next(specifier,context);
    }
  });
  const {createExplorer}=await import('../web/exploration.js');
  hooks.deregister();
  const elements=new Map();
  const element=id=>{
    if(!elements.has(id))elements.set(id,{classList:{add(){},remove(){},toggle(){}},setAttribute(){}});
    return elements.get(id);
  };
  const first={dataset:{viewpoint:'first'},setAttribute(){}};
  globalThis.document={getElementById:element,querySelectorAll:s=>s==='[data-viewpoint]'?[first]:[]};
  globalThis.window=new EventTarget();
  try{
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(),canvas=new EventTarget();
    canvas.focus=()=>{};
    const sentinel=new T.Group();sentinel.position.set(15,19.35,-21.4);
    const game=createExplorer(scene,camera,canvas,[{stage:'verify',group:new T.Group(),worker:{group:sentinel}}],new T.Group());
    const player=scene.children.find(c=>c.userData.stage==='visitor').position;
    const key=(code,type='keydown')=>canvas.dispatchEvent(Object.assign(new Event(type),{code}));
    const advance=frames=>{for(let i=0;i<frames;i++)game.update(.05,i*.05);};
    first.onclick();
    key('KeyW');advance(10);key('KeyW','keyup');
    assert.ok(player.z<10);
    player.set(0,0,-5);
    key('KeyE');advance(16);key('KeyW');advance(13);key('KeyW','keyup');
    assert.ok(player.z< -6.5);
    player.set(11,0,-17.6);key('KeyE');advance(110);
    assert.equal(player.y,19.35);
    player.x=14.5;
    advance(1);assert.match(element('walk-action').textContent,/Call lift/);
    key('KeyE');advance(110);assert.equal(player.y,19.35);
    key('KeyE');advance(110);assert.equal(player.y,.03);
    key('KeyE');advance(110);assert.equal(player.y,19.35);
    player.x=11;key('KeyE');advance(110);assert.equal(player.y,.03);
    key('Escape');assert.equal(game.playing(),false);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
