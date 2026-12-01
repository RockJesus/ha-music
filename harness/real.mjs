import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const cfg = JSON.parse(fs.readFileSync('/home/user/.doubao/agent_mode/workspace/.user_skills/home-assistant-controller/config.json','utf8'));
const base = cfg.ha_url.replace(/\/$/,''), token = cfg.ha_token;
const h = {Authorization:'Bearer '+token};
const [states, services] = await Promise.all([
  fetch(base+'/api/states',{headers:h}).then(r=>r.json()),
  fetch(base+'/api/services',{headers:h}).then(r=>r.json()),
]);
const statesObj = {}; for (const s of states) statesObj[s.entity_id]=s;
const svcObj = {}; for (const d of services) svcObj[d.domain] = d.services || {};
await fetch(base+'/api/services/media_player/volume_set',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({entity_id:'media_player.imac',volume_level:0.1})});
await fetch(base+'/api/services/media_player/play_media',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({entity_id:'media_player.imac',media_content_id:'library://playlist/4',media_content_type:'playlist'})});
await new Promise(r=>setTimeout(r,3000));
const freshStates = await fetch(base+'/api/states',{headers:h}).then(r=>r.json());
for (const s of freshStates) statesObj[s.entity_id]=s;
const b = await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
const p = await b.newPage();
p.on('console', m => { const t=m.text(); if(!t.includes('Download the React DevTools')) console.log('PAGE:',t); });
await p.setViewport({width:440,height:900,deviceScaleFactor:2});
await p.goto('http://127.0.0.1:8899/index-real.html',{waitUntil:'domcontentloaded'});
await p.waitForFunction('typeof window.__boot === "function"');
await p.evaluate((s,sv,u,t,e)=>window.__boot(s,sv,u,t,e), statesObj, svcObj, base, token, 'media_player.imac');
await new Promise(r=>setTimeout(r,1200));
const info = await p.evaluate(() => {
  const c = window.__card, sr = c.shadowRoot;
  return {ready:Boolean(c._hass?.services?.ha_music_studio), icons:[...sr.querySelectorAll('.hm-icon-btn')].map(e=>e.getAttribute('aria-label')), state:c._state()?.state};
});
console.log('INFO', JSON.stringify(info));
// open players drawer
await p.evaluate(()=>window.__card._openPlayers());
await new Promise(r=>setTimeout(r,900));
const players = await p.evaluate(()=>({
  n: window.__card._maPlayers.length,
  names: window.__card._maPlayers.map(p=>p.name),
  open: window.__card._playersOpen,
  drawerText: (window.__card.shadowRoot.querySelector('.hm-drawer')?.innerText||'').slice(0,400)
}));
console.log('PLAYERS', JSON.stringify(players));
// close, then queue snapshot via card method
await p.evaluate(()=>window.__card._closePlayers());
const q = await p.evaluate(async () => {
  try {
    const r = await window.__card._queueCommand('snapshot');
    return {ok:true, items:(r?.result?.queue?.items||[]).length, total:r?.result?.queue?.total, active:r?.result?.queue?.current_item_id};
  } catch(e) { return {ok:false, error:String(e)}; }
});
console.log('QUEUE', JSON.stringify(q));
const playInfo = await p.evaluate(()=>{
  const c=window.__card;
  return {state:c._state()?.state, title:c._readMedia()?.title, bars:(c._spectrumBars||c._bars||[]).length};
});
await p.evaluate(()=>window.__card._openQueue());
await new Promise(r=>setTimeout(r,1200));
const qd = await p.evaluate(()=>({open:window.__card._drawer?.open, mode:window.__card._drawer?.mode, items:(window.__card._drawer?.items||[]).length, text:(window.__card.shadowRoot.querySelector('.hm-drawer')?.innerText||'').slice(0,240)}));
console.log('QDRAWER', JSON.stringify(qd));
console.log('PLAYINFO', JSON.stringify(playInfo));
const logs = await p.evaluate(()=>window.__log||[]);
console.log('LOGS', JSON.stringify(logs));
await fetch(base+'/api/services/media_player/media_stop',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({entity_id:'media_player.imac'})});
await fetch(base+'/api/services/media_player/volume_set',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({entity_id:'media_player.imac',volume_level:0.43})});
await b.close();
