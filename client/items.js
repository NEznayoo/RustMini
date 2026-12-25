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
export const wear = {
  cap: 24,
  helmet: 24,
  parka: 25,
  coat: 25,
  armor: 25,
  pants: 26,
}
export const builds = ['fire', 'kiln', 'bed']
export const max = (id) =>
  wear[id] ||
  (weapons[id] && !['bean', 'satchel', 'c4', 'spear'].includes(id)) ||
  id === 'saw' ||
  ['tool', 'plan', 'hammer', 'axe', 'pick', 'drill'].includes(id) ||
  builds.includes(id)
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
      (a, id) =>
        a +
        {
          bandit: 32,
          coat: 42,
          helmet: 16,
          parka: 78,
          cap: 24,
          pants: 29,
          armor: 12,
        }[id],
      0,
    ),
    guard:
      gear.length * 8 +
      (gear.includes('helmet') ? 15 : 0) +
      (gear.includes('armor') ? 32 : 0),
    rad: gear.length * 10 + (gear.includes('armor') ? 20 : 0),
  }
}
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export const stations = { bench1: 1, bench2: 2, bench3: 3, lab: 0 }
Object.assign(names, {
  bench1: 'Верстак I',
  bench2: 'Верстак II',
  bench3: 'Верстак III',
  lab: 'Стол исследований',
  scrap: 'Скрап',
  cache: 'Контейнер',
  axe: 'Топор',
  pick: 'Кирка',
  med: 'Аптечка',
  helmet: 'Шлем',
  parka: 'Парка',
  drill: 'Бур',
})
builds.push(...Object.keys(stations))
Object.assign(recipes, {
  bench1: { wood: 12, stone: 6, scrap: 8 },
  bench2: { wood: 15, metal: 6, scrap: 20 },
  bench3: { metal: 12, hq: 2, scrap: 35 },
  lab: { wood: 10, metal: 3, scrap: 8 },
  axe: { wood: 4, stone: 4 },
  pick: { wood: 5, stone: 5 },
  med: { cloth: 6, berry: 4 },
  helmet: { metal: 4, cloth: 3 },
  parka: { cloth: 12, metal: 2 },
  drill: { metal: 10, hq: 2 },
})
export const tech = {
  axe: [1, 6],
  pick: [1, 6],
  med: [2, 12],
  helmet: [2, 12],
  parka: [3, 20],
  drill: [3, 20],
}
export const tools = ['tool', 'axe', 'pick', 'drill']
export function tier(objects, p) {
  let level = 0
  for (const o of objects)
    if (stations[o.kind] && Math.hypot(p.x - o.x, p.z - o.z, p.y - o.y) <= 3)
      level = Math.max(level, stations[o.kind])
  return level
}
export function required(id) {
  return tech[id]?.[0] ?? ({ bench2: 1, bench3: 2 }[id] || 0)
}
export function restriction(b, id, level) {
  if (tech[id] && !b.known?.includes(id)) return 'Изучи чертёж'
  if (required(id) > level) return 'Нужен верстак ' + required(id)
  return ''
}
Object.assign(names, {
  green: 'Зелёная карта',
  blue: 'Синяя карта',
  red: 'Красная карта',
  fuse: 'Предохранитель',
  pills: 'Антирад',
  water: 'Вода',
  crude: 'Нефть',
  fuel: 'Топливо',
  gear: 'Шестерня',
  wire: 'Кабель',
  vault: 'Склад',
  supply: 'Снабжение',
  panel: 'Электрощит',
  reader: 'Картридер',
  recycler: 'Переработчик',
  refinery: 'Нефтеперегонка',
  barrel: 'Нефтяная бочка',
})
import { blueprints, supplies, weapons } from './arsenal.js'
for (const [id, [name, level, fee, parent, recipe]] of Object.entries(
  blueprints,
)) {
  names[id] = name
  recipes[id] = recipe
  tech[id] = [level, fee, parent]
}
for (const [id, [name, recipe]] of Object.entries(supplies)) {
  names[id] = name
  recipes[id] = recipe
}
Object.assign(names, {
  meat: 'Сырое мясо',
  steak: 'Жаркое',
  fat: 'Жир',
  bone: 'Кость',
  leather: 'Кожа',
})
wear.bandit = 24
tools.push('saw', 'boneknife')
