import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {fileURLToPath} from 'node:url';
import {createEmojiController} from './emoji-input.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));

test('somente emojis do catálogo podem chegar ao helper',async()=>{
 const calls=[];
 const controller=createEmojiController(root,{run:async(binary,args)=>{calls.push(args);return {stdout:JSON.stringify({ok:true})}}});
 for(const invalid of ['','../server.mjs','hello','1f600; open -a Terminal',null])await assert.rejects(()=>controller.insert(invalid),/catálogo/);
 assert.equal(calls.length,0);
 await controller.insert('1f600');assert.deepEqual(calls,[['--insert','1f600']]);
});
test('toques rápidos e repetidos são enviados uma vez cada, na ordem e sem sobreposição',async()=>{
 const calls=[];let active=0,maximum=0;
 const controller=createEmojiController(root,{run:async(binary,args)=>{
  active++;maximum=Math.max(maximum,active);calls.push(args[1]);
  await new Promise(resolve=>setImmediate(resolve));active--;return {stdout:'{"ok":true}'};
 }});
 const ids=['1f600','1f600','1f603','1f600','1f603'];
 await Promise.all(ids.map(id=>controller.insert(id)));
 assert.deepEqual(calls,ids);assert.equal(maximum,1);
});
test('falha interrompe a sequência sem repetição automática e permite novo envio',async()=>{
 let calls=0;
 const controller=createEmojiController(root,{run:async()=>{
  if(++calls===1)throw {stdout:JSON.stringify({error:'Autorize Acessibilidade.'})};
  return {stdout:'{"ok":true}'};
 }});
 const results=await Promise.allSettled([controller.insert('1f600'),controller.insert('1f603')]);
 assert.match(results[0].reason.message,/Autorize/);assert.match(results[1].reason.message,/interrompido/);
 assert.equal(calls,1);await controller.insert('1f600');assert.equal(calls,2);
});
test('fila limitada e expiração evitam longa sequência de emojis atrasados',async()=>{
 let finish,clock=0,calls=0;
 const controller=createEmojiController(root,{now:()=>clock,run:()=>{calls++;return new Promise(resolve=>{finish=()=>resolve({stdout:'{"ok":true}'})})}});
 const tasks=Array.from({length:12},()=>controller.insert('1f600'));
 const results=Promise.allSettled(tasks);
 await assert.rejects(()=>controller.insert('1f603'),/pendentes/);
 clock=2001;finish();
 const settled=await results;
 assert.equal(settled[0].status,'fulfilled');assert.match(settled[1].reason.message,/atrasado/);
 assert.equal(calls,1);assert.equal(settled.filter(r=>r.status==='rejected').length,11);
});
test('busca exige segredo local, ignora atualizações atrasadas e preserva o aplicativo de destino',async()=>{
 let opts;const calls=[];const child=new EventEmitter();
 const controller=createEmojiController(root,{run:async(binary,args)=>{calls.push(args);return {stdout:JSON.stringify(args[0]==='--frontmost'?{pid:123,helper:false}:{ok:true})}},launch:(binary,args,options)=>{opts=options;return child}});
 await controller.openSearch();const token=opts.env.MAC_DECK_SEARCH_TOKEN;
 assert.throws(()=>controller.updateSearch({token:'wrong',query:'amor',sequence:1}),/autorizada/);
 controller.updateSearch({token,query:'coração',sequence:2});controller.updateSearch({token,query:'cor',sequence:1});
 assert.equal(controller.searchStatus().query,'coração');assert.equal(controller.searchStatus().active,true);
 await controller.insert('1f600');assert.deepEqual(calls.at(-1),['--insert','1f600','--target','123']);
 child.emit('exit');assert.equal(controller.searchStatus().active,false);
 assert.throws(()=>controller.updateSearch({token,query:'amor',sequence:3}),/autorizada/);
});

