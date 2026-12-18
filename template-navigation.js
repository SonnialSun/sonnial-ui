// The template owns the whole viewport. Only small screens need a parent link.
(() => {
  const title = document.querySelector('main h1');
  const heading = title.parentElement;
  const breadcrumbs = heading.querySelector('.ui-breadcrumbs');
  const back = document.createElement('a');
  back.className = 'ui-button ui-icon-button ui-icon-button--bare';
  back.href = 'templates.html';
  back.setAttribute('aria-label', '返回页面模板');
  back.innerHTML = '<svg class="ui-icon" aria-hidden="true"><use href="icons.svg#arrow-left"/></svg>';
  const mobile = matchMedia('(width < 800px)');
  function sync() {
    heading.classList.toggle('ui-page-heading--with-back', mobile.matches);
    if (mobile.matches) {
      breadcrumbs?.remove();
      title.before(back);
    } else {
      back.remove();
      if (breadcrumbs) title.before(breadcrumbs);
    }
  }
  sync();
  mobile.addEventListener('change', sync);
  back.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const parent = new URL(back.href);
    const source = document.referrer && new URL(document.referrer);
    if (source && source.origin === parent.origin && source.pathname === parent.pathname && history.length > 1) {
      history.back();
    } else {
      location.replace(back.href);
    }
  });
})();
