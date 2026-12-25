import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { height, scale } from '../server/worldGen.js'
import { routes, paintRoads } from './routes.js'

export function roadScene(scene, land, seed, cars) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const ctx = canvas.getContext('2d')
  ctx.translate(1024, 1024)
  const factor = 2048 / (230 * scale)
  ctx.scale(factor, factor)
  paintRoads(ctx, routes(seed))
  for (const car of cars) {
    ctx.save()
    ctx.translate(car.x, car.z)
    ctx.rotate(-car.a)
    ctx.fillStyle = '#66513d'
    ctx.beginPath()
    ctx.roundRect(-2.01, -0.86, 4.02, 1.8, 0.46)
    ctx.fill()
    ctx.fillStyle = '#453b38'
    for (const x of [-1.29, 1.29])
      for (const z of [-0.84, 0.84]) {
        ctx.beginPath()
        ctx.ellipse(x, z, 0.44, 0.22, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    ctx.restore()
  }
  const asphalt = new T.CanvasTexture(canvas)
  asphalt.colorSpace = T.SRGBColorSpace
  asphalt.anisotropy = 4
  const road = new T.Mesh(
    land,
    new T.MeshStandardMaterial({
      map: asphalt,
      alphaTest: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      roughness: 0.89,
    }),
  )
  scene.add(road)
  cars.forEach((car, i) => {
    const parts = []
    function shape(geo, color, x, y, z) {
      const rgb = new T.Color(color)
      const tint = new T.BufferAttribute(
        new Float32Array(geo.attributes.position.count * 3),
        3,
      )
      for (let j = 0; j < tint.count; j++) tint.setXYZ(j, rgb.r, rgb.g, rgb.b)
      geo.setAttribute('color', tint)
      geo.translate(x, y, z)
      parts.push(geo)
    }
    function box(c, x, y, z, w, h, d) {
      shape(new T.BoxGeometry(w, h, d), c, x, y, z)
    }
    const { x, y, z, a, model } = car
    const paint = [0xe6783d, 0x498fa4, 0xe2bb58, 0xb14a49, 0x749572][i % 5],
      dark = 0x29323d
    box(dark, 0, 0.4, 0, 3.98, 0.2, 1.7)
    box(paint, 0, 0.73, 0, 4, 0.58, 1.73)
    const cab = model === 0 ? -0.18 : model === 1 ? -0.3 : 0.53,
      wide = model === 0 ? 2.16 : model === 1 ? 3.14 : 1.37
    box(0x244356, cab, 1.28, 0, wide, 0.61, 1.52)
    box(paint, cab, 1.63, 0, wide + 0.09, 0.14, 1.64)
    for (const dir of [-1, 1]) {
      box(paint, cab + dir * wide * 0.485, 1.3, 0, 0.1, 0.62, 1.61)
      box(paint, cab, 1.31, dir * 0.78, 0.105, 0.62, 0.08)
      box(0xffe6a3, 2.01, 0.8, 0.58 * dir, 0.07, 0.22, 0.38)
      box(0x992d21, -2.015, 0.74, 0.57 * dir, 0.05, 0.22, 0.31)
      box(0x606673, dir * 2.03, 0.47, 0, 0.13, 0.16, 1.83)
      box(0x824530, -1.7, 0.62, 0.87 * dir, 0.47, 0.21, 0.03)
      if (model === 2) box(paint, -1.1, 1.08, dir * 0.8, 1.7, 0.29, 0.12)
      for (const axle of [-1.29, 1.29]) {
        shape(
          new T.CylinderGeometry(0.41, 0.41, 0.26, 14).rotateX(Math.PI / 2),
          dark,
          axle,
          0.4,
          dir * 0.84,
        )
        shape(
          new T.CylinderGeometry(0.21, 0.21, 0.04, 10).rotateX(Math.PI / 2),
          0x9ca7a9,
          axle,
          0.4,
          dir * 0.98,
        )
      }
    }
    if (model === 1) box(paint, -1.21, 1.32, 0, 1.32, 0.62, 1.6)
    if (model === 2) box(0x694732, -1.1, 1.05, 0, 1.64, 0.08, 1.5)
    box(dark, 2.015, 0.74, 0, 0.09, 0.22, 0.66)
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 }),
    )
    const cs = Math.cos(a),
      sn = Math.sin(a)
    const slope = (dx, dz) =>
      (height(x + dx, z + dz, seed) - height(x - dx, z - dz, seed)) / 2
    mesh.position.set(x, y + 0.025, z)
    mesh.rotation.set(
      -Math.atan(slope(sn, cs)),
      a,
      Math.atan(slope(cs, -sn)),
      'YXZ',
    )
    scene.add(mesh)
  })
}
