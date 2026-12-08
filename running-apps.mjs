import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const execute=promisify(execFile);
const protectedBundles=new Set(['com.apple.finder','com.apple.loginwindow','com.apple.dock','com.apple.systemuiserver','local.echo-mac-deck.emojis']);

export function cpuSeconds(value){
 const match=/^(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/.exec(value);
 return match?Number(match[1]||0)*86400+Number(match[2]||0)*3600+Number(match[3])*60+Number(match[4]):NaN;
}
export function parseProcesses(text,uid){
 const rows=new Map();
 for(const line of text.split('\n')){
  const m=/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(line);
  if(!m||Number(m[3])!==uid)continue;
  const seconds=cpuSeconds(m[4]);if(!Number.isFinite(seconds))continue;
  rows.set(Number(m[1]),{pid:Number(m[1]),parent:Number(m[2]),seconds,command:m[5]});
 }
 return rows;
}
export function processOwners(apps,processes){
 const roots=new Map(apps.map(app=>[app.pid,app])),owners=new Map();
 for(const process of processes.values()){
  let current=process;const seen=new Set();let owner;
  while(current&&!seen.has(current.pid)){
   seen.add(current.pid);if(roots.has(current.pid)){owner=roots.get(current.pid);break;}current=processes.get(current.parent);
  }
  if(!owner){const matches=apps.filter(app=>process.command.startsWith(app.path+'/'));if(matches.length===1)owner=matches[0];}
  if(owner)owners.set(process.pid,owner.pid);
 }
 return owners;
}
export function createRunningApps(root,{run=execute,now=()=>performance.now(),uid=process.getuid(),cores=os.cpus().length}={}){
 const helper=path.join(root,'native/RunningApps'),icons=path.join(root,'cache/running-icons');
 let dirty=false,state=null,lastAt=-Infinity,inFlight=null,previous=null,records=new Map();const quitting=new Set();
 const secret=crypto.randomBytes(32);
 const identity=app=>JSON.stringify([app.pid,app.started,app.bundle,app.path]);
 const token=app=>crypto.createHmac('sha256',secret).update(identity(app)).digest('hex');
 async function native(args){
  try{const {stdout}=await run(helper,args,{timeout:5000,maxBuffer:1024*1024});const value=JSON.parse(stdout);if(value.error)throw new Error(value.error);return value;}
  catch(error){let value;try{value=JSON.parse(error.stdout||'')}catch{}throw new Error(value?.error||error.message||'Não foi possível consultar os aplicativos.');}
 }
 async function snapshot(){
  const [data,ps]=await Promise.all([native(['--list',icons]),run('/bin/ps',['-axo','pid=,ppid=,uid=,time=,comm='],{timeout:4000,maxBuffer:4*1024*1024,env:{...process.env,LC_ALL:'C'}})]);
  const at=now(),processes=parseProcesses(ps.stdout,uid);
  const apps=data.apps.filter(app=>Number.isInteger(app.pid)&&processes.has(app.pid)&&typeof app.path==='string'&&typeof app.bundle==='string'&&typeof app.started==='string');
  const owners=processOwners(apps,processes),totals=new Map(),ids=new Map(apps.map(app=>[app.pid,identity(app)]));
  const elapsed=previous?(at-previous.at)/1000:0,valid=elapsed>=.1&&elapsed<=10;
  for(const p of processes.values()){
   const owner=owners.get(p.pid),old=previous?.processes.get(p.pid);
   if(!owner||!valid||!old||old.command!==p.command||p.seconds<old.seconds||previous.owners.get(p.pid)!==owner||previous.ids.get(owner)!==ids.get(owner))continue;
   totals.set(owner,(totals.get(owner)||0)+(p.seconds-old.seconds));
  }
  records=new Map(apps.map(app=>[token(app),app]));
  const list=apps.map(app=>({id:token(app),name:app.name,cpu:valid&&previous.ids.get(app.pid)===identity(app)?Math.min(100,Math.max(0,(totals.get(app.pid)||0)/elapsed/Math.max(1,cores)*100)):null,icon:/^[a-f0-9]{64}$/.test(app.icon||'')?`/api/running-apps/icons/${app.icon}.png`:null,canQuit:!!app.canQuit&&!protectedBundles.has(app.bundle.toLowerCase())})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id));
  previous={at,processes,owners,ids};lastAt=at;dirty=false;
  state={apps:list,sampledAt:Date.now(),cpuBasis:'total-machine',intervalMs:2000};return state;
 }
 function list(){if(inFlight)return inFlight;if(!dirty&&state&&now()-lastAt<1000)return Promise.resolve(state);inFlight=snapshot().finally(()=>{inFlight=null});return inFlight;}
 function validate(id){
  if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw new Error('Aplicativo inválido.');
  const app=records.get(id);if(!app)throw new Error('O aplicativo mudou. Atualize a lista.');
  if(now()-lastAt>15000)throw new Error('A lista está desatualizada. Atualize antes de encerrar.');
  if(!app.canQuit||protectedBundles.has(app.bundle.toLowerCase()))throw new Error('Este componente do sistema está protegido.');
  if(quitting.has(id))throw new Error('O pedido de encerramento já está em andamento.');
  return app;
 }
 async function requestQuit(app,current){
  if(!current.apps.some(item=>identity(item)===identity(app)&&item.canQuit))throw new Error('O aplicativo já fechou ou foi reaberto. Atualize a lista.');
  // The native helper rechecks this exact instance immediately before quitting.
  return native(['--quit',String(app.pid),app.started,app.bundle,app.path]);
 }
 return {
  list,
  icon(key){if(!/^[a-f0-9]{64}$/.test(key)||![...records.values()].some(app=>app.icon===key))return null;try{return fs.readFileSync(path.join(icons,key+'.png'));}catch{return null;}},
  async quit(id){
   const app=validate(id);quitting.add(id);
   try{return await requestQuit(app,await native(['--list',icons]));}
   finally{dirty=true;quitting.delete(id);}
  },
  async quitMany(ids){
   if(!Array.isArray(ids)||!ids.length||ids.length>64||new Set(ids).size!==ids.length)throw new Error('Selecione de 1 a 64 aplicativos, sem repetir.');
   // Validate every selection before issuing any quit request. Unselected apps
   // are never added, even if the running list changes while this job executes.
   const selected=ids.map(id=>({id,app:validate(id)}));
   ids.forEach(id=>quitting.add(id));
   try{
    const current=await native(['--list',icons]),results=new Array(selected.length);let next=0;
    async function worker(){
     while(next<selected.length){const index=next++,{id,app}=selected[index];
      try{await requestQuit(app,current);results[index]={id,name:app.name,requested:true};}
      catch(error){results[index]={id,name:app.name,requested:false,error:error.message};}
     }
    }
    await Promise.all(Array.from({length:Math.min(4,selected.length)},()=>worker()));
    return {results,requested:results.filter(item=>item.requested).length};
   }finally{dirty=true;ids.forEach(id=>quitting.delete(id));}
  }
 };
}
