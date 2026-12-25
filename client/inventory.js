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
function icon(id) {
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
          ' м</p><p>Красная точка — ты<br>Номера — твои спальники<br>Серые линии — дороги<br>Оранжевые метки — добыча у машин</p></div></div>',
      )
      map(seed, beds, p)
      const ctx = $('#map').getContext('2d')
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
      tool: 'Ударь по дереву или валуну, затем целься по меткам.',
      scrap: 'Для верстаков и изучения чертежей.',
      ore: 'Переплавь в печи с древесиной.',
      plan: 'ПКМ — деталь · R — поворот · ЛКМ — установка',
      hammer: 'ЛКМ — улучшить · ПКМ — ремонт',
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
        ['Чертежи', Object.keys(tech)],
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
        side +=
          '<em>' +
          (lab
            ? 'Образец и скрап будут потрачены. Уровень верстака нужен для крафта.'
            : 'Изучи чертежи по порядку. Уровень верстака ' +
              stations[obj.kind]) +
          '</em>'
        for (const id of ['axe', 'med', 'parka', 'pick', 'helmet', 'drill']) {
          const [lv, fee, parent] = tech[id]
          if (!lab && !parent)
            side +=
              '<h3>' +
              (id === 'axe' ? 'Полевое снаряжение' : 'Горное дело') +
              '</h3>'
          const known = b.known.includes(id),
            price = lab ? fee / 2 : fee
          const reason = known
            ? 'Изучено'
            : lab && !count(b.slots, id)
              ? 'Нужен образец'
              : !lab && lv > stations[obj.kind]
                ? 'Верстак ' + lv
                : !lab && parent && !b.known.includes(parent)
                  ? 'Сначала ' + names[parent]
                  : ''
          side += btn(
            'learn',
            icon(id) +
              '<div>' +
              (parent && !lab ? '↳ ' : '') +
              names[id] +
              '<em>' +
              (reason || 'Изучить') +
              ' · ' +
              price +
              ' скрапа</em></div>',
            'data-tech="' + id + '" title="' + notes[id] + '"',
            !!reason || count(b.slots, 'scrap') < price,
          )
        }
      } else if (obj.kind === 'cache')
        side +=
          '<p>12 скрапа · ' +
          names[obj.sample] +
          '</p>' +
          btn('take', 'Забрать содержимое')
      else if (obj.kind === 'pack')
        side +=
          obj.loot.map((s) => names[s.id] + ' ×' + s.qty).join(' · ') +
          btn('take', 'Забрать всё')
      else if (obj.kind === 'bed')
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
          btn('input', '+ ' + (kiln ? 'Руда' : 'Ягоды') + ' · ' + obj.input) +
          btn('toggle', obj.lit ? 'Погасить' : 'Разжечь') +
          '<progress max="6" value="' +
          obj.progress +
          '"></progress>' +
          btn(
            'take',
            'Забрать · ' +
              (kiln ? 'Железо' : 'Печёные ягоды') +
              ' ×' +
              obj.output,
            '',
            !obj.output,
          )
      side += btn('items', 'К инвентарю')
    }
    const use =
      s &&
      (builds.includes(s.id)
        ? 'Установить впереди'
        : wear[s.id]
          ? selected >= 24
            ? 'Снять'
            : 'Надеть'
          : ['meal', 'berry', 'bandage', 'med'].includes(s.id)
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
    const doll =
      '<svg class="doll" viewBox="0 0 160 228"><ellipse cx="80" cy="213" rx="60" ry="9" fill="#071c27"/><g stroke-linecap="round" fill="none" stroke-width="26"><path d="M61 133 55 201 M99 133 105 201" stroke="' +
      (gear[2] ? '#32ac98' : '#344e68') +
      '"/><path d="M45 87 27 143 M115 87 133 143" stroke="#f8aa68"/></g><rect x="41" y="69" width="78" height="84" rx="25" fill="' +
      (gear[1] === 'armor' ? '#71869b' : gear[1] ? '#218c84' : '#ff8845') +
      '"/><rect x="48" y="16" width="64" height="60" rx="27" fill="#ffbf83"/><rect x="48" y="36" width="64" height="22" rx="10" fill="#102c40"/><path d="M58 42h19l-7 9H55Z" fill="#50889c"/><path d="M45 135h70" stroke="#173548" stroke-width="12"/><rect x="71" y="128" width="18" height="14" rx="3" fill="#f2bc64"/>' +
      (gear[0] ? '<path d="M43 32Q46 1 80 1T117 32Z" fill="#47cbac"/>' : '') +
      '</svg>'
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
    const i = index(e)
    if (!get().bag.slots[i]) return e.preventDefault()
    drag = { i, half: e.shiftKey }
    e.dataTransfer.setData('text/plain', String(i))
  }
  ui.ondragover = (e) => e.preventDefault()
  ui.ondrop = (e) => {
    e.preventDefault()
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
    send(op, { id: d.id || objId(), friend: d.friend, i: selected })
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
