export const names = {
  plan: 'План постройки',
  hammer: 'Киянка',
  hq: 'МВК',
  tool: 'Ударный камень',
  wood: 'Древесина',
  stone: 'Камень',
  ore: 'Железная руда',
  metal: 'Железо',
  cloth: 'Ткань',
  berry: 'Ягоды',
  meal: 'Печёные ягоды',
  cap: 'Шапка',
  coat: 'Куртка',
  pants: 'Брюки',
  fire: 'Костёр',
  kiln: 'Печь',
  bed: 'Спальник',
  pack: 'Рюкзак',
  bandage: 'Бинт',
}
export const recipes = {
  plan: { wood: 2 },
  hammer: { wood: 4 },
  hq: { metal: 4 },
  fire: { wood: 8, stone: 3 },
  bed: { cloth: 12 },
  kiln: { stone: 14, wood: 8 },
  bandage: { cloth: 3 },
  cap: { cloth: 4 },
  coat: { cloth: 8 },
  pants: { cloth: 6 },
  armor: { metal: 4, cloth: 6 },
}
names.armor = 'Бронежилет'
export const wear = { cap: 24, coat: 25, armor: 25, pants: 26 }
export const builds = ['fire', 'kiln', 'bed']
export const max = (id) =>
  wear[id] || ['tool', 'plan', 'hammer'].includes(id) || builds.includes(id)
    ? 1
    : 999
export function count(slots, id) {
  return slots.slice(0, 24).reduce((a, s) => a + (s?.id === id ? s.qty : 0), 0)
}
export function protection(slots) {
  const gear = slots
    .slice(24)
    .filter(Boolean)
    .map((s) => s.id)
  return {
    warm: gear.reduce(
      (a, id) => a + { coat: 42, cap: 24, pants: 29, armor: 12 }[id],
      0,
    ),
    guard: gear.length * 8 + (gear.includes('armor') ? 32 : 0),
    rad: gear.length * 10 + (gear.includes('armor') ? 20 : 0),
  }
}
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}
