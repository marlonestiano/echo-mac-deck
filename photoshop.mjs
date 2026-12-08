import fs from 'node:fs';
import {execFile} from 'node:child_process';

// Only these native Photoshop menu commands can be requested by the dashboard.
export const photoshopCommands = Object.freeze({
 'photoshop:open': {menu:'open', label:'Abrir documento', needsDocument:false},
 'photoshop:new': {menu:'new', label:'Novo documento', needsDocument:false},
 'photoshop:save': {menu:'save', label:'Salvar', needsDocument:true},
 'photoshop:save-as': {menu:'saveAs', label:'Salvar como', needsDocument:true},
 'photoshop:export': {menu:'exportDocumentAsDialog', label:'Exportar como', needsDocument:true}
});
export function photoshopScript(id,appPath){
 const command=Object.hasOwn(photoshopCommands,id)?photoshopCommands[id]:null;
 if(!command)throw Error('Atalho do Photoshop não permitido');
 const operation={
  'photoshop:open':'executeAction(charIDToTypeID("Opn "),new ActionDescriptor(),DialogModes.ALL);',
  'photoshop:new':'var d=new ActionDescriptor();d.putObject(charIDToTypeID("Nw  "),charIDToTypeID("Dcmn"),new ActionDescriptor());executeAction(charIDToTypeID("Mk  "),d,DialogModes.ALL);',
  'photoshop:save':'var hasFile=false;try{hasFile=app.activeDocument.fullName.exists;}catch(ignore){}if(hasFile){app.activeDocument.save();}else{executeAction(charIDToTypeID("save"),new ActionDescriptor(),DialogModes.ALL);}',
  'photoshop:save-as':'executeAction(charIDToTypeID("save"),new ActionDescriptor(),DialogModes.ALL);',
  'photoshop:export':'executeAction(stringIDToTypeID("exportDocumentAsDialog"),new ActionDescriptor(),DialogModes.ALL);'
 }[id];
 const js=`(function(){try{${command.needsDocument?'if(!app.documents.length)return "no-document";':''}${operation}return "done";}catch(e){return e.number===8007?"cancelled":"failed";}})()`;
 return `with timeout of 600 seconds\ntell application ${JSON.stringify(appPath)}\nactivate\ndo javascript ${JSON.stringify(js)}\nend tell\nend timeout`;
}
export function createPhotoshopController(appPath,execute=execFile){
 let state={sequence:0,busy:false,message:''};
 return {
  status(){return {...state}},
  start(id){
   const source=photoshopScript(id,appPath);
   if(!appPath||!fs.existsSync(appPath))throw Error('Photoshop indisponível. Conecte o SSD externo.');
   if(state.busy)throw Error('Conclua ou cancele a janela aberta no Photoshop antes de outro comando.');
   const command=photoshopCommands[id];
   state={sequence:state.sequence+1,busy:true,message:`${command.label}: continue no Photoshop no Mac.`};
   // A dialog may remain open while the user chooses options. Never block HTTP or metrics.
   execute('/usr/bin/osascript',['-e',source],{timeout:605000,maxBuffer:65536},(error,stdout='')=>{
    const result=stdout.trim();let message;
    if(error){const details=String(error.stderr||error.message);message=details.includes('-1743')?'Autorize o controle do Photoshop em Ajustes do Sistema → Privacidade e Segurança → Automação.':error.killed?'O comando demorou demais. Verifique a janela do Photoshop no Mac.':'Não foi possível controlar o Photoshop. Verifique se há uma janela ou pedido de permissão no Mac.';}
    else message=result==='no-document'?'Crie ou abra um documento no Photoshop primeiro.':result==='cancelled'?'Operação cancelada no Photoshop.':result==='done'?(id==='photoshop:save'?'Comando Salvar concluído.':id==='photoshop:export'?'Exportar como solicitado. Aguarde a janela no Mac.':'Comando concluído no Photoshop.'):'Este comando não está disponível agora. Verifique o documento e as janelas do Photoshop.';
    state={...state,busy:false,message};
   });
   return {message:state.message,photoshop:this.status()};
  }
 };
}
