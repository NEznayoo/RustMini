import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io } from 'socket.io-client'
import { generate, height } from '../server/worldGen.js'
import { target, gather, marker, eye } from '../server/combat.js'

function aim(p, n) {
  const m = marker(n, p)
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
        assert.ok(hit.precise)
        const reward = gather(hit, state, 100)
        assert.equal(reward.combo, i)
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
    assert.equal((await reward)[0].bag.wood, 6)
    a.close()
    b.close()
    const exit = once(proc, 'exit')
    proc.kill('SIGTERM')
    await exit
    assert.equal(JSON.parse(readFileSync(file)).seed, seed)
    await start()
    const [, data] = await connect('a')
    assert.equal(data.nodes[0].hp, 5)
    assert.equal(data.bag.wood, 6)
  },
)
