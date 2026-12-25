import { outputs } from '../client/arsenal.js'
import { wear, recipes, max, count, restriction } from '../client/items.js'
export function add(slots, id, qty) {
  const old = slots
    .slice(0, 24)
    .find((s) => s?.id === id && s.qty + qty <= max(id))
  if (old) {
    old.qty += qty
    return true
  }
  const i = slots.indexOf(null)
  if (i < 0 || i >= 24) return false
  slots[i] = { id, qty }
  return true
}
export function consume(slots, id, qty) {
  if (count(slots, id) < qty) return false
  for (let i = 0; i < 24 && qty; i++)
    if (slots[i]?.id === id) {
      const n = Math.min(qty, slots[i].qty)
      qty -= n
      if (!(slots[i].qty -= n)) slots[i] = null
    }
  return true
}
export function profile(old = {}) {
  if (old.slots) {
    old.known ??= []
    return old
  }
  const slots = Array(27).fill(null)
  add(slots, 'tool', 1)
  for (const id of ['wood', 'stone']) if (old[id]) add(slots, id, old[id])
  return { slots, known: [], hp: 100, food: 100, water: 100, dead: false }
}
export function craft(b, id, level = 0) {
  if (
    typeof id !== 'string' ||
    !Object.hasOwn(recipes, id) ||
    restriction(b, id, level)
  )
    return false
  const copy = structuredClone(b.slots)
  for (const [item, n] of Object.entries(recipes[id]))
    if (!consume(copy, item, n)) return false
  if (!add(copy, id, outputs[id] || 1)) return false
  b.slots = copy
  return true
}
const accepts = (i, s) => !s || i < 24 || wear[s.id] === i
export function swap(s, i, j, half = false) {
  if (!Number.isInteger(i) || i < 0 || i >= 27 || !s[i]) return false
  const a = s[i]
  if (j === 'quick') {
    if (i < 24 && wear[a.id]) j = wear[a.id]
    else j = s.findIndex((v, k) => !v && (i < 6 ? k >= 6 && k < 24 : k < 6))
  }
  if (j === 'split') j = s.findIndex((v, k) => !v && k < 24)
  if (
    !Number.isInteger(j) ||
    j < 0 ||
    j >= 27 ||
    i === j ||
    !accepts(j, a) ||
    !accepts(i, s[j])
  )
    return false
  const b = s[j]
  if (half && a.qty < 2) return false
  if (!b || a.id === b.id) {
    const n = Math.min(
      half ? Math.floor(a.qty / 2) : a.qty,
      max(a.id) - (b?.qty || 0),
    )
    if (!n) return false
    s[j] = { id: a.id, qty: n + (b?.qty || 0) }
    if (!(a.qty -= n)) s[i] = null
  } else if (!half) [s[i], s[j]] = [b, a]
  else return false
  return true
}
