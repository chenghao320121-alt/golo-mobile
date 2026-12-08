import { cities, places } from './catalog.js'
import { modes, routeKey, distanceKm, buildTimeline } from './route.js'
import { parsePrompt, createPlan } from './planner.js'
import { project, unproject } from './map.js'
import { labels } from './labels.js'

const root = document.querySelector('#app')
const dialog = document.querySelector('#dialog')
const STORAGE = 'golo-web:v1'
const defaults = {lang:'zh', trips:[], custom:[], favorites:[], checks:[], tripId:''}
let state
try { state = {...defaults, ...JSON.parse(localStorage.getItem(STORAGE))} } catch { state = {...defaults} }
const ui = {tab:'explore', cityId:state.trips.find(trip => trip.id === state.tripId)?.cityId || 'tokyo', day:0, filter:'all', selected:new Set(), query:'', prompt:'', pin:false}
const tx = (zh,en) => state.lang === 'zh' ? zh : en
const t = key => tx(...labels[key])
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

const icons = {explore:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4z"/>', itinerary:'<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6m-6 4h6m-6 4h3"/>', footprints:'<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12Z"/><circle cx="12" cy="9" r="2"/>', profile:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>', mark:'<path d="m5 18 5-12 3 5 6 1-14 6Z"/>', sparkle:'<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/>'}
const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`

function map(points, route = false) {
  const coords = points.map(item => ({...item,...project(city(),item)}))
  const current = ui.position && project(city(),ui.position)
  const shape = route && coords.length > 1 ? `<polyline points="${coords.map(point => point.x + ',' + point.y).join(' ')}" fill="none" stroke="#3478f6" vector-effect="non-scaling-stroke" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''
  return `<div class="map ${ui.pin && !route ? 'pin-mode' : ''}" data-map="${route ? 'route':'explore'}">
    <div class="river"></div><i class="park a"></i><i class="park b"></i>
    <svg class="map-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${shape}</svg>
    <span class="map-tag">${ui.pin && !route ? t('tapMap') : t('map')}</span>
    ${coords.map((point,i) => `<button type="button" class="pin ${ui.selected.has(point.id) ? 'picked':''}" data-act="place" data-value="${point.id}" style="--x:${point.x}%;--y:${point.y}%" aria-label="${title(point)}">${i+1}</button>`).join('')}
    ${current && current.x >= 0 && current.y >= 0 && current.x <= 100 && current.y <= 100 ? `<i class="current" style="--x:${current.x}%;--y:${current.y}%"></i>` : ''}
  </div>`
}

