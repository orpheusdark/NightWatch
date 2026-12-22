import * as T from '/NightWatch/vendor/three.module.js';

const cloth = new T.MeshStandardMaterial({color:0x212934,roughness:.97,side:T.DoubleSide});
const weave=new Uint8Array(128*128*4);
for(let i=0;i<128*128;i++){
  const v=175+Math.round(34*Math.sin(i*2.9)+31*Math.cos(Math.floor(i/128)*2.9));
  weave.set([v,v,v,255],i*4);
}
const texture=new T.DataTexture(weave,128,128);
texture.wrapS=texture.wrapT=T.RepeatWrapping;
texture.repeat.set(4,4);
texture.generateMipmaps=true;
texture.minFilter=T.LinearMipmapLinearFilter;
texture.needsUpdate=true;
cloth.map=texture;
cloth.bumpMap=texture;
cloth.bumpScale=.003;
const hide = new T.MeshStandardMaterial({color:0x523729});
const steel = new T.MeshStandardMaterial({color:0xb0beca,metalness:.65,roughness:.32});
const fur = new T.MeshStandardMaterial({color:0x515660});
const brass = new T.MeshStandardMaterial({color:0xd69d4e,metalness:.48});
const sphere = new T.SphereGeometry(1,18,12);
const cube = new T.BoxGeometry();
function joint(parent,x,y,z) {
  const bone=new T.Bone();
  bone.position.set(x,y,z);
  parent.add(bone);
  return bone;
}
function shape(parent,material,x,y,z,w,h,d,geometry=sphere) {
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  parent.add(mesh);
  return mesh;
}
function limb(root,side) {
  const hip=joint(root,.115*side,0,0);
  shape(hip,cloth,0,-.2,0,.108,.265,.115);
  const knee=joint(hip,0,-.405,0);
  shape(knee,hide,0,-.18,0,.09,.23,.094);
  shape(knee,steel,0,0,.081,.08,.096,.037);
  shape(knee,hide,0,-.385,.054,.095,.08,.156);
  const shoulder=joint(root,.251*side,.5,0);
  shape(shoulder,cloth,0,-.15,0,.093,.215,.105);
  shape(shoulder,steel,0,-.03,0,.106,.085,.12);
  const elbow=joint(shoulder,0,-.31,0);
  shape(elbow,hide,0,-.128,0,.073,.174,.078);
  shape(elbow,steel,0,-.22,0,.078,.034,.08);
  const hand=joint(elbow,0,-.294,0);
  shape(hand,hide,0,0,0,.06,.087,.066);
  return {side,hip,knee,shoulder,elbow,hand};
}
function tool(hand,role) {
  const grip=joint(hand,0,0,0);
  if(role==='plan'||role==='report'){
    shape(grip,brass,0,0,.01,.009,.24,.009,cube);
    shape(grip,steel,0,.17,0,.035,.112,.008);
    grip.rotation.z=-.47;
  } else if(role==='build'){
    shape(grip,hide,0,.13,0,.04,.53,.04,cube);
    shape(grip,steel,0,.38,0,.135,.119,.235,cube);
  } else {
    shape(grip,hide,0,0,0,.042,.28,.042,cube);
    shape(grip,brass,0,.12,0,.29,.035,.049,cube);
    shape(grip,steel,0,.55,0,.047,.86,.017,cube);
    shape(grip,brass,0,-.14,0,.035,.035,.035);
  }
  return grip;
}
function batchCollar(parent){
  for(const material of [cloth,fur]){
    const pieces=parent.children.filter(child=>child.material===material&&child.geometry===sphere);
    const mesh=new T.InstancedMesh(sphere,material,pieces.length);
    pieces.forEach((piece,i)=>{
      piece.updateMatrix();mesh.setMatrixAt(i,piece.matrix);parent.remove(piece);
    });
    parent.add(mesh);
  }
}
export function makeRanger(role) {
  const group=new T.Group();
  group.userData.stage=role;
  const shade=new T.Mesh(new T.CircleGeometry(.38,24),new T.MeshBasicMaterial({color:0x0b0e12,transparent:true,opacity:.34,depthWrite:false}));
  shade.rotation.x=-Math.PI/2;shade.position.y=.012;group.add(shade);
  const pelvis=joint(group,0,.87,0);
  shape(pelvis,cloth,0,.235,0,.235,.39,.173);
  shape(pelvis,hide,0,.074,0,.247,.068,.187);
  shape(pelvis,brass,0,.074,.185,.108,.064,.025,cube);
  const head=joint(pelvis,0,.689,0);
  shape(head,cloth,0,.035,-.015,.178,.215,.18);
  shape(head,hide,0,.013,.113,.115,.137,.08);
  shape(head,cloth,0,-.055,.145,.135,.088,.081);
  shape(head,cloth,0,.11,.119,.153,.077,.105);
  for(const side of [-1,1])shape(head,steel,side*.05,.027,.188,.017,.006,.004);
  const cape=joint(pelvis,0,.54,-.085);
  const fabric=new T.CylinderGeometry(.25,.47,1.24,40,8,true,Math.PI*.48,Math.PI*1.04);
  const attr=fabric.attributes.position;
  for(let i=0;i<attr.count;i++)attr.setZ(i,attr.getZ(i)+.034*Math.sin(i%41*1.8));
  fabric.computeVertexNormals();
  shape(cape,cloth,0,-.62,0,1,1,.77,fabric);
  for(let i=0;i<19;i++){
    const a=i*2*Math.PI/19;
    shape(pelvis,fur,.25*Math.cos(a),.532+.018*Math.cos(7*a),.157*Math.sin(a),.092,.091,.086);
  }
  for(let i=0;i<44;i++){
    const a=2*Math.PI*i/44;
    const tuft=shape(pelvis,i%3?fur:cloth,.265*Math.cos(a),.491+.025*Math.sin(a*8),.182*Math.sin(a),.027,.09+.04*Math.sin(19*a),.032);
    tuft.rotation.z=.38*Math.cos(a);
  }
  shape(cape,hide,0,-.195,-.19,.021,.42,.022,cube);
  for(let i=0;i<5;i++)shape(cape,brass,0,-.06-i*.068,-.209,.012,.012,.012);
  shape(pelvis,brass,.129,.49,.196,.043,.043,.02);
  batchCollar(pelvis);
  const limbs=[limb(pelvis,-1),limb(pelvis,1)];
  const weapon=tool(limbs[1].hand,role);
  function pose(action,t){
    const moving=action==='walk'||action==='climb';
    const cycle=Math.sin(t*8);
    const writing=action==='write', striking=action==='forge'||action==='guard';
    pelvis.position.y=.87+(moving?.038*Math.abs(cycle):0);
    pelvis.rotation.y=striking?.42*cycle:0;
    head.rotation.x=writing?.39:0;
    cape.rotation.x=moving?.23+.08*cycle:.04;
    for(const {side,hip,knee,shoulder,elbow} of limbs){
      const swing=moving?cycle*side:0;
      hip.rotation.x=-swing*.55;
      knee.rotation.x=.06+Math.max(0,swing)*.73;
      shoulder.rotation.x=action==='climb'?-2.47+swing*.46:swing*.46-.08;
      elbow.rotation.x=-.21;
      if(side<0)continue;
      if(writing){shoulder.rotation.x=-.38;elbow.rotation.x=-.94+.06*Math.sin(t*13);}
      if(striking){shoulder.rotation.x=-.91+.76*cycle;elbow.rotation.x=-.56+.36*cycle;}
      shoulder.rotation.z=writing?.08*Math.sin(t*5):0;
    }
    weapon.rotation.x=writing?1.23:striking?1.65:2.25;
    weapon.visible=!moving;
  }
  pose('rest',0);
  let perform=pose;
  if(typeof document!=='undefined'&&document.createElement){
    import('/NightWatch/performance.js').then(({dress})=>dress(group,role,tool))
      .then(play=>{perform=play;})
      .catch(error=>console.warn('Armour unavailable, using local joint rig',error));
  }
  return {group,pose:(action,t)=>perform(action,t)};
}
