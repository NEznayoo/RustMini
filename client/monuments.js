import * as T from 'three'
import { part } from './island.js'
import { titles, colors, walls, fixtures } from './sites.js'
import { height } from '../server/worldGen.js'
const cube = new T.BoxGeometry()
function box(g, c, x, y, z, w, h, d) {
  const m = part(g, cube, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
function sign(g, text, x, y, z, width) {
  const cn = document.createElement('canvas')
  cn.width = 512
  cn.height = 96
  const ctx = cn.getContext('2d')
  ctx.fillStyle = '#192731'
  ctx.fillRect(0, 0, 512, 96)
  ctx.fillStyle = '#f9ebce'
  ctx.font = 'bold 56px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(text, 256, 69, 485)
  const map = new T.CanvasTexture(cn)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, (width * 96) / 512),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  )
  mesh.position.set(x, y, z)
  g.add(mesh)
}
export function monuments(scene, sites, seed) {
  const doors = sites.map((s) => {
    const g = new T.Group()
    scene.add(g)
    g.position.set(s.x, s.y, s.z)
    const shade = 0x304254,
      accent = colors[s.level],
      shell = [0xe8c389, 0x899cb8, 0x687563][s.level]
    const b = (...args) => box(g, ...args)
    const ground = (x, z) => height(s.x + x, s.z + z, seed) - s.y
    const heights = [-8, -4, 0, 4, 8].flatMap((x) =>
      [-7, -3, 0, 3, 7].map((z) => ground(x, z)),
    )
    const top = Math.max(...heights) + 4.2,
      bottom = Math.min(...heights) - 0.5,
      h = top - bottom,
      mid = (top + bottom) / 2
    for (const [i, [x, z, w, d]] of walls.entries()) {
      b(i > 8 ? shade : shell, x, mid, z, w, h, d)
      b(accent, x, top - 0.48, z, w + 0.035, 0.18, d + 0.035)
    }
    b(shade, 0, top, -2, 11.6, 0.32, 10.6)
    b(shade, 0, top, 5.15, 16.6, 0.32, 4.65)
    for (const x of [-6.8, 6.8]) b(shade, x, top, -0.6, 2.95, 0.32, 7.4)
    for (const z of [-5, 0, 5]) {
      if (z === 0) {
        const light = new T.PointLight(0xffe6c1, 15, 12)
        light.position.set(0, top - 0.65, z)
        g.add(light)
      }
      b(0xffefd7, 0, top - 0.23, z, 3, 0.13, 0.55).material.emissive.setHex(
        0xffecd4,
      )
    }
    for (const d of [-1, 1]) {
      const x = d * 6,
        y = ground(x, 7)
      b(shade, x, y + 1.8, 7.16, 3.8, 1.88, 0.085)
      b(0x446876, x, y + 1.8, 7.215, 3.62, 1.7, 0.045)
      for (const a of [-0.9, 0, 0.9])
        b(shade, x + a, y + 1.8, 7.26, 0.072, 1.78, 0.065)
      b(shade, x, y + 0.86, 7.27, 3.98, 0.12, 0.32)
      sign(g, d < 0 ? '← СНАБЖЕНИЕ' : 'НЕФТЬ →', x, y + 3.1, 7.24, 2.7)
      for (const a of [-1, 1]) b(shade, x + a * 1.94, mid, 7.09, 0.15, h, 0.29)
    }
    const door = b(accent, 0, mid, 3, 3, h, 0.2)
    sign(g, 'СКЛАД  /  0' + (s.level + 1), 0, top - 0.87, 3.22, 3.7)
    sign(g, titles[s.level].toUpperCase(), 0, top + 0.32, 7.52, 6)
    b(accent, 0, top, 7.4, 16.65, 0.42, 0.18)
    for (const [x, z, w, d] of fixtures[s.level]) {
      const y = ground(x, z)
      if (!s.level) {
        b(0xd34331, x, y + 0.55, z, w, 1.6, d)
        b(0xeee9cc, x, y + 1.6, z, w, 0.8, d)
        b(shade, x, y + 1.6, z + d / 2, 0.67, 0.4, 0.06)
      } else if (s.level === 1) {
        part(
          g,
          new T.CylinderGeometry(0.7, 0.7, 3.6, 16),
          0xc56430,
          x,
          y + 1.35,
          z,
        )
        for (const dy of [0.4, 2.6]) b(shade, x, y + dy, z, w, 0.16, d)
      } else {
        for (const dy of [0.28, 0.96]) b(0x415344, x, y + dy, z, w, 0.65, d)
        for (const a of [-0.32, 0.32])
          b(0x232e2e, x + w * a, y + 0.63, z, 0.1, 1.36, d + 0.05)
      }
    }
    if (s.level === 1) {
      for (const x of [-1.6, 1.6])
        for (const z of [-1.6, 1.6]) b(shade, x, top + 1, z, 0.3, 2, 0.3)
      part(g, new T.SphereGeometry(5.65, 24, 16), 0xb55532, 0, top + 6.7, 0)
      for (const a of [-0.7, 0.7])
        part(
          g,
          new T.TorusGeometry(5.7, 0.11, 8, 40),
          0xf3cb8b,
          0,
          top + 6.7,
          0,
        ).rotation.x = a
    } else {
      b(shade, 0, top + 1.15, 0, 3.7, 2.3, 3.7)
      b(0x71a1b3, 0, top + 2.7, 0, 4.6, 1, 4.6)
      b(0x314335, 0, top + 3.26, 0, 5, 0.3, 5)
      b(shade, 0.7, top + 5, 0, 0.17, 4, 0.17)
      b(accent, 1.5, top + 6.34, 0, 1.6, 0.94, 0.09)
      for (let i = 0; i < 5; i++)
        b(shade, -2 + i, top + 2.7, 2.31, 0.1, 1, 0.08)
    }
    return door
  })
  function update(next) {
    doors.forEach((g, i) => (g.visible = !next[i].open))
  }
  update(sites)
  return update
}
export function equipment(g, o) {
  const b = (...args) => box(g, ...args),
    c = colors[o.level],
    dark = 0x263645
  if (o.kind === 'barrel') {
    part(g, new T.CylinderGeometry(0.42, 0.42, 1.13, 18), 0x202c37, 0, 0.56, 0)
    for (const y of [0.22, 0.88])
      part(g, new T.CylinderGeometry(0.44, 0.44, 0.1, 18), 0xe3973c, 0, y, 0)
  } else if (o.kind === 'panel' || o.kind === 'reader') {
    b(dark, 0, 0.72, 0, 0.58, 1.52, 0.38)
    b(o.kind === 'panel' ? 0xffc33f : c, 0, 1.2, 0, 0.69, 0.65, 0.49)
    sign(g, o.kind === 'panel' ? 'ЩИТ' : 'КАРТА', 0, 1.72, 0, 1.18)
  } else if (o.kind === 'recycler' || o.kind === 'refinery') {
    const oil = o.kind === 'refinery'
    b(dark, 0, 0.46, 0, 1.65, 0.92, 1.16)
    b(oil ? 0xea743c : 0x42ae84, 0, 1, 0, 1.84, 0.49, 1.21)
    for (const x of [-0.4, 0.4])
      part(
        g,
        new T.CylinderGeometry(0.31, 0.31, oil ? 1.42 : 0.45, 12),
        0x94a1aa,
        x,
        oil ? 1.83 : 1.28,
        0,
      )
    sign(g, oil ? 'ПЕРЕГОНКА' : 'ПЕРЕРАБОТКА', 0, oil ? 2.85 : 1.83, 0, 2.14)
  } else {
    b(dark, 0, 0.43, 0, 1.44, 0.82, 0.87)
    b(o.kind === 'vault' ? c : 0xf3c360, 0, 0.84, 0, 1.51, 0.18, 0.94)
    for (const x of [-0.48, 0.48]) b(0x899aaa, x, 0.49, 0, 0.11, 0.99, 0.96)
    sign(g, o.kind === 'vault' ? 'СКЛАД' : 'СНАБЖЕНИЕ', 0, 1.25, 0, 1.73)
  }
}
