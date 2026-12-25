import test from 'node:test'
import assert from 'node:assert/strict'
import { generate, day } from '../server/worldGen.js'
import { prepare } from '../server/camp.js'
import { routes, onRoad, hitsCar } from '../client/routes.js'
import { advance, daylight } from '../client/cycle.js'

test('Old random containers migrate once without replacing player structures or loot', () => {
  const w = generate(42)
  const bed = { kind: 'bed', x: 3, z: 58, id: 'saved' }
  const profile = { slots: Array(27).fill(null), known: ['pick'] }
  w.players.alice = profile
  w.parts = [{ kind: 'base', x: 3, z: 60 }]
  w.objects = [bed, { kind: 'cache', id: 'legacy', x: 5, z: 56 }]
  w.salvage = true
  prepare(w)
  assert.equal(w.objects[0], bed)
  assert.equal(w.parts[0].kind, 'base')
  assert.deepEqual(w.players.alice.known, ['pick'])
  assert.ok(!w.objects.some((o) => o.id === 'legacy'))
  w.objects[1].until = 12345678
  const copy = structuredClone(w)
  prepare(w)
  assert.deepEqual(w, copy)
})
test('Sparse sites have distinct cars, clear roads, correct node IDs and one cache each', () => {
  for (const size of [200, 301, 400]) {
    const w = generate(42, size)
    prepare(w)
    const lines = routes(w.seed)
    assert.equal(
      w.cars.length,
      Math.round((6 * size) / 200) + Math.round((2 * size) / 200),
    )
    assert.equal(
      w.objects.filter((o) => o.kind === 'cache').length,
      w.cars.length,
    )
    assert.equal(new Set(w.cars.map((c) => c.model)).size, 3)
    for (const [i, c] of w.cars.entries()) {
      const o = w.objects[i]
      assert.equal(o.kind, 'cache')
      assert.ok(Math.abs(Math.hypot(o.x - c.x, o.z - c.z) - 3) < 0.001)
      assert.ok(onRoad(lines, o, 5) && !onRoad(lines, o, 3))
      assert.ok(hitsCar(w.cars, c) && !hitsCar(w.cars, o))
      for (const other of w.cars.slice(0, i))
        assert.ok(Math.hypot(other.x - c.x, other.z - c.z) >= 19)
    }
    w.nodes.forEach((n, i) => assert.equal(n.id, i))
    assert.ok(
      [...w.bushes, ...w.nodes].every(
        (n) => !onRoad(lines, n) && !hitsCar(w.cars, n),
      ),
    )
  }
})
test('Clock slews through midnight, dawn and dusk without jumps or backwards steps', () => {
  let t = 0.99
  for (let i = 0; i < 7200; i++) {
    const u = advance(t, 0.1, (t + 0.004) % 1)
    assert.ok((u - t + 1) % 1 < 0.15 / day)
    const a = daylight(t),
      b = daylight(u)
    for (const k of ['stars', 'brightness', 'warm', 'direct'])
      assert.ok(Math.abs(a[k] - b[k]) < 0.005)
    t = u
  }
  assert.ok(advance(0.45, 1, 0.43) > 0.45)
  assert.ok(
    Math.abs(daylight(0.25).brightness - daylight(0.75).brightness) < 1e-10,
  )
})
