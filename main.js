import { cities, places } from './catalog.js'
import { modes, routeKey, distanceKm, buildTimeline, routeVariants, withRouteVariant, withHotel } from './route.js'
import { parsePrompt, createPlan } from './planner.js'
import { project, unproject } from './map.js'
import { labels } from './labels.js'

const root = document.querySelector('#app')
const dialog = document.querySelector('#dialog')
const STORAGE = 'golo-web:v1'
const defaults = {hotels:{}, lang:'zh', trips:[], custom:[], favorites:[], checks:[], tripId:''}
let state
try { state = {...defaults, ...JSON.parse(localStorage.getItem(STORAGE))} } catch { state = {...defaults} }
const ui = {editing:false, tab:'explore', cityId:state.trips.find(trip => trip.id === state.tripId)?.cityId || 'tokyo', day:0, filter:'all', selected:new Set(), query:'', prompt:'', pin:false}
const tx = (zh,en) => state.lang === 'zh' ? zh : en
const t = key => tx(...(key === 'ongoing' ? ['在途','On trip'] : labels[key]))
const customPlace = point => state.custom.some(place => place.id === point.id)
const dayVisitors = () => day().stops.filter(stop => catalog()[stop.placeId].category !== 'stay')
const activeHotel = () => {
  const point = catalog()[state.hotels[ui.cityId] || day()?.hotelId]
  return point?.cityId === ui.cityId ? point : null
}
const tripDateTabs = active => `<div class="days actions">${active.days.map((_,index) => button('day',t('day').replace('{n}',index+1) + ' · ' + dayDate(active.date,index).slice(5),index,index === ui.day ? 'selected' : '')).join('')}</div>`
const html = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const title = item => html(item[state.lang])
const uid = () => crypto.randomUUID?.() || Math.random().toString(36).slice(2)
const city = () => cities.find(item => item.id === ui.cityId)
const trip = () => state.trips.find(item => item.id === state.tripId)
const day = () => trip()?.days[ui.day]
const catalog = () => Object.fromEntries([...places,...state.custom].map(place => [place.id,place]))
const button = (action, label, value = '', classes = '') => `<button type="button" class="${classes}" data-act="${action}" data-value="${html(value)}">${label}</button>`
const options = (entries, current) => entries.map(([id,label]) => `<option value="${html(id)}" ${id === current ? 'selected' : ''}>${label}</option>`).join('')
const localDate = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0,10)
const dayDate = (date,index) => new Date(Date.parse(date + 'T12:00:00Z') + index * 86400000).toISOString().slice(0,10)
const checkFor = stop => state.checks.find(check => check.tripId === state.tripId && check.day === ui.day && check.stop === stop.id)

let toastTimer
function toast(message) {
  const status = document.querySelector('#status')
  status.textContent = message
  status.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => status.classList.remove('visible'), 3500)
}

function save() {
  try { localStorage.setItem(STORAGE,JSON.stringify(state)) }
  catch { toast(tx('本地存储不可用或空间不足','Local storage is unavailable or full')) }
  render()
}

const icons = {explore:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4z"/>', itinerary:'<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6m-6 4h6m-6 4h3"/>', ongoing:'<path d="m3 11 17-8-8 17-2-7z"/>', footprints:'<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12Z"/><circle cx="12" cy="9" r="2"/>', profile:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>', mark:'<path d="m5 18 5-12 3 5 6 1-14 6Z"/>', sparkle:'<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/>'}
const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`

function map(points, route = false) {
  const coords = points.map(item => ({...item,...project(city(),item)}))
  const current = ui.position && project(city(),ui.position)
  const shape = route && coords.length > 1 ? `<polyline points="${coords.map(point => point.x + ',' + point.y).join(' ')}" fill="none" stroke="#3478f6" vector-effect="non-scaling-stroke" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''
  return `<div class="map ${ui.pin && !route ? 'pin-mode' : ''}" data-map="${route ? 'route':'explore'}">
    <div class="river"></div><i class="park a"></i><i class="park b"></i>
    <svg class="map-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${shape}</svg>
    <span class="map-tag">${ui.pin && !route ? (ui.pin === 'hotel' ? tx('点地图标记酒店','Tap map to mark your hotel') : t('tapMap')) : t('map')}</span>
    ${coords.map((point,i) => `<button type="button" class="pin ${ui.selected.has(point.id) ? 'picked':''}" data-act="place" data-value="${point.id}" style="--x:${point.x}%;--y:${point.y}%" aria-label="${title(point)}">${i+1}</button>`).join('')}
    ${current && current.x >= 0 && current.y >= 0 && current.x <= 100 && current.y <= 100 ? `<i class="current" style="--x:${current.x}%;--y:${current.y}%"></i>` : ''}
  </div>`
}

