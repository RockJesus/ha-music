import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
const p=await b.newPage(); await p.setViewport({width:430,height:900,deviceScaleFactor:2});
await p.goto('http://127.0.0.1:8899/index.html',{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>{
  const c=window.__card;
  document.querySelector('#stage').style.width='390px';
  c.style.width='390px'; c.style.height='760px';
  c.hass.services={ha_music_studio:{}};
  c.setConfig({type:'custom:ha-music',entities:window.__ids,layout:'full',visualizer:'bars',show_lyrics:true});
  c.hass=Object.assign({},c.hass);
});
await new Promise(r=>setTimeout(r,1200));
for (const w of [390,360,340,320]) {
  const info=await p.evaluate((w)=>{
    const c=window.__card; c.style.width=w+'px'; c.style.height='700px';
    const sr=c.shadowRoot; const r=c.getBoundingClientRect();
    const btn=sr.querySelector('.hm-players-btn'); const acts=sr.querySelector('.hm-top-actions');
    const box=btn?btn.getBoundingClientRect():null; const ab=acts?acts.getBoundingClientRect():null;
    return {w,card:{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height},
      acts:ab?{l:ab.left,t:ab.top,r:ab.right,b:ab.bottom}:null,
      btn:box?{l:box.left,t:box.top,r:box.right,b:box.bottom,w:box.width,h:box.height}:null,
      icons:sr.querySelectorAll('.hm-icon-btn').length,
      inside: box? (box.right<=r.right+0.5 && box.left>=r.left-0.5 && box.bottom<=r.bottom+0.5):false};
  }, w);
  console.log(JSON.stringify(info));
  await new Promise(r=>setTimeout(r,300));
}
await (await p.$('ha-music')).screenshot({path:'/tmp/card-320.png'});
await b.close();
