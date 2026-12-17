const scenario = document.querySelector('#timeline-scene');
const timelineRoot = document.querySelector('#timeline-demo');
const mapStatus = document.querySelector('#map-link-status');
const localDates = ['2027-02-08','2027-02-09','2027-02-10','2027-02-11','2027-02-12','2027-02-13','2027-02-14','2027-02-15','2027-02-16'];

const [flightExample, transportExample, lodgingExample, placeExample] = tripCardExamples;
const hostStories = {
  planning: [{
    ...hostTripCard(flightExample,'计划中'),
    id:'flight-out', title:'出发航段', time:'21:20', detail:'预计次日 07:05 抵达 · 出发地当地时间', placeId:'west-airport', routeKind:'flight-out'
  }, {
    ...hostTripCard(flightExample,'计划中',{arrivalOnly:true,operator:undefined,number:undefined}),
    id:'arrival', title:'跨日抵达', time:'07:05', detail:'对应前一天的航段 · 到达地当地时间', placeId:'east-airport', routeKind:'flight-out'
  }, {
    ...hostTripCard(placeExample,'待安排',{image:undefined,subtitle:'合成景点'}),
    id:'park-plan', title:'海湾公园计划', detail:'时段待安排', placeId:'bay-park'
  }, {
    ...hostTripCard(transportExample,'待安排'),
    id:'train-plan', title:'东湾铁路计划', detail:'时刻待安排'
  }, {
    ...hostTripCard(lodgingExample,'待安排'),
    id:'stay-plan', title:'北岸住宿计划', detail:'入住时间待安排', placeId:'north-lodging'
  }],
  active: [{
    ...hostTripCard(lodgingExample,'进行中'),
    id:'checked-in', title:'入住记录', time:'15:10', detail:'已记录 · 当地时间', placeId:'north-lodging'
  }, {
    ...hostTripCard(placeExample,'计划中',{image:undefined}),
    id:'park-next', title:'下一站计划', detail:'时段待安排', placeId:'bay-park'
  }],
  finished: [{
    ...hostTripCard(flightExample,'已完成',{
      departure:{...westFlight,time:'08:10'},
      arrival:{...eastFlight,date:westFlight.date,time:'11:05'}
    }),
    id:'departed', title:'离开西港', time:'08:10', detail:'出发地当地时间', placeId:'west-airport'
  }, {
    ...hostTripCard(placeExample,'已完成'),
    id:'visit', title:'海湾公园到访', time:'13:25', detail:'已记录 · 当地时间', placeId:'bay-park'
  }, {
    ...hostTripCard(lodgingExample,'已完成'),
    id:'stay-finished', title:'北岸住宿', detail:'离店已记录',placeId:'north-lodging'
  }, {
    id:'passing-stop', presentation:'waypoint', title:'途经西港站', time:'09:05'
  }, {
    ...hostTripCard(placeExample,'已完成'),
    id:'visit-return', title:'再次到访海湾公园', time:'10:00', placeId:'bay-park'
  }]
};

function fixtureDays(kind) {
  const dates = kind === 'planning' ? localDates.slice(0,4) : localDates;
  const events = hostStories[kind];
  return dates.map((date,index) => ({
    id:'day-'+date, date, dayLabel:'第 '+(index+1)+' 天',
    shortLabel:date.slice(5).replace('-','/'),
    edgeLabel: index === 0 ? '起始' : index === dates.length - 1 ? '结束' : '',
    events: kind === 'planning' && index === 1 ? [events[1]] :
      index === 0 ? (kind === 'finished' ? [events[0],events[3]] : [events[0]]) :
      index === 2 && kind === 'planning' ? events.slice(2) :
      index === 2 && kind === 'finished' ? [events[4]] :
      index === 1 ? events.slice(1,kind === 'finished' ? 3 : undefined) : [],
    placeholder:kind === 'planning' ? '待安排' : kind === 'active' ? '当天暂无记录' : '没有记录'
  }));
}

function eventContent(item, {select}) {
  if (item.presentation === 'waypoint') {
    const node = tripCardElement(item.placeId ? 'button' : 'span',item.placeId ? 'ui-button' : 'ui-body-description',item.title);
    if (item.placeId) {
      node.type = 'button';
      node.addEventListener('click',select);
    }
    return node;
  }
  return createTripCard(item, {onLocate:item.placeId ? select : undefined});
}

let controller;
let days = [];
function chooseDay(id) {
  const group = days.find(day=>day.id===id);
  const places = group?.events.map(event=>event.placeId).filter(Boolean) || [];
  const routeKinds = group?.events.map(event=>event.routeKind).filter(Boolean) || [];
  setTimelineMapPlaces(places, routeKinds);
  mapStatus.textContent = places.length ? '地图显示当前日期的可定位事件。' : '没有可定位的事件。';
}
function showCandidate(){
  const kind = scenario.value;
  days = hostStories[kind] ? fixtureDays(kind) : [];
  let undated = kind === 'pending' ? {id:'undated', title:'日期未定的计划', dateStatus:{date:{kind:'pending'}},
    events:[{...hostTripCard(transportExample,'待安排'),id:'pending-sample', title:'核对交通方式', detail:'日期与时段由应用提供。'}]} : undefined;
  if (kind === 'finished') {
    undated = {id:'undated',title:'未记录日期的事件',dateStatus:{},
      events:[{...hostTripCard(placeExample,'已完成',{image:undefined}),id:'unknown-sample',title:'未定日资料',detail:'来源未提供日期。'}]};
  }
  timelineRoot.replaceChildren();
  controller = mountTimeline(timelineRoot,{
    days, undated, emptyText:'没有记录', renderEvent:eventContent, onDateChange:chooseDay,
    onEventSelect:event=>{
      const shown = selectTimelineMapPlace(event.placeId);
      mapStatus.textContent = shown ? '已定位：'+event.title : '当前地图范围没有这个地点。';
      if (shown && matchMedia('(max-width: 1049px)').matches) {
        window.scrollTo({top: window.scrollY + stage.getBoundingClientRect().top - 16, behavior: 'instant'});
      }
    }
  });
  scene.value = hostStories[kind] ? kind : 'finished';
  scene.dispatchEvent(new Event('change'));
  chooseDay(controller.day);
}
stage.addEventListener('trips-place-selected', event=>{
  const group = days.find(day=>day.id===controller.day);
  const item = group?.events.find(item=>item.placeId===event.detail.placeId);
  if (item) {
    controller.selectEvent(item.id);
    mapStatus.textContent = '已选中：'+item.title;
  }
});
scenario.addEventListener('change',showCandidate);
showCandidate();
