import * as THREE from '/vendor/three.module.js';

// The original northern stronghold is built from volumetric stone, ice,
// timber and terrain. All station coordinates are in the same world space.
export const stations = [
  { stage: 'scout', x: -19, y: 10.3, z: -12, ground: 9.5 },
  { stage: 'plan', x: 0, y: 2.2, z: 8, ground: 0 },
  { stage: 'build', x: 18, y: 2.8, z: 7.5, ground: 0 },
  { stage: 'verify', x: 15, y: 20.5, z: -23, ground: 19.35 },
  { stage: 'report', x: -16, y: 5, z: 9, ground: 0 }
];

export const interiors = {
  plan: { x: 0, z: -10.7, ground: .18, camera: [1.85,1.3,-10.7], radius: 4.15, theta: -.39, bounds: [-4.65,4.65,-13.65,-6.35], worker: [2.85,-10.7] },
  build: { x: 18, z: 2.7, ground: .18, camera: [16.45,1.36,3.9], radius: 3.25, theta: 1.96, bounds: [13.95,22.05,.28,5.72], worker: [16.45,3.9] },
  report: { x: -11, z: .8, ground: .15, camera: [-10.9,1.25,.53], radius: 2.56, theta: .96, bounds: [-13.59,-8.41,-1.19,3.19], worker: [-10.7,.85] }
};

let seed = 7293;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const range = (min, max) => min + random() * (max - min);

