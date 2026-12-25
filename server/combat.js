export function eye(p) {
  return p.y + (p.low ? 1.04 : 1.62)
}
export function radius(n) {
  return n.type === 'wood' ? 0.38 : 0.81
}
export function marker(n, p) {
  const a =
    Math.atan2(p.x - n.x, p.z - n.z) +
    [0, 0.32, -0.33, 0.21, -0.26, 0.12][6 - n.hp]
  const tree = n.type === 'wood',
    r = tree ? 0.41 : 0.89
  return {
    x: n.x + Math.sin(a) * r,
    z: n.z + Math.cos(a) * r,
    y:
      n.y +
      (tree
        ? [1.6, 1.15, 1.76, 1.36, 1.04, 1.54]
        : [0.76, 0.52, 0.84, 0.64, 0.48, 0.72])[6 - n.hp],
  }
}
// Pick the nearest trunk or boulder intersected by the view ray.
export function target(nodes, p) {
  const x = -Math.sin(p.yaw),
    z = -Math.cos(p.yaw)
  let best = 3.25,
    result
  for (const n of nodes) {
    if (n.until) continue
    const dx = n.x - p.x,
      dz = n.z - p.z,
      side = dx * z - dz * x
    const d2 = radius(n) ** 2 - side ** 2
    if (d2 < 0) continue
    const t = dx * x + dz * z - Math.sqrt(d2)
    if (t < 0 || t / Math.cos(p.pitch) > best) continue
    const y = eye(p) + t * Math.tan(p.pitch)
    if (y < n.y - 0.2 || y > n.y + (n.type === 'wood' ? 3.4 : 1.38)) continue
    best = t / Math.cos(p.pitch)
    const m = marker(n, p)
    const along = (m.x - p.x) * x + (m.z - p.z) * z
    const precise =
      Math.hypot(
        (m.x - p.x) * z - (m.z - p.z) * x,
        (m.y - eye(p)) * Math.cos(p.pitch) - along * Math.sin(p.pitch),
      ) < 0.185
    result = { n, precise }
  }
  return result
}
export function gather(hit, state, now) {
  const { n, precise } = hit
  state.combo = precise ? (state.last === n.id ? state.combo : 0) + 1 : 0
  state.last = n.id
  if (--n.hp === 0) n.until = now + 90000
  const amount =
    (n.type === 'wood' ? 4 : 3) +
    (precise ? 2 : 0) +
    (n.until ? 4 + state.combo * 2 : 0)
  return { amount, precise, combo: state.combo, final: !!n.until, type: n.type }
}
