const assert = require('node:assert/strict');
const {chromium} = require('playwright');
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({baseURL: process.env.UI_TEST_URL || 'http://127.0.0.1:8000/'});
    const options = page.getByRole('radiogroup', {name:'跳转到卡片分类'}).getByRole('radio');
    for (const width of [1280,390,320]) {
      await page.setViewportSize({width, height:820});
      await page.goto('cards.html');
      assert.equal(await options.count(),4);
      const ids = ['text-cards','cards','trip-cards','stacked-cards'];
      assert.deepEqual(await page.locator('.catalog-content > section').evaluateAll(nodes => nodes.map(n => n.id)),ids);
      for (const index of [1,2,3,0]) {
        await options.nth(index).click();
        await page.waitForURL('**/cards.html#'+ids[index],{timeout:3000});
        await page.waitForFunction(i => document.querySelectorAll('.ui-section-jump input')[i].checked, index,{timeout:2000});
        const layout = await page.locator('#'+ids[index]).evaluate(section => {
          const top = section.getBoundingClientRect().top;
          return [top - document.querySelector('.ui-section-jump').getBoundingClientRect().bottom,
            section.querySelector('.ui-section-content').getBoundingClientRect().top - section.querySelector('h2').getBoundingClientRect().bottom,
            document.documentElement.scrollWidth <= innerWidth];
        });
        console.log(width,ids[index],layout);
        assert.ok(layout[0] >= 0 && layout[0] < 48);
        assert.deepEqual(layout.slice(1),[12,true]);
      }
      await options.first().press('ArrowRight');
      await page.waitForURL('**/cards.html#cards',{timeout:3000});
      await page.goBack();
      await page.waitForFunction(() => document.querySelector('.ui-section-jump input').checked,null,{timeout:3000});
      await page.goto('cards.html#flight-cards');
      await page.waitForFunction(() => document.querySelector('.ui-section-jump input:checked').value === 'trip-cards',null,{timeout:3000});
      await page.locator('#side-cards').evaluate(el=>el.scrollIntoView());
      await page.waitForFunction(() => document.querySelector('.ui-section-jump input:checked').value === 'cards',null,{timeout:3000});
    }
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
