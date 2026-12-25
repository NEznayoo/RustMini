import {
  installSites,
  access,
  closeGate,
  processItem,
  takeLoot,
  exposure,
} from './sites.js'
import { insideRoom, reserved } from '../client/sites.js'
import { routes, onRoad, hitsCar } from '../client/routes.js'
import { populate, learn } from './research.js'
import { tier, stations, names, restriction } from '../client/items.js'
import { floorAt, blocked, base, inside } from '../client/structure.js'
import { allowed } from './building.js'
import { random, height, biome, scale } from './worldGen.js'
import { add, consume, profile, craft, swap } from './storage.js'
import { builds, distance, protection } from '../client/items.js'
import { randomUUID } from 'node:crypto'

export function prepare(w) {
  w.parts ??= []
  w.objects ??= []
  populate(w)
  installSites(w)
  for (const o of w.objects)
    if (o.kind === 'cache') {
      o.refill ??= [
        { id: 'scrap', qty: 12 },
        { id: o.sample, qty: 1 },
      ]
      o.loot ??= structuredClone(o.refill)
    }
  for (const key of Object.keys(w.players))
    w.players[key] = profile(w.players[key])
  if (!w.plantsV3) {
    let index = 0
    for (const n of w.nodes)
      if (w.version !== 3 && n.type === 'stone' && ++index % 3 === 0)
        n.type = 'ore'
    w.plantsV3 = true
  }
  const lines = routes(w.seed)
  const inForest = (b) =>
    !reserved(w.sites, b) &&
    !onRoad(lines, b, 3.25) &&
    !hitsCar(w.cars, b, 1) &&
    !w.objects.some((o) => o.kind === 'cache' && distance(o, b) < 1.45) &&
    biome(b.x, b.z, b.y) === 'Лес' &&
    b.z > -22 * scale + 1 &&
    b.x < 24 * scale - 1
  if (w.bushes) {
    w.bushes = w.bushes.filter(inForest)
    w.bushes.forEach((b, i) => (b.crop ??= i % 2 ? 'berry' : 'cloth'))
    return
  }
  const rand = random(w.seed + 31)
  w.bushes = []
  for (let i = 0; i < 450 * scale ** 2; i++) {
    const x = [-1.6, -2.8, 1.3][i] ?? (rand() * 168 - 84) * scale,
      z = [54.6, 57.4, 58][i] ?? (rand() * 168 - 84) * scale
    const y = height(x, z, w.seed)
    if (
      inForest({ x, y, z }) &&
      !w.nodes.some((n) => distance({ x, z }, n) < 1.5)
    )
      w.bushes.push({
        id: 'b' + i,
        x,
        y,
        z,
        kind: 'bush',
        crop: i < 2 || i % 2 === 1 ? 'cloth' : 'berry',
        until: 0,
      })
  }
}
export function processStation(o) {
  if (!o.lit) return false
  if (!o.burn) {
    if (!o.fuel) {
      o.lit = false
      return true
    }
    o.fuel--
    o.burn = 12
  }
  o.burn--
  if (o.input && ++o.progress >= 6) {
    o.progress = 0
    o.input--
    o.output++
  }
  if (!o.burn && !o.fuel) o.lit = false
  return true
}
export function camp(w, io, online, phase) {
  prepare(w)
  const lines = routes(w.seed)
  const view = ({ owner, ...o }, key) => ({ ...o, mine: owner === key })
  function snapshot(socket, key) {
    socket.emit('camp', {
      objects: w.objects.map((o) => view(o, key)),
      bushes: w.bushes,
      now: Date.now(),
    })
  }
  function changed(o) {
    for (const [id, v] of online) io.to(id).emit('object', view(o, v.key))
  }
  function create(kind, pos, key, extra = {}) {
    const obj = {
      kind,
      id: randomUUID(),
      x: pos.x,
      y: pos.y,
      z: pos.z,
      owner: key,
      ...extra,
    }
    w.objects.push(obj)
    changed(obj)
    return obj
  }
  function sync(v) {
    const b = w.players[v.key]
    v.p.gear = b.slots.slice(24).map((s) => s?.id)
    v.p.dead = b.dead
    io.to(v.p.id).emit('bag', b)
  }
  function die(v) {
    const b = w.players[v.key],
      p = v.p
    if (b.dead) return
    b.death = { x: p.x, z: p.z }
    b.radiation = 0
    b.hp = 0
    b.dead = true
    const loot = b.slots.filter((s) => s && s.id !== 'tool')
    if (loot.length) create('pack', p, v.key, { loot })
    b.slots = profile().slots
    sync(v)
  }
  function connect(socket, v) {
    const { key, p } = v,
      b = w.players[key]
    snapshot(socket, key)
    sync(v)
    const fail = (msg = 'Действие недоступно') => socket.emit('message', msg)
    socket.on('action', (a) => {
      if (!a || typeof a !== 'object') return
      const { op, id, i } = a,
        now = Date.now(),
        o = w.objects.find((o) => o.id === id)
      const slots = b.slots
      if (b.dead) {
        if (op !== 'spawn') return
        if (id && (o?.kind !== 'bed' || o.owner !== key || o.ready > now))
          return fail('Спальник недоступен')
        if (o) {
          o.ready = now + 300000
          changed(o)
        }
        const x = o?.x ?? 0,
          z = o?.z ?? 56
        Object.assign(p, {
          x,
          z,
          y: o?.y ?? height(x, z, w.seed),
          low: false,
          slot: 0,
        })
        Object.assign(b, { hp: 100, food: 80, water: 80, dead: false })
        socket.emit('spawn', p)
        sync(v)
        return
      }
      if (op === 'giveUp') return die(v)
      if (op === 'move') {
        if (!swap(slots, i, a.to, a.half))
          return fail('Нет места или неподходящий слот')
      } else if (op === 'craft') {
        const level = tier(w.objects, p)
        if (typeof id !== 'string') return
        const msg = restriction(b, id, level)
        if (msg) return fail(msg)
        if (!craft(b, id, level))
          return fail('Проверь материалы и свободное место')
      } else if (op === 'learn') {
        const msg = learn(b, o, a.tech, p)
        if (msg) return fail(msg)
        socket.emit('message', 'Изучено · ' + names[a.tech])
      } else if (op === 'pick') {
        const plant = w.bushes.find((t) => t.id === id)
        if (
          !plant ||
          plant.until ||
          distance(plant, p) > 2.8 ||
          w.parts.some((o) => base(o) && inside(o, plant))
        )
          return fail()
        const copy = structuredClone(slots)
        if (!add(copy, plant.crop, plant.crop === 'cloth' ? 6 : 3))
          return fail('Рюкзак полон')
        b.slots = copy
        plant.until = now + 65000
        io.emit('plant', plant)
        socket.emit('message', plant.crop === 'cloth' ? '+6 ткани' : '+3 ягоды')
      } else if (op === 'use') {
        if (!Number.isInteger(i) || i < 0 || i >= 24 || !slots[i]) return
        const item = slots[i].id
        if (builds.includes(item)) {
          const x = p.x - 1.8 * Math.sin(p.yaw),
            z = p.z - 1.8 * Math.cos(p.yaw),
            y = floorAt(w.parts, { x, z, y: p.y }, height(x, z, w.seed))
          if (
            reserved(w.sites, { x, z }) ||
            onRoad(lines, { x, z }, 3.4) ||
            hitsCar(w.cars, { x, z }, 1) ||
            !allowed(w.parts, { x, z }, key) ||
            blocked(w.parts, { x, y, z }) ||
            y < 0.3 ||
            Math.abs(p.y - y) > 1 ||
            [...w.nodes, ...w.objects].some((n) => distance(n, { x, z }) < 1.34)
          )
            return fail('Нужна свободная суша впереди')
          create(
            item,
            { x, y, z },
            key,
            Object.hasOwn(stations, item)
              ? {}
              : item === 'bed'
                ? { ready: 0 }
                : {
                    fuel: 0,
                    burn: 0,
                    input: 0,
                    output: 0,
                    lit: false,
                    progress: 0,
                  },
          )
        } else if (item === 'water' || item === 'pills') {
          b.radiation = Math.max(
            0,
            (b.radiation || 0) - (item === 'pills' ? 50 : 16),
          )
          if (item === 'water') b.water = Math.min(100, b.water + 40)
        } else if (
          ['berry', 'steak', 'meal', 'bandage', 'med'].includes(item)
        ) {
          const food =
            item === 'steak'
              ? 55
              : item === 'meal'
                ? 35
                : item === 'berry'
                  ? 12
                  : 0
          b.food = Math.min(100, b.food + food)
          b.water = Math.min(100, b.water + (food ? 18 : 0))
          b.hp = Math.min(
            100,
            b.hp + (food ? food * 0.4 : item === 'med' ? 65 : 30),
          )
        } else return fail('Этот материал нужен для крафта')
        if (!--slots[i].qty) slots[i] = null
      } else {
        if (!o || distance(p, o) > 3.2) return fail('Подойди ближе')
        if (o.loot) {
          if (o.kind === 'vault' && !insideRoom(w.sites[o.level], p))
            return fail('Зайди внутрь склада')
          if (op !== 'take' || !takeLoot(o, b, a, now))
            return fail('Проверь место и содержимое')
          if (o.kind === 'pack' && !o.loot.length) {
            w.objects.splice(w.objects.indexOf(o), 1)
            io.emit('remove', id)
            return sync(v)
          }
        } else if (o.kind === 'reader' || o.kind === 'panel') {
          const site = w.sites[o.level]
          const msg = access(site, o, p, b, op, now)
          if (msg) return fail(msg)
          io.emit('sites', w.sites)
          socket.emit(
            'message',
            op === 'power'
              ? 'Питание на 90 секунд'
              : 'Дверь открыта на 60 секунд',
          )
        } else if (o.kind === 'refinery' || o.kind === 'recycler') {
          if (op !== 'process' || !processItem(b, a.item, o.kind))
            return fail('Проверь материалы и свободные ячейки')
          socket.emit('message', 'Готово · результат в инвентаре')
        } else if (Object.hasOwn(stations, o.kind)) return
        else if (o.kind === 'bed') {
          const friend = online.get(a.friend)
          if (op !== 'gift' || o.owner !== key || !friend || friend === v)
            return fail()
          o.owner = friend.key
          io.to(friend.p.id).emit('message', 'Тебе передали спальник')
        } else {
          const kiln = o.kind === 'kiln'
          if (op === 'oil') {
            if (!consume(slots, 'fuel', 1)) return fail('Нужно топливо')
            o.fuel += 4
          } else if (op === 'meat' && !kiln) {
            if ((o.input || o.output) && !o.meat)
              return fail('Сначала забери ягоды')
            if (!consume(slots, 'meat', 1)) return fail('Нет мяса')
            o.meat = true
            o.input++
          } else if (op === 'fuel' || op === 'input') {
            if (op === 'input' && o.meat) return fail('Сначала забери жаркое')
            const item = op === 'fuel' ? 'wood' : kiln ? 'ore' : 'berry'
            if (!consume(slots, item, 1)) return fail('Нет материала')
            o[op]++
          } else if (op === 'toggle') {
            if (!o.lit && !o.burn && !o.fuel) return fail('Добавь древесину')
            o.lit = !o.lit
          } else if (op === 'take') {
            if (
              !o.output ||
              !add(slots, kiln ? 'metal' : o.meat ? 'steak' : 'meal', o.output)
            )
              return fail('Нет готовых предметов или места')
            o.output = 0
            if (!o.input) o.meat = false
          } else return
        }
        changed(o)
      }
      sync(v)
    })
  }
  setInterval(() => {
    const now = Date.now()
    for (const s of w.sites)
      if (
        closeGate(
          s,
          [...online.values()].map((v) => v.p),
          now,
        )
      )
        io.emit('sites', w.sites)
    for (const b of w.bushes)
      if (b.until && b.until <= now) {
        b.until = 0
        io.emit('plant', b)
      }
    for (const o of w.objects) {
      if (o.refill && o.until && now >= o.until) {
        o.loot = structuredClone(o.refill)
        o.until = 0
        changed(o)
      }
      if (processStation(o)) changed(o)
    }
    for (const v of online.values()) {
      const { p, key } = v,
        b = w.players[key]
      if (b.dead) continue
      const gear = protection(b.slots)
      const cozy = w.objects.some(
        (o) => o.kind === 'fire' && o.lit && distance(o, p) < 4,
      )
      const cold =
        (p.z < -22 * scale ? 40 : 0) +
        (phase() < 0.25 || phase() > 0.75 ? 25 : 0) +
        (p.y < 0 ? 55 : 0)
      b.cold = cozy ? 0 : Math.max(0, cold - gear.warm)
      b.cozy = cozy
      b.food = Math.max(0, b.food - 0.1)
      b.water = Math.max(0, b.water - 0.14)
      const burn = w.objects.some((o) => o.lit && distance(o, p) < 0.65)
      const loss =
        exposure(w.sites, p, b, gear) +
        (burn ? 7 * (1 - gear.guard / 100) : 0) +
        b.cold * 0.012 +
        (!b.water || !b.food ? 1 : 0)
      b.hp = Math.min(100, b.hp + (loss ? -loss : cozy ? 0.6 : 0))
      if (b.hp <= 0) die(v)
      else sync(v)
    }
  }, 1000)
  Object.assign(connect, { sync, die })
  return connect
}
