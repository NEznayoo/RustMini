// Display name, bench, price, parent blueprint, ingredients, icon
export const blueprints = {
  spear: ['Копьё', 1, 4, 'axe', { wood: 6 }, '↗'],
  bow: ['Лук', 1, 6, 'spear', { wood: 8, cloth: 3 }, '🏹'],
  crossbow: ['Арбалет', 1, 10, 'bow', { wood: 7, metal: 3 }, '🏹'],
  nailer: ['Гвоздомёт', 1, 8, 'pick', { metal: 3, wood: 3 }, '⚒'],
  spark: ['Искра', 1, 6, 'pick', { metal: 2, wood: 3 }, '⚡'],
  revolver: ['Револьвер', 1, 12, 'spark', { metal: 6, cloth: 2 }, '◉'],
  lamp: ['Фонарь', 1, 4, 'axe', { metal: 2 }, '🔦'],
  bean: ['Бобовка', 1, 8, 'nailer', { metal: 2, fuel: 1 }, '💣'],
  python: ['Питон', 2, 14, 'med', { metal: 7, hq: 1 }, '◉'],
  smg: ['Томпсон', 2, 18, 'python', { wood: 4, metal: 8, gear: 1 }, '▰'],
  suppressor: ['Глушитель', 2, 10, 'python', { metal: 4 }, '◩'],
  scope: ['Оптика', 2, 12, 'helmet', { metal: 3, wire: 1 }, '🔭'],
  satchel: ['Ранец', 2, 16, 'helmet', { bean: 3, cloth: 3 }, '🧨'],
  saw: ['Бензопила', 2, 14, 'med', { gear: 1, metal: 5 }, '⚙'],
  mp: ['МП-5', 3, 20, 'drill', { metal: 8, hq: 2 }, '▰'],
  rifle: ['АК-47', 3, 24, 'mp', { metal: 12, hq: 3, wood: 4 }, '▰'],
  bolt: ['Болтовка', 3, 22, 'mp', { metal: 8, hq: 3 }, '🎯'],
  c4: ['Заряд C4', 3, 24, 'parka', { fuel: 5, wire: 1, metal: 6 }, '🧨'],
  launcher: ['Ракетница', 3, 24, 'c4', { metal: 10, hq: 2, gear: 1 }, '🚀'],
  rocket: ['Ракета', 3, 14, 'launcher', { fuel: 3, metal: 5 }, '🚀'],
  explosive: ['Разрывные', 3, 14, 'rifle', { metal: 3, fuel: 1 }, '✹'],
}
export const supplies = {
  arrow: ['Стрелы', { wood: 2, stone: 1 }, 8, '➶'],
  nail: ['Гвозди', { metal: 1 }, 10, '⫽'],
  round: ['Патроны', { metal: 2, stone: 1 }, 12, '▥'],
  fuel: ['Топливо', { fat: 2, cloth: 1 }, 3, '⛽'],
  bandit: ['Кожаная шапка', { leather: 3 }, 1, '🪖'],
  boneknife: ['Костяной нож', { bone: 3 }, 1, '🗡'],
}
export const outputs = {
  ...Object.fromEntries(Object.entries(supplies).map(([id, a]) => [id, a[2]])),
  explosive: 5,
}
// Projectile speed, damage, firing interval, ammo, recoil, blast radius
export const weapons = {
  spear: [34, 44, 780, 'spear', 0.02],
  bow: [41, 33, 730, 'arrow', 0.012],
  crossbow: [64, 50, 1050, 'arrow', 0.025],
  nailer: [70, 13, 160, 'nail', 0.014],
  spark: [94, 40, 1200, 'round', 0.075],
  revolver: [135, 28, 315, 'round', 0.038],
  python: [160, 42, 430, 'round', 0.055],
  smg: [145, 20, 122, 'round', 0.025],
  mp: [165, 19, 96, 'round', 0.021],
  rifle: [205, 32, 135, 'round', 0.044],
  bolt: [270, 78, 1200, 'round', 0.07],
  bean: [15, 55, 850, 'bean', 0.02, 3],
  satchel: [12, 150, 950, 'satchel', 0.02, 4],
  c4: [10, 370, 1200, 'c4', 0.02, 4.5],
  launcher: [55, 245, 1400, 'rocket', 0.09, 5],
}
export const automatic = ['mp', 'smg', 'rifle', 'nailer']
export const firearms = [
  'spark',
  'revolver',
  'python',
  'smg',
  'mp',
  'rifle',
  'bolt',
]
