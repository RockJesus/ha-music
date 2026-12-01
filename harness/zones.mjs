import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const cfg=JSON.parse(fs.readFileSync('/home/user/.doubao/agent_mode/workspace/.user_skills/home-assistant-controller/config.json','utf8'));
const base=cfg.ha_url.replace(/\/$/,''),token=cfg.ha_token,h={Authorization:'Bearer '+token};
const get=async p=>(await fetch(base+p,{headers:h})).json();
const st=await get('/api/states'); const so={}; for(const s of st) so[s.entity_id]=s;
const sv=await get('/api/services'); const svo={}; for(const d of sv) svo[d.domain]=d.services||{};
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
const p=await b.newPage(); await p.setViewport({width:440,height:900,deviceScaleFactor:2});
p.on('console',m=>{const t=m.text(); if(t.includes('Error')||t.includes('Uncaught')) console.log('PAGE',t)});
await p.goto('http://127.0.0.1:8899/index-real.html',{waitUntil:'domcontentloaded'});
await p.waitForFunction('typeof window.__boot === "function"');
await p.evaluate((s,sv,u,t,e)=>window.__boot(s,sv,u,t,e),so,svo,base,token,'media_player.imac');
await new Promise(r=>setTimeout(r,3000));
const samples=[];
for(let i=0;i<10;i++){await new Promise(r=>setTimeout(r,400));samples.push(await p.evaluate(()=>{const c=window.__card;const split=c._spectrumZoneSplit(c._spectrumLevels.length);const lv=c._spectrumLevels;return {state:c._state()?.state,zones:c._studioZones,pulse:c._zonePulse,split,low:Math.max(...lv.slice(0,split[0])),mid:Math.max(...lv.slice(split[0],split[1])),high:Math.max(...lv.slice(split[1]))};}));}
console.log('SAMPLES',JSON.stringify(samples));
await p.screenshot({path:'zones.png'});
await b.close();
