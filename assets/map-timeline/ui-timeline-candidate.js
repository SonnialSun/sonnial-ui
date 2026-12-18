/* Presentation only. The host supplies dates, placeholders, event rendering, and map identifiers. */
function mountTimeline(root, {days = [], undated, emptyText, renderEvent, onDateChange, onEventSelect}) {
  const prefix = root.id;
  let selectedDay = days[0]?.id ?? null;
  let dateJump;
  const sections = new Map();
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

  function dateSection(group) {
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
    section.append(title);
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
  body.append(...days.map(dateSection));
  if (undated) body.append(dateSection(undated));
  if (!days.length && !undated) body.append(placeholder(emptyText));
  root.append(body);
  if (days.length) {
    body.classList.add('ui-date-list');
    dateJump = mountUiDateJump(strip, body, days.map(day => ({...day, section:sections.get(day.id)})), changeDay);
  }
  return {selectDay, selectEvent, get day() {return selectedDay;}, destroy() {dateJump?.destroy();}};
}
