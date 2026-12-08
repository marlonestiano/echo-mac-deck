(function(){'use strict';var $=function(id){return document.getElementById(id)},busy=false,lastApps='',lastDisks='',toastTimer;
if (/silk/i.test(navigator.userAgent)) document.documentElement.classList.add('silk-mode');
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(function(){$('toast').hidden=true},4000)}
async function api(route,data){var r=await fetch('/api/'+route,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json','X-Dashboard':'1'}:{},body:data?JSON.stringify(data):undefined,cache:'no-store'});var v=await r.json();if(!r.ok){throw Error(v.error||'Falha na conexão')}return v}
function number(n){return n.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})}
function bytes(n){return n==null?'—':number(n/1073741824)+' GiB'}
function setValue(el,value,unit){var key=String(value)+'|'+unit;if(el.dataset.value===key)return;el.dataset.value=key;el.textContent=value;var u=document.createElement('span');u.className='unit';u.textContent=unit;el.appendChild(u)}
function usageState(id,percent){
 var valid=typeof percent==='number'&&Number.isFinite(percent);
 $(id+'Bar').style.width=(valid?Math.max(0,Math.min(100,percent)):0)+'%';
 $(id).closest('.metric').dataset.highUsage=String(valid&&percent>=90);
}
function metric(id,n){setValue($(id),n==null?'—':String(Math.round(n)),n==null?'':'%');usageState(id,n)}
function disk(d,index){
 var box=document.createElement('article');box.className='storage';
 var heading=document.createElement('h2');heading.textContent=d.label||(index===0?'SSD interno':'SSD externo');box.appendChild(heading);
 var value=document.createElement('strong');value.className='disk-value';setValue(value,d.available?String(Math.round(d.free/1073741824)):'—',d.available?'GiB':'');box.appendChild(value);
 var bar=document.createElement('div'),fill=document.createElement('i');bar.className='bar';fill.style.width=d.available?(d.used/d.total*100)+'%':'0';if(d.available&&d.free/d.total<.1)fill.style.background='#efad72';bar.appendChild(fill);box.appendChild(bar);
 var meta=document.createElement('small');meta.textContent=d.available?Math.round(d.used/d.total*100)+'% ocupado':'Desconectado';box.appendChild(meta);
 var free=document.createElement('span');free.className='disk-free';free.textContent=d.available?'livres':'Conecte ao Mac';box.appendChild(free);
 box.setAttribute('aria-label',heading.textContent+': '+(d.available?bytes(d.free)+' livres de '+bytes(d.total):'desconectado'));return box;
}
function render(d){var stale=Date.now()-d.sampledAt>20000;$('status').textContent=d.demo?'Demo · dados fictícios':stale?'Dados desatualizados':'Mac conectado';$('statusDot').className=stale?'':'online';$('statusDot').title=$('status').textContent;metric('cpu',d.cpu);metric('gpu',d.gpu);setValue($('ram'),d.ram?number(d.ram.used/1073741824):'—',d.ram?'/ '+Math.round(d.ram.total/1073741824)+' GiB':'');usageState('ram',d.ram&&d.ram.total>0?d.ram.used/d.ram.total*100:null);$('swap').textContent=d.ram?'Swap · '+bytes(d.ram.swap):'Leitura indisponível';var disksSignature=JSON.stringify(d.disks);if(disksSignature!==lastDisks){lastDisks=disksSignature;$('disks').replaceChildren.apply($('disks'),d.disks.map(disk));}$('updated').textContent='Atualizado '+new Date(d.sampledAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
var sig=JSON.stringify(d.apps);if(sig!==lastApps){lastApps=sig;$('apps').textContent='';d.apps.forEach(function(a){var b=document.createElement('button');b.className='app';b.disabled=!a.available;var nativeIcons={};if(a.iconUrl)nativeIcons[a.id]=a.iconUrl;var icon=document.createElement(nativeIcons[a.id]?'img':'span');icon.className='icon';if(nativeIcons[a.id]){icon.className+=' native-icon icon-'+a.id;icon.src=nativeIcons[a.id];icon.alt='';icon.draggable=false;icon.width=64;icon.height=64}else{icon.style.color=a.color;icon.textContent=a.icon;}var name=document.createElement('span');name.className='name';name.textContent=a.label+(a.available?'':' · indisponível');b.append(icon,name);b.onclick=function(){act('app:'+a.id)};$('apps').appendChild(b)})}}
async function poll(){if(busy)return;busy=true;try{render(await api('metrics'))}catch(e){$('status').textContent='Sem conexão';$('statusDot').className='';$('updated').textContent='Reconectando…'}finally{busy=false}}
async function act(id){var isPhotoshop=id.indexOf('photoshop:')===0;if(isPhotoshop){if(photoshopBusy||photoshopRequest)return;photoshopRequest=true;photoshopButtons()}try{var r=await api('action',{id:id});toast(r.message);if(r.photoshop)photoshopState(r.photoshop)}catch(e){toast(e.message);if(isPhotoshop){$('photoshopStatus').textContent=e.message;$('photoshopStatus').hidden=false;pollPhotoshop()}}finally{if(isPhotoshop){photoshopRequest=false;photoshopButtons()}}}

// Fullscreen must be requested directly from a tap. Never fake browser chrome.
function fullscreenElement(){return document.fullscreenElement||document.webkitFullscreenElement}
function fullscreenChanged(){
 var active=!!fullscreenElement();
 document.documentElement.classList.toggle('is-fullscreen',active);
 $('fullscreen').title=active?'Sair da tela cheia':'Entrar em tela cheia';
 $('fullscreen').setAttribute('aria-label',$('fullscreen').title);
 $('fullscreen').setAttribute('aria-pressed',String(active));
 if(active)window.scrollTo(0,0);
}
function scrollFallback(){
 document.documentElement.classList.add('silk-mode');
 toast('Deslize o dedo para cima sobre o painel para tentar recolher a barra do Silk.');
}
$('fullscreen').onclick=async function(){
 try{
  if(fullscreenElement()){
   var exit=document.exitFullscreen||document.webkitExitFullscreen;
   if(exit)await exit.call(document);
  }else{
   var element=document.documentElement;
   if(element.requestFullscreen)await element.requestFullscreen({navigationUI:'hide'});
   else if(element.webkitRequestFullscreen)await element.webkitRequestFullscreen();
   else scrollFallback();
  }
 }catch(e){scrollFallback()}
};
document.addEventListener('fullscreenchange',fullscreenChanged);
document.addEventListener('webkitfullscreenchange',fullscreenChanged);
fullscreenChanged();

function tab(name){['monitor','deck','photoshop','emojis','running'].forEach(function(id){var active=id===name;$(id).hidden=!active;$(id+'Tab').className=active?'selected':'';$(id+'Tab').setAttribute('aria-selected',String(active));$(id+'Tab').tabIndex=active?0:-1});if(name==='photoshop')pollPhotoshop();document.dispatchEvent(new CustomEvent('dashboard-tab',{detail:name}))}
document.querySelector('.bottom-nav').addEventListener('keydown',function(e){
 var names=['monitor','deck','photoshop','emojis','running'],index=names.findIndex(function(name){return $(name+'Tab')===document.activeElement});
 if(index<0)return;
 if(e.key==='ArrowRight')index=(index+1)%names.length;else if(e.key==='ArrowLeft')index=(index+names.length-1)%names.length;else if(e.key==='Home')index=0;else if(e.key==='End')index=names.length-1;else return;
 e.preventDefault();tab(names[index]);$(names[index]+'Tab').focus();
});
$('runningTab').onclick=function(){tab('running')};$('emojisTab').onclick=function(){tab('emojis')};$('monitorTab').onclick=function(){tab('monitor')};$('deckTab').onclick=function(){tab('deck')};$('photoshopTab').onclick=function(){tab('photoshop')};document.querySelectorAll('[data-action]').forEach(function(b){b.onclick=function(){act(b.dataset.action)}});
var photoshopBusy=false,photoshopRequest=false,photoshopPolling=false,photoshopTimer,photoshopSequence=0;
function photoshopButtons(){document.querySelectorAll('.ps-action').forEach(function(b){b.disabled=photoshopBusy||photoshopRequest})}
function photoshopState(state){var finished=photoshopSequence===state.sequence&&photoshopBusy&&!state.busy;photoshopSequence=state.sequence;photoshopBusy=state.busy;photoshopButtons();$('photoshopStatus').hidden=!state.busy;$('photoshopStatus').textContent=state.message||'Escolha um comando. As janelas abrem no Photoshop no Mac.';clearTimeout(photoshopTimer);if(state.busy)photoshopTimer=setTimeout(pollPhotoshop,1000);else if(finished)toast(state.message)}
async function pollPhotoshop(){if(photoshopPolling)return;photoshopPolling=true;try{photoshopState(await api('photoshop'))}catch(e){$('photoshopStatus').hidden=false;$('photoshopStatus').textContent='Sem conexão com o Mac. Tentando novamente…';clearTimeout(photoshopTimer);photoshopTimer=setTimeout(pollPhotoshop,2000)}finally{photoshopPolling=false}}

var weatherBusy=false;
function weatherDescription(code,isDay){
 if(code===0)return {icon:isDay?'☀':'☾',text:isDay?'Céu limpo':'Noite de céu limpo'};
 if(code===1)return {icon:isDay?'☀':'☾',text:'Poucas nuvens'};
 if(code===2)return {icon:'⛅',text:'Parcialmente nublado'};
 if(code===3)return {icon:'☁',text:'Nublado'};
 if(code===45||code===48)return {icon:'☁',text:'Nevoeiro'};
 if([51,53,55,56,57].includes(code))return {icon:'☂',text:'Garoa'};
 if([61,63,65,66,67].includes(code))return {icon:'☂',text:code===65?'Chuva forte':'Chuva'};
 if([80,81,82].includes(code))return {icon:'☂',text:'Pancadas de chuva'};
 if([95,96,97,99].includes(code))return {icon:'ϟ',text:'Trovoadas'};
 if([71,73,75,77,85,86].includes(code))return {icon:'❄',text:'Neve'};
 return {icon:'—',text:'Condição indisponível'};
}
function weatherNumber(n,unit){return typeof n==='number'&&Number.isFinite(n)?Math.round(n)+unit:'—'}
function drawWeather(w){
 $('weatherTitle').textContent=w.city||'Previsão do tempo';
 $('weatherDetails').hidden=!w.available;
 if(!w.available){$('weatherNow').textContent='☁ — °C';$('weatherRain').textContent='Tempo indisponível';$('weatherMessage').textContent=w.message||'Aguardando previsão';$('weatherMessage').hidden=false;$('weatherUpdated').textContent='Sem atualização';return}
 var c=w.current,d=w.today,condition=weatherDescription(c.code,c.isDay);
 $('weatherNow').textContent=condition.icon+' '+weatherNumber(c.temperature,'°C');
 $('weatherRain').textContent=w.stale?'Previsão desatualizada':'Chuva '+weatherNumber(d.rainChance,'%');
 $('weatherButton').title=w.city+' · '+condition.text+' · '+weatherNumber(c.temperature,'°C')+' · Chuva hoje '+weatherNumber(d.rainChance,'%');
 $('weatherButton').setAttribute('aria-label',$('weatherButton').title+'. Toque para ver a previsão.');
 $('weatherDate').textContent=new Date(d.date+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:w.timezone});
 $('weatherTemperature').textContent=condition.icon+' '+weatherNumber(c.temperature,'°');$('weatherCondition').textContent=condition.text;
 $('weatherFeel').textContent='Sensação '+weatherNumber(c.feelsLike,'°')+' · Umidade '+weatherNumber(c.humidity,'%');
 $('weatherRange').textContent=weatherNumber(d.min,'°')+' / '+weatherNumber(d.max,'°');$('weatherProbability').textContent=weatherNumber(d.rainChance,'%');
 $('weatherAmount').textContent=d.rainMm==null?'—':number(d.rainMm)+' mm';$('weatherWind').textContent=weatherNumber(c.wind,' km/h');
 $('weatherHours').textContent='';w.hours.forEach(function(h){var tile=document.createElement('div');tile.className='weather-hour';var time=document.createElement('time');time.textContent=new Date(h.time*1000).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:w.timezone});var temp=document.createElement('strong');temp.textContent=weatherNumber(h.temperature,'°');var rain=document.createElement('span');rain.textContent='☂ '+weatherNumber(h.rainChance,'%');tile.append(time,temp,rain);$('weatherHours').appendChild(tile)});
 $('weatherMessage').hidden=!w.stale;$('weatherMessage').textContent=w.stale?'Sem atualização recente. Estes são os últimos dados recebidos.':'';
 $('weatherUpdated').textContent='Consultado '+new Date(w.fetchedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:w.timezone});
}
async function pollWeather(){if(weatherBusy)return;weatherBusy=true;try{drawWeather(await api('weather'))}catch(e){drawWeather({available:false,message:'Sem conexão com a previsão. Nova tentativa em breve.'})}finally{weatherBusy=false}}
function closeWeather(){$('weatherDialog').hidden=true;$('weatherButton').focus()}
$('weatherButton').onclick=function(){$('weatherDialog').hidden=false;$('weatherClose').focus();pollWeather()};
$('weatherClose').onclick=closeWeather;
$('weatherDialog').onclick=function(e){if(e.target===$('weatherDialog'))closeWeather()};
document.addEventListener('keydown',function(e){if($('weatherDialog').hidden)return;if(e.key==='Escape'){e.preventDefault();closeWeather()}if(e.key==='Tab'){var first=$('weatherClose'),last=$('weatherDialog').querySelector('a');if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
setInterval(pollWeather,60000);

function tick(){$('clock').textContent=window.DASHBOARD_DEMO?'10:24':new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});var audio=document.querySelector('audio');$('silk').textContent=/silk/i.test(navigator.userAgent)?audio&&!audio.paused?'Tela ativa':'Toque para manter a tela ativa':'Rede local'}
setInterval(tick,1000);tick();setInterval(poll,2000);poll();pollWeather();
})();
