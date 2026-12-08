import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
import {createPairing} from './pairing.mjs';import {weatherURL,startWeather,normalizeWeather} from './weather.mjs';
test('pareamento exige código, assina sessão e recusa adulteração e expiração',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'echo-pair-test-'));let time=100000;
 try{const salt=crypto.randomBytes(16).toString('hex');fs.writeFileSync(path.join(root,'pairing.json'),JSON.stringify({salt,hash:crypto.scryptSync('12345678',salt,32).toString('hex'),key:crypto.randomBytes(32).toString('hex')}));
 const p=createPairing(root,true,{now:()=>time});assert(!p.authorized({headers:{}}));assert.throws(()=>p.login('bad','local'),/incorreto/);
 const cookie=p.login('12345678','local').split(';')[0];assert(p.authorized({headers:{cookie}}));assert(!p.authorized({headers:{cookie:cookie.slice(0,-1)+'z'}}));time+=31*86400000;assert(!p.authorized({headers:{cookie}}));
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
test('pareamento limita tentativas e falha fechado sem configuração',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'echo-pair-test-'));try{
 assert.throws(()=>createPairing(root));assert(createPairing(root,false).authorized({headers:{}}));
 const salt=crypto.randomBytes(16).toString('hex');fs.writeFileSync(path.join(root,'pairing.json'),JSON.stringify({salt,hash:crypto.scryptSync('12345678',salt,32).toString('hex'),key:crypto.randomBytes(32).toString('hex')}));const p=createPairing(root);
 for(let i=0;i<5;i++)assert.throws(()=>p.login('wrong','test'));assert.throws(()=>p.login('12345678','test'),/minuto/);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
test('previsão desativada não faz rede nem exige localização; URL valida coordenadas',()=>{
 assert.equal(startWeather('/unused',{enabled:false})().available,false);assert.throws(()=>weatherURL({latitude:null,longitude:null}));assert.throws(()=>weatherURL({latitude:999,longitude:1}));
 const url=new URL(weatherURL({latitude:0,longitude:0,timezone:'UTC'}));assert.equal(url.hostname,'api.open-meteo.com');assert.equal(url.searchParams.get('latitude'),'0');
});
test('previsão usa cidade e fuso configurados sem localização fixa',()=>{
 const now=Date.now(),time=Math.floor(now/1000);const raw={timezone:'UTC',current:{time,temperature_2m:24,is_day:1},daily:{time:[time],temperature_2m_min:[18],temperature_2m_max:[26]},hourly:{time:[time],temperature_2m:[24]}};
 const data=normalizeWeather(raw,now,{city:'Cidade de exemplo'},now);assert(data.available);assert.equal(data.city,'Cidade de exemplo');assert.equal(data.timezone,'UTC');
});
