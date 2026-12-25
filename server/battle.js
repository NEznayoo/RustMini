import { weapons, firearms } from '../client/arsenal.js'
import { distance, count, protection, names } from '../client/items.js'
import { siteCollision } from '../client/sites.js'
import { hitsCar } from '../client/routes.js'
import { blocked, inside, base } from '../client/structure.js'
import { height, random, scale } from './worldGen.js'
import { eye, radius } from './combat.js'
import { consume, add } from './storage.js'

const stats = {
  boar: [72, 3, 7],
  deer: [55, 5, 0],
  wolf: [64, 4.6, 9],
  bear: [165, 3.8, 19],
  guard: [95, 2, 12],
}
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export function hitZone(p, q) {
  const h = (q.y - p.y) / (p.low ? 0.69 : 1),
    d = distance(p, q)
  if (p.kind && p.kind !== 'guard')
    return h >= 0 && h < (p.kind === 'bear' ? 1.6 : 1.25) && d < 0.62 ? 1 : 0
  if (h < 0 || h > 1.88) return 0
  if (h >= 1.4) return d <= 0.25 ? 2 : 0
  if (h >= 0.68 && d <= 0.29) return 1
  return d <= (h >= 0.68 ? 0.43 : 0.245) ? 0.65 : 0
}
export function advance(q, dt) {
  q.x += q.vx * dt
  q.z += q.vz * dt
  q.y += q.vy * dt - 4.905 * dt * dt
  q.vy -= 9.81 * dt
}
export function fire(b, p, explosive) {
  const id = b.slots[p.slot]?.id
  if (b.dead || !Object.hasOwn(weapons, id)) return
  const [speed, damage, delay, ammo, kick, blast] = weapons[id]
  const special = explosive && firearms.includes(id),
    item = special ? 'explosive' : ammo
  if (!consume(b.slots, item, 1)) return { error: 'Нужно · ' + names[item] }
  const horiz = speed * Math.cos(p.pitch)
  return {
    id,
    owner: p.id,
    x: p.x,
    y: eye(p),
    z: p.z,
    vx: -Math.sin(p.yaw) * horiz,
    vy: speed * Math.sin(p.pitch),
    vz: -Math.cos(p.yaw) * horiz,
    delay,
    kick,
    damage,
    blast: special ? 1.35 : blast,
    quiet: firearms.includes(id) && !!count(b.slots, 'suppressor'),
    life: 5,
  }
}
export function cover(w, q) {
  return (
    w.parts.find((o) => {
      if (distance(o, q) > 2.3) return false
      const h = q.y - o.y
      if (base(o)) return inside(o, q) && h <= 0 && h >= -2
      if (['ceiling', 'roof'].includes(o.kind))
        return inside(o, q) && Math.abs(h - 2.8) < 0.22
      return h >= 0 && blocked([o], q)
    }) ||
    q.y <= height(q.x, q.z, w.seed) ||
    siteCollision(w.sites, q) ||
    w.cars.some((c) => q.y < c.y + 1.6 && hitsCar([c], q, 0)) ||
    w.nodes.some(
      (n) =>
        !n.until &&
        Math.abs(q.x - n.x) < 1 &&
        q.y < n.y + (n.type === 'wood' ? 4 : 1.4) &&
        distance(n, q) < radius(n),
    )
  )
}
export function populateCreatures(w) {
  const rand = random(w.seed + 1903),
    list = []
  function spawn(kind, anchor) {
    for (let j = 0; j < 100; j++) {
      const x = anchor
          ? anchor.x + rand() * 12 - 6
          : (rand() - 0.5) * 140 * scale,
        z = anchor ? anchor.z + rand() * 8 + 3 : (rand() - 0.5) * 140 * scale,
        y = height(x, z, w.seed),
        p = { x, y, z }
      if (
        y < 0.45 ||
        distance(p, { x: 0, z: 56 }) < 19 ||
        cover(w, { ...p, y: y + 0.5 }) ||
        list.some((o) => distance(o, p) < 2)
      )
        continue
      list.push({
        ...p,
        id: 'mob' + list.length,
        home: p,
        kind,
        hp: stats[kind][0],
        yaw: rand() * 6.28,
        turn: 0,
        attack: 0,
      })
      break
    }
  }
  for (let i = 0; i < Math.round(4 * scale); i++)
    for (const type of ['boar', 'wolf', 'bear', 'deer']) spawn(type)
  for (const site of w.sites) spawn('guard', site)
  for (const car of w.cars.slice(0, 2)) spawn('guard', car)
  return list
}
export function battle(w, io, online, camp, build) {
  const mobs = populateCreatures(w),
    shots = []
  let serial = 0
  function addShot(q) {
    q.serial = ++serial
    shots.push(q)
    io.emit('projectile', q)
  }
  function hurt(t, damage, owner) {
    if (t.dead) return
    const v = online.get(t.id)
    const b = v ? w.players[v.key] : t
    b.hp -= damage * (v ? 1 - protection(b.slots).guard / 100 : 1)
    if (b.hp <= 0) {
      if (v) camp.die(v)
      else {
        t.dead = true
        t.returnAt = Date.now() + 95000
        t.gone = false
      }
    } else if (v) camp.sync(v)
    if (online.has(owner))
      io.to(owner).emit(
        'message',
        (b.hp <= 0 ? 'Цель повержена' : 'Попадание') +
          ' · ' +
          Math.round(damage),
      )
  }
  function harvest(v, t, id) {
    const b = w.players[v.key],
      copy = structuredClone(b.slots)
    const loot =
      t.kind === 'guard'
        ? { scrap: 10, round: 12, metal: 2 }
        : { meat: t.kind === 'bear' ? 5 : 2, leather: 3, fat: 2, bone: 3 }
    for (const [item, n] of Object.entries(loot))
      if (
        !add(copy, item, n * (id === 'boneknife' && t.kind !== 'guard' ? 2 : 1))
      )
        return io.to(v.p.id).emit('message', 'Освободи место в рюкзаке')
    b.slots = copy
    t.gone = true
    camp.sync(v)
    io.to(v.p.id).emit('message', 'Добыча получена')
  }
  function impact(q, t, zone, wall, targets) {
    if (q.blast) {
      io.emit('burst', { x: q.x, y: q.y, z: q.z })
      for (const a of targets) {
        const d = range({ ...a, y: a.y + 0.8 }, q)
        if (d < q.blast) hurt(a, q.damage * (1 - (0.65 * d) / q.blast), q.owner)
      }
      for (const o of [...w.parts]) {
        const d = range({ ...o, y: o.y + (base(o) ? 0 : 1.3) }, q)
        if (o === wall || d < q.blast)
          build.damage(o, o === wall ? q.damage : q.damage * (1 - d / q.blast))
      }
    } else if (t) hurt(t, q.damage * zone, q.owner)
    else if (wall?.id)
      build.damage(wall, Math.max(1, Math.floor(q.damage * 0.08)))
  }
  function connect(socket, v) {
    let next = 0
    const { p, key } = v,
      b = w.players[key]
    socket.on('fire', (special) => {
      const now = Date.now()
      if (now < next) return
      const q = fire(b, p, special === true)
      if (!q) return
      if (q.error) {
        next = now + 450
        return socket.emit('message', q.error)
      }
      next = now + q.delay
      p.swing++
      camp.sync(v)
      addShot(q)
    })
    v.melee = () => {
      const id = b.slots[p.slot]?.id
      const q = {
        x: p.x,
        y: eye(p),
        z: p.z,
        vx: -Math.sin(p.yaw) * Math.cos(p.pitch),
        vz: -Math.cos(p.yaw) * Math.cos(p.pitch),
        vy: Math.sin(p.pitch),
      }
      for (let i = 0; i < 29; i++) {
        q.x += q.vx * 0.1
        q.y += q.vy * 0.1
        q.z += q.vz * 0.1
        const wall = cover(w, q)
        if (wall?.id) {
          build.damage(wall, { axe: 7, pick: 8, saw: 12, drill: 13 }[id] || 2)
          return true
        }
        if (wall) return false
        for (const t of [...mobs, ...[...online.values()].map((u) => u.p)]) {
          if (t === p || t.gone) continue
          if (t.dead) {
            if (t.kind && distance(q, t) < 0.8 && Math.abs(q.y - t.y) < 0.8) {
              harvest(v, t, id)
              return true
            }
            continue
          }
          const mult = hitZone(t, q)
          if (mult) {
            hurt(t, (id === 'tool' ? 12 : 25) * mult, p.id)
            return true
          }
        }
      }
      return false
    }
  }
  function think(t, players, now) {
    const [hp, speed, power] = stats[t.kind]
    if (t.dead) {
      if (now >= t.returnAt)
        Object.assign(t, t.home, { dead: false, gone: false, hp })
      return
    }
    const guard = t.kind === 'guard',
      deer = t.kind === 'deer'
    let target,
      dist = guard ? 18 : deer ? 12 : 9
    for (const p of players) {
      const d = distance(t, p)
      if (!p.dead && d < dist && distance(t, t.home) < 27) {
        const n = Math.ceil(d * 3)
        let clear = true
        for (let i = 1; i < n; i++) {
          const a = i / n
          if (
            cover(w, {
              x: t.x + (p.x - t.x) * a,
              z: t.z + (p.z - t.z) * a,
              y: t.y + 1 + (p.y - t.y) * a,
            })
          ) {
            clear = false
            break
          }
        }
        if (clear) {
          target = p
          dist = d
        }
      }
    }
    if (target)
      t.yaw = Math.atan2(t.x - target.x, t.z - target.z) + (deer ? Math.PI : 0)
    else if (distance(t, t.home) > 7)
      t.yaw = Math.atan2(t.x - t.home.x, t.z - t.home.z)
    else if (now > t.turn) {
      t.turn = now + 3000
      t.yaw += Math.random() * 4 - 2
    }
    if (target && !deer && dist < (guard ? 15 : 1.4)) {
      if (now > t.attack) {
        t.attack = now + (guard ? 1750 : 1200)
        if (guard) {
          const pitch = Math.atan2(target.y + 1.1 - t.y - 1.6, dist) + 0.015
          const q = fire(
            {
              slots: [
                { id: 'revolver', qty: 1 },
                { id: 'round', qty: 1 },
              ],
            },
            { ...t, slot: 0, pitch },
            false,
          )
          q.damage = power
          addShot(q)
        } else if (Math.abs(target.y - t.y) < 1.6) hurt(target, power, t.id)
      }
      return
    }
    const step = target ? speed * 0.1 : 0.085,
      x = t.x - Math.sin(t.yaw) * step,
      z = t.z - Math.cos(t.yaw) * step,
      y = height(x, z, w.seed)
    if (
      y > 0.25 &&
      !cover(w, { x, y: y + 0.6, z }) &&
      distance({ x, z }, { x: 0, z: 56 }) > 12
    )
      Object.assign(t, { x, y, z })
    else t.yaw += 1.8
  }
  let tick = 0
  setInterval(() => {
    if (!online.size) {
      shots.length = 0
      return
    }
    const players = [...online.values()].map((v) => v.p),
      targets = [...players, ...mobs]
    if (++tick % 4 === 0) {
      for (const t of mobs) think(t, players, Date.now())
      io.emit(
        'wild',
        mobs
          .filter((t) => !t.gone)
          .map(({ id, x, y, z, yaw, kind, dead }) => ({
            id,
            x,
            y,
            z,
            yaw,
            kind,
            dead,
          })),
      )
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const q = shots[i],
        steps = Math.ceil((Math.hypot(q.vx, q.vy, q.vz) * 0.025) / 0.14)
      if ((q.life -= 0.025) <= 0) {
        shots.splice(i, 1)
        continue
      }
      for (let j = 0; j < steps; j++) {
        advance(q, 0.025 / steps)
        const wall = cover(w, q),
          t =
            !wall &&
            targets.find((a) => !a.dead && a.id !== q.owner && hitZone(a, q))
        if (wall || t) {
          impact(q, t, t && hitZone(t, q), wall, targets)
          shots.splice(i, 1)
          io.emit('stopShot', q.serial)
          break
        }
      }
    }
  }, 25).unref()
  return connect
}
