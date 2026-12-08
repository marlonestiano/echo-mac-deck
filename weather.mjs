import fs from 'node:fs';import path from 'node:path';
const valid=n=>typeof n==='number'&&Number.isFinite(n)?n:null;
export function weatherURL(settings){
 if(!Number.isFinite(settings?.latitude)||settings.latitude < -90||settings.latitude>90||!Number.isFinite(settings?.longitude)||settings.longitude < -180||settings.longitude>180)throw Error('Configure latitude e longitude válidas para a previsão.');
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 const parameters={latitude:settings.latitude,longitude:settings.longitude,current:'temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m',hourly:'temperature_2m,precipitation_probability,weather_code',daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum',timezone:settings.timezone||'auto',timeformat:'unixtime',forecast_days:3};
 for(const [key,value] of Object.entries(parameters))url.searchParams.set(key,String(value));return url.toString();
}
export function normalizeWeather(raw,fetchedAt,settings,now=Date.now()){
 const c=raw?.current,d=raw?.daily,h=raw?.hourly,tz=raw?.timezone||'UTC',city=settings.city||'Sua cidade';
 const localDay=seconds=>new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(seconds*1000));
 if(!c||!Number.isFinite(c.time)||!Array.isArray(d?.time)||!Array.isArray(h?.time))throw Error('Resposta meteorológica incompleta');
 const today=localDay(now/1000),i=d.time.findIndex(t=>localDay(t)===today);
 if(i<0||Math.abs(now-c.time*1000)>6*3600000)return {available:false,city,message:'Previsão desatualizada. Aguardando atualização.'};
 const get=key=>valid(d[key]?.[i]);
 return {available:true,city,timezone:tz,source:'Open-Meteo',sourceUrl:'https://open-meteo.com/',fetchedAt,stale:now-fetchedAt>30*60000||Math.abs(now-c.time*1000)>90*60000,
 current:{time:c.time,temperature:valid(c.temperature_2m),feelsLike:valid(c.apparent_temperature),code:valid(c.weather_code),isDay:c.is_day===1,humidity:valid(c.relative_humidity_2m),wind:valid(c.wind_speed_10m)},
 today:{date:today,code:get('weather_code'),min:get('temperature_2m_min'),max:get('temperature_2m_max'),rainChance:get('precipitation_probability_max'),rainMm:get('precipitation_sum')},
 hours:h.time.map((t,j)=>({time:t,temperature:valid(h.temperature_2m?.[j]),rainChance:valid(h.precipitation_probability?.[j]),code:valid(h.weather_code?.[j])})).filter(x=>x.time>=Math.floor(now/3600000)*3600).slice(0,6)};
}
export function startWeather(root,settings={}){
 if(!settings?.enabled)return ()=>({available:false,city:'Previsão do tempo',message:'Configure sua cidade em config.json para ativar a previsão.'});
 let url;try{url=weatherURL(settings)}catch(e){return ()=>({available:false,city:settings.city,message:e.message})}
 const file=path.join(root,'weather-cache.json');let cache=null,fetching=false;
 try{const saved=JSON.parse(fs.readFileSync(file,'utf8'));if(saved.url===url&&Number.isFinite(saved.fetchedAt)){normalizeWeather(saved.raw,saved.fetchedAt,settings);cache=saved}}catch{}
 async function refresh(){if(fetching)return;fetching=true;try{
  const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error'});if(!response.ok)throw Error(`HTTP ${response.status}`);
  const raw=await response.json(),fetchedAt=Date.now();if(!normalizeWeather(raw,fetchedAt,settings).available)throw Error('Fonte desatualizada');
  cache={url,raw,fetchedAt};fs.writeFileSync(file,JSON.stringify(cache),{mode:0o600});
 }catch(e){console.error('Previsão do tempo:',e.message)}finally{fetching=false}}
 refresh();setInterval(refresh,10*60000).unref();
 return ()=>cache?normalizeWeather(cache.raw,cache.fetchedAt,settings):{available:false,city:settings.city,message:'Previsão indisponível. Tentando conectar.'};
}
