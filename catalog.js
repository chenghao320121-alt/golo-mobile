const cities = [
  ['shanghai','上海','Shanghai',31.2304,121.4737,'Asia/Shanghai'],
  ['tokyo','东京','Tokyo',35.6804,139.7690,'Asia/Tokyo'],
  ['paris','巴黎','Paris',48.8606,2.3376,'Europe/Paris'],
  ['hongkong','香港','Hong Kong',22.2935,114.1719,'Asia/Hong_Kong'],
  ['singapore','新加坡','Singapore',1.2900,103.8520,'Asia/Singapore'],
  ['london','伦敦','London',51.5080,-0.1275,'Europe/London'],
  ['newyork','纽约','New York',40.7540,-73.9800,'America/New_York'],
  ['sydney','悉尼','Sydney',-33.8602,151.2093,'Australia/Sydney']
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
  ],
  hongkong: [
    ['avenue','星光大道','Avenue of Stars','sight',22.2932,114.1750,50],
    ['museum','香港艺术馆','Hong Kong Museum of Art','sight',22.2934,114.1722,90],
    ['pier','中环天星码头','Central Star Ferry Pier','sight',22.2886,114.1600,35],
    ['market','中环街市','Central Market','food',22.2836,114.1550,45],
    ['hotel','尖沙咀示例酒店','Tsim Sha Tsui Demo Hotel','stay',22.2984,114.1736,0]
  ],
  singapore: [
    ['gardens','滨海湾花园','Gardens by the Bay','sight',1.2816,103.8636,120],
    ['merlion','鱼尾狮公园','Merlion Park','sight',1.2868,103.8545,30],
    ['gallery','新加坡国家美术馆','National Gallery Singapore','sight',1.2903,103.8518,100],
    ['hawker','麦士威熟食中心','Maxwell Food Centre','food',1.2804,103.8448,45],
    ['hotel','市政厅示例酒店','City Hall Demo Hotel','stay',1.2930,103.8529,0]
  ],
  london: [
    ['museum','大英博物馆','British Museum','sight',51.5194,-0.1270,150],
    ['westminster','威斯敏斯特宫','Palace of Westminster','sight',51.4995,-0.1248,50],
    ['park','圣詹姆斯公园','St James’s Park','sight',51.5021,-0.1345,50],
    ['market','博罗市场','Borough Market','food',51.5055,-0.0902,60],
    ['hotel','查令十字示例酒店','Charing Cross Demo Hotel','stay',51.5088,-0.1256,0]
  ],
  newyork: [
    ['park','中央公园','Central Park','sight',40.7711,-73.9742,100],
    ['moma','现代艺术博物馆','Museum of Modern Art','sight',40.7614,-73.9776,100],
    ['library','纽约公共图书馆','New York Public Library','sight',40.7532,-73.9822,45],
    ['market','切尔西市场','Chelsea Market','food',40.7424,-74.0061,60],
    ['hotel','中城示例酒店','Midtown Demo Hotel','stay',40.7568,-73.9851,0]
  ],
  sydney: [
    ['opera','悉尼歌剧院','Sydney Opera House','sight',-33.8568,151.2153,65],
    ['garden','皇家植物园','Royal Botanic Garden','sight',-33.8642,151.2166,80],
    ['observatory','悉尼天文台','Sydney Observatory','sight',-33.8595,151.2048,60],
    ['market','岩石区市集','The Rocks Markets','food',-33.8581,151.2087,50],
    ['hotel','环形码头示例酒店','Circular Quay Demo Hotel','stay',-33.8626,151.2098,0]
  ]
}

const places = Object.entries(placesByCity).flatMap(([cityId, entries]) =>
  entries.map(([key, zh, en, category, latitude, longitude, minutes]) =>
    ({id: cityId + '-' + key, cityId, zh, en, category, latitude, longitude, minutes}))
)

export { cities, places }
