import test from 'node:test';
import assert from 'node:assert/strict';
import {cpuSeconds,parseProcesses,processOwners,createRunningApps} from './running-apps.mjs';
const app={pid:100,name:'Test App',bundle:'local.test',path:'/Applications/Test.app',started:'123',icon:'a'.repeat(64),canQuit:true};
function fixture(){
 let at=0,apps=[{...app}],ps='100 1 501 0:01.00 /Applications/Test.app/Contents/MacOS/Test\n101 100 501 0:02.00 /Applications/Test.app/Contents/Helper';
 const calls=[];
 const controller=createRunningApps('/test',{uid:501,cores:4,now:()=>at,run:async(file,args)=>{calls.push({file,args});return {stdout:file==='/bin/ps'?ps:JSON.stringify(args[0]==='--quit'?{requested:true}:{apps})}}});
 return {controller,calls,set(options){if(options.at!==undefined)at=options.at;if(options.apps)apps=options.apps;if(options.ps)ps=options.ps}};
}
test('interpreta tempo acumulado e filtra usuário sem quebrar nomes com espaços',()=>{
 assert.equal(cpuSeconds('13:04.47'),784.47);assert.equal(cpuSeconds('2:13:04.47'),7984.47);assert.equal(cpuSeconds('1-2:00:00'),93600);assert(Number.isNaN(cpuSeconds('oops')));
 const rows=parseProcesses('100 1 501 0:01.50 /Applications/Test App.app/MacOS/Test\n101 1 0 0:01.00 /system\ninvalid',501);assert.equal(rows.size,1);assert.equal(rows.get(100).seconds,1.5);assert.equal(rows.get(100).command,'/Applications/Test App.app/MacOS/Test');
});
test('atribui auxiliares ao app mais próximo e não duplica instâncias',()=>{
 const apps=[app,{...app,pid:200,path:'/Applications/Other.app'}];
 const rows=parseProcesses('100 1 501 0:01 /Applications/Test.app/main\n101 100 501 0:01 /helper\n102 1 501 0:01 /Applications/Test.app/orphan\n200 100 501 0:01 /Applications/Other.app/main\n201 200 501 0:01 /helper\n300 301 501 0:01 /cycle\n301 300 501 0:01 /cycle',501);
 const owners=processOwners(apps,rows);assert.equal(owners.get(101),100);assert.equal(owners.get(102),100);assert.equal(owners.get(201),200);assert(!owners.has(300));
 assert(!processOwners([app,{...app,pid:400}],rows).has(102));
});
test('soma CPU dos auxiliares, normaliza pelos núcleos e reinicia leitura após pausa',async()=>{
 const f=fixture(),first=await f.controller.list();assert.equal(first.apps[0].cpu,null);assert.equal((await f.controller.list()),first);assert.equal(f.calls.length,2);
 f.set({at:2000,ps:'100 1 501 0:03.00 /Applications/Test.app/Contents/MacOS/Test\n101 100 501 0:04.00 /Applications/Test.app/Contents/Helper'});
 assert.equal((await f.controller.list()).apps[0].cpu,50);
 f.set({at:20000});assert.equal((await f.controller.list()).apps[0].cpu,null);
});
test('recusa identificador forjado, lista antiga e componentes protegidos',async()=>{
 const f=fixture(),first=await f.controller.list();await assert.rejects(f.controller.quit('100'),/inválido/);await assert.rejects(f.controller.quit('b'.repeat(64)),/mudou/);
 f.set({at:16000});await assert.rejects(f.controller.quit(first.apps[0].id),/desatualizada/);
 f.set({apps:[{...app,bundle:'com.apple.finder',canQuit:true}]});const protectedApp=(await f.controller.list()).apps[0];assert.equal(protectedApp.canQuit,false);await assert.rejects(f.controller.quit(protectedApp.id),/protegido/);
 assert(!f.calls.some(c=>c.args[0]==='--quit'));assert.equal(f.controller.icon('../secret'),null);
});
test('PID reutilizado não herda CPU e não permite encerrar nova instância',async()=>{
 const f=fixture(),first=await f.controller.list();f.set({apps:[{...app,started:'456'}],at:2000});await assert.rejects(f.controller.quit(first.apps[0].id),/reaberto/);
 const next=await f.controller.list();assert.notEqual(next.apps[0].id,first.apps[0].id);assert.equal(next.apps[0].cpu,null);assert(!f.calls.some(c=>c.args[0]==='--quit'));
});
test('encerramento usa identidade validada e impede pedidos simultâneos',async()=>{
 const f=fixture(),first=await f.controller.list(),id=first.apps[0].id;
 const pending=f.controller.quit(id);await assert.rejects(f.controller.quit(id),/andamento/);assert.equal((await pending).requested,true);
 const quit=f.calls.find(c=>c.args[0]==='--quit');assert.deepEqual(quit.args,['--quit','100','123','local.test','/Applications/Test.app']);
});
function batchFixture(){
 let apps=[app,{...app,pid:200,name:'Second',path:'/Applications/Second.app'},{...app,pid:300,name:'Unselected',path:'/Applications/Unselected.app'}],failPid=null;
 const calls=[],controller=createRunningApps('/test',{uid:501,cores:4,now:()=>0,run:async(file,args)=>{
  calls.push({file,args});
  if(file==='/bin/ps')return {stdout:apps.map(a=>`${a.pid} 1 501 0:01 ${a.path}/main`).join('\n')};
  if(args[0]==='--quit'&&args[1]===failPid)throw new Error('Falha simulada');
  return {stdout:JSON.stringify(args[0]==='--quit'?{requested:true}:{apps})};
 }});
 return {controller,calls,setApps:value=>{apps=value},fail:value=>{failPid=String(value)}};
}
test('grupo encerra exatamente os marcados e não toca no app desmarcado',async()=>{
 const f=batchFixture(),list=await f.controller.list(),ids=list.apps.filter(a=>a.name!=='Unselected').map(a=>a.id);
 const pending=f.controller.quitMany(ids);await assert.rejects(f.controller.quit(ids[0]),/andamento/);
 const result=await pending;assert.equal(result.requested,2);assert.deepEqual(f.calls.filter(c=>c.args[0]==='--quit').map(c=>c.args[1]).sort(),['100','200']);
 await f.controller.list();assert.equal(f.calls.filter(c=>c.file==='/bin/ps').length,2);
});
test('grupo inválido falha antes de encerrar qualquer aplicativo',async()=>{
 const f=batchFixture(),list=await f.controller.list(),id=list.apps[0].id;
 for(const ids of [[],[id,id],[id,'invalid'],Array(65).fill(id)])await assert.rejects(f.controller.quitMany(ids));
 assert(!f.calls.some(c=>c.args[0]==='--quit'));
});
test('grupo registra falhas parciais sem repetir pedidos que deram certo',async()=>{
 const f=batchFixture(),list=await f.controller.list();f.fail(200);
 const result=await f.controller.quitMany(list.apps.filter(a=>a.name!=='Unselected').map(a=>a.id));
 assert.equal(result.requested,1);assert.equal(result.results.filter(a=>!a.requested)[0].name,'Second');assert.equal(f.calls.filter(c=>c.args[0]==='--quit').length,2);
});
test('app reaberto entre seleção e confirmação não recebe encerramento',async()=>{
 const f=batchFixture(),list=await f.controller.list();f.setApps([{...app,started:'new'},{...app,pid:200,name:'Second',path:'/Applications/Second.app'}]);
 const result=await f.controller.quitMany(list.apps.filter(a=>a.name!=='Unselected').map(a=>a.id));assert.equal(result.requested,1);assert.deepEqual(f.calls.filter(c=>c.args[0]==='--quit').map(c=>c.args[1]),['200']);
});
