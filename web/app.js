const $=id=>document.getElementById(id);
const stages=[['scout','The Ranger','Discovery'],['plan','The Strategist','Planning'],['build','The Smith','Coding'],['verify','The Sentinel','Verification'],['report','The Maester','Reporting']];
let selected=null;let runs=[];
function element(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
function render(){
  const run=runs.find(r=>r.id===selected)||runs[0];selected=run?.id??null;
  $('mode').textContent=run?run.mode+' · '+run.status:'No run recorded';
  $('agents').replaceChildren(...stages.map(([key,name,role])=>{const done=run?.completed?.includes(key);const card=element('article','','agent'+(done?' done':''));card.append(element('span',role),element('b',name),element('span',done?'Checkpoint saved':run?.failedStage===key?'Failed':'Not completed'));return card;}));
  $('runs').replaceChildren(...runs.map(r=>{const b=element('button','','run');b.setAttribute('aria-pressed',String(r.id===selected));b.append(element('strong',r.id),element('span',r.mode+' · '+r.status),element('span',new Date(r.startedAt).toLocaleString()));b.addEventListener('click',()=>{selected=r.id;render();});return b;}));
  $('notice').textContent=run?'Verification: '+(run.verification?.tests??'not recorded')+' / Sonar: '+(run.verification?.sonarQualityGate??'unknown'):'No recorded runs. Execute npm run demo to create a clearly labeled dry-run.';
}
async function refresh(){try{const res=await fetch('/api/runs');if(!res.ok)throw Error();const data=await res.json();runs=data.runs;$('total').textContent=runs.length;$('complete').textContent=runs.filter(r=>r.status==='completed').length;$('failed').textContent=runs.filter(r=>r.status==='failed').length;$('live').textContent=runs.filter(r=>r.mode==='live').length;$('connection').textContent='Local runtime connected';render();}catch{$('connection').textContent='Runtime unavailable · data may be stale';}}
function theme(light){document.body.classList.toggle('light',light);$('theme').textContent=light?'Long night':'Winter dawn';$('theme').setAttribute('aria-pressed',String(light));}
try{theme(localStorage.getItem('nw-theme')==='light');}catch{theme(false);}
$('theme').addEventListener('click',()=>{const light=!document.body.classList.contains('light');theme(light);try{localStorage.setItem('nw-theme',light?'light':'dark');}catch{}});
$('refresh').addEventListener('click',()=>{void refresh();});void refresh();setInterval(()=>{void refresh();},5000);
