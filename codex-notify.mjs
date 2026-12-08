// Codex's documented `notify` callback. Keep the existing computer-use callback intact.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const raw=process.argv[2];
if(!raw)process.exit(0);
try{
 const previous=JSON.parse(fs.readFileSync(path.join(root,'codex-notify-previous.json'),'utf8'));
 if(Array.isArray(previous)&&previous.length&&previous.every(x=>typeof x==='string')&&!previous.includes(fileURLToPath(import.meta.url))){
  const child=spawn(previous[0],[...previous.slice(1),raw],{stdio:'ignore',detached:true});child.on('error',()=>{});child.unref();
 }
}catch{}
try{
 const input=JSON.parse(raw);if(input.type!=='agent-turn-complete')process.exit(0);
 const id=crypto.createHash('sha256').update(JSON.stringify([input['thread-id'],input['turn-id']??[input['last-assistant-message']??raw,Math.floor(Date.now()/5000)]])).digest('hex');
 const directory=path.join(root,'codex-inbox');fs.mkdirSync(directory,{recursive:true,mode:0o700});
 // Do not copy prompts, answers, credentials, paths or chat contents to the dashboard.
 const event={id,createdAt:Date.now(),test:false};
 const temporary=path.join(directory,'.'+id+'.'+process.pid+'.tmp');
 fs.writeFileSync(temporary,JSON.stringify(event),{mode:0o600});fs.renameSync(temporary,path.join(directory,id+'.json'));
}catch{}
