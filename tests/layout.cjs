const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function verifyLayout() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const base = process.env.UI_TEST_URL || 'http://127.0.0.1:8000/';
    for (const width of [800, 1280, 1440, 1920, 2560]) {
      await page.setViewportSize({width, height: 820});
      await page.goto(base);
      const desktop = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const shell = rect('.ui-page-shell');
        const content = rect('.ui-page-content');
        return {
          shellWidth: shell.width,
          shellLeft: shell.left,
          rail: rect('.catalog-primary').width,
          bounds: [rect('.catalog-primary').left, rect('.catalog-primary').top,
            innerHeight - rect('.catalog-primary').bottom,
            rect('.ui-page-sidebar').left - rect('.catalog-primary').right],
          radius: getComputedStyle(document.querySelector('.catalog-primary')).borderRadius,
          sidebar: rect('.ui-page-sidebar').width,
          content: content.width,
          gutter: content.left - rect('.ui-page-sidebar').right,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      const shellWidth = Math.min(width, 1920);
      assert.equal(desktop.shellWidth, shellWidth, `页面框架宽度 @ ${width}px`);
      assert.equal(desktop.shellLeft, 0, `框架起点 @ ${width}px`);
      assert.deepEqual(desktop.bounds,[16,16,16,12]);
      assert.equal(desktop.radius,'20px');
      assert.equal(desktop.rail, 60, '一级导航宽度');
      assert.equal(desktop.sidebar, 192, `侧栏宽度 @ ${width}px`);
      assert.equal(desktop.gutter, 0, `列间距 @ ${width}px`);
      assert.equal(desktop.content, shellWidth - 24 - 16 - 60 - 12 - 192, `右侧内容宽度 @ ${width}px`);
      assert.equal(desktop.overflow, false, `页面横向溢出 @ ${width}px`);
    }
    for (const [width, defaultColumns] of [[320, 1], [390, 1], [600, 1], [799, 1],
      [800, 3], [1024, 3], [1100, 3], [1280, 3], [1920, 3]]) {
      await page.setViewportSize({width, height: 820});
      await page.goto(new URL('cards.html', base).href);
      const grids = await page.locator('main .ui-card-grid').evaluateAll(grids => grids.map(grid => {
        const style = getComputedStyle(grid);
        const items = [...grid.children].filter(item => item.getBoundingClientRect().width > 0);
        const rect = element => element.getBoundingClientRect();
        const firstRow = items.filter(item => rect(item).top === rect(items[0]).top);
        return {
          columns: style.gridTemplateColumns.split(' ').length,
          firstRow: firstRow.length,
          items: items.length,
          gap: style.columnGap,
          overflow: grid.scrollWidth > grid.clientWidth,
          layout: grid.hasAttribute('data-trip-card-grid') ? 'trip' : grid.classList.contains('ui-card-cover-grid--waterfall') ? 'waterfall' :
            grid.querySelector('[data-stack-demo]') ? 'stack' : 'default',
        };
      }));
      assert.equal(grids.length, 10, '所有卡片集合使用公共网格');
      assert.equal(grids.filter(grid => grid.layout === 'waterfall').length, 1);
      assert.equal(grids.filter(grid => grid.layout === 'stack').length, 1);
      for (const grid of grids) {
        const columns = {trip: width < 900 ? 1 : width < 1200 ? 2 : 3, default: defaultColumns, waterfall: width < 800 ? 2 : defaultColumns, stack: 1};
        const expectedColumns = columns[grid.layout];
        assert.equal(grid.columns, expectedColumns, '卡片网格列数 @ ' + width + 'px');
        assert.equal(grid.firstRow, Math.min(expectedColumns, grid.items), '同一行卡片数量 @ ' + width + 'px');
        assert.equal(grid.gap, '12px');
        assert.equal(grid.overflow, false, '卡片网格横向溢出 @ ' + width + 'px');
      }
    }
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({width, height: 820});
      await page.goto(new URL('index.html',base).href);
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

      await page.goto(new URL('layout.html', base).href);
      const headings = await page.locator('.hierarchy-body > .ui-section > .ui-section-title').evaluateAll(rows =>
        rows.map(row => {
          const title = row.querySelector('.ui-section-title') || row;
          const action = row.querySelector('.ui-button');
          const bounds = row.getBoundingClientRect();
          const titleBounds = title.getBoundingClientRect();
          const actionBounds = action?.getBoundingClientRect();
          return {
            titleToRule: bounds.bottom - parseFloat(getComputedStyle(row).borderBottomWidth) -
              (action ? titleBounds.bottom : titleBounds.top + parseFloat(getComputedStyle(title).lineHeight)),
            titleToTop: titleBounds.top - bounds.top,
            ruleToContent: row.nextElementSibling.getBoundingClientRect().top - bounds.bottom,
            actionHeight: actionBounds?.height ?? null,
          };
        })
      );
      assert.deepEqual(headings, [
        {titleToRule: 8, titleToTop: 0, ruleToContent: 12, actionHeight: null},
        {titleToRule: 8, titleToTop: 0, ruleToContent: 12, actionHeight: 24},
      ], `一级标题分隔线与「查看全部」热区 @ ${width}px`);
      await page.goto(new URL('structure.html', base).href);
      const panel = page.locator('.ui-panel-toggle[aria-controls=card-filter-fields]');
      const panelGeometry = () => page.locator('[aria-labelledby=panels] .ui-panel > .ui-panel-header').evaluateAll(headers => {
        const rect = element => element.getBoundingClientRect();
        return headers.map(header => {
          const title = rect(header.querySelector('.ui-panel-title'));
          const box = rect(header.parentElement);
          const body = header.nextElementSibling;
          return [title.left - box.left, title.top - box.top, title.height,
            body.hidden ? box.height : rect(body).top - rect(header).bottom];
        });
      });
      assert.deepEqual(await panelGeometry(), [[25, 17, 28, 12], [25, 17, 28, 12]],
        `面板标题对齐和正文间距 @ ${width}px`);
      const panelRegions = await page.locator('section[aria-labelledby=panel-regions]').evaluate(section => ({
        headings: [...section.querySelectorAll('.ui-panel-body .ui-subsection-title')].map(heading => heading.textContent),
        regions: [...section.querySelectorAll('.ui-panel-region')].map(region => {
          const style = getComputedStyle(region);
          return [style.backgroundColor, style.padding, style.borderRadius, style.boxShadow];
        }),
        canvas: getComputedStyle(document.body).backgroundColor,
      }));
      assert.deepEqual(panelRegions.headings, ['已归档', '待核对']);
      assert.deepEqual(panelRegions.regions, Array.from({length: 2}, () => [panelRegions.canvas, '12px', '8px', 'none']),
        '浅灰区域复用画布灰和标准留白');
      assert.equal(await page.getByText('组件登记', {exact: true}).count(), 0);
      assert.equal(await page.locator('.ui-page-menu a:not(.ui-menu-item)').count(), 0);
      const filter = page.locator('.ui-filter-option').filter({hasText: '待核对'}).first();
      const surface = filter.locator('span');
      const rest = await surface.evaluate(element => getComputedStyle(element).backgroundColor);
      assert.equal(rest, 'rgba(0, 0, 0, 0)');
      await filter.hover();
      assert.equal(await surface.evaluate(element => getComputedStyle(element).backgroundColor), 'rgb(255, 255, 255)');
      await filter.click();
      await page.mouse.move(0, 0);
      assert.equal(await surface.evaluate(element => getComputedStyle(element).color), 'rgb(255, 255, 255)');
      await panel.press('Enter');
      assert.equal(await page.locator('#card-filter-fields').isHidden(), true);
      assert.equal(await panel.getAttribute('aria-expanded'), 'false');
      assert.deepEqual(await panelGeometry(), [[25, 17, 28, 12], [25, 17, 28, 62]],
        `面板收起高度和标题位置 @ ${width}px`);
      await page.goto(new URL('structure.html#dialogs', base).href);
      await page.waitForURL(new URL('dialogs.html#dialogs', base).href);
      const dialogSpacing = locator => locator.evaluate(dialog => {
        const header = dialog.querySelector('.ui-dialog-header');
        const title = header.querySelector('.ui-dialog-title, .ui-panel-title');
        const body = dialog.querySelector('.ui-dialog-body');
        const actions = dialog.querySelector('.ui-dialog-actions');
        const rect = element => element.getBoundingClientRect();
        const topEdge = rect(dialog).top + dialog.clientTop;
        const bottomEdge = rect(dialog).bottom - parseFloat(getComputedStyle(dialog).borderBottomWidth);
        return {
          titleInset: rect(title).top - topEdge,
          titleToBody: rect(body).top - rect(title).bottom,
          actionGap: actions ? rect(actions.firstElementChild).top - rect(body).bottom : null,
          bottomInset: actions ? bottomEdge - rect(actions.firstElementChild).bottom :
            parseFloat(getComputedStyle(body).paddingBottom),
          rules: [getComputedStyle(header).borderBottomWidth,
            actions ? getComputedStyle(actions).borderTopWidth : null],
        };
      });
      const archiveTrigger = page.getByRole('button', {name: '归档示例记录'});
      const archiveDialog = page.locator('#archive-dialog');
      await archiveTrigger.click();
      assert.equal(await archiveDialog.evaluate(dialog => dialog.matches(':modal')), true);
      assert.deepEqual(await dialogSpacing(archiveDialog),
        {titleInset: 16, titleToBody: 12, actionGap: 12, bottomInset: 16, rules: ['0px', '0px']},
        '确认对话框以标准留白分隔标题、正文和按钮');
      await archiveDialog.getByRole('button', {name: '取消'}).click();
      assert.equal(await archiveDialog.isHidden(), true);
      assert.equal(await archiveTrigger.evaluate(button => document.activeElement === button), true);
      assert.equal(await page.locator('#archive-dialog-status').textContent(), '示例记录尚未归档。');
      await archiveTrigger.click();
      await archiveDialog.getByRole('button', {name: '确认归档'}).click();
      await page.getByText('示例记录已归档。', {exact: true}).waitFor();

      const dialogTrigger = page.getByRole('button', {name: '打开设置示例'});
      const dialog = page.locator('#demo-dialog');
      await dialogTrigger.click();
      const box = await dialog.boundingBox();
      assert.ok(box, '对话框可以打开');
      assert.deepEqual(await dialogSpacing(dialog),
        {titleInset: 16, titleToBody: 12, actionGap: null, bottomInset: 16, rules: ['0px', null]},
        '带关闭按钮的对话框使用相同的标题留白');
      assert.ok(width >= 800 ? Math.abs(width - box.x - box.width - 16) < 1 :
        Math.abs(box.x + box.width / 2 - width / 2) < 1, '响应式对话框定位');
      await page.keyboard.press('Escape');
      assert.equal(await dialog.isHidden(), true, '对话框可以关闭');

      await page.goto(new URL('structure.html#menu-items', base).href);
      await page.waitForURL(new URL('navigation.html#menu-items', base).href);
      assert.equal(await page.locator('.ui-menu-count-number').count(), 3);
      const tab = page.getByRole('tab', {name: '历史'});
      await tab.click();
      assert.equal(await tab.getAttribute('aria-selected'), 'true');
      assert.equal(await page.getByRole('tabpanel', {name: '历史'}).isVisible(), true);
      const currentPage = page.locator('.ui-page-menu [aria-current="page"]');
      assert.equal(await currentPage.textContent(), '导航');
      if (width < 800) {
        await page.getByRole('link', {name:'返回组件标准'}).click();
        await page.getByRole('navigation', {name: '组件库导航'}).getByRole('link', {name: '卡片'}).click();
        await page.waitForURL(new URL('cards.html', base).href);
      } else {
        await page.getByRole('navigation', {name: '组件库导航'}).getByRole('link', {name: '卡片'}).click();
        await page.waitForURL(new URL('cards.html', base).href);
      }
      assert.deepEqual(await page.locator('main .ui-section > h2').allTextContents(),
        ['基础卡片', '图片卡片', '行程卡片', '堆叠与翻页']);
      const route = page.locator('#demo-flight-route');
      const returnRoute = page.locator('#demo-return-route');
      assert.equal(await route.isHidden(), true);
      assert.equal(await returnRoute.isHidden(), true);
      await page.getByRole('button', {name: '查看航段'}).first().click();
      assert.equal(await route.evaluate(popover => popover.matches(':popover-open')), true);
      assert.equal(await returnRoute.isHidden(), true);
      await page.keyboard.press('Escape');
      assert.equal(await route.isHidden(), true);
      const previews = await page.evaluate(() => {
        const near = (a, b) => Math.abs(a - b) < 0.1;
        const rect = element => element.getBoundingClientRect();
        const compact = [...document.querySelectorAll('.ui-card--compact-media')].map(card => {
          const image = rect(card.querySelector('img'));
          const text = rect(card.querySelector('.ui-card-body'));
          return near(image.width, image.height) && near(image.height, text.height);
        });
        const cover = [...document.querySelectorAll('.ui-card--cover')].map(card => {
          const image = rect(card.querySelector('img'));
          const caption = rect(card.querySelector('.ui-card-cover-caption'));
          const bounds = rect(card);
          const layout = getComputedStyle(card);
          const standard = getComputedStyle(document.querySelector('.ui-card--compact-media'));
          return card.querySelector('img').naturalWidth > 0 && near(image.width, bounds.width) && near(image.height, bounds.height) &&
            getComputedStyle(card.querySelector('img')).objectFit === 'cover' &&
            caption.bottom < image.bottom && caption.top > image.top &&
            caption.width < image.width && Math.abs(image.height * 3 - image.width * 4) < 0.2 &&
            layout.borderTopWidth === '0px' && layout.boxShadow === standard.boxShadow;
        });
        return {compact, cover};
      });
      assert.deepEqual(previews, {compact: [true, true, true], cover: [true, true, true, true, true, true]}, `图片卡片变体 @ ${width}px`);
      const card = page.locator('[data-card-selection]');
      const geometry = await page.evaluate(() => {
        const rect = element => element.getBoundingClientRect();
        const widthIsWide = cardBox => cardBox.width >= 442;
        const title = document.querySelector('#selected-card-title');
        const subtitle = title.nextElementSibling;
        const copy = document.querySelector('#selected-card-copy');
        const selection = getComputedStyle(title.closest('.ui-card'));
        return {
          type: [title, subtitle, copy].map(element => getComputedStyle(element).fontSize),
          gaps: [rect(subtitle).top - rect(title).bottom, rect(copy).top - rect(subtitle).bottom],
          border: [selection.borderTopWidth, selection.borderTopColor, selection.color],
          selectedBackground: selection.backgroundColor,
          mediaCards: [...document.querySelectorAll('.ui-card--media:not([data-card-family])')].map(card => {
            const image = rect(card.querySelector('.ui-card-image'));
            const cardBox = rect(card);
            const footer = card.querySelector('.ui-card-footer');
            const border = Number.parseFloat(getComputedStyle(card).borderTopWidth);
            const detail = card.querySelector('.ui-card-details');
            const label = rect(card.querySelector('.ui-card-type'));
            const headingElement = card.querySelector('.ui-card-title');
            const heading = rect(headingElement);
            const description = card.querySelector('.ui-body-description');
            const firstAction = card.querySelector('.ui-card-locate');
            const glyph = firstAction.querySelector('.ui-icon');
            return [
              Math.abs(image.height - rect(card.querySelector('.ui-card-media-layout')).height) < 0.5 &&
                (!widthIsWide(cardBox) || Math.abs(image.width - image.height) < 0.5),
              getComputedStyle(card).backgroundColor !== 'rgb(255, 255, 255)',
              rect(description).top < rect(footer).top,
              Math.abs(rect(footer).left - rect(headingElement).left) < 0.2 &&
                rect(footer).left >= image.right,
              Math.abs(rect(detail).top + rect(detail).height / 2 - heading.top - heading.height / 2) < 0.2 &&
                label.left - image.left === 8 && image.bottom - label.bottom === 8,
              getComputedStyle(card.querySelector('.ui-card-locate')).columnGap,
              getComputedStyle(detail).columnGap,
              image.left - cardBox.left - border,
              image.top - cardBox.top - border,
              cardBox.bottom - image.bottom - border,
              cardBox.height,
              rect(footer).top - rect(description).bottom,
              rect(footer).height,
              cardBox.bottom - rect(footer).bottom - border,
              Math.abs(rect(glyph).left + (5 - 1.75 / 2) * 16 / 24 - heading.left) < 1,
              Math.abs(heading.left - rect(firstAction).left - 6) < 0.2,
              card.querySelector('.ui-card-locate').textContent.trim(),
            ];
          }),
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      assert.deepEqual(geometry.type, ['18px', '13px', '14px'], `卡片字号 @ ${width}px`);
      assert.deepEqual(geometry.gaps, [4, 4], `卡片间距 @ ${width}px`);
      assert.deepEqual(geometry.border, ['1px', geometry.border[2], geometry.border[2]], `选中边框 @ ${width}px`);
      assert.equal(geometry.selectedBackground, 'rgb(255, 255, 255)', `独立卡片选中背景 @ ${width}px`);
      assert.deepEqual(geometry.mediaCards, Array.from({length: 4}, () => [true, true, true, true, true, '4px', '4px', 12, 12, 12, 152, 8, 24, 12, true, true, '定位']),
        `图片卡片布局及图文按钮间距 @ ${width}px`);
      assert.equal(geometry.overflow, false, `卡片页横向溢出 @ ${width}px`);
      await card.press('Enter');
      assert.equal(await card.getAttribute('aria-pressed'), 'false');
      assert.notEqual(await card.evaluate(element => getComputedStyle(element).borderTopColor), geometry.border[1]);
    }
  } finally {
    await browser.close();
  }
}

verifyLayout().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
