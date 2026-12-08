(function(){'use strict';
 var overlay=document.getElementById('pairingDialog'),form=document.getElementById('pairingForm'),input=document.getElementById('pairingCode'),error=document.getElementById('pairingError'),originalFetch=window.fetch.bind(window);
 window.fetch=async function(resource,options){var response=await originalFetch(resource,options);if(typeof resource==='string'&&resource.indexOf('/api/')===0&&response.status===401)overlay.hidden=false;return response};
 originalFetch('/api/session').then(function(r){return r.json()}).then(function(data){overlay.hidden=data.authorized}).catch(function(){});
 form.onsubmit=async function(event){event.preventDefault();var button=form.querySelector('button');button.disabled=true;error.textContent='';try{
  var response=await originalFetch('/api/pair',{method:'POST',headers:{'Content-Type':'application/json','X-Dashboard':'1'},body:JSON.stringify({code:input.value})});var data=await response.json();if(!response.ok)throw Error(data.error||'Não foi possível conectar.');input.value='';overlay.hidden=true;location.reload();
 }catch(e){error.textContent=e.message}finally{button.disabled=false}};
})();
