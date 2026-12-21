import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RunStore } from '../src/store.js';
import { executeWorkflow, STAGES } from '../src/workflow.js';
import { makeMorningReport } from '../src/report.js';

test('checkpointed workflow resumes without rerunning completed stages',async()=>{
  const root=await mkdtemp(join(tmpdir(),'nw-'));
  try {
    const store=new RunStore(root,'restart-test');
    const counts=Object.fromEntries(STAGES.map(stage=>[stage,0]));
    const handlers=Object.fromEntries(STAGES.map(stage=>[stage,async()=>{counts[stage]++;return {stage};}]));
    const paused=await executeWorkflow({store,handlers,stopAfter:'plan'});
    assert.deepEqual(paused.completed,['scout','plan']);
    const resumed=await executeWorkflow({store,handlers});
    assert.equal(resumed.status,'completed');
    assert.deepEqual(resumed.completed,STAGES);
    assert.deepEqual(counts,Object.fromEntries(STAGES.map(stage=>[stage,1])));
  } finally {await rm(root,{recursive:true,force:true});}
});

test('failure remains visible and resumes at failed stage',async()=>{
  const root=await mkdtemp(join(tmpdir(),'nw-'));
  try {
    const store=new RunStore(root,'failure-test');
    const calls={};
    const handlers=Object.fromEntries(STAGES.map(stage=>[stage,async()=>{calls[stage]=(calls[stage]||0)+1; if(stage==='build' && calls[stage]===1) throw Error('simulated crash'); return {ok:true};}]));
    await assert.rejects(()=>executeWorkflow({store,handlers}),/simulated crash/);
    assert.equal((await store.load()).failedStage,'build');
    const complete=await executeWorkflow({store,handlers});
    assert.equal(complete.status,'completed');
    assert.equal(calls.scout,1); assert.equal(calls.plan,1); assert.equal(calls.build,2);
  } finally {await rm(root,{recursive:true,force:true});}
});

test('rejects unsafe identifiers and cross-mode resume',async()=>{
  assert.throws(()=>new RunStore('./runs','../../escape'));
  const root=await mkdtemp(join(tmpdir(),'nw-'));
  try {
    const store=new RunStore(root,'mode');
    const handlers=Object.fromEntries(STAGES.map(stage=>[stage,async()=>({stage})]));
    await executeWorkflow({store,handlers,stopAfter:'scout'});
    await assert.rejects(()=>executeWorkflow({store,handlers,mode:'live'}),/different mode/);
  } finally {await rm(root,{recursive:true,force:true});}
});

test('honest handover explicitly flags unverified checks',()=>{
  const report=makeMorningReport({id:'demo',mode:'dry-run',status:'completed',startedAt:'2026-12-21T00:00:00Z',results:{}});
  assert.match(report,/missing evidence/);
  assert.match(report,/Dry-run output/);
});
