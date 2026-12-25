import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate } from '../server/worldGen.js'
import { prepare } from '../server/camp.js'
import { profile, add } from '../server/storage.js'
import { siteCollision, cards } from '../client/sites.js'
import { count } from '../client/items.js'
import {
  access,
  closeGate,
  exposure,
  takeLoot,
  processItem,
} from '../server/sites.js'
test('Three linked rooms, fuses and cards, occupancy and reset', () => {
  const w = generate(42),
    p = profile()
  prepare(w)
  assert.equal(w.sites.length, 3)
  for (const s of w.sites) {
    const find = (k) =>
      w.objects.find((o) => o.level === s.level && o.kind === k)
    const edge = { x: s.x, z: s.z + 3 }
    assert.ok(takeLoot(find('supply'), p, {}, 1))
    assert.ok(count(p.slots, cards[s.level]))
    assert.ok(siteCollision(w.sites, edge))
    assert.ok(access(s, find('reader'), edge, p, 'scan', 1))
    assert.equal(access(s, find('panel'), edge, p, 'power', 1), '')
    assert.equal(access(s, find('reader'), edge, p, 'scan', 2), '')
    assert.ok(!siteCollision(w.sites, edge))
    assert.equal(takeLoot(find('vault'), p, {}, 5), true)
    assert.ok(!closeGate(s, [s], 70000))
    assert.ok(closeGate(s, [], 70000))
    assert.ok(siteCollision(w.sites, edge))
  }
  assert.ok(count(p.slots, 'drill'))
})
test('Concurrent stale loot requests cannot take a second stack', () => {
  const a = profile(),
    b = profile()
  const o = {
    kind: 'cache',
    loot: [
      { id: 'scrap', qty: 12 },
      { id: 'pick', qty: 1 },
    ],
  }
  const request = { index: 0, item: 'scrap', to: 9 }
  assert.ok(takeLoot(o, a, request, 100))
  assert.equal(a.slots[9].qty, 12)
  assert.equal(takeLoot(o, b, request, 100), false)
  assert.ok(takeLoot(o, b, {}, 100))
  assert.equal(o.until, 120100)
  assert.equal(count(b.slots, 'scrap'), 0)
})
test('Recycling, refining and radiation protection', () => {
  const b = profile({ wood: 1 })
  add(b.slots, 'crude', 2)
  add(b.slots, 'gear', 1)
  assert.ok(processItem(b, 'crude', 'refinery'))
  assert.ok(!processItem(b, 'crude', 'refinery'))
  assert.equal(count(b.slots, 'crude'), 1)
  assert.equal(count(b.slots, 'fuel'), 3)
  assert.ok(processItem(b, 'gear', 'recycler'))
  assert.equal(count(b.slots, 'metal'), 2)
  const s = { x: 1, z: 1, level: 2 }
  for (let i = 0; i < 10; i++) exposure([s], s, b, { rad: 0 })
  assert.ok(exposure([s], s, b, { rad: 0 }) > 0)
  const prev = b.radiation
  exposure([s], s, b, { rad: 50 })
  assert.ok(b.radiation < prev)
})
