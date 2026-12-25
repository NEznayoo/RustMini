import test from 'node:test'
import assert from 'node:assert/strict'
import { profile, swap, craft, add } from '../server/storage.js'
import { processStation } from '../server/camp.js'
import { marker, visible, target, gather } from '../server/combat.js'
import { generate } from '../server/worldGen.js'
import { protection } from '../client/items.js'
test('Marks require a hit, stay fixed and cannot score from behind', () => {
  for (const n of generate(2).nodes.slice(0, 2)) {
    const p = {
      x: n.x,
      z: n.z + 2,
      y: n.y,
      pitch: n.type === 'stone' ? -0.46 : 0,
      yaw: 0,
    }
    assert.equal(marker(n), null)
    const hit = target([n], p)
    assert.equal(hit.precise, false)
    gather(hit, {}, 0)
    assert.ok(visible(n, p))
    const back = { ...p, z: n.z - 2, yaw: Math.PI }
    assert.equal(visible(n, back), false)
    assert.equal(target([n], back).precise, false)
  }
})
test('Legacy inventory, stack split and merge, clothing, atomic recipes', () => {
  const b = profile({ wood: 21, stone: 15 })
  assert.ok(swap(b.slots, 1, 7, true))
  assert.equal(b.slots[7].qty, 10)
  assert.ok(swap(b.slots, 7, 1))
  assert.equal(b.slots[1].qty, 21)
  assert.equal(swap(b.slots, 1, 25), false)
  assert.ok(craft(b, 'kiln'))
  const old = structuredClone(b)
  assert.equal(craft(b, 'fire'), false)
  assert.deepEqual(b, old)
  add(b.slots, 'cloth', 8)
  assert.ok(craft(b, 'coat'))
  assert.ok(
    swap(
      b.slots,
      b.slots.findIndex((s) => s?.id === 'coat'),
      'quick',
    ),
  )
  assert.equal(protection(b.slots).warm, 42)
})
test('Fuel powers two cycles, pauses when off and runs out', () => {
  const o = { lit: true, input: 3, progress: 0, output: 0, fuel: 1, burn: 0 }
  processStation(o)
  o.lit = false
  processStation(o)
  assert.equal(o.progress, 1)
  o.lit = true
  for (let i = 0; i < 11; i++) processStation(o)
  assert.equal(o.output, 2)
  assert.equal(o.input, 1)
  assert.equal(o.lit, false)
})
