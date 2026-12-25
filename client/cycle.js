import { day } from '../server/worldGen.js'
function smooth(lo, hi, x) {
  const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)))
  return u * u * (3 - 2 * u)
}
export function daylight(t) {
  const angle = (t - 0.25) * Math.PI * 2
  const elevation = Math.sin(angle)
  return {
    angle,
    brightness: smooth(-0.4, 0.56, elevation),
    warm: 1 - smooth(0, 0.52, Math.abs(elevation - 0.08)),
    stars: 1 - smooth(-0.44, 0.09, elevation),
    direct: smooth(-0.07, 0.58, elevation),
  }
}
// Use elapsed time for lighting; the shorter physics timestep must not slow the sun.
export function advance(t, elapsed, target) {
  const predicted = (t + elapsed / day) % 1
  const error = ((target - predicted + 1.5) % 1) - 0.5
  const limit = (elapsed / day) * 0.45
  return (
    (predicted +
      Math.max(-limit, Math.min(limit, error * (1 - Math.exp(-elapsed / 4)))) +
      1) %
    1
  )
}
