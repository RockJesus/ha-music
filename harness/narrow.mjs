import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const cfg=JSON.parse(fs.readFileSync('/home/user/.doubao/agent_mode/workspace/.user_skills/home-assistant-controller/config.json','utf8'));
const base=cfg.ha_url.replace(/\/$/,''),token=cfg.ha_token,h={Authorization:'Bearer '+token};
const get=async p=>(await fetch(base+p,{headers:h})).json();
const st=await get('/api/states'); const so={}; for(const s of st) so[s.entity_id]=s;
const sv=await get('/api/services'); const svo={}; for(const d of sv) svo[d.domain]=d.services||{};
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
for(const w of [320,360,390,440]){
 const p=await b.newPage(); await p.setViewport({width:w,height:800,deviceScaleFactor:2});
 await p.goto('http://127.0.0.1:8899/index-real.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction('typeof window.__boot === "function"');
 await p.evaluate((s,sv,u,t,e)=>window.__boot(s,sv,u,t,e),so,svo,base,token,'media_player.imac');
 await new Promise(r=>setTimeout(r,1200));
 const r=await p.evaluate(()=>{const c=window.__card,sr=c.shadowRoot;const host=c.getBoundingClientRect();const els=[...sr.querySelectorAll('.hm-icon-btn')].map(e=>({l:e.getAttribute('aria-label'),d:getComputedStyle(e).display,w:e.getBoundingClientRect().width}));return {host:[host.width,host.height],scroll:[sr.host.scrollWidth,sr.host.clientWidth],mode:c._layoutMode||null,top:els};});
 console.log(w,JSON.stringify(r)); await p.close();
}
await b.close();
