const tripCardShowcase = document.querySelector('[data-trip-card-showcase]');
if (tripCardShowcase) {
  const picker = tripCardShowcase.querySelector('select');
  const grid = tripCardShowcase.querySelector('[data-trip-card-grid]');
  // The host supplies scheduled and recorded times. No dates are inferred by the card.
  const routes = {
    flight: {
      计划中: ['21:20', '07:05', '预计次日抵达'],
      进行中: ['21:32', '07:15', '已起飞，预计次日抵达'],
      已完成: ['21:32', '07:12', '已降落，次日抵达'],
    },
    transport: {
      计划中: ['09:00', '11:10', '预计行驶 2 小时 10 分'],
      进行中: ['09:05', '11:15', '已发车，正在前往东湾'],
      已完成: ['09:05', '11:13', '已到站，全程 2 小时 8 分'],
    },
  };
  const visits = {
    住宿: {计划中:'预计 15:00 入住', 进行中:'15:10 已入住', 已完成:'次日 10:30 离店', 待安排:'入住日期待定'},
    景点: {计划中:'计划 09:00 入园', 进行中:'09:05 已入园', 已完成:'11:20 已离园', 待安排:'游览时间待定'},
    主要地点: {计划中:'预计 13:00 抵达', 进行中:'13:05 已抵达', 已完成:'17:00 已离开', 待安排:'到访日期待定'},
  };

  function preview(example, state) {
    if (example.family === 'media') {
      return hostTripCard(example, state, {subtitle: null, detail: visits[example.category][state]});
    }
    if (state === '待安排') {
      return hostTripCard(example, state, {
        departure: {name: example.departure.name}, arrival: {name: example.arrival.name},
        operator: undefined, number: undefined, detail: '班次与时刻待定',
      });
    }
    const [start, end, detail] = routes[example.family][state];
    return hostTripCard(example, state, {
      departure: {...example.departure, time: start},
      arrival: {...example.arrival, time: end},
      detail,
    });
  }

  function renderTripCardShowcase() {
    grid.replaceChildren(...tripCardExamples.map(example => createTripCard(preview(example, picker.value)).element));
  }
  picker.addEventListener('change', renderTripCardShowcase);
  renderTripCardShowcase();
}
