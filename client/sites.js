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
export function insideRoom(site, p) {
  return Math.max(Math.abs(p.x - site.x), Math.abs(p.z - site.z)) < 2.85
}
export function siteCollision(sites, p) {
  return sites.some((s) => {
    const x = Math.abs(s.x - p.x),
      z = p.z - s.z
    if (x > 3.32 || Math.abs(z) > 3.32) return false
    return x >= 2.68 || z <= -2.68 || (z >= 2.68 && (x > 0.86 || !s.open))
  })
}
export function reserved(sites, p) {
  return sites.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 11)
}
