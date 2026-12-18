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
    // Exercise the actual recordings even on machines without a Japanese system voice.
    await page.addInitScript(()=>Object.defineProperty(window,'speechSynthesis',{value:undefined}));
    await page.goto('practice-settings.html');
    for (const [mode,count,total] of [['kana',8,46],['words',14,169],['phrases',11,66]]) {
      await page.check('[data-section='+mode+']');
      assert.equal(await page.innerText('#counter'),'1 / '+total);
      await page.click('#settingsButton');
      await page.waitForTimeout(280);
      await snap(mode+'-settings');
      const choices=page.locator('#scopeChoices input');
      assert.equal(await choices.count(),count);
      for(let i=0;i<count;i++){
        const option=choices.nth(i);
        await option.check();
        const key=await option.inputValue();
        const size=await page.evaluate(key=>decks.get(key).length,key);
        assert.equal(await page.innerText('#counter'),'1 / '+size);
        assert.equal(await page.innerText('#currentScope'),await option.locator('..').locator('.ui-choice-caption').textContent());
      }
      await choices.first().check();
      if(mode!=='kana'){
        for(const value of ['speaking','listening','meaning']){
          await page.check('#modeChoices input[value='+value+']');
          assert.equal(await page.evaluate(()=>activeMode),value);
        }
      }
      await page.click('#practiceSettings button');
      await snap(mode+'-prompt');
      await page.click('#reveal');
      await page.waitForSelector('#reveal[data-playing]',{state:'attached'});
      assert(await page.evaluate(()=>document.querySelector('#reveal .ui-audio-icon').getAnimations().length>0));
      if(mode==='phrases') await snap('playing');
      await page.waitForFunction(()=>document.querySelector('#audio').ended,null,{timeout:15000});
      await page.waitForSelector('#reveal[data-playing]',{state:'detached'});
      await snap(mode);
      const rect=await page.evaluate(()=>{
        const box=s=>document.querySelector(s).getBoundingClientRect();
        const card=box('#reveal');
        return {width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
          gap:innerHeight-card.bottom,offset:[activeSection==='kana'?'#glyphs':'#japaneseText','#romaji','.speaker'].map(s=>{
            const r=box(s);return r.left+r.width/2-card.left-card.width/2;
          })};
      });
      console.log(id,mode,count,JSON.stringify(rect));
      assert(rect.offset.every(n=>Math.abs(n)<1) && rect.gap<82 && rect.height<=height+1 && rect.width<=width);
      if (mode==='phrases' && await page.isVisible('#dialogueButton')) {
        await page.click('#dialogueButton');
        assert(await page.locator('#dialogueLines > *').count()>0);
        await page.click('#dialoguePanel form button');
      }
      await page.click('#next');
      await page.waitForTimeout(300);
      assert.match(await page.innerText('#counter'),/^2 /);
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
