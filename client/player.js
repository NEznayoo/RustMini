import { model } from './weapons.js'
import { siteCollision } from './sites.js'
import { hitsCar } from './routes.js'
import { blocked, floorAt } from './structure.js'
import * as T from 'three'
import { part } from './island.js'
import { height, scale } from '../server/worldGen.js'
import { eye, radius } from '../server/combat.js'
export function move(
  p,
  dt,
  keys,
  cam,
  nodes,
  seed,
  parts,
  cars = [],
  sites = [],
) {
  const angle = new T.Euler().setFromQuaternion(cam.quaternion, 'YXZ')
  p.yaw = angle.y
  p.pitch = angle.x
  const ground = height(p.x, p.z, seed),
    water = ground < -1
  p.low =
    !water &&
    (keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight'))
  const speed = water ? 2.7 : p.low ? 2 : keys.has('ShiftLeft') ? 7 : 4.2
  const v = new T.Vector3(
    Number(keys.has('KeyD')) - keys.has('KeyA'),
    0,
    Number(keys.has('KeyS')) - keys.has('KeyW'),
  )
    .normalize()
    .applyAxisAngle(new T.Vector3(0, 1, 0), p.yaw)
    .multiplyScalar(speed * dt)
  for (const axis of ['x', 'z']) {
    const old = p[axis]
    p[axis] += v[axis]
    if (
      Math.hypot(p.x, p.z) > 110 * scale ||
      siteCollision(sites, p) ||
      hitsCar(cars, p) ||
      blocked(parts, p) ||
      floorAt(parts, p, ground) > p.y + 0.6 ||
      nodes.some(
        (n) => !n.until && Math.hypot(p.x - n.x, p.z - n.z) < radius(n) + 0.24,
      )
    )
      p[axis] = old
  }
  const floor = Math.max(-1, floorAt(parts, p, height(p.x, p.z, seed)))
  if (p.y <= floor + 0.03 && keys.has('Space')) p.vy = water ? 2 : 5.7
  p.vy = (p.vy || 0) - 16 * dt
  p.y = Math.max(floor, p.y + p.vy * dt)
  if (p.y === floor) p.vy = 0
  cam.position.set(p.x, eye(p), p.z)
  return v.length() > 0 && p.y === floor
}
export function avatar(scene) {
  const root = new T.Group(),
    body = new T.Group()
  scene.add(root)
  root.add(body)
  part(body, new T.CapsuleGeometry(0.245, 0.36), 0xf58236, 0, 1, 0)
  const head = part(body, new T.SphereGeometry(0.246), 0xffc28c, 0, 1.62, 0)
  part(head, new T.BoxGeometry(0.39, 0.125, 0.11), 0x14344b, 0, 0.03, -0.192)
  const limbs = []
  for (const s of [-1, 1])
    for (const arm of [true, false]) {
      const joint = new T.Group()
      body.add(joint)
      joint.position.set((arm ? 0.336 : 0.135) * s, arm ? 1.26 : 0.73, 0)
      part(
        joint,
        new T.CapsuleGeometry(0.1, arm ? 0.39 : 0.49),
        arm ? 0xffba70 : 0x244458,
        0,
        arm ? -0.22 : -0.37,
        0,
      )
      limbs.push(joint)
    }
  const hat = part(head, new T.SphereGeometry(0.26), 0x28a899, 0, 0.14, 0)
  hat.scale.y = 0.57
  const coat = part(body, new T.CapsuleGeometry(0.262, 0.36), 0x227e73, 0, 1, 0)
  const armor = part(
    body,
    new T.BoxGeometry(0.54, 0.55, 0.49),
    0x536279,
    0,
    1,
    0,
  )
  const legs = [1, 3].map((i) =>
    part(limbs[i], new T.CapsuleGeometry(0.117, 0.4), 0x309d82, 0, -0.31, 0),
  )
  const held = new T.Group()
  body.add(held)
  held.position.set(0.23, 1.22, -0.48)
  let lastWeapon
  let last,
    attack = 0,
    walk = 0
  return {
    root,
    update(p, dt, init = false) {
      root.visible = !p.dead
      held.visible = !!p.weapon
      if (p.weapon && lastWeapon !== p.weapon) {
        model(held, p.weapon)
        lastWeapon = p.weapon
      }
      held.rotation.x = p.pitch
      hat.visible = !!p.gear?.[0]
      coat.visible = ['coat', 'parka'].includes(p.gear?.[1])
      armor.visible = p.gear?.[1] === 'armor'
      legs.forEach((m) => (m.visible = !!p.gear?.[2]))
      const dest = new T.Vector3(p.x, p.y, p.z)
      if (init) root.position.copy(dest)
      const moving = dest.distanceTo(root.position) > 0.045
      root.position.lerp(dest, 1 - Math.exp(-14 * dt))
      root.rotation.y = p.yaw
      body.scale.y = p.low ? 0.69 : 1
      head.rotation.x = p.pitch
      if (last !== undefined && last !== p.swing) attack = 0.32
      last = p.swing
      attack = Math.max(0, attack - dt)
      walk += dt * 10
      const step = moving ? 0.53 * Math.sin(walk) : 0
      limbs[1].rotation.x = step
      limbs[3].rotation.x = -step
      limbs[0].rotation.x = p.weapon ? 1.27 + p.pitch : -step
      limbs[2].rotation.x = p.weapon
        ? 1.38 + p.pitch
        : step + 2 * Math.sin(attack * 9.81)
    },
  }
}
