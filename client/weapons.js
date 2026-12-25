import * as T from 'three'
import { part } from './island.js'
import { weapons, firearms, automatic } from './arsenal.js'
import { names, count, distance } from './items.js'
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 12, 8)
function box(parent, c, x, y, z, w, h, d) {
  const m = part(parent, cube, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
const dark = 0x20303a,
  steel = 0x506273,
  wood = 0xb46236,
  brass = 0xf6b850
function creature(kind) {
  const root = new T.Group(),
    body = new T.Group(),
    legs = []
  root.add(body)
  const guard = kind === 'guard',
    deer = kind === 'deer',
    bear = kind === 'bear',
    wolf = kind === 'wolf'
  const c = {
    guard: 0x1680ce,
    wolf: 0x858b99,
    boar: 0x815039,
    deer: 0xcb8752,
    bear: 0x51362b,
  }[kind]
  if (guard) {
    box(body, c, 0, 1.05, 0, 0.54, 0.73, 0.38)
    box(body, dark, 0, 1.1, -0.06, 0.57, 0.45, 0.42)
    part(body, sphere, c, 0, 1.61, 0).scale.set(0.29, 0.31, 0.29)
    box(body, 0x82e0ef, 0, 1.65, -0.25, 0.41, 0.13, 0.1)
    box(body, dark, 0, 1.49, -0.28, 0.22, 0.14, 0.13)
    box(body, dark, 0.17, 1.29, -0.48, 0.13, 0.18, 0.88)
    for (const s of [-1, 1]) {
      box(body, c, 0.31 * s, 1.24, -0.19, 0.18, 0.18, 0.63)
      legs.push(box(body, c, 0.146 * s, 0.38, 0, 0.24, 0.77, 0.26))
    }
  } else {
    const y = deer ? 0.95 : wolf ? 0.72 : 0.69
    box(body, c, 0, y, 0, wolf ? 0.41 : 0.62, deer ? 0.43 : 0.56, 1.08)
    box(body, c, 0, y + (deer ? 0.38 : 0.17), -0.54, 0.46, 0.49, 0.5)
    box(
      body,
      kind === 'boar' ? 0xd89781 : dark,
      0,
      y + (deer ? 0.32 : 0.12),
      -0.82,
      0.29,
      0.19,
      0.2,
    )
    for (const s of [-1, 1]) {
      box(
        body,
        dark,
        s * 0.15,
        y + (deer ? 0.45 : 0.24),
        -0.8,
        0.052,
        0.055,
        0.04,
      )
      box(
        body,
        c,
        s * 0.16,
        y + (deer ? 0.67 : 0.47),
        -0.48,
        0.11,
        0.21,
        0.13,
      ).rotation.z = -s * 0.32
      if (deer)
        for (const a of [0.2, 0.78])
          box(
            body,
            0xffdd9b,
            s * 0.21,
            1.78,
            -0.57,
            0.05,
            0.55,
            0.06,
          ).rotation.z = -s * a
      if (kind === 'boar')
        box(
          body,
          0xfde5c7,
          s * 0.17,
          0.76,
          -0.88,
          0.06,
          0.23,
          0.06,
        ).rotation.z = -s * 0.31
      for (const d of [-1, 1])
        legs.push(
          box(body, c, s * 0.17, y * 0.44, d * 0.38, 0.14, y * 0.9, 0.16),
        )
    }
    if (wolf) box(body, c, 0, 0.7, 0.66, 0.15, 0.18, 0.55).rotation.x = 0.6
    if (bear) body.scale.setScalar(1.34)
  }
  return { root, body, legs }
}
export function model(g, id, optic, silent, light) {
  g.clear()
  const b = (...args) => box(g, ...args)
  if (['bean', 'satchel', 'c4'].includes(id)) {
    b(id === 'satchel' ? wood : 0x58683f, 0, 0, 0, 0.18, 0.19, 0.16)
    b(dark, 0, 0.04, 0, 0.19, 0.055, 0.17)
    b(0xf35435, 0, 0.107, 0, 0.04, 0.035, 0.04)
  } else if (['spear', 'bow', 'crossbow', 'boneknife'].includes(id)) {
    b(wood, 0, 0, 0, 0.032, 0.032, id === 'boneknife' ? 0.26 : 1.04)
    b(0xefdfbe, 0, 0, id === 'boneknife' ? -0.15 : -0.52, 0.045, 0.086, 0.18)
    if (id === 'bow' || id === 'crossbow')
      for (const s of [-1, 1]) {
        const arm = b(wood, 0, s * 0.175, -0.25, 0.04, 0.39, 0.042)
        arm.rotation.x = s * 0.47
        const string = b(0xffefd7, 0, s * 0.17, -0.03, 0.005, 0.45, 0.005)
        string.rotation.x = -s * 0.71
      }
    if (id === 'crossbow') g.rotation.z = Math.PI / 2
  } else if (id === 'saw') {
    b(0xe86f25, 0, 0, 0, 0.21, 0.19, 0.33)
    b(steel, 0, 0, -0.4, 0.04, 0.15, 0.55)
    for (let i = 0; i < 10; i++)
      b(dark, 0, 0.08, -0.2 - i * 0.05, 0.054, 0.03, 0.022)
  } else if (id === 'launcher') {
    const barrel = part(
      g,
      new T.CylinderGeometry(0.098, 0.098, 0.9, 12),
      0x6c7849,
      0,
      0,
      -0.16,
    )
    barrel.rotation.x = Math.PI / 2
    b(dark, 0, 0.13, -0.37, 0.025, 0.07, 0.03)
  } else {
    const short = ['revolver', 'python', 'spark', 'nailer'].includes(id)
    const len = short
      ? 0.24
      : id === 'bolt'
        ? 0.78
        : id === 'rifle'
          ? 0.64
          : 0.46
    b(dark, 0, 0, 0, 0.108, 0.122, 0.27)
    b(wood, 0, -0.105, 0.056, 0.084, 0.19, 0.105).rotation.x = -0.19
    b(steel, 0, 0.017, -len / 2, 0.055, 0.061, len)
    b(0xffb640, 0, 0.066, -len + 0.025, 0.015, 0.045, 0.018)
    if (!short) {
      b(
        ['rifle', 'bolt', 'smg'].includes(id) ? wood : steel,
        0,
        -0.023,
        -0.235,
        0.093,
        0.077,
        0.235,
      )
      b(dark, 0, -0.11, -0.086, 0.072, 0.22, 0.104).rotation.x = 0.21
    } else if (id === 'python' || id === 'revolver')
      b(steel, 0, 0, -0.035, 0.13, 0.119, 0.14)
    if (optic) {
      const scope = part(
        g,
        new T.CylinderGeometry(0.047, 0.048, 0.22, 14),
        dark,
        0,
        0.105,
        -0.04,
      )
      scope.rotation.x = Math.PI / 2
      const lens = part(
        g,
        new T.CylinderGeometry(0.037, 0.037, 0.005, 14),
        0x357985,
        0,
        0.105,
        0.072,
      )
      lens.rotation.x = Math.PI / 2
    }
    if (silent) b(dark, 0, 0.016, -len - 0.066, 0.071, 0.071, 0.18)
    if (light) b(brass, 0.065, -0.028, -0.16, 0.05, 0.055, 0.106)
  }
}
export function armory(scene, cam, socket, controls, get, sound, notice) {
  const gun = new T.Group(),
    lamp = new T.SpotLight(0xffebc3, 110, 28, 0.32, 0.6),
    actors = new Map(),
    fx = new Map()
  cam.add(gun, lamp, lamp.target)
  lamp.target.position.set(0, 0, -5)
  lamp.visible = false
  const label = document.createElement('div')
  label.id = 'rounds'
  document.querySelector('footer').prepend(label)
  const dot = new T.MeshBasicMaterial({ color: 0xffbb4a })
  let trigger = false,
    aim = false,
    special = false,
    lit = false,
    last = '',
    next = 0,
    sequence = 0,
    recoil = 0
  function release() {
    trigger = aim = false
  }
  controls.addEventListener('unlock', release)
  addEventListener('blur', release)
  addEventListener('mouseup', (e) => {
    if (!e.button) trigger = false
    if (e.button === 2) aim = false
  })
  socket.on('wild', (list) => {
    for (const [id, m] of actors)
      if (!list.some((a) => a.id === id)) {
        m.root.removeFromParent()
        actors.delete(id)
      }
    for (const a of list) {
      if (!actors.has(a.id)) {
        const m = creature(a.kind)
        actors.set(a.id, m)
        scene.add(m.root)
        m.root.position.set(a.x, a.y, a.z)
      }
      actors.get(a.id).data = a
    }
  })
  function effect(id, q, time, size) {
    const mesh = new T.Mesh(sphere, dot)
    scene.add(mesh)
    mesh.scale.setScalar(size)
    mesh.position.set(q.x, q.y, q.z)
    fx.set(id, { mesh, q, time })
  }
  socket.on('projectile', (q) => {
    const { me } = get()
    if (!me) return
    const d = distance(q, me)
    if (d < 48)
      sound(
        q.quiet ? 125 : 230,
        0.14,
        (q.quiet ? 0.035 : 0.18) / (1 + d * 0.17),
      )
    if (q.owner === socket.id && controls.isLocked) {
      recoil = 0.085
      const e = new T.Euler().setFromQuaternion(cam.quaternion, 'YXZ')
      e.x = Math.min(1.55, e.x + q.kick * (aim ? 0.6 : 1))
      e.y += q.kick * [0.18, -0.34, 0.4, 0.32, -0.16, -0.34][sequence++ % 6]
      cam.quaternion.setFromEuler(e)
    }
    effect(q.serial, q, 3, q.blast ? 0.09 : 0.034)
  })
  socket.on('stopShot', (id) => {
    const f = fx.get(id)
    if (f) f.time = Math.min(0.05, f.time)
  })
  socket.on('burst', (q) => {
    effect(Symbol(), q, 0.26, 1)
    if (get().me && distance(q, get().me) < 60) sound(89, 0.42, 0.3)
  })
  function shoot(id, now) {
    if (now < next) return
    next = now + weapons[id][2] + 8
    socket.emit('move', get().me)
    socket.emit('fire', special)
  }
  function click(right) {
    const { me, bag } = get(),
      id = bag.slots[me.slot]?.id
    if (!weapons[id]) return false
    if (right) aim = true
    else {
      trigger = automatic.includes(id) ? id : false
      shoot(id, performance.now())
    }
    return true
  }
  function key(code) {
    const { me, bag } = get(),
      id = bag.slots[me.slot]?.id
    if (!firearms.includes(id)) return false
    if (code === 'KeyV') {
      special = !special
      notice(special ? 'Разрывные патроны' : 'Обычные патроны')
      return true
    }
    if (code === 'KeyF') {
      lit = !lit
      if (!count(bag.slots, 'lamp')) notice('Нужен фонарь')
      return true
    }
    return false
  }
  function update(active, dt, now) {
    const { me, bag } = get(),
      id = bag.slots[me.slot]?.id,
      weapon = weapons[id],
      gunpowder = firearms.includes(id)
    const has = (item) => gunpowder && !!count(bag.slots, item)
    const optic = has('scope'),
      silent = has('suppressor'),
      flash = has('lamp')
    const sig = [id, optic, silent, flash].join()
    if (sig !== last) {
      gun.rotation.set(0, 0, 0)
      if (weapon || id === 'saw' || id === 'boneknife')
        model(gun, id, optic, silent, flash)
      last = sig
    }
    gun.visible = active && !!(weapon || id === 'saw' || id === 'boneknife')
    lamp.visible = active && flash && lit
    if (trigger !== id) trigger = false
    if (trigger && active && automatic.includes(id)) shoot(id, now)
    const zoom = active && aim && weapon
    cam.fov = T.MathUtils.damp(cam.fov, zoom ? (optic ? 24 : 51) : 73, 18, dt)
    cam.updateProjectionMatrix()
    recoil = Math.max(0, recoil - dt * 0.42)
    gun.position.set(zoom ? 0.045 : 0.26, zoom ? -0.17 : -0.24, -0.5 + recoil)
    label.hidden = !active || !weapon
    if (weapon) {
      const ammo = special && gunpowder ? 'explosive' : weapon[3]
      label.textContent =
        names[id] +
        '  /  ' +
        names[ammo] +
        ' ×' +
        count(bag.slots, ammo) +
        (silent ? ' · Тихо' : '') +
        (optic ? ' · ×3' : '') +
        (flash ? ' · F ☀' : '')
    }
    for (const m of actors.values()) {
      const a = m.data,
        dest = new T.Vector3(a.x, a.y, a.z),
        walking = m.root.position.distanceTo(dest) > 0.025
      m.root.position.lerp(dest, 1 - Math.exp(-14 * dt))
      m.root.rotation.y = a.yaw
      m.body.rotation.z = a.dead ? 1.57 : 0
      m.body.position.y = a.dead ? 0.27 : 0
      m.legs.forEach(
        (v, i) =>
          (v.rotation.x =
            walking && !a.dead
              ? Math.sin(now * 0.012) * [1, -1, -1, 1][i] * 0.51
              : 0),
      )
      if (a.dead && active && distance(a, me) < 2.6) {
        label.hidden = false
        label.textContent = 'Ударь по телу камнем или ножом · добыча'
      }
    }
    for (const [id, f] of fx) {
      const { q, mesh } = f
      if ((f.time -= dt) <= 0) {
        mesh.removeFromParent()
        fx.delete(id)
        continue
      }
      if (q.vx !== undefined) {
        mesh.position.x += q.vx * dt
        mesh.position.z += q.vz * dt
        mesh.position.y += q.vy * dt
        q.vy -= 9.81 * dt
      } else mesh.scale.setScalar(1.55 * Math.sin(f.time * 12))
    }
  }
  return { click, key, update }
}