function explore() {
  const matches = Object.values(catalog()).filter(point => point.cityId === ui.cityId && (ui.filter === 'all' || point.category === ui.filter))
  const filters = ['all','sight','food','stay','shop','custom']
  return `<section class="hero"><div class="hero-art" aria-hidden="true"><i></i><i></i><i></i><svg viewBox="0 0 300 180"><path d="M-10 150C100 148 34 23 146 64S233 170 310 20" fill="none" stroke="#72a5f9" stroke-width="2" stroke-dasharray="5 7"/><circle cx="146" cy="64" r="8" fill="#3478f6" stroke="white" stroke-width="3"/><circle cx="260" cy="106" r="8" fill="#3478f6" stroke="white" stroke-width="3"/></svg></div>
  <div class="hero-content"><div class="kicker">${icon('sparkle')}${t('planner')}</div><h1>${t('hero')}</h1><form id="prompt-form"><label class="sr" for="prompt">${t('planner')}</label><textarea id="prompt" maxlength="300" placeholder="${t('prompt')}">${html(ui.prompt)}</textarea><button class="primary">${t('create')}</button></form></div></section>
  <div class="cols"><section class="card map-card"><div class="section-head"><div><div class="kicker">${t('explore')}</div><h2>${title(city())}</h2></div><div class="actions">${button('locate',t('current'))}${button('pin',ui.pin?t('cancel'):t('addPin'),'','soft')}</div></div>${map(matches)}
  <div class="actions filters">${filters.map(key => button('filter',t(key),key,ui.filter === key ? 'selected' : '')).join('')}</div>
  <div class="points">${matches.map((point,index) => `<div class="point"><span class="number">${index+1}</span><button data-act="place" data-value="${point.id}" class="point-name"><strong>${title(point)}</strong><small>${t(point.category)}</small></button><button type="button" data-act="pick" data-value="${point.id}" class="square ${ui.selected.has(point.id)?'selected':''}" aria-label="${t('selected')}" aria-pressed="${ui.selected.has(point.id)}">${ui.selected.has(point.id)?'✓':'+'}</button></div>`).join('') || `<p>${tx('暂无地点','No places yet')}</p>`}</div>
  ${ui.selected.size ? button('add',t('selected') + ' · ' + ui.selected.size,'','primary wide') : ''}</section>
  <aside><section class="card"><h2>${t('destinations')}</h2><input id="city-search" type="search" placeholder="${t('citySearch')}" aria-label="${t('citySearch')}" value="${html(ui.query)}"><div id="city-list">${cityList()}</div></section><section class="card"><h2>${t('trips')}</h2>${tripList()}</section></aside></div>`
}
function cityList() {
  const countries = {shanghai:tx('中国','China'),tokyo:tx('日本','Japan'),paris:tx('法国','France')}
  return cities.filter(item => (item.zh + ' ' + item.en).toLowerCase().includes(ui.query.trim().toLowerCase())).map(item => `<button class="city-row ${item.id === ui.cityId ? 'active' : ''}" data-act="city" data-value="${item.id}"><span class="city-thumb ${item.id}">${icon('footprints')}</span><span><strong>${title(item)}</strong><small>${countries[item.id]}</small></span></button>`).join('') || `<p class="empty">${tx('未找到城市','No matching cities')}</p>`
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
  return `<section class="card"><div class="section-head"><div class="flow"><div class="kicker">${t('trips')}</div><h1>${title(city())}</h1><p>${t('people')} ${active.people} · ${t('budget')} ${html(active.budget || '—')}</p></div><div class="actions">${button('plan',t('create'))}${button('replan',t('replan'),'','soft')}</div></div><div class="actions">${tripList()}</div><div class="days actions">${active.days.map((_,index) => button('day',t('day').replace('{n}',index+1) + ' · ' + dayDate(active.date,index),index,index === ui.day ? 'selected' : '')).join('')}</div></section>
  <div class="cols"><section class="card"><div class="section-head"><h2>${t('route')}</h2><div class="actions">${button('tab',t('explore'),'explore','soft')}${booking.stops.length > 2 ? button('adjust',t('adjust')) : ''}</div></div>
  ${map(booking.stops.map(stop => points[stop.placeId]),true)}
  <p class="caption">${visits.length ? visits.filter(checkFor).length + '/' + visits.length + ' · ' : ''}${next ? t('next') + ' · ' + title(points[next.placeId]) : visits.length ? t('finish') : t('noStops')}</p>
  ${booking.stops.map((stop,index) => {
    const point = points[stop.placeId]
    const leg = legs.get(routeKey(stop.id,booking.stops[index+1]?.id))
    return `<div class="stop" data-stop="${index}"><div class="point"><button type="button" draggable="true" class="grip" data-drag="${index}" aria-label="${tx('拖动排序','Drag to reorder')}">⠿</button><span class="number">${index+1}</span><button data-act="place" data-value="${point.id}" class="point-name"><strong>${title(point)}</strong><small>${t(point.category)}</small></button>${checkFor(stop) ? `<span class="pill">${t('done')}</span>` : ''}</div>
    <div class="actions compact">${index > 0 ? button('move',t('up'),index+':-1') + button('move',t('start'),index+':start') : ''}${index < booking.stops.length-1 ? button('move',t('down'),index+':1') + button('move',t('end'),index+':end') : ''}${button('must',t('must'),index,stop.required?'selected':'')}${button('remove',t('remove'),index)}</div>
    <div class="actions compact"><label>${t('duration')} <input class="numeric" type="number" min="0" max="720" data-minutes="${index}" value="${stop.minutes ?? point.minutes}"></label>${checkFor(stop) ? '' : button('check',t('check'),index,'soft') + button('gps',t('gps'),index)}</div>
    ${leg ? `<label class="leg"><select data-mode="${leg.id}" aria-label="${t('travel')}">${options(modes.map(mode => [mode,t(mode)]),leg.mode)}</select><span>${leg.km.toFixed(1)} km · ${leg.minutes} ${t('min')}</span></label>` : ''}</div>`
  }).join('')}<label class="rest">${t('rest')} · ${t('min')} <input class="numeric" type="number" min="0" max="720" data-minutes="rest" value="${booking.rest}"></label></section>
  <aside><section class="card"><h2>${t('timeline')}</h2><div class="metrics">${['travel','visit','meal','rest'].map(key => `<div><strong>${model[key]}</strong><small>${t(key)} · ${t('min')}</small></div>`).join('')}</div><p class="caption">${t('total')} · ${model.total} ${t('min')} · ${model.totalKm.toFixed(1)} km</p>${model.entries.map(entry => `<div class="time"><time>${String(Math.floor(entry.at/60)%24).padStart(2,'0')}:${String(entry.at%60).padStart(2,'0')}</time><span>${entry.placeId ? title(points[entry.placeId]) : entry.type === 'leg' ? t(entry.mode) : t('rest')}</span><small>${entry.minutes} ${t('min')}</small></div>`).join('')}</section></aside></div>`
}
function footprints() {
  const unique = new Set(state.checks.map(check => check.city))
  return `<section class="card"><h1>${t('footprints')}</h1><div class="metrics">${[[unique.size,tx('城市','Cities')],[state.checks.length,tx('打卡','Check-ins')],[new Set(state.checks.map(check => check.tripId+':'+check.day)).size,tx('打卡天数','Days checked in')]].map(([value,label]) => `<div><strong>${value}</strong><small>${label}</small></div>`).join('')}</div><p class="caption">${[...unique].map(id => title(cities.find(item => item.id === id))).join(' · ') || t('emptyChecks')}</p></section><div class="check-grid">${[...state.checks].reverse().map(check => `<article class="card"><h2>${catalog()[check.place] ? title(catalog()[check.place]) : html(check.title)}</h2><p class="caption">${html(check.date)} · ${t(check.method === 'gps' ? 'gps' : 'check')}</p>${check.photo ? `<img class="photo" src="${html(check.photo)}" alt="">` : ''}${check.note ? `<p>${html(check.note)}</p>` : ''}</article>`).join('')}</div>`
}
function profile() {
  const items = state.favorites.map(id => catalog()[id]).filter(Boolean)
  return `<section class="card"><h1>${t('profile')}</h1><div class="section-head"><h2>${t('language')}</h2>${button('lang',tx('English','简体中文'),'','soft')}</div></section><section class="card"><h2>${t('favorites')}</h2>${items.map(item => button('place',title(item),item.id,'city-row')).join('') || `<p class="empty">${tx('还没有收藏','No saved places yet')}</p>`}</section>`
}
const views = {explore,itinerary,footprints,profile}
function render() {
  document.documentElement.lang = tx('zh-CN','en')
  root.innerHTML = `<header class="top"><div class="top-inner"><div class="brand"><div class="brand-mark">${icon('mark')}</div><div><strong>GOLO <span>够游</span></strong><small>AI Global Travel Assistant</small></div></div><nav aria-label="${tx('主导航','Main navigation')}">${Object.keys(views).map(key => button('tab',icon(key) + '<span>'+t(key)+'</span>',key,key === ui.tab ? 'active':'')).join('')}</nav>${button('lang',tx('EN','中文'),'','language')}</div></header><main><div class="notice"><span></span>${t('demo')}</div>${views[ui.tab]()}</main>`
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
    ${point.category === 'custom' ? button('edit',t('edit'),id) + button('delete',t('remove'),id) : ''}</div>`)
}
function pinForm(point) {
  modal(t(point.id?'edit':'addPin'),`<input type="hidden" name="kind" value="pin"><div class="form-fields">
    <p class="caption">${point.latitude}, ${point.longitude}</p>
    ${['id','latitude','longitude'].map(key => `<input type="hidden" name="${key}" value="${html(point[key])}">`).join('')}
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
function addStops() {
  if (!trip() || trip().cityId !== ui.cityId) return plan()
  const existing = new Set(day().stops.map(stop => stop.placeId))
  for (const id of ui.selected) if (!existing.has(id)) day().stops.push({id:uid(),placeId:id})
  ui.selected.clear()
  save()
  toast(t('added'))
}
function activateTab(tab) {
  if (tab === 'itinerary' && trip() && ui.cityId !== trip().cityId) {
    ui.cityId = trip().cityId
    ui.selected.clear()
    ui.filter = 'all'
  }
  ui.pin = false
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
  pin() { ui.pin = !ui.pin; render() },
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
    ui.pin = false
    render()
    pinForm(unproject(city(),(event.clientX-bounds.left)/bounds.width,(event.clientY-bounds.top)/bounds.height))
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
    state.trips.unshift(newTrip)
    state.tripId = newTrip.id
    ui.day = 0; ui.selected.clear(); ui.cityId = newTrip.cityId; ui.pin = false; ui.tab = 'itinerary'
    window.scrollTo(0,0)
  } else if (fields.kind === 'pin') {
    if (!fields.name.trim()) return toast(t('invalid'))
    const previous = catalog()[fields.id]
    state.custom = state.custom.filter(point => point.id !== fields.id)
    state.custom.push({id:fields.id || uid(),cityId:previous?.cityId || ui.cityId,zh:fields.name.trim(),en:fields.name.trim(),
      latitude:Number(fields.latitude),longitude:Number(fields.longitude),category:'custom',minutes:45,note:fields.note})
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
