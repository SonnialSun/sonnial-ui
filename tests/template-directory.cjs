const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright');
const baseURL = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
const examples=['record-list','map-timeline-detail','practice-settings'];
async function verify(engine,width,preview=false) {
  const mobile=width<800;
  const browser=await engine.launch();
  const id=engine.name()+'-'+width+(preview?'-preview':'');
  try {
    const page=await browser.newPage({baseURL,viewport:preview?{width:1280,height:844}:{width,height:width===320?640:844},isMobile:mobile&&!preview,hasTouch:mobile&&!preview});
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(preview?'preview-mobile.html?templates':'templates.html');
    const surface=preview?page.frames()[1]:page;
    const click=el=>mobile&&!preview?el.tap():el.click();
    const snap=async tag=>{
      if(!process.env.UI_EVIDENCE)return;
      await page.waitForTimeout(180);
      await page.screenshot({path:process.env.UI_EVIDENCE+'/'+id+'-'+tag+'.png'});
    };
    const links=surface.locator('a[data-template]');
    assert.equal(await surface.locator('aside,.ui-section-jump,iframe,.catalog-back').count(),0);
    assert.equal(await surface.locator('main h1').innerText(),'页面模板');
    assert.equal(await surface.locator('.catalog-primary [aria-current]').getAttribute('aria-label'),'页面模板');
    assert.deepEqual(await links.evaluateAll(els=>els.map(a=>a.getAttribute('href'))),examples.map(n=>n+'.html'));
    await snap('directory');
    for(const [i,name] of examples.entries()){
      const link=links.nth(i);
      const url=new URL(name+'.html',baseURL).href;
      assert.equal(await link.getAttribute('target'),mobile?'_self':'_blank');
      if(!mobile){
        const [tab]=await Promise.all([page.waitForEvent('popup'),click(link)]);
        await tab.waitForURL(url);
        assert.equal(await tab.locator('.catalog-shell,iframe').count(),0);
        assert.equal(page.url(),new URL('templates.html',baseURL).href);
        await tab.close();
        console.log(id,name,'new tab OK');
        continue;
      }
      for (const method of ['arrow','history']){
        await link.evaluate(el=>el.scrollIntoView({block:'center'}));
        const y=await surface.evaluate(()=>window.scrollY);
        if(i===2 && width===320)assert(y>0);
        await click(link);
        await surface.waitForURL(url);
        const back=surface.getByRole('link',{name:'返回页面模板'});
        await back.waitFor();
        const r=await back.boundingBox();
        assert(r.height>=44 && r.width>=44 && r.y<100,JSON.stringify(r));
        assert.equal(page.context().pages().length,1);
        assert.equal(await surface.locator('.catalog-shell,iframe,.catalog-primary').count(),0);
        assert(await surface.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        if(method==='arrow') await snap(name);
        if(i===0 && method==='history') {
          await click(surface.locator('a[href="#archive"]'));
          await surface.waitForURL(url+'#archive');
          await surface.locator('#archive-query').fill('随访');
          assert.equal(await surface.locator('#archive-count').textContent(),'共 1 条记录');
          await click(surface.getByRole('link',{name:'返回个人记录'}));
          await surface.waitForURL(url);
        }
        if(method==='arrow')await click(back);
        else if(preview)await page.evaluate(()=>history.back());
        else await page.goBack();
        await surface.waitForURL(new URL('templates.html',baseURL).href);
        await surface.waitForFunction(y=>Math.abs(scrollY-y)<2,y);
        assert(await surface.locator('.catalog-primary').isVisible());
        if(i===2 && method==='arrow')await snap('returned');
        console.log(id,name,method,'restored',y);
      }
    }
    if(mobile&&!preview){
      for (const name of examples) {
        await page.goto(name+'.html');
        await click(page.getByRole('link',{name:'返回页面模板'}));
        await page.waitForURL('**/templates.html');
      }
      await click(surface.getByRole('link',{name:'组件标准',exact:true}));
      await surface.waitForURL('**/menu.html?group=components');
      await click(surface.getByRole('link',{name:'页面模板',exact:true}));
      await surface.waitForURL('**/templates.html');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
(async()=>{
  for(const w of [390,320,1280])await verify(chromium,w);
  await verify(webkit,390);
  await verify(chromium,390,true);
  await verify(webkit,390,true);
})();
