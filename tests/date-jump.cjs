const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright');
const baseURL = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';

async function check(engine,width) {
  const mobile = width < 800;
  const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {});
  try {
    const page = await browser.newPage({baseURL,viewport:{width,height:width===320?640:844},hasTouch:mobile,isMobile:mobile});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    const body = page.locator('.timeline-panel-body');
    const strip = page.locator('.ui-date-jump');
    const radios = strip.getByRole('radio');
    const days = body.locator('.timeline-day');
    const pins = page.locator('.ui-map-pin:not([hidden])');
    const tap = locator => mobile ? locator.tap() : locator.click();
    const touch = mobile && engine === chromium ? await page.context().newCDPSession(page) : null;
    async function scrollBy(delta) {
      const r = await body.boundingBox();
      const x = Math.round(r.x+r.width/2);
      const y = Math.round(r.y+r.height*(delta>0 ? .76 : .24));
      if (touch) {
        const dispatch = (type,py)=>touch.send('Input.dispatchTouchEvent',{type,
          touchPoints:type==='touchEnd'?[]:[{x,y:py}]});
        await dispatch('touchStart',y);
        for(let i=1;i<=12;i++) {
          await dispatch('touchMove',y-Math.round(delta*i/12));
          await page.waitForTimeout(16);
        }
        await page.waitForTimeout(160);
        await dispatch('touchEnd');
      } else if (!mobile) {
        await page.mouse.move(x,y);
        await page.mouse.wheel(0,delta);
      } else {
        await body.evaluate((el,d)=>el.scrollBy(0,d),delta);
      }
      await page.waitForTimeout(240);
    }
    async function checkDay(index, expected) {
      await page.waitForTimeout(100);
      const snapshot = await strip.evaluate(el=>{
        const chosen = el.querySelector(':checked');
        const box = chosen.parentElement.getBoundingClientRect(), bounds = el.getBoundingClientRect();
        return {index:[...el.querySelectorAll('input')].indexOf(chosen),
          visible:box.left>=bounds.left-1 && box.right<=bounds.right+1,
          height:box.height, title:chosen.parentElement.querySelector('time').dateTime};
      });
      const marks = await pins.evaluateAll(list => list.map(pin => pin.dataset.place || pin.ariaLabel.split('，').pop()).sort());
      const info = JSON.stringify({snapshot,marks,index,width,url:page.url()});
      assert.equal(snapshot.index,index,info);
      assert.ok(snapshot.visible && snapshot.height>=44,info);
      assert.deepEqual(marks,[...expected].sort(),info);
      assert.equal(snapshot.title,await days.nth(index).locator('h3 time').innerText());
      assert.equal(new URL(page.url()).hash,'');
    }
    for (const name of ['timeline','map-timeline-detail']) {
      await page.goto(name+'.html',{timeout:50000});
      await radios.first().waitFor();
      const template = name === 'map-timeline-detail';
      if (template && mobile) await tap(page.locator('[data-view=list]'));
      const first = template?['西港站','松林观察台','湖畔旅馆']:[];
      const second = template?['山谷入口','湖畔步道','东岸旅馆']:[];
      const third = template?['河岸平台','东湾公园','东港站']:[];
      await checkDay(0,first);
      await body.evaluate(el=>el.scrollIntoView({block:'center'}));
      const initialY = await page.evaluate(()=>window.scrollY);
      const step = Math.floor((await body.boundingBox()).height*.64);
      async function swipeTo(index) {
        for(let n=0;n<6;n++) {
          const remaining = await days.nth(index).evaluate(el=>el.getBoundingClientRect().top-el.parentElement.getBoundingClientRect().top-4);
          if(remaining<=0.8) break;
          await scrollBy(Math.min(step,Math.ceil(remaining)+40));
        }
      }
      await swipeTo(1);
      await checkDay(1,second);
      assert.equal(await page.evaluate(()=>window.scrollY),initialY);
      if(process.env.UI_SHOTS && width===390 && touch) {
        await strip.evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.screenshot({path:process.env.UI_SHOTS+'-'+name+'.png'});
        await body.evaluate(el=>el.scrollIntoView({block:'center'}));
      }
      await swipeTo(2);
      await checkDay(2,third);
      await scrollBy(-Math.min(step,160));
      await checkDay(1,second);
      await tap(radios.first());
      await checkDay(0,first);
      await radios.first().press('ArrowRight');
      await checkDay(1,second);
      await radios.nth(1).press('End');
      await checkDay(template?2:3,template?third:[]);
      await radios.last().press('Home');
      await checkDay(0,first);
      if (!template) {
        await page.selectOption('#timeline-scene','active');
        await body.evaluate(el=>el.scrollTop=el.scrollHeight);
        await checkDay(8,[]);
        await body.evaluate(el=>el.scrollTop=0);
        await checkDay(0,[]);
        for(const value of ['pending','empty']) {
          await page.selectOption('#timeline-scene',value);
          assert.equal(await strip.count(),0);
          assert.equal(await pins.count(),0);
        }
      } else {
        if (mobile) await tap(page.locator('[data-mobile-filter]'));
        await tap(page.locator('[data-scope=all]'));
        if (mobile) {await tap(page.getByRole('button',{name:'关闭筛选'})); await page.waitForFunction(()=>!history.state?.uiMapFilter);}
        await body.evaluate(el=>el.scrollTop=el.scrollHeight);
        await checkDay(2,[...first,...second,...third]);
        if (mobile) await tap(page.locator('[data-mobile-filter]'));
        await tap(page.locator('[data-scope=day]'));
        if (mobile) {await tap(page.getByRole('button',{name:'关闭筛选'})); await page.waitForFunction(()=>!history.state?.uiMapFilter);}
        await checkDay(2,third);
      }
      console.log(engine.name(),width,name,touch?'swipe':mobile?'scrollBy':'wheel','PASS');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
(async()=>{
  for (const width of [320,1280,390]) await check(chromium,width);
  await check(webkit,390);
})().catch(e=>{console.error(e);process.exitCode=1;});
