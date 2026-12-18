const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');

async function verify(engine,width,height) {
  const browser = await engine.launch();
  const id = engine.name() + '-' + width;
  try {
    const page = await browser.newPage({baseURL:process.env.UI_TEST_URL || 'http://127.0.0.1:8000/',
      viewport:{width,height},isMobile:width<800,hasTouch:width<800});
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    const snap = async name => {
      if(process.env.UI_EVIDENCE) await page.screenshot({path:process.env.UI_EVIDENCE+'/'+id+'-'+name+'.png'});
    };
    await page.addInitScript(()=>{
      Object.defineProperty(window,'speechSynthesis',{value:{
        speak(speech){window.voice=speech;speech.onstart();},
        cancel(){window.voice.onerror({error:'canceled'});}
      }});
      window.SpeechSynthesisUtterance = class {constructor(text){this.text=text;}};
    });
    await page.goto('practice-settings.html');
    for (const mode of ['kana','words','phrases']) {
      await page.locator('[name=mode][value='+mode+']').check();
      await page.click('#practice-card');
      await snap(mode);
      const rect = await page.evaluate(()=>{
        const box = s=>document.querySelector(s).getBoundingClientRect();
        const card = box('#practice-card');
        return {width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
          gap:innerHeight-card.bottom,offset:['#practice-prompt','#practice-answer','#practice-play'].map(s=>{
            const r=box(s);
            return r.left+r.width/2-card.left-card.width/2;
          })};
      });
      console.log(id,mode,JSON.stringify(rect));
      assert(rect.offset.every(n=>Math.abs(n)<1) && rect.gap<82 && rect.height<=height+1 && rect.width<=width);
      await page.click('.ui-settings-trigger');
      await page.waitForTimeout(260);
      await snap(mode+'-settings');
      const field = mode==='kana'?'script':'method';
      assert(await page.isVisible('#'+field+'-field'));
      assert.equal(await page.locator('#practice-options select').count(),0);
      await page.check('[name='+field+'][value='+(mode==='kana'?'kata':'speaking')+']');
      await page.locator('[name=scope]').last().check();
      await page.click('#practice-options button');
      await page.click('#practice-play');
      assert(await page.evaluate(()=>document.querySelector('.ui-audio-icon').getAnimations().length>0));
      assert.equal(await page.evaluate(()=>voice.lang),'ja-JP');
      if(mode==='kana')assert.equal(await page.evaluate(()=>voice.text),'ガ');
      if (mode==='phrases') await snap('playing');
      await page.evaluate(()=>voice.onend({}));
      assert.equal(await page.locator('[data-playing]').count(),0);
      await page.click('#practice-play');
      await page.click('#next-card');
      await page.waitForTimeout(300);
      assert.equal(await page.locator('[data-playing]').count(),0);
      assert.match(await page.innerText('#practice-count'),/^2 /);
      if(mode!=='kana'){
        await page.click('.ui-settings-trigger');
        await page.check('[value=listening]');
        await page.click('#practice-options button');
        assert.equal(await page.innerText('#practice-prompt'),'听发音');
        await page.click('#practice-card');
        assert.notEqual(await page.innerText('#practice-prompt'),'听发音');
        await page.click('.ui-settings-trigger');
        await page.check('[value=meaning]');
        await page.click('#practice-options button');
      }
    }
    await page.goto('record-list.html');
    await page.click('a[href="#archive"]');
    await page.fill('#archive-query','随访');
    await snap('records');
    assert.equal(await page.innerText('#archive-count'),'共 1 条记录');
    assert.equal(await page.locator('nav [aria-current]').count(),1);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
(async()=>{for(const [w,h] of [[390,844],[320,568],[1280,900]])await verify(chromium,w,h);await verify(webkit,390,844);})();
