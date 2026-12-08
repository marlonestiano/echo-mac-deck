import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhotoshopController,photoshopScript} from './photoshop.mjs';

test('recusa comandos fora da lista antes de executar qualquer script',()=>{
 let called=false;const control=createPhotoshopController('/Applications/Safari.app',()=>{called=true});
 for(const id of ['photoshop:delete','constructor','__proto__','photoshop:open;evil'])assert.throws(()=>control.start(id),/não permitido/);
 assert.equal(called,false);
});
test('impede comandos simultâneos enquanto aguarda a janela nativa e permite tentar depois de cancelar',()=>{
 let finish;const control=createPhotoshopController('/Applications/Safari.app',(_file,_args,_options,cb)=>{finish=cb});
 assert.equal(control.start('photoshop:open').photoshop.busy,true);
 assert.throws(()=>control.start('photoshop:save'),/Conclua ou cancele/);
 finish(null,'cancelled');assert.equal(control.status().busy,false);
 assert.match(control.status().message,/cancelada/);
 control.start('photoshop:save');finish(null,'no-document');assert.match(control.status().message,/documento.*primeiro/);
});
test('informa falta de autorização sem manter os botões bloqueados',()=>{
 const control=createPhotoshopController('/Applications/Safari.app',(_f,_a,_o,cb)=>cb(new Error('Not authorized (-1743)')));
 control.start('photoshop:new');assert.equal(control.status().busy,false);assert.match(control.status().message,/Automação/);
});
test('caminho configurado é escapado como literal no AppleScript',()=>{
 const script=photoshopScript('photoshop:open','/tmp/"test\\Photoshop.app');
 assert(script.includes('tell application "/tmp/\\"test\\\\Photoshop.app"'));
});