function material(color, roughness = .9, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function masonryTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#292d30'; ctx.fillRect(0,0,512,512);
  for (let row=0;row<12;row++) {
    const offset = row % 2 ? -42 : 0;
    for (let col=-1;col<7;col++) {
      const x=col*86+offset, y=row*43, shade=Math.round(range(58,102));
      ctx.fillStyle = 'rgb('+shade+','+(shade+3)+','+(shade+4)+')';
      ctx.fillRect(x+2,y+2,82,39);
      ctx.fillStyle = '#a1a9ac38'; ctx.fillRect(x+3,y+3,80,3);
      ctx.fillStyle = '#0b10175a'; ctx.fillRect(x+3,y+36,80,4);
      for (let chip=0;chip<12;chip++) {
        ctx.fillStyle = random()>.5 ? '#d1dbe112' : '#07101726';
        ctx.fillRect(x+range(5,77),y+range(5,33),range(2,18),range(1,5));
      }
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace; texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

function snowTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#c1cbd1';ctx.fillRect(0,0,256,256);
  for(let i=0;i<2200;i++){
    const v=Math.floor(range(145,240));ctx.fillStyle='rgba('+v+','+(v+5)+','+Math.min(255,v+13)+',.22)';
    ctx.fillRect(range(0,256),range(0,256),range(1,5),range(1,5));
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(30,30);
  return texture;
}

function glacierTexture(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=768;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#91b7cd';ctx.fillRect(0,0,512,768);
  for(let i=0;i<240;i++){
    const x=range(0,512),w=range(1,12);
    const line=ctx.createLinearGradient(x,0,x+w,0);
    line.addColorStop(0,'#203c5440');line.addColorStop(.52,'#c1e7f470');line.addColorStop(1,'#203c5440');
    ctx.fillStyle=line;ctx.fillRect(x,0,w,768);
  }
  for(let i=0;i<180;i++){
    const x=range(0,512),y=range(0,768);
    ctx.strokeStyle=random()>.66?'#d9f6fb95':'#34597765';ctx.lineWidth=range(.7,2.5);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+range(-12,14),y+range(20,90));ctx.lineTo(x+range(-18,22),y+range(90,170));ctx.stroke();
  }
  for(let i=0;i<3500;i++){
    ctx.fillStyle=random()>.5?'#d2edfc18':'#223f552a';ctx.fillRect(range(0,512),range(0,768),range(1,5),range(2,14));
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;
  return texture;
}

// CC0 photographic material maps from Poly Haven. Instance-aware UV scaling
// keeps stone courses and timber grain at a credible physical size.
function photographicMaterial(mat, name, repeat) {
  const loader=new THREE.TextureLoader();
  function load(map,isColor=false) {
    const texture=loader.load('/assets/'+name+'-'+map+'.jpg');
    if(isColor)texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=8;
    return texture;
  }
  mat.map=load('diffuse',true);mat.normalMap=load('nor_gl');mat.roughnessMap=load('rough');
  mat.normalScale.set(.82,.82);
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_INSTANCING
vec3 instanceSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vec2 physicalUV = abs(normal.x) > .5 ? vec2(instanceSize.z,instanceSize.y) :
  abs(normal.y) > .5 ? vec2(instanceSize.x,instanceSize.z) : vec2(instanceSize.x,instanceSize.y);
physicalUV=max(physicalUV * ${repeat.toFixed(2)}, vec2(.32));
#ifdef USE_MAP
vMapUv *= physicalUV;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv *= physicalUV;
#endif
#ifdef USE_ROUGHNESSMAP
vRoughnessMapUv *= physicalUV;
#endif
#endif`);
  };
  mat.customProgramCacheKey=()=>name+'-'+repeat;
}

export function createFortress(scene,training=false) {
  seed=7293;
  const stone=material(training?0xb18b66:0x9ea8ac), snow=material(0xb5c6d3), wood=material(0x524237), roof=material(training?0x823827:0x29343b);
  const trim=material(0x3e4a53), iron=material(0x272f34,.55,.55), bark=material(0x665954);
  const stoneMap=masonryTexture();
  stone.map=stoneMap;stone.bumpMap=stoneMap;stone.bumpScale=.12;
  photographicMaterial(stone,'stone',.72);photographicMaterial(wood,'timber',.65);
  const glow=new THREE.MeshStandardMaterial({color:0xc96c1a,emissive:0xff8c28,emissiveIntensity:1.6,roughness:.75});
  const soot=material(0x172029);
  const groundMat=material(0xc8d9e7);groundMat.map=snowTexture();groundMat.vertexColors=true;
  photographicMaterial(groundMat,'snow',.5);
  for(const texture of [groundMat.map,groundMat.normalMap,groundMat.roughnessMap])texture.repeat.set(58,53);
  photographicMaterial(snow,'snow',.5);
  const up=new THREE.Vector3(0,1,0);
  const unit=new THREE.BoxGeometry(1,1,1);
  const batches=new Map();

  // Shared instances keep the detailed settlement inexpensive to draw.
  function block(mat,x,y,z,w,h,d,angle=0) {
    if(!batches.has(mat)) batches.set(mat,[]);
    const dummy=new THREE.Object3D();
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=angle;dummy.updateMatrix();
    batches.get(mat).push(dummy.matrix.clone());
  }
  function add(geometry,mat,x,y,z,angle=0) {
    const mesh=new THREE.Mesh(geometry,mat);mesh.position.set(x,y,z);mesh.rotation.y=angle;
    mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;
  }
  function cylinder(mat,x,y,z,top,bottom,height,sides=12) {
    return add(new THREE.CylinderGeometry(top,bottom,height,sides),mat,x,y,z);
  }
  function branch(a,b,r1,r2,mat) {
    const delta=b.clone().sub(a),center=a.clone().lerp(b,.5);
    const mesh=cylinder(mat,center.x,center.y,center.z,r2,r1,delta.length(),7);
    mesh.quaternion.setFromUnitVectors(up,delta.normalize());
  }
  function terrainHeight(x,z) {
    const distance=Math.max(Math.abs(x)-35,Math.abs(z+3)-32,0);
    if(distance===0)return 0;
    const ridge=Math.sin(x*.12)*Math.cos(z*.095)+.32*Math.sin(x*.37+z*.24)+.18*Math.cos(z*.68-x*.48);
    return Math.min(17,distance*.19)*Math.max(.12,1.05+ridge);
  }
  const terrain=new THREE.PlaneGeometry(220,192,112,96);
  terrain.rotateX(-Math.PI/2);
  const position=terrain.attributes.position;
  const terrainColors=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    position.setY(i,terrainHeight(x,z));
    const shade=.83+random()*.17;terrainColors.push(shade,shade,shade);
  }
  terrain.setAttribute('color',new THREE.Float32BufferAttribute(terrainColors,3));terrain.computeVertexNormals();
  const ground=add(terrain,groundMat,0,-.07,0);ground.castShadow=false;

  // The Wall curves across the settlement. Each ice section has a grooved,
  // jagged surface with varying height and thickness.
  const glacierMap=glacierTexture();
  function glacier(begin,end) {
    const columns=Math.ceil((end-begin)/.74),rows=14;
    const vertices=[],colors=[],indices=[],uvs=[];
    const faceColors=[new THREE.Color(0x34536c),new THREE.Color(0x86a9be),new THREE.Color(0xb5d6e4)];
    for(let side=0;side<2;side++){
      for(let column=0;column<=columns;column++){
        const x=begin+(end-begin)*column/columns;
        const height=18.4+1.1*Math.sin(x*.17)+.7*Math.sin(x*.56);
        const ridge=.83*Math.sin(x*1.9)+.24*Math.sin(x*4.6)+range(-.22,.22);
        for(let row=0;row<=rows;row++){
          const t=row/rows,y=t*height;
          const z=-25+(side===0?1:-1)*(2.8-t*.8+ridge*(.7+.3*Math.sin(y*.6)));
          vertices.push(x,y,z);uvs.push(x/12,y/18);
          const color=faceColors[0].clone().lerp(faceColors[1],.3+t*.55+range(-.15,.15));
          color.lerp(faceColors[2],Math.pow(t,5)*.35);
          color.multiplyScalar(.78+.22*Math.cos(x*1.8)+range(.05,.2));
          colors.push(color.r,color.g,color.b);
        }
      }
    }
    const stride=rows+1,offset=(columns+1)*stride;
    function quad(a,b,c,d){indices.push(a,b,d,a,d,c);}
    for(let c=0;c<columns;c++){
      for(let r=0;r<rows;r++){
        const a=c*stride+r,b=(c+1)*stride+r;
        quad(a,b,a+1,b+1);quad(offset+b,offset+a,offset+b+1,offset+a+1);
      }
      const a=c*stride+rows,b=(c+1)*stride+rows;
      quad(a,b,offset+a,offset+b);
    }
    for(const c of [0,columns]){
      for(let r=0;r<rows;r++){const a=c*stride+r;quad(a,offset+a,a+1,offset+a+1);}
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const glacierMat=new THREE.MeshStandardMaterial({vertexColors:true,map:glacierMap,bumpMap:glacierMap,bumpScale:.32,roughness:.69,metalness:.08,side:THREE.DoubleSide});
    add(geometry,glacierMat,0,0,0);
  }
  glacier(-72,-3.1);glacier(3.1,72);
  for(let x=-69;x<69;x+=2.3){
    if(Math.abs(x)<4)continue;
    const height=18.4+1.1*Math.sin(x*.17)+.7*Math.sin(x*.56);
    block(snow,x,height+.1,-25,2.45,.22,3.4);
    if(Math.abs(x)<30)block(wood,x,height+.55,-23.7,1.8,.8,.18);
  }

  function battlements(x,y,z,w,d) {
    for(let i=-w/2+.6;i<w/2;i+=1.4){
      for(const side of [-1,1]){block(stone,x+i,y+.5,z+side*d/2, .8,1,.66);block(snow,x+i,y+1.025,z+side*d/2,.84,.15,.7);}
    }
    for(let i=-d/2+1.2;i<d/2-.6;i+=1.4){
      for(const side of [-1,1]){block(stone,x+side*w/2,y+.5,z+i,.66,1,.8);block(snow,x+side*w/2,y+1.025,z+i,.7,.15,.84);}
    }
  }
  function windowFront(x,y,z,side=1) {
    block(trim,x,y,z, .73,1.38,.16);
    for(const edge of [-1,1])block(wood,x+edge*.39,y,z+side*.14,.095,1.52,.16);
    block(wood,x,y+.74,z+side*.14,1.08,.17,.29);
    block(snow,x,y+.85,z+side*.14,1.12,.07,.32);
    for(const edge of [-1,1])block(iron,x+edge*.15,y,z+side*.19,.024,1.08,.04);
    block(glow,x,y,z+side*.1,.49,1.04,.12);
    block(iron,x,y,z+side*.18,.065,1.14,.09);
    block(iron,x,y,z+side*.18,.55,.075,.09);
    block(stone,x,y-.69,z+side*.09,.95,.13,.36);
  }
  function door(x,z,width=1.6,height=2.6) {
    block(trim,x,height*.5,z,width+.34,height+.25,.20);
    block(wood,x,height*.48,z+.14,width,height*.96,.24);
    for(let i=-width*.38;i<width*.43;i+=.28)block(iron,x+i,height*.48,z+.29,.035,height*.94,.06);
    for(const y of [.4,height*.66])block(iron,x,y,z+.31,width,.09,.07);
  }
  function tower(x,z,w,d,h) {
    block(stone,x,h/2,z,w,h,d);
    block(trim,x,.45,z,w+.5,.9,d+.5);
    for(const sideX of [-1,1])for(const sideZ of [-1,1]){
      block(stone,x+sideX*w*.5,h*.51,z+sideZ*d*.5,.42,h*.94,.42);
      block(trim,x+sideX*w*.5,h-.8,z+sideZ*d*.5,.63,.25,.63);
    }
    for(const side of [-1,1]){
      for(let u=-w/2+.35;u<w/2;u+=.82){
        block(wood,x+u,h-.52,z+side*(d/2+.19),.22,.82,.47);
        block(iron,x+u,h-.71,z+side*(d/2+.44),.25,.09,.07);
      }
      for(let y=1.35;y<h-1.1;y+=1.4){
        block(stone,x+side*w/2,y,z+d/2,.67,.32,.57);
      }
    }
    door(x,z+d/2+.08,1.25,2.1);
    for(let y=2.6;y<h-1;y+=3.1){
      windowFront(x,y,z+d/2+.02);
      windowFront(x,y,z-d/2-.02,-1);
      block(stone,x,y+1,z,w+.19,.13,d+.19);
    }
    block(stone,x,h-.05,z,w+.6,.55,d+.6);
    block(snow,x,h+.25,z,w+.66,.15,d+.66);
    battlements(x,h+.15,z,w+.35,d+.35);
  }
  const frostTrim=material(0xbad9e9,.28,.12);
  function gable(x,z,w,d,h,room=false) {
    if(room) {
      const thickness=.38, opening=1.8;
      block(stone,x,h/2,z-d/2,w,h,thickness);
      for(const side of [-1,1]) {
        block(stone,x+side*w/2,h/2,z,thickness,h,d);
        block(stone,x+side*(opening+w)/4,h/2,z+d/2,(w-opening)/2,h,thickness);
      }
      block(stone,x,(h+2.5)/2,z+d/2,opening,h-2.5,thickness);
      block(wood,x,.08,z,w-.36,.16,d-.36);
      for(let dx=-w/2+.5;dx<w/2;dx+=1.35) {
        block(wood,x+dx,.19,z,.055,.035,d-.43);
        block(wood,x+dx,h-.25,z,.22,.27,d-.3);
      }
    } else block(stone,x,h/2,z,w,h,d);
    if(!room)block(trim,x,.32,z,w+.2,.64,d+.25);
    const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(0,w*.34);shape.lineTo(w/2,0);shape.closePath();
    const gableGeom=new THREE.ExtrudeGeometry(shape,{depth:d+.7,bevelEnabled:false});
    add(gableGeom,roof,x,h,z-d/2-.35);
    const slope = Math.atan(.68), roofLength=Math.hypot(w/2,w*.34);
    for(const side of [-1,1]){
      const slab=add(new THREE.BoxGeometry(roofLength+.3,.18,d+.9),snow,x+side*w/4,h+w*.17+.08,z);
      slab.rotation.z=-side*slope;
      const eave=add(new THREE.BoxGeometry(roofLength+.38,.12,d+1.04),wood,x+side*w/4,h+w*.17-.06,z);
      eave.rotation.z=-side*slope;
    }
    for(let dx=-w/2+1.3;dx<w/2-.5;dx+=2.2){
      if(!room||Math.abs(dx)>1.3)windowFront(x+dx,h*.58,z+d/2+.1);
      windowFront(x+dx,h*.58,z-d/2-.1,-1);
    }
    if(!room)door(x,z+d/2+.09,1.3,2.1);
    const front=z+d/2;
    if(room){
      for(const side of [-1,1]){
        block(wood,x+side*1.065,1.43,front+.24,.26,2.86,.36);
        block(stone,x+side*1.065,.29,front+.25,.39,.58,.46);
        for(const y of [.65,2.23])block(iron,x+side*1.065,y,front+.24,.29,.11,.4);
        block(wood,x+side*1.32,2.81,front+.61,.19,.23,1.63);
        block(wood,x+side*1.32,2.46,front+.29,.19,.76,.24);
      }
      block(wood,x,2.96,front+.65,3.45,.17,1.68);
      block(snow,x,3.09,front+.65,3.52,.12,1.73);
      block(wood,x,2.66,front+.27,2.58,.24,.34);
      for(let i=-1.55;i<=1.55;i+=.19){
        const length=range(.06,.39);
        block(frostTrim,x+i,2.91-length/2,front+1.43,.037,length,.049);
      }
    }
    for(let u=-w/2+.2;u<w/2;u+=.46){
      const rise=(w/2-Math.abs(u))*.68;
      block(wood,x+u,h+rise*.48,front+.15,.092,Math.max(.13,rise),.14);
    }
    for(let u=-w/2+.25;u<w/2;u+=.36){
      const icicle=range(.05,.48);
      block(frostTrim,x+u,h+Math.max(0,w/2-Math.abs(u))*.68-icicle*.5,front+.46,.042,icicle,.055);
    }
    for(const side of [-1,1]){
      block(wood,x+side*(w/2-.28),h*.55,z+d/2+.21,.18,h*.82,.18);
      block(trim,x+side*(w/2-.25),.65,z+d/2+.15,.48,1.28,.28);
    }
    block(wood,x,h-.15,z+d/2+.18,w,.17,.17);
    block(wood,x,h+w*.34+.13,z,.24,.21,d+1);
    for(const side of [-1,1]){
      for(let along=-d/2;along<d/2;along+=.57){
        const edgeWidth=range(.11,.27),edgeHeight=range(.09,.23);
        block(snow,x+side*(w/2+.12),h+.03,z+along,edgeWidth,edgeHeight,range(.35,.66));
      }
    }
    for(let dx=-w/2+.4;dx<w/2;dx+=.72){
      const y=h+w*.34-Math.abs(dx)*.68;
      block(roof,x+dx,y-.22,z+d/2+.25,.13,.45,.16);
    }
  }

  // The stronghold, black keep, gatehouse and outlying station buildings.
  tower(-19,-12,4.8,4.8,9.2);
  tower(-8,-10,5.2,5.3,training?6.2:12.4);
  if(training){
    for(const x of [-8,8]){
      for(let i=0;i<11;i++)cylinder(wood,x-2.4+i*.48,1.8,-7.4,.2,.23,3.6,9);
      block(wood,x,3.5,-7.2,5.4,.32,.3);
      block(material(0x9e3923),x,3.4,-6.98,1.65,3,.07);
      block(iron,x,3.5,-6.9,.13,1.65,.09);
      block(iron,x,4.02,-6.9,.82,.1,.09);
    }
  }
  tower(8,-10,5.5,5.3,training?6.2:12.9);
  gable(0,-10,10.4,8,10,true);
  for(const side of [-1,1]){
    block(trim,side*2.1,2.6,-5.58,.72,5.2,.65);
    block(stone,side*2.1,5.25,-5.58,1.05,.36,.85);
    block(iron,side*3.45,7.4,-5.49,.15,3.5,.15);
  }
  // Original sable standards on the keep, with bronze sword insignia.
  const bannerMat=material(0x171e26);
  for(const x of [-3.4,3.4]){
    block(wood,x,8.9,-5.42,1.65,.11,.18);
    block(bannerMat,x,7.55,-5.42,1.38,2.5,.09);
    block(iron,x,7.55,-5.33,.10,1.5,.04);
    block(iron,x,7.92,-5.33,.47,.11,.04);
  }
  tower(-5,-15,4.5,4.5,15.4);
  tower(5,-15,4.2,4.5,14.6);
  gable(18,3,8.8,6,3.6,true);
  gable(-20,-1,5.5,7,3.8);
  gable(-11,1,5.8,5,3.7,true);
  gable(11,-2,5.8,7,4.4);
  gable(19,-11,6.2,5.7,4);
  const parchment=material(0xb49b70), book=material(0x603c36), embers=new THREE.MeshStandardMaterial({color:0xff6b1f,emissive:0xf84c09,emissiveIntensity:3.0});
  const cloth=material(0x22242a);
  const paperCanvas=document.createElement('canvas');paperCanvas.width=768;paperCanvas.height=384;
  const paperCtx=paperCanvas.getContext('2d');
  paperCtx.fillStyle='#bca16c';paperCtx.fillRect(0,0,768,384);
  for(let i=0;i<5200;i++){paperCtx.fillStyle=random()>.5?'#fff2c113':'#593f1821';paperCtx.fillRect(range(0,768),range(0,384),range(1,9),range(1,5));}
  paperCtx.strokeStyle='#493521';paperCtx.lineWidth=3;paperCtx.strokeRect(16,16,736,352);paperCtx.strokeRect(24,24,720,336);
  paperCtx.fillStyle='#493521';paperCtx.font='bold 22px Georgia';paperCtx.fillText('THE WATCH',42,58);
  paperCtx.font='12px Georgia';paperCtx.fillText('SURVEY OF THE NORTHERN KEEP',42,79);
  paperCtx.strokeStyle='#755535';paperCtx.lineWidth=2;
  paperCtx.strokeRect(220,115,315,190);paperCtx.strokeRect(255,145,238,123);
  for(const [x,y] of [[225,120],[530,120],[225,300],[530,300]]){paperCtx.strokeRect(x-18,y-18,36,36);paperCtx.beginPath();paperCtx.moveTo(x-12,y-12);paperCtx.lineTo(x+12,y+12);paperCtx.moveTo(x-12,y+12);paperCtx.lineTo(x+12,y-12);paperCtx.stroke();}
  paperCtx.beginPath();paperCtx.moveTo(105,104);paperCtx.lineTo(105,200);paperCtx.moveTo(56,154);paperCtx.lineTo(154,154);paperCtx.stroke();paperCtx.font='14px Georgia';paperCtx.fillText('N',101,98);
  for(let y=122;y<300;y+=18){paperCtx.beginPath();paperCtx.moveTo(570,y);paperCtx.lineTo(680+range(-12,20),y);paperCtx.stroke();}
  const paperTexture=new THREE.CanvasTexture(paperCanvas);paperTexture.colorSpace=THREE.SRGBColorSpace;
  const chartMat=material(0xffffff);chartMat.map=paperTexture;
  function table(x,z,w,d) {
    block(wood,x,.94,z,w,.18,d);
    for(const sx of [-1,1])for(const sz of [-1,1])block(wood,x+sx*(w/2-.16),.48,z+sz*(d/2-.16),.18,.83,.18);
  }
  function candle(x,y,z) {
    cylinder(parchment,x,y+.11,z,.045,.052,.22,10);
    cylinder(embers,x,y+.25,z,.025,.036,.10,7);
  }
  function chair(x,z,angle=0) {
    block(wood,x,.48,z,.48,.12,.48,angle);
    block(wood,x,.85,z-.23,.48,.66,.10,angle);
    for(const sx of [-1,1])for(const sz of [-1,1])block(wood,x+sx*.19,.22,z+sz*.19,.075,.44,.075);
  }
  function roomTorch(x,y,z) {
    block(iron,x,y-.18,z,.10,.45,.10);
    cylinder(iron,x,y,z,.15,.08,.18,8);
    cylinder(embers,x,y+.16,z,.035,.09,.25,8);
  }
  // Great hall: handcrafted oak strategy table, parchment map, benches,
  // arched hearth and hanging black standards.
  table(0,-10.5,4.9,1.9);
  block(chartMat,0,1.055,-10.5,2.95,.025,1.2);
  for(const [x,z] of [[-.8,-10.6],[.35,-10.8],[.7,-10.2]])cylinder(iron,x,1.13,z,.065,.09,.14,8);
  for(let x=-1.8;x<=1.8;x+=.9){chair(x,-12.0);chair(x,-8.95,Math.PI);}
  for(const x of [-2,2]){candle(x,1.04,-10.68);candle(x,1.04,-10.15);}
  block(stone,0,1.1,-13.55,2.5,2.2,.6);block(soot,0,.66,-13.20,1.65,1.25,.10);
  for(let x=-.5;x<=.5;x+=.28)block(embers,x,.16,-13.06,.30,.23,.24);
  block(stone,0,2.23,-13.16,2.7,.25,.9);
  for(let i=0;i<9;i++){
    const angle=i*Math.PI/8;
    const arch=add(new THREE.BoxGeometry(.30,.40,.42),stone,Math.cos(angle)*.98,1.02+Math.sin(angle)*.8,-13.05);
    arch.rotation.z=angle-Math.PI/2;
  }
  for(const z of [-13.12,-12.92]){
    const log=cylinder(wood,.06,.19,z,.11,.13,1.02,8);log.rotation.z=Math.PI/2;
  }
  for(const x of [-4.3,4.3])for(const z of [-12.7,-7.2])roomTorch(x,2.35,z);
  for(const x of [-3.3,3.3]){block(cloth,x,4.15,-13.69,1.5,3,.06);block(iron,x,4.22,-13.62,.10,1.8,.04);}
  // Forge: a real working bay with anvil, firebox, bellows and tool rack.
  block(stone,18,.64,.55,2.5,1.26,1.8);block(soot,18,1.25,.52,1.65,.12,1.18);
  for(let x=17.35;x<18.8;x+=.32)block(embers,x,1.32,.55,.27,.16,.36);
  block(stone,18,2.25,.05,2.6,1.9,.45);
  cylinder(wood,16.5,.48,3.2,.55,.62,.96,10);
  block(iron,16.5,1.04,3.2,.75,.15,.46);
  block(iron,16.5,1.20,3.2,1.02,.18,.42);
  const horn=add(new THREE.ConeGeometry(.20,.52,6),iron,17.15,1.19,3.2);horn.rotation.z=-Math.PI/2;
  block(wood,20.85,.52,3.5,.65,1.03,2.0);
  block(iron,20.85,1.05,3.5,.53,.065,1.85);
  for(let i=0;i<5;i++){block(iron,20.6,1.65,2.8+i*.35,.06,.61,.06);block(wood,20.6,1.55,2.8+i*.35,.12,.18,.12);}
  table(19.3,4.4,1.1,.7);candle(19.3,1.04,4.4);
  // Ravenry: evidence desk, shelves full of scrolls, wax seals and perches.
  table(-11,-.25,2.3,1.0);chair(-11,.78);
  block(chartMat,-11,1.045,-.25,1.35,.025,.54);candle(-11.82,1.04,-.40);
  for(let y=.52;y<2.8;y+=.7){
    block(wood,-13.52,y,1, .31,.14,3.9);
    for(let z=-.5;z<2.8;z+=.28)block(book,-13.39,y+.25,z,.22,.35,.21);
  }
  for(let i=0;i<4;i++){const scroll=cylinder(parchment,-10.55+i*.28,1.12,-.04,.065,.065,.4,10);scroll.rotation.z=Math.PI/2;}
  roomTorch(-8.6,2.22,1.5);
  // Quarry-inspired timber lift beside the ice wall, with cross braces and a cage.
  for(const x of [12.7,16.3])for(const z of [-20.8,-18.8])block(wood,x,9.9,z,.34,19.8,.34);
  for(let y=2;y<18.9;y+=2.4){
    for(const z of [-20.8]) {
      block(wood,14.5,y,z,3.95,.27,.28);
      branch(new THREE.Vector3(13,y-2,z),new THREE.Vector3(16,y,z),.095,.095,wood);
    }
    block(wood,12.7,y,-19.8,.28,.28,2.25);block(wood,16.3,y,-19.8,.28,.28,2.25);
  }
  cylinder(iron,14.5,22.5,-19.8,.51,.51,.19,18).rotation.z=Math.PI/2;
  block(wood,14.5,22,-19.8,4,.29,.35);
  for(const x of [12.7,16.3])block(wood,x,20.8,-19.8,.25,2.55,.25);
  block(iron,15.56,10.9,-20.45,.065,17.65,.065);
  // Outer curtain walls with regularly spaced towers, merlons and a gate.
  for(const side of [-1,1]){
    block(stone,side*24,2.15,0,1.6,4.3,33);
    battlements(side*24,4.3,0,1.65,33);
    tower(side*24,16,4.2,4.2,6.3);
    block(stone,side*14,2.15,16,20,4.3,1.65);
    battlements(side*14,4.3,16,20,1.7);
    tower(side*4,16,3.4,3.2,5.6);
  }
  block(stone,0,4.1,16,6.7,1.4,2.1);
  battlements(0,4.8,16,6.7,2.1);
  // Wall gatehouse, timber portcullis and an accessible upper parapet.
  tower(-4.8,-23,3.1,4.4,6.3);tower(4.8,-23,3.1,4.4,6.3);
  block(stone,0,5.3,-23,6.5,1.9,4.2);
  block(wood,0,2.35,-24.9,5.8,4.7,.32);
  for(let i=-2.7;i<=2.7;i+=.48)block(iron,i,2.4,-24.64,.09,4.8,.12);
  block(iron,0,2.2,-24.58,5.8,.12,.1);
  block(iron,0,3.75,-24.58,5.8,.12,.1);
  for(let step=0;step<33;step++){
    block(wood,22-step*.16,.28+step*.56,-20.1,.56,.27,2.35);
    if(step%4===0){
      block(wood,22-step*.16,(.28+step*.56)/2,-20.1,.26,.28+step*.56,.28);
      for(const side of [-1,1])block(wood,22-step*.16,.9+step*.56,-20.1+side*1.12,.11,1.25,.11);
    }
    block(snow,22-step*.16,.43+step*.56,-20.1,.52,.055,2.22);
  }
  block(wood,15,19.15,-23,5.4,.35,3.9);
  block(wood,16.83,19.82,-21.2,1.7,.9,.18);
  const frostMat=new THREE.MeshStandardMaterial({color:0x6e9fbe,map:glacierMap,roughness:.72});
  for(let x=-55;x<55;x+=3.5){
    if(Math.abs(x)<6||(x>9&&x<17))continue;
    const height=range(4,12);
    const frost=cylinder(frostMat,x,height*.5,-22,.20,range(.55,1.0),height,5);
    frost.rotation.z=range(-.05,.05);
  }
  for(const [x,z] of [[-21,5],[21,-3],[-8,13],[5,13],[-14,-3]]){
    block(wood,x,.47,z,.9,.94,.94);block(iron,x,.27,z,.94,.09,.99);block(iron,x,.70,z,.94,.09,.99);
  }
  // Courtyard: frozen paths, a briefing table and evidence-bearing stations.
  const pathMat=material(0x8c9ca2);photographicMaterial(pathMat,'stone',.75);
  for(let z=-17;z<15;z+=1.3)block(pathMat,0,.017,z,4.5,.06,1.2);
  for(let x=-22;x<23;x+=1.3)block(pathMat,x,.02,5,1.2,.06,2.3);
  cylinder(stone,0,.23,8,3.4,3.6,.46,32);
  cylinder(wood,0,1.02,8,2.1,2.1,.22,32);
  for(const x of [-1.35,1.35])block(wood,x,.62,8,.23,.92,.85);
  for(let i=0;i<9;i++) {
    const angle=i*Math.PI*2/9;
    block(wood,Math.cos(angle)*3,.42,8+Math.sin(angle)*3,.75,.77,.65,angle);
  }
  block(glow,0,1.19,8,.65,.03,1.12);
  block(iron,15.7,.58,7.1,1.4,1.15,.92);
  block(soot,15.7,1.18,7.1,1.7,.15,.58);
  cylinder(stone,19.45,4.9,3, .6,.7,2.5,8);
  block(snow,19.45,6.23,3,1.35,.15,1.35);
  // Window lanterns and wrought iron torch stands give the realm warm depth.
  for(const [x,z] of [[-20,-15],[-12,5],[12,5],[20,6],[-4,14],[4,14],[-5,-20],[5,-20],[-3,-5]]){
    block(iron,x,1.15,z,.12,2.3,.12);
    cylinder(iron,x,2.23,z,.23,.12,.28,8);
    cylinder(glow,x,2.43,z,.10,.17,.32,8);
  }
  // Split firewood and iron-bound supply casks beside the inhabited buildings.
  for(const [x,z] of [[-3.84,-5.25],[20.82,6.83],[-12.98,4.18],[-19,3.13]]){
    for(let row=0;row<4;row++){
      for(let i=0;i<5-row;i++){
        const log=cylinder(wood,x+(i+row*.5-2)*.22,.12+row*.195,z,.106,.1,.84,8);
        log.rotation.x=Math.PI*.5;
      }
    }
    block(snow,x,.825,z,.47,.06,.83);
    const bx=x+.99;
    cylinder(wood,bx,.44,z,.34,.36,.88,14);
    for(const y of [.14,.67,.82])cylinder(iron,bx,y,z,.36,.367,.054,14);
    cylinder(snow,bx,.9,z,.31,.34,.054,14);
  }
  // The memory tree is a solid branching model with pale bark and red leaves.
  const base=new THREE.Vector3(-16,0,9),fork=new THREE.Vector3(-16,4.3,9);
  branch(base,fork,.57,.34,bark);
  const pale=material(0xbab3a9);
  const crown=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),material(0x983941),1600);
  const sprig=new THREE.Object3D();let leafIndex=0;
  const autumn=new THREE.Color();
  for(let i=0;i<10;i++){
    const angle=i*Math.PI*2/10+range(-.18,.18);
    const middle=fork.clone().add(new THREE.Vector3(Math.cos(angle)*1.8,range(.2,1.4),Math.sin(angle)*1.8));
    const tip=middle.clone().add(new THREE.Vector3(Math.cos(angle)*1.75,range(.7,1.5),Math.sin(angle)*1.75));
    branch(fork,middle,.22,.12,pale);branch(middle,tip,.12,.035,pale);
    for(let j=0;j<8;j++){
      const bud=tip.clone().add(new THREE.Vector3(range(-1.14,1.14),range(-.46,.98),range(-1.14,1.14)));
      branch(tip,bud,.048,.014,pale);
      for(let k=0;k<20;k++){
        sprig.position.set(bud.x+range(-.48,.48),bud.y+range(-.3,.4),bud.z+range(-.48,.48));
        sprig.rotation.set(range(-.75,.75),range(-3,3),range(-.4,.4));
        sprig.scale.set(range(.08,.28),.036,range(.11,.32));sprig.updateMatrix();
        crown.setMatrixAt(leafIndex,sprig.matrix);
        crown.setColorAt(leafIndex++,autumn.setScalar(range(.46,1.36)));
      }
    }
  }
  crown.castShadow=true;scene.add(crown);
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6, x=-16+Math.cos(angle)*2.4,z=9+Math.sin(angle)*2.4;
    block(stone,x,.2,z,.74,.38,.7,angle);
  }
  // Sparse timber and snowy rocks extend the terrain behind the ice.
  const pine=material(0x344e4d),pineSnow=material(0xadc1c8);
  const forestParts=[
    {material:wood,geometry:new THREE.CylinderGeometry(.7,1,1,6),matrices:[]},
    {material:pine,geometry:new THREE.ConeGeometry(1,1,7),matrices:[]},
    {material:pineSnow,geometry:new THREE.ConeGeometry(1,1,7),matrices:[]}
  ];
  function forestPart(index,x,y,z,radius,height){
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(radius,height,radius));
    forestParts[index].matrices.push(matrix);
  }
  for(let i=0;i<360;i++){
    const x=range(-93,93),z=range(-82,67);
    if(Math.abs(x)<31&&z>-31&&z<24)continue;
    const y=terrainHeight(x,z),h=range(2.7,6.4);
    forestPart(0,x,y+h*.25,z,.18,h*.5);
    for(let layer=0;layer<3;layer++){
      const radius=h*(.22-layer*.045);
      forestPart(1,x,y+h*(.39+layer*.2),z,radius,h*.5);
      forestPart(2,x,y+h*(.42+layer*.2),z,radius*.83,h*.42);
    }
  }
  for(const part of forestParts){
    const instances=new THREE.InstancedMesh(part.geometry,part.material,part.matrices.length);
    part.matrices.forEach((matrix,index)=>instances.setMatrixAt(index,matrix));
    instances.computeBoundingSphere();scene.add(instances);
  }
  const drift=new THREE.IcosahedronGeometry(1,2), driftMat=material(0xb4c4d1);
  for(const [x,z] of [[-19,-8],[-13,-6],[-5,-5],[5,-5],[15,0],[21,6],[-21,13],[-12,10],[27,-5],[-27,-4]]){
    const mound=add(drift,driftMat,x,.04,z);
    mound.scale.set(range(1.3,2.8),range(.25,.65),range(.75,1.65));
  }
  for(let i=0;i<135;i++){
    const x=range(-85,85),z=range(-75,66);
    if(Math.abs(x)<25&&z>-18&&z<17)continue;
    const size=range(.25,1.4);
    block(trim,x,terrainHeight(x,z)+size*.20,z,size,size*.45,size*.8,range(0,Math.PI));
    block(snow,x,terrainHeight(x,z)+size*.43,z,size*.86,size*.12,size*.74,range(0,Math.PI));
  }
  for(const [mat,matrices] of batches){
    const instances=new THREE.InstancedMesh(unit,mat,matrices.length);
    matrices.forEach((matrix,index)=>instances.setMatrixAt(index,matrix));
    instances.castShadow=true;instances.receiveShadow=true;
    instances.computeBoundingSphere();scene.add(instances);
  }
}
