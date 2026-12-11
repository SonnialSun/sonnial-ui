const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function verifyLayout() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const base = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({width, height: 820});
      await page.goto(base);
      const layout = await page.locator('#colors').evaluate(title => {
        const section = title.closest('section');
        const rect = element => element.getBoundingClientRect();
        const groups = [...section.querySelectorAll('.ui-subsection')];
        return {
          titleToContent: rect(section.querySelector('.ui-section-content')).top - rect(title).bottom,
          sectionGaps: groups.slice(1).map((group, index) => rect(group).top - rect(groups[index]).bottom),
          firstGaps: groups.map(group => rect(group.querySelector('.ui-subsection-content').firstElementChild).top - rect(group.querySelector('h3')).bottom),
          descriptionGap: groups.map(group => {
            const description = group.querySelector('.ui-body-description');
            return description ? rect(description.nextElementSibling).top - rect(description).bottom : null;
          }),
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      assert.equal(layout.titleToContent, 12, `一级标题间距 @ ${width}px`);
      assert.deepEqual(layout.sectionGaps, [24, 24], `二级组间距 @ ${width}px`);
      assert.deepEqual(layout.firstGaps, [8, 8, 8], `二级标题到说明或内容 @ ${width}px`);
      assert.deepEqual(layout.descriptionGap, [null, 8, null], `说明到内容 @ ${width}px`);
      assert.equal(layout.overflow, false, `页面横向溢出 @ ${width}px`);
    }
  } finally {
    await browser.close();
  }
}

verifyLayout().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
