import fs from 'node:fs';
import path from 'node:path';
import {execFile, spawn} from 'node:child_process';
import {promisify} from 'node:util';
import crypto from 'node:crypto';
import os from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';

const executeFile = promisify(execFile);
export async function executeEmojiHelper(binary, args, {timeout=5000,maxBuffer=32768,launch=executeFile}={}) {
 // LaunchServices preserves the app's own user-granted identity. Directly
 // spawning the binary inherits the background Node service's TCC identity.
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'mac-deck-emoji-'));
 const output=path.join(directory,'result.json');
 fs.writeFileSync(output,'',{mode:0o600});
 try {
  const app=path.dirname(path.dirname(path.dirname(binary)));
  const deadline=Date.now()+timeout;
  // `open -W` can return before the helper writes its reply on this macOS.
  // Launch once, then wait for the actual JSON reply, including partial writes.
  await launch('/usr/bin/open',['-n','-g','-a',app,'--stdout',output,'--stderr','/dev/null','--args',...args],{timeout,maxBuffer});
  while(true){
   const stdout=await fs.promises.readFile(output,'utf8');
   let result;
   try{result=JSON.parse(stdout)}catch{}
   if(result&&typeof result==='object'){
    if(result.error)throw Object.assign(new Error(result.error),{stdout});
    return {stdout};
   }
   if(Date.now()>=deadline)throw Object.assign(new Error('O Mac demorou para responder. O envio não será repetido automaticamente.'),{code:'EMOJI_TIMEOUT'});
   await delay(15);
  }
 } finally { fs.rmSync(directory,{recursive:true,force:true}); }
}
export function createEmojiController(root, {port=8766, run=executeEmojiHelper, launch=spawn, now=Date.now} = {}) {
 const catalog = JSON.parse(fs.readFileSync(path.join(root, 'public/emoji-catalog.json')));
 const allowed = new Set(catalog.emojis.map(e => e.id));
 const binary = path.join(root, 'native/Mac Deck Emojis.app/Contents/MacOS/MacDeckEmojis');
 let insertTail = Promise.resolve(), pendingInserts = 0, insertGeneration = 0;
 let searchProcess=null, targetPid=0, token='', sequence=0, revision=0, query='',searchSession='',queryRevision=0,searchOpening=null,statusRequest=null;
 const diagnostics=[];
 function record(data){diagnostics.push({at:new Date(now()).toISOString(),...data});if(diagnostics.length>40)diagnostics.shift();}
 async function invoke(args) {
  try {
   const {stdout} = await run(binary, args, {timeout:5000, maxBuffer:32768});
   return JSON.parse(stdout);
  } catch (error) {
   let result;
   try { result = JSON.parse(error.stdout || ''); } catch {}
   if(!result?.error)console.warn('Falha de comunicação com helper de emojis:',args[0],error.code||error.name||'erro',String(error.message||'').slice(0,200));
   throw new Error(result?.error || (error.code==='EMOJI_TIMEOUT'?error.message:'Não foi possível comunicar com o Mac. Tente novamente.'));
  }
 }
 return {
  async status() { if(!statusRequest)statusRequest=invoke(['--status']).finally(()=>{statusRequest=null});return {...await statusRequest,count:allowed.size}; },
  async authorize() { return {...await invoke(['--authorize']), message:'No Mac, autorize Mac Deck Emojis em Privacidade e Segurança → System & App Protection Override.'}; },
  searchStatus(){return {query, revision, active:!!searchProcess,session:searchSession,queryRevision};},
  diagnostics(){return {pending:pendingInserts,searchActive:!!searchProcess,events:[...diagnostics]};},
  dispose(){if(searchProcess)searchProcess.kill();searchProcess=null;targetPid=0;token='';},
  updateSearch(data){
   if(!searchProcess || typeof data.token!=='string' || data.token!==token)throw new Error('Busca não autorizada.');
   if(typeof data.query!=='string'||data.query.length>160||!Number.isSafeInteger(data.sequence)||data.sequence<1)throw new Error('Busca inválida.');
   if(data.sequence>sequence){sequence=data.sequence;query=data.query.normalize('NFC').slice(0,80);revision++;queryRevision++;}
   return {ok:true};
  },
  openSearch(){
   if(searchOpening)return searchOpening;
   const previousInserts=insertTail;
   searchOpening=(async()=>{
   await previousInserts;
   const front=await invoke(['--frontmost']);
   if(front.pid>0&&!front.helper)targetPid=front.pid;
   if(searchProcess){await invoke(['--show-search',String(searchProcess.pid)]);queryRevision++;return {message:'Digite na janela de busca no Mac.'};}
   token=crypto.randomBytes(24).toString('hex');searchSession=crypto.randomUUID();sequence=0;query='';revision++;queryRevision=0;
   const child=launch(binary,['--search'],{stdio:'ignore',env:{...process.env,MAC_DECK_SEARCH_URL:`http://127.0.0.1:${port}`,MAC_DECK_SEARCH_TOKEN:token}});
   searchProcess=child;
   const closed=()=>{if(searchProcess===child){searchProcess=null;targetPid=0;token='';revision++;}};
   child.on('error',closed);
   child.on('exit',closed);
   return {message:'Digite na janela de busca no Mac e escolha na Echo.'};
   })().finally(()=>{searchOpening=null});
   return searchOpening;
  },
  async insert(id) {
   if(typeof id !== 'string' || !allowed.has(id)) throw new Error('Emoji fora do catálogo.');
   if(pendingInserts>=12) throw new Error('Muitos emojis pendentes. Espere um instante.');
   const queuedAt=now(), generation=insertGeneration, opening=searchOpening;
   pendingInserts++;
   const task=insertTail.then(async()=>{
    if(opening)await opening;
    if(generation!==insertGeneration)throw new Error('Envio interrompido. Selecione o campo no Mac e tente novamente.');
    if(now()-queuedAt>2000)throw new Error('Envio atrasado. Toque novamente no emoji.');
    const started=now();
    const result=await invoke(['--insert', id, ...(targetPid>0?['--target',String(targetPid)]:[])]);
    record({ok:true,ms:now()-started,app:result.destination||null,pid:result.targetPid||null,role:result.role||null,fromSearch:!!result.returnedFromSearch,method:result.method||null});
    return result;
   }).catch(error=>{record({ok:false,error:error.message});if(generation===insertGeneration)insertGeneration++;throw error;}).finally(()=>{pendingInserts--;});
   insertTail=task.catch(()=>{});
   return task;
  }
 };
}
