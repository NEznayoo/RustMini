const art = [
  '<path fill="#607587" d="M3 32 8 17 26 9 42 17 46 32 30 41 13 40Z"/><path fill="#c6dce8" d="M8 17 26 9 42 17 28 26 16 24Z"/><path fill="#92a9ba" d="M8 17 16 24 13 40 3 32Z"/>',
  '<g transform="rotate(-35 24 24)"><rect x="4" y="12" width="36" height="24" rx="6" fill="#b65c30"/><path stroke="#e18c46" stroke-width="4" d="M6 20h25M8 28h20"/><ellipse cx="37" cy="24" rx="7" ry="12" fill="#ffcd84"/><ellipse cx="37" cy="24" rx="3" ry="6" fill="#db854a"/></g>',
  '<path fill="#8496ac" d="M4 35 9 22 17 18 23 7 39 15 45 33 32 40 12 41Z"/><path fill="#d0e0ef" d="M17 18 23 7 39 15 28 22ZM4 35 9 22 23 28 12 41Z"/><path fill="#657e94" d="M23 28 32 40 12 41Z"/>',
]
import {
  names,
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
  ctx.fillStyle = '#ff3947'
  ctx.fillRect(p.x / scale + 98, p.z / scale + 98, 4, 4)
  for (const [i, o] of objects.entries()) {
    ctx.fillStyle = '#102839'
    ctx.beginPath()
    ctx.arc(o.x / scale + 100, o.z / scale + 100, 6, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.fillText(i + 1, o.x / scale + 100, o.z + 103)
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
    if (get().bag?.dead) return
    mode = ''
    ui.hidden = true
    $('main').hidden = false
    $('main button').textContent = 'Продолжить'
    controls.lock()
  }
  function open(next = 'items') {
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
    return [...objects.values()]
      .filter(
        (o) =>
          !o.covered &&
          !o.until &&
          distance(p, o) < (o.kind === 'bush' ? 2.75 : 3.1),
      )
      .sort((a, b) => distance(a, p) - distance(b, p))[0]
  }
  function interact() {
    const o = near()
    if (!o) return open()
    if (o.kind === 'bush') send('pick', { id: o.id })
    else open(o.id)
  }
  function render() {
    if (!mode) return
    const { bag: b, me: p, seed, peers } = get()
    if (!b || !p) return
    const obj = objects.get(mode)
    const beds = [...objects.values()].filter((o) => o.kind === 'bed' && o.mine)
    const remaining = (o) =>
      Math.max(0, Math.ceil((o.ready - Date.now() - offset) / 1000))
    const token = JSON.stringify([
      mode,
      selected,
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
      map(seed, beds, p)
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
    const s = b.slots[selected],
      g = protection(b.slots)
    let side = ''
    if (obj) {
      const kiln = obj.kind === 'kiln'
      side = '<h3>' + names[obj.kind] + '</h3>'
      if (obj.kind === 'pack')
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
      side += btn('items', 'К рецептам')
    } else {
      side =
        '<h3>Создание</h3>' +
        Object.entries(recipes)
          .map(([id, cost]) => {
            const req = Object.entries(cost)
            return btn(
              'craft',
              icon(id) +
                '<div>' +
                names[id] +
                '<em>' +
                req
                  .map(([k, n]) => names[k] + ' ' + count(b.slots, k) + '/' + n)
                  .join(' · ') +
                '</em></div>',
              'data-id="' + id + '"',
              req.some(([k, n]) => count(b.slots, k) < n),
            )
          })
          .join('')
    }
    const use =
      s &&
      (builds.includes(s.id)
        ? 'Установить впереди'
        : wear[s.id]
          ? selected >= 24
            ? 'Снять'
            : 'Надеть'
          : ['meal', 'berry', 'bandage'].includes(s.id)
            ? 'Использовать'
            : '')
    ui.innerHTML =
      '<article><div class="top"><h2>Снаряжение</h2>' +
      btn('close', 'Закрыть ×') +
      '</div><div class="cols"><div><h3>Одежда</h3><div class="gear"><div class="grid">' +
      cells(b, 24, 27) +
      '</div><div>Тепло +' +
      g.warm +
      '<br>Защита ' +
      g.guard +
      '%<br>Радиация −' +
      g.rad +
      '%</div></div><h3>Рюкзак</h3><div class="grid">' +
      cells(b, 6, 24, selected) +
      '</div><h3>Пояс</h3><div class="grid">' +
      cells(b, 0, 6, selected) +
      '</div><div class="desc">' +
      (s ? names[s.id] + ' ×' + s.qty : 'Перетащи предмет или выбери его') +
      (use ? btn(wear[s.id] ? 'equip' : 'use', use) : '') +
      '</div><em>ПКМ — разделить · Shift + перетаскивание — половина · Shift + клик — перенести</em>' +
      btn('giveUp', 'Возродиться с потерей вещей', 'class="danger"') +
      '</div><div class="side">' +
      side +
      '</div></div></article>'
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
    if (op === 'items') return open()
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
    active: () => !!mode,
    reset() {
      mode = ''
      ui.hidden = true
    },
  }
}
