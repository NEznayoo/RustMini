import {
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto'
import {
  pieces,
  isDoor,
  base,
  blocked,
  project,
  materials,
  durability,
  cost,
  cupboard,
} from '../client/structure.js'
import { distance } from '../client/items.js'
import { consume } from './storage.js'
export function allowed(parts, o, key) {
  const tc = cupboard(parts, o)
  return tc ? tc.auth.includes(key) : !o.owner || o.owner === key
}
export function publicPart(o, key) {
  const { owner, auth, hash, salt, ...visible } = o
  return {
    ...visible,
    mine: key === owner,
    authorized: auth?.includes(key),
    locked: !!hash || !!o.simple,
  }
}
function remove(parts, o) {
  for (const child of parts.filter((s) => s.parent === o.id))
    remove(parts, child)
  const i = parts.indexOf(o)
  if (i >= 0) parts.splice(i, 1)
}
export function upkeep(w, now) {
  if (now < w.nextUpkeep) return false
  w.nextUpkeep = now + 600000
  for (const o of [...w.parts]) {
    const tc = cupboard(w.parts, o),
      item = materials[o.grade]
    if (tc && tc.stock[item] > 0) tc.stock[item]--
    else if ((o.hp -= Math.ceil(durability[o.grade] / 10)) <= 0)
      remove(w.parts, o)
  }
  return true
}
export function building(w, io, online) {
  w.parts ??= []
  w.nextUpkeep ??= Date.now() + 600000
  function publish() {
    for (const [id, v] of online)
      io.to(id).emit(
        'parts',
        w.parts.map((o) => publicPart(o, v.key)),
      )
  }
  setInterval(() => {
    if (upkeep(w, Date.now())) publish()
  }, 5000).unref()
  connect.damage = (o, n) => {
    if (!w.parts.includes(o)) return
    o.hp -= Math.ceil(n)
    if (o.hp <= 0) remove(w.parts, o)
    publish()
  }
  return connect
  function connect(socket, v) {
    const { p, key } = v,
      b = w.players[key],
      parts = w.parts
    const fail = (msg) => socket.emit('message', msg)
    let retry = 0
    socket.emit(
      'parts',
      parts.map((o) => publicPart(o, key)),
    )
    socket.on('build', (a) => {
      if (!a || typeof a !== 'object' || b.dead) return
      const held = b.slots[p.slot]?.id,
        now = Date.now()
      const { op, id, kind, pin } = a
      const pay = (item, n) => consume(b.slots, item, n)
      if (op === 'place') {
        if (
          held !== 'plan' ||
          !Object.hasOwn(pieces, kind) ||
          !Number.isInteger(a.r) ||
          a.r < 0 ||
          a.r > 3
        )
          return
        const o = project(parts, p, kind, a.r, w.seed, w.cars, w.sites)
        if (
          !o ||
          distance(p, o) > 5.5 ||
          (base(o) && distance(o, { x: 0, z: 56 }) < 3) ||
          !allowed(parts, o, key)
        )
          return fail('Нет опоры, занято или чужая территория')
        if (
          !base(o) &&
          !allowed(
            parts,
            parts.find((x) => x.id === o.parent),
            key,
          )
        )
          return fail('Чужая опора')
        if (
          base(o) &&
          [...w.nodes, ...w.objects].some(
            (n) => Math.abs(n.x - o.x) < 2.05 && Math.abs(n.z - o.z) < 2.05,
          )
        )
          return fail('Освободи площадку от объектов')
        if ([...online.values()].some((v) => !v.p.dead && blocked([o], v.p)))
          return fail('Игрок мешает установке')
        const [, n, item = 'wood'] = pieces[kind]
        if (!pay(item, n)) return fail('Недостаточно материалов')
        const grade = item === 'metal' ? 3 : isDoor(o) || kind === 'tc' ? 1 : 0
        Object.assign(o, {
          id: randomUUID(),
          owner: key,
          born: now,
          grade,
          hp: durability[grade],
        })
        if (kind === 'tc')
          Object.assign(o, {
            stock: { wood: 0, stone: 0, metal: 0, hq: 0 },
            auth: [key],
          })
        parts.push(o)
      } else {
        const o = parts.find((s) => s.id === id)
        if (!o || distance(o, p) > 4.8) return fail('Подойди ближе')
        const own = o.owner === key,
          can = allowed(parts, o, key)
        if (
          op === 'demolish' &&
          parts.some(
            (s) => s.parent === o.id && s.kind === 'tc' && s.owner !== key,
          )
        )
          return fail('Только владелец шкафа может убрать опору')
        if (op === 'toggle' && isDoor(o)) {
          if (!own && o.simple) return fail('Закрыто владельцем')
          if (!own && o.hash && !o.auth.includes(key)) {
            if (now < retry) return fail('Подожди 2 секунды')
            retry = now + 2000
            if (
              typeof pin !== 'string' ||
              !/^\d{4}$/.test(pin) ||
              !timingSafeEqual(
                scryptSync(pin, o.salt, 32),
                Buffer.from(o.hash, 'hex'),
              )
            )
              return fail('Неверный код')
            o.auth.push(key)
          }
          if (
            o.open &&
            [...online.values()].some(
              (v) => !v.p.dead && blocked([{ ...o, open: false }], v.p),
            )
          )
            return fail('Проход занят')
          o.open = !o.open
        } else if (op === 'lock' && isDoor(o) && own) {
          if (o.hash || o.simple) return fail('Сначала сними замок')
          if (a.simple) {
            if (!pay('wood', 3)) return fail('Нужно 3 древесины')
            o.simple = true
          } else {
            if (typeof pin !== 'string' || !/^\d{4}$/.test(pin))
              return fail('Введи 4 цифры')
            if (!pay('metal', 2)) return fail('Нужно 2 железа')
            o.salt = randomBytes(16).toString('hex')
            o.hash = scryptSync(pin, o.salt, 32).toString('hex')
            o.auth = [key]
          }
        } else if (op === 'unlock' && isDoor(o) && own) {
          delete o.simple
          delete o.hash
          delete o.salt
          delete o.auth
        } else if (op === 'invite' && o.kind === 'tc' && own) {
          const friend = online.get(a.friend)
          if (!friend || distance(friend.p, o) > 12)
            return fail('Друг должен быть в радиусе шкафа')
          if (!o.auth.includes(friend.key)) o.auth.push(friend.key)
        } else if (op === 'clear' && o.kind === 'tc' && own) o.auth = [key]
        else if (op === 'deposit' && o.kind === 'tc' && can) {
          if (!Object.hasOwn(o.stock, a.item) || !pay(a.item, 1))
            return fail('Нет материала')
          o.stock[a.item]++
        } else {
          if (!can || held !== 'hammer' || (o.kind === 'tc' && !own))
            return fail('Нужны киянка и права на постройку')
          if (op === 'upgrade') {
            const g = o.grade + 1
            if (g > 4 || !pay(materials[g], cost[g]))
              return fail('Максимальный уровень или не хватает материала')
            o.grade = g
            o.hp = durability[g]
          } else if (op === 'repair') {
            if (o.hp === durability[o.grade] || !pay(materials[o.grade], 1))
              return fail('Нет повреждений или материала')
            o.hp = durability[o.grade]
          } else if (op === 'rotate') {
            if (base(o) && parts.some((s) => s.parent === o.id))
              return fail('Сначала убери зависимые детали')
            o.a =
              (o.a +
                (base(o) || ['stairs', 'roof', 'tc'].includes(o.kind)
                  ? Math.PI / 2
                  : Math.PI)) %
              (2 * Math.PI)
          } else if (op === 'demolish') {
            if (now - o.born > 600000) return fail('Прошло более 10 минут')
            remove(parts, o)
          } else return
        }
      }
      socket.emit('bag', b)
      publish()
    })
  }
}
