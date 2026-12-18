const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const base=process.env.UI_TEST_URL||'http://127.0.0.1:8213/';
(async()=>{
  const engines=[['Chromium',chromium,process.env.UI_TEST_CHROMIUM_PATH],['WebKit',webkit,process.env.UI_TEST_WEBKIT_PATH]];
  for(const [name,type,executablePath] of engines.filter(([name])=>!process.env.UI_TEST_BROWSER||name===process.env.UI_TEST_BROWSER)){
    const options=executablePath?{executablePath}:{};
    const browser=await type.launch(options);
    try{
      const page=await browser.newPage();
      for(const width of [1280,390,320]){
        await page.setViewportSize({width,height:820});await page.goto(new URL('components.html',base).href);
        const buttons=page.locator('main .ui-button--text.ui-button--with-icon:visible');
        for(const button of await buttons.all()){
          const result=await button.evaluate(b=>{const s=getComputedStyle(b),r=b.getBoundingClientRect(),i=b.querySelector('svg').getBoundingClientRect(),t=b.querySelector('span').getBoundingClientRect();return {height:r.height,width:r.width,padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft],line:s.lineHeight,gap:s.gap,icon:i.width,text:t.width,background:s.backgroundColor,radius:s.borderRadius};});
          assert.equal(result.height,24);assert.deepEqual(result.padding,['2px','4px','2px','4px']);assert.equal(result.line,'20px');assert.equal(result.gap,'4px');assert.equal(result.icon,16);assert(Math.abs(result.width-(result.icon+result.text+12))<1);assert.equal(result.radius,'4px');
        }
        const first=buttons.first();
        await first.focus();
        // macOS WebKit uses Option-Tab to include buttons in keyboard navigation.
        await page.keyboard.press(type===webkit && process.platform==='darwin' ? 'Alt+Tab' : 'Tab');
        const focus=await buttons.nth(1).evaluate(b=>({focus:b.matches(':focus-visible'),outline:getComputedStyle(b).outlineWidth,offset:getComputedStyle(b).outlineOffset}));assert.deepEqual(focus,{focus:true,outline:'1px',offset:'0px'});
        const bare=page.locator('main .ui-page-body .ui-icon-button--bare:visible').first();await bare.focus();assert.equal(await bare.evaluate(b=>getComputedStyle(b).borderRadius),'50%');assert.equal(await bare.evaluate(b=>b.getBoundingClientRect().height),44);
        await page.goto(new URL('cards.html',base).href);const actions=page.locator('.ui-card-actions button');assert(await actions.count()>=8);
        for(const action of await actions.all())assert(await action.evaluate(b=>b.classList.contains('ui-button')&&b.classList.contains('ui-button--text')&&b.classList.contains('ui-button--with-icon')&&b.getBoundingClientRect().height===24));
        for(const detail of await page.locator('.ui-card--media .ui-card-details').all())assert(await detail.evaluate(b=>b.classList.contains('ui-button--text')&&b.classList.contains('ui-button--with-icon')&&b.classList.contains('ui-button--icon-after')&&b.getBoundingClientRect().height===24));
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false);
        console.log(`${name} ${width}px: inline height/padding/width, keyboard focus, round bare icon and card action classes passed`);
      }
    }finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
