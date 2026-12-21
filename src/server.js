import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(process.env.NIGHTWATCH_RUNS_DIR || './runs');
const web=fileURLToPath(new URL('../web/',import.meta.url));
const assets={'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css'],'/app.js':['app.js','text/javascript']};
async function snapshot(){
  const names=await readdir(root).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
  const runs=[];
  for(const name of names.filter(n=>/^[a-zA-Z0-9_-]{1,80}\.json$/.test(n)).slice(0,200)){
    const data=await readFile(join(root,name),'utf8');
    let s;
    try { s=JSON.parse(data); } catch { continue; }
    if (!s || typeof s.id!=='string' || !Array.isArray(s.completed)) continue;
    runs.push({id:s.id,mode:s.mode,status:s.status,startedAt:s.startedAt,finishedAt:s.finishedAt,completed:s.completed,failedStage:s.failedStage,verification:s.results?.verify?{tests:s.results.verify.tests,sonarQualityGate:s.results.verify.sonarQualityGate}:null});
  }
  return {runs:runs.sort((a,b)=>String(b.startedAt).localeCompare(String(a.startedAt))),updatedAt:new Date().toISOString()};
}
const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control','no-store');
  try{
    if(req.method!=='GET'){res.writeHead(405);return res.end();}
    const path=new URL(req.url,'http://localhost').pathname;
    if(path==='/api/runs'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(await snapshot()));}
    if(!Object.hasOwn(assets,path)){res.writeHead(404);return res.end('Not found');}
    const [file,type]=assets[path];res.setHeader('Content-Type',type);res.end(await readFile(join(web,file)));
  }catch{res.writeHead(500);res.end('Unable to load local run data');}
});
server.listen(Number(process.env.PORT || 4173),'127.0.0.1',()=>console.log('NightWatch command center: http://127.0.0.1:'+server.address().port));
