import http from 'node:http';
import {createPairing} from './pairing.mjs';
import {startWeather} from './weather.mjs';
import {startCodexAlerts} from './codex-alerts.mjs';
import {createPhotoshopController} from './photoshop.mjs';
import {createEmojiController} from './emoji-input.mjs';
import {createRunningApps} from './running-apps.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {privateIP,allowedPeer,validOrigin,validHost} from './security.mjs';
const run=promisify(execFile),root=path.dirname(fileURLToPath(import.meta.url));
const emojiCatalog=JSON.parse(fs.readFileSync(path.join(root,'public/emoji-catalog.json')));
const emojiAssets=new Set(emojiCatalog.emojis.map(e=>e.image).filter(Boolean));
const config=JSON.parse(fs.readFileSync(path.join(root,'config.json')));
const pairing=createPairing(root,config.security?.pairing!==false);
const getWeather=startWeather(root,config.weather);
const getCodexAlerts=config.codexAlerts?startCodexAlerts(root):()=>({events:[],usage:{available:false},enabled:false});
const emojiInput=createEmojiController(root,{port:config.port});
const runningApps=createRunningApps(root);
const photoshop=createPhotoshopController(config.apps.find(a=>a.id==='photoshop')?.path);
const port=config.port, actionTimes=new Map();
const address=()=>{const interfaces=os.networkInterfaces();const entries=config.interface==='auto'?Object.entries(interfaces).filter(([name])=>/^en[0-9]+$/.test(name)).flatMap(([,list])=>list):interfaces[config.interface]||[];return entries.find(n=>n.family==='IPv4'&&!n.internal&&privateIP(n.address));};
let latest=null, prevCpu=os.cpus(), collecting=false, storageCollecting=false;
let storage={sampledAt:null,disks:config.disks.map(d=>({label:d.label,available:false}))};
async function collectStorage(){
 if(storageCollecting)return;storageCollecting=true;
 try{const {stdout}=await run(config.python||'/usr/bin/python3',[path.join(root,'collect.py'),'--storage'],{timeout:15000,maxBuffer:1024*1024});storage=JSON.parse(stdout)}
 catch(e){console.error('Armazenamento indisponível:',e.message);storage={sampledAt:Date.now(),disks:storage.disks.map(d=>({label:d.label,available:false}))}}
 finally{storageCollecting=false}
}
async function collect(){
 if(collecting)return;collecting=true;
 try{
  const {stdout}=await run(config.python||'/usr/bin/python3',[path.join(root,'collect.py'),'--fast'],{timeout:4000,maxBuffer:1024*1024,env:{...process.env,MAC_DECK_MEMORY:String(os.totalmem())}});const data=JSON.parse(stdout);
  const cpu=os.cpus();let idle=0,total=0;cpu.forEach((c,i)=>{if(!prevCpu[i])return;idle+=c.times.idle-prevCpu[i].times.idle;Object.keys(c.times).forEach(k=>total+=c.times[k]-prevCpu[i].times[k])});prevCpu=cpu;
  data.cpu=total?Math.max(0,Math.min(100,100*(1-idle/total))):null;
  data.disks=storage.disks;data.storageSampledAt=storage.sampledAt;
  data.uptime=os.uptime();data.model='Mac';data.apps=config.apps.map(({path:p,...a})=>({...a,available:!!p&&fs.existsSync(p),iconUrl:fs.existsSync(path.join(root,'public/icons',a.id+'.png'))?'/icons/'+a.id+'.png':null}));latest=data;
 }catch(e){console.error('Coleta indisponível:',e.message)}finally{collecting=false}
}
collectStorage();setInterval(collectStorage,15000).unref();
collect();setInterval(collect,Math.max(1000,config.metricsIntervalMs||2000)).unref();
const staticFiles={'/pairing.js':['public/pairing.js','text/javascript'],'/pairing.css':['public/pairing.css','text/css'],'/running-apps.js':['public/running-apps.js','text/javascript'],'/running-apps.css':['public/running-apps.css','text/css'],'/emoji-ui.js':['public/emoji-ui.js','text/javascript'],'/emoji-catalog.json':['public/emoji-catalog.json','application/json'],'/emoji-credits.html':['public/emoji-credits.html','text/html; charset=utf-8'],'/UNICODE-LICENSE.txt':['public/UNICODE-LICENSE.txt','text/plain'],'/vendor/twemoji/LICENSE-GRAPHICS':['public/vendor/twemoji/LICENSE-GRAPHICS','text/plain'],'/layout.css':['public/layout.css','text/css'],'/codex-alerts.js':['public/codex-alerts.js','text/javascript'],'/sounds/codex-bell.wav':['public/sounds/codex-bell.wav','audio/wav'],'/':['public/index.html','text/html; charset=utf-8'],'/app.js':['public/app.js','text/javascript'],'/style.css':['public/style.css','text/css'],'/vendor/keep-silk-open/keep.js':['public/vendor/keep-silk-open/keep.js','text/javascript'],'/vendor/keep-silk-open/media.mp3':['public/vendor/keep-silk-open/media.mp3','audio/mpeg']};
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
async function body(req){let b='';for await(const c of req){b+=c;if(b.length>8192)throw Error('Corpo excedido')}return JSON.parse(b)}
async function script(source){return (await run('/usr/bin/osascript',['-e',source],{timeout:8000})).stdout.trim()}
async function volume(){const s=await script('get volume settings');return {level:Number(/output volume:(\d+)/.exec(s)?.[1]),muted:s.includes('output muted:true')}}
async function action(a){
 if(typeof a.id!=='string')throw Error('Ação inválida');
 if(a.id==='running:quit-selected')return runningApps.quitMany(a.appIds);
 if(a.id==='running:quit')return runningApps.quit(a.appId);
 if(a.id==='emoji:insert')return emojiInput.insert(a.emojiId);
 if(a.id==='emoji:search')return emojiInput.openSearch();
 if(a.id==='emoji:authorize')return emojiInput.authorize();
 if(a.id.startsWith('photoshop:'))return photoshop.start(a.id);
 if(a.id.startsWith('app:')){const app=config.apps.find(x=>x.id===a.id.slice(4));if(!app||!fs.existsSync(app.path))throw Error('Aplicativo indisponível');await run('/usr/bin/open',['-a',app.path],{timeout:8000});return {message:`${app.label} aberto`}}
 if(['volume-up','volume-down','mute'].includes(a.id)){const v=await volume();if(a.id==='mute')await script(`set volume output muted ${!v.muted}`);else await script(`set volume output volume ${Math.max(0,Math.min(100,v.level+(a.id==='volume-up'?5:-5)))}`);return {message:'Volume atualizado',volume:await volume()}}
 if(['playpause','next','previous'].includes(a.id)){
  const p=await run('/bin/ps',['-axo','comm'],{timeout:3000});let target=['Spotify','Music','VLC'].find(n=>p.stdout.includes(`/${n}.app/Contents/MacOS/`));
  if(!target)throw Error('Abra Music, Spotify ou VLC no Mac para controlar a mídia.');
  const cmd=target==='VLC'?{playpause:'play',next:'next',previous:'previous'}:{playpause:'playpause',next:'next track',previous:'previous track'};
  await script(`tell application "${target}" to ${cmd[a.id]}`);return {message:`Comando enviado para ${target}`};
 }
 throw Error('Ação não permitida');
}
async function handle(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 const lan=address();const peer=req.socket.remoteAddress;const local=peer==='127.0.0.1';
 if(!local&&(!lan||!allowedPeer(peer,lan.address,lan.netmask)))return send(res,403,{error:'Somente rede local'});
 if(!validHost(req.headers.host,lan?.address,port,local))return send(res,403,{error:'Host inválido'});
 let url;try{url=new URL(req.url,'http://local')}catch{return send(res,400,{error:'URL inválida'})}
 try{
  if(req.method==='POST'&&!validOrigin(req))return send(res,403,{error:'Origem inválida'});
  if(req.method==='GET'&&url.pathname==='/api/session')return send(res,200,{authorized:pairing.authorized(req),required:pairing.enabled});
  if(req.method==='POST'&&url.pathname==='/api/pair'){const data=await body(req);const cookie=pairing.login(data.code,peer);if(cookie)res.setHeader('Set-Cookie',cookie);return send(res,200,{ok:true})}
  const helperSearch=local&&req.method==='POST'&&url.pathname==='/api/emojis/search';
  if(url.pathname.startsWith('/api/')&&url.pathname!=='/api/health'&&!helperSearch&&!pairing.authorized(req))return send(res,401,{error:'Pareie este navegador com o código exibido no Mac.'});
  if(req.method==='GET'&&/^\/icons\/[a-z0-9-]+\.png$/.test(url.pathname)){
   const id=url.pathname.slice(7,-4);if(config.apps.some(a=>a.id===id)){const file=path.join(root,'public/icons',id+'.png');if(fs.existsSync(file)){res.writeHead(200,{'Content-Type':'image/png'});return res.end(fs.readFileSync(file))}}
  }
  if(req.method==='GET'&&url.pathname==='/api/running-apps')return send(res,200,await runningApps.list());
  if(req.method==='GET'&&url.pathname.startsWith('/api/running-apps/icons/')){
   const match=/^\/api\/running-apps\/icons\/([a-f0-9]{64})\.png$/.exec(url.pathname);
   const bytes=match&&runningApps.icon(match[1]);
   if(!bytes)return send(res,404,{error:'Ícone indisponível'});
   res.writeHead(200,{'Content-Type':'image/png','Content-Length':bytes.length,'Cache-Control':'private, max-age=86400'});return res.end(bytes);
  }
  if(req.method==='GET'&&url.pathname.startsWith('/vendor/twemoji/')){
   const name=url.pathname.slice('/vendor/twemoji/'.length);
   if(emojiAssets.has(name)){const data=fs.readFileSync(path.join(root,'public/vendor/twemoji',name));res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=86400','Content-Length':data.length});return res.end(data)}
  }
  if(req.method==='GET'&&staticFiles[url.pathname]){const [f,type]=staticFiles[url.pathname];const bytes=fs.readFileSync(path.join(root,f));
   if(req.headers.range&&type==='audio/mpeg'){const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);if(!m)return send(res,416,{error:'Intervalo inválido'});const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1;if(start>end)return send(res,416,{error:'Intervalo inválido'});res.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${start}-${end}/${bytes.length}`,'Content-Length':end-start+1,'Accept-Ranges':'bytes'});return res.end(bytes.subarray(start,end+1))}
   res.writeHead(200,{'Content-Type':type,'Content-Length':bytes.length,'Accept-Ranges':'bytes'});return res.end(bytes)}
  if(req.method==='GET'&&url.pathname==='/api/codex-alerts')return send(res,200,/silk/i.test(req.headers['user-agent']||'')?getCodexAlerts():{events:[],usage:{available:false},echoOnly:true});
  if(req.method==='GET'&&url.pathname==='/api/health')return send(res,200,{ok:true,access:'local-network'});
  if(req.method==='POST'&&!validOrigin(req))return send(res,403,{error:'Origem inválida'});
  if(req.method==='GET'&&url.pathname==='/api/metrics')return send(res,latest?200:503,latest||{error:'Coletando dados'});
  if(req.method==='GET'&&url.pathname==='/api/weather')return send(res,200,getWeather());
  if(req.method==='GET'&&url.pathname==='/api/volume')return send(res,200,await volume());
  if(req.method==='GET'&&url.pathname==='/api/emojis/search')return send(res,200,emojiInput.searchStatus());
  if(req.method==='POST'&&url.pathname==='/api/emojis/search'){if(!local)return send(res,403,{error:'Busca disponível apenas no Mac'});return send(res,200,emojiInput.updateSearch(await body(req)));}
  if(req.method==='GET'&&url.pathname==='/api/emojis/status')return send(res,200,await emojiInput.status());
  if(req.method==='GET'&&url.pathname==='/api/emojis/diagnostics')return local?send(res,200,emojiInput.diagnostics()):send(res,403,{error:'Diagnóstico disponível apenas no Mac'});
  if(req.method==='GET'&&url.pathname==='/api/photoshop')return send(res,200,photoshop.status());
  if(req.method==='POST'&&url.pathname==='/api/action'){
   const payload=await body(req);
   // Emoji taps have their own bounded, ordered queue. The shared cooldown
   // would otherwise discard deliberate repeated taps or block other controls.
   if(payload.id!=='emoji:insert'){
    if(Date.now()-(actionTimes.get(peer)||0)<300)return send(res,429,{error:'Aguarde um instante'});actionTimes.set(peer,Date.now());
   }
   const result=await action(payload);return send(res,200,{ok:true,...result})
  }
  send(res,404,{error:'Não encontrado'});
 }catch(e){send(res,400,{error:e.message.includes('osascript')?'O macOS não permitiu o controle. Verifique a autorização de Automação no Mac.':e.message})}
}
function makeServer(host){const s=http.createServer((req,res)=>{handle(req,res).catch(()=>{if(!res.headersSent)send(res,500,{error:'Falha interna'});else res.end()})});s.requestTimeout=10000;s.headersTimeout=8000;s.maxConnections=32;s.on('error',e=>console.error('Servidor:',e.message));s.listen(port,host,()=>console.log(`Painel em http://${host}:${port}`));return s}
makeServer('127.0.0.1');let lanServer=null, bound='';
process.once('SIGTERM',()=>{emojiInput.dispose();process.exit(0)});
function bindLAN(){const ip=address()?.address||'';if(ip===bound)return;if(lanServer){lanServer.closeAllConnections();lanServer.close();lanServer=null}bound=ip;if(ip)lanServer=makeServer(ip)}
bindLAN();setInterval(bindLAN,10000).unref();setInterval(()=>{const now=Date.now();for(const [ip,time]of actionTimes)if(now-time>60000)actionTimes.delete(ip)},60000).unref();
