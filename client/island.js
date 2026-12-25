import { roadScene } from './traffic.js'
import { routes, onRoad, hitsCar } from './routes.js'
import { daylight } from './cycle.js'
import * as T from 'three'
import { height, biome, random, scale } from '../server/worldGen.js'
import { marker, visible } from '../server/combat.js'
const materials = new Map()
export function plastic(color) {
  if (!materials.has(color))
    materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.31 }))
  return materials.get(color)
}
export function part(parent, geo, color, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, plastic(color))
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
const palette = {
  Лес: 0x80c86a,
  Снег: 0xdbf6ff,
  Пляж: 0xffdb91,
  Пустыня: 0xf0a15e,
}
export function island(scene, seed, nodes, cars, sites = []) {
  const lines = routes(seed)
  const paving = (x, z) =>
    sites.some((s) => Math.abs(s.x - x) < 8.6 && Math.abs(s.z - z) < 7.8)
  const rnd = random(seed)
  const land = new T.PlaneGeometry(
    230 * scale,
    230 * scale,
    Math.round(230 * scale),
    Math.round(230 * scale),
  ).rotateX(-Math.PI / 2)
  const pos = land.attributes.position,
    colors = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = height(x, z, seed)
    pos.setY(i, h)
    colors.push(
      ...new T.Color(paving(x, z) ? 0x858785 : palette[biome(x, z, h)])
        .multiplyScalar(0.92 + 0.08 * rnd())
        .toArray(),
    )
  }
  land.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  land.computeVertexNormals()
  scene.add(
    new T.Mesh(
      land,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66 }),
    ),
  )
  roadScene(scene, land, seed, cars)
  const sea = part(scene, new T.PlaneGeometry(700, 700), 0x169faf)
  sea.rotation.x = -Math.PI / 2
  const waves = new T.Group()
  scene.add(waves)
  const sky = new T.Color(),
    light = new T.DirectionalLight(0xffefd6, 3)
  scene.background = sky
  scene.fog = new T.FogExp2(0xccecff, 0.011)
  const ambient = new T.HemisphereLight(0xe1faff, 0xffd5ab, 1.65)
  scene.add(light, ambient)
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 1100 }, () =>
          new T.Vector3().randomDirection().multiplyScalar(180).toArray(),
        ).flat(),
        3,
      ),
    ),
    new T.PointsMaterial({ size: 0.52, fog: false, transparent: true }),
  )
  scene.add(stars)
  const sun = new T.Mesh(
    new T.SphereGeometry(7, 24, 16),
    new T.MeshBasicMaterial({ color: 0xfff1b1, fog: false }),
  )
  scene.add(sun)
  // Batch repeated parts by shape. Each instance keeps the resource id.
  const groups = {},
    records = nodes.map(() => [])
  function batch(key, geo, parent = scene, count = nodes.length) {
    const m = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({ roughness: 0.33 }),
      count,
    )
    m.count = 0
    m.frustumCulled = false
    parent.add(m)
    groups[key] = m
  }
  batch('trunk', new T.CylinderGeometry(0.36, 0.41, 4.4, 16))
  batch('crown', new T.SphereGeometry(1, 12, 10), scene, nodes.length * 3)
  batch('rock', new T.DodecahedronGeometry(1, 1))
  batch('shade', new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2))
  batch('foam', new T.BoxGeometry(1, 0.018, 0.13), waves, 750)
  batch('grass', new T.ConeGeometry(0.095, 0.46, 5), scene, 5000)
  const obj = new T.Object3D()
  function put(n, key, c, x, y, z, w = 1, h = 1, d = 1) {
    const m = groups[key],
      i = m.count++
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.updateMatrix()
    m.setColorAt(i, new T.Color(c))
    m.setMatrixAt(i, obj.matrix)
    if (n) records[n.id].push([m, i, obj.matrix.clone()])
  }
  for (let i = 0; i < 750; i++)
    put(
      null,
      'foam',
      0x84e7ea,
      rnd() * 330 - 165,
      0.03,
      rnd() * 330 - 165,
      1 + rnd() * 3,
    )
  for (let i = 0; i < 2400; i++) {
    const x = (rnd() * 170 - 85) * scale,
      z = (rnd() * 170 - 85) * scale,
      y = height(x, z, seed)
    if (
      paving(x, z) ||
      onRoad(lines, { x, z }, 3.05) ||
      hitsCar(cars, { x, z }, 0.3) ||
      biome(x, z, y) !== 'Лес'
    )
      continue
    for (let j = 0; j < 2; j++)
      put(
        null,
        'grass',
        j ? 0xb1de5b : 0x50ac59,
        x + j * 0.13,
        y + 0.1,
        z,
        1,
        rnd() + 0.4,
        1,
      )
  }
  for (const n of nodes) {
    const { x, y, z } = n,
      b = biome(x, z, y)
    put(
      n,
      'shade',
      new T.Color(palette[b]).multiplyScalar(0.62),
      x,
      y + 0.035,
      z,
      1.08,
      1,
      1.08,
    )
    if (n.type === 'wood') {
      put(n, 'trunk', 0xa75931, x, y + 1.55, z)
      const scale = 0.86 + rnd() * 0.44
      const tint =
        b === 'Снег'
          ? 0xccf6ff
          : b === 'Пустыня'
            ? 0xf77a3b
            : rnd() > 0.48
              ? 0x18a882
              : 0x52bb54
      for (let j = 0; j < 3; j++) {
        const w = (1.65 - j * 0.36) * scale
        put(
          n,
          'crown',
          j === 0 ? new T.Color(tint).multiplyScalar(0.69) : tint,
          x,
          y + 3.46 + j * scale,
          z,
          w,
          1.12 * scale,
          w,
        )
      }
    } else
      put(
        n,
        'rock',
        n.type === 'ore' ? 0xd16f3c : rnd() > 0.5 ? 0x8597ae : 0x9ca5c3,
        x,
        y + 0.52,
        z,
        0.89,
        0.92,
        0.89,
      )
  }
  const hidden = new T.Matrix4().makeScale(0, 0, 0)
  function refresh(n) {
    for (const [m, i, matrix] of records[n.id]) {
      m.setMatrixAt(i, n.until ? hidden : matrix)
      m.instanceMatrix.needsUpdate = true
    }
  }
  nodes.forEach(refresh)
  scene.userData.refresh = refresh
  const cross = new T.Group(),
    dot = new T.Group()
  scene.add(cross, dot)
  for (const angle of [-0.78, 0.78]) {
    const bar = part(cross, new T.BoxGeometry(0.37, 0.073, 0.04), 0xff3020)
    bar.material.emissive.setHex(0xee1200)
    bar.rotation.z = angle
  }
  part(dot, new T.SphereGeometry(0.119), 0xffef68).material.emissive.setHex(
    0xffbf20,
  )
  part(
    dot,
    new T.TorusGeometry(0.164, 0.014, 6, 24),
    0xffffff,
  ).material.emissive.setHex(0xffffff)
  const marks = nodes.map((n) => {
    const mesh = (n.type === 'wood' ? cross : dot).clone()
    scene.add(mesh)
    return mesh
  })
  scene.remove(cross, dot)
  const night = new T.Color(0x101931),
    noon = new T.Color(0x7dd5ff),
    dusk = new T.Color(0xff9967),
    white = new T.Color(0xffffff)
  const solar = new T.Color(0xffefd6),
    sunset = new T.Color(0xff783b)
  const moon = new T.Mesh(
    new T.SphereGeometry(4.5, 20, 12),
    new T.MeshBasicMaterial({ color: 0xc2dcff, fog: false, transparent: true }),
  )
  scene.add(moon)
  sun.material.transparent = true
  return function update(p, time, cam) {
    const {
      angle: a,
      brightness: k,
      warm,
      stars: starOpacity,
      direct,
    } = daylight(time)
    sky
      .copy(night)
      .lerp(noon, k)
      .lerp(dusk, warm * 0.52)
    scene.fog.color.copy(sky).lerp(white, k * 0.32)
    ambient.intensity = 0.34 + 1.47 * k
    light.intensity = 2.7 * direct
    light.color.copy(solar).lerp(sunset, warm)
    light.position.set(Math.cos(a), Math.sin(a), 0.48)
    moon.position
      .copy(light.position)
      .normalize()
      .multiplyScalar(-160)
      .add(cam.position)
    moon.material.opacity = starOpacity
    sun.material.opacity = Math.min(1, direct * 6)
    sun.position
      .copy(light.position)
      .normalize()
      .multiplyScalar(160)
      .add(cam.position)
    stars.position.copy(cam.position)
    stars.material.opacity = starOpacity
    waves.position.x = Math.sin(time * Math.PI * 208) * 1.8
    for (const n of nodes) {
      const g = marks[n.id]
      g.visible =
        visible(n, p) && !n.until && Math.hypot(n.x - p.x, n.z - p.z) < 4.4
      if (!g.visible) continue
      g.position.copy(marker(n))
      g.rotation.y = n.angle
    }
  }
}
