export const titles = ['АЗС «Маяк»', 'Сфера «Орбита»', 'Гарнизон «Рубеж»']
export const cards = ['green', 'blue', 'red']
export const colors = [0x49d896, 0x459afa, 0xff5342]
export const recycle = {
  axe: { scrap: 3, metal: 1 },
  pick: { scrap: 3, metal: 1 },
  med: { cloth: 3, scrap: 3 },
  helmet: { metal: 2, cloth: 1, scrap: 3 },
  parka: { cloth: 6, scrap: 5 },
  drill: { metal: 5, scrap: 7 },
  gear: { scrap: 6, metal: 2 },
  wire: { scrap: 4, cloth: 2 },
}

// x, z, width, depth in local metres. Geometry and navigation share the same plan.
export const walls = [
  [0, -7, 11.3, 0.3],
  [-5.5, -2, 0.3, 10],
  [5.5, -2, 0.3, 10],
  [-3.5, 3, 4, 0.3],
  [3.5, 3, 4, 0.3],
  [-8, 1, 0.28, 10],
  [8, 1, 0.28, 10],
  [-6, 7, 4, 0.28],
  [6, 7, 4, 0.28],
  [-2.4, -3.5, 0.25, 3],
  [2.4, -0.5, 0.25, 3],
]
export const fixtures = [
  [
    [-4.9, 5.8, 1, 0.85],
    [4.9, 5.8, 1, 0.85],
    [-4, -2, 1.3, 1],
    [4, -4.7, 1.3, 1],
  ],
  [
    [-3.8, 5.8, 1.4, 1.4],
    [3.8, 5.8, 1.4, 1.4],
    [-4, -4.9, 1.4, 1.4],
    [4, -3, 1.4, 1.4],
  ],
  [
    [-3.9, 5.8, 2, 0.8],
    [3.9, 5.8, 2, 0.8],
    [-4, 0.5, 1.6, 0.9],
    [4, -4, 1.6, 0.9],
  ],
]
export function insideRoom(site, p) {
  return (
    Math.abs(p.x - site.x) < 5.35 && p.z - site.z < 2.85 && p.z - site.z > -6.85
  )
}
export function siteCollision(sites, p) {
  return sites.some((s) => {
    const x = p.x - s.x,
      z = p.z - s.z
    if (Math.abs(x) > 8.5 || Math.abs(z) > 7.5) return false
    const touches = ([cx, cz, w, d]) =>
      Math.abs(x - cx) < w / 2 + 0.21 && Math.abs(z - cz) < d / 2 + 0.21
    return (
      (!s.open && touches([0, 3, 3, 0.3])) ||
      walls.some(touches) ||
      fixtures[s.level].some(touches)
    )
  })
}
export function reserved(sites, p) {
  return sites.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 11)
}
