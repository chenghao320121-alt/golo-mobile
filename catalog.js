const cities = [
  ['shanghai','上海','Shanghai',31.2304,121.4737,'Asia/Shanghai'],
  ['tokyo','东京','Tokyo',35.6804,139.7690,'Asia/Tokyo'],
  ['paris','巴黎','Paris',48.8606,2.3376,'Europe/Paris']
].map(([id, zh, en, latitude, longitude, timezone]) => ({id, zh, en, latitude, longitude, timezone}))

const placesByCity = {
  shanghai: [
    ['bund','外滩','The Bund','sight',31.2402,121.4905,75],
    ['garden','豫园','Yu Garden','sight',31.2272,121.4920,75],
    ['food','南翔馒头店','Nanxiang Steamed Bun Restaurant','food',31.2274,121.4914,45],
    ['hotel','人民广场示例酒店','People’s Square Demo Hotel','stay',31.2320,121.4754,0],
    ['shop','南京东路','East Nanjing Road','shop',31.2374,121.4801,60]
  ],
  tokyo: [
    ['senso','浅草寺','Sensō-ji','sight',35.7148,139.7967,75],
    ['ueno','上野公园','Ueno Park','sight',35.7156,139.7745,90],
    ['food','筑地场外市场','Tsukiji Outer Market','food',35.6655,139.7708,45],
    ['hotel','东京站示例酒店','Tokyo Station Demo Hotel','stay',35.6813,139.7661,0],
    ['shop','银座','Ginza','shop',35.6718,139.7650,60]
  ],
  paris: [
    ['louvre','卢浮宫','The Louvre','sight',48.8606,2.3376,120],
    ['tower','埃菲尔铁塔','Eiffel Tower','sight',48.8584,2.2945,90],
    ['food','玛黑区餐饮街区','Le Marais Dining District','food',48.8577,2.3588,45],
    ['hotel','歌剧院区示例酒店','Opéra District Demo Hotel','stay',48.8710,2.3311,0],
    ['shop','香榭丽舍大街','Champs-Élysées','shop',48.8698,2.3077,60]
  ]
}

const places = Object.entries(placesByCity).flatMap(([cityId, entries]) =>
  entries.map(([key, zh, en, category, latitude, longitude, minutes]) =>
    ({id: cityId + '-' + key, cityId, zh, en, category, latitude, longitude, minutes}))
)

export { cities, places }