function explore() {
  const matches = Object.values(catalog()).filter(point => point.cityId === ui.cityId && (ui.filter === 'all' || point.category === ui.filter))
  const filters = ['all','sight','food','stay','shop','custom']
  const hotel = activeHotel()
  const canAdd = trip()?.cityId === ui.cityId
  return `<section class="hero"><div class="hero-content"><h1>${t('hero')}</h1><form id="prompt-form"><label class="sr" for="prompt">${t('planner')}</label><textarea id="prompt" maxlength="300" placeholder="${t('prompt')}">${html(ui.prompt)}</textarea><button class="primary">${tx('AI 规划','AI plan')}</button></form></div>
  <div class="city-selector"><label for="city-search">${tx('选择城市','Choose a city')}</label><input id="city-search" type="search" placeholder="${tx('搜索城市名称','Search by city name')}" value="${html(ui.query)}"><div id="city-list">${cityList()}</div></div></section>
  <div class="cols"><section class="card map-card"><div class="section-head"><div><h2>${title(city())}</h2><p class="caption">${tx('点选景点，按你的节奏出发','Pick the places you want to visit')}</p></div><div class="actions">${button('locate',t('current'))}${button('pin',ui.pin?t('cancel'):tx('标记地点','Drop pin'),'','soft')}${button('hotelPin',tx('标记酒店','Mark hotel'))}</div></div>${map(matches)}
  ${hotel ? `<p class="caption">${tx('酒店起点','Hotel start')} · ${title(hotel)}</p>` : ''}
  <div class="actions filters">${filters.map(key => button('filter',t(key),key,ui.filter === key ? 'selected' : '')).join('')}</div>
  <div class="section-head"><h3>${tx('热门地点','Popular places')}</h3>${button('recommend',tx('选入推荐景点','Select recommended sights'),'','soft')}</div>
  <div class="points">${matches.map((point,index) => `<div class="point"><span class="number">${index+1}</span><button data-act="place" data-value="${point.id}" class="point-name"><strong>${title(point)}</strong><small>${t(point.category)}${point.minutes ? ' · ' + point.minutes + ' ' + t('min') : ''}</small></button><button type="button" data-act="pick" data-value="${point.id}" class="square ${ui.selected.has(point.id)?'selected':''}" aria-label="${tx('选择','Select')} ${title(point)}" aria-pressed="${ui.selected.has(point.id)}">${ui.selected.has(point.id)?'✓':'+'}</button></div>`).join('') || `<p>${tx('暂无地点','No places yet')}</p>`}</div>
  ${ui.selected.size ? `<div class="selection-bar"><span>${tx('已选','Selected')} ${ui.selected.size}</span><div class="actions">${canAdd ? button('add',tx('加到当天','Add to day')) : ''}${button('newRoute',tx('生成路线','Build route'),'','primary')}</div></div>` : ''}</section>
  <aside><section class="card"><h2>${t('trips')}</h2><div class="actions">${tripList()}</div></section></aside></div>`
}
function cityList() {
  return cities.filter(item => (item.zh + ' ' + item.en).toLowerCase().includes(ui.query.trim().toLowerCase()))
    .map(item => button('city',title(item),item.id,item.id === ui.cityId ? 'selected' : ''))
    .join('') || `<p class="empty">${tx('未找到城市','No matching cities')}</p>`
}
function tripList() {
  return state.trips.map(item => button('trip',title(cities.find(city => city.id === item.cityId)) + ' · ' + html(item.date),item.id,item.id === state.tripId ? 'selected' : '')).join(' ') || `<p class="empty">${t('noTrip')}</p>`
}
function itinerary() {
  const active = trip()
  if (!active) return `<section class="card"><h1>${t('trips')}</h1><p>${t('noTrip')}</p>${button('plan',t('create'),'','primary')}</section>`
  const booking = day()
  const points = catalog()
  const model = buildTimeline(booking,points)
  const next = booking.stops.find(stop => !checkFor(stop) && points[stop.placeId].category !== 'stay')
  const visits = booking.stops.filter(stop => points[stop.placeId].category !== 'stay')
  const legs = new Map(model.entries.filter(entry => entry.type === 'leg').map(entry => [entry.id,entry]))
  return `<section class="card trip-head"><div class="section-head"><div class="flow"><h1>${title(city())}</h1><p>${active.days.length} ${t('days')} · ${active.people} ${t('people')}</p></div><div class="actions">${button('replan',t('replan'))}${button('tab',tx(active.started ? '继续旅行' : '开启旅行',active.started ? 'Resume trip' : 'Start trip'),'ongoing','primary')}</div></div><details class="trip-switch"><summary>${t('trips')}</summary><div class="actions">${tripList()}${button('plan',t('create'))}</div></details>${tripDateTabs(active)}</section>
  <div class="cols"><section class="card"><div class="section-head"><h2>${t('route')}</h2><div class="actions">${button('editRoute',ui.editing ? tx('完成编辑','Done editing') : tx('编辑路线','Edit route'),'','soft')}${button('tab',tx('添加地点','Add places'),'explore')}</div></div>
  ${map(booking.stops.map(stop => points[stop.placeId]),true)}
  <div class="metrics route-metrics">${[['travel',model.travel],['visit',model.visit],['walk',model.walkingKm.toFixed(1)]].map(([key,value]) => `<div><strong>${value}</strong><small>${t(key)} · ${key === 'walk' ? 'km' : t('min')}</small></div>`).join('')}</div>
  ${booking.stops.length > 1 ? button('compare',tx('对比徒步、自驾、公交','Compare walking, driving, transit'),'','soft wide') : ''}
  <p class="caption">${visits.length ? visits.filter(checkFor).length + '/' + visits.length + ' · ' : ''}${next ? t('next') + ' · ' + title(points[next.placeId]) : visits.length ? t('finish') : t('noStops')}</p>
  ${booking.stops.map((stop,index) => {
    const point = points[stop.placeId]
    const leg = legs.get(routeKey(stop.id,booking.stops[index+1]?.id))
    const edit = ui.editing ? `<div class="actions compact">${index > 0 ? button('move',t('up'),index+':-1') + button('move',t('start'),index+':start') : ''}${index < booking.stops.length-1 ? button('move',t('down'),index+':1') + button('move',t('end'),index+':end') : ''}${button('must',t('must'),index,stop.required?'selected':'')}${button('remove',t('remove'),index)}</div>
    <div class="actions compact"><label>${t('duration')} <input class="numeric" type="number" min="0" max="720" data-minutes="${index}" value="${stop.minutes ?? point.minutes}"></label></div>` : ''
    return `<div class="stop" data-stop="${index}"><div class="point">${ui.editing ? `<button type="button" draggable="true" class="grip" data-drag="${index}" aria-label="${tx('拖动排序','Drag to reorder')}">⠿</button>` : ''}<span class="number">${index+1}</span><button data-act="place" data-value="${point.id}" class="point-name"><strong>${title(point)}</strong><small>${stop.placeId === booking.hotelId ? tx('酒店起点','Hotel start') : t(point.category)}</small></button>${checkFor(stop) ? `<span class="pill">${t('done')}</span>` : ''}</div>
    ${edit}${leg ? `<label class="leg"><select data-mode="${leg.id}" aria-label="${t('travel')}">${options(modes.map(mode => [mode,t(mode)]),leg.mode)}</select><span>${leg.km.toFixed(1)} km · ${leg.minutes} ${t('min')}</span></label>` : ''}</div>`
  }).join('')}${ui.editing ? `<label class="rest">${t('rest')} · ${t('min')} <input class="numeric" type="number" min="0" max="720" data-minutes="rest" value="${booking.rest}"></label>${booking.stops.length > 3 ? button('adjust',t('adjust')) : ''}` : ''}</section>
  <aside><section class="card"><h2>${t('timeline')}</h2><p class="caption">${t('total')} · ${model.total} ${t('min')} · ${model.totalKm.toFixed(1)} km</p>${model.entries.map(entry => `<div class="time"><time>${String(Math.floor(entry.at/60)%24).padStart(2,'0')}:${String(entry.at%60).padStart(2,'0')}</time><span>${entry.placeId ? title(points[entry.placeId]) : entry.type === 'leg' ? t(entry.mode) : t('rest')}</span><small>${entry.minutes} ${t('min')}</small></div>`).join('')}</section>${travelRecords(active)}</aside></div>`
}
function travelRecords(active) {
  return `<section class="card"><div class="section-head"><h2>${tx('航班与火车','Flights & trains')}</h2>${button('record',tx('录入班次','Add booking'),'','soft')}</div>
    ${(active.records || []).map(record => `<div class="point"><div class="point-name"><strong>${record.type === 'flight' ? tx('航班','Flight') : tx('火车','Train')} · ${html(record.number)}</strong><small>${html(record.from)} → ${html(record.to)}</small><small>${html(record.departure.replace('T',' '))}${record.arrival ? ' → ' + html(record.arrival.replace('T',' ')) : ''}</small></div>${button('record',t('edit'),record.id)}</div>`).join('') || `<p class="caption">${tx('班次、出发地与到达地集中保存','Keep your transport details with this trip')}</p>`}</section>`
}
function ongoing() {
  const active = trip()
  if (!active) return `<section class="card"><h1>${t('ongoing')}</h1><p>${t('noTrip')}</p>${button('tab',t('explore'),'explore','primary')}</section>`
  const points = catalog()
  const visitors = dayVisitors()
  const completed = visitors.filter(checkFor).length
  const next = visitors.find(stop => !checkFor(stop))
  const index = day().stops.indexOf(next)
  const leg = index > 0 ? buildTimeline(day(),points).entries.find(entry => entry.type === 'leg' && entry.id === routeKey(day().stops[index-1].id,next.id)) : null
  return `<section class="card trip-head"><h1>${tx('在途助手','On the go')}</h1><p class="caption">${title(city())} · ${completed}/${visitors.length} ${t('done')}</p>${tripDateTabs(active)}<progress value="${completed}" max="${visitors.length || 1}"></progress></section>
  <div class="cols"><section class="card">${map(day().stops.map(stop => points[stop.placeId]),true)}
  <div class="next-card"><h2>${next ? t('next') + ' · ' + title(points[next.placeId]) : visitors.length ? t('finish') : t('noStops')}</h2>
  ${leg ? `<p class="caption">${t(leg.mode)} · ${leg.km.toFixed(1)} km · ${leg.minutes} ${t('min')}</p>` : ''}
  <div class="actions">${next ? button('check',t('check'),index,'primary') + button('gps',t('gps'),index) : ''}${button('tab',tx('查看日程','View itinerary'),'itinerary')}</div></div>
  ${visitors.map(stop => `<div class="point"><button class="point-name" data-act="place" data-value="${stop.placeId}"><strong>${title(points[stop.placeId])}</strong></button>${checkFor(stop) ? `<span class="pill">${t('done')}</span>` : ''}</div>`).join('')}</section><aside>${travelRecords(active)}</aside></div>`
}
function footprints() {
  const unique = new Set(state.checks.map(check => check.city))
  return `<section class="card"><h1>${t('footprints')}</h1><div class="metrics">${[[unique.size,tx('城市','Cities')],[state.checks.length,tx('打卡','Check-ins')],[new Set(state.checks.map(check => check.tripId+':'+check.day)).size,tx('打卡天数','Days checked in')]].map(([value,label]) => `<div><strong>${value}</strong><small>${label}</small></div>`).join('')}</div><p class="caption">${[...unique].map(id => title(cities.find(item => item.id === id))).join(' · ') || t('emptyChecks')}</p></section><div class="check-grid">${[...state.checks].reverse().map(check => `<article class="card"><h2>${catalog()[check.place] ? title(catalog()[check.place]) : html(check.title)}</h2><p class="caption">${html(check.date)} · ${t(check.method === 'gps' ? 'gps' : 'check')}</p>${check.photo ? `<img class="photo" src="${html(check.photo)}" alt="">` : ''}${check.note ? `<p>${html(check.note)}</p>` : ''}</article>`).join('')}</div>`
}
function profile() {
  const items = state.favorites.map(id => catalog()[id]).filter(Boolean)
  return `<section class="card"><h1>${t('profile')}</h1><div class="metrics"><div><strong>${state.trips.length}</strong><small>${t('trips')}</small></div><div><strong>${state.checks.length}</strong><small>${t('done')}</small></div></div><div class="actions">${button('tab',t('footprints'),'footprints','soft')}</div><div class="section-head"><h2>${t('language')}</h2>${button('lang',tx('English','简体中文'),'','soft')}</div></section><section class="card"><h2>${t('favorites')}</h2>${items.map(item => button('place',title(item),item.id,'city-row')).join('') || `<p class="empty">${tx('还没有收藏','No saved places yet')}</p>`}</section>`
}
const views = {explore,itinerary,ongoing,footprints,profile}
const navTabs = ['explore','itinerary','ongoing','profile']
function render() {
  document.documentElement.lang = tx('zh-CN','en')
  root.innerHTML = `<header class="top"><div class="top-inner"><div class="brand"><div class="brand-mark">${icon('mark')}</div><div><strong>GOLO <span>够游</span></strong><small>AI Global Travel Assistant</small></div></div><nav aria-label="${tx('主导航','Main navigation')}">${navTabs.map(key => button('tab',icon(key) + '<span>'+t(key)+'</span>',key,(key === ui.tab || key === 'profile' && ui.tab === 'footprints') ? 'active':'')).join('')}</nav>${button('lang',tx('EN','中文'),'','language')}</div></header><main><div class="notice"><span></span>${t('demo')}</div>${views[ui.tab]()}</main>`
}

