import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function setup(){
 const nodes=new Map(),events={},requests=[],timers=new Map();let seq=0;
 let apps=Array.from({length:8},(_,i)=>({id:'id'+i,name:'App '+i,cpu:0,canQuit:i!==1,icon:null}));
 function node(){return {dataset:{},children:[],hidden:false,disabled:false,attributes:{},setAttribute(k,v){this.attributes[k]=v},focus(){},append(...items){this.children.push(...items)},appendChild(item){this.children.push(item)},replaceChildren(fragment){this.children=fragment.children},querySelector(selector){return this.children.find(c=>c.className===selector.slice(1))||null}}}
 function get(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}
 const document={getElementById:get,createElement:node,createDocumentFragment:node,addEventListener(k,v){events[k]=v},hidden:false};
 get('runningConfirm').hidden=true;
 vm.runInNewContext(fs.readFileSync(new URL('./public/running-apps.js',import.meta.url),'utf8'),{document,AbortController,setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq},clearTimeout(id){timers.delete(id)},fetch:async(url,options)=>{
  if(url==='/api/running-apps')return {ok:true,json:async()=>({apps})};
  const body=JSON.parse(options.body);requests.push(body);return {ok:true,json:async()=>({results:body.appIds.map(id=>({id,requested:true})),requested:body.appIds.length})};
 }});
 events['dashboard-tab']({detail:'running'});await tick();
 return {get,requests,events,mark:i=>get('runningGrid').children[i].querySelector('.running-check').onclick(),poll:async()=>{[...timers.values()].find(t=>t.ms===2000).fn();await tick()},setApps:value=>{apps=value}};
}
test('marcação começa vazia, persiste entre páginas e envia só os escolhidos após confirmação',async()=>{
 const ui=await setup();assert(ui.get('runningQuitSelected').disabled);ui.mark(0);ui.get('runningNext').onclick();ui.mark(0);assert.equal(ui.get('runningSelectedCount').textContent,2);
 ui.get('runningPrevious').onclick();assert.equal(ui.get('runningGrid').children[0].querySelector('.running-check').attributes['aria-checked'],'true');
 ui.get('runningQuitSelected').onclick();assert.equal(ui.requests.length,0);ui.get('runningCancel').onclick();assert.equal(ui.requests.length,0);
 ui.get('runningQuitSelected').onclick();await ui.get('runningQuit').onclick();assert.deepEqual(ui.requests[0].appIds,['id0','id6']);assert.equal(ui.get('runningSelectedCount').textContent,0);
});
test('marcar todos inclui outras páginas e exclui protegidos; desmarcar remove do grupo',async()=>{
 const ui=await setup();ui.get('runningSelectAll').onclick();assert.equal(ui.get('runningSelectedCount').textContent,7);ui.mark(2);ui.get('runningQuitSelected').onclick();await ui.get('runningQuit').onclick();assert.equal(ui.requests[0].appIds.length,6);assert(!ui.requests[0].appIds.includes('id1'));assert(!ui.requests[0].appIds.includes('id2'));
});
test('atualizações não apagam escolhas, mas app que fechou perde sua seleção',async()=>{
 const ui=await setup();ui.mark(0);await ui.poll();assert.equal(ui.get('runningSelectedCount').textContent,1);ui.setApps([{id:'new',name:'App 0',canQuit:true,cpu:0}]);await ui.poll();assert.equal(ui.get('runningSelectedCount').textContent,0);assert(ui.get('runningQuitSelected').disabled);
});
