export let scale = 1
let modern = false
export function configure(size, version) {
  scale = size / 200
  modern = version === 3
}
export const day = 720000
export function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function height(x, z, s) {
  x /= scale
  z /= scale
  const k = modern
      ? ((Math.imul(s, 2654435761) >>> 0) / 4294967296) * 31
      : s % 100,
    r = Math.hypot(x, z)
  const coast = 86 + 6 * Math.sin(x * 0.08 + k) + 4 * Math.cos(z * 0.13 - k)
  const hill =
    5 +
    3 * Math.sin(x * 0.09 + k) * Math.cos(z * 0.1) +
    12 * Math.exp(-((x + 22) ** 2 + (z + 36) ** 2) / 430)
  return Math.max(-6, Math.min((coast - r) * 0.18, hill))
}
export function biome(x, z, y) {
  return y < 1.6
    ? 'Пляж'
    : z < -22 * scale
      ? 'Снег'
      : x > 24 * scale
        ? 'Пустыня'
        : 'Лес'
}
export function generate(seed, size = 200) {
  configure(size, 3)
  const rnd = random(seed),
    nodes = []
  function add(x, z, type) {
    const y = height(x, z, seed)
    nodes.push({ id: nodes.length, x, y, z, type, hp: 6, until: 0 })
  }
  add(0, 53.8, 'wood')
  add(2.2, 54.6, 'stone')
  add(-4, 53, 'ore')
  for (let i = 0; i < 460 * scale ** 2; i++) {
    const x = (rnd() * 180 - 90) * scale,
      z = (rnd() * 180 - 90) * scale,
      y = height(x, z, seed)
    if (
      y < 0.45 ||
      Math.hypot(x, z - 56) < 6 ||
      nodes.some((n) => Math.hypot(x - n.x, z - n.z) < 3)
    )
      continue
    add(
      x,
      z,
      rnd() < (biome(x, z, y) === 'Лес' ? 0.72 : 0.36)
        ? 'wood'
        : rnd() < 0.35
          ? 'ore'
          : 'stone',
    )
  }
  return { seed, size, version: 3, nodes, phase: 0.39, players: {} }
}