function modal(heading,body,submit) {
  dialog.innerHTML = `<form><header><h2>${heading}</h2>${button('close','×','','square')}</header>${body}<footer>${button('close',t('cancel'))}${submit ? `<button class="primary" type="submit">${submit}</button>` : ''}</footer></form>`
  if (!dialog.open) dialog.showModal()
}
function label(text,control) { return `<label>${text}${control}</label>` }
function plan(edit = false) {
  const previous = edit ? trip() : null
  const prompt = previous?.prompt ?? ui.prompt
  const parsed = parsePrompt(prompt)
  modal(t('planner'),`<input type="hidden" name="kind" value="plan"><div class="form-fields">
    ${label(t('planner'),`<textarea name="prompt" maxlength="300" placeholder="${t('prompt')}">${html(prompt)}</textarea>`)}
    <div class="form-grid">
    ${label(tx('目的地','Destination'),`<select name="cityId">${options(cities.map(item => [item.id,title(item)]),previous?.cityId || parsed.cityId || ui.cityId)}</select>`)}
    ${label(t('date'),`<input required type="date" name="date" value="${previous?.date || localDate()}">`)}
    ${label(t('days'),`<input required type="number" min="1" max="14" name="days" value="${previous?.days.length ?? parsed.days ?? 2}">`)}
    ${label(t('people'),`<input required type="number" min="1" max="99" name="people" value="${previous?.people ?? parsed.people ?? 1}">`)}
    ${label(t('budget'),`<input name="budget" maxlength="50" value="${html(previous?.budget ?? parsed.budget ?? '')}">`)}
    ${label(t('preference'),`<input name="preference" maxlength="150" value="${html(previous?.preference || '')}">`)}
    </div></div>`,t('generate'))
}
function placeDetails(id) {
  const point = catalog()[id]
  if (!point) return
  modal(title(point),`<p class="caption">${t(point.category)} · ${point.latitude}, ${point.longitude}</p>
    ${point.note ? '<p>'+html(point.note)+'</p>' : ''}<div class="actions">
    ${button('favorite',state.favorites.includes(id)?t('unfavorite'):t('favorite'),id,'soft')}
    ${ui.tab === 'explore' ? button('choose',ui.selected.has(id)?tx('移出选择','Remove from selection'):tx('选择地点','Select place'),id):''}
    ${point.category === 'stay' ? button('setHotel',tx('设为酒店起点','Use as hotel start'),id,'soft') : ''}
    ${customPlace(point) ? button('edit',t('edit'),id) + button('delete',t('remove'),id) : ''}</div>`)
}
function pinForm(point) {
  modal(point.id ? t('edit') : point.hotel ? tx('标记酒店位置','Mark hotel location') : t('addPin'),`<input type="hidden" name="kind" value="pin"><div class="form-fields">
    <p class="caption">${point.latitude}, ${point.longitude}</p>
    ${['id','latitude','longitude','hotel'].map(key => `<input type="hidden" name="${key}" value="${html(point[key])}">`).join('')}
    ${label(t('name'),`<input name="name" required maxlength="60" value="${html(point.zh)}">`)}
    ${label(t('note'),`<textarea name="note" maxlength="300">${html(point.note)}</textarea>`)}
  </div>`,t('save'))
}
function locate(success) {
  if (!navigator.geolocation) return toast(t('denied'))
  navigator.geolocation.getCurrentPosition(({coords}) => success({latitude:coords.latitude,longitude:coords.longitude}), () => toast(t('denied')), {enableHighAccuracy:true,timeout:10000})
}
function openCheck(stop,index,method) {
  if (day()?.stops[index]?.id !== stop.id || checkFor(stop)) return
  modal(title(catalog()[stop.placeId]),`<input type="hidden" name="kind" value="check"><input type="hidden" name="stop" value="${stop.id}"><input type="hidden" name="method" value="${method}">
  <div class="form-fields">${label(t('note'),'<textarea name="note" maxlength="300"></textarea>')}${label(t('choosePhoto'),'<input name="photo" type="file" accept="image/*">')}</div>`,t('save'))
}
function routeWizard() {
  if (!ui.selected.size) return
  const points = catalog()
  const selection = [...ui.selected].filter(id => points[id]?.category !== 'stay')
  const hotel = activeHotel() || [...ui.selected].map(id => points[id]).find(point => point.category === 'stay')
  if (!selection.length) return toast(tx('至少选择一个要游览的地点','Select at least one place to visit'))
  modal(tx('生成自选路线','Build your route'),`<input type="hidden" name="kind" value="route">
    <div class="form-fields"><p class="caption">${[...(hotel ? [hotel.id] : []),...selection].map(id => title(points[id])).join(' → ')}</p>
    ${label(t('date'),`<input type="date" required name="date" value="${localDate()}">`)}</div>`,tx('对比路线','Compare routes'))
}
function compareRoutes() {
  const points = catalog()
  if (!day() || day().stops.length < 2) return
  modal(tx('选择路线方案','Choose a route'),`<p class="caption">${tx('同一组地点与顺序。公共交通耗时为模拟估算，可逐段修改。','Same stops and order. Transit is estimated. You can change each leg.')}</p>
    <div class="variant-list">${routeVariants.map(mode => {
      const result = buildTimeline(withRouteVariant(day(),points,mode),points)
      const name = mode === 'transit' ? tx('公共交通','Public transit') : t(mode)
      return `<div class="variant"><div><strong>${name}</strong><small>${t('travel')} ${result.travel} ${t('min')} · ${result.totalKm.toFixed(1)} km</small><small>${t('visit')} ${result.visit} ${t('min')} · ${t('total')} ${result.total} ${t('min')}</small></div>${button('applyRoute',tx('使用方案','Use route'),mode,'soft')}</div>`
    }).join('')}</div>`)
}
function chooseHotel(placeId) {
  const point = catalog()[placeId]
  if (!point || point.category !== 'stay') return
  state.hotels[point.cityId] = placeId
  const active = trip()
  if (active?.cityId === point.cityId) {
    active.days = active.days.map(entry => {
      const previous = entry.hotelId || (catalog()[entry.stops[0]?.placeId]?.category === 'stay' ? entry.stops[0].placeId : null)
      return withHotel(entry,placeId,uid(),previous)
    })
  }
  save()
  toast(tx('已设为酒店起点','Hotel start saved'))
}
function recordForm(id) {
  const active = trip()
  if (!active) return
  const record = active.records?.find(entry => entry.id === id)
  const textInput = (name,value) => `<input name="${name}" value="${html(value)}" required maxlength="80">`
  const datetime = (name,value,required = false) => `<input type="datetime-local" name="${name}" value="${html(value)}" ${required ? 'required' : ''}>`
  modal(tx(record ? '编辑班次' : '录入班次',record ? 'Edit booking' : 'Add booking'),`
    <input type="hidden" name="kind" value="record"><input type="hidden" name="id" value="${html(record?.id)}">
    <div class="form-fields"><div class="form-grid">
    ${label(tx('类型','Type'),`<select name="type">${options([['flight',tx('航班','Flight')],['train',tx('火车','Train')]],record?.type || 'flight')}</select>`)}
    ${label(tx('班次号','Service number'),textInput('number',record?.number))}
    ${label(tx('出发机场或车站','Origin station or airport'),textInput('from',record?.from))}
    ${label(tx('到达机场或车站','Arrival station or airport'),textInput('to',record?.to))}
    ${label(tx('出发地当地时间','Departure local time'),datetime('departure',record?.departure,true))}
    ${label(tx('到达地当地时间','Arrival local time'),datetime('arrival',record?.arrival))}
    </div>${record ? button('deleteRecord',t('remove'),record.id) : ''}</div>`,t('save'))
}

