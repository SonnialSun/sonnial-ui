const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function material(locator) {
  return locator.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      gradient: style.backgroundImage,
      border: style.borderTop,
      color: style.color,
      shadow: style.boxShadow,
    };
  });
}

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const base = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
    await page.goto(base);
    const samples = {};
    for (const state of ['default', 'hover', 'selected', 'selected-hover']) {
      samples[state] = await material(page.locator(`[data-material="${state}"]`));
    }
    await page.goto(new URL('components.html', base).href);
    const normal = page.getByRole('button', {name: '默认按钮', exact: true});
    const selected = page.locator('button[aria-pressed="true"]').filter({hasText: '选中按钮'});
    assert.deepEqual(await material(normal), samples.default);
    assert.deepEqual(await material(selected), samples.selected);
    await normal.hover();
    assert.deepEqual(await material(normal), samples.hover);
    await selected.hover();
    assert.deepEqual(await material(selected), samples['selected-hover']);
    assert.match(samples.default.shadow, /inset/);
    assert.doesNotMatch(samples.selected.shadow, /inset/);
    assert.doesNotMatch(samples['selected-hover'].shadow, /inset/);
    assert.equal(samples.hover.background, 'rgb(255, 255, 255)');
    assert.equal(samples.hover.border, samples.default.border);
    assert.notEqual(samples.hover.shadow, samples.default.shadow);
    assert.notEqual(samples['selected-hover'].shadow, samples.selected.shadow);

    for (const selector of ['.ui-button--text', '.ui-icon-button--bare']) {
      const button = page.locator(selector + ":visible").first();
      const before = await material(button);
      await button.hover();
      const after = await material(button);
      assert.equal(before.background, 'rgba(0, 0, 0, 0)');
      assert.equal(before.border.split(' ')[0], '0px');
      assert.equal(before.shadow, 'none');
      assert.notEqual(before.color, after.color);
      assert.deepEqual({...before, color: after.color, border: after.border}, after);
      assert.equal(after.border.split(' ')[0], '0px');
    }
    console.log('Button material and catalog previews match in all four states.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
