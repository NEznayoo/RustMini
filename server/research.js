import { tech, stations, distance, names } from '../client/items.js'
import { height, random, scale } from './worldGen.js'
import { consume, add } from './storage.js'

export function populate(w) {
  if (w.salvage) return
  const rand = random(w.seed + 774)
  const samples = Object.keys(tech)
  for (let i = 0; i < 120 * scale ** 2; i++) {
    const x = i === 0 ? 5 : (rand() - 0.5) * 166 * scale,
      z = i === 0 ? 56 : (rand() - 0.5) * 166 * scale,
      y = height(x, z, w.seed)
    if (
      y < 0.45 ||
      [...w.objects, ...w.nodes, ...w.parts].some(
        (o) => distance(o, { x, z }) < 1.6,
      )
    )
      continue
    w.objects.push({
      kind: 'cache',
      id: 'cache' + i,
      x,
      y,
      z,
      until: 0,
      sample: samples[i % samples.length],
    })
  }
  w.salvage = true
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