function addStops() {
  if (!trip() || trip().cityId !== ui.cityId) return plan()
  const existing = new Set(day().stops.map(stop => stop.placeId))
  for (const id of ui.selected) if (!existing.has(id)) day().stops.push({id:uid(),placeId:id})
  ui.selected.clear()
  save()
  toast(t('added'))
}
function activateTab(tab) {
  if (['itinerary','ongoing'].includes(tab) && trip() && ui.cityId !== trip().cityId) {
    ui.cityId = trip().cityId
    ui.selected.clear()
    ui.filter = 'all'
  }
  ui.pin = false
  ui.editing = false
  if (tab === 'ongoing' && trip() && !trip().started) { trip().started = true; save() }
  ui.tab = tab
  render()
  window.scrollTo(0,0)
}
function reorder(from,to) {
  const stops = day().stops
  if (from === to || !stops[from] || !stops[to]) return
  stops.splice(to,0,stops.splice(from,1)[0])
  save()
}
const actions = {
  tab:activateTab,
  lang() { state.lang = tx('en','zh'); save() },
  plan:() => plan(),
  replan:() => plan(true),
  close:() => dialog.close(),
  city(id) { ui.cityId = id; ui.filter = 'all'; ui.pin = false; ui.selected.clear(); render() },
  trip(id) { state.tripId = id; ui.day = 0; activateTab('itinerary'); save() },
  day(index) { ui.day = Number(index); render() },
  filter(key) { ui.filter = key; render() },
  pin() { ui.pin = ui.pin ? false : 'place'; render() },
  hotelPin() { ui.pin = ui.pin === 'hotel' ? false : 'hotel'; render() },
  setHotel(id) { dialog.close(); chooseHotel(id) },
  recommend() {
    for (const point of places.filter(point => point.cityId === ui.cityId && point.category === 'sight').slice(0,3)) ui.selected.add(point.id)
    render()
    toast(tx('推荐景点已加入选择','Recommended sights selected'))
  },
  newRoute:routeWizard,
  compare:compareRoutes,
  editRoute() { ui.editing = !ui.editing; render() },
  applyRoute(mode) {
    trip().days[ui.day] = withRouteVariant(day(),catalog(),mode)
    dialog.close()
    save()
  },
  record:recordForm,
  deleteRecord(id) {
    if (!confirm(tx('删除这条班次记录？','Delete this booking?'))) return
    trip().records = trip().records.filter(record => record.id !== id)
    dialog.close()
    save()
  },
  locate() { locate(position => {
    ui.position = position
    render()
    const point = project(city(),position)
    if (point.x < 0 || point.x > 100 || point.y < 0 || point.y > 100) toast(tx('当前位置在示意图范围外','Your location is outside this map'))
  }) },
  place:placeDetails,
  pick(id) { if (ui.selected.has(id)) ui.selected.delete(id); else ui.selected.add(id); render() },
  choose(id) { dialog.close(); actions.pick(id) },
  add:addStops,
  favorite(id) {
    state.favorites = state.favorites.includes(id) ? state.favorites.filter(item => item !== id) : [...state.favorites,id]
    save(); placeDetails(id)
  },
  edit(id) { pinForm(catalog()[id]) },
  delete(id) {
    if (!confirm(t('confirmDelete'))) return
    state.custom = state.custom.filter(item => item.id !== id)
    state.favorites = state.favorites.filter(item => item !== id)
    state.trips.forEach(item => item.days.forEach(entry => { entry.stops = entry.stops.filter(stop => stop.placeId !== id) }))
    for (const cityId of Object.keys(state.hotels)) if (state.hotels[cityId] === id) delete state.hotels[cityId]
    state.trips.forEach(item => item.days.forEach(entry => { if (entry.hotelId === id) delete entry.hotelId }))
    ui.selected.delete(id); dialog.close(); save()
  },
  move(value) {
    const [from,direction] = value.split(':')
    reorder(Number(from),direction === 'start' ? 0 : direction === 'end' ? day().stops.length-1 : Number(from)+Number(direction))
  },
  must(index) { day().stops[index].required = !day().stops[index].required; save() },
  remove(index) { day().stops.splice(Number(index),1); save() },
  adjust() {
    const booking = day()
    const points = catalog()
    const first = booking.stops[0]
    const last = booking.stops.at(-1)
    const remaining = booking.stops.slice(1,-1)
    const ordered = [first]
    while (remaining.length) {
      const origin = points[ordered.at(-1).placeId]
      remaining.sort((a,b) => distanceKm(origin,points[a.placeId])-distanceKm(origin,points[b.placeId]))
      ordered.push(remaining.shift())
    }
    booking.stops = [...ordered,last]
    save()
  },
  check(index) { openCheck(day().stops[index],index,'manual') },
  gps(index) {
    const stop = day().stops[index]
    locate(point => {
      if (distanceKm(point,catalog()[stop.placeId] || point) > 0.25) return toast(t('far'))
      openCheck(stop,index,'gps')
    })
  }
}

