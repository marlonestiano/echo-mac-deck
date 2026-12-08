import crypto from 'node:crypto';
export function privateIP(ip){return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)}
const ipNumber=ip=>ip.split('.').reduce((v,x)=>(v*256+Number(x))>>>0,0);
export function allowedPeer(ip,address,mask){return ip==='127.0.0.1'||(privateIP(ip)&&((ipNumber(ip)&ipNumber(mask))===(ipNumber(address)&ipNumber(mask))))}
export function sameSecret(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)}
export function validOrigin(req){return req.headers.origin===`http://${req.headers.host}`&&req.headers['x-dashboard']==='1'&&req.headers['content-type']==='application/json'}
export function validHost(host,address,port,local){return host===`${address}:${port}`||(local&&[ `127.0.0.1:${port}`,`localhost:${port}`].includes(host))}
