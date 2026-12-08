import { cities, places } from './catalog.js'

function parsePrompt(prompt) {
  const city = cities.find(item => prompt.includes(item.zh) || new RegExp('\\b' + item.en + '\\b', 'i').test(prompt))
  const numbers = '一二三四五六七八九'
  function read(match) {
    if (!match) return undefined
    const value = match[1]
    if (value === '两') return 2
    if (value === '十') return 10
    if (numbers.includes(value)) return numbers.indexOf(value) + 1
    return Number(value)
  }
  return {
    cityId: city?.id,
    days: read(prompt.match(/(\d+|[一二两三四五六七八九十])\s*(?:天|days?\b)/i)),
    people: read(prompt.match(/(\d+|[一二两三四五六七八九十])\s*(?:人|people\b|travelers?\b)/i)),
    budget: prompt.match(/(?:预算|budget)\s*[:：]?\s*([¥￥$€]?\s*\d+(?:[,.]\d+)*(?:\s*(?:元|CNY|USD|EUR|JPY))?)/i)?.[1]
  }
}

function createPlan(input) {
  const hotel = places.find(place => place.cityId === input.cityId && place.category === 'stay')
  const choices = places.filter(place => place.cityId === input.cityId && place.category !== 'stay')
  const interests = input.preference + ' ' + input.prompt
  const preferred = /美食|food/i.test(interests) ? 'food' : /购物|shop/i.test(interests) ? 'shop' : 'sight'
  choices.sort((a, b) => Number(b.category === preferred) - Number(a.category === preferred))
  return {
    ...input,
    id: 'trip-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    days: Array.from({ length: input.days }, (_, index) => ({
      rest: 15,
      modes: {},
      stops: [hotel, ...choices.slice(index * 2, index * 2 + 2)].filter(Boolean)
        .map((place, sequence) => ({ id: 'stop-' + sequence, placeId: place.id }))
    }))
  }
}

export { parsePrompt, createPlan }
