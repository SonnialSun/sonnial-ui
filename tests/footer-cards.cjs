const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const baseURL=process.env.UI_TEST_URL||'http://127.0.0.1:8000/';
async function verify(engine,width) {
  const mobile=width<800;
  const browser=await engine.launch();
  const id=engine.name()+'-'+width;
  try {
    const page=await browser.newPage({baseURL,viewport:{width,height:844},isMobile:mobile,hasTouch:mobile});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    for(const path of ['templates.html','cards.html#footer-cards']){
      await page.goto(path);
      const cards=page.locator('.ui-card-grid > .ui-card--with-footer');
      await cards.first().waitFor();
      await page.waitForTimeout(250);
      const positions=await cards.evaluateAll(nodes=>nodes.map(card=>{
        const rect=selector=>card.querySelector(selector).getBoundingClientRect();
        const title=rect('.ui-card-title'),copy=rect('.ui-card-copy'),btn=rect('.ui-button'),label=rect('.ui-button span');
        const frame=card.getBoundingClientRect();
        return {lines:copy.height/parseFloat(getComputedStyle(card.querySelector('.ui-card-copy')).lineHeight),
          dx:Math.max(Math.abs(label.left-title.left),Math.abs(label.left-copy.left)),
          top:frame.top,height:frame.height,control:btn.top,bottom:frame.bottom-btn.bottom,gap:btn.top-copy.bottom,
          overflow:card.scrollWidth>card.clientWidth,gridGap:getComputedStyle(card.parentElement).gap};
      }));
      assert.equal(positions.length,path.startsWith('templates')?4:3);
      const first=positions.slice(0,3);
      for(const pos of positions) {
        assert(pos.dx<0.2 && !pos.overflow && pos.gridGap==='12px',JSON.stringify(pos));
        assert(pos.gap>=11.9 && Math.abs(pos.bottom-17)<0.2,JSON.stringify(pos));
      }
      if (!mobile) {
        assert.equal(new Set(first.map(p=>p.control)).size,1);
        assert.equal(new Set(first.map(p=>p.height)).size,1);
        assert(new Set(first.map(p=>p.lines)).size>=2);
      } else {
        assert.equal(new Set(first.map(p=>p.top)).size,3);
        assert(first.every(p=>p.gap<12.2));
      }
      console.log(id,path,JSON.stringify(first));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.UI_EVIDENCE) await page.screenshot({path:process.env.UI_EVIDENCE+'/UI13-'+id+'-'+path.split('.')[0]+'.png'});
      if(path==='templates.html'){
        const opened=mobile ? page : page.waitForEvent('popup');
        await cards.last().getByRole('link').click();
        const tab=await opened;
        await tab.waitForURL('**/timeline-map.html');
        await tab.locator('.ui-map-pin:not([hidden])').first().waitFor();
        if(!mobile) await tab.close();
      }
      assert.deepEqual(errors,[]);
    }
  } finally {await browser.close();}
}
(async()=>{for(const w of [1280,390,320,800])await verify(chromium,w);for(const w of [1280,390])await verify(webkit,w);})();
