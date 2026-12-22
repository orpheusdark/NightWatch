import * as T from '/NightWatch/vendor/three.module.js';
const up=new T.Vector3(0,1,0);
const front=new T.Vector3(0,0,1);
const rest=[0,1,0,0,1,0];
for(const sign of [1,-1])rest.push(.16*sign,-.97,.04,-.07*sign,-.94,.3,.09*sign,-1,.08,0,-1,-.08,0,0,1);

function trackSample(clip,time){
  if(!clip)return i=>rest[i];
  const {length,frames}=clip;
  const phase=(time%length)/length*frames.length;
  const index=Math.floor(phase);
  const a=frames[index],b=frames[(index+1)%frames.length];
  const fade=T.MathUtils.smoothstep(phase,frames.length-4,frames.length);
  return i=>T.MathUtils.lerp(T.MathUtils.lerp(a[i],b[i],phase-index),frames[0][i],fade)*.001;
}

function target(action,index,v){
  // Adapt the standing chalkboard take to the low scribe's desk.
  if(action==='write'&&index===21)v.set(.13+v.x*.16,-.86+v.y*.16,.49);
  if(action==='write'&&index===24)v.set(.28+v.x*.44,-.33+v.y*.31,.87+v.z*.1);
  // The original nail strike is very small. Enlarge its arc for a smith's hammer.
  if(action==='forge'&&index===21)v.set(-.06,-.84,.54+v.z*.12);
  if(action==='forge'&&index===24)v.set(.33,T.MathUtils.clamp((v.y+.765)*8,-.66,.78),.82);
  if(action==='climb'&&(index===6||index===21))v.y+=.94;
  if(index===18||index===33)v.copy(front);
  return v.normalize();
}

export function buildPose(model,library,prop){
  const bone=name=>model.getObjectByName(name);
  const hips=bone('Hips');
  const home=hips.position.y;
  const channels=[];
  function channel(name,index,axis){
    const joint=bone(name);
    channels.push({joint,index,axis:axis??joint.children[0].position.clone().normalize()});
  }
  channel('Spine',0,up);channel('Neck',3,up);
  for(const [suffix,offset] of [['_L',6],['_R',21]]){
    channel('UpperArm'+suffix,offset);
    channel('LowerArm'+suffix,offset+3);
    channel('UpperLeg'+suffix,offset+6);
    channel('LowerLeg'+suffix,offset+9);
    channel('Foot'+suffix,offset+12,front);
  }
  const parentQ=new T.Quaternion(),goal=new T.Quaternion(),direction=new T.Vector3();
  const orientation=new T.Quaternion(),xAxis=new T.Vector3(1,0,0);
  const hand=bone('Hand_R');
  const left=bone('Foot_L'),right=bone('Foot_R');
  let last=null,clock=0,previous;
  return (action,t)=>{
    const dt=Math.max(0,Math.min(.1,t-(last??t)));
    last=t;
    if(action!==previous){clock=0;previous=action;}
    if(!dt&&clock>0)return;
    clock+=dt;
    const get=trackSample(library[action],clock);
    const blend=dt?1-Math.exp(-dt*29):1;
    hips.position.y=home;
    model.getWorldQuaternion(orientation);
    for(const {joint,index,axis} of channels){
      direction.set(get(index),get(index+1),get(index+2));
      target(action,index,direction);
      // Resolve each captured direction in the animated parent's coordinate frame.
      joint.parent.getWorldQuaternion(parentQ);
      goal.setFromUnitVectors(axis,direction);
      goal.premultiply(orientation);
      goal.premultiply(parentQ.invert());
      joint.quaternion.slerp(goal,blend);
    }
    hips.updateWorldMatrix(true,true);
    const base=model.getWorldPosition(direction).y;
    const floor=Math.min(left.getWorldPosition(direction).y,right.getWorldPosition(direction).y)-base;
    hips.position.y+=T.MathUtils.clamp(.085-floor,-.12,.09);
    prop.visible=['write','forge','guard'].includes(action);
    if(prop.visible){
      const angle={write:-.48,guard:.7,forge:1.57}[action];
      prop.quaternion.copy(hand.getWorldQuaternion(parentQ)).invert()
        .multiply(orientation).multiply(goal.setFromAxisAngle(xAxis,angle));
    }
  };
}
