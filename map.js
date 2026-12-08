function bounds(city) {
  return ['paris', 'london'].includes(city.id) ? [0.052, 0.025] : [0.031, 0.037]
}

function project(city, point) {
  const [width, height] = bounds(city)
  return {
    x: 50 + (point.longitude - city.longitude) / width * 50,
    y: 50 - (point.latitude - city.latitude) / height * 50
  }
}

function unproject(city, x, y) {
  const [width, height] = bounds(city)
  return {
    latitude: Number((city.latitude - (y - 0.5) * height * 2).toFixed(6)),
    longitude: Number((city.longitude + (x - 0.5) * width * 2).toFixed(6))
  }
}

export { project, unproject }
