import { blueprints, supplies, outputs, firearms, weapons } from './arsenal.js'
import { cards, colors, titles, insideRoom, recycle } from './sites.js'
import { routes, paintRoads } from './routes.js'
const art = [
  '<path fill="#607587" d="M3 32 8 17 26 9 42 17 46 32 30 41 13 40Z"/><path fill="#c6dce8" d="M8 17 26 9 42 17 28 26 16 24Z"/><path fill="#92a9ba" d="M8 17 16 24 13 40 3 32Z"/>',
  '<g transform="rotate(-35 24 24)"><rect x="4" y="12" width="36" height="24" rx="6" fill="#b65c30"/><path stroke="#e18c46" stroke-width="4" d="M6 20h25M8 28h20"/><ellipse cx="37" cy="24" rx="7" ry="12" fill="#ffcd84"/><ellipse cx="37" cy="24" rx="3" ry="6" fill="#db854a"/></g>',
  '<path fill="#8496ac" d="M4 35 9 22 17 18 23 7 39 15 45 33 32 40 12 41Z"/><path fill="#d0e0ef" d="M17 18 23 7 39 15 28 22ZM4 35 9 22 23 28 12 41Z"/><path fill="#657e94" d="M23 28 32 40 12 41Z"/>',
]
import {
  names,
  tech,
  tier,
  stations,
  required,
  restriction,
  recipes,
  wear,
  builds,
  count,
  protection,
  distance,
} from './items.js'
import { height, biome, scale } from '../server/worldGen.js'
const $ = (q) => document.querySelector(q)
const icons = {
  green: '🟩',
  blue: '🟦',
  red: '🟥',
  fuse: '🔋',
  pills: '💊',
  water: '💧',
  gear: '⚙️',
  wire: '🧵',
  fuel: '⛽',
  crude: '🛢️',
  scrap: '⚙️',
  cache: '📦',
  bench1: '🛠️',
  bench2: '🛠️',
  bench3: '🛠️',
  lab: '🔬',
  axe: '🪓',
  pick: '⛏️',
  med: '🧰',
  helmet: '⛑️',
  parka: '🧥',
  drill: '🔧',
  plan: '📐',
  hammer: '🔨',
  hq: '💠',
  ore: '🪨',
  metal: '🔩',
  cloth: '🧶',
  berry: '🫐',
  meal: '🥣',
  bandage: '🩹',
  fire: '🔥',
  kiln: '🧱',
  bed: '🛏️',
  cap: '🧢',
  coat: '🧥',
  armor: '🦺',
  pants: '👖',
  pack: '🎒',
}
for (const [id, a] of Object.entries({ ...blueprints, ...supplies }))
  icons[id] = a.at(-1)
