const mapStatus = document.querySelector('#map-link-status');
function chooseDay(id) {
  const group = days.find(day=>day.id===id);
  const places = group?.events.map(event=>event.placeId).filter(Boolean) || [];
  const routeKinds = group?.events.map(event=>event.routeKind).filter(Boolean) || [];
  setTimelineMapPlaces(places, routeKinds);
  mapStatus.textContent = places.length ? '地图显示当前日期的可定位事件。' : '没有可定位的事件。';
}
function locateTimelineEvent(event) {
  const shown = selectTimelineMapPlace(event.placeId);
  mapStatus.textContent = shown ? '已定位：'+event.title : '当前地图范围没有这个地点。';
  if (shown && matchMedia('(max-width: 1049px)').matches) {
    window.scrollTo({top: window.scrollY + stage.getBoundingClientRect().top - 16, behavior: 'instant'});
  }
}
stage.addEventListener('trips-place-selected', event=>{
  const group = days.find(day=>day.id===controller.day);
  const item = group?.events.find(item=>item.placeId===event.detail.placeId);
  if (item) {
    controller.selectEvent(item.id);
    mapStatus.textContent = '已选中：'+item.title;
  }
});
startTimelineExample({
  onDateChange: chooseDay,
  onEventSelect: locateTimelineEvent,
  onSceneChange(kind, day) {
    scene.value = hostStories[kind] ? kind : 'finished';
    scene.dispatchEvent(new Event('change'));
    chooseDay(day);
  }
});
