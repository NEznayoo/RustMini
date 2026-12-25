import { armory } from './weapons.js'
import { monuments } from './monuments.js'
import { titles } from './sites.js'
let sites = [],
  updateSites
import { gameKeyboard } from './keyboard.js'
import { advance } from './cycle.js'
import { tools } from './items.js'
import { builder } from './building.js'
import * as T from 'three'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'
import { island, part } from './island.js'
import { move, avatar } from './player.js'
import { campScene } from './camp.js'
import { names, builds } from './items.js'
import { draw, panel } from './inventory.js'
import { biome, height, day, configure } from '../server/worldGen.js'
import { target } from '../server/combat.js'
const $ = (q) => document.querySelector(q),
  button = $('button')
const renderer = new T.WebGLRenderer({ antialias: true })
document.body.append(renderer.domElement)
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(73, 1, 0.035, 400)
scene.add(cam)
function resize() {
  renderer.setSize(innerWidth, innerHeight)
  renderer.setPixelRatio(Math.min(1.65, devicePixelRatio))
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
resize()
addEventListener('resize', resize)
const controls = new PointerLockControls(cam, renderer.domElement)
const tool = new T.Group()
cam.add(tool)
part(
  tool,
  new T.CapsuleGeometry(0.064, 0.21),
  0xffb67d,
  0,
  -0.116,
  0.045,
).rotation.x = -0.65
part(tool, new T.DodecahedronGeometry(0.147), 0x8094ac, 0, 0.048, 0).scale.set(
  1.13,
  0.85,
  1,
)
const hammer = new T.Group()
cam.add(hammer)
part(hammer, new T.BoxGeometry(0.046, 0.45, 0.048), 0xb97a42)
part(hammer, new T.BoxGeometry(0.24, 0.13, 0.14), 0x52667c, 0, 0.2)
hammer.position.set(0.32, -0.27, -0.63)
hammer.rotation.z = 0.31
const torch = new T.PointLight(0xffe6c6, 1.8, 5)
cam.add(torch)
const keys = new Set(),
  others = new Map()
let audio,
  me,
  bag,
  nodes,
  seed,
  renderWorld,
  cars,
  phase,
  reference,
  peers = [],
  strikeAt = -1000,
  stepAt = 0,
  sent = 0,
  timer
function sound(freq, duration, level = 0.05) {
  if (!audio) return
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime
  o.type = 'triangle'
  o.frequency.value = freq
  o.frequency.exponentialRampToValueAtTime(freq * 0.4, t + duration)
  v.gain.setValueAtTime(level, t)
  v.gain.exponentialRampToValueAtTime(0.001, t + duration)
  o.connect(v).connect(audio.destination)
  o.start()
  o.stop(t + duration)
}
function notice(msg) {
  $('#toast').textContent = msg
  clearTimeout(timer)
  timer = setTimeout(() => ($('#toast').textContent = ''), 1350)
}
function menu(active) {
  $('main').hidden = active
  $('#hud').hidden = !active
  keys.clear()
}
const enter = gameKeyboard(controls, keys, notice)
button.onclick = () => {
  if (!me) return location.reload()
  audio ??= new AudioContext()
  audio.resume()
  enter()
}
controls.addEventListener('lock', () => menu(true))
controls.addEventListener('unlock', () => {
  keys.clear()
  if (ui.active()) return
  menu(false)
  button.textContent = 'Продолжить'
})
addEventListener('blur', () => keys.clear())
function select(i) {
  me.slot = (i + 6) % 6
  draw(bag, me.slot)
}
addEventListener('keydown', (e) => {
  if (!me || bag.dead || build.choosing()) return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'Escape' && ui.active()) {
    ui.close()
    return
  }
  if (
    ['Tab', 'KeyQ', 'KeyG'].includes(e.code) &&
    (controls.isLocked || ui.active()) &&
    !build.typing()
  ) {
    e.preventDefault()
    if (!e.repeat) {
      const mode = { Tab: 'items', KeyQ: 'craft', KeyG: 'map' }[e.code]
      if (ui.mode() === mode) ui.close()
      else {
        keys.clear()
        socket.emit('move', me)
        ui.open(mode)
      }
    }
    return
  }
  if (!controls.isLocked || ui.active()) return
  if (!e.repeat && (build.key(e) || combat.key(e.code))) return
  if (build.typing()) return
  if (e.code === 'KeyE' && !e.repeat) {
    socket.emit('move', me)
    ui.interact()
    return
  }
  if (/^Digit[1-6]$/.test(e.code)) select(Number(e.code.at(-1)) - 1)
  keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('wheel', (e) => {
  if (
    me &&
    !ui.active() &&
    controls.isLocked &&
    !build.choosing() &&
    !build.typing()
  )
    select(me.slot + Math.sign(e.deltaY))
})
addEventListener('contextmenu', (e) => {
  if (controls.isLocked) e.preventDefault()
})
addEventListener('mousedown', (e) => {
  if (build.choosing()) return
  if (
    me &&
    !bag.dead &&
    controls.isLocked &&
    !ui.active() &&
    [0, 2].includes(e.button) &&
    (combat.click(e.button === 2) || build.click(e.button === 2))
  )
    return
  if (
    !me ||
    !controls.isLocked ||
    e.button !== 0 ||
    performance.now() - strikeAt < 420
  )
    return
  if (ui.active() || bag.dead) return
  const item = bag.slots[me.slot]?.id
  if (!tools.includes(item)) {
    if (
      builds.includes(item) ||
      ['berry', 'steak', 'meal', 'bandage', 'med', 'water', 'pills'].includes(
        item,
      )
    ) {
      socket.emit('move', me)
      socket.emit('action', { op: 'use', i: me.slot })
    } else notice('Выбери ударный камень на поясе')
    return
  }
  strikeAt = performance.now()
  sound(130, 0.11)
  socket.emit('move', me)
  socket.emit('strike')
})
function newKey() {
  return (
    'p' +
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('')
  )
}
const key = localStorage.rustminiKey || newKey()
localStorage.rustminiKey = key
const socket = io({ auth: { key }, reconnection: false })
const ui = panel(
  socket,
  controls,
  () => ({ me, bag, seed, peers, sites }),
  notice,
)
const build = builder(
  scene,
  cam,
  socket,
  () => ({ me, bag, nodes, seed, cars, sites, peers, objects: ui.objects }),
  notice,
  controls,
)
const combat = armory(
  scene,
  cam,
  socket,
  controls,
  () => ({ me, bag }),
  sound,
  notice,
)
const campUpdate = campScene(scene, ui.objects)
socket.on('bag', (b) => {
  bag = b
  draw(b, me.slot)
  if (b.dead && !ui.active()) ui.open('dead')
  else ui.render()
})
socket.on('spawn', (p) => {
  Object.assign(me, p, { vy: 0 })
  ui.reset()
  menu(false)
  button.textContent = 'Продолжить'
})
function offline() {
  ui.reset()
  if (document.pointerLockElement) document.exitPointerLock()
  me = null
  controls.unlock()
  menu(false)
  button.disabled = false
  button.textContent = 'Подключиться снова'
}
socket.on('connect_error', offline)
socket.on('disconnect', (reason) => {
  if (!me && reason === 'io server disconnect') {
    socket.auth.key = newKey()
    socket.connect()
  } else offline()
})
socket.on('init', (data) => {
  ;({ p: me, bag, nodes, seed, cars, phase } = data)
  reference = phase
  configure(data.size, data.version)
  document
    .querySelector('main aside')
    .insertAdjacentHTML(
      'beforeend',
      '<br>Сид ' + seed + ' · ' + data.size + ' м',
    )
  sites = data.sites
  updateSites = monuments(scene, sites, seed)
  renderWorld = island(scene, seed, nodes, cars, sites)
  select(0)
  button.disabled = false
  button.textContent = 'Войти на остров →'
})
socket.on('poses', (list) => {
  peers = list.filter((p) => p.id !== socket.id)
  $('#online').textContent = 'В игре ' + list.length
  for (const [id, a] of others)
    if (!peers.some((p) => p.id === id)) {
      scene.remove(a.root)
      a.root.traverse((m) => m.geometry?.dispose())
      others.delete(id)
    }
})
socket.on('correct', (p) =>
  Object.assign(me, { x: p.x, y: p.y, z: p.z, vy: 0 }),
)
socket.on('sites', (next) => {
  sites = next
  updateSites(sites)
  ui.render()
})
socket.on('clock', (t) => (reference = t))
socket.on('node', (n) => {
  nodes[n.id] = n
  scene.userData.refresh(n)
})
socket.on('reward', (r) => {
  bag = r.bag
  draw(bag, me.slot)
  sound((r.type === 'wood' ? 310 : 630) * (1 + 0.18 * r.combo), 0.19, 0.13)
  notice(
    (r.final ? 'Финал!  ' : r.precise ? 'Точно ×' + r.combo + '  ' : '') +
      '+' +
      r.amount +
      (r.type === 'wood'
        ? ' древесины'
        : r.type === 'ore'
          ? ' руды'
          : ' камня'),
  )
})
const clock = new T.Clock()
renderer.setAnimationLoop((now) => {
  const elapsed = clock.getDelta(),
    dt = Math.min(0.05, elapsed)
  if (!me) return
  reference = (reference + elapsed / day) % 1
  phase = advance(phase, elapsed, reference)
  if (ui.active()) return
  const playing = controls.isLocked && !ui.active() && !bag.dead
  if (!playing) {
    delete $('#hud').dataset.started
    if (!ui.active()) {
      cam.position.set(13, 10, 75)
      cam.lookAt(-14, 4, 43)
    }
  } else {
    if (!$('#hud').dataset.started) {
      cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ')
      $('#hud').dataset.started = '1'
    }
    const walking = move(
      me,
      dt,
      keys,
      cam,
      nodes,
      seed,
      build.parts,
      cars,
      sites,
    )
    if (walking && now > stepAt) {
      sound(92, 0.09, 0.04)
      stepAt = now + (keys.has('ShiftLeft') ? 250 : 390)
    }
    if (now - sent > 49) {
      socket.emit('move', me)
      sent = now
    }
    const h = height(me.x, me.z, seed),
      mins = Math.floor(phase * 1440)
    $('#place').textContent =
      (h < 0 ? 'Вода' : biome(me.x, me.z, h)) +
      '  ·  ' +
      String(Math.floor(mins / 60)).padStart(2, '0') +
      ':' +
      String(mins % 60).padStart(2, '0')
    const degrees = Math.round((-me.yaw * 180) / Math.PI + 360) % 360
    $('#compass').textContent =
      ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'][
        Math.round(degrees / 45) % 8
      ] +
      '  ' +
      degrees +
      '°'
    const hit = target(nodes, me),
      near = ui.near()
    $('#stats').innerHTML =
      '♥ ' +
      Math.ceil(bag.hp) +
      ' · Еда ' +
      Math.ceil(bag.food) +
      ' · Вода ' +
      Math.ceil(bag.water) +
      '<br>' +
      (bag.cozy
        ? 'Уют у костра'
        : bag.cold
          ? 'Холод ' + bag.cold
          : 'Tab · Снаряжение')
    if (bag.zone >= 0 || bag.radiation > 0)
      $('#stats').innerHTML +=
        '<br><span style="color:#ffdc79">' +
        (titles[bag.zone] || 'Вне зоны') +
        ' · ☢ ' +
        Math.ceil(bag.radiation || 0) +
        '</span>'
    $('#target').textContent = hit
      ? (hit.n.type === 'wood'
          ? 'Дерево'
          : hit.n.type === 'ore'
            ? 'Железная руда'
            : 'Валун') +
        ' · ' +
        hit.n.hp +
        '/6 · ' +
        (!tools.includes(bag.slots[me.slot]?.id)
          ? 'Нужен инструмент'
          : hit.precise
            ? 'В цель! ЛКМ'
            : 'ЛКМ')
      : ''
    if (near)
      $('#target').textContent +=
        (hit ? '  /  ' : '') +
        'E · ' +
        (near.kind === 'bush'
          ? near.crop === 'cloth'
            ? 'Собрать волокно'
            : 'Собрать ягоды'
          : names[near.kind])
    const swing = Math.sin(Math.PI * Math.min(1, (now - strikeAt) / 360))
    tool.position.set(
      0.32 - 0.16 * swing,
      -0.28 + 0.12 * swing + (walking ? 0.013 * Math.sin(now * 0.016) : 0),
      -0.54 - 0.19 * swing,
    )
    tool.rotation.x = -swing
  }
  const hand = bag.slots[me.slot]?.id
  hammer.visible = playing && ['hammer', 'pick', 'drill', 'axe'].includes(hand)
  hammer.rotation.x = tool.rotation.x
  hammer.children[1].scale.set(
    hand === 'pick' ? 1.8 : 1,
    hand === 'axe' ? 1.6 : 1,
    hand === 'drill' ? 2.4 : 1,
  )
  tool.visible = playing && bag.slots[me.slot]?.id === 'tool'
  for (const p of peers) {
    if (!others.has(p.id)) {
      const a = avatar(scene)
      others.set(p.id, a)
      a.update(p, dt, true)
    } else others.get(p.id).update(p, dt)
  }
  combat.update(playing, dt, now)
  build.update(playing)
  campUpdate(playing ? me : cam.position, now)
  renderWorld(me, phase, cam)
  renderer.render(scene, cam)
})
