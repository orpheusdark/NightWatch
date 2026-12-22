import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as T from 'three';

const library=JSON.parse(readFileSync('web/assets/motion.json','utf8'));
function rig(name){
  const file=readFileSync('web/assets/'+name+'.glb');
  assert.equal(file.toString('ascii',0,4),'glTF');
  const data=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
  assert.match(data.asset.copyright,/CC BY 4.0/);
  const skeleton=data.nodes.map(n=>{
    const bone=new T.Bone();
    bone.name=n.name;
    if(n.translation)bone.position.fromArray(n.translation);
    return bone;
  });
  data.nodes.forEach((n,i)=>n.children?.forEach(index=>skeleton[i].add(skeleton[index])));
  const group=new T.Group();
  group.add(...skeleton.filter(b=>!b.parent));
  return group;
}

test('all three GLB skeletons retain finite poses through rest, mocap and return to rest',async()=>{
  const hooks=registerHooks({
    resolve(specifier,context,next){
      return next(specifier==='/vendor/three.module.js'?'three':specifier,context);
    }
  });
  const {buildPose}=await import('../web/motion.js');
  hooks.deregister();
  for(const id of ['black-knight','knight-commander','plate-armour-knight']){
    const model=rig(id);
    model.rotation.y=1.4;
    const prop=new T.Group();
    model.getObjectByName('Hand_R').add(prop);
    const play=buildPose(model,library,prop);
    let tick=0;
    for(const action of ['rest','walk','run','forge','guard','climb','write','rest']){
      const frames=library[action]?.frames??[];
      const hands=new Set();
      for(let i=0;i<frames.length+3;i++){
        play(action,tick++/30);
        model.updateMatrixWorld(true);
        model.traverse(b=>assert.ok(b.matrixWorld.elements.every(Number.isFinite),id+' '+action+' '+b.name));
        hands.add(prop.getWorldPosition(new T.Vector3()).y.toFixed(4));
      }
      if(action!=='rest')assert.ok(hands.size>3);
      assert.equal(prop.visible,['forge','write','guard'].includes(action));
    }
  }
});
