const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const baseURL = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({baseURL,viewport:{width:1280,height:844}});
    page.setDefaultTimeout(4500);
    await page.goto('preview-mobile.html');
    const frame = page.frames()[1];
    for (const browserBack of [false,true]) {
      await frame.getByRole('link',{name:'卡片',exact:true}).click();
      await frame.waitForURL('**/cards.html');
      assert.equal(await frame.locator('.catalog-primary').isVisible(),false);
      const historyLength = await frame.evaluate(()=>history.length);
      await frame.locator('.ui-section-jump label').nth(1).click();
      await frame.locator('.ui-section-jump label').nth(2).click();
      await frame.waitForURL('**/cards.html#trip-cards');
      assert.equal(await frame.evaluate(()=>history.length),historyLength);
      await frame.locator('#cards').evaluate(el=>el.scrollIntoView());
      await frame.waitForFunction(()=>document.querySelector('.ui-section-jump :checked').value==='cards');
      if (browserBack) await page.evaluate(() => history.back());
      else await frame.getByRole('link',{name:'返回组件标准'}).click();
      await frame.waitForURL('**/menu.html?group=components');
      assert(await frame.locator('.catalog-primary').isVisible());
      console.log(engine.name(),'preview scroll sync +',browserBack?'history':'arrow','OK');
    }
  } finally { await browser.close(); }
}
(async()=>{await verify(chromium); await verify(webkit);})();
