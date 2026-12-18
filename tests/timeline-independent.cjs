const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const baseURL = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
async function verify(engine,width) {
  const browser=await engine.launch();
  try {
    const mobile=width<800;
    const page=await browser.newPage({baseURL,viewport:{width,height:844},isMobile:mobile,hasTouch:mobile});
    const errors=[], resources=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',r=>resources.push(r.url().split('/').pop()));
    page.setDefaultTimeout(5000);
    const snap=async name=>{
      if (process.env.UI_EVIDENCE) await page.screenshot({path:process.env.UI_EVIDENCE+'/UI12-'+engine.name()+'-'+width+'-'+name+'.png'});
    };
    await page.goto('timeline.html');
    assert.equal(await page.locator('aside .ui-menu-group-label').textContent(),'组件标准');
    const dates=page.locator('.ui-date-jump input');
    const days=page.locator('.timeline-day');
    const tap=el=>mobile?el.tap():el.click();
    await tap(dates.nth(1));
    await page.waitForTimeout(200);
    assert(await dates.nth(1).isChecked());
    await snap('timeline');
    await days.nth(2).evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.waitForFunction(()=>document.querySelectorAll('.ui-date-jump input')[2].checked);
    for(const kind of ['planning','active','finished','pending','empty']){
      await page.selectOption('#timeline-scene',kind);
      assert.equal(await dates.count(),({planning:4,active:9,finished:9,pending:0,empty:0})[kind]);
      assert.equal(await page.locator('#map-sample, [aria-label^="在地图定位"], .ui-map-pin').count(),0);
    }
    assert.deepEqual(resources.filter(src=>/trips-map|ui-map|timeline-map/.test(src)),[]);
    await page.goto('timeline-map.html');
    assert.equal(await page.locator('aside .ui-menu-group-label').textContent(),'页面模板');
    const markers=page.locator('.ui-map-pin:not([hidden])');
    for (const [i,expected] of [[0,['west-airport']],[1,['east-airport']],[2,['bay-park','north-lodging']]]){
      await tap(dates.nth(i));
      await page.waitForTimeout(200);
      assert.deepEqual(await markers.evaluateAll(els=>els.map(el=>el.dataset.place).sort()),expected);
      if(i===1){
        await page.locator('.timeline-demo-layout').evaluate(el=>el.scrollIntoView({block:'start'}));
        await snap('linked');
        if(mobile) {
          await page.locator('#map-sample').evaluate(el=>el.scrollIntoView({block:'center'}));
          await snap('map');
        }
      }
    }
    await tap(page.locator('[data-event=park-plan] [aria-label^="在地图定位"]'));
    assert.match(await page.locator('#map-link-status').textContent(),/海湾公园/);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),width,'independent / five states / linked dates / location OK');
  } finally {await browser.close();}
}
(async()=>{for(const w of [1280,390,320])await verify(chromium,w);await verify(webkit,390)})();
