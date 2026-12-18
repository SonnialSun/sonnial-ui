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
    await page.waitForURL('**/map-timeline-detail.html');
    assert.equal(await page.locator('.catalog-shell, iframe').count(),0);
    await tap(dates.nth(1));
    const status = page.locator('[data-map-status]');
    assert.match(await status.textContent(),/2027-04-10 · 3 个地点/);
    await snap('linked');
    if (mobile) await tap(page.locator('[data-mobile-filter]'));
    await tap(page.locator('[data-scope=all]'));
    if (mobile) {await tap(page.getByRole('button',{name:'关闭筛选'})); await page.waitForFunction(()=>!history.state?.uiMapFilter);}
    await tap(page.locator('.ui-map-pin[aria-label$="东湾公园"]'));
    await page.waitForTimeout(350);
    assert(await dates.nth(2).isChecked());
    assert.equal(await page.locator('[data-event][data-selected]').getAttribute('data-event'),'7');
    assert.match(await status.textContent(),/东湾公园/);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),width,'independent / five states / linked dates / location OK');
  } finally {await browser.close();}
}
(async()=>{for(const w of [1280,390,320])await verify(chromium,w);await verify(webkit,390)})();
