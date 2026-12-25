import * as T from 'three'
import { part } from './island.js'
import { titles, colors } from './sites.js'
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
    const top =
      Math.max(
        ...[-3, 0, 3].flatMap((x) =>
          [-3, 3].map((z) => height(s.x + x, s.z + z, seed) - s.y),
        ),
      ) + 3.45
    const h = top + 3
    b(shell, 0, top - h / 2, -3, 6.25, h, 0.32)
    for (const d of [-1, 1]) {
      b(shell, d * 3, top - h / 2, 0, 0.32, h, 6)
      b(shell, d * 2.08, top - h / 2, 3, 2.0, h, 0.32)
      b(shade, d * 1.14, top - h / 2, 3, 0.14, h, 0.46)
      for (const z of [-3, 3]) b(shade, 3 * d, top - h / 2, z, 0.36, h, 0.36)
    }
    b(shade, 0, top, 0, 6.65, 0.32, 6.65)
    b(accent, 0, top - 0.24, 3.21, 6.32, 0.2, 0.26)
    const door = b(accent, 0, top - h / 2, 3, 2.23, h, 0.19)
    sign(
      g,
      titles[s.level].toUpperCase(),
      0,
      top + 0.57,
      s.level ? 3.39 : 8.21,
      4.55,
    )
    if (!s.level) {
      b(0xf8d59c, 0, top + 0.3, 5.9, 8, 0.28, 4.6)
      b(0xce502f, 0, top + 0.51, 8.17, 8, 0.43, 0.2)
      for (const d of [-1, 1]) {
        b(shade, 3.24 * d, top / 2, 6.7, 0.26, top + 3, 0.26)
        b(0xd34331, 3.24 * d, 0.18, 6.7, 1, 2.5, 0.7)
        b(0xece1c8, 3.24 * d, 1.3, 6.7, 0.94, 0.77, 0.77)
        b(shade, 3.24 * d, 1.35, 7.1, 0.56, 0.4, 0.06)
      }
    } else if (s.level === 1) {
      for (const x of [-1.6, 1.6])
        for (const z of [-1.6, 1.6]) b(shade, x, top + 1, z, 0.3, 2, 0.3)
      part(g, new T.SphereGeometry(3.55, 24, 16), 0xb55532, 0, top + 4.68, 0)
      for (const a of [-0.7, 0.7])
        part(
          g,
          new T.TorusGeometry(3.58, 0.11, 8, 40),
          0xf3cb8b,
          0,
          top + 4.68,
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
