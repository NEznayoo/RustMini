import { scale, random } from '../server/worldGen.js'

// The map, terrain and server use the same two polylines.
export function routes(seed) {
  const rng = random(seed + 5327),
    a = rng() * 6.28,
    b = rng() * 6.28
  const loop = [],
    cross = []
  for (let i = 0; i < 256; i++) {
    const t = (i * Math.PI) / 128
    const r = scale * (49 + 4 * Math.sin(t * 3 + a) + 2 * Math.cos(t * 5 + b))
    const x = r * Math.cos(t),
      z = r * Math.sin(t)
    // Keep the starting clearing free at every map size.
    loop.push({
      x,
      z: z > 0 ? z - Math.max(0, z - 45) * Math.exp((-x * x) / 130) : z,
    })
  }
  loop.push(loop[0])
  for (let i = 0; i <= 128; i++) {
    const u = i / 128
    cross.push({
      x: loop[128].x * (1 - u) + loop[0].x * u,
      z:
        scale *
        (8 * Math.sin(2 * Math.PI * u + b) +
          5 * Math.cos(4 * Math.PI * u + a)) *
        Math.sin(Math.PI * u),
    })
  }
  return [loop, cross]
}
export function onRoad(lines, p, width = 3) {
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        dx = b.x - a.x,
        dz = b.z - a.z
      const u = Math.max(
        0,
        Math.min(
          1,
          ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz),
        ),
      )
      if ((p.x - a.x - u * dx) ** 2 + (p.z - a.z - u * dz) ** 2 < width * width)
        return true
    }
  return false
}
export function hitsCar(cars, p, pad = 0.2) {
  return cars.some((c) => {
    const x = p.x - c.x,
      z = p.z - c.z,
      cs = Math.cos(c.a),
      sn = Math.sin(c.a)
    return (
      Math.abs(x * cs - z * sn) < 2.06 + pad &&
      Math.abs(z * cs + x * sn) < 0.91 + pad
    )
  })
}
export function paintRoads(ctx, lines, mini = false) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const [w, color] of [
    [5.6, '#a8926b'],
    [4.6, '#505968'],
  ]) {
    ctx.lineWidth = w
    ctx.strokeStyle = color
    for (const line of lines) {
      ctx.beginPath()
      for (const p of line) ctx.lineTo(p.x, p.z)
      ctx.stroke()
    }
  }
  if (!mini) {
    ctx.lineCap = 'butt'
    ctx.lineWidth = 0.14
    ctx.strokeStyle = '#ffdc86'
    ctx.setLineDash([2.1, 2.4])
    for (const line of lines) {
      ctx.beginPath()
      for (const p of line) ctx.lineTo(p.x, p.z)
      ctx.stroke()
    }
  }
  ctx.restore()
}