test('transporte aguarda a resposta real após o lançador terminar, inclusive JSON parcial',async()=>{
 const {executeEmojiHelper}=await import('./emoji-input.mjs');
 const fs=await import('node:fs');let calls=0,output;
 const result=await executeEmojiHelper('/fake/Test.app/Contents/MacOS/Test',['--status'],{timeout:1000,launch:async(binary,args)=>{
  calls++;assert(!args.includes('-W'));output=args[args.indexOf('--stdout')+1];
  setTimeout(()=>fs.writeFileSync(output,'{"ready":'),20);
  setTimeout(()=>fs.writeFileSync(output,'{"ready":true}'),65);
 }});
 assert.deepEqual(JSON.parse(result.stdout),{ready:true});assert.equal(calls,1);assert(!fs.existsSync(output));
});
test('transporte preserva erro real do helper em resposta tardia',async()=>{
 const {executeEmojiHelper}=await import('./emoji-input.mjs');const fs=await import('node:fs');
 await assert.rejects(()=>executeEmojiHelper('/fake/Test.app/Contents/MacOS/Test',['--insert','1f600'],{timeout:1000,launch:async(binary,args)=>{
  const output=args[args.indexOf('--stdout')+1];setTimeout(()=>fs.writeFileSync(output,JSON.stringify({error:'Selecione o campo de texto no Mac.'})),30);
 }}),/Selecione o campo/);
});
test('transporte sem resposta expira sem relançar nem alegar falta de autorização',async()=>{
 const {executeEmojiHelper}=await import('./emoji-input.mjs');const fs=await import('node:fs');let calls=0,output;
 await assert.rejects(()=>executeEmojiHelper('/fake/Test.app/Contents/MacOS/Test',['--status'],{timeout:40,launch:async(binary,args)=>{calls++;output=args[args.indexOf('--stdout')+1];}}),error=>error.code==='EMOJI_TIMEOUT');
 assert.equal(calls,1);assert(!fs.existsSync(output));
});

test('reabrir a busca usa o PID exato e atualiza destino, sem criar outra janela',async()=>{
 let front=100,launches=0;const calls=[];const child=new EventEmitter();child.pid=321;
 const controller=createEmojiController(root,{run:async(binary,args)=>{calls.push(args);return {stdout:JSON.stringify(args[0]==='--frontmost'?{pid:front,helper:false}:{ok:true})}},launch:()=>{launches++;return child}});
 await controller.openSearch();front=200;await controller.openSearch();await controller.insert('1f600');
 assert.equal(launches,1);assert(calls.some(args=>JSON.stringify(args)===JSON.stringify(['--show-search','321'])));
 assert.deepEqual(calls.at(-1),['--insert','1f600','--target','200']);
 child.emit('exit');await controller.insert('1f600');assert.deepEqual(calls.at(-1),['--insert','1f600']);
});
test('dois pedidos simultâneos de busca compartilham a abertura e a sessão',async()=>{
 let launches=0;const child=new EventEmitter();child.pid=321;
 const controller=createEmojiController(root,{run:async()=>({stdout:'{"pid":123,"helper":false}'}),launch:()=>{launches++;return child}});
 await Promise.all([controller.openSearch(),controller.openSearch()]);assert.equal(launches,1);
});
test('inserção durante abertura espera pelo destino da nova busca',async()=>{
 const child=new EventEmitter();child.pid=321;let finish;const calls=[];
 const controller=createEmojiController(root,{run:async(binary,args)=>{calls.push(args);if(args[0]==='--frontmost')return new Promise(resolve=>{finish=()=>resolve({stdout:'{"pid":123,"helper":false}'})});return {stdout:'{"ok":true}'}},launch:()=>child});
 const opening=controller.openSearch();const insert=controller.insert('1f600');await new Promise(resolve=>setImmediate(resolve));finish();await Promise.all([opening,insert]);
 assert.deepEqual(calls.at(-1),['--insert','1f600','--target','123']);
});
