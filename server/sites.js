import { height, random, scale } from './worldGen.js'
import { onRoad, routes } from '../client/routes.js'
import { reserved, cards, insideRoom, recycle } from '../client/sites.js'
import { add, consume } from './storage.js'
import { distance } from '../client/items.js'

const offsets = {
  panel: [-2.25, 3.55],
  reader: [2.25, 3.55],
  vault: [0, -5.7],
  supply: [-6.65, 4.4],
  barrel: [6.65, 4.4],
  recycler: [6.7, -2],
  refinery: [-6.7, -2],
}
export function installSites(w) {
  if (w.sites) {
    for (const o of w.objects)
      if (Object.hasOwn(offsets, o.kind)) {
        const s = w.sites[o.level],
          [dx, dz] = offsets[o.kind]
        o.x = s.x + dx
        o.z = s.z + dz
        o.y = height(o.x, o.z, w.seed)
      }
    return
  }
  const rand = random(w.seed + 47213),
    lines = routes(w.seed)
  w.sites = []
  for (let level = 0; level < 3; level++) {
    let best,
      score = Infinity
    for (let i = 0; i < 650; i++) {
      const x = (rand() - 0.5) * 122 * scale,
        z = (rand() - 0.5) * 122 * scale,
        c = { x, z }
      if (
        distance(c, { x: 0, z: 56 }) < 19 ||
        w.sites.some((o) => distance(o, c) < 29) ||
        onRoad(lines, c, 11) ||
        [...w.cars, ...w.objects, ...w.parts].some((o) => distance(o, c) < 12)
      )
        continue
      const y = height(x, z, w.seed)
      const hs = [-7, 0, 7].flatMap((a) =>
        [-7, 0, 7].map((b) => height(x + a, z + b, w.seed)),
      )
      if (Math.min(...hs) < 0.45) continue
      const value =
        (Math.max(...hs) - Math.min(...hs)) * 7 +
        distance(
          c,
          [
            { x: -18 * scale, z: 24 * scale },
            { x: 22 * scale, z: 18 * scale },
            { x: 12 * scale, z: -25 * scale },
          ][level],
        ) *
          0.5
      if (value < score) {
        score = value
        best = { x, y, z, level, open: false, powered: 0, closeAt: 0 }
      }
    }
    if (!best)
      throw Error(
        'Для локации недостаточно свободного места. Исходное сохранение не изменено.',
      )
    const s = best
    w.sites.push(s)
    function place(kind, items) {
      const [dx, dz] = offsets[kind]
      const x = s.x + dx,
        z = s.z + dz
      const o = {
        kind,
        x,
        z,
        y: height(x, z, w.seed),
        id: 'site' + level + kind,
        level,
        until: 0,
      }
      if (items) {
        o.refill = Object.entries(items).map(([id, qty]) => ({ id, qty }))
        o.loot = structuredClone(o.refill)
      }
      w.objects.push(o)
    }
    place('panel')
    place('reader')
    place(
      'vault',
      [
        { blue: 1, fuse: 1, scrap: 15, metal: 4 },
        { red: 1, fuse: 1, hq: 2, med: 1 },
        { drill: 1, hq: 5, scrap: 40, armor: 1 },
      ][level],
    )
    place('supply', {
      ...(level ? {} : { green: 1 }),
      fuse: 1,
      pills: 2,
      water: 2,
      gear: 1,
      wire: 1,
    })
    place('barrel', { crude: 4 })
    place('recycler')
    place('refinery')
  }
  w.nodes = w.nodes.filter((n) => !reserved(w.sites, n))
  w.nodes.forEach((n, id) => (n.id = id))
}
export function access(s, o, p, b, op, now) {
  if (o.kind === 'panel' && op === 'power') {
    if (s.powered > now) return 'Питание уже включено'
    if (!consume(b.slots, 'fuse', 1)) return 'Нужен предохранитель'
    s.powered = now + 90000
  } else if (o.kind === 'reader' && op === 'scan') {
    if (s.open) return 'Дверь уже открыта'
    if (s.powered <= now) return 'Включи щит слева от входа'
    if (!consume(b.slots, cards[s.level], 1))
      return 'Нужна карта подходящего цвета'
    s.open = true
    s.closeAt = now + 60000
  } else return 'Действие недоступно'
  return ''
}
export function closeGate(s, players, now) {
  if (
    !s.open ||
    now < s.closeAt ||
    players.some(
      (p) =>
        !p.dead &&
        Math.abs(p.x - s.x) < 5.85 &&
        p.z - s.z < 3.6 &&
        p.z - s.z > -7.35,
    )
  )
    return false
  s.open = false
  return true
}
export function processItem(b, id, kind) {
  const oil = kind === 'refinery'
  if (oil ? id !== 'crude' : !Object.hasOwn(recycle, id)) return false
  const copy = structuredClone(b.slots)
  if (!consume(copy, id, 1) || (oil && !consume(copy, 'wood', 1))) return false
  for (const [item, n] of Object.entries(oil ? { fuel: 3 } : recycle[id]))
    if (!add(copy, item, n)) return false
  b.slots = copy
  return true
}
export function takeLoot(o, b, a, now) {
  if (o.until || !o.loot?.length) return false
  if (a.index !== undefined) {
    const loot = o.loot[a.index]
    if (!Number.isInteger(a.index) || !loot || loot.id !== a.item) return false
    if (a.to !== undefined) {
      if (!Number.isInteger(a.to) || a.to < 0 || a.to >= 24 || b.slots[a.to])
        return false
      b.slots[a.to] = { ...loot }
    } else if (!add(b.slots, loot.id, loot.qty)) return false
    o.loot.splice(a.index, 1)
  } else {
    const n = o.loot.length
    o.loot = o.loot.filter((s) => !add(b.slots, s.id, s.qty))
    if (o.loot.length === n) return false
  }
  if (!o.loot.length && o.kind !== 'pack')
    o.until = now + (o.kind === 'vault' ? 300000 : 120000)
  return true
}
export function exposure(sites, p, b, gear) {
  const zone = sites.find((s) => distance(p, s) < 11)
  const rate = Math.max(0, ([0, 20, 45][zone?.level] || 0) - gear.rad)
  b.radiation = Math.max(
    0,
    Math.min(100, (b.radiation || 0) + (rate ? rate / 20 : -1)),
  )
  b.zone = zone?.level ?? -1
  return b.radiation > 20 ? b.radiation / 44 : 0
}
