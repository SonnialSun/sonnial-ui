/* Presentation only. The host supplies dates, placeholders, event rendering, and map identifiers. */
function mountTimeline(root, {days = [], undated, emptyText, renderEvent, onDateChange, onEventSelect}) {
  const prefix = root.id;
  let selectedDay = days[0]?.id ?? null;
  const controls = new Map();
  const sections = new Map();
  const events = new Map();
  const body = document.createElement('div');
  body.className = 'timeline-panel-body timeline-days';
  const strip = document.createElement('div');
  strip.className = 'timeline-date-strip';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', '选择时间轴日期');

  function revealControl(control) {
    const stripBox = strip.getBoundingClientRect();
    const box = control.getBoundingClientRect();
    if (box.left < stripBox.left + 4) strip.scrollLeft += box.left - stripBox.left - 4;
    if (box.right > stripBox.right - 4) strip.scrollLeft += box.right - stripBox.right + 4;
  }

  function selectEvent(id, notify = false) {
    for (const [key, item] of events) {
      item.row.toggleAttribute('data-selected', key === id);
      item.setSelected?.(key === id);
    }
    const chosen = events.get(id);
    if (notify && chosen) onEventSelect?.(chosen.event);
  }

  function selectDay(id, {move = true, notify = true} = {}) {
    if (!sections.has(id)) return;
    selectedDay = id;
    for (const [key, control] of controls) {
      control.tabIndex = key === id ? 0 : -1;
      control.setAttribute('aria-pressed', String(key === id));
    }
    const section = sections.get(id);
    if (move) {
      body.scrollTop += section.getBoundingClientRect().top - body.getBoundingClientRect().top - 4;
      const control = controls.get(id);
      if (control) revealControl(control);
    }
    selectEvent(null);
    if (notify) onDateChange?.(id);
  }

  function dayButton(day) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'ui-button';
    control.dataset.day = day.id;
    control.setAttribute('aria-controls', prefix + '-' + day.id);
    const time = document.createElement('time');
    time.dateTime = day.date;
    time.textContent = day.shortLabel;
    const note = document.createElement('span');
    note.className = 'timeline-date-meta';
    note.textContent = [day.dayLabel, day.edgeLabel].filter(Boolean).join(' · ');
    control.append(time);
    if (note.textContent) control.append(note);
    control.addEventListener('click', () => selectDay(day.id));
    controls.set(day.id, control);
    return control;
  }

  strip.addEventListener('keydown', event => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const buttons = [...controls.values()];
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    const next = {
      Home: 0, End: buttons.length - 1,
      ArrowLeft: Math.max(0,index-1), ArrowRight: Math.min(index+1,buttons.length-1)
    }[event.key];
    buttons.forEach((button, position) => { button.tabIndex = position === next ? 0 : -1; });
    buttons[next].focus({preventScroll: true});
    revealControl(buttons[next]);
  });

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
  strip.append(...days.map(dayButton));
  body.append(...days.map(dateSection));
  if (undated) body.append(dateSection(undated));
  if (!days.length && !undated) body.append(placeholder(emptyText));
  root.append(body);
  if (selectedDay) selectDay(selectedDay, {move:false, notify:false});
  return {selectDay, selectEvent, get day() {return selectedDay;}};
}
