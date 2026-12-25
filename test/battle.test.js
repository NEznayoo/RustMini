import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io } from 'socket.io-client'
import { generate } from '../server/worldGen.js'
import { prepare } from '../server/camp.js'
import { profile, add, craft } from '../server/storage.js'
import {
  fire,
  advance,
  hitZone,
  populateCreatures,
  cover,
} from '../server/battle.js'
import { tech, count, recipes } from '../client/items.js'
import { siteCollision } from '../client/sites.js'
import { weapons } from '../client/arsenal.js'
test('Every path stays on one workbench and all weapons consume their own ammo', () => {
  for (const [id, [tier]] of Object.entries(tech)) {
    const path = new Set()
    for (let n = id; n; n = tech[n][2]) {
      assert.ok(!path.has(n))
      path.add(n)
      assert.ok(recipes[n])
      assert.equal(tech[n][0], tier)
    }
  }
  for (const [id, [, , , ammo]] of Object.entries(weapons)) {
    const b = profile(),
      p = { id: 'a', slot: 1, x: 0, y: 0, z: 0, pitch: 0, yaw: 0 }
    add(b.slots, id, 1)
    if (id !== ammo) {
      assert.ok(fire(b, p, false).error)
      add(b.slots, ammo, 1)
    }
    const q = fire(b, p, false)
    assert.equal(count(b.slots, ammo), 0)
    advance(q, 0.2)
    assert.ok(q.z < 0 && q.y < 1.62)
  }
  const b = profile({ stone: 2 })
  add(b.slots, 'metal', 2)
  assert.ok(craft(b, 'round'))
  assert.equal(count(b.slots, 'round'), 12)
})
test('Accessible machinery, gate and full depth of every room across seeds and save migration', () => {
  for (const seed of [1, 42, 99]) {
    const w = generate(seed)
    prepare(w)
    const original = structuredClone(w.objects)
    prepare(w)
    assert.deepEqual(w.objects, original)
    const kinds = new Set(populateCreatures(w).map((t) => t.kind))
    assert.equal(kinds.size, 5)
    for (const s of w.sites) {
      for (const o of w.objects.filter((o) => o.level === s.level))
        assert.ok(!siteCollision(w.sites, o), o.kind)
      const door = { x: s.x, z: s.z + 3 }
      assert.ok(siteCollision(w.sites, door))
      s.open = true
      for (let z = 9; z >= -6; z -= 0.125)
        assert.ok(!siteCollision(w.sites, { x: s.x, z: s.z + z }))
    }
  }
})
test('Head, chest, limbs and building cover', () => {
  const p = { x: 0, y: 10, z: 0 }
  assert.equal(hitZone(p, { ...p, y: 11.6 }), 2)
  assert.equal(hitZone(p, { ...p, y: 11 }), 1)
  assert.equal(hitZone(p, { ...p, y: 10.4 }), 0.65)
  const wall = { ...p, kind: 'wall', a: 0, id: 'wall' }
  assert.equal(cover({ parts: [wall] }, { ...p, y: 11 }), wall)
})
test(
  'Two sockets, one headshot, one spent round, server cooldown and wildlife replication',
  { timeout: 10000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'wild-')),
      file = join(dir, 'save.json')
    const w = generate(12),
      b = profile()
    add(b.slots, 'revolver', 1)
    add(b.slots, 'round', 12)
    w.players['p' + 'c'.repeat(32)] = b
    writeFileSync(file, JSON.stringify(w))
    const proc = spawn(process.execPath, ['server.js'], {
      env: { ...process.env, PORT: '0', SAVE_FILE: file },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    const clients = []
    t.after(async () => {
      for (const socket of clients) socket.close()
      if (proc.exitCode === null) {
        const exit = once(proc, 'exit')
        proc.kill()
        await exit
      }
      rmSync(dir, { recursive: true, force: true })
    })
    const url = String((await once(proc.stdout, 'data'))[0])
      .split('\n')[0]
      .replace('localhost', '127.0.0.1')
    async function joinGame(char) {
      const s = io(url, {
        auth: { key: 'p' + char.repeat(32) },
        reconnection: false,
      })
      clients.push(s)
      return [s, (await once(s, 'init'))[0].p]
    }
    const [a, p] = await joinGame('c'),
      [other, target] = await joinGame('d')
    const [animals] = await once(a, 'wild')
    assert.ok(animals.some((t) => t.kind === 'guard'))
    const hp = once(other, 'bag'),
      ammo = once(a, 'bag')
    let n = 0
    other.on('projectile', () => n++)
    a.emit('move', {
      ...p,
      slot: 1,
      yaw: Math.PI / 2,
      pitch: Math.atan2(target.y - p.y, 1.3),
    })
    a.emit('fire', false)
    a.emit('fire', false)
    assert.equal(count((await ammo)[0].slots, 'round'), 11)
    assert.equal((await hp)[0].hp, 44)
    assert.equal(n, 1)
  },
)
