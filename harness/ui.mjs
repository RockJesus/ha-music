import puppeteer from 'puppeteer-core';
import {readFileSync} from 'fs';
const cfg=JSON.parse(readFileSync('/home/user/.doubao/agent_mode/workspace/.user_skills/home-assistant-controller/config.json','utf8'));
const base=cfg.ha_url.replace(/\/$/,''), h={Authorization:'Bearer '+cfg.ha_token};
const states=await fetch(base+'/api/states',{headers:h}).then(r=>r.json());
const statesObj={}; for(const s of states) statesObj[s.entity_id]=s;
const ent='media_player.imac';
const services={}; for(const d of await fetch(base+'/api/services',{headers:h}).then(r=>r.json())) services[d.domain]=Object.fromEntries(Object.keys(d.services).map(x=>[x,{}]));
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.goto('http://127.0.0.1:8899/index-real.html',{waitUntil:'networkidle0'});
await p.evaluate(async(o)=>window.__boot(o.states,o.services,o.url,o.token,o.ent),{states:statesObj,services,url:base,token:cfg.ha_token,ent});
await new Promise(r=>setTimeout(r,800));
const refresh=async()=>{const ss=await fetch(base+'/api/states',{headers:h}).then(r=>r.json()); await p.evaluate((list)=>{const c=window.__card; const map={}; for(const s of list) map[s.entity_id]=s; c.hass={...c.hass,states:map};},ss);};
const info=async()=>p.evaluate(()=>({st:window.__card._state()?.state,title:window.__card._state()?.attributes?.media_title,txt:window.__card.shadowRoot.querySelector('.hm-title')?.textContent}));
console.log('start',JSON.stringify(await info()));
await p.evaluate(()=>window.__card._openQueue()); await new Promise(r=>setTimeout(r,1200));
const items=await p.evaluate(()=>window.__card._drawer?.items?.length||0); console.log('drawer items',items);
// 点第 30 条
await p.evaluate(()=>window.__card._playQueueItem(window.__card._drawer.items[30]));
await new Promise(r=>setTimeout(r,1500)); await refresh(); console.log('after play_item',JSON.stringify(await info()));
// 下一首
await p.evaluate(()=>window.__card._skip('next')); await new Promise(r=>setTimeout(r,1500)); await refresh(); console.log('after next',JSON.stringify(await info()));
// 暂停 / 继续
await p.evaluate(()=>window.__card._togglePlay()); await new Promise(r=>setTimeout(r,1200)); await refresh(); console.log('after pause',JSON.stringify(await info()));
await p.evaluate(()=>window.__card._togglePlay()); await new Promise(r=>setTimeout(r,1200)); await refresh(); console.log('after resume',JSON.stringify(await info()));
await p.evaluate(()=>window.__card._openQueue()); await new Promise(r=>setTimeout(r,800));
const q=await p.evaluate(()=>({items:window.__card._drawer?.items?.length||0,text:(window.__card.shadowRoot.querySelector('.hm-drawer')?.innerText||'').slice(0,120)})); console.log('queue drawer',JSON.stringify(q));
await b.close();
await fetch(base+'/api/services/media_player/media_stop',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({entity_id:ent})});
await fetch(base+'/api/services/media_player/volume_set',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({entity_id:ent,volume_level:0.43})});
