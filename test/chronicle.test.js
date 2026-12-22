import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeStage,manuscripts,nightClock,realms,snowTrail,territories,threats} from '../web/chronicle.js';

const at=s=>new Date(1700000000000+s*1000).toISOString();
const run={id:'watch-1',repository:realms[0].repo,startedAt:at(0),finishedAt:at(100),status:'completed'};
const scout={stage:'scout',type:'stage_completed',at:at(11)};
const verify={stage:'verify',type:'stage_completed',at:at(79)};
const critical={impacts:[{softwareQuality:'SECURITY',severity:'HIGH'}]};

test('live camera accepts only unexpired activity from an unfinished stage',()=>{
  const live={...run,status:'running',activity:{stage:'plan',at:at(23)}};
  assert.equal(activeStage(live,at(24)),'plan');
  assert.equal(activeStage(live,at(53)),null);
  assert.equal(activeStage(live,at(22)),null);
  assert.equal(activeStage({...live,completed:['plan']},at(24)),null);
  assert.equal(activeStage({...live,status:'completed'},at(24)),null);
  assert.equal(activeStage(run,at(100)),null);
});

test('sky uses matching shift credit and scales recorded event time independently',()=>{
  const shift={repository:run.repository,pendingCycle:run.id,durationMs:60000,activeMs:85000,
    integrity:{creditedActiveMs:30000,status:'interrupted'}};
  const data={shifts:[shift]};
  assert.equal(nightClock(data,run).phase,.5);
  assert.match(nightClock(data,run).label,/gap/);
  assert.equal(nightClock(data,run,{events:[scout]}).phase,.11);
  assert.equal(nightClock(data,run,{events:[scout,verify]}).phase,.79);
  assert.equal(nightClock(data,{...run,repository:realms[1].repo}).phase,1);
  assert.equal(nightClock(data,null).phase,0);
});

test('critical state and tracks cannot precede their source checkpoint',()=>{
  const alert={...run,issues:[critical,{severity:'MINOR'}]};
  assert.equal(threats(alert,{events:[]}).length,0);
  assert.equal(threats(alert,{events:[scout]}).length,1);
  assert.equal(threats({...alert,mode:'omega-inspection'},{events:[scout]}).length,0);
  assert.equal(threats({...alert,mode:'omega-inspection'},{events:[scout,verify]}).length,1);
  assert.deepEqual(snowTrail(null,run),[]);
  assert.deepEqual(snowTrail({events:[scout]},run),[scout]);
  assert.deepEqual(snowTrail({events:[scout]},alert),[]);
  assert.deepEqual(snowTrail({events:[{...verify,stage:'build'}]},run),[]);
});

test('territories distinguish unmeasured, zero, open and critical readings',()=>{
  const testRun={...run,repository:realms[1].repo,openIssues:null};
  const [main,other]=territories({runs:[testRun,{...run,openIssues:0}]});
  assert.equal(main.state,'holding');
  assert.equal(other.state,'unknown');
  assert.equal(territories({runs:[{...testRun,githubIssues:{total:2}}]})[1].state,'watch');
  assert.equal(territories({runs:[{...run,openIssues:1,issues:[critical]}]})[0].state,'siege');
});

test('manuscripts keep repairs and failures in the correct repository',()=>{
  const data={runs:[{...run,verification:{tests:'failed'},events:[{type:'run_resumed',at:at(9)}]}],
    historicalRepair:{build:{diff:'patch'}}};
  assert.deepEqual(manuscripts(data,run.repository).map(m=>m.kind),['Failure','Recovery','Repair']);
  assert.deepEqual(manuscripts(data,realms[1].repo),[]);
});
