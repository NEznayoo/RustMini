import test from 'node:test'
import assert from 'node:assert/strict'
import { profile, craft, add } from '../server/storage.js'
import { collect, learn, populate } from '../server/research.js'
import { count, tier } from '../client/items.js'
import { generate } from '../server/worldGen.js'
const p = { x: 0, y: 2, z: 5 }
const station = (kind) => ({ ...p, kind })
test('Technology branches enforce dependencies, radius and workstation level', () => {
  const b = profile({ wood: 60, stone: 40 })
  add(b.slots, 'scrap', 100)
  const one = station('bench1'),
    two = station('bench2'),
    three = station('bench3')
  assert.ok(!craft(b, 'axe', 3))
  assert.ok(learn(b, two, 'smg', p))
  assert.ok(learn(b, three, 'axe', p))
  assert.ok(learn(b, one, 'axe', { ...p, x: 3.1 }))
  assert.equal(count(b.slots, 'scrap'), 100)
  assert.equal(learn(b, one, 'axe', p), '')
  assert.ok(learn(b, one, 'axe', p))
  assert.equal(count(b.slots, 'scrap'), 94)
  assert.ok(!craft(b, 'axe', tier([one], { ...p, y: 5.1 })))
  assert.ok(craft(b, 'axe', tier([one], p)))
  assert.ok(learn(b, one, 'med', p))
  assert.equal(learn(b, two, 'med', p), '')
  assert.equal(learn(b, three, 'parka', p), '')
  assert.equal(tier([two, one, three], p), 3)
  const saved = profile(JSON.parse(JSON.stringify(b)))
  assert.deepEqual(saved.known, ['axe', 'med', 'parka'])
  assert.deepEqual(profile({ slots: b.slots }).known, [])
})
test('Research table consumes one sample and half the scrap cost atomically', () => {
  const b = profile()
  add(b.slots, 'drill', 1)
  const lab = station('lab')
  assert.ok(learn(b, lab, 'drill', p))
  assert.equal(count(b.slots, 'drill'), 1)
  add(b.slots, 'scrap', 10)
  assert.equal(learn(b, lab, 'drill', p), '')
  assert.equal(count(b.slots, 'scrap'), 0)
  assert.equal(count(b.slots, 'drill'), 0)
  add(b.slots, 'metal', 10)
  add(b.slots, 'hq', 2)
  assert.equal(craft(b, 'drill', 2), false)
  assert.ok(craft(b, 'drill', 3))
})
test('Salvage containers persist and cannot be collected twice', () => {
  const w = generate(15)
  w.parts = []
  w.objects = []
  populate(w)
  const n = w.objects.length
  assert.equal(n, 8)
  populate(w)
  assert.equal(w.objects.length, n)
  const b = profile(),
    o = w.objects[0]
  assert.equal(collect(b, o, 123), '')
  assert.equal(o.until, 120123)
  assert.ok(collect(b, o, 124))
  assert.equal(count(b.slots, 'scrap'), 12)
  assert.equal(count(b.slots, o.sample), 1)
})
