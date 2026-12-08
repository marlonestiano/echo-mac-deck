import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('./public/emoji-ui.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function setup(options={}){
 const nodes=new Map(),events={},requests=[],storage=new Map();let clock=0,timerID=0;const timers=new Map(),intervals=[];let searchReply={session:null,queryRevision:0,revision:0,query:"",active:false};
 function node(){return {dataset:{},children:[],disabled:false,hidden:false,value:'',textContent:'',classList:{add(){},remove(){}},setAttribute(){},appendChild(child){this.children.push(child)},replaceChildren(fragment){this.children=fragment.children},addEventListener(type,fn){this[type]=fn},closest(){return this}};}
 function get(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);}
 get('emojiCategory').value='popular';get('emojiTone').value='0';get('emojiStatus').textContent='Selecione um campo de texto no Mac.';
 const document={getElementById:get,createElement:node,createDocumentFragment:node,addEventListener(type,fn){events[type]=fn},hidden:false};
 const json=value=>({ok:true,json:async()=>value});
 const fetch=async(url,options)=>{
  if(url==='/emoji-catalog.json')return json(options.catalog||{groups:[],emojis:[{id:'1f600',emoji:'😀',name:'sorriso',keywords:'sorriso',group:'faces',tones:[]},{id:'1f603',emoji:'😃',name:'sorriso grande',keywords:'sorriso',group:'faces',tones:[]}]});
  if(url==='/api/emojis/status')return json({ready:true});
  if(url==='/api/emojis/search')return typeof searchReply==='function'?searchReply():json(searchReply);
  assert.equal(url,'/api/action');
  return new Promise(resolve=>requests.push({data:JSON.parse(options.body),finish:(ok=true)=>resolve({ok,json:async()=>ok?{ok:true,message:'Emoji enviado ao campo ativo no Mac.'}:{error:'Falha simulada.'}})}));
 };
 vm.runInNewContext(source,{document,fetch,Map,Date:{now:()=>clock},setInterval(fn){intervals.push(fn)},setTimeout(fn,ms){const id=++timerID;timers.set(id,{fn,ms});return id},clearTimeout(id){timers.delete(id)},localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}});
 await events['dashboard-tab']({detail:'emojis'});await tick();
 const buttons=get('emojiGrid').children;
 return {get,requests,storage,buttons,tap:(i=0)=>get('emojiGrid').click({target:get('emojiGrid').children[i]}),advance:ms=>{clock+=ms},setSearch:value=>{searchReply=value},poll:async()=>{intervals[0]();await tick()},expireRequests:()=>{for(const [id,t]of timers){if(t.ms===6500){timers.delete(id);t.fn()}}},events};
}
test('cinco toques durante um envio lento permanecem clicáveis e chegam na ordem sem mensagem repetitiva',async()=>{
 const ui=await setup();[0,0,1,0,0].forEach(ui.tap);
 assert.equal(ui.requests.length,1);assert(ui.buttons.every(button=>!button.disabled));
 for(let i=0;i<5;i++){assert.equal(ui.requests.length,i+1);ui.requests[i].finish();await tick();}
 assert.deepEqual(ui.requests.map(r=>r.data.emojiId),['1f600','1f600','1f603','1f600','1f600']);
 assert.equal(ui.get('emojiStatus').textContent,'');
 assert.deepEqual(JSON.parse(ui.storage.get('mac-deck-recent-emojis')),['1f600','1f603']);
});
test('falha de envio cancela pendências sem duplicar emojis e mantém o próximo toque disponível',async()=>{
 const ui=await setup();ui.tap();ui.tap();ui.tap();ui.requests[0].finish(false);await tick();
 assert.equal(ui.requests.length,1);assert.equal(ui.get('emojiStatus').textContent,'Falha simulada.');
 ui.tap(1);assert.equal(ui.requests.length,2);ui.requests[1].finish();await tick();
 assert.equal(ui.get('emojiStatus').textContent,'');
});
test('toques que ficaram atrasados não são inseridos muito depois',async()=>{
 const ui=await setup();ui.tap();ui.tap();ui.advance(2001);ui.requests[0].finish();await tick();
 assert.equal(ui.requests.length,1);assert.match(ui.get('emojiStatus').textContent,/atrasado/);
});

test('requisição sem resposta libera a fila; resultado tardio não reenvia nem altera recentes',async()=>{
 const ui=await setup();ui.tap();ui.tap();ui.expireRequests();await tick();
 assert.match(ui.get('emojiStatus').textContent,/Sem resposta/);assert.equal(ui.requests.length,1);
 ui.tap(1);assert.equal(ui.requests.length,2);ui.requests[1].finish();await tick();ui.requests[0].finish();await tick();
 assert.deepEqual(JSON.parse(ui.storage.get('mac-deck-recent-emojis')),['1f603']);assert.equal(ui.get('emojiStatus').textContent,'');
});
test('fechar a busca não restaura filtro antigo após escolher categoria',async()=>{
 const ui=await setup();ui.setSearch({session:'s1',queryRevision:1,revision:1,query:'sorriso',active:true});await ui.poll();
 assert.match(ui.get('emojiPage').textContent,/sorriso/);
 ui.get('emojiCategory').value='popular';ui.get('emojiCategory').onchange();
 ui.setSearch({session:'s1',queryRevision:1,revision:2,query:'sorriso',active:false});await ui.poll();
 assert.equal(ui.get('emojiCategory').value,'popular');assert(!ui.get('emojiPage').textContent.includes('sorriso'));
});
test('resposta de pesquisa antiga não desfaz categoria escolhida durante a requisição',async()=>{
 const ui=await setup();let finish;
 ui.setSearch(()=>new Promise(resolve=>{finish=()=>resolve({ok:true,json:async()=>({session:'s1',queryRevision:1,query:'sorriso',active:true})})}));
 await ui.poll();ui.get('emojiCategory').value='recent';ui.get('emojiCategory').onchange();finish();await tick();
 assert.equal(ui.get('emojiCategory').value,'recent');
 ui.setSearch({session:'s1',queryRevision:2,query:'sorriso grande',active:true});await ui.poll();
 assert.equal(ui.get('emojiCategory').value,'all');assert.match(ui.get('emojiPage').textContent,/sorriso grande/);
});
test('voltar página e trocar aba mantém os botões novos operantes e cancela só os toques pendentes',async()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('./public/emoji-catalog.json',import.meta.url)));
 const ui=await setup({catalog});ui.get('emojiNext').onclick();ui.tap();ui.requests[0].finish();await tick();
 ui.get('emojiPrevious').onclick();ui.tap();ui.tap();await ui.events['dashboard-tab']({detail:'monitor'});ui.requests[1].finish();await tick();assert.equal(ui.requests.length,2);
 await ui.events['dashboard-tab']({detail:'emojis'});await tick();ui.tap();ui.requests[2].finish();await tick();
 assert.equal(ui.requests[2].data.emojiId,'1f600');assert.equal(ui.get('emojiStatus').textContent,'');
});
