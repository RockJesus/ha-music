import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const cfg = JSON.parse(fs.readFileSync('/home/user/.doubao/agent_mode/workspace/.user_skills/home-assistant-controller/config.json','utf8'));
const base = cfg.ha_url.replace(/\/$/,''), token = cfg.ha_token, h={Authorization:'Bearer '+token};
const H={...h,'Content-Type':'application/json'};
const get=async p=>(await fetch(base+p,{headers:h})).json();
const states=await get('/api/states'); const statesObj={}; for(const s of states) statesObj[s.entity_id]=s;
const services=await get('/api/services'); const svcObj={}; for(const d of services) svcObj[d.domain]=d.services||{};
await fetch(base+'/api/services/media_player/volume_set',{method:'POST',headers:H,body:JSON.stringify({entity_id:'media_player.imac',volume_level:0.1})});
await fetch(base+'/api/services/media_player/play_media',{method:'POST',headers:H,body:JSON.stringify({entity_id:'media_player.imac',media_content_id:'library://playlist/4',media_content_type:'playlist'})});
await new Promise(r=>setTimeout(r,3000));
for(const s of await get('/api/states')) statesObj[s.entity_id]=s;
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
const p=await b.newPage(); p.on('console',m=>{const t=m.text(); if(t.includes('HA-MUSIC')||t.includes('Error')) console.log('PAGE',t)});
async function boot(){
 await p.goto('http://127.0.0.1:8899/index-real.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction('typeof window.__boot === "function"');
 await p.evaluate((s,sv,u,t,e)=>window.__boot(s,sv,u,t,e), statesObj, svcObj, base, token, 'media_player.imac');
 await new Promise(r=>setTimeout(r,2000));
}
async function state(){return p.evaluate(()=>{const c=window.__card,sr=c.shadowRoot;const btn=sr.querySelector('.hm-favorite');return {exists:!!btn,on:btn?.getAttribute('data-on'),label:btn?.getAttribute('aria-label'),fav:c._studioFavorite,title:c._readMedia()?.title,uri:c._state()?.attributes?.media_content_id};});}
await boot(); console.log('boot1',JSON.stringify(await state()));
await p.evaluate(()=>window.__card.shadowRoot.querySelector('.hm-favorite')?.click());
await new Promise(r=>setTimeout(r,1500)); console.log('clicked',JSON.stringify(await state()));
await boot(); console.log('boot2',JSON.stringify(await state()));
await p.evaluate(()=>window.__card.shadowRoot.querySelector('.hm-favorite')?.click());
await new Promise(r=>setTimeout(r,1500)); console.log('removed',JSON.stringify(await state()));
await fetch(base+'/api/services/media_player/media_stop',{method:'POST',headers:H,body:'{}'});
await fetch(base+'/api/services/media_player/volume_set',{method:'POST',headers:H,body:JSON.stringify({entity_id:'media_player.imac',volume_level:0.43})});
await b.close();
