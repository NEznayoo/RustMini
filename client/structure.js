import { reserved } from './sites.js'
import { routes, onRoad, hitsCar } from './routes.js'
import { height } from '../server/worldGen.js'
import { distance } from './items.js'
export const pieces = {
  base: ['Фундамент', 6],
  tri: ['Треугольник', 4],
  wall: ['Стена', 4],
  half: ['Полустена', 2],
  frame: ['Дверной проём', 3],
  door: ['Дверь', 6],
  window: ['Окно', 3],
  bars: ['Решётка', 2, 'metal'],
  ceiling: ['Потолок', 4],
  stairs: ['Лестница', 5],
  roof: ['Крыша', 5],
  tc: ['Шкаф', 12],
  garage: ['Подъёмная дверь', 5, 'metal'],
}
export const grades = ['Солома', 'Дерево', 'Камень', 'Металл', 'МВК']
export const materials = ['wood', 'wood', 'stone', 'metal', 'hq']
export const durability = [20, 100, 250, 500, 900],
  cost = [0, 5, 7, 3, 2]
export const isDoor = (o) => ['door', 'garage'].includes(o.kind)
export const base = (o) => o.kind === 'base' || o.kind === 'tri'
const side = (o) => ['wall', 'half', 'frame', 'window'].includes(o.kind)
export function local(o, p) {
  const dx = p.x - o.x,
    dz = p.z - o.z
  return [
    dx * Math.cos(o.a) - dz * Math.sin(o.a),
    dx * Math.sin(o.a) + dz * Math.cos(o.a),
  ]
}
export function inside(o, p) {
  const [x, z] = local(o, p)
  return (
    Math.max(Math.abs(x), Math.abs(z)) <= 1.501 &&
    (o.kind !== 'tri' || x + z <= 0)
  )
}
export function floorAt(parts, p, ground) {
  let y = ground
  for (const o of parts) {
    if (!inside(o, p)) continue
    if (base(o)) y = Math.max(y, o.y)
    if (o.kind === 'ceiling' && p.y > o.y + 2.25) y = Math.max(y, o.y + 2.9)
    if (o.kind === 'stairs' && Math.abs(local(o, p)[0]) < 0.7)
      y = Math.max(y, o.y + Math.ceil((1.5 - local(o, p)[1]) * 3) * 0.32)
  }
  return y
}
export function blocked(parts, p) {
  return parts.some((o) => {
    const [x, z] = local(o, p),
      h = p.y - o.y
    if (h > 2.76 || h < -1.7) return false
    if (o.kind === 'tc')
      return Math.abs(x) < 0.68 && Math.abs(z) < 0.58 && h < 1.8
    if (Math.abs(z) > 0.32 || Math.abs(x) > 1.65) return false
    if (isDoor(o)) return !o.open && Math.abs(x) < 0.8
    if (o.kind === 'frame') return Math.abs(x) > 0.46 || h > 0.4
    return side(o) && (o.kind !== 'half' || h < 1.32)
  })
}
export function cupboard(parts, p) {
  return parts
    .filter((o) => o.kind === 'tc' && distance(o, p) <= 12)
    .sort((a, b) => distance(a, p) - distance(b, p))[0]
}
export function project(parts, p, kind, rotation, seed, cars = [], sites = []) {
  const t = Math.max(
    0.65,
    Math.min(3.9, 1.56 / Math.max(0.1, -Math.tan(p.pitch))),
  )
  const aim = { x: p.x - t * Math.sin(p.yaw), z: p.z - t * Math.cos(p.yaw) }
  const x = Math.round(aim.x / 3) * 3,
    z = Math.round(aim.z / 3) * 3
  const o = {
    kind,
    x,
    z,
    y: height(x, z, seed) + 0.5,
    a: (rotation * Math.PI) / 2,
  }
  const bases = parts.filter(base)
  if (base(o)) {
    if (
      reserved(sites, o) ||
      onRoad(routes(seed), o, 4.85) ||
      hitsCar(cars, o, 2.15)
    )
      return null
    const neighbor = bases.find((s) => Math.abs(distance(s, o) - 3) < 0.01)
    if (neighbor) o.y = neighbor.y
    if (bases.some((s) => distance(s, o) < 2.9)) return null
    for (const dx of [-1.5, 1.5])
      for (const dz of [-1.5, 1.5]) {
        const h = height(x + dx, z + dz, seed)
        if (h < 0.2 || o.y - h < -0.02 || o.y - h > 1.65) return null
      }
    return o
  }
  const nearest = (list) =>
    list
      .filter((s) => distance(s, aim) < 2.25)
      .sort((a, b) => distance(a, aim) - distance(b, aim))[0]
  if (isDoor(o) || kind === 'bars') {
    const f = nearest(
      parts.filter(
        (s) =>
          s.kind === (kind === 'bars' ? 'window' : 'frame') &&
          !parts.some((j) => j.parent === s.id),
      ),
    )
    return f
      ? {
          ...o,
          x: f.x,
          z: f.z,
          y: f.y,
          a: f.a + (rotation % 2) * Math.PI,
          parent: f.id,
        }
      : null
  }
  const b = nearest(bases)
  if (!b) return null
  Object.assign(o, { x: b.x, z: b.z, y: b.y, parent: b.id })
  if (side(o)) {
    const edges = [
      [0, -1.5, 0],
      [-1.5, 0, Math.PI / 2],
      [0, 1.5, 0],
      [1.5, 0, Math.PI / 2],
    ]
    const e = nearest(
      edges
        .map(([dx, dz, a]) => ({ x: b.x + dx, z: b.z + dz, a }))
        .filter((e) => inside(b, e)),
    )
    if (!e || parts.some((s) => side(s) && distance(s, e) < 0.1)) return null
    Object.assign(o, e)
    o.a += (rotation % 2) * Math.PI
  } else {
    if (
      b.kind === 'tri' ||
      parts.some(
        (s) =>
          s.parent === b.id &&
          (s.kind === kind ||
            (['tc', 'stairs'].includes(kind) &&
              ['tc', 'stairs'].includes(s.kind))),
      )
    )
      return null
    if (
      kind === 'tc' &&
      parts.some((s) => s.kind === 'tc' && distance(s, o) < 24)
    )
      return null
  }
  return o
}
