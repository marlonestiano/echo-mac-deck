(function(){'use strict';
 var $=function(id){return document.getElementById(id)},context=null,buffer=null,loading=null,seen=null,polling=false,lastState=null,lastFocus=null;
 var bell=$('codexBell'),dialog=$('codexDialog'),closeTimer=null,countdownTimer=null;
 // Deliver visual alerts and audio only to the Echo's Silk browser.
 if(!window.DASHBOARD_DEMO&&!/silk/i.test(navigator.userAgent)){bell.hidden=true;dialog.hidden=true;return}
 bell.hidden=false;
 function soundStatus(){var ready=context&&context.state==='running'&&buffer;bell.dataset.sound=ready?'ready':'needs-touch';$('codexSoundStatus').textContent=ready?'Som ativado nesta página.':'Toque em Testar som para ativar o sininho nesta página.';return ready}
 function unlock(){
  try{var AudioEngine=window.AudioContext||window.webkitAudioContext;if(!AudioEngine)return;
   if(!context){context=new AudioEngine();context.onstatechange=soundStatus}
   if(context.state==='suspended')context.resume().then(soundStatus).catch(soundStatus);
   if(!loading){loading=fetch('/sounds/codex-bell.wav').then(function(r){if(!r.ok)throw Error('audio');return r.arrayBuffer()}).then(function(bytes){return context.decodeAudioData(bytes)}).then(function(decoded){buffer=decoded;soundStatus();return decoded}).catch(function(){loading=null;$('codexSoundStatus').textContent='Não foi possível carregar o sininho. Tente novamente.';return null})}
  }catch(e){$('codexSoundStatus').textContent='O navegador bloqueou o áudio. Toque em Testar som novamente.'}
 }
 async function ring(manual){
  if(manual)unlock();
  if(loading)await loading;
  if(!soundStatus()){$('codexSoundStatus').textContent='O aviso chegou, mas o som precisa ser ativado. Toque em Testar som.';return false}
  try{var source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=.8;source.connect(gain);gain.connect(context.destination);source.onended=function(){bell.dataset.played=String(Number(bell.dataset.played||0)+1);source.disconnect();gain.disconnect()};source.start();bell.dataset.lastSoundAt=String(Date.now());return true}catch(e){$('codexSoundStatus').textContent='Não foi possível tocar. Toque em Testar som.';return false}
 }
 ['pointerdown','keydown'].forEach(function(name){document.addEventListener(name,unlock,{passive:true})});
 function percentage(n){return n.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%'}
 function drawUsage(usage){
  var fresh=usage&&usage.available&&Number.isFinite(usage.remainingPercent)&&Number.isFinite(usage.usedPercent)&&Date.now()-usage.checkedAt<10*60000;
  $('codexRemaining').textContent=fresh?percentage(usage.remainingPercent):'—';
  $('codexUsed').textContent=fresh?percentage(usage.usedPercent)+' utilizados':'Saldo indisponível';
  var meter=$('codexQuotaMeter'),remaining=fresh?Math.max(0,Math.min(100,usage.remainingPercent)):0;
  $('codexQuotaFill').style.width=remaining+'%';meter.dataset.available=String(!!fresh);
  if(fresh){meter.setAttribute('aria-valuenow',String(remaining));meter.setAttribute('aria-valuetext',percentage(remaining)+' restante')}else{meter.removeAttribute('aria-valuenow');meter.setAttribute('aria-valuetext','Saldo indisponível')}
  $('codexUsageTime').textContent=fresh?'Consultado às '+new Date(usage.checkedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'O sininho funciona mesmo sem a consulta ao saldo.';
 }
 function cancelClose(){clearTimeout(closeTimer);clearInterval(countdownTimer);closeTimer=null;countdownTimer=null}
 function drawTaskUsage(event){
  var estimate=event.taskUsage,value=$('codexTaskValue');$('codexTask').hidden=!!event.test;
  $('codexTask').dataset.measured='false';
  if(event.test)return;
  if(estimate&&estimate.available&&estimate.estimated&&Number.isFinite(estimate.percentagePoints)&&estimate.percentagePoints>0){
   value.textContent='≈ '+percentage(estimate.percentagePoints);$('codexTask').dataset.measured='true';
   $('codexMessage').textContent='Variação do saldo semanal; outros usos podem afetar.';
  }else if(estimate&&estimate.available&&estimate.reason==='no_change'){
   value.textContent='Sem variação';$('codexMessage').textContent='Saldo sem mudança detectada; não significa uso zero.';
  }else{
   value.textContent='Indisponível';
   var reasons={overlap:'Houve trabalhos simultâneos; não dá para separar.',reset:'O limite foi renovado; não dá para comparar.',missing_start:'Sem saldo inicial para comparar este trabalho.',late_baseline:'A leitura inicial chegou tarde para comparar.',late_snapshot:'O saldo final demorou a atualizar.',missing_snapshot:'Não foi possível consultar os dois saldos.'};
   $('codexMessage').textContent=reasons[estimate&&estimate.reason]||'Sem saldo inicial para comparar este trabalho.';
  }
 }
 function open(automatic){
  cancelClose();if(dialog.hidden)lastFocus=document.activeElement;
  dialog.dataset.mode=automatic?'notice':'settings';$('codexAutoClose').hidden=!automatic;
  dialog.hidden=false;$('codexClose').focus();soundStatus();
  if(automatic){var deadline=Date.now()+5000;$('codexCountdown').textContent='5';countdownTimer=setInterval(function(){$('codexCountdown').textContent=String(Math.max(1,Math.ceil((deadline-Date.now())/1000)))},250);closeTimer=setTimeout(close,5000)}
 }
 function close(){cancelClose();dialog.hidden=true;if(lastFocus&&document.contains(lastFocus))lastFocus.focus();else bell.focus()}
 bell.onclick=function(){
  $('codexTitle').textContent='Avisos do Codex';$('codexMessage').textContent=lastState&&lastState.integrationConfigured?'Um sininho avisa quando o Codex termina uma resposta.':'Preparando a conexão com o Codex.';
  $('codexTask').hidden=true;
  drawUsage(lastState&&lastState.usage);open();poll();
 };
 $('codexClose').onclick=close;
 $('codexTestSound').onclick=async function(){
  $('codexTitle').textContent='Teste do sininho';$('codexMessage').textContent='Este é um teste de som; nenhuma tarefa foi concluída.';
  var ok=await ring(true);if(ok)$('codexSoundStatus').textContent='Sininho reproduzido. Confira se você ouviu na Echo.';
 };
 dialog.onclick=function(e){if(e.target===dialog)close()};
 document.addEventListener('keydown',function(e){if(dialog.hidden)return;if(e.key==='Escape'){e.preventDefault();close()}if(e.key==='Tab'){var first=$('codexClose'),last=dialog.dataset.mode==='notice'?first:$('codexTestSound');if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
 function announce(events){var latest=events[events.length-1];
  $('codexTitle').textContent=latest.test?'Teste de aviso':'Codex terminou';
  $('codexMessage').textContent=latest.test?'Teste recebido. Confira o sininho na Echo.':events.length>1?events.length+' respostas prontas no Codex.':'Sua resposta está pronta no Codex.';
  drawUsage(latest.usage);drawTaskUsage(latest);if(latest.usage&&latest.usage.available)$('codexUsed').textContent='do limite semanal';bell.dataset.lastEvent=latest.id;open(true);ring(false);
 }
 async function poll(){if(polling)return;polling=true;try{
  var response=await fetch('/api/codex-alerts',{cache:'no-store'});if(!response.ok)throw Error('connection');lastState=await response.json();
  var events=lastState.events||[];
  if(seen===null){seen=new Set(events.map(function(e){return e.id}));drawUsage(lastState.usage)}
  else{var pending=events.filter(function(e){return !seen.has(e.id)&&Date.now()-e.createdAt<120000});events.forEach(function(e){seen.add(e.id)});if(seen.size>200)seen=new Set(events.map(function(e){return e.id}));if(pending.length)announce(pending)}
 }catch(e){if(!dialog.hidden)$('codexMessage').textContent='Sem conexão com o Mac. Tentando novamente…'}finally{polling=false}}
 soundStatus();poll();setInterval(poll,2000);
})();
