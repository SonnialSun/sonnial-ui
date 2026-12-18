const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright');
const baseURL = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
const groups = {
  设计规范: ['基础样式','布局规范'],
  组件标准: ['按钮与表单','导航','面板','对话框','卡片','数据展示','状态与反馈','时间轴'],
  组合示例: ['筛选与设置','地图'],
  页面模板: ['全部模板','记录列表','地图详情','日语练习','日期切换与地图联动']
};

async function verify(engine, width) {
  const mobile = width < 800;
  const browser = await engine.launch();
  const id = engine.name() + '-' + width;
  try {
    const page = await browser.newPage({baseURL, viewport:{width,height:width===320 ? 640 : 844},isMobile:mobile,hasTouch:mobile});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.goto('./');
    const click = item => mobile ? item.tap() : item.click();
    const main = page.locator('.catalog-primary');
    const menu = page.locator(mobile ? '.catalog-directory .ui-menu-items' : 'aside .ui-page-menu');
    const back = page.locator('.catalog-back');
    if (mobile) await page.waitForURL('**/menu.html');
    const snap = async tag => {
      if (!process.env.UI_EVIDENCE) return;
      await page.waitForTimeout(260);
      await page.screenshot({path:process.env.UI_EVIDENCE+'/'+id+'-'+tag+'.png'});
    };
    let count = 0;
    for (const [name, pages] of Object.entries(groups)) {
      assert.deepEqual(await main.locator('a:not(.catalog-brand)').evaluateAll(items => items.map(a => a.getAttribute('aria-label'))), Object.keys(groups));
      const primary = main.getByRole('link',{name});
      const landing = await primary.evaluate(a => a.href);
      if (page.url()!==landing) await click(primary);
      await page.waitForURL(landing);
      await menu.waitFor();
      assert.deepEqual(await menu.locator('a').allTextContents(),pages);
      const rail = await main.boundingBox();
      assert(mobile ? rail.y > 0.75 * page.viewportSize().height : rail.x === 16);
      if (mobile) {
        assert.equal(await page.locator('h1').innerText(),name);
        assert(await page.locator('.catalog-brand').isVisible());
        assert.equal(await menu.locator('a svg').count(),pages.length);
        await snap(name+'目录');
      }
      for (const [i, title] of pages.entries()) {
        if (mobile || i) {
          const target = menu.getByRole('link',{name:title,exact:true});
          const url = await target.evaluate(a=>a.href);
          await click(target);
          await page.waitForURL(url);
        }
        await page.waitForLoadState();
        assert.deepEqual(await main.locator('[aria-current]').evaluateAll(items => items.map(a => a.getAttribute('aria-label'))),[name]);
        assert.deepEqual(await page.locator('aside .ui-page-menu [aria-current]').allTextContents(),[title]);
        assert.equal(await page.locator('.ui-page-menu-select').count(),0);
        assert.equal(await main.isVisible(),!mobile);
        assert.equal(await back.isVisible(),mobile);
        assert.equal(await page.locator('main h1').innerText(),title);
        assert.equal(await main.locator('a:not(.catalog-brand) svg').count(),4);
        assert.deepEqual(await main.locator('a:not(.catalog-brand)').allTextContents(),['','','','']);
        assert.equal(await page.locator('aside .ui-menu-group-label').textContent(),name);

        const brand = await page.locator('.catalog-brand').boundingBox();
        const heading = await page.locator('main h1').boundingBox();
        const subtitle = await page.locator('main h1 + .ui-page-subtitle').boundingBox();
        assert(subtitle.height>0 && subtitle.y>=heading.y+heading.height-1);
        if (mobile) {
          const box = await back.boundingBox();
          assert(box.width>=44 && box.height>=44 && box.x+box.width<=heading.x);
          assert.equal(brand,null);
          assert.equal(await back.getAttribute('aria-label'),'返回'+name);
          if (title==='卡片') await snap('卡片入口');
        } else {
          assert(brand.x+brand.width<=76 && brand.y < (await primary.boundingBox()).y);
          assert.equal((await main.locator('.catalog-brand svg').boundingBox()).width,24);
          assert.equal((await main.locator('.catalog-brand').textContent()).trim(),'');
          assert((await page.locator('aside .ui-menu-group-label').boundingBox()).y < (await menu.boundingBox()).y);
        }
        if (name==='页面模板' && i && title!=='日期切换与地图联动') {
          await page.frameLocator('main iframe').locator('body').waitFor();
          assert.equal(page.frames()[1].url(),await page.locator('main header a[target=_blank]').evaluate(a=>a.href));
        }
        const cards = page.locator('.ui-section-jump input');
        const n = await cards.count();
        if (title !== '时间轴' && !(name==='页面模板' && i)) assert(n>=2);
        for (let j=1;j<=n;j++) {
          const card = cards.nth(j%n);
          const value = await card.inputValue();
          await click(card.locator('..'));
          await page.waitForURL('**#' + value);
          // WebKit may update the fragment before the scroll has settled.
          await page.waitForFunction(gap=>{
            const target = document.getElementById(location.hash.slice(1));
            const heading = target.matches('h2') ? target : target.querySelector('h2');
            const nav = document.querySelector('.ui-section-jump');
            return Math.abs(heading.getBoundingClientRect().top-nav.getBoundingClientRect().bottom-gap)<1.5;
          }, mobile ? 16 : 32, {timeout:2000});
          const result = await page.evaluate(() => {
            const rect = el=>el.getBoundingClientRect();
            const target = document.getElementById(location.hash.slice(1));
            const title = rect(target.matches('h2') ? target : target.querySelector('h2'));
            const nav = rect(document.querySelector('.ui-section-jump'));
            const selector = rect(document.querySelector('main h1 + .ui-page-subtitle'));
            return {selected:[...document.querySelectorAll('.ui-section-jump :checked')].map(e=>e.value),
              gap:Math.round(title.top-nav.bottom), below:innerWidth<800 ? nav.top>=selector.bottom : nav.left>=rect(document.querySelector('aside')).right,
              visible:title.top>=0 && nav.top>=0 && title.bottom < innerHeight};
          });
          assert(Math.abs(result.gap - (mobile ? 16 : 32)) <= 1, page.url()+" gap "+result.gap);
          assert.deepEqual(result.selected,[value]);
          assert(result.below && result.visible,id+' '+page.url()+' '+JSON.stringify(result));
          count++;
          if (!i && j===1) await snap(name);
          if (title==='卡片' && j===2) await snap('行程跳转');
        }
        if (title==='卡片'||title==='地图详情') await snap(title);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),title);
        if (mobile) {
          if (title==='卡片') await page.goBack();
          else await click(back);
          await page.waitForURL(landing);
          await menu.waitFor();
          assert.equal(await page.locator('h1').innerText(),name);
          assert(await main.isVisible());
          if (title==='卡片') await snap('返回组件标准');
        }
        assert.deepEqual(errors,[]);
      }
      console.log(id,name,pages.length,'pages OK');
    }
    assert.equal(count,40);
    if (mobile) {
      await page.goto('cards.html#trip-cards');
      await click(back);
      await page.waitForURL('**/menu.html?group=components');
      await page.setViewportSize({width,height:460});
      await page.evaluate(()=>scrollTo(0,110));
      const y = await page.evaluate(()=>scrollY);
      assert(y>0);
      await click(menu.getByRole('link',{name:'导航',exact:true}));
      await page.waitForURL('**/navigation.html');
      await click(page.locator('.ui-section-jump label').nth(2));
      await click(back);
      await page.waitForURL('**/menu.html?group=components');
      await page.waitForFunction(y=>Math.abs(scrollY-y)<2,y);
      console.log(id,'deep link and restored scroll',y);
      await page.setViewportSize({width,height:844});
    }
    await page.goto('templates.html?view=map-timeline-detail');
    await click(page.frameLocator('iframe').getByRole('link',{name:'页面模板'}));
    await page.waitForURL(new URL('templates.html',baseURL).href);
    assert.equal(await page.locator('iframe').count(),0);
    console.log(id,count,'jumps and template return OK');
  } finally { await browser.close(); }
}
(async()=>{
  for (const width of [390,1280,320]) await verify(chromium,width);
  await verify(webkit,390);
})();