document.addEventListener('click',event => {
  const target = event.target.closest('button[data-act]')
  if (target) { actions[target.dataset.act](target.dataset.value); return }
  const map = event.target.closest('[data-map="explore"]')
  if (map && ui.pin) {
    const bounds = map.getBoundingClientRect()
    const hotel = ui.pin === 'hotel'
    ui.pin = false
    render()
    pinForm({...unproject(city(),(event.clientX-bounds.left)/bounds.width,(event.clientY-bounds.top)/bounds.height),hotel})
  }
})
root.addEventListener('input',event => {
  if (event.target.id === 'prompt') ui.prompt = event.target.value
  if (event.target.id === 'city-search') {
    ui.query = event.target.value
    document.querySelector('#city-list').innerHTML = cityList()
  }
})
root.addEventListener('change',event => {
  const input = event.target
  if (input.dataset.mode) day().modes[input.dataset.mode] = input.value
  else if (input.dataset.minutes !== undefined) {
    if (!input.reportValidity() || input.value === '') { render(); return toast(t('invalid')) }
    const key = input.dataset.minutes
    if (key === 'rest') day().rest = Number(input.value)
    else day().stops[key].minutes = Number(input.value)
  } else return
  save()
})
root.addEventListener('dragstart',event => {
  const grip = event.target.closest('[data-drag]')
  if (grip) event.dataTransfer.setData('text/plain',grip.dataset.drag)
})
root.addEventListener('dragover',event => { if (event.target.closest('[data-stop]')) event.preventDefault() })
root.addEventListener('drop',event => {
  const row = event.target.closest('[data-stop]')
  const from = event.dataTransfer.getData('text/plain')
  if (row && /^\d+$/.test(from)) { event.preventDefault(); reorder(Number(from),Number(row.dataset.stop)) }
})

