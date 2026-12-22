export const halls=[
  {title:'Great Hall',x:0,front:-6,back:-14,width:5.2},
  {title:'Forge',x:18,front:6,back:0,width:4.4},
  {title:'Ravenry',x:-11,front:3.5,back:-1.5,width:2.9}
];
const obstacles=[
  [-3.42,-5.25,1.18,.75],[21.26,6.83,1.18,.75],[-12.52,4.18,1.18,.75],[-18.5,3.13,1.18,.75],
  [-19,-12,2.7,2.7],[-8,-10,2.94,3],[8,-10,3.06,3],
  [-5,-15,2.6,2.6],[5,-15,2.43,2.6],[-20,-1,3.1,3.86],
  [11,-2,3.22,3.82],[19,-11,3.44,3.2],[0,-10.5,2.78,1.92],
  [16.5,3.2,.85,.79],[18,.55,1.54,1.18],[19.3,4.4,.82,.65],
  [-11,-.25,1.44,.77],[-16,9,.88,.88],[20.85,3.5,.62,1.32],
  [-4,16,2,2],[4,16,2,2],[0,8,2.33,2.33],[15.7,7.1,1.05,.77],[-4.8,-15,2.4,2.5],[-3,-5,.32,.32]
];
export function insideHall(x,z){
  return halls.some(h=>Math.abs(x-h.x)<h.width&&z<h.front&&z>h.back);
}
function hitsRoom(x,z,h){
  const dx=Math.abs(x-h.x);
  if(z<h.back-.5||z>h.front+.5||dx>h.width+.5)return false;
  if(dx>h.width-.5||z<h.back+.5)return true;
  if(h.open&&z>=h.front&&z<h.front+2.2&&Math.abs(x-h.x+.9)<.33)return true;
  return z>h.front-.5&&(!h.open||dx>.54);
}
export function canStand(x,y,z,doors){
  if(y>10)return x>=9.5&&x<=15.85&&z>=-23&&z<=-20.35;
  if(Math.abs(x)>22.65||z>14.8||z< -18.45)return false;
  if(obstacles.some(([cx,cz,w,d])=>Math.abs(x-cx)<w&&Math.abs(z-cz)<d))return false;
  return !doors.some(h=>hitsRoom(x,z,h));
}
export function receipt(run,stage,state){
  const evidence=state==='completed'||state==='skipped'||state==='failed';
  const result=evidence?run?.stages?.[stage]:null;
  const trace=evidence?run?.traces?.find(t=>t.agent===stage):null;
  const usage=trace?.usage??result?.usage;
  const recorded=Number.isFinite(usage?.inputTokens)&&Number.isFinite(usage?.outputTokens);
  return {model:trace?.model??result?.model??'No model recorded',
    tokens:recorded?usage.inputTokens+' in · '+usage.outputTokens+' out':'Unreported',
    note:result?.reason??result?.text??result?.revision??''};
}
export function briefingFor(runs,selected){
  if(!selected)return null;
  const eligible=r=>r?.repository===selected.repository&&r.status==='completed'&&r.report?.trim();
  return eligible(selected)?selected:runs.find(eligible)??null;
}
