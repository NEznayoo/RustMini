import { routes, onRoad, hitsCar } from '../client/routes.js'
import { tech, stations, distance, names } from '../client/items.js'
import { height, random, scale } from './worldGen.js'
import { consume, add } from './storage.js'

export function populate(w) {
  if (w.roadVersion === 1) return
  const lines = routes(w.seed),
    rand = random(w.seed + 774)
  w.objects = w.objects.filter((o) => o.kind !== 'cache')
  w.cars = []
  const samples = Object.keys(tech)
  for (const [k, line] of lines.entries()) {
    const n = Math.round((k ? 2 : 6) * scale)
    for (let i = 0; i < n; i++) {
      const start = Math.floor(
        ((i + 0.3 + rand() * 0.4) * (line.length - 1)) / n,
      )
      for (let j = 0; j < 20; j++) {
        const ix = start + Math.floor(j / 2) * (j % 2 ? -1 : 1)
        if (ix < 1 || ix >= line.length - 1) continue
        const { x, z } = line[ix],
          dx = line[ix + 1].x - line[ix - 1].x,
          dz = line[ix + 1].z - line[ix - 1].z
        const a = Math.atan2(-dz, dx),
          cs = Math.cos(a),
          sn = Math.sin(a)
        const offset = ((i + j) % 2 ? 1 : -1) * 4.2
        const car = {
          x: x + sn * offset,
          z: z + cs * offset,
          a,
          model: (i + k) % 3,
        }
        car.y = height(car.x, car.z, w.seed)
        const crate = { x: car.x - 3 * cs, z: car.z + 3 * sn }
        crate.y = height(crate.x, crate.z, w.seed)
        if (
          car.y < 0.8 ||
          crate.y < 0.6 ||
          onRoad(lines, car, 3.3) ||
          onRoad(lines, crate, 3.1) ||
          distance(car, { x: 0, z: 56 }) < 9 ||
          w.cars.some((c) => distance(c, car) < 19) ||
          [...w.parts, ...w.objects].some(
            (o) => distance(o, car) < 5 || distance(o, crate) < 3,
          )
        )
          continue
        w.cars.push(car)
        w.objects.push({
          ...crate,
          kind: 'cache',
          id: 'road-' + k + '-' + i,
          until: 0,
          sample: samples[(i + 3 * k) % samples.length],
        })
        break
      }
    }
  }
  w.nodes = w.nodes.filter(
    (o) =>
      !onRoad(lines, o, 3.6) &&
      !hitsCar(w.cars, o, 1.3) &&
      !w.objects.some((s) => s.kind === 'cache' && distance(o, s) < 1.9),
  )
  w.nodes.forEach((n, id) => (n.id = id))
  w.roadVersion = 1
}
export function collect(b, o, now) {
  if (o.until) return 'Контейнер пуст'
  const slots = structuredClone(b.slots)
  if (!add(slots, 'scrap', 12) || !add(slots, o.sample, 1))
    return 'Освободи две ячейки'
  b.slots = slots
  o.until = now + 120000
  return ''
}
export function learn(b, o, id, p) {
  if (
    !o ||
    !Object.hasOwn(stations, o.kind) ||
    Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) > 3
  )
    return 'Подойди к рабочему месту'
  if (
    typeof id !== 'string' ||
    !Object.hasOwn(tech, id) ||
    b.known.includes(id)
  )
    return 'Чертёж недоступен'
  const [level, cost, parent] = tech[id],
    lab = o.kind === 'lab'
  if (!lab && stations[o.kind] < level) return 'Недостаточный уровень верстака'
  if (!lab && parent && !b.known.includes(parent))
    return 'Сначала изучи предмет «' + names[parent] + '»'
  const slots = structuredClone(b.slots)
  if (lab && !consume(slots, id, 1))
    return 'Нужен образец в рюкзаке или на поясе'
  if (!consume(slots, 'scrap', lab ? cost / 2 : cost))
    return 'Недостаточно скрапа'
  b.slots = slots
  b.known.push(id)
  return ''
}
