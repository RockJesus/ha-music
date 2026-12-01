import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
const p=await b.newPage(); await p.setViewport({width:430,height:900,deviceScaleFactor:2});
p.on('console',m=>{ if(m.type()==='error') console.log('CONSOLE',m.text().slice(0,120)); });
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
const info=await p.evaluate(()=>{
  const c=document.querySelector('ha-music');
  const card=c.getBoundingClientRect();
  const btn=c.querySelector('.hm-players-btn');
  const acts=c.querySelector('.hm-top-actions');
  const box=btn?btn.getBoundingClientRect():null;
  const abox=acts?acts.getBoundingClientRect():null;
  return {card:{w:card.width,h:card.height,top:card.top,left:card.left},
          acts:abox?{w:abox.width,h:abox.height,top:abox.top,left:abox.left}:null,
          btn:box?{w:box.width,h:box.height,top:box.top,left:box.left}:null,
          btnVisible: btn? !!(box.width&&box.height):false,
          iconCount:c.querySelectorAll('.hm-icon-btn').length};
});
console.log(JSON.stringify(info));
await (await p.$('ha-music')).screenshot({path:'/tmp/card-390.png'});
await p.setViewport({width:360,height:800,deviceScaleFactor:2});
await p.evaluate(()=>{const c=window.__card;c.style.width='340px';c.style.height='700px';});
await new Promise(r=>setTimeout(r,500));
const i2=await p.evaluate(()=>{const c=document.querySelector('ha-music');const r=c.getBoundingClientRect();const btn=c.querySelector('.hm-players-btn');const box=btn?btn.getBoundingClientRect():null;return {w:r.width,btn:box?{w:box.width,h:box.height,left:box.left,top:box.top,right:box.right,bottom:box.bottom}:null,card:{left:r.left,top:r.top,right:r.right,bottom:r.bottom}};});
console.log(JSON.stringify(i2));
await (await p.$('ha-music')).screenshot({path:'/tmp/card-340.png'});
await b.close();
