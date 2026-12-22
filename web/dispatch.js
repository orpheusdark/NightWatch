import {receipt,briefingFor} from '/terrain.js';
const $=id=>document.getElementById(id);
const titles={scout:'The Ranger',plan:'The Steward',build:'The Smith',verify:'The Sentinel',report:'The Maester'};
const tasks={scout:'Survey repository findings',plan:'Plan the response',build:'Prepare an isolated repair',verify:'Verify the candidate',report:'Write the handover'};
const routes={scout:'watchtower',plan:'war-table',build:'forge',verify:'wall',report:'memory-tree'};
const labels={completed:'Checkpoint saved',waiting:'Awaiting orders',skipped:'Skipped',active:'In progress',failed:'Failed'};
function briefing(record){
  const dialog=$('dawn'),pages=$('dawn-pages');
  pages.replaceChildren();
  if(!record){
    pages.textContent='No completed report for this stronghold yet.';
    dialog.showModal();return;
  }
  const chapters=[
    ['The watch at dawn',record.repository+' · '+record.id+' · '+record.mode],
    ['The reckoning',record.completed.join(' → ')+'\nTests · '+(record.verification?.tests??'unreported')+'   /   Gate · '+(record.verification?.sonarQualityGate??'unreported')],
    ['From the Maester',record.report]
  ];
  for(const [title,copy] of chapters){
    const section=document.createElement('section');
    const heading=document.createElement('h2'),p=document.createElement('p');
    heading.textContent=title;p.textContent=copy;
    section.append(heading,p);pages.append(section);
  }
  dialog.showModal();
  dialog.scrollTop=0;
}
export function bindDispatch(onRecord){
  let run=null,runs=[],stage,states={};
  const dialog=$('watch-agent'),realm=$('stronghold');
  function paint(){
    if(!stage)return;
    const state=states[stage]??'waiting';
    const info=receipt(run,stage,state);
    $('agent-name').textContent=titles[stage];
    $('agent-source').textContent=run?[document.body.dataset.replay?'Replay':run.status,run.mode,run.id].join(' · '):'No patrol';
    const inspection=run?.mode==='omega-inspection';
    const duties=inspection?{scout:'Inventory repository files',verify:'Check repository quality signals'}:tasks;
    $('agent-duty').textContent=duties[stage]??'Off duty for this inspection';
    $('agent-state').textContent=duties[stage]?labels[state]:'Off duty';
    $('agent-model').textContent=info.model;
    $('agent-tokens').textContent=info.tokens;
    $('agent-note').textContent=info.note;
  }
  document.addEventListener('watch:inspect',e=>{
    stage=e.detail;paint();dialog.showModal();
  });
  $('agent-go').onclick=()=>{
    dialog.close();
    document.dispatchEvent(new CustomEvent('nightwatch:navigate',{detail:{route:routes[stage]}}));
  };
  $('morning-open').onclick=()=>briefing(briefingFor(runs,run));
  $('roster').onchange=e=>{
    if(e.target.value)document.dispatchEvent(new CustomEvent('watch:inspect',{detail:e.target.value}));
    e.target.value='';
  };
  realm.onchange=()=>{
    const target=realm.value;
    if(document.body.dataset.replay)$('director-stop').click();
    $('patrol-target').value=target;
    $('patrol-target').dispatchEvent(new Event('change'));
  };
  document.addEventListener('nightwatch:map-state',e=>{states=e.detail.states;paint();});
  document.addEventListener('nightwatch:evidence',e=>{
    runs=e.detail.data.runs;
    run=e.detail.run;
    realm.value=run?(run.repository==='orpheusdark/Test_repo_nightwatch'?'test':'nightwatch'):$('patrol-target').value;
    document.querySelector('#operations h1').textContent=realm.value==='test'?'Training Grounds':'Castle Black';
    onRecord(realm.value,run);paint();
  });
  document.dispatchEvent(new Event('watch:ready'));
}
