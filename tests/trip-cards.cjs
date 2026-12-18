const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({baseURL:base});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const width of [1280,390,320,800]) {
      await page.setViewportSize({width,height:820});
      await page.goto('timeline.html#trip-event-cards');
      await page.waitForURL('**/cards.html#trip-event-cards');
      const section = page.locator('#trip-event-cards');
      const cards = section.locator('article');
      const gap = await section.evaluate(s => s.querySelector('.ui-section-content').getBoundingClientRect().top - s.querySelector('h2').getBoundingClientRect().bottom);
      assert.equal(gap, 12);
      const snapshots = [];
      for (const state of ['计划中','进行中','已完成','待安排']) {
        await section.locator('select').selectOption({label:state});
        const texts = await cards.allInnerTexts();
        assert.equal(texts.length,5);
        assert.ok(texts.every(t => t.includes(state)));
        snapshots.push(await cards.evaluateAll(list => list.map(card => {
          const copy = card.cloneNode(true);
          copy.querySelector('.ui-card-subtitle').remove();
          return copy.textContent;
        })));
        assert.equal(await section.locator('time').count(),state === '待安排' ? 0 : 4);
        assert.ok(await cards.evaluateAll(list => list.every(c => c.scrollWidth <= c.clientWidth)));
      }
      for (let i=0;i<5;i++) assert.equal(new Set(snapshots.map(row => row[i])).size,4);
      await section.locator('a[href="timeline.html"]').click();
      await page.waitForURL('**/timeline.html');
      assert.equal(await page.locator('[data-trip-card-showcase]').count(),0);
      assert.ok(await page.locator('#timeline-demo [data-card-family]').count());
      assert.equal(await page.locator('.ui-page-menu [aria-current]').innerText(),'时间轴');
      if (width < 800) await page.locator('.ui-page-menu-select').selectOption({label:'地图'});
      else await page.locator('.ui-page-menu a[href="maps.html"]').click();
      await page.waitForURL('**/maps.html');
      await page.goto('map-detail.html');
      const nav = page.locator('.map-page-nav');
      assert.ok(await nav.evaluate(n => n.clientWidth >= n.scrollWidth && n.clientHeight >= n.scrollHeight));
      await nav.getByRole('link',{name:'返回页面模板'}).click();
      await page.waitForURL('**/templates.html');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
