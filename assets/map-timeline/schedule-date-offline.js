// UI-03 d26494e / 0e37e8d. Removed only the ES module export for offline file loading.
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

function time(value) {
  const element = document.createElement('time');
  element.dateTime = value;
  element.textContent = value;
  return element;
}

function label(text) {
  const element = document.createElement('span');
  element.className = 'ui-label';
  element.textContent = text;
  return element;
}

function addTerm(list, name, ...value) {
  const term = document.createElement('dt');
  term.textContent = name;
  const description = document.createElement('dd');
  description.append(...value);
  list.append(term, description);
}

function createScheduleDate({ date, status, evidence, evidenceText } = {}) {
  const list = document.createElement('dl');
  list.className = 'ui-definition';

  if (date?.kind === 'exact' && isDate(date.value)) {
    addTerm(list, '日期', time(date.value));
  } else if (date?.kind === 'window' && isDate(date.start) && isDate(date.end) && date.start <= date.end) {
    addTerm(list, '时间范围', time(date.start), ' 至 ', time(date.end));
  } else if (date?.kind === 'pending') {
    addTerm(list, '日期', label('待安排'));
  } else {
    addTerm(list, '日期', '未知');
  }

  if (status === 'cancelled') addTerm(list, '状态', label('已取消'));
  if (evidence === 'missing' && typeof evidenceText === 'string' && evidenceText.trim()) {
    addTerm(list, '核实状态', label(evidenceText.trim()));
  }
  return list;
}
