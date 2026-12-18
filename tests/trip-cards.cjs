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
      const cards = section.locator('[data-trip-card-grid] article');
      const gap = await page.locator('#trip-cards').evaluate(s => s.querySelector('.ui-section-content').getBoundingClientRect().top - s.querySelector('h2').getBoundingClientRect().bottom);
      assert.equal(gap, 12);
      const snapshots = [];
      for (const state of ['计划中','进行中','已完成','待安排']) {
        await section.locator('select').selectOption({label:state});
        const texts = await cards.allInnerTexts();
        const pending = state === '待安排';
        assert.equal(texts.length, pending ? 5 : 6);
        const flights = section.locator('[data-card-family="flight"]');
        const train = section.locator('[data-card-family="transport"]');
        assert.equal(await flights.count(), pending ? 1 : 2);
        assert.ok(!texts.join('').includes('次日抵达'));
        assert.deepEqual(await train.locator('.ui-flight-card-endpoint strong').allTextContents(), ['西港南','东湾北']);
        if (!pending) {
          const places = section.locator('[data-trip-card-grid] .ui-flight-card-endpoint strong');
          assert.deepEqual(await places.allTextContents(), ['WST','EBA','西港南','东湾北']);
          const sizes = await places.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).fontSize));
          assert.equal(new Set(sizes).size, 1);
          if (width === 1280 || width === 390) assert.equal(sizes[0], '30px');
          const times = await section.locator('[data-trip-card-grid] time').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).fontSize));
          assert.deepEqual(times, Array(4).fill('18px'));
          assert.match(await train.innerText(), /G81[\s\S]*一等座 · 01 车 · 02A 号[\s\S]*268.50/);
          assert.deepEqual(await flights.locator('.ui-card-title').allTextContents(), ['航班出发','航班抵达']);
          assert.deepEqual(await flights.locator('.ui-flight-card-operator strong').allTextContents(), ['QA 208','QA 208']);
        }
        assert.ok(texts.every(t => t.includes(state)));
        const content = await cards.evaluateAll(list => list.map(card => {
          const copy = card.cloneNode(true);
          copy.querySelector('.ui-card-subtitle').remove();
          return copy.textContent;
        }));
        if (!pending) content.splice(0, 2, content[0] + content[1]);
        snapshots.push(content);
        assert.equal(await section.locator('[data-trip-card-grid] time').count(),state === '待安排' ? 0 : 4);
        assert.ok(await cards.evaluateAll(list => list.every(c => c.scrollWidth <= c.clientWidth)));
      }
      for (let i=0;i<5;i++) assert.equal(new Set(snapshots.map(row => row[i])).size,4);
      await section.locator('a[href="timeline.html"]').click();
      await page.waitForURL('**/timeline.html');
      assert.equal(await page.locator('[data-trip-card-showcase]').count(),0);
      assert.ok(await page.locator('#timeline-demo [data-card-family]').count());
      const timelineFlights = page.locator('#timeline-demo [data-card-family="flight"]');
      assert.deepEqual(await timelineFlights.locator('.trip-event-clock').allTextContents(), ['21:20','07:05']);
      await page.locator('#timeline-scene').selectOption('finished');
      assert.equal(await timelineFlights.count(),1);
      assert.deepEqual(await timelineFlights.locator('.ui-flight-card-endpoint strong').allTextContents(), ['WST','EBA']);
      assert.equal(await page.locator('.ui-page-menu [aria-current]').innerText(),'时间轴');
      if (width < 800) {
        await page.getByRole('link',{name:'返回组件标准'}).click();
        await page.getByRole('link',{name:'组合示例'}).click();
        await page.getByRole('link',{name:'地图',exact:true}).click();
      }
      else {
        await page.getByRole('link',{name:'组合示例'}).click();
        await page.locator('.ui-page-menu a[href="maps.html"]').click();
      }
      await page.waitForURL('**/maps.html');
      await page.goto('map-detail.html');
      if (width < 800) await page.getByRole('link',{name:'返回页面模板'}).click();
      else {
        const nav = page.getByRole('navigation',{name:'面包屑'});
        assert.ok(await nav.evaluate(n => n.clientWidth >= n.scrollWidth && n.clientHeight >= n.scrollHeight));
        await nav.getByRole('link',{name:'页面模板'}).click();
      }
      await page.waitForURL('**/templates.html');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
