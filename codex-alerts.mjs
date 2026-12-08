import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {watchCodexCompletions} from './codex-completions.mjs';
import {readWeeklyUsage} from './codex-usage.mjs';
import {TaskUsageTracker} from './codex-task-usage.mjs';
export function validEvent(input){return input&&typeof input.id==='string'&&/^[a-f0-9]{64}$/.test(input.id)&&Number.isFinite(input.createdAt)&&typeof input.test==='boolean'}
export function startCodexAlerts(root){
 const directory=path.join(root,'codex-inbox'),saved=path.join(root,'codex-alert-state.json');fs.mkdirSync(directory,{recursive:true,mode:0o700});
 const taskUsage=new TaskUsageTracker(readWeeklyUsage);
 const completions=watchCodexCompletions(path.join(os.homedir(),'.codex','sessions'),directory,event=>taskUsage.lifecycle(event));
 let state={events:[],usage:{available:false},updatedAt:null},working=false,usageJob=null;
 try{const old=JSON.parse(fs.readFileSync(saved,'utf8'));if(Array.isArray(old.events))state.events=old.events.filter(validEvent).slice(-30);}catch{}
 function persist(){const tmp=saved+'.tmp';fs.writeFileSync(tmp,JSON.stringify(state),{mode:0o600});fs.renameSync(tmp,saved)}
 async function refresh(){if(usageJob)return usageJob;usageJob=readWeeklyUsage().then(usage=>{state.usage=usage;return usage}).finally(()=>{usageJob=null});return usageJob}
 async function scan(){if(working)return;working=true;try{
  completions.scan();
  const files=fs.readdirSync(directory).filter(n=>/^[a-f0-9]{64}\.json$/.test(n)).slice(0,50);
  const pending=[];
  for(const name of files){const file=path.join(directory,name);try{if(fs.statSync(file).size>2048){fs.unlinkSync(file);continue}const event=JSON.parse(fs.readFileSync(file,'utf8'));if(validEvent(event)&&!state.events.some(e=>e.id===event.id)&&!pending.some(e=>e.id===event.id)&&event.createdAt>Date.now()-10*60000&&event.createdAt<Date.now()+60000)pending.push(event);fs.unlinkSync(file)}catch{}}
  if(pending.length){const usage=await refresh();completions.scan();for(const event of pending)state.events.push({...event,usage,taskUsage:await taskUsage.finish(event,usage),receivedAt:Date.now()});state.events=state.events.slice(-30);state.updatedAt=Date.now();persist()}
 }catch(e){console.error('Avisos do Codex indisponíveis:',e.message)}finally{working=false}}
 refresh();scan();const timer=setInterval(scan,1500);timer.unref();
 return ()=>({events:state.events,usage:state.usage,updatedAt:state.updatedAt,integrationConfigured:fs.existsSync(path.join(root,'codex-notify-previous.json')),completionWatcher:completions.status()});
}
