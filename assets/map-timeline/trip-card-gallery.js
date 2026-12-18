const tripCardShowcase = document.querySelector('[data-trip-card-showcase]');
if (tripCardShowcase) {
  const picker = tripCardShowcase.querySelector('select');
  const grid = tripCardShowcase.querySelector('[data-trip-card-grid]');
  // The host supplies scheduled and recorded times. No dates are inferred by the card.
  const routes = {
    flight: {
      计划中: ['21:20', '07:05'],
      进行中: ['21:32', '07:15'],
      已完成: ['21:32', '07:12'],
    },
    transport: {
      计划中: ['09:00', '11:10'],
      进行中: ['09:05', '11:15'],
      已完成: ['09:05', '11:13'],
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
        departure: {name: example.departure.name, code: example.departure.code},
        arrival: {name: example.arrival.name, code: example.arrival.code},
        operator: undefined, number: undefined, detail: '班次与时刻待定',
      });
    }
    const [start, end] = routes[example.family][state];
    if (example.family === 'transport') {
      return hostTripCard(example, state, {
        number: 'G81', subtitle: '2027-02-10',
        departure: {...example.departure, time: start},
        arrival: {...example.arrival, time: end},
        seat: {type: '一等座', carriage: '01 车', place: '02A 号'},
        fare: '¥ 268.50',
      });
    }
    return hostTripCard(example, state, {
      departure: {...example.departure, time: start},
      arrival: {...example.arrival, time: end},
    });
  }

  function renderTripCardShowcase() {
    const events = tripCardExamples.flatMap(example => flightEvents(preview(example, picker.value)));
    grid.replaceChildren(...events.map(event => createTripCard(event).element));
  }
  picker.addEventListener('change', renderTripCardShowcase);
  renderTripCardShowcase();
}
