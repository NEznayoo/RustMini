import * as T from 'three'
import {
  pieces,
  isDoor,
  base,
  inside,
  blocked,
  project,
  grades,
  materials,
  durability,
  cost,
  cupboard,
} from './structure.js'
import { names, count, distance } from './items.js'
const palette = [0xefbe68, 0xac6031, 0x8293a2, 0x456482, 0x264457]
const box = new T.BoxGeometry()
const path = new T.Shape()
path.moveTo(-1.5, 1.5)
path.lineTo(1.5, 1.5)
path.lineTo(-1.5, -1.5)
path.closePath()
const triangle = new T.ExtrudeGeometry(path, {
  depth: 1.75,
  bevelEnabled: false,
}).rotateX(-Math.PI / 2)
const mats = new Map()
function material(color, ghost) {
  const key = color + '-' + ghost
  if (!mats.has(key))
    mats.set(
      key,
      new T.MeshStandardMaterial({
        color,
        transparent: !!ghost,
        opacity: ghost ? 0.48 : 1,
        roughness: 0.36,
      }),
    )
  return mats.get(key)
}
function model(o, ghost) {
  const g = new T.Group(),
    tint = palette[o.grade ?? 0]
  const shape = (x, y, z, w, h, d, c = tint, geo = box) => {
    const m = new T.Mesh(geo, material(ghost || c, ghost))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    g.add(m)
    return m
  }
  const k = o.kind
  if (k === 'tri') shape(0, -1.75, 0, 1, 1, 1, tint, triangle)
  else if (k === 'base') {
    shape(0, -0.9, 0, 2.995, 1.7, 2.995)
    for (let i = 0; i < 6; i++)
      shape(i * 0.5 - 1.25, -0.035, 0, 0.487, 0.07, 2.99)
  } else if (k === 'wall' || k === 'half') {
    const h = k === 'wall' ? 2.8 : 1.4
    shape(0, h / 2, 0, 2.99, h, 0.14, 0x513f36)
    const rows = o.grade === 2 ? 5 : 7
    for (let j = 0; j < rows; j++) {
      const y = ((j + 0.5) * h) / rows
      if (o.grade === 2) {
        const seam = j % 2 ? 0.42 : -0.42
        shape((seam - 1.5) / 2, y, 0, 1.48 + seam, h / rows - 0.015, 0.17)
        shape((seam + 1.5) / 2, y, 0, 1.48 - seam, h / rows - 0.015, 0.17)
      } else shape(0, y, 0, 2.98, h / rows - 0.014, 0.17)
    }
    for (const x of [-1.34, 1.34])
      shape(x, h / 2, -0.095, 0.13, h, 0.08, o.grade >= 2 ? 0x455263 : 0x986039)
    for (const x of [-1.34, 1.34])
      shape(x, h / 2, 0.095, 0.13, h, 0.08, 0x67452d)
  } else if (k === 'frame' || k === 'window') {
    for (const x of [-1.15, 1.15]) shape(x, 1.4, 0, 0.7, 2.8, 0.18)
    shape(0, 2.5, 0, 1.6, 0.6, 0.18)
    if (k === 'window') shape(0, 0.5, 0, 1.6, 1, 0.18)
  } else if (k === 'bars') {
    for (let i = -3; i <= 3; i++) shape(i * 0.21, 1.6, 0, 0.072, 1.2, 0.09)
  } else if (isDoor(o)) {
    const h = o.open ? 2.16 : 1.1
    if (k === 'garage') {
      for (let i = 0; i < 8; i++)
        shape(
          0,
          o.open ? 2.18 + i * 0.06 : 0.14 + i * 0.275,
          0,
          1.58,
          o.open ? 0.06 : 0.262,
          0.125,
        )
    } else
      shape(
        o.open ? -0.74 : 0,
        1.1,
        o.open ? 0.8 : 0,
        o.open ? 0.12 : 1.58,
        2.19,
        o.open ? 1.58 : 0.12,
      )
    shape(
      o.open ? -0.74 : 0.55,
      h,
      o.open ? 0.85 : 0,
      0.23,
      0.27,
      0.25,
      o.locked ? 0xff5847 : 0x63d79d,
    )
  } else if (k === 'ceiling') shape(0, 2.8, 0, 3, 0.2, 3)
  else if (k === 'roof') shape(0, 3.42, 0, 3.08, 0.18, 3.32).rotation.x = 0.34
  else if (k === 'stairs')
    for (let j = 1; j <= 9; j++)
      shape(0, 0.16 * j, 1.5 - (j - 0.5) / 3, 1.4, 0.32 * j, 1 / 3)
  else if (k === 'tc') {
    shape(0, 0.9, 0, 1.04, 1.8, 0.73)
    for (const s of [-1, 1]) {
      shape(0, 0.9, 0.38 * s, 0.91, 1.64, 0.05, 0x533e38)
      for (let i = 0; i < 4; i++)
        shape(0, 0.32 + i * 0.38, 0.42 * s, 0.77, 0.31, 0.06, 0xdfa459)
      shape(0, 1.55, 0.47 * s, 0.43, 0.09, 0.04, 0x76ffc2)
    }
  }
  g.position.set(o.x, o.y, o.z)
  g.rotation.y = o.a
  return g
}
export function builder(scene, cam, socket, get, notice, controls) {
  const parts = [],
    roots = [],
    ray = new T.Raycaster(),
    choices = Object.keys(pieces)
  const label = document.createElement('div')
  label.id = 'construction'
  document.querySelector('#hud').append(label)
  let index = 0,
    r = 0,
    ghost,
    focus,
    pin = null,
    last
  const wheel = document.createElement('div')
  wheel.id = 'pieceWheel'
  wheel.hidden = true
  document.querySelector('#hud').append(wheel)
  let dx = 0,
    dy = 0,
    choice = -1
  const circle = Math.PI * 2
  const actions = {
    upgrade: 'Улучшить',
    repair: 'Ремонт',
    rotate: 'Повернуть',
    demolish: 'Снести',
  }
  let radial = choices,
    target
  function showWheel(repair) {
    radial = repair ? Object.keys(actions) : choices
    target = repair ? focus : null
    wheel.innerHTML =
      radial
        .map((id, i) => {
          const a = (i / radial.length) * circle
          return (
            '<div style="left:' +
            (50 + 42 * Math.sin(a)) +
            '%;top:' +
            (50 - 42 * Math.cos(a)) +
            '%">' +
            (actions[id] || pieces[id][0]) +
            '</div>'
          )
        })
        .join('') + '<output></output>'
    controls.enabled = false
    wheel.hidden = false
    dx = dy = 0
    choice = -1
    highlight()
  }
  function highlight() {
    const id = choices[choice < 0 ? index : choice],
      piece = pieces[id]
    radial.forEach((v, i) =>
      wheel.children[i].classList.toggle('picked', i === choice),
    )
    if (target) {
      const op = radial[choice],
        g = target.grade + 1
      wheel.lastChild.innerText =
        choice < 0
          ? 'Киянка\nВыбери действие'
          : actions[op] +
            '\n' +
            (op === 'upgrade'
              ? g > 4
                ? 'Максимум'
                : grades[g] + ' · ' + names[materials[g]] + ' ×' + cost[g]
              : op === 'repair'
                ? names[materials[g - 1]] + ' ×1'
                : op === 'demolish'
                  ? 'Первые 10 минут'
                  : 'На месте') +
            '\nОтпусти ПКМ'
      return
    }
    wheel.lastChild.innerText =
      piece[0] +
      '\n' +
      names[piece[2] || 'wood'] +
      ' × ' +
      piece[1] +
      '\nОтпусти ПКМ'
  }
  function finish(ok) {
    if (wheel.hidden) return
    if (ok && choice >= 0) {
      if (target) send(radial[choice], { id: target.id })
      else index = choice
    }
    controls.enabled = true
    wheel.hidden = true
  }
  document.addEventListener(
    'mousemove',
    (e) => {
      if (wheel.hidden) return
      e.stopImmediatePropagation()
      dx += e.movementX
      dy += e.movementY
      const len = Math.hypot(dx, dy)
      if (len > 110) {
        dx *= 110 / len
        dy *= 110 / len
      }
      choice =
        len < 10
          ? -1
          : Math.round(
              (Math.atan2(dx, -dy) / circle) * radial.length + radial.length,
            ) % radial.length
      highlight()
    },
    true,
  )
  addEventListener('mouseup', (e) => {
    if (e.button === 2) finish(true)
  })
  addEventListener('blur', () => finish(false))
  controls.addEventListener('unlock', () => finish(false))
  socket.on('parts', (list) => {
    parts.splice(0, parts.length, ...list)
    for (const g of roots) scene.remove(g)
    roots.length = 0
    for (const o of list) {
      const g = model(o)
      g.children.forEach((m) => (m.userData.id = o.id))
      roots.push(g)
      scene.add(g)
    }
    focus = null
    for (const plant of get().objects.values())
      if (plant.kind === 'bush')
        plant.covered = parts.some((o) => base(o) && inside(o, plant))
  })
  function held() {
    const { me, bag } = get()
    return bag.slots[me.slot]?.id
  }
  function send(op, data = {}) {
    const { me } = get()
    socket.emit('move', me)
    socket.emit('build', { op, id: focus?.id, ...data })
  }
  function key(e) {
    const k = e.code
    if (pin) {
      if (k === 'Escape') {
        pin = null
        return true
      }
      if (k === 'Backspace') pin.value = pin.value.slice(0, -1)
      if (/^Digit|^Numpad[0-9]/.test(k) && pin.value.length < 4)
        pin.value += k.at(-1)
      if (k === 'Enter' && pin.value.length === 4) {
        send(pin.op, { pin: pin.value, id: pin.id })
        pin = null
      }
      return true
    }
    if (held() === 'plan') {
      if (k === 'KeyR') {
        r = (r + 1) % 4
        return true
      }
      if (k === 'KeyT') {
        index = (index + 1) % choices.length
        return true
      }
    }
    if (!focus) return false
    if (held() === 'hammer') {
      const op = {
        KeyR: 'rotate',
        KeyX: 'demolish',
        KeyF: 'repair',
        KeyU: 'upgrade',
      }[k]
      if (op) {
        send(op)
        return true
      }
    }
    if (isDoor(focus)) {
      if (k === 'KeyE') {
        if (focus.locked && !focus.mine && !focus.authorized && !focus.simple)
          pin = { op: 'toggle', value: '', id: focus.id }
        else send('toggle')
        return true
      }
      if (focus.mine && k === 'KeyL') {
        if (focus.locked) send('unlock')
        else if (e.shiftKey) send('lock', { simple: true })
        else pin = { op: 'lock', value: '', id: focus.id }
        return true
      }
    }
    if (focus.kind === 'tc') {
      const item = { KeyZ: 'wood', KeyN: 'stone', KeyV: 'metal', KeyB: 'hq' }[k]
      if (item) {
        send('deposit', { item })
        return true
      }
      if (k === 'KeyH') {
        const nearest = get()
          .peers.filter((v) => !v.dead)
          .sort((a, b) => distance(a, focus) - distance(b, focus))[0]
        if (e.shiftKey) send('clear')
        else if (nearest) send('invite', { friend: nearest.id })
        else notice('Рядом нет других игроков')
        return true
      }
    }
    return false
  }
  function click(right) {
    if (pin) return true
    if (held() === 'plan') {
      if (right) {
        showWheel(false)
      } else send('place', { kind: choices[index], r })
      return true
    }
    if (held() === 'hammer' && focus) {
      if (right) showWheel(true)
      else send('upgrade')
      return true
    }
    return false
  }
  function update(active) {
    const { me: p, bag, seed } = get()
    if (ghost) ghost.visible = false
    label.hidden = true
    if (!active) {
      pin = null
      return
    }
    if (!wheel.hidden) return
    cam.updateMatrixWorld()
    for (const root of roots) root.updateMatrixWorld()
    ray.setFromCamera({ x: 0, y: 0 }, cam)
    ray.far = 4.8
    const hit = ray.intersectObjects(roots, true)[0]
    focus = hit && parts.find((o) => o.id === hit.object.userData.id)
    const lines = []
    if (pin)
      lines.push(
        'Код · ' +
          '●'.repeat(pin.value.length).padEnd(4, '○') +
          '   Enter — подтвердить',
      )
    else if (held() === 'plan') {
      const kind = choices[index],
        o = project(parts, p, kind, r, seed, get().cars, get().sites),
        [title, n, item = 'wood'] = pieces[kind]
      let ok = false
      if (o) {
        const tc = cupboard(parts, o)
        ok =
          (!tc || tc.authorized) &&
          count(bag.slots, item) >= n &&
          !blocked([o], p) &&
          (!base(o) || distance(o, { x: 0, z: 56 }) >= 3) &&
          (!base(o) ||
            ![...get().nodes, ...get().objects.values()].some(
              (t) =>
                t.kind !== 'bush' &&
                Math.abs(t.x - o.x) < 2.05 &&
                Math.abs(t.z - o.z) < 2.05,
            ))
        const token = kind + ok
        if (last !== token) {
          if (ghost) scene.remove(ghost)
          ghost = model(o, ok ? 0x42ffb6 : 0xff5249)
          scene.add(ghost)
          last = token
        }
        ghost.visible = true
        ghost.position.set(o.x, o.y, o.z)
        ghost.rotation.y = o.a
      }
      lines.push(
        title +
          ' · ' +
          names[item] +
          ' ' +
          n +
          ' · ' +
          (ok
            ? 'ЛКМ — поставить'
            : o
              ? 'Нельзя поставить'
              : 'Нужна свободная опора'),
        'T / ПКМ — деталь · R — поворот',
      )
    } else if (focus) {
      const o = focus,
        g = o.grade
      lines.push(
        pieces[o.kind][0] +
          ' · ' +
          grades[g] +
          ' · ' +
          o.hp +
          '/' +
          durability[g],
      )
      if (isDoor(o))
        lines.push(
          'E — ' +
            (o.open ? 'закрыть' : 'открыть') +
            (o.mine
              ? o.locked
                ? ' · L — снять замок'
                : ' · L — PIN · Shift+L — простой замок'
              : ''),
        )
      if (o.kind === 'tc') {
        const s = o.stock
        lines.push(
          o.authorized
            ? 'Z дерево ' +
                s.wood +
                ' · N камень ' +
                s.stone +
                ' · V металл ' +
                s.metal +
                ' · B МВК ' +
                s.hq
            : 'Нет доступа',
        )
        if (o.authorized) {
          const need = { wood: 0, stone: 0, metal: 0, hq: 0 }
          for (const part of parts)
            if (cupboard(parts, part) === o) need[materials[part.grade]]++
          lines.push(
            'За 10 мин · ' +
              Object.keys(need)
                .filter((i) => need[i])
                .map((i) => names[i] + ' ' + need[i])
                .join(' · '),
          )
        }
        if (o.mine)
          lines.push('H — разрешить ближайшему · Shift+H — отозвать всем')
      }
      if (held() === 'hammer')
        lines.push(
          (g < 4
            ? 'ЛКМ — улучшить · ' +
              names[materials[g + 1]] +
              ' ' +
              cost[g + 1] +
              '\n'
            : '') + 'ПКМ — меню · F — ремонт · R — поворот · X — снести',
        )
    } else if (held() === 'hammer') lines.push('Наведи киянку на постройку')
    label.hidden = !lines.length
    label.textContent = lines.join('\n')
  }
  return {
    parts,
    update,
    key,
    click,
    choosing: () => !wheel.hidden,
    typing: () => !!pin,
  }
}
