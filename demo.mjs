// Isolated demonstration: synthetic data only, no Mac helpers or account access.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {validOrigin} from './security.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),pub=path.join(root,'public');
const port=Number(process.env.DEMO_PORT||18767),icons=process.env.DEMO_ICONS_DIR||null;
const base=JSON.parse(fs.readFileSync(path.join(root,'config.example.json'))),catalog=JSON.parse(fs.readFileSync(path.join(pub,'emoji-catalog.json')));
const svgNames=new Set(catalog.emojis.map(e=>e.image).filter(Boolean));
const appIDs=['photoshop','illustrator','capcut','safari','calculator'];
const applications=base.apps.map(a=>({...a,path:undefined,available:true,iconUrl:icons&&fs.existsSync(path.join(icons,a.id+'.png'))?'/icons/'+a.id+'.png':null}));
let running=applications.map((a,i)=>({id:String(i+1).padStart(64,'0'),name:a.label,cpu:[12.4,3.1,8.6,.7,0][i],canQuit:true,icon:a.iconUrl}));
const usage={available:true,remainingPercent:72,usedPercent:28,checkedAt:Date.now()},G=1073741824;
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const files=new Set(['index.html','pairing.js','pairing.css','app.js','style.css','layout.css','emoji-ui.js','emoji-catalog.json','emoji-credits.html','UNICODE-LICENSE.txt','running-apps.js','running-apps.css','codex-alerts.js','sounds/codex-bell.wav','vendor/keep-silk-open/keep.js','vendor/keep-silk-open/media.mp3','vendor/twemoji/LICENSE-GRAPHICS']);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.wav':'audio/wav','.mp3':'audio/mpeg','.txt':'text/plain'};
http.createServer(async(req,res)=>{try{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return send(res,403,{error:'Somente demonstração local'});
 const url=new URL(req.url,'http://localhost');res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='POST'){
  if(!validOrigin(req))return send(res,403,{error:'Origem inválida'});
  let body='';for await(const chunk of req){body+=chunk;if(body.length>8192)return send(res,413,{error:'Pedido grande demais'})}const data=JSON.parse(body);
  if(url.pathname!=='/api/action')return send(res,404,{error:'Ação não disponível'});
  if(data.id==='running:quit'||data.id==='running:quit-selected'){const ids=data.appIds||[data.appId];const results=running.filter(a=>ids.includes(a.id)).map(a=>({id:a.id,name:a.name,requested:true}));running=running.filter(a=>!ids.includes(a.id));return send(res,200,{ok:true,results,requested:results.length,message:'Simulação: nenhum aplicativo real foi encerrado.'})}
  return send(res,200,{ok:true,message:'Demonstração: nenhuma ação foi enviada ao Mac.'});
 }
 const now=Date.now();
 if(url.pathname==='/api/session')return send(res,200,{authorized:true,required:false});
 if(url.pathname==='/api/metrics')return send(res,200,{demo:true,sampledAt:now,cpu:28,gpu:43,ram:{used:8.4*G,total:16*G,swap:0},disks:[{label:'SSD interno',available:true,total:512*G,free:218*G,used:294*G},{label:'SSD externo',available:true,total:1024*G,free:640*G,used:384*G}],apps:applications});
 if(url.pathname==='/api/running-apps')return send(res,200,{apps:running});
 if(url.pathname==='/api/photoshop')return send(res,200,{busy:false,sequence:0});
 if(url.pathname==='/api/emojis/status')return send(res,200,{ready:true,count:catalog.emojis.length});
 if(url.pathname==='/api/emojis/search')return send(res,200,{active:false,query:'',revision:0,queryRevision:0,session:null});
 if(url.pathname==='/api/codex-alerts')return send(res,200,{events:[],usage,integrationConfigured:true});
 if(url.pathname==='/api/weather')return send(res,200,{available:true,city:'Cidade de exemplo',timezone:'UTC',fetchedAt:now,stale:false,current:{temperature:24,feelsLike:25,code:2,isDay:true,humidity:65,wind:8},today:{date:new Date(now).toISOString().slice(0,10),min:19,max:27,rainChance:35,rainMm:2.4},hours:Array.from({length:6},(_,i)=>({time:Math.floor(now/3600000)*3600+i*3600,temperature:[24,25,27,26,24,22][i],rainChance:[20,25,35,30,25,20][i]}))});
 if(url.pathname.startsWith('/api/'))return send(res,404,{error:'Endpoint não incluído na demonstração'});
 if(url.pathname==='/demo.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('window.DASHBOARD_DEMO=true;')}
 let name=url.pathname==='/'?'index.html':url.pathname.slice(1),file=path.join(pub,name);
 if(name.startsWith('icons/')&&icons&&appIDs.includes(name.slice(6,-4))&&name.endsWith('.png'))file=path.join(icons,path.basename(name));
 else if(!files.has(name)&&!(name.startsWith('vendor/twemoji/')&&svgNames.has(name.slice('vendor/twemoji/'.length))))return send(res,404,{error:'Arquivo indisponível'});
 let bytes=fs.readFileSync(file);if(name==='index.html')bytes=Buffer.from(bytes.toString().replace('<head>','<head><script src="/demo.js"></script>'));
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain','Cache-Control':'no-store'});res.end(bytes);
 }catch{send(res,400,{error:'Falha na demonstração'})}
}).listen(port,'127.0.0.1',()=>console.log(`Demonstração com dados fictícios: http://127.0.0.1:${port}`));
