import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
const p=await b.newPage(); await p.setViewport({width:430,height:900,deviceScaleFactor:2});
await p.goto('http://127.0.0.1:8899/index.html',{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>{
  const c=window.__card; document.querySelector('#stage').style.width='390px';
  c.style.width='390px'; c.style.height='760px';
  c.hass.services={ha_music_studio:{}};
  c.setConfig({type:'custom:ha-music',entities:window.__ids,layout:'full',visualizer:'bars',show_lyrics:true});
  c.hass=Object.assign({},c.hass);
});
await new Promise(r=>setTimeout(r,1000));
for (const w of [390,360,320]) {
  const out=await p.evaluate((w)=>{
    const c=window.__card;c.style.width=w+'px';c.style.height='700px';
    const sr=c.shadowRoot; const r=c.getBoundingClientRect();
    const acts=sr.querySelector('.hm-top-actions');
    const cs=acts?getComputedStyle(acts):null;
    const icons=[...sr.querySelectorAll('.hm-icon-btn')].map(el=>{
      const b=el.getBoundingClientRect();
      return {cls:el.className, label:el.getAttribute('aria-label'), x:+b.left.toFixed(0), y:+b.top.toFixed(0), w:+b.width.toFixed(0), h:+b.height.toFixed(0), disp:getComputedStyle(el).display};
    });
    return {w, card:{l:+r.left.toFixed(0),r:+r.right.toFixed(0)}, acts: acts?{l:+acts.getBoundingClientRect().left.toFixed(0), r:+acts.getBoundingClientRect().right.toFixed(0), h:+acts.getBoundingClientRect().height.toFixed(0), overflow:cs.overflow, maxW:cs.maxWidth}:null, icons};
  }, w);
  console.log(JSON.stringify(out));
}
await b.close();
