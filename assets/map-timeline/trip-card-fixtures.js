const westFlight = {name:'合成西港机场',code:'WST',terminal:'T1',date:'2027-02-08',time:'21:20',zone:'出发地当地时间'};
const eastFlight = {name:'合成东湾机场',code:'EBA',date:'2027-02-09',time:'07:05',zone:'到达地当地时间'};
const tripCardExamples = [
  {family:'flight',category:'机票',title:'去程航班',departure:westFlight,arrival:eastFlight,operator:'示例航空',number:'QA 208'},
  {family:'transport',category:'铁路',title:'西港至东湾铁路',departure:{name:'西港站'},arrival:{name:'东湾站'}},
  {family:'media',category:'住宿',title:'北岸旅馆',subtitle:'合成住宿记录'},
  {family:'media',category:'景点',title:'海湾公园',subtitle:'合成地点',image:'assets/unsplash-olympic.jpg', imageAlt:'山林示意图'},
  {family:'media',category:'主要地点',title:'东湾片区',subtitle:'合成区域'}
];

function hostTripCard(example, state, changes = {}) {
  return {...example,state,...changes};
}
