const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright');
const baseURL = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
const pages = {
  index: ['颜色','排版','材质','图标'],
  layout: ['结构','层级','容器','场景'],
  components: ['按钮','输入','选择','滑块'],
  navigation: ['路径','菜单','跳转','视图'],
  maps: ['场景','工具','标记','路线'],
  cards: ['基础','图片','行程','堆叠'],
};

async function check(engine, width) {
  const mobile = width < 800;
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({baseURL, viewport:{width, height: mobile ? 740 : 820}, hasTouch:mobile, isMobile:mobile});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const [name, labels] of Object.entries(pages)) {
      await page.goto(name + '.html');
      const group = page.locator('.ui-section-jump');
      assert.deepEqual(await group.locator('.ui-choice span').allTextContents(), labels);
      const ids = await group.locator('input').evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-controls')));
      for (const index of [1, 2, 3, 0]) {
        const option = group.getByRole('radio').nth(index);
        if (mobile) await option.tap();
        else await option.click();
        await page.waitForURL('**/'+name+'.html#'+ids[index], {timeout:3000});
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const result = await group.evaluate(nav => {
          const current = nav.querySelector(':checked');
          const target = document.getElementById(location.hash.slice(1));
          const title = target.matches('h2') ? target : target.querySelector('h2');
          const section = title.closest('section');
          return {
            selected: current.value, height: nav.offsetHeight,
            gap: Math.round(title.getBoundingClientRect().top - nav.getBoundingClientRect().bottom),
            content: Math.round(section.querySelector('.ui-section-content').getBoundingClientRect().top - title.getBoundingClientRect().bottom),
            overflow: document.documentElement.scrollWidth > innerWidth,
          };
        });
        const context = JSON.stringify({name,width,index,result});
        assert.equal(result.selected, ids[index], context);
        assert.ok(Math.abs(result.gap - (mobile ? 16 : 32)) <= 1, context);
        assert.equal(result.content,12,context);
        assert.equal(result.height,44,context);
        assert.equal(result.overflow,false,context);
      }
      for (const [action, index] of [['goBack', 3], ['goForward', 0]]) {
        await page[action]();
        await page.waitForFunction(id => document.querySelector('.ui-section-jump :checked').value === id,
          ids[index], {timeout: 3000});
        const gap = await group.evaluate(nav =>
          document.getElementById(location.hash.slice(1)).getBoundingClientRect().top - nav.getBoundingClientRect().bottom);
        assert.ok(Math.abs(gap - (mobile ? 16 : 32)) <= 1.5, name + ' ' + action + ' ' + gap);
      }
      console.log(engine.name(),width,name,'OK');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}

(async () => {
  for (const width of [320,390,1280]) await check(chromium,width);
  await check(webkit,390);
})().catch(error => {console.error(error);process.exitCode=1;});
