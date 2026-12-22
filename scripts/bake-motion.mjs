// Usage: put the six CMU BVH files in motion-source/ and run node scripts/bake-motion.mjs
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {AnimationMixer,Vector3} from 'three';
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js';

const cuts={
  walk:['07_01',.34,1.12],run:['09_01',.14,.72],
  climb:['13_33',1.15,6.25],guard:['02_07',1.4,5.7],
  forge:['62_07',2.5,4.65],write:['79_31',1.18,2.4]
};
function bake([id,start,length]){
  const raw=readFileSync(join('motion-source',id+'.bvh'),'utf8');
  const {skeleton,clip}=new BVHLoader().parse(raw);
  const mixer=new AnimationMixer(skeleton.bones[0]);
  mixer.clipAction(clip).play();
  const position=name=>skeleton.getBoneByName(name).getWorldPosition(new Vector3());
  const axis=new Vector3(0,1,0);
  const frames=[];
  const count=Math.round(length*30);
  for(let i=0;i<count;i++){
    mixer.setTime(start+length*i/count);
    const lateral=position('LeftUpLeg').sub(position('RightUpLeg'));
    const yaw=Math.atan2(lateral.z,lateral.x);
    const sample=[];
    function aim(a,b){
      const v=position(b).sub(position(a)).normalize().applyAxisAngle(axis,yaw);
      sample.push(...v.toArray().map(n=>Math.round(1000*n)));
    }
    aim('LowerBack','Neck');aim('Neck','Head');
    for(const side of ['Left','Right']){
      aim(side+'Arm',side+'ForeArm');aim(side+'ForeArm',side+'Hand');
      aim(side+'UpLeg',side+'Leg');aim(side+'Leg',side+'Foot');
      aim(side+'Foot',side+'ToeBase');
    }
    frames.push(sample);
  }
  return {id,length,frames};
}
const library=Object.fromEntries(Object.entries(cuts).map(([key,cut])=>[key,bake(cut)]));
writeFileSync('web/assets/motion.json',JSON.stringify(library)+'\n');
