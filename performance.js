import * as T from '/NightWatch/vendor/three.module.js';
import {GLTFLoader} from '/NightWatch/addons/loaders/GLTFLoader.js';
import {clone} from '/NightWatch/addons/utils/SkeletonUtils.js';

import {buildPose} from '/NightWatch/motion.js';
const assets=new Map();
const grain=new Uint8Array(256*256*4);
for(let i=0;i<grain.length/4;i++){
  const x=i%256,y=Math.floor(i/256);
  const scratch=Math.sin(1.57*y+.32*Math.sin(x*.15))>.975?45:0;
  const v=151+31*Math.sin(2*x+y*.92)+23*Math.cos(x*1.22-y*2.22)+scratch;
  grain.set([v,v,v,255],i*4);
}
const patina=new T.DataTexture(grain,256,256);
patina.wrapS=patina.wrapT=T.RepeatWrapping;
patina.generateMipmaps=true;patina.minFilter=T.LinearMipmapLinearFilter;
patina.repeat.set(3,3);patina.needsUpdate=true;

function mantle(model){
  const geometry=new T.PlaneGeometry(1,1,22,18);
  const cloth=new T.MeshStandardMaterial({color:0x141c27,roughness:.93,side:T.DoubleSide,bumpMap:patina,bumpScale:.004});
  const cape=new T.Mesh(geometry,cloth);cape.castShadow=true;
  const chest=model.getObjectByName('Chest');
  chest.add(cape);
  const positions=geometry.attributes.position;
  const base=positions.array.slice();
  return (action,t)=>{
    const stride=action==='run'?.41:.22;
    const motion=['walk','run','climb'].includes(action)?stride:0;
    for(let i=0;i<positions.count;i++){
      const u=base[i*3],v=.5-base[i*3+1];
      const fold=Math.sin(39*u+v*2)*(.013+v*.021);
      const flutter=motion*v*v*Math.sin(t*6+u*4-v*2);
      const x=u*(.51+.33*v);
      const y=.19-1.32*v+.019*v*Math.sin(u*13)+Math.abs(flutter)*.23;
      const z=-.17-.15*v+u*u*.32+fold-motion*v+flutter*.45;
      positions.setXYZ(i,x,y,z);
    }
    positions.needsUpdate=true;
    geometry.computeVertexNormals();
  };
}
const loader=new GLTFLoader();
const motion=fetch('/NightWatch/assets/motion.json').then(response=>response.json());
const models={visitor:'black-knight',verify:'black-knight',scout:'plate-armour-knight',build:'plate-armour-knight'};
function costume(source){
  source.traverse(part=>{
    if(!part.isMesh)return;
    part.receiveShadow=true;part.castShadow=true;
    part.frustumCulled=false;
    const mat=part.material;
    if(/Plume/.test(mat.name))part.visible=false;
    if(mat.name==='Plate'){
      mat.color.setHex(0x657484);
      mat.roughnessMap=patina;mat.bumpMap=patina;mat.bumpScale=.0016;
    }
    if(/Plate|Mail/.test(mat.name)){
      mat.metalness=.72;mat.roughness=.6;mat.envMapIntensity=.84;
    }
    if(mat.name==='Cloth_Purple')mat.color.setHex(0x42536b);
  });
  return source;
}

export async function dress(group,role,makeProp){
  const id=models[role]??'knight-commander';
  if(!assets.has(id))assets.set(id,loader.loadAsync('/NightWatch/assets/'+id+'.glb').then(g=>costume(g.scene)));
  const [source,library]=await Promise.all([assets.get(id),motion]);
  const model=clone(source);
  const prop=makeProp(model.getObjectByName('Hand_R'),role);
  const pose=buildPose(model,library,prop);
  const cloth=id==='black-knight'?mantle(model):null;
  function play(action,t){
    pose(action,t);
    cloth?.(action,t);
  }
  const shadow=group.children[0];
  group.clear().add(shadow,model);
  play('rest',0);
  group.userData.costume=id;
  return play;
}
