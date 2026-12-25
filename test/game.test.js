import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io } from 'socket.io-client'
import { generate, height } from '../server/worldGen.js'
import { target, gather, marker, eye } from '../server/combat.js'

function aim(p, n) {
  const m = marker(n) ?? { ...n, y: n.y + (n.type === 'wood' ? 1.5 : 0.65) }
  p.yaw = Math.atan2(p.x - m.x, p.z - m.z)
  p.pitch = Math.atan2(m.y - eye(p), Math.hypot(m.x - p.x, m.z - p.z))
}
test('Both materials, moving weak spots, final reward and depletion', () => {
  for (const seed of [0, 11, 45, 75, 99]) {
    const { nodes } = generate(seed)
    for (const n of nodes.slice(0, 2)) {
      const p = { x: n.x, z: 56.7, y: height(n.x, 56.7, seed) },
        state = {}
      for (let i = 1; i <= 6; i++) {
        aim(p, n)
        const hit = target(nodes, p)
        assert.equal(hit?.n, n)
        assert.equal(hit.precise, i > 1)
        const reward = gather(hit, state, 100)
        assert.equal(reward.combo, i - 1)
        assert.equal(reward.final, i === 6)
        if (i === 6) assert.ok(reward.amount > 18)
      }
      assert.equal(target(nodes, p), undefined)
    }
  }
})
test(
  'Two clients share hits, save survives shutdown and restart',
  { timeout: 15000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'tidelight-')),
      file = join(dir, 'save.json')
    let proc, url
    const clients = []
    t.after(async () => {
      clients.forEach((c) => c.close())
      if (proc.exitCode === null) {
        const done = once(proc, 'exit')
        proc.kill()
        await done
      }
      rmSync(dir, { recursive: true, force: true })
    })
    async function start() {
      proc = spawn(process.execPath, ['server.js'], {
        env: { ...process.env, PORT: '0', SAVE_FILE: file },
        stdio: ['ignore', 'pipe', 'inherit'],
      })
      url = String((await once(proc.stdout, 'data'))[0])
        .split('\n')[0]
        .replace('localhost', '127.0.0.1')
    }
    async function connect(char) {
      const c = io(url, {
        auth: { key: 'p' + char.repeat(32) },
        reconnection: false,
      })
      clients.push(c)
      return [c, (await once(c, 'init'))[0]]
    }
    const world = generate(12)
    world.players['p' + 'b'.repeat(32)] = { wood: 20, stone: 18 }
    writeFileSync(file, JSON.stringify(world))
    await start()
    for (const path of [
      '/',
      '/client/main.js',
      '/three/three.module.js',
      '/addons/controls/PointerLockControls.js',
      '/socket.io/socket.io.js',
    ])
      assert.equal((await fetch(url + path)).status, 200)
    assert.equal((await fetch(url + '/world_save.json')).status, 404)
    const [a, { p, nodes, seed }] = await connect('a'),
      [b] = await connect('b')
    aim(p, nodes[0])
    const other = once(b, 'node'),
      reward = once(a, 'reward')
    a.emit('move', p)
    a.emit('strike')
    assert.equal((await other)[0].hp, 5)
    assert.equal((await reward)[0].bag.slots[1].qty, 4)
    async function wait(c, event, match) {
      return new Promise((resolve) => {
        const receive = (x) => {
          if (match(x)) {
            c.off(event, receive)
            resolve(x)
          }
        }
        c.on(event, receive)
      })
    }
    function act(c, op, data = {}) {
      c.emit('action', { op, ...data })
    }

    const collected = wait(b, 'bag', (bag) =>
      bag.slots.some((s) => s?.id === 'cloth' && s.qty === 12),
    )
    act(b, 'pick', { id: 'b0' })
    act(b, 'pick', { id: 'b1' })
    await collected
    const crafted = wait(b, 'bag', (bag) =>
      bag.slots.some((s) => s?.id === 'bed'),
    )
    act(b, 'craft', { id: 'bed' })
    const i = (await crafted).slots.findIndex((s) => s?.id === 'bed')
    const placed = wait(b, 'object', (o) => o.kind === 'bed' && o.mine)
    const second = (await once(a, 'poses'))[0].find((v) => v.id === b.id)
    b.emit('move', { ...second, yaw: Math.PI / 2 })
    act(b, 'use', { i })
    const bed = await placed
    const gifted = wait(a, 'object', (o) => o.id === bed.id && o.mine)
    act(b, 'gift', { id: bed.id, friend: a.id })
    await gifted
    const pack = wait(a, 'object', (o) => o.kind === 'pack')
    act(a, 'giveUp')
    const dropped = await pack
    assert.equal(dropped.loot[0].qty, 4)
    const cool = wait(
      a,
      'object',
      (o) => o.id === bed.id && o.ready > Date.now() + 295000,
    )
    act(a, 'spawn', { id: bed.id })
    await cool
    const dead = wait(a, 'bag', (b) => b.dead)
    act(a, 'giveUp')
    await dead
    const refused = once(a, 'message')
    act(a, 'spawn', { id: bed.id })
    assert.match((await refused)[0], /недоступен/)
    const respawn = once(a, 'spawn')
    act(a, 'spawn')
    await respawn
    const recovered = wait(a, 'bag', (b) => b.slots[1]?.qty === 4)
    act(a, 'take', { id: dropped.id })
    await recovered
    const kilnCrafted = wait(b, 'bag', (bag) =>
      bag.slots.some((s) => s?.id === 'kiln'),
    )
    act(b, 'craft', { id: 'kiln' })
    const kilnIndex = (await kilnCrafted).slots.findIndex(
      (s) => s?.id === 'kiln',
    )
    b.emit('move', { ...second, yaw: Math.PI })
    const kilnPlaced = wait(a, 'object', (o) => o.kind === 'kiln')
    act(b, 'use', { i: kilnIndex })
    const kiln = await kilnPlaced
    const burning = wait(a, 'object', (o) => o.id === kiln.id && o.lit)
    act(b, 'fuel', { id: kiln.id })
    act(b, 'toggle', { id: kiln.id })
    await burning
    a.close()
    b.close()
    const exit = once(proc, 'exit')
    proc.kill('SIGTERM')
    await exit
    const saved = JSON.parse(readFileSync(file))
    assert.equal(saved.seed, seed)
    assert.ok(saved.objects.find((o) => o.kind === 'bed').ready > Date.now())
    assert.ok(saved.objects.find((o) => o.kind === 'kiln').lit)
    await start()
    const [, data] = await connect('a')
    assert.equal(data.nodes[0].hp, 5)
    assert.equal(data.bag.slots[1].qty, 4)
  },
)
