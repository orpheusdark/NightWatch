import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canStand,halls,insideHall,receipt,briefingFor} from '../web/terrain.js';

test('each door blocks entry until opened and side walls remain solid',()=>{
  for(const hall of halls){
    const {x,front,width}=hall;
    assert.equal(canStand(x,0,front,halls),false);
    assert.equal(canStand(x,0,front,[{...hall,open:true}]),true);
    assert.equal(canStand(x+width,0,front-1,halls),false);
    assert.equal(insideHall(x,front-1),true);
    assert.equal(insideHall(x,front+1),false);
  }
});
test('both Wall approaches and landings are reachable without crossing the parapet',()=>{
  for(const x of [11,14.5]){
    assert.ok(canStand(x,0,-17.6,halls));
    assert.ok(canStand(x,19.35,-21.6,halls));
    assert.equal(canStand(x,19.35,-18,halls),false);
  }
});
test('briefing never crosses repositories or reports an unfinished patrol',()=>{
  const old={repository:'A',status:'completed',report:'one'};
  const pending={repository:'A',status:'running',report:'partial'};
  const other={repository:'B',status:'completed',report:'two'};
  assert.equal(briefingFor([other,pending],pending),null);
  assert.equal(briefingFor([other,pending,old],pending),old);
  assert.equal(briefingFor([old,other],other),other);
});
test('receipt hides future evidence and distinguishes unknown usage from zero',()=>{
  const run={traces:[{agent:'plan',model:'test',usage:{inputTokens:22,outputTokens:0}}]};
  assert.equal(receipt(run,'plan','waiting').tokens,'Unreported');
  assert.equal(receipt(run,'plan','completed').tokens,'22 in · 0 out');
  assert.equal(receipt(run,'build','skipped').model,'No model recorded');
});
