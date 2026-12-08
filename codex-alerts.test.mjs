import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {weeklyUsage} from './codex-usage.mjs';import {validEvent} from './codex-alerts.mjs';
import {CompletionTail,watchCodexCompletions} from './codex-completions.mjs';
import crypto from 'node:crypto';
import {estimateTaskUsage,TaskUsageTracker} from './codex-task-usage.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
test('saldo semanal real aceita janela primária ou secundária sem confundir falta de dados com zero',()=>{
 assert.deepEqual(weeklyUsage({rateLimitsByLimitId:{codex:{secondary:{usedPercent:26,windowDurationMins:10080,resetsAt:123}}}},20),{available:true,usedPercent:26,remainingPercent:74,resetsAt:123,checkedAt:20});
 for(const result of [{},{rateLimits:{primary:{windowDurationMins:300,usedPercent:4}}},{rateLimits:{primary:{windowDurationMins:10080,usedPercent:null}}}])assert.equal(weeklyUsage(result).available,false);
});
test('callback preserva notificador anterior e não copia mensagens privadas para a caixa de avisos',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'echo-notify-test-'));fs.copyFileSync(path.join(root,'codex-notify.mjs'),path.join(dir,'codex-notify.mjs'));
 const previous=path.join(dir,'previous.mjs');fs.writeFileSync(previous,"import fs from 'node:fs';fs.writeFileSync(process.argv[2],process.argv[3]);");const capture=path.join(dir,'previous.json');
 fs.writeFileSync(path.join(dir,'codex-notify-previous.json'),JSON.stringify([process.execPath,previous,capture]));
 const input={type:'agent-turn-complete','thread-id':'thread-test','turn-id':'turn-test','last-assistant-message':'PRIVATE ANSWER','input-messages':['PRIVATE PROMPT']};
 execFileSync(process.execPath,[path.join(dir,'codex-notify.mjs'),JSON.stringify(input)]);
 for(let attempt=0;attempt<20&&!fs.existsSync(capture);attempt++)await new Promise(r=>setTimeout(r,25));assert.deepEqual(JSON.parse(fs.readFileSync(capture,'utf8')),input);
 const files=fs.readdirSync(path.join(dir,'codex-inbox'));assert.equal(files.length,1);const raw=fs.readFileSync(path.join(dir,'codex-inbox',files[0]),'utf8');assert.equal(validEvent(JSON.parse(raw)),true);assert(!raw.includes('PRIVATE'));assert(!raw.includes('thread-test'));
 execFileSync(process.execPath,[path.join(dir,'codex-notify.mjs'),JSON.stringify(input)]);assert.equal(fs.readdirSync(path.join(dir,'codex-inbox')).length,1);
 execFileSync(process.execPath,[path.join(dir,'codex-notify.mjs'),JSON.stringify({type:'other'})]);assert.equal(fs.readdirSync(path.join(dir,'codex-inbox')).length,1);
});
test('rejeita identificadores e eventos inválidos',()=>{
 assert.equal(Boolean(validEvent({id:'../../config',createdAt:Date.now(),test:true})),false);
 assert.equal(Boolean(validEvent({id:'f'.repeat(64),createdAt:'now',test:true})),false);
 assert.equal(Boolean(validEvent({id:'f'.repeat(64),createdAt:Date.now(),test:true})),true);
});
test('conclusões reais: ignora histórico, interrupções e agentes internos; aceita escrita dividida',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'echo-tail-'));
 try {
  const file=path.join(dir,'session.jsonl'), events=[], now=Date.now();
  const meta=source=>JSON.stringify({type:'session_meta',payload:{id:'thread-test',source}})+'\n';
  const row=(type,id='turn-test')=>JSON.stringify({timestamp:new Date(now).toISOString(),type:'event_msg',payload:{type,turn_id:id,last_agent_message:'PRIVATE'}})+'\n';
  fs.writeFileSync(file,meta('vscode')+row('task_complete','old'));
  const tail=new CompletionTail(file,e=>events.push(e),{existing:true,since:now});
  tail.read();assert.equal(events.length,0);
  fs.appendFileSync(file,row('task_started')+row('turn_aborted')+row('task_complete').slice(0,40));tail.read();assert.equal(events.length,0);
  fs.appendFileSync(file,row('task_complete').slice(40));tail.read();assert.equal(events.length,1);assert.equal(events[0].test,false);assert(!JSON.stringify(events).includes('PRIVATE'));
  tail.read();assert.equal(events.length,1);
  const sub=path.join(dir,'sub.jsonl');fs.writeFileSync(sub,meta({subagent:{other:'guardian'}})+row('task_complete'));
  new CompletionTail(sub,e=>events.push(e),{since:now}).read();assert.equal(events.length,1);
  // Uses the same identity as notify, so the two paths cannot ring twice.
  assert.equal(events[0].id,crypto.createHash('sha256').update(JSON.stringify(['thread-test','turn-test'])).digest('hex'));
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('observador acompanha arquivos novos e existentes sem repetir conclusões antigas',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'echo-watch-')), sessions=path.join(dir,'sessions'), inbox=path.join(dir,'inbox');
 fs.mkdirSync(sessions);fs.mkdirSync(inbox);
 const meta=id=>JSON.stringify({type:'session_meta',payload:{id,source:'vscode'}})+'\n';
 const done=id=>JSON.stringify({type:'event_msg',timestamp:new Date().toISOString(),payload:{type:'task_complete',turn_id:id}})+'\n';
 const old=path.join(sessions,'old.jsonl');fs.writeFileSync(old,meta('old')+done('old'));
 const watcher=watchCodexCompletions(sessions,inbox);
 try {
  assert.equal(watcher.status().available,true);watcher.scan();assert.equal(fs.readdirSync(inbox).length,0);
  fs.appendFileSync(old,done('new-turn'));
  fs.writeFileSync(path.join(sessions,'new.jsonl'),meta('new')+done('first-turn'));
  for(let i=0;i<260&&fs.readdirSync(inbox).length<2;i++){await new Promise(r=>setTimeout(r,25));watcher.scan();}
  assert.equal(fs.readdirSync(inbox).length,2);assert(watcher.status().lastDetectedAt);
 } finally {watcher.close();fs.rmSync(dir,{recursive:true,force:true});}
});
test('estimativa separa variação, saldo sem mudança, renovação e dados ausentes',()=>{
 const context={startedAt:1000,endedAt:10000};
 const before={available:true,usedPercent:20,checkedAt:2000,resetsAt:1000};
 const after={available:true,usedPercent:22,checkedAt:11000,resetsAt:1000};
 assert.deepEqual(estimateTaskUsage(before,after,context),{available:true,estimated:true,percentagePoints:2,reason:'measured'});
 assert.equal(estimateTaskUsage(before,{...after,usedPercent:20},context).reason,'no_change');
 for(const changed of [{...after,resetsAt:2000},{...after,usedPercent:1},{...after,resetsAt:null}])assert.equal(estimateTaskUsage(before,changed,context).reason,'reset');
 assert.equal(estimateTaskUsage({available:false},after,context).available,false);
 assert.equal(estimateTaskUsage({...before,checkedAt:10000},after,context).reason,'late_baseline');
 assert.equal(estimateTaskUsage(before,{...after,checkedAt:50000},context).reason,'late_snapshot');
 assert.equal(estimateTaskUsage(before,after,{...context,overlap:true}).reason,'overlap');
});
test('mede trabalhos novos e impede atribuição a um só trabalho quando há sobreposição',async()=>{
 const before={available:true,usedPercent:20,checkedAt:2000,resetsAt:1000},after={...before,usedPercent:23,checkedAt:11000};
 let calls=0;const tracker=new TaskUsageTracker(async()=>{calls++;return before});
 const start=id=>tracker.lifecycle({id,type:'task_started',at:1000});
 const end=id=>tracker.lifecycle({id,type:'task_complete',at:10000});
 const finish=id=>tracker.finish({id,createdAt:10000,test:false},after);
 start('a');start('a');end('a');assert.equal((await finish('a')).percentagePoints,3);assert.equal(calls,1);
 start('b');start('c');end('b');assert.equal((await finish('b')).reason,'overlap');end('c');assert.equal((await finish('c')).reason,'overlap');
 start('d');tracker.lifecycle({id:'d',type:'turn_aborted',at:3000});assert.equal((await finish('d')).reason,'missing_start');
 assert.equal((await finish('no-baseline')).reason,'missing_start');assert.equal(tracker.jobs.size,0);
});
test('eventos de início e fim usam a mesma identidade e não incluem conteúdo do chat',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'echo-life-'));
 try{
  const file=path.join(dir,'session.jsonl'),lifecycle=[],events=[],now=Date.now();
  const meta={type:'session_meta',payload:{id:'user-chat',source:'vscode'}};
  const rows=['task_started','task_complete'].map(type=>({type:'event_msg',timestamp:new Date(now).toISOString(),payload:{type,turn_id:'work',last_agent_message:'PRIVATE'}}));
  fs.writeFileSync(file,[meta,...rows].map(row=>JSON.stringify(row)).join('\n')+'\n');
  new CompletionTail(file,e=>events.push(e),{since:now,onLifecycle:e=>lifecycle.push(e)}).read();
  assert.deepEqual(lifecycle.map(e=>e.type),['task_started','task_complete']);assert.equal(lifecycle[0].id,events[0].id);assert(!JSON.stringify(lifecycle).includes('PRIVATE'));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
