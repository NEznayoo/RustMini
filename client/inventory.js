const art = [
  '<path fill="#607587" d="M3 32 8 17 26 9 42 17 46 32 30 41 13 40Z"/><path fill="#c6dce8" d="M8 17 26 9 42 17 28 26 16 24Z"/><path fill="#92a9ba" d="M8 17 16 24 13 40 3 32Z"/>',
  '<g transform="rotate(-35 24 24)"><rect x="4" y="12" width="36" height="24" rx="6" fill="#b65c30"/><path stroke="#e18c46" stroke-width="4" d="M6 20h25M8 28h20"/><ellipse cx="37" cy="24" rx="7" ry="12" fill="#ffcd84"/><ellipse cx="37" cy="24" rx="3" ry="6" fill="#db854a"/></g>',
  '<path fill="#8496ac" d="M4 35 9 22 17 18 23 7 39 15 45 33 32 40 12 41Z"/><path fill="#d0e0ef" d="M17 18 23 7 39 15 28 22ZM4 35 9 22 23 28 12 41Z"/><path fill="#657e94" d="M23 28 32 40 12 41Z"/>',
]
export function draw(bag, slot) {
  const names = [
    'Ударный камень',
    bag.wood && 'Древесина',
    bag.stone && 'Камень',
  ]
  document.querySelector('#belt').innerHTML = Array.from(
    { length: 6 },
    (_, i) =>
      '<div class="slot ' +
      (i === slot ? 'active' : '') +
      '"><small>' +
      (i + 1) +
      '</small>' +
      (names[i]
        ? '<svg viewBox="0 0 48 48">' +
          art[i] +
          '</svg><strong>' +
          ([null, bag.wood, bag.stone][i] || '') +
          '</strong>'
        : '') +
      '</div>',
  ).join('')
  document.querySelector('#title').textContent = names[slot] || 'Пусто'
}
