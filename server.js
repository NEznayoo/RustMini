import { camp, prepare } from './server/camp.js'
import { add, profile } from './server/storage.js'
import express from 'express'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import fs from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { generate, height, day } from './server/worldGen.js'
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
const file = process.env.SAVE_FILE || root + 'world_save.json'
const world = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, 'utf8'))
  : generate(Math.floor(Math.random() * 1e8))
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
const join = camp(world, io, online, phase)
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
    nodes: world.nodes,
    phase: phase(),
    p,
    bag,
  })
  join(socket, online.get(socket.id))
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
      ground = height(m.x, m.z, world.seed)
    if (
      Math.hypot(m.x, m.z) > 111 ||
      Math.hypot(m.x - p.x, m.z - p.z) >
        Math.min(3, 0.45 + 0.009 * (now - last)) ||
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
    if (now < next || bag.dead || bag.slots[p.slot]?.id !== 'tool') return
    next = now + 380
    p.swing++
    const hit = target(world.nodes, p)
    if (!hit) {
      state.combo = 0
      return
    }
    const copy = structuredClone(bag.slots)
    const preview = { ...hit.n }
    const combo = { ...state }
    const reward = gather({ ...hit, n: preview }, combo, now)
    if (
      !add(copy, reward.type, reward.amount) ||
      (reward.type === 'stone' && !add(copy, 'ore', 1))
    )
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
  if (online.size) io.emit('poses', poses())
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
