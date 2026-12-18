/* Presentation only. The host supplies dates, placeholders, event rendering, and map identifiers. */
function mountTimeline(root, {days = [], undated, emptyText, renderEvent, onDateChange, onEventSelect}) {
  const prefix = root.id;
  let selectedDay = days[0]?.id ?? null;
  let dateJump;
  const sections = new Map();
  const chineseDigits = '零一二三四五六七八九';
  function ordinal(number) {
    if (number < 10) return chineseDigits[number];
    if (number < 100) return (number < 20 ? '' : chineseDigits[Math.floor(number/10)]) + '十' + (number % 10 ? chineseDigits[number % 10] : '');
    return String(number);
  }
  const events = new Map();
  const body = document.createElement('div');
  body.className = 'timeline-panel-body timeline-days';
  const strip = document.createElement('div');
  strip.className = 'timeline-date-strip';
  strip.setAttribute('aria-label', '选择时间轴日期');

  function selectEvent(id, notify = false) {
    for (const [key, item] of events) {
      item.row.toggleAttribute('data-selected', key === id);
      item.setSelected?.(key === id);
    }
    const chosen = events.get(id);
    if (notify && chosen) onEventSelect?.(chosen.event);
  }

  function changeDay(id, notify = true) {
    selectedDay = id;
    selectEvent(null);
    if (notify) onDateChange?.(id);
  }

  function selectDay(id, {move = true, notify = true} = {}) {
    const index = days.findIndex(day => day.id === id);
    if (index < 0) return;
    dateJump.select(index, {move, notify:false});
    changeDay(id, notify);
  }

  function placeholder(text) {
    const p = document.createElement('p');
    p.className = 'ui-body-description timeline-placeholder';
    p.textContent = text;
    return p;
  }

  function clockText(group) {
    const valid = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
    const eventClocks = group.events.map(event=>[event.time,event.startTime,event.endTime].filter(valid));
    const known = eventClocks.flat().sort();
    const start = valid(group.startTime) ? group.startTime : known[0];
    const end = valid(group.endTime) ? group.endTime : known.at(-1);
    if (!start || !end) return group.timePlaceholder || '时间未定';
    // A partial or single timestamp must not imply a complete itinerary window.
    const partial = !(valid(group.startTime) && valid(group.endTime)) && eventClocks.some(clocks=>!clocks.length);
    if (start === end) return (partial ? '已知时间 ' : '') + start + '（单个时间点）';
    return (partial ? '已知时间 ' : '') + start + ' – ' + end;
  }

  function dateSection(group, index) {
    const section = document.createElement('section');
    section.className = 'timeline-day';
    section.id = prefix + '-' + group.id;
    section.setAttribute('aria-labelledby', section.id + '-heading');
    const title = document.createElement('h3');
    title.id = section.id + '-heading';
    title.className = 'timeline-day-heading';
    if (group.date) {
      const time = document.createElement('time');
      time.dateTime = group.date;
      time.textContent = group.date;
      title.append(time);
      if (group.title) title.append(' · '+group.title);
    } else title.textContent = group.title;
    if (group.date) {
      section.dataset.dated = '';
      title.append(' · 第' + ordinal(index+1) + '天');
      const header = document.createElement('header');
      header.className = 'timeline-day-header';
      const dayNode = document.createElement('span');
      dayNode.className = 'timeline-day-node';
      dayNode.setAttribute('aria-hidden','true');
      const range = document.createElement('p');
      range.className = 'ui-body-description timeline-day-range';
      range.textContent = clockText(group);
      header.append(dayNode, title, range);
      section.append(header);
    } else section.append(title);
    if (!group.date && group.dateStatus) section.append(createScheduleDate(group.dateStatus));
    sections.set(group.id, section);

    if (!group.events.length) {
      section.append(placeholder(group.placeholder));
      return section;
    }
    const list = document.createElement('ol');
    list.className = 'timeline-events';
    for (const item of group.events) {
      const row = document.createElement('li');
      row.className = 'timeline-event';
      row.dataset.event = item.id;
      const clock = document.createElement(item.time ? 'time' : 'span');
      clock.className = 'timeline-event-time';
      if (item.time) {
        clock.dateTime = group.date ? group.date + 'T' + item.time : item.time;
        clock.textContent = item.time;
      }
      const dot = document.createElement('span');
      dot.className = 'timeline-event-node';
      dot.setAttribute('aria-hidden', 'true');
      const slot = document.createElement('div');
      slot.className = 'timeline-event-body';
      const rendered = renderEvent(item, {select: () => selectEvent(item.id, true)});
      slot.append(rendered.element || rendered);
      events.set(item.id, {event:item, row, setSelected:rendered.setSelected});
      row.append(clock, dot, slot);
      list.append(row);
    }
    section.append(list);
    return section;
  }

  if (days.length) root.append(strip);
  const rail = document.createElement('span');
  rail.className = 'timeline-rail';
  rail.setAttribute('aria-hidden','true');
  body.append(rail, ...days.map(dateSection));
  if (undated) body.append(dateSection(undated));
  if (!days.length && !undated) body.append(placeholder(emptyText));
  root.append(body);
  // Connect the day headings and dated events on the same continuous rail,
  // including dates without events. Undated events remain separate.
  function updateRail() {
    if (!body.isConnected) return;
    const dated = [...body.querySelectorAll('[data-dated] :is(.timeline-day-node, .timeline-event-node)')];
    const nodes = dated.length ? dated : [...body.querySelectorAll('.timeline-event-node')];
    rail.hidden = nodes.length < 2;
    if (nodes.length < 2) return;
    const bodyRect = body.getBoundingClientRect();
    function center(node) {
      const box = node.getBoundingClientRect();
      const dot = getComputedStyle(node,'::before');
      return {x:box.left + parseFloat(dot.left) + parseFloat(dot.width)/2 - bodyRect.left - body.clientLeft,
        y:box.top + parseFloat(dot.top) + parseFloat(dot.height)/2 - bodyRect.top - body.clientTop + body.scrollTop};
    }
    const first = center(nodes[0]), last = center(nodes.at(-1));
    rail.style.left = first.x + 'px';
    rail.style.top = first.y + 'px';
    rail.style.height = Math.max(0,last.y-first.y) + 'px';
  }
  const railObserver = new ResizeObserver(updateRail);
  railObserver.observe(body);
  for (const section of sections.values()) railObserver.observe(section);
  updateRail();
  if (days.length) {
    body.classList.add('ui-date-list');
    dateJump = mountUiDateJump(strip, body, days.map(day => ({...day, section:sections.get(day.id)})), changeDay);
  }
  return {selectDay, selectEvent, get day() {return selectedDay;}, destroy() {dateJump?.destroy(); railObserver.disconnect();}};
}
