const modes = ['walk', 'metro', 'bus', 'drive', 'taxi', 'bike']
const profiles = {
  walk: [4.5, 1.15, 0], metro: [29, 1.35, 11], bus: [16, 1.35, 7],
  drive: [30, 1.3, 4], taxi: [30, 1.3, 5], bike: [14, 1.2, 0]
}

function distanceKm(from, to) {
  const rad = Math.PI / 180
  const latitude = (to.latitude - from.latitude) * rad
  const longitude = (to.longitude - from.longitude) * rad
  const a = Math.sin(latitude / 2) ** 2 +
    Math.cos(from.latitude * rad) * Math.cos(to.latitude * rad) * Math.sin(longitude / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
}

function routeKey(from, to) {
  return from + '>' + to
}

function buildTimeline(day, catalog) {
  let elapsed = 9 * 60
  let travel = 0
  let visit = 0
  let meal = 0
  let rest = 0
  let walkingKm = 0
  let totalKm = 0
  const entries = []
  const stops = day.stops.filter(stop => catalog[stop.placeId])
  function add(entry) {
    entries.push({ ...entry, at: elapsed })
    elapsed += entry.minutes
  }
  stops.forEach((stop, index) => {
    const place = catalog[stop.placeId]
    if (index) {
      const previous = stops[index - 1]
      const key = routeKey(previous.id, stop.id)
      const mode = day.modes[key] || 'walk'
      const [speed, factor, wait] = profiles[mode]
      const km = distanceKm(catalog[previous.placeId], place) * factor
      const minutes = km < 0.005 ? 0 : Math.ceil(km * 60 / speed + wait)
      travel += minutes
      totalKm += km
      if (mode === 'walk') walkingKm += km
      add({ id: key, type: 'leg', mode, km, minutes, from: previous.placeId, to: place.id })
    }
    const minutes = stop.minutes ?? place.minutes
    const type = place.category === 'food' ? 'meal' : 'visit'
    if (type === 'meal') meal += minutes
    else visit += minutes
    add({ id: stop.id, type, placeId: place.id, minutes, required: Boolean(stop.required) })
  })
  if (stops.length && day.rest) {
    rest = day.rest
    add({ id: 'rest', type: 'rest', minutes: rest })
  }
  return { entries, travel, visit, meal, rest, walkingKm, totalKm, total: elapsed - 540 }
}

export { modes, distanceKm, routeKey, buildTimeline }

export const routeVariants = ['walk', 'drive', 'transit']

export function withRouteVariant(day, catalog, variant) {
  if (!routeVariants.includes(variant)) throw new Error('Unsupported route variant')
  const modes = {}
  day.stops.slice(1).forEach((stop, index) => {
    const from = day.stops[index]
    const distance = distanceKm(catalog[from.placeId], catalog[stop.placeId])
    modes[routeKey(from.id, stop.id)] = variant === 'transit' ? (distance >= 2 ? 'metro' : 'bus') : variant
  })
  return { ...day, modes }
}

export function withHotel(day, placeId, stopId, previousPlaceId = null) {
  const existing = day.stops.find(stop => stop.placeId === placeId)
  const stops = day.stops.filter(stop => stop.placeId !== placeId && stop.placeId !== previousPlaceId)
  return { ...day, hotelId:placeId, stops:[{ ...existing, id:existing?.id || stopId, placeId, minutes:0 }, ...stops] }
}