Object.assign(icons, {
  bone: '🦴',
  meat: '🥩',
  steak: '🍖',
  fat: '◒',
  leather: '◈',
})
function icon(id) {
  if (firearms.includes(id) || id === 'nailer') {
    const short = ['revolver', 'python', 'spark', 'nailer'].includes(id)
    return `<svg viewBox="0 0 48 48"><g transform="rotate(-32 24 24)" stroke="#151b1c" stroke-width="1.2">
 <path fill="#985531" d="M${short ? 14 : 3} 19H22V24H13L${short ? 9 : 2} 28Z"/>
 <path fill="#c98144" d="M15 22h7l-4 12h-6Z"/>
 <path fill="#96a7ab" d="M15 17H34V25H15Z M34 19H46V22H34Z"/>
 ${short ? '<circle cx="23" cy="21" r="4" fill="#455055"/>' : '<path d="M24 24h6l3 10-6 2Z" fill="#566064"/>'}
 <path d="M28 17h10v6H28Z" fill="${id === 'rifle' ? '#d58b41' : '#6e8087'}"/>
 </g></svg>`
  }

  const v = art[['tool', 'wood', 'stone'].indexOf(id)]
  return v
    ? '<svg viewBox="0 0 48 48">' + v + '</svg>'
    : '<span class="pic">' + icons[id] + '</span>'
}
function cells(b, first, end, slot) {
  return b.slots
    .slice(first, end)
    .map((s, k) => {
      const i = first + k
      return (
        '<div class="slot ' +
        (i === slot ? 'active' : '') +
        '" data-i="' +
        i +
        '" title="' +
        (s ? names[s.id] : '') +
        '" draggable="' +
        !!s +
        '">' +
        (i < 6 ? '<small>' + (i + 1) + '</small>' : '') +
        (s
          ? icon(s.id) + '<strong>' + (s.qty > 1 ? s.qty : '') + '</strong>'
          : i >= 24
            ? ['Голова', 'Тело', 'Ноги'][i - 24]
            : '') +
        '</div>'
      )
    })
    .join('')
}
export function draw(bag, slot) {
  $('#belt').innerHTML = cells(bag, 0, 6, slot)
  $('#title').textContent = names[bag.slots[slot]?.id] || 'Пусто'
}
function map(seed, objects, p) {
  const c = $('#map'),
    ctx = c.getContext('2d')
  for (let x = -100; x < 100; x++)
    for (let z = -100; z < 100; z++) {
      const h = height(x * scale, z * scale, seed)
      ctx.fillStyle =
        h < 0
          ? '#14516e'
          : {
              Снег: '#c3edf7',
              Лес: '#479c79',
              Пляж: '#ebd693',
              Пустыня: '#e89258',
            }[biome(x * scale, z * scale, h)]
      ctx.fillRect(x + 100, z + 100, 1, 1)
    }
  ctx.save()
  ctx.translate(100, 100)
  ctx.scale(1 / scale, 1 / scale)
  paintRoads(ctx, routes(seed), true)
  ctx.restore()
  ctx.fillStyle = '#ff3947'
  ctx.fillRect(p.x / scale + 98, p.z / scale + 98, 4, 4)
  for (const [i, o] of objects.entries()) {
    ctx.fillStyle = '#102839'
    ctx.beginPath()
    ctx.arc(o.x / scale + 100, o.z / scale + 100, 6, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.fillText(i + 1, o.x / scale + 100, o.z / scale + 103)
  }
}
export function panel(socket, controls, get, notice) {
  const ui = $('#panel'),
    send = (op, data = {}) => socket.emit('action', { op, ...data })
  let selected,
    drag,
    mode = '',
    last = '',
    offset = 0
  const objects = new Map()
  function close() {
    drag = null
    if (get().bag?.dead) return
    mode = ''
    ui.hidden = true
    $('main').hidden = false
    $('main button').textContent = 'Продолжить'
    controls.lock()
  }
  function open(next = 'items') {
    drag = null
    mode = next
    selected = null
    last = ''
    ui.hidden = false
    $('main').hidden = true
    $('#hud').hidden = true
    controls.unlock()
    render()
  }
  function near() {
    const p = get().me
    const score = (o) => {
      const d = distance(p, o)
      const alignment =
        -((o.x - p.x) * Math.sin(p.yaw) + (o.z - p.z) * Math.cos(p.yaw)) /
        Math.max(0.15, d)
      return d - 1.6 * alignment
    }
    return [...objects.values()]
      .filter(
        (o) =>
          (o.kind !== 'vault' || insideRoom(get().sites[o.level], p)) &&
          !o.covered &&
          !o.until &&
          Math.hypot(p.x - o.x, p.z - o.z, p.y - o.y) <
            (o.kind === 'bush' ? 2.75 : 3),
      )
      .sort((a, b) => score(a) - score(b))[0]
  }
  function interact() {
    const o = near()
    if (!o) return notice('Подойди к объекту и наведи на него взгляд')
    if (o.kind === 'bush') send('pick', { id: o.id })
    else open(o.id)
  }
  function render() {
    if (!mode) return
    const { bag: b, me: p, seed, peers } = get()
    if (!b || !p) return
    const obj = objects.get(mode),
      level = tier(objects.values(), p)
    if (b.dead) drag = null
    const beds = [...objects.values()].filter((o) => o.kind === 'bed' && o.mine)
    const remaining = (o) =>
      Math.max(0, Math.ceil((o.ready - Date.now() - offset) / 1000))
    const token = JSON.stringify([
      mode,
      selected,
      level,
      b.known,
      get().sites,
      b.dead,
      mode === 'map' &&
        [...objects.values()].filter((o) => o.kind === 'cache' && !o.until)
          .length,
      b.slots,
      obj,
      peers.map((v) => v.id),
      b.dead && beds.map((o) => [o.id, remaining(o)]),
    ])
    if (last === token || drag) return
    last = token
    const btn = (op, text, attr = '', disabled = false) =>
      '<button data-op="' +
      op +
      '" ' +
      attr +
      (disabled ? ' disabled' : '') +
      '>' +
      text +
      '</button>'
    if (b.dead) {
      ui.innerHTML =
        '<article><h2>Выбери точку возрождения</h2><div class="resp"><canvas width="200" height="200" id="map"></canvas><div><p>Красная точка — место гибели</p>' +
        btn('spawn', 'Стартовая поляна') +
        beds
          .map((o, i) =>
            btn(
              'spawn',
              i +
                1 +
                ' · Спальник ' +
                (remaining(o) ? remaining(o) + ' с' : 'готов'),
              'data-id="' + o.id + '"',
              !!remaining(o),
            ),
          )
          .join('') +
        '</div></div></article>'
      map(seed, beds, b.death || p)
      $('#map').onclick = (e) => {
        const x = (e.offsetX * 200) / e.target.clientWidth - 100,
          z = (e.offsetY * 200) / e.target.clientHeight - 100
        const o = beds.find(
          (o) =>
            distance(o, { x: x * scale, z: z * scale }) < 6 * scale &&
            !remaining(o),
        )
        if (o) send('spawn', { id: o.id })
      }
      return
    }
    const nav =
      '<div class="top tabs">' +
      [
        ['items', 'Инвентарь · Tab'],
        ['craft', 'Крафт · Q'],
        ['map', 'Карта · G'],
      ]
        .map(([key, title]) =>
          btn(
            key,
            title,
            'class="' +
              (mode === key || (obj && key === 'items') ? 'current' : '') +
              '"',
          ),
        )
        .join('') +
      '<span>⚙ ' +
      count(b.slots, 'scrap') +
      ' скрапа</span>' +
      btn('close', 'Закрыть ×') +
      '</div>'
    const show = (html) => {
      const sc = $('.book')?.scrollTop || 0,
        ss = $('.side')?.scrollTop || 0
      ui.innerHTML = '<article class="deck">' + nav + html + '</article>'
      if ($('.book')) $('.book').scrollTop = sc
      if ($('.side')) $('.side').scrollTop = ss
    }
    if (mode === 'map') {
      show(
        '<div class="resp"><canvas width="200" height="200" id="map"></canvas><div><h2>Остров приливов</h2><p>Сид ' +
          seed +
          ' · ' +
          Math.round(200 * scale) +
          ' м</p><p>Красная точка — ты<br>Номера — твои спальники<br>Серые линии — дороги<br>Оранжевые метки — добыча у машин<br>① АЗС · ② Сфера · ③ Гарнизон<br>Вход на склад с юга. Сначала ищи щит.</p></div></div>',
      )
      map(seed, beds, p)
      const ctx = $('#map').getContext('2d')
      for (const site of get().sites) {
        const x = site.x / scale + 100,
          z = site.z / scale + 100
        ctx.fillStyle = '#182328'
        ctx.fillRect(x - 6, z - 6, 12, 12)
        ctx.textAlign = 'center'
        ctx.font = 'bold 11px sans-serif'
        ctx.fillStyle = '#' + colors[site.level].toString(16).padStart(6, '0')
        ctx.fillText(site.level + 1, x, z + 4)
      }
      ctx.fillStyle = '#ff912d'
      for (const o of objects.values())
        if (o.kind === 'cache' && !o.until) {
          ctx.fillStyle = '#302b28'
          ctx.fillRect(o.x / scale + 97.7, o.z / scale + 97.7, 4.6, 4.6)
          ctx.fillStyle = '#ffb434'
          ctx.fillRect(o.x / scale + 98.5, o.z / scale + 98.5, 3, 3)
        }
      return
    }
    const notes = {
      axe: 'Дополнительно 3 дерева за удар',
      pick: 'Дополнительно 3 камня или руды',
      med: 'Восстанавливает 65 здоровья',
      helmet: 'Усиленная защита головы',
      parka: 'Тепло +78',
      drill: 'Дополнительно 7 камня или руды',
      lamp: 'Фонарь на огнестрельном оружии · F включить или выключить.',
      suppressor: 'Снижает громкость выстрела, пока лежит в инвентаре.',
      scope: 'Увеличение при удержании ПКМ с огнестрельным оружием.',
      boneknife: 'Удар по туше даёт вдвое больше материалов.',
      tool: 'Ударь по дереву или валуну, затем целься по меткам.',
      scrap: 'Для верстаков и изучения чертежей.',
      ore: 'Переплавь в печи с древесиной.',
      plan: 'ПКМ — деталь · R — поворот · ЛКМ — установка',
      hammer: 'ЛКМ — улучшить · Удерживай ПКМ для меню',
      lab: 'Изучение образца за половину цены.',
    }
    if (mode === 'craft') {
      let book = '<div class="book">'
      for (const [group, ids] of [
        ['Мастерская', ['bench1', 'bench2', 'bench3', 'lab']],
        [
          'Лагерь и строительство',
          ['plan', 'hammer', 'fire', 'bed', 'kiln', 'hq'],
        ],
        ['Снаряжение', ['bandage', 'cap', 'coat', 'pants', 'armor']],
        ['Припасы', Object.keys(supplies)],
        ...[1, 2, 3].map((l) => [
          'Верстак ' + l,
          Object.keys(tech).filter((k) => tech[k][0] === l),
        ]),
      ]) {
        book += '<h3>' + group + '</h3><div class="catalog">'
        for (const id of ids) {
          const req = Object.entries(recipes[id]),
            reason = restriction(b, id, level)
          const needs = req
            .map(
              ([k, n]) =>
                '<span class="' +
                (count(b.slots, k) >= n ? 'good' : '') +
                '">' +
                names[k] +
                ' ' +
                count(b.slots, k) +
                '/' +
                n +
                '</span>',
            )
            .join(' · ')
          book += btn(
            'craft',
            icon(id) +
              '<div>' +
              names[id] +
              (outputs[id] ? ' ×' + outputs[id] : '') +
              '<em>' +
              needs +
              '</em><em>' +
              (reason ||
                (required(id) ? 'Верстак ' + required(id) : 'Вручную')) +
              '</em></div>',
            'data-id="' + id + '"',
            !!reason || req.some(([k, n]) => count(b.slots, k) < n),
          )
        }
        book += '</div>'
      }
      show(
        '<div class="bookTitle"><h2>Создание предметов</h2><span>' +
          (level ? 'Верстак ' + level + ' рядом' : 'Без верстака') +
          ' · Изучено ' +
          b.known.length +
          '/' +
          Object.keys(tech).length +
          '</span></div>' +
          book +
          '</div>',
      )
      return
    }
    const s = b.slots[selected],
      g = protection(b.slots)
    let side = ''
    if (obj) {
      const kiln = obj.kind === 'kiln'
      side = '<h3>' + names[obj.kind] + '</h3>'
      if (Object.hasOwn(stations, obj.kind)) {
        const lab = obj.kind === 'lab'
        const lv = stations[obj.kind],
          scrap = count(b.slots, 'scrap')
        const ids = Object.keys(tech).filter((k) => lab || tech[k][0] === lv)
        function node(id) {
          const [, fee, parent] = tech[id],
            price = lab ? fee / 2 : fee
          const known = b.known.includes(id),
            locked = lab
              ? !count(b.slots, id)
              : parent && !b.known.includes(parent)
          const hint = known
            ? 'Изучено'
            : locked
              ? lab
                ? 'Нужен образец'
                : 'Сначала ' + names[parent]
              : 'Изучить'
          return btn(
            'learn',
            icon(id) +
              '<b>' +
              names[id] +
              '</b><small>' +
              (known ? '✓ Изучено' : '⚙ ' + price) +
              '</small>',
            'data-tech="' +
              id +
              '" class="' +
              (known ? 'done' : locked ? 'locked' : 'ready') +
              '" title="' +
              hint +
              '"',
            known || locked || scrap < price,
          )
        }
        function branch(parent) {
          const children = ids.filter((k) => tech[k][2] === parent)
          return children.length
            ? '<ul>' +
                children
                  .map((k) => '<li>' + node(k) + branch(k) + '</li>')
                  .join('') +
                '</ul>'
            : ''
        }
        show(
          '<div class="bookTitle"><h2>' +
            names[obj.kind] +
            '</h2><span>' +
            (lab
              ? 'Образец и половина стоимости в скрапе'
              : 'Изучи верхний узел, чтобы открыть следующие · ' +
                ids.filter((k) => b.known.includes(k)).length +
                ' / ' +
                ids.length) +
            '</span></div><div class="book branches">' +
            (lab
              ? '<div class="samples">' + ids.map(node).join('') + '</div>'
              : branch()) +
            '</div>',
        )
        return
      } else if (obj.loot) {
        const grid = Array.from(
          { length: Math.max(24, Math.ceil(obj.loot.length / 6) * 6) },
          (_, i) => {
            const t = obj.loot[i]
            return (
              '<div class="slot" ' +
              (t
                ? 'draggable="true" data-loot="' +
                  i +
                  '" title="' +
                  names[t.id] +
                  '">' +
                  icon(t.id) +
                  '<strong>' +
                  (t.qty > 1 ? t.qty : '') +
                  '</strong>'
                : '>') +
              '</div>'
            )
          },
        ).join('')
        side =
          '<h3>Добыча</h3><div class="sub">' +
          names[obj.kind] +
          '</div><div class="grid loot">' +
          grid +
          '</div>' +
          btn('take', 'Забрать всё') +
          '<em>Клик — взять предмет · Перетащи в свободную ячейку</em>'
      } else if (obj.kind === 'panel' || obj.kind === 'reader') {
        const panel = obj.kind === 'panel',
          site = get().sites[obj.level]
        side +=
          '<p>' +
          titles[obj.level] +
          '</p><p>' +
          (panel
            ? 'Вставь предохранитель. Питание работает 90 секунд.'
            : 'Нужна карта «' +
              names[cards[obj.level]] +
              '». Щит находится слева от входа. Доступ на 60 секунд.') +
          '</p>' +
          btn(
            panel ? 'power' : 'scan',
            panel
              ? 'Включить питание'
              : site.open
                ? 'Открыто'
                : 'Применить карту',
            '',
            !panel && site.open,
          )
      } else if (obj.kind === 'recycler' || obj.kind === 'refinery') {
        const oil = obj.kind === 'refinery'
        side += oil
          ? '<p>1 нефть + 1 древесина → 3 топлива</p>' +
            btn('process', 'Перегнать нефть', 'data-item="crude"')
          : '<p>Выбери предмет для разборки</p>' +
            Object.entries(recycle)
              .map(([id, out]) =>
                btn(
                  'process',
                  icon(id) +
                    '<div>' +
                    names[id] +
                    '<em>' +
                    Object.entries(out)
                      .map(([k, n]) => names[k] + ' ×' + n)
                      .join(' · ') +
                    '</em></div>',
                  'data-item="' + id + '"',
                  !count(b.slots, id),
                ),
              )
              .join('')
      } else if (obj.kind === 'bed')
        side += obj.mine
          ? '<p>Твой спальник · восстановление 300 с</p>' +
            peers
              .map((v) =>
                btn(
                  'gift',
                  'Передать игроку ' + v.id.slice(0, 5),
                  'data-friend="' + v.id + '"',
                ),
              )
              .join('')
          : 'Спальник другого игрока'
      else
        side +=
          '<p>' +
          (obj.lit ? 'Горит' : 'Погашен') +
          ' · Запас на ' +
          (obj.burn + 12 * obj.fuel) +
          ' с</p>' +
          btn('fuel', '+ Древесина') +
          btn('oil', '+ Топливо · 48 с') +
          btn(
            'input',
            '+ ' +
              (kiln ? 'Руда' : 'Ягоды') +
              ' · ' +
              (obj.meat ? 0 : obj.input),
            '',
            obj.meat,
          ) +
          (kiln
            ? ''
            : btn(
                'meat',
                '+ Мясо · ' + (obj.meat ? obj.input : 0),
                '',
                !obj.meat && (obj.output || obj.input),
              )) +
          btn('toggle', obj.lit ? 'Погасить' : 'Разжечь') +
          '<progress max="6" value="' +
          obj.progress +
          '"></progress>' +
          btn(
            'take',
            'Забрать · ' +
              (kiln ? 'Железо' : obj.meat ? 'Жаркое' : 'Печёные ягоды') +
              ' ×' +
              obj.output,
            '',
            !obj.output,
          )
      if (!obj.loot) side += btn('items', 'К инвентарю')
    }
    const use =
      s &&
      (builds.includes(s.id)
        ? 'Установить впереди'
        : wear[s.id]
          ? selected >= 24
            ? 'Снять'
            : 'Надеть'
          : [
                'meal',
                'steak',
                'berry',
                'bandage',
                'med',
                'water',
                'pills',
              ].includes(s.id)
            ? 'Использовать'
            : '')
    const chosen = s || b.slots[p.slot]
    if (!obj) {
      side =
        '<h3>Предмет</h3>' +
        (chosen
          ? '<div class="detail">' +
            icon(chosen.id) +
            '</div><h2>' +
            names[chosen.id] +
            '</h2><p>' +
            (notes[chosen.id] ||
              (weapons[chosen.id]
                ? 'ЛКМ · атака. Расходуется ' + names[weapons[chosen.id][3]]
                : '') ||
              (builds.includes(chosen.id)
                ? 'Установи на свободном месте перед собой.'
                : wear[chosen.id]
                  ? 'Перетащи на персонажа или надень через Shift + клик.'
                  : 'В стопке ' + chosen.qty)) +
            '</p>'
          : 'Выбери предмет')
      side +=
        '<em>Перетащи для переноса<br>ПКМ — разделить стопку<br>Shift + клик — быстрый перенос<br>Shift + перенос — половина</em>'
    }
    const gear = b.slots.slice(24).map((v) => v?.id)
    const coat =
      gear[1] === 'armor' ? '#687784' : gear[1] ? '#547859' : '#ac6238'
    const doll = `<svg class="doll" viewBox="0 0 174 420">
    <defs><linearGradient id="fabric"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#786958" stop-opacity=".12"/><stop offset="1" stop-opacity=".45"/></linearGradient></defs>
    <ellipse cx="87" cy="405" rx="76" ry="8" fill="#121310" opacity=".6"/>
    <g fill="${gear[2] ? '#647654' : '#45505b'}"><path id="legs" d="M47 196H127L130 241 123 295 133 375H99L89 295 86 249 77 295 72 375H38L49 293 41 246Z"/><use href="#legs" fill="url(#fabric)"/></g>
    <path d="M39 373H73L70 398 23 402 22 392ZM98 373H133L153 392V402L100 398Z" fill="#272920"/>
    <path fill="#cb9367" d="M72 54H102V90H72ZM20 163L35 165 23 217 16 237 6 233 5 215ZM154 163L139 165 151 217 158 237 168 233 169 215Z"/>
    <path id="jacket" fill="${coat}" d="M71 69L87 82 103 69 137 83 145 121 159 181 137 189 117 126 124 200 48 200 56 126 37 189 15 181 30 121 37 83Z"/>
    <use href="#jacket" fill="url(#fabric)"/>
    <path fill="none" stroke="#262c28" stroke-width="9" d="M49 85L118 178M123 85L61 173M45 199H128"/>
    <path fill="#353d37" d="M55 124H117V160H55Z"/><path fill="#bc975f" d="M78 192H96V206H78Z"/>
    <path fill="#ca9167" d="M62 24L70 11H104L112 24 107 52 95 66H79L67 52Z"/>
    <path fill="${gear[0] ? '#788268' : '#392f29'}" d="M59 34V19L73 4H101L115 19V34Z"/>
    <rect x="61" y="31" width="52" height="15" rx="6" fill="#172630"/><path d="M65 34H89L78 41H66Z" fill="#648998"/>
    <path fill="#373c39" d="M69 51L85 45 105 51 98 65H76Z"/></svg>`
    show(
      '<div class="loadout"><div class="suit"><h3>Персонаж</h3>' +
        doll +
        '<div class="grid">' +
        cells(b, 24, 27, selected) +
        '</div><em>Тепло +' +
        g.warm +
        ' · Защита ' +
        g.guard +
        '%<br>Радиация −' +
        g.rad +
        '%</em></div><div><h3>Рюкзак · ' +
        b.slots.slice(6, 24).filter(Boolean).length +
        ' / 18</h3><div class="grid">' +
        cells(b, 6, 24, selected) +
        '</div><h3>Пояс</h3><div class="grid">' +
        cells(b, 0, 6, selected ?? p.slot) +
        '</div><div class="desc">' +
        (s ? names[s.id] + ' ×' + s.qty : '') +
        (use ? btn(wear[s.id] ? 'equip' : 'use', use) : '') +
        '</div>' +
        btn('giveUp', 'Возродиться с потерей вещей', 'class="danger"') +
        '</div><div class="side">' +
        side +
        '</div></div>',
    )
  }
  const index = (e) => Number(e.target.closest('[data-i]')?.dataset.i)
  ui.ondragstart = (e) => {
    const entry = e.target.closest('[data-loot]')
    if (entry) {
      drag = {
        index: Number(entry.dataset.loot),
        item: objects.get(mode).loot[entry.dataset.loot].id,
      }
      e.dataTransfer.setData('text/plain', 'loot')
      return
    }
    const i = index(e)
    if (!get().bag.slots[i]) return e.preventDefault()
    drag = { i, half: e.shiftKey }
    e.dataTransfer.setData('text/plain', String(i))
  }
  ui.ondragover = (e) => e.preventDefault()
  ui.ondrop = (e) => {
    e.preventDefault()
    if (drag?.item) {
      if (Number.isInteger(index(e)))
        send('take', { id: mode, ...drag, to: index(e) })
      drag = null
      return
    }
    if (drag && Number.isInteger(index(e)))
      send('move', { ...drag, half: drag.half || e.shiftKey, to: index(e) })
    drag = null
  }
  ui.ondragend = () => {
    drag = null
    render()
  }
  ui.oncontextmenu = (e) => {
    e.preventDefault()
    if (get().bag.slots[index(e)]?.qty > 1)
      send('move', { i: index(e), to: 'split', half: true })
  }
  ui.onclick = (e) => {
    const entry = e.target.closest('[data-loot]')
    if (entry) {
      const at = Number(entry.dataset.loot)
      return send('take', {
        id: mode,
        index: at,
        item: objects.get(mode).loot[at].id,
      })
    }
    const i = index(e),
      d = e.target.closest('button')?.dataset
    if (Number.isInteger(i)) {
      if (e.shiftKey) send('move', { i, to: 'quick' })
      else {
        selected = i
        render()
      }
      return
    }
    if (!d) return
    const op = d.op
    if (op === 'close') return close()
    if (['items', 'craft', 'map'].includes(op) && !d.id) return open(op)
    if (op === 'learn') return send('learn', { id: mode, tech: d.tech })
    if (op === 'equip')
      return send('move', {
        i: selected,
        to:
          selected >= 24
            ? get().bag.slots.findIndex((v, i) => !v && i < 24)
            : 'quick',
      })
    if (
      op === 'giveUp' &&
      !confirm('Оставить вещи в рюкзаке на земле и выбрать точку возрождения?')
    )
      return
    send(op, {
      id: d.id || objId(),
      friend: d.friend,
      item: d.item,
      i: selected,
    })
  }
  function objId() {
    return objects.has(mode) ? mode : undefined
  }
  socket.on('camp', (data) => {
    offset = data.now - Date.now()
    for (const o of [...data.objects, ...data.bushes]) objects.set(o.id, o)
  })
  socket.on('object', (o) => {
    objects.set(o.id, o)
    if (mode === o.id && o.until) return open()
    render()
  })
  socket.on('plant', (o) =>
    objects.set(o.id, { ...o, covered: objects.get(o.id)?.covered }),
  )
  socket.on('remove', (id) => {
    objects.delete(id)
    if (mode === id) open()
  })
  socket.on('message', notice)
  setInterval(render, 500)
  return {
    open,
    close,
    near,
    interact,
    render,
    objects,
    mode: () => mode,
    active: () => !!mode,
    reset() {
      mode = ''
      ui.hidden = true
    },
  }
}
