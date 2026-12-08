import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {sameSecret} from './security.mjs';
const lifetime=30*86400;
export function createPairing(root,enabled=true,{now=Date.now}={}){
 const settings=enabled?JSON.parse(fs.readFileSync(path.join(root,'pairing.json'),'utf8')):null;
 if(enabled&&(!/^[a-f0-9]{32}$/.test(settings.salt)||!/^[a-f0-9]{64}$/.test(settings.hash)||!/^[a-f0-9]{64}$/.test(settings.key)))throw Error('Pareamento inválido. Execute install.py novamente.');
 const failures=new Map();
 const sign=value=>crypto.createHmac('sha256',settings.key).update(value).digest('hex');
 function authorized(req){
  if(!enabled)return true;
  const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('echo_session='));
  const match=/^echo_session=(\d+)\.([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(cookie||'');
  if(!match)return false;
  const expiry=Number(match[1]);return expiry>now()&&expiry<=now()+lifetime*1000&&sameSecret(match[3],sign(match[1]+'.'+match[2]));
 }
 return {enabled,authorized,login(pin,peer){
  if(!enabled)return null;
  const at=now(),old=failures.get(peer);if(old&&at-old.at<60000&&old.count>=5)throw Error('Aguarde um minuto antes de tentar novamente.');
  if(typeof pin!=='string'||!/^\d{8}$/.test(pin)||!sameSecret(crypto.scryptSync(pin,settings.salt,32).toString('hex'),settings.hash)){
   failures.set(peer,{at,count:old&&at-old.at<60000?old.count+1:1});
   for(const [ip,value] of failures)if(at-value.at>60000)failures.delete(ip);
   throw Error('Código incorreto. Veja o código de pareamento no Mac.');
  }
  failures.delete(peer);const value=String(at+lifetime*1000)+'.'+crypto.randomBytes(16).toString('hex');
  return `echo_session=${value}.${sign(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${lifetime}`;
 }};
}