async function photoData(file) {
  if (!file?.size) return ''
  const image = await createImageBitmap(file)
  const scale = Math.min(1,820 / Math.max(image.width,image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1,Math.round(image.width*scale))
  canvas.height = Math.max(1,Math.round(image.height*scale))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  image.close()
  return canvas.toDataURL('image/jpeg',0.72)
}
document.addEventListener('submit',async event => {
  event.preventDefault()
  if (event.target.id === 'prompt-form') return plan()
  if (!dialog.contains(event.target)) return
  const fields = Object.fromEntries(new FormData(event.target))
  if (fields.kind === 'plan') {
    const newTrip = createPlan({...fields,days:Number(fields.days),people:Number(fields.people)})
    if (ui.cityId === newTrip.cityId) {
      const stops = newTrip.days[0].stops
      const included = new Set(stops.map(stop => stop.placeId))
      for (const id of ui.selected) if (!included.has(id)) stops.push({id:uid(),placeId:id})
    }
    const hotel = state.hotels[newTrip.cityId]
    if (hotel && catalog()[hotel]) newTrip.days = newTrip.days.map(entry => withHotel(entry,hotel,uid(),entry.stops[0]?.placeId))
    state.trips.unshift(newTrip)
    state.tripId = newTrip.id
    ui.day = 0; ui.selected.clear(); ui.cityId = newTrip.cityId; ui.pin = false; ui.tab = 'itinerary'
    window.scrollTo(0,0)
  } else if (fields.kind === 'route') {
    const points = catalog()
    const chosen = [...ui.selected].map(id => points[id])
    const hotel = activeHotel() || chosen.find(point => point.category === 'stay')
    const stops = chosen.filter(point => point.category !== 'stay').map(point => ({id:uid(),placeId:point.id}))
    if (!stops.length) return toast(t('invalid'))
    const base = {stops,modes:{},rest:15}
    const entry = hotel ? withHotel(base,hotel.id,uid()) : base
    const created = {id:uid(),cityId:ui.cityId,date:fields.date,days:[entry],people:1,prompt:'',preference:'',budget:''}
    state.trips.unshift(created)
    state.tripId = created.id
    ui.day = 0; ui.tab = 'itinerary'; ui.editing = false; ui.selected.clear()
    dialog.close()
    save()
    window.scrollTo(0,0)
    return compareRoutes()
  } else if (fields.kind === 'record') {
    const {type,number,from,to,departure,arrival} = fields
    if (![number,from,to].every(value => value.trim())) return toast(t('invalid'))
    const active = trip()
    const record = {id:fields.id || uid(),type,number:number.trim(),from:from.trim(),to:to.trim(),departure,arrival}
    active.records ||= []
    const index = active.records.findIndex(item => item.id === record.id)
    if (index < 0) active.records.push(record)
    else active.records[index] = record
  } else if (fields.kind === 'pin') {
    if (!fields.name.trim()) return toast(t('invalid'))
    const previous = catalog()[fields.id]
    const hotel = fields.hotel === 'true' || previous?.category === 'stay'
    const id = fields.id || uid()
    state.custom = state.custom.filter(point => point.id !== fields.id)
    state.custom.push({id,cityId:previous?.cityId || ui.cityId,zh:fields.name.trim(),en:fields.name.trim(),
      latitude:Number(fields.latitude),longitude:Number(fields.longitude),category:hotel ? 'stay' : 'custom',minutes:hotel ? 0 : 45,note:fields.note})
    if (hotel) chooseHotel(id)
    ui.filter = 'all'
  } else if (fields.kind === 'check') {
    const stop = day().stops.find(item => item.id === fields.stop)
    if (!stop || checkFor(stop)) return dialog.close()
    const submit = event.submitter
    if (submit) submit.disabled = true
    let photo
    try { photo = await photoData(fields.photo) }
    catch { if (submit) submit.disabled = false; return toast(t('photoFailed')) }
    if (!dialog.open || !dialog.contains(event.target) || checkFor(stop)) return
    const item = catalog()[stop.placeId]
    state.checks.push({tripId:state.tripId,day:ui.day,stop:stop.id,place:item.id,city:item.cityId,title:item[state.lang],
      method:fields.method,date:localDate(),note:fields.note,photo})
  }
  dialog.close()
  save()
})
render()

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('GOLO offline setup unavailable',error))
  })
}
