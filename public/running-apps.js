(function(){'use strict';
 var $=function(id){return document.getElementById(id)},apps=[],page=0,size=6,busy=false,timer=null,selected=null,submitting=false,opener=null,signature='',noticeTimer=null,marked=new Set();
 function notice(text){$('runningStatus').textContent=text;$('runningStatus').hidden=!text;clearTimeout(noticeTimer);if(text)noticeTimer=setTimeout(function(){notice('')},7000);}
 async function api(route,data){var abort=new AbortController(),timeout=setTimeout(function(){abort.abort()},data&&data.id==='running:quit-selected'?90000:7000);try{var r=await fetch('/api/'+route,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json','X-Dashboard':'1'}:{},body:data?JSON.stringify(data):undefined,signal:abort.signal,cache:'no-store'});var value=await r.json();if(!r.ok)throw Error(value.error||'Sem resposta do Mac.');return value;}catch(e){throw Error(e.name==='AbortError'?'O Mac demorou para responder. Tente atualizar a lista.':e.message)}finally{clearTimeout(timeout)}}
 function choose(targets,button){
  $('runningQuit').hidden=false;$('runningCancel').textContent='Cancelar';
  selected=targets.map(function(app){return {id:app.id,name:app.name,icon:app.icon}});opener=button;
  var single=selected.length===1,app=selected[0];
  $('runningConfirmTitle').textContent=single?'Encerrar '+app.name+'?':'Encerrar '+selected.length+' aplicativos?';
  $('runningConfirmIcon').hidden=!single||!app.icon;if(single&&app.icon)$('runningConfirmIcon').src=app.icon;
  $('runningConfirmNames').hidden=single;$('runningConfirmNames').textContent=selected.map(function(a){return a.name}).join(' · ');
  $('runningQuit').textContent=single?'Encerrar app':'Encerrar selecionados';
  $('runningConfirmError').hidden=true;$('runningConfirm').hidden=false;$('runningCancel').focus();
 }
 function updateSelection(){
  var eligible=apps.filter(function(a){return a.canQuit}),valid=new Set(eligible.map(function(a){return a.id}));
  marked.forEach(function(id){if(!valid.has(id))marked.delete(id)});
  $('runningSelectedCount').textContent=marked.size;$('runningQuitSelected').disabled=!marked.size||submitting;
  var all=eligible.length>0&&eligible.every(function(a){return marked.has(a.id)});
  $('runningSelectAll').disabled=!eligible.length||submitting;
  $('runningSelectAll').setAttribute('aria-checked',all?'true':marked.size?'mixed':'false');
  $('runningSelectAll').setAttribute('aria-label',all?'Desmarcar todos os aplicativos':'Marcar todos os aplicativos');
  $('runningSelectAll').textContent=all?'☑':marked.size?'⊟':'☐';
  Array.from($('runningGrid').children).forEach(function(row){var check=row.querySelector('.running-check');if(!check)return;var checked=marked.has(row.dataset.appId);check.setAttribute('aria-checked',String(checked));check.textContent=checked?'☑':'☐';row.dataset.checked=String(checked);});
 }
 function close(){if(submitting)return;$('runningConfirm').hidden=true;selected=null;if(opener&&opener.isConnected)opener.focus();}
 function draw(){
  var pages=Math.max(1,Math.ceil(apps.length/size));page=Math.min(page,pages-1);
  $('runningCount').textContent=apps.length;$('runningPage').textContent=(page+1)+' / '+pages;$('runningPrevious').disabled=page===0;$('runningNext').disabled=page>=pages-1;
  var visible=apps.slice(page*size,(page+1)*size),next=visible.map(function(a){return a.id+'|'+a.name+'|'+a.canQuit+'|'+a.icon}).join(';');
  if(next!==signature||!$('runningGrid').children.length){
   signature=next;var fragment=document.createDocumentFragment();
   visible.forEach(function(app){
    var row=document.createElement('article');row.className='running-app';row.dataset.appId=app.id;
    var check=document.createElement('button');check.className='running-check';check.setAttribute('role','checkbox');check.setAttribute('aria-label','Selecionar '+app.name);check.disabled=!app.canQuit;check.onclick=function(){if(marked.has(app.id))marked.delete(app.id);else if(marked.size<64)marked.add(app.id);else notice('Selecione até 64 aplicativos por vez.');updateSelection()};
    var icon=document.createElement(app.icon?'img':'span');icon.className='running-icon';if(app.icon){icon.src=app.icon;icon.alt='';icon.width=38;icon.height=38;}else{icon.textContent=app.name.charAt(0);icon.setAttribute('aria-hidden','true');}
    var name=document.createElement('strong');name.className='running-name';name.textContent=app.name;name.title=app.name;
    var cpu=document.createElement('span');cpu.className='running-cpu';
    var quit=document.createElement('button');quit.className='running-quit';quit.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 2v10M5.6 5.6a9 9 0 1 0 12.8 0"/></svg>';quit.disabled=!app.canQuit;quit.title=app.canQuit?'Encerrar '+app.name:'Componente do sistema protegido';quit.setAttribute('aria-label',quit.title);quit.onclick=function(){choose([app],quit)};
    row.append(check,icon,name,cpu,quit);fragment.appendChild(row);
   });
   if(!visible.length){var empty=document.createElement('p');empty.className='running-empty';empty.textContent='Nenhum aplicativo aberto.';fragment.appendChild(empty)}
   $('runningGrid').replaceChildren(fragment);
  }
  visible.forEach(function(app,index){var row=$('runningGrid').children[index],value=typeof app.cpu==='number'?app.cpu.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'—';row.querySelector('.running-cpu').textContent=value;row.dataset.high=String(app.cpu>=80);});
  updateSelection();
 }
 async function poll(){
  clearTimeout(timer);if(busy||$('running').hidden||document.hidden)return;busy=true;
  try{var data=await api('running-apps');apps=data.apps;draw();}
  catch(e){notice(e.message)}
  finally{busy=false;if(!$('running').hidden&&!document.hidden)timer=setTimeout(poll,2000)}
 }
 $('runningPrevious').onclick=function(){page=Math.max(0,page-1);draw()};$('runningNext').onclick=function(){page++;draw()};
 $('runningSelectAll').onclick=function(){var eligible=apps.filter(function(a){return a.canQuit});if(eligible.every(function(a){return marked.has(a.id)}))marked.clear();else{eligible.slice(0,64).forEach(function(a){marked.add(a.id)});if(eligible.length>64)notice('Selecione até 64 aplicativos por vez.')}updateSelection()};
 $('runningQuitSelected').onclick=function(){var targets=apps.filter(function(a){return marked.has(a.id)&&a.canQuit});if(targets.length)choose(targets,$('runningQuitSelected'))};
 $('runningCancel').onclick=close;
 $('runningConfirm').onclick=function(e){if(e.target===$('runningConfirm'))close()};
 $('runningQuit').onclick=async function(){
  if(submitting||!selected)return;var target=selected;submitting=true;$('runningQuit').disabled=true;$('runningCancel').disabled=true;$('runningQuit').textContent='Pedindo…';
  try{
   var result=await api('action',target.length===1?{id:'running:quit',appId:target[0].id}:{id:'running:quit-selected',appIds:target.map(function(a){return a.id})});
   var results=result.results||[{id:target[0].id,name:target[0].name,requested:true}],failed=results.filter(function(a){return !a.requested});
   results.forEach(function(a){if(a.requested)marked.delete(a.id)});
   submitting=false;
   if(failed.length){
    selected=null;$('runningConfirmTitle').textContent='Alguns pedidos falharam';$('runningConfirmIcon').hidden=true;
    $('runningConfirmNames').hidden=false;$('runningConfirmNames').textContent=results.filter(function(a){return a.requested}).length+' pedido(s) enviado(s).';
    $('runningConfirmError').textContent=failed.map(function(a){return a.name+': '+a.error}).join(' / ');$('runningConfirmError').hidden=false;
    $('runningQuit').hidden=true;$('runningCancel').textContent='Fechar';
   }else{close();notice(results.length===1?'Pedido enviado. Se necessário, confirme no Mac.':results.length+' pedidos enviados. Confirme no Mac se houver arquivos por salvar.');}
   updateSelection();poll();
  }
  catch(e){$('runningConfirmError').textContent=e.message;$('runningConfirmError').hidden=false;}
  finally{submitting=false;$('runningQuit').disabled=false;$('runningCancel').disabled=false;$('runningQuit').textContent=target.length===1?'Encerrar app':'Encerrar selecionados';updateSelection();}

 };
 document.addEventListener('keydown',function(e){if($('runningConfirm').hidden)return;if(e.key==='Escape'){e.preventDefault();close()}if(e.key==='Tab'){var first=$('runningCancel'),last=$('runningQuit').hidden?first:$('runningQuit');if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
 document.addEventListener('dashboard-tab',function(e){if(e.detail==='running')poll();else{clearTimeout(timer);close();}});
 document.addEventListener('visibilitychange',function(){if(!document.hidden)poll();else clearTimeout(timer)});
})();
