export function eye(p) {
  return p.y + (p.low ? 1.04 : 1.62)
}
export function radius(n) {
  return n.type === 'wood' ? 0.38 : 0.89
}
// The mark is fixed in world coordinates between hits, including for other players.
export function marker(n) {
  if (!n.hp || n.hp === 6 || !Number.isFinite(n.angle)) return null
  const tree = n.type === 'wood',
    dy = (
      tree ? [1.65, 1.25, 1.76, 1.31, 1.54] : [0.67, 0.88, 0.74, 0.56, 0.81]
    )[5 - n.hp]
  const r = tree ? 0.405 : 0.9 * Math.sqrt(1 - ((dy - 0.52) / 0.92) ** 2)
  return {
    x: n.x + Math.sin(n.angle) * r,
    z: n.z + Math.cos(n.angle) * r,
    y: n.y + dy,
  }
}
export function visible(n, p) {
  const m = marker(n)
  if (!m) return false
  return (
    (p.x - m.x) * (m.x - n.x) +
      (p.z - m.z) * (m.z - n.z) +
      (n.type === 'wood'
        ? 0
        : (eye(p) - m.y) * (m.y - n.y - 0.52) * (0.89 / 0.92) ** 2) >
    0.035
  )
}
export function target(nodes, p) {
  const x = -Math.sin(p.yaw) * Math.cos(p.pitch),
    z = -Math.cos(p.yaw) * Math.cos(p.pitch),
    y = Math.sin(p.pitch)
  let best = 3.25,
    result
  for (const n of nodes) {
    if (n.until) continue
    const tree = n.type === 'wood',
      dx = n.x - p.x,
      dz = n.z - p.z,
      dy = n.y + 0.52 - eye(p)
    // Ray against a vertical cylinder or the boulder's ellipsoid.
    const k = tree ? 0 : (0.89 / 0.92) ** 2,
      a = x * x + z * z + k * y * y,
      b = dx * x + dz * z + k * dy * y
    const disc = b * b - a * (dx * dx + dz * dz + k * dy * dy - radius(n) ** 2)
    if (disc < 0 || a < 1e-8) continue
    const t = (b - Math.sqrt(disc)) / a
    const h = eye(p) + t * y - n.y
    if (t < 0 || t > best || (tree && (h < -0.2 || h > 3.4))) continue
    best = t
    const m = marker(n)
    const precise =
      visible(n, p) &&
      Math.hypot(m.x - p.x - t * x, m.z - p.z - t * z, m.y - eye(p) - t * y) <
        0.2
    result = { n, precise, angle: Math.atan2(-dx, -dz) }
  }
  return result
}
export function gather({ n, precise, angle }, state, now) {
  state.combo = precise ? (state.last === n.id ? state.combo : 0) + 1 : 0
  state.last = n.id
  n.angle = angle + [0.32, -0.33, 0.21, -0.26, 0.12, 0][6 - n.hp]
  if (--n.hp === 0) n.until = now + 90000
  const amount =
    (n.type === 'wood' ? 4 : 3) +
    (precise ? 2 : 0) +
    (n.until ? 4 + state.combo * 2 : 0)
  return { amount, precise, combo: state.combo, final: !!n.until, type: n.type }
}
