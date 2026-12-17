const tripCardShowcase = document.querySelector('[data-trip-card-showcase]');
if (tripCardShowcase) {
  const picker = tripCardShowcase.querySelector('select');
  const grid = tripCardShowcase.querySelector('[data-trip-card-grid]');
  function renderTripCardShowcase() {
    const state = picker.value;
    grid.replaceChildren(...tripCardExamples.map(example => {
      const sparse = state === '待安排' ? {
        departure:example.departure && {name:example.departure.name},
        arrival:example.arrival && {name:example.arrival.name},
        operator:undefined, number:undefined, image:undefined
      } : {};
      return createTripCard(hostTripCard(example,state,sparse)).element;
    }));
  }
  picker.addEventListener('change',renderTripCardShowcase);
  renderTripCardShowcase();
}
