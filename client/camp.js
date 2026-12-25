import { equipment } from './monuments.js'
import { stations } from './items.js'
import * as T from 'three'
import { part } from './island.js'
export function campScene(scene, objects) {
  const models = new Map()
  const ball = new T.SphereGeometry(1, 9, 7),
    cube = new T.BoxGeometry()
  function build(o) {
    const g = new T.Group()
    g.position.set(o.x, o.y, o.z)
    scene.add(g)
    function shape(geo, color, x, y, z, w, h, d) {
      const m = part(g, geo, color, x, y, z)
      m.scale.set(w, h, d)
      return m
    }
    if (
      o.level !== undefined &&
      [
        'vault',
        'supply',
        'reader',
        'panel',
        'barrel',
        'refinery',
        'recycler',
      ].includes(o.kind)
    )
      equipment(g, o)
    else if (o.kind === 'cache') {
      shape(cube, 0x293f58, 0, 0.36, 0, 1.05, 0.72, 0.72)
      shape(cube, 0xff9637, 0, 0.68, 0, 1.09, 0.18, 0.77)
      for (const x of [-0.35, 0.35])
        shape(cube, 0x859dae, x, 0.39, 0, 0.085, 0.8, 0.8)
      shape(cube, 0xffdc69, 0, 0.41, 0, 0.23, 0.17, 0.76)
    } else if (Object.hasOwn(stations, o.kind)) {
      const n = stations[o.kind],
        c = [0xac87fa, 0x31c89b, 0x429aff, 0xff973d][n]
      for (const x of [-0.59, 0.59])
        for (const z of [-0.29, 0.29])
          shape(cube, 0x2a4357, x, 0.45, z, 0.13, 0.9, 0.13)
      shape(cube, c, 0, 0.94, 0, 1.55, 0.14, 0.94)
      shape(cube, 0x224055, 0, 1.33, -0.36, 1.46, 0.65, 0.1)
      for (let j = 0; j < n; j++)
        shape(cube, c, (j - (n - 1) / 2) * 0.24, 1.34, -0.36, 0.13, 0.42, 0.13)
      if (n) shape(cube, 0x465577, -0.36, 1.15, 0.1, 0.35, 0.28, 0.35)
      else {
        shape(cube, 0xf3edcd, 0, 1.025, 0.07, 0.87, 0.04, 0.5)
        shape(ball, c, 0, 1.33, -0.36, 0.18, 0.18, 0.11)
      }
    } else if (o.crop === 'cloth') {
      for (let i = 0; i < 7; i++) {
        const a = (i * 6.28) / 7
        const leaf = shape(
          ball,
          i % 2 ? 0x71d44d : 0x42a952,
          0.17 * Math.cos(a),
          0.38,
          0.17 * Math.sin(a),
          0.085,
          0.46,
          0.085,
        )
        leaf.rotation.z = -0.42 * Math.cos(a)
        leaf.rotation.x = 0.42 * Math.sin(a)
      }
      shape(ball, 0xfff8d5, 0, 0.8, 0, 0.13, 0.14, 0.13)
    } else if (o.kind === 'bush') {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257,
          x = Math.cos(a) * 0.23,
          z = Math.sin(a) * 0.23
        shape(ball, 0x157c56, x, 0.25, z, 0.27, 0.39, 0.27)
        shape(ball, 0xff4272, x * 1.55, 0.56, z * 1.55, 0.098, 0.098, 0.098)
      }
      shape(ball, 0x4ab563, 0, 0.47, 0, 0.29, 0.4, 0.29)
    } else if (o.kind === 'bed') {
      shape(cube, 0x165873, 0, 0.085, 0, 0.92, 0.19, 1.94)
      for (let i = 0; i < 6; i++)
        shape(
          ball,
          i === 5 ? 0xffdda3 : 0x26b49c,
          0,
          0.22,
          -0.76 + i * 0.3,
          0.48,
          0.16,
          0.245,
        )
    } else if (o.kind === 'pack') {
      shape(cube, 0xe68c43, 0, 0.32, 0, 0.62, 0.65, 0.42)
      shape(cube, 0x64392d, 0, 0.28, 0.21, 0.45, 0.28, 0.13)
    } else {
      const kiln = o.kind === 'kiln'
      if (kiln) {
        part(
          g,
          new T.CylinderGeometry(0.33, 0.64, 1.17, 12),
          0xba623f,
          0,
          0.54,
          0,
        )
        part(
          g,
          new T.CylinderGeometry(0.38, 0.38, 0.16, 12),
          0x554955,
          0,
          1.16,
          0,
        )
      } else
        for (let i = 0; i < 3; i++)
          shape(
            cube,
            0x834326,
            0,
            0.14 + i * 0.07,
            0,
            0.22,
            0.21,
            1,
          ).rotation.y = i * 1.05
      for (let i = 0; i < 9; i++)
        shape(
          ball,
          0x737c93,
          Math.cos(i * 0.698) * 0.57,
          0.1,
          Math.sin(i * 0.698) * 0.57,
          0.21,
          0.18,
          0.21,
        )
      const flame = (g.userData.flame = new T.Group())
      flame.position.y = kiln ? 1.18 : 0.25
      g.add(flame)
      for (let i = 0; i < 3; i++) {
        const m = part(
          flame,
          new T.ConeGeometry(0.19, i === 1 ? 0.79 : 0.54, 7),
          i === 1 ? 0xffbe38 : 0xff7433,
          (i - 1) * 0.14,
          0.28,
          0,
        )
        m.material.emissive.setHex(i === 1 ? 0xff9f22 : 0xef3911)
      }
    }
    return g
  }
  // Limit simultaneous dynamic lights regardless of camp size.
  const lights = Array.from({ length: 3 }, () => {
    const l = new T.PointLight(0xff943a, 0, 6)
    scene.add(l)
    return l
  })
  return (p, t) => {
    const lit = []
    for (const [id, g] of models)
      if (!objects.has(id)) {
        scene.remove(g)
        models.delete(id)
      }
    for (const o of objects.values()) {
      const d = Math.hypot(p.x - o.x, p.z - o.z)
      if (!models.has(o.id) && d < 50) models.set(o.id, build(o))
      const g = models.get(o.id)
      if (!g) continue
      g.visible = !o.covered && !o.until && d < 50
      if (g.userData.flame) {
        const f = g.userData.flame
        f.visible = o.lit
        f.scale.y = 1 + 0.14 * Math.sin(t * 0.013)
        if (o.lit && d < 15) lit.push({ d, g, f })
      }
    }
    lit.sort((a, b) => a.d - b.d)
    lights.forEach((l, i) => {
      const v = lit[i]
      l.intensity = v ? 10 + Math.sin(t * 0.018) : 0
      if (v) {
        l.position.copy(v.g.position)
        l.position.y += v.f.position.y + 0.7
      }
    })
  }
}
