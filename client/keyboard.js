// Keep the escape key and the browser's fullscreen exit available at all times.
export function gameKeyboard(controls, keys, notice) {
  const option = document.querySelector('#capture')
  const status = document.querySelector('#keyboardStatus')
  const supported = !!(document.fullscreenEnabled && navigator.keyboard?.lock)
  option.disabled = !supported
  option.checked = supported && localStorage.getItem('rmFullscreen') !== 'no'
  let captured = false,
    active = false
  function refresh() {
    status.textContent = captured
      ? 'Захват W включён · присед Ctrl или C'
      : option.checked
        ? 'Полный экран с защитой Ctrl+W'
        : 'Оконный режим · присед C'
    if (!supported) status.textContent = 'Захват клавиш недоступен · присед C'
  }
  refresh()
  option.onchange = () => {
    localStorage.setItem('rmFullscreen', option.checked ? 'yes' : 'no')
    refresh()
  }
  function release() {
    if (captured) navigator.keyboard.unlock()
    captured = false
    keys.delete('ControlLeft')
    keys.delete('ControlRight')
    refresh()
  }
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) release()
  })
  function warn(e) {
    if (!active && document.querySelector('#panel').hidden) return
    e.preventDefault()
    e.returnValue = true
  }
  controls.addEventListener('lock', () => {
    active = true
    window.addEventListener('beforeunload', warn)
  })
  controls.addEventListener('unlock', () => {
    active = false
    if (document.querySelector('#panel').hidden)
      window.removeEventListener('beforeunload', warn)
  })
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active && document.querySelector('#panel').hidden) return
      if (e.code === 'KeyW' && e.ctrlKey) {
        e.preventDefault()
        if (active && captured) keys.add('KeyW')
      }
      if (
        active &&
        captured &&
        (e.code === 'ControlLeft' || e.code === 'ControlRight')
      )
        keys.add(e.code)
    },
    true,
  )
  return async function start() {
    if (option.checked && supported) {
      try {
        if (!document.fullscreenElement)
          await document.documentElement.requestFullscreen()
        await navigator.keyboard.lock(['KeyW'])
        captured = !!document.fullscreenElement
        refresh()
      } catch {
        release()
        option.checked = false
        refresh()
        notice('Захват клавиш не разрешён. Присед — C')
      }
    } else release()
    controls.lock()
  }
}
