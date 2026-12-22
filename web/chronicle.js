export const realms=[
  {id:'nightwatch',name:'Castle Black',repo:'orpheusdark/NightWatch'},
  {id:'test',name:'Training Grounds',repo:'orpheusdark/Test_repo_nightwatch'}
];
const clamp=n=>Math.max(0,Math.min(1,n));
export function critical(issue){
  const high=value=>['CRITICAL','BLOCKER'].includes(String(value).toUpperCase());
  return high(issue.severity)||(issue.impacts??[]).some(i=>
    String(i.softwareQuality).toUpperCase()==='SECURITY'&&['HIGH','BLOCKER'].includes(String(i.severity).toUpperCase()));
}
export function threats(run,cursor){
  const stage=run?.mode==='omega-inspection'?'verify':'scout';
  if(cursor&&!cursor.events.some(e=>e.type==='stage_completed'&&e.stage===stage))return [];
  return (run?.issues??[]).filter(critical);
}
export function activeStage(run,serverTime){
  const age=Date.parse(serverTime)-Date.parse(run?.activity?.at);
  if(run?.status!=='running'||age<0||!(age<30000))return null;
  const stage=run.activity.stage;
  return run.completed?.includes(stage)?null:stage;
}
export function nightClock(data,run,cursor){
  const start=Date.parse(run?.startedAt);
  if(!Number.isFinite(start))return {phase:0,label:'Awaiting patrol time'};
  if(cursor){
    const stamp=Date.parse(cursor.events.at(-1)?.at);
    const end=Date.parse(run.finishedAt??run.events?.at(-1)?.at);
    if(!(end>start)||!Number.isFinite(stamp))return {phase:0,label:'Replay · duration unavailable'};
    return {phase:clamp((stamp-start)/(end-start)),label:'Replay · '+duration(stamp-start)+' / '+duration(end-start)};
  }
  const shift=data.shifts.find(s=>s.repository===run.repository&&
    (s.pendingCycle===run.id||s.cycleRecords?.some(c=>c.cycleId===run.id)));
  const credited=shift?.integrity?.creditedActiveMs;
  if(shift?.durationMs>0&&Number.isFinite(credited)){
    const gap=shift.integrity.status==='interrupted'?' · continuity gap':'';
    return {phase:clamp(credited/shift.durationMs),label:'Credited · '+duration(credited)+' / '+duration(shift.durationMs)+gap};
  }
  const end=Date.parse(run.finishedAt??run.activity?.at??run.events?.at(-1)?.at);
  if(!(end>=start))return {phase:0,label:'Timing unavailable'};
  if(run.status==='completed')return {phase:1,label:'Completed · '+duration(end-start)};
  // Standalone runs have no scheduled end. Six hours is a visual scale only.
  return {phase:clamp((end-start)/21600000),label:'Elapsed · '+duration(end-start)+' · 6h sky scale'};
}
function duration(ms){
  const sec=Math.max(0,Math.floor(ms/1000));
  if(sec<60)return sec+'s';
  if(sec<3600)return Math.floor(sec/60)+'m '+sec%60+'s';
  return Math.floor(sec/3600)+'h '+Math.floor(sec/60)%60+'m';
}
export function territories(data){
  return realms.map(realm=>{
    const runs=data.runs.filter(r=>r.repository===realm.repo);
    const sonar=runs.find(r=>Number.isFinite(r.openIssues));
    const github=runs.find(r=>Number.isFinite(r.githubIssues?.total));
    const severity=threats(sonar).length;
    const count=sonar?.openIssues;
    let state=Number.isFinite(count)?'holding':'unknown';
    if(count>0||github?.githubIssues.total>0)state='watch';
    if(severity)state='siege';
    return {...realm,sonar,github,state,severity};
  });
}
export function manuscripts(data,repo){
  const list=[];
  for(const r of data.runs.filter(item=>item.repository===repo)){
    const build=r.stages?.build;
    if(build?.diff||build?.files?.length||r.draft?.url)
      list.push({kind:'Repair',run:r,body:[build?.status,build?.files?.join(', '),r.draft?.url,build?.diff].filter(Boolean).join('\n')});
    if(r.verification?.tests==='failed'||r.failedStage||r.status==='failed')
      list.push({kind:'Failure',run:r,body:[r.failedStage,r.failureReason,r.verification?.tests,r.verification?.reason,JSON.stringify(r.verification?.testEvidence??'',null,2)].filter(Boolean).join('\n')});
    const recovery=r.events?.filter(e=>['run_resumed','run_recovered','recovery_attempted'].includes(e.type));
    if(recovery?.length)list.push({kind:'Recovery',run:r,body:recovery.map(e=>e.at+' · '+e.type).join('\n')});
    if(r.status==='completed'&&r.report)list.push({kind:'Report',run:r,body:r.report});
  }
  const archive=data.historicalRepair;
  if(repo===realms[0].repo&&archive?.build?.diff){
    list.push({kind:'Repair',body:['Archived candidate',archive.revision,archive.issue?.key,archive.build.diff].join('\n')});
  }
  return list;
}
export function snowTrail(cursor,run){
  if(!cursor)return [];
  return cursor.events.filter((event,index)=>{
    if(event.type!=='stage_completed'||!['scout','verify'].includes(event.stage))return false;
    return !threats(run,{events:cursor.events.slice(0,index+1)}).length;
  });
}
