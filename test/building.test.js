import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate, biome, height } from '../server/worldGen.js'
import { prepare } from '../server/camp.js'
import { building, upkeep, publicPart, allowed } from '../server/building.js'
import { profile, add } from '../server/storage.js'
import { blocked, floorAt, project } from '../client/structure.js'
import { settings } from '../server/settings.js'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
test('Seed, dimension, snow exclusion and old saves', () => {
  const make = (seed, size) => {
    const w = generate(seed, size)
    prepare(w)
    return w
  }
  for (const size of [200, 301, 400]) {
    const w = make(42, size)
    assert.deepEqual(make(42, size), w)
    assert.ok(w.nodes.some((n) => n.type === 'ore'))
    assert.ok(w.bushes.length > 20)
    assert.ok(w.bushes.every((b) => biome(b.x, b.z, b.y) === 'Лес'))
    assert.ok(w.nodes.some((n) => n.z < -0.3 * size))
  }
  assert.notEqual(make(4, 200).nodes[0].y, make(104, 200).nodes[0].y)
  const root = mkdtempSync(join(tmpdir(), 'map-')) + '/'
  try {
    const old = {
      seed: 2,
      nodes: [],
      players: {},
      bushes: [{ x: 0, z: -25, y: 4 }],
    }
    writeFileSync(root + 'world_save.json', JSON.stringify(old))
    const normal = settings(root, [], {})
    prepare(normal.world)
    assert.equal(normal.world.bushes.length, 0)
    const chosen = settings(root, ['--seed', '0', '--size=300'], {})
    assert.equal(chosen.world.seed, 0)
    assert.notEqual(normal.file, chosen.file)
    assert.throws(() => settings(root, ['--size=999'], {}))
    assert.throws(() =>
      settings(root, ['--seed=3'], { SAVE_FILE: normal.file }),
    )
  } finally {
    rmSync(root, { recursive: true })
  }
})
test('Foundation, frame and door snap; code, permissions, repair and decay', (t) => {
  const w = generate(1)
  prepare(w)
  const online = new Map(),
    io = { to: () => ({ emit() {} }) }
  const join = building(w, io, online)
  function player(key, x) {
    const p = {
      id: key,
      x,
      z: 56,
      y: height(x, 56, 1),
      yaw: Math.PI,
      pitch: 0,
      slot: 0,
    }
    const b = (w.players[key] = profile({ wood: 100, stone: 80 }))
    b.slots[0] = { id: 'plan', qty: 1 }
    add(b.slots, 'metal', 10)
    add(b.slots, 'hammer', 1)
    const v = { p, key }
    online.set(key, v)
    let action
    join(
      {
        emit() {},
        on(_, fn) {
          action = fn
        },
      },
      v,
    )
    return { p, b, action }
  }
  const a = player('a', 0),
    f = player('f', 1)
  const place = (kind) => a.action({ op: 'place', kind, r: 0 })
  place('base')
  const foundation = w.parts[0]
  assert.equal(foundation.z, 60)
  assert.equal(floorAt(w.parts, foundation, 0), foundation.y)
  place('base')
  assert.equal(w.parts.length, 1)
  a.p.pitch = -0.55
  place('frame')
  place('door')
  const door = w.parts[2]
  assert.equal(door.z, 58.5)
  assert.equal(door.parent, w.parts[1].id)
  const id = door.id
  a.action({ op: 'lock', id, pin: '0123' })
  assert.equal(publicPart(door, 'f').hash, undefined)
  assert.ok(blocked(w.parts, door))
  f.action({ op: 'toggle', id, pin: '0123' })
  assert.equal(door.open, true)
  assert.ok(!blocked(w.parts, door))
  a.p.pitch = 0
  place('tc')
  const tc = w.parts.at(-1)
  assert.equal(tc.kind, 'tc')
  assert.equal(allowed(w.parts, door, 'f'), false)
  a.action({ op: 'invite', id: tc.id, friend: 'f' })
  assert.equal(allowed(w.parts, door, 'f'), true)
  a.action({ op: 'deposit', id: tc.id, item: 'wood' })
  assert.equal(tc.stock.wood, 1)
  a.p.slot = a.b.slots.findIndex((s) => s?.id === 'hammer')
  a.action({ op: 'upgrade', id: foundation.id })
  assert.equal(foundation.grade, 1)
  upkeep(w, w.nextUpkeep)
  assert.equal(foundation.hp, 100)
  assert.equal(tc.stock.wood, 0)
  assert.equal(door.hp, 90)
  a.action({ op: 'repair', id })
  assert.equal(door.hp, 100)
  door.born -= 610000
  a.action({ op: 'demolish', id })
  assert.ok(w.parts.includes(door))
  a.action({ op: 'demolish', id: foundation.id })
  assert.equal(w.parts.length, 0)
})
