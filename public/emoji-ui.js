(function(){'use strict';
 var $=function(id){return document.getElementById(id)},catalog=null,loading=null,entries=[],byId=new Map(),page=0,pageSize=24,query='',remoteSession=null,remoteQueryRevision=-1,selectionVersion=0,sending=false,sendQueue=[],statusBusy=false,searchBusy=false,lastPermissionCheck=0,permissionReady=false,recents=[];
 var popular=['😀','😃','😁','😂','🤣','🥹','😊','😍','🥰','😘','😎','🤩','🥳','😅','😢','😭','🤔','🫠','🙃','😉','🤗','😴','😡','🤯','👍','👎','👏','🙌','🙏','🤝','💪','👌','❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','💕','🔥','✨','🎉','🎂','✅','🚀'];
 function normalize(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
 function shortCode(s){return s.replace(/\ufe0f/g,'');}
 async function request(url,data){
  var timer,controller=typeof AbortController==='function'?new AbortController():null;
  try{return await Promise.race([
   (async function(){var r=await fetch(url,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json','X-Dashboard':'1'}:{},body:data?JSON.stringify(data):undefined,cache:'no-store',signal:controller?controller.signal:undefined});var value=await r.json();if(!r.ok)throw Error(value.error||'Falha na conexão');return value;})(),
   new Promise(function(resolve,reject){timer=setTimeout(function(){reject(Error('Sem resposta do Mac. O envio não será repetido automaticamente.'));if(controller)controller.abort();},6500);})
  ]);}finally{clearTimeout(timer);}
 }
 function api(route,data){return request('/api/'+route,data);}
 function status(text){$('emojiStatus').textContent=text;$('emojiStatus').title=text;}
 function filtered(){
  var group=$('emojiCategory').value,tone=$('emojiTone').value;
  var list=group==='recent'?recents.map(function(id){return byId.get(id)}).filter(Boolean):group==='popular'?popular.map(function(char){return entries.find(function(e){return shortCode(e.emoji)===shortCode(char)})}).filter(Boolean):entries;
  var terms=normalize(query).split(/\s+/).filter(Boolean);
  return list.filter(function(e){return (group==='all'||group==='recent'||group==='popular'||e.group===group)&&(tone==='all'||tone==='0'&&e.tones.length===0||e.tones.includes(Number(tone)))&&terms.every(function(t){return e.search.includes(t)});});
 }
 function draw(){
  if(!catalog)return;
  var list=filtered(),pages=Math.max(1,Math.ceil(list.length/pageSize));page=Math.min(page,pages-1);
  var fragment=document.createDocumentFragment();
  list.slice(page*pageSize,(page+1)*pageSize).forEach(function(e){
   var button=document.createElement('button');button.className='emoji-key';button.dataset.emojiId=e.id;button.setAttribute('aria-label',e.name);button.title=e.name;
   if(e.image){var img=document.createElement('img');img.src='/vendor/twemoji/'+e.image;img.alt='';img.draggable=false;img.width=34;img.height=34;button.appendChild(img)}else button.textContent=e.emoji;
   fragment.appendChild(button);
  });
  if(!list.length){var empty=document.createElement('p');empty.className='emoji-empty';empty.textContent=$('emojiCategory').value==='recent'?'Seus últimos emojis aparecerão aqui.':'Nenhum emoji encontrado. Tente outra categoria ou busca.';fragment.appendChild(empty)}
  $('emojiGrid').replaceChildren(fragment);
  $('emojiPage').textContent=(query?'“'+query+'” · ':'')+(page+1)+' / '+pages+' · '+list.length+' emojis';
  $('emojiPrevious').disabled=page===0;$('emojiNext').disabled=page>=pages-1;$('emojiClear').hidden=!query;
 }
 async function permission(){if(statusBusy)return;statusBusy=true;lastPermissionCheck=Date.now();try{var info=await api('emojis/status');permissionReady=!!info.ready;$('emojiPermission').hidden=permissionReady;}catch(e){status(e.message)}finally{statusBusy=false}}
 async function load(){
  if(catalog)return;
  if(!loading)loading=request('/emoji-catalog.json').then(function(data){
   catalog=data;entries=data.emojis;entries.forEach(function(e){e.search=normalize(e.name+' '+e.keywords+' '+e.emoji);byId.set(e.id,e)});
   data.groups.forEach(function(group){var option=document.createElement('option');option.value=group.id;option.textContent=group.name;$('emojiCategory').appendChild(option)});
   try{var saved=JSON.parse(localStorage.getItem('mac-deck-recent-emojis')||'[]');if(Array.isArray(saved))recents=saved.filter(function(id){return typeof id==='string'&&byId.has(id)}).slice(0,48)}catch(ignore){}
   draw();
  }).catch(function(e){loading=null;status(e.message)});
  await loading;
 }
 function insert(id,button){
  if(!byId.has(id))return;
  if(sendQueue.length+(sending?1:0)>=12){status('Muitos emojis pendentes. Espere um instante.');return;}
  // Feedback is immediate; a tap never disables the grid or waits for a toast.
  button.classList.add('sent');clearTimeout(button.sentTimer);
  button.sentTimer=setTimeout(function(){button.classList.remove('sent')},100);
  sendQueue.push({id:id,at:Date.now()});drainQueue();
 }
 async function drainQueue(){
  if(sending)return;sending=true;
  try{
   while(sendQueue.length){
    var item=sendQueue.shift();
    if(Date.now()-item.at>2000)throw Error('Envio atrasado. Toque novamente no emoji.');
    // Never retry an uncertain result: it could duplicate an already typed emoji.
    await api('action',{id:'emoji:insert',emojiId:item.id});
    recents=[item.id].concat(recents.filter(function(old){return old!==item.id})).slice(0,48);
    try{localStorage.setItem('mac-deck-recent-emojis',JSON.stringify(recents))}catch(ignore){}
   }
   status('');
  }catch(e){sendQueue=[];status(e.message);permission()}
  finally{sending=false;}
 }
 $('emojiGrid').addEventListener('click',function(e){var button=e.target.closest('[data-emoji-id]');if(button)insert(button.dataset.emojiId,button)});
 $('emojiPrevious').onclick=function(){page=Math.max(0,page-1);draw()};$('emojiNext').onclick=function(){page++;draw()};
 $('emojiCategory').onchange=function(){selectionVersion++;query='';page=0;draw()};$('emojiTone').onchange=function(){page=0;draw()};
 $('emojiClear').onclick=function(){selectionVersion++;query='';page=0;$('emojiCategory').value='all';draw()};
 $('emojiSearchMac').onclick=async function(){if(this.disabled)return;this.disabled=true;try{var r=await api('action',{id:'emoji:search'});status(r.message);pollSearch()}catch(e){status(e.message)}finally{this.disabled=false}};
 $('emojiAuthorize').onclick=async function(){try{var r=await api('action',{id:'emoji:authorize'});status(r.message);permission()}catch(e){status(e.message)}};
 async function pollSearch(){
  if(searchBusy||$('emojis').hidden||!catalog||document.hidden)return;searchBusy=true;var selectionAtRequest=selectionVersion;
  try{var value=await api('emojis/search');var changed=value.session!==remoteSession||value.queryRevision!==remoteQueryRevision;remoteSession=value.session;remoteQueryRevision=value.queryRevision;
   if(changed&&value.active&&selectionVersion===selectionAtRequest&&value.query!==query){query=value.query;page=0;$('emojiCategory').value='all';draw();status('Busca sincronizada com o teclado do Mac.');}
  }catch(ignore){}finally{searchBusy=false}
 }
 document.addEventListener('dashboard-tab',async function(e){if(e.detail==='emojis'){await load();permission();pollSearch()}else{sendQueue=[];}});
 setInterval(function(){if(!$('emojis').hidden&&!document.hidden){pollSearch();if(!permissionReady&&Date.now()-lastPermissionCheck>5000)permission()}},600);
})();
