import { battle } from './server/battle.js'
import { siteCollision } from './client/sites.js'
import { hitsCar } from './client/routes.js'
import { weapons } from './client/arsenal.js'
import { tools } from './client/items.js'
import { building } from './server/building.js'
import { blocked, floorAt } from './client/structure.js'
import { camp, prepare } from './server/camp.js'
import { add, profile } from './server/storage.js'
import express from 'express'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import fs from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { settings } from './server/settings.js'
import { scale, height, day } from './server/worldGen.js'
import { target, gather, radius } from './server/combat.js'
const root = fileURLToPath(new URL('.', import.meta.url))
const app = express(),
  http = createServer(app),
  io = new Server(http, { maxHttpBufferSize: 4096 })
for (const path of [
  'index.html',
  'style.css',
  'server/worldGen.js',
  'server/combat.js',
])
  app.get('/' + path, (_, res) => res.sendFile(root + path))
app.get('/', (_, res) => res.sendFile(root + 'index.html'))
app.use('/client', express.static(root + 'client'))
app.use('/three', express.static(root + 'node_modules/three/build'))
app.use('/addons', express.static(root + 'node_modules/three/examples/jsm'))
const { world, file } = settings(root)
world.parts ??= []
prepare(world)
const started = Date.now(),
  phase = () => (world.phase + (Date.now() - started) / day) % 1
function save() {
  fs.writeFileSync(file + '.tmp', JSON.stringify({ ...world, phase: phase() }))
  fs.renameSync(file + '.tmp', file)
}
save()
setInterval(save, 60000)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    save()
    process.exit(0)
  })
const online = new Map(),
  poses = () => Array.from(online.values(), (v) => v.p)
const build = building(world, io, online)
const join = camp(world, io, online, phase)
const fight = battle(world, io, online, join, build)
io.on('connection', (socket) => {
  const key = socket.handshake.auth?.key
  if (
    typeof key !== 'string' ||
    !/^p[a-f0-9]{32}$/.test(key) ||
    [...online.values()].some((v) => v.key === key)
  )
    return socket.disconnect(true)
  const bag = (world.players[key] ??= profile())
  const x = [0, -1.3, 1.3, -2.6, 2.6][online.size % 5]
  const p = {
    id: socket.id,
    x,
    z: 56,
    y: height(x, 56, world.seed),
    yaw: 0,
    pitch: 0,
    low: false,
    swing: 0,
    slot: 0,
  }
  online.set(socket.id, { p, key })
  const state = { combo: 0 }
  socket.emit('init', {
    seed: world.seed,
    size: world.size,
    version: world.version,
    nodes: world.nodes,
    cars: world.cars,
    sites: world.sites,
    phase: phase(),
    p,
    bag,
  })
  join(socket, online.get(socket.id))
  build(socket, online.get(socket.id))
  fight(socket, online.get(socket.id))
  let last = Date.now(),
    next = 0
  socket.on('move', (m) => {
    if (
      bag.dead ||
      !m ||
      ![m.x, m.y, m.z, m.yaw, m.pitch].every(Number.isFinite)
    )
      return
    const now = Date.now(),
      ground = floorAt(world.parts, m, height(m.x, m.z, world.seed))
    if (
      hitsCar(world.cars, m, 0.17) ||
      Math.hypot(m.x, m.z) > 111 * scale ||
      Math.hypot(m.x - p.x, m.z - p.z) >
        Math.min(3, 0.45 + 0.009 * (now - last)) ||
      [0.25, 0.5, 0.75, 1].some(
        (t) =>
          siteCollision(world.sites, {
            x: p.x + (m.x - p.x) * t,
            z: p.z + (m.z - p.z) * t,
          }) ||
          blocked(world.parts, {
            x: p.x + (m.x - p.x) * t,
            z: p.z + (m.z - p.z) * t,
            y: m.y,
          }),
      ) ||
      m.y < ground - 0.1 ||
      m.y > Math.max(-1, ground) + 1.8 ||
      world.nodes.some(
        (n) => !n.until && Math.hypot(n.x - m.x, n.z - m.z) < radius(n) + 0.18,
      )
    )
      return socket.emit('correct', p)
    last = now
    Object.assign(p, {
      x: m.x,
      y: m.y,
      z: m.z,
      yaw: m.yaw,
      pitch: Math.max(-1.56, Math.min(1.56, m.pitch)),
      low: !!m.low,
      slot: (m.slot >>> 0) % 6,
    })
  })
  socket.on('strike', () => {
    const now = Date.now()
    if (now < next || bag.dead || !tools.includes(bag.slots[p.slot]?.id)) return
    next = now + 380
    p.swing++
    if (online.get(socket.id)?.melee()) return
    const hit = target(world.nodes, p)
    if (!hit) {
      state.combo = 0
      return
    }
    const copy = structuredClone(bag.slots)
    const preview = { ...hit.n }
    const combo = { ...state }
    const reward = gather({ ...hit, n: preview }, combo, now)
    const held = bag.slots[p.slot].id
    if (
      (['axe', 'saw'].includes(held) && reward.type === 'wood') ||
      (held === 'pick' && reward.type !== 'wood')
    )
      reward.amount += 3
    if (held === 'saw' && reward.type === 'wood') reward.amount += 6
    if (held === 'drill' && reward.type !== 'wood') reward.amount += 7
    if (!add(copy, reward.type, reward.amount))
      return socket.emit('message', 'Освободи место в рюкзаке')
    Object.assign(hit.n, preview)
    Object.assign(state, combo)
    bag.slots = copy
    socket.emit('reward', { ...reward, bag })
    io.emit('node', hit.n)
  })
  socket.on('disconnect', () => online.delete(socket.id))
})
setInterval(() => {
  if (online.size) {
    for (const { p, key } of online.values()) {
      const item = world.players[key].slots[p.slot]?.id
      p.weapon = weapons[item] ? item : null
    }
    io.emit('poses', poses())
  }
}, 50)
setInterval(() => {
  io.emit('clock', phase())
  for (const n of world.nodes)
    if (
      n.until &&
      n.until <= Date.now() &&
      !poses().some((p) => Math.hypot(n.x - p.x, n.z - p.z) < 1.3)
    ) {
      n.hp = 6
      n.until = 0
      io.emit('node', n)
    }
}, 2000)
http.listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () => {
  const port = http.address().port
  console.log('http://localhost:' + port)
  console.log('Сид ' + world.seed + ' · размер ' + world.size + ' м · ' + file)
  let interfaces
  try {
    interfaces = networkInterfaces()
  } catch {
    return
  }
  for (const a of Object.values(interfaces).flat())
    if (a.family === 'IPv4' && !a.internal)
      console.log('LAN http://' + a.address + ':' + port)
})
