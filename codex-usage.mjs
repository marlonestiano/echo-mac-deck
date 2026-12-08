import fs from 'node:fs';
import {spawn} from 'node:child_process';
import readline from 'node:readline';
const candidates=['/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex','/Applications/Codex.app/Contents/Resources/codex','/opt/homebrew/bin/codex'];
export function weeklyUsage(result,now=Date.now()){
 const bucket=result?.rateLimitsByLimitId?.codex??result?.rateLimits;
 const window=[bucket?.primary,bucket?.secondary].find(w=>w?.windowDurationMins===10080);
 if(!window||typeof window.usedPercent!=='number'||!Number.isFinite(window.usedPercent))return {available:false,checkedAt:now};
 const used=Math.max(0,Math.min(100,window.usedPercent));
 return {available:true,usedPercent:used,remainingPercent:100-used,resetsAt:window.resetsAt??null,checkedAt:now};
}
export function readWeeklyUsage(){return new Promise(resolve=>{
 const binary=candidates.find(p=>fs.existsSync(p));if(!binary)return resolve({available:false,checkedAt:Date.now()});
 let finished=false,reader,child;const finish=result=>{if(finished)return;finished=true;clearTimeout(timer);reader?.close();child?.stdin.destroy();child?.kill();resolve(result)};
 const timer=setTimeout(()=>finish({available:false,checkedAt:Date.now()}),15000);
 try{child=spawn(binary,['app-server','--listen','stdio://'],{stdio:['pipe','pipe','ignore']});}catch{return finish({available:false,checkedAt:Date.now()})}
 child.on('error',()=>finish({available:false,checkedAt:Date.now()}));child.on('exit',()=>finish({available:false,checkedAt:Date.now()}));child.stdin.on('error',()=>finish({available:false,checkedAt:Date.now()}));
 const send=value=>{if(!finished)child.stdin.write(JSON.stringify(value)+'\n')};
 reader=readline.createInterface({input:child.stdout});reader.on('line',line=>{let msg;try{msg=JSON.parse(line)}catch{return}
  if(msg.id===1){if(msg.error)return finish({available:false,checkedAt:Date.now()});send({method:'initialized'});send({id:2,method:'account/rateLimits/read',params:{}})}
  if(msg.id===2)finish(weeklyUsage(msg.result));
 });
 // Read-only account request: no thread, model call, reset, or purchase.
 send({id:1,method:'initialize',params:{clientInfo:{name:'echo_dashboard_usage',title:'Mac Deck',version:'1.0.0'},capabilities:{experimentalApi:true}}});
})}
