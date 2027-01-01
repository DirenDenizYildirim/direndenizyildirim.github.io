// The book: page turning, then one small scene per project.
(() => {
'use strict'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const book = $('#book'), root = document.documentElement, all = $$('.page')
const still = matchMedia('(prefers-reduced-motion: reduce)')
const LEAVES = all.length / 2
let mode = '', cur = 0, timer = 0

/* ---------- build the moving parts ---------- */
const paper = p => p.dataset.paper
const mixWhite = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('')
all.forEach((p, i) => {
  p.style.setProperty('--paper', paper(p))
  p.style.setProperty('--flap', mixWhite(paper(p), .62))
  p.classList.add(i % 2 ? 'l' : 'r')
  for (const [cls, dir, label] of [['p', -1, 'Previous page'], ['n', 1, 'Next page']]) {
    if (dir < 0 ? i === 0 : i === all.length - 1) continue
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'fold ' + cls; b.setAttribute('aria-label', label); b.title = label
    b.addEventListener('click', e => { e.stopPropagation(); step(dir) })
    p.append(b)
  }
})
const [blockA, blockB, shade] = ['block a', 'block b', 'shade'].map(c => { const d = document.createElement('div'); d.className = c; book.prepend(d); return d })

/* ---------- where we are ---------- */
const singles = all.map((p, i) => i).filter(i => !('skip' in all[i].dataset))
const leafOf = i => Math.ceil(i / 2)                       // leaves turned when page i is showing
const clampPage = i => Math.max(0, Math.min(all.length - 1, i))

function neighbour(dir) {
  if (mode === 'single') return singles[singles.indexOf(cur) + dir]
  const s = leafOf(cur) + dir
  if (s < 0 || s > LEAVES) return
  const i = s === 0 ? 0 : 2 * s - 1
  return 'skip' in all[i].dataset ? i + 1 : i
}
function step(dir) { const i = neighbour(dir); if (i !== undefined) go(i) }

function go(i, instant) {
  i = clampPage(i)
  const from = cur; cur = i
  const moved = from !== cur
  if (moved) stopGame()
  let lo, hi, showing, wait = 0
  if (mode === 'single') {
    all.forEach((p, k) => { p.style.zIndex = all.length - k; p.style.setProperty('--w', '0s'); p.classList.toggle('turned', k < cur) })
    lo = Math.min(from, cur); hi = Math.max(from, cur); showing = [cur]
    // only the two ends of a jump need to be seen
    all.forEach((p, k) => p.classList.toggle('on', k === from || k === cur))
  } else {
    const a = leafOf(from), b = leafOf(cur), fwd = b >= a
    lo = 2 * Math.min(a, b) - 1; hi = 2 * Math.max(a, b)
    all.forEach((p, k) => {
      const leaf = k >> 1, turned = leaf < b, was = p.classList.contains('turned')
      const order = turned !== was ? (fwd ? leaf - a : a - 1 - leaf) : 0
      const w = order * .09
      if (turned !== was) wait = Math.max(wait, w)
      p.style.setProperty('--w', w + 's')
      p.classList.toggle('turned', turned)
      p.style.zIndex = turned ? leaf + 1 : LEAVES - leaf + 1
      p.classList.toggle('on', k >= lo && k <= hi)
    })
    showing = [2 * b - 1, 2 * b].filter(k => all[k])
    book.style.transform = b === 0 ? 'translateX(-25%)' : b === LEAVES ? 'translateX(25%)' : 'none'
    blockA.style.width = b * 1.5 + 'px'; blockB.style.width = (LEAVES - b) * 1.5 + 'px'
    shade.style.left = b === 0 ? '50%' : '0'; shade.style.right = b === LEAVES ? '50%' : '0'
  }
  all.forEach((p, k) => {
    p.inert = !showing.includes(k)
    const near = d => { for (let q = k + d; all[q]; q += d) if (mode === 'single' ? !('skip' in all[q].dataset) : (q - k) % 2 === 0) return paper(all[q]) }
    p.style.setProperty('--next', near(1) || '#CFDDE3'); p.style.setProperty('--prev', near(-1) || '#CFDDE3')
  })
  const lead = all[cur], desk = (showing.map(k => all[k].dataset.desk).find(Boolean)) || '#CFDDE3'
  document.body.style.backgroundColor = mode === 'single' ? paper(lead) : desk
  $('meta[name=theme-color]').content = mode === 'single' ? paper(lead) : desk
  clearTimeout(timer)
  const settle = () => { all.forEach((p, k) => p.classList.toggle('on', showing.includes(k))); play(showing) }
  play([...new Set([...showing])])
  if (instant || still.matches) settle(); else timer = setTimeout(settle, (mode === 'single' ? 480 : 1000) + wait * 1000)
  if (moved) {
    if (mode === 'single') lead.scrollTop = 0
    const id = lead.id === 'cover' ? '' : lead.id
    history.replaceState(null, '', id ? '#' + id : location.pathname + location.search)
    $('#live').textContent = lead.dataset.name
  }
}

/* ---------- size ---------- */
function layout() {
  const W = innerWidth, H = innerHeight, R = .78
  const next = W >= 900 && H >= 560 && W / H >= 1.15 ? 'spread' : 'single'
  const ph = next === 'spread' ? Math.min(H - 44, (W - 72) / 2 / R) : H
  const pw = next === 'spread' ? ph * R : W
  root.style.setProperty('--pw', Math.round(next === 'spread' ? pw : W) + 'px')
  root.style.setProperty('--ph', Math.round(ph) + 'px')
  book.classList.toggle('spread', next === 'spread'); book.classList.toggle('single', next === 'single')
  if (next === 'single') { book.style.cssText = 'width:100%;left:0;margin-left:0' } else book.style.cssText = ''
  if (next !== mode) {
    mode = next
    if (mode === 'single' && 'skip' in all[cur].dataset) cur++
    root.classList.remove('ready'); go(cur, true); void book.offsetWidth; root.classList.add('ready')
  } else go(cur, true)
  Object.values(scenes).forEach(s => s.size && s.size())
}

/* ---------- input ---------- */
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input')) return
  const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]
  if (d) { e.preventDefault(); step(d) }
  else if (e.key === 'Home') { e.preventDefault(); go(0) }
  else if (e.key === 'End') { e.preventDefault(); go(all.length - 1) }
})
$('#cover').addEventListener('click', () => step(1))
$('#end [data-go]').addEventListener('click', () => go(0))
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(all.indexOf($(a.getAttribute('href')))) }))
addEventListener('hashchange', () => { const p = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (p) go(all.indexOf(p)) })
// touch: follow the finger on a phone, flick in the open book
let t0 = null
book.addEventListener('touchstart', e => { t0 = e.touches.length === 1 && !e.target.closest('input,iframe') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, dx: 0, lock: 0 } : null }, { passive: true })
book.addEventListener('touchmove', e => {
  if (!t0) return
  const dx = e.touches[0].clientX - t0.x, dy = e.touches[0].clientY - t0.y
  if (!t0.lock) { if (Math.hypot(dx, dy) < 9) return; t0.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 1 : -1 }
  if (t0.lock < 0) return
  t0.dx = dx
  if (mode !== 'single' || still.matches) return
  const other = neighbour(dx < 0 ? 1 : -1)
  if (other === undefined) return
  book.classList.add('drag')
  const k = Math.min(1, Math.abs(dx) / innerWidth), mover = dx < 0 ? all[cur] : all[other]
  all.forEach(p => { if (p !== mover) p.style.transform = '' })
  all[other].classList.add('on')
  const q = dx < 0 ? k : 1 - k
  mover.style.transform = `translateX(${-104 * q}%) rotate(${-4 * q}deg)`
}, { passive: true })
const endTouch = e => {
  if (!t0) return
  const { dx, t, lock } = t0; t0 = null
  book.classList.remove('drag'); void book.offsetWidth
  all.forEach(p => { p.style.transform = '' })
  const fast = Math.abs(dx) > 36 && e.timeStamp - t < 320
  if (lock === 1 && e.type === 'touchend' && (fast || Math.abs(dx) > innerWidth * (mode === 'single' ? .3 : .12))) step(dx < 0 ? 1 : -1)
  else if (lock === 1) go(cur)
}
book.addEventListener('touchend', endTouch); book.addEventListener('touchcancel', endTouch)

/* ---------- scenes: only the pages you can see are running ---------- */
const scenes = {}
let live = [], raf = 0, last = 0
function play(pages) {
  live = pages.map(k => scenes[all[k].id]).filter(Boolean)
  live.forEach(s => { if (!s.ready) { s.ready = true; s.init && s.init(); s.size && s.size() } if (still.matches && !s.asked) s.still && s.still() })
  cancelAnimationFrame(raf); last = 0
  if (live.length) raf = requestAnimationFrame(tick)
}
function tick(now) {
  const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now
  for (const s of live) if (!still.matches || s.asked) s.frame(dt, now / 1000)
  raf = requestAnimationFrame(tick)
}
function fit(c) {
  const d = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d)
  if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h }
  return d
}

/* the cover: Roly comes in along a line of red ink */
scenes.cover = (() => {
  const ink = $('#roll-ink'), bug = $('#bug'); let T = 0, len
  const put = t => {
    len = len || ink.getTotalLength()
    const e = x => x < 0 ? 0 : x > 1 ? 1 : 1 - (1 - x) ** 3, far = .8 * e((t - .35) / 2.6), q = ink.getPointAtLength(far * len), r = ink.getPointAtLength(far * len + 2)
    const a = Math.atan2(r.y - q.y, r.x - q.x), x = q.x + Math.sin(a) * 44, y = q.y - Math.cos(a) * 44
    ink.style.strokeDashoffset = 1.05 * (1 - e(t / 2.2))
    bug.setAttribute('transform', `translate(${x} ${y}) rotate(${(far - .8) * len / 37 * 57.300})`)
  }
  return { init() { put(0) }, still() { put(9) }, frame(dt) { if (T < 3.2) put(T += dt) } }
})()

/* 1. the recorded run */
scenes['swarm-run'] = (() => {
  const c = $('#map'), g = c.getContext('2d'), slider = $('#map-t'), out = $('#map-o'), btn = $('#map-play'), note = $('#map-note')
  let D, t = 0, hold = 0, paused = false, drawn = -1
  const S = 16
  const at = (i, c = S) => [(i & 63) * c, (i >> 6) * c]
  function draw() {
    const f = Math.floor(t), fr = t - f
    g.fillStyle = '#37318A'; g.fillRect(0, 0, 1024, 1024)
    g.fillStyle = '#8580DC'; for (const w of D.weak) { const [x, y] = at(w); g.fillRect(x + 6, y + 6, 4, 4) }
    for (const [i, a, b] of D.cells) if (f >= a) { const [x, y] = at(i); g.fillStyle = f >= b ? '#0D0A24' : '#FF5A1F'; g.fillRect(x, y, S, S) }
    const k = Math.min(t / D.smokeEvery, D.smoke[0].length - 2.001), k0 = Math.floor(k), kf = k - k0
    g.fillStyle = '#D5D8EA'
    for (const s of D.smoke) { const v = s[k0 + 1] * (1 - kf) + s[k0 + 2] * kf; if (v > 3) { g.globalAlpha = v / 99 * .6; g.fillRect((s[0] & 31) * 32, (s[0] >> 5) * 32, 32, 32) } }
    g.globalAlpha = 1
    g.fillStyle = '#FFD23C'
    for (const [i, ...sp] of D.food) for (let q = 0; q < sp.length; q += 2) if (f >= sp[q] && f < sp[q + 1]) { const [x, y] = at(i); g.fillRect(x + 1, y + 1, 14, 14) }
    for (const [i, when] of D.seeds) { const age = t - when; if (age >= 0 && age < 12) { const [x, y] = at(i); g.strokeStyle = `rgba(255,255,255,${1 - age / 12})`; g.lineWidth = 5; g.beginPath(); g.arc(x + 8, y + 8, 12 + age * 5, 0, 7); g.stroke() } }
    g.fillStyle = '#4FE3F0'; g.strokeStyle = '#0D0A24'; g.lineWidth = 3
    const n = Math.min(f + 1, D.frames - 1)
    for (const a of D.agents) { const x = a[2 * f] * (1 - fr) + a[2 * n] * fr, y = a[2 * f + 1] * (1 - fr) + a[2 * n + 1] * fr; g.beginPath(); g.arc(x * S + 8, y * S + 8, 13, 0, 7); g.fill(); g.stroke() }
    if (f !== drawn) {
      drawn = f; slider.value = f; out.textContent = f + ' / 256'
      const recent = D.seeds.some(([, w]) => f >= w && f < w + 14)
      note.textContent = recent ? 'A floor collapses and starts a new fire.' : f < 20 ? 'One recorded run, 12 trained robots.' : f < D.seeds[0][1] ? 'The first fire went out on its own.' : f > 250 ? 'All 12 robots made it.' : ''
    }
  }
  const set = p => { paused = p; btn.textContent = p ? '▶' : '❚❚'; btn.setAttribute('aria-label', p ? 'Play the replay' : 'Pause the replay') }
  const me = {
    init() {
      fetch('data/swarm.json').then(r => r.json()).then(d => { D = d; draw() })
      btn.addEventListener('click', () => { me.asked = true; if (t >= 256) t = 0; set(!paused) })
      slider.addEventListener('input', () => { if (!D) return; t = +slider.value; set(true); draw() })
    },
    still() { set(true); t = 128; D && draw() },
    frame(dt) {
      if (!D || paused) return
      if (t >= 256) { if ((hold += dt) > 2.5) { hold = 0; t = 0 } return }
      t = Math.min(256, t + dt * 12); draw()
    },
  }
  return me
})()

/* the tipping point */
scenes.swarm = {
  init() {
    fetch('data/swarm.json').then(r => r.json()).then(({ curve }) => {
      const X = v => 52 + (v - .3) / .45 * 500, Y = p => 200 - p * 170
      const pts = curve.filter(([b]) => b > .295 && b < .755)
      const val = b => { const k = curve.findIndex(c => c[0] >= b - 1e-6), [b1, p1] = curve[k], [b0, p0] = curve[k - 1]; return p0 + (p1 - p0) * (b - b0) / (b1 - b0) }
      let s = ''
      for (const [p, l] of [[0, '0%'], [.5, '50%'], [1, '100%']]) s += `<path d="M52 ${Y(p)}H552" stroke="#3D377A"/><text x="44" y="${Y(p) + 5}" text-anchor="end">${l}</text>`
      for (const b of [.3, .4, .5, .6, .7]) s += `<text x="${X(b)}" y="221" text-anchor="middle">${b.toFixed(1)}</text>`
      s += `<text x="52" y="18">fires that reach the edge of the map</text><text x="52" y="244">chance that fire spreads to a neighbouring cell</text>`
      s += `<path d="M${X(.5)} 26V200" stroke="#F3F0FF" stroke-dasharray="3 5"/><text class="w" x="${X(.5) + 10}" y="176">critical point, 0.500</text>`
      s += `<path d="M${pts.map(([b, p]) => X(b).toFixed(1) + ' ' + Y(p).toFixed(1)).join('L')}" fill="none" stroke="#FF5A1F" stroke-width="4" stroke-linejoin="round"/>`
      for (const [b, l, a, dx, dy] of [[.43, 'low', 'end', -8, -10], [.49, 'medium', 'end', -13, 2], [.7, 'high', 'middle', 0, 27]])
        s += `<circle cx="${X(b)}" cy="${Y(val(b))}" r="6" fill="#1D1846" stroke="#FFD23C" stroke-width="3"/><text class="hi" x="${X(b) + dx}" y="${Y(val(b)) + dy}" text-anchor="${a}">${l}</text>`
      $('#curve').innerHTML = s
    })
  }, frame() {},
}

/* 2. Roly */
const INK = [[["The Langlois Bridge at Arles",10],["Wheatfield with Crows",8],["The Sower",8],["Bridge in the Rain",10],["Café Terrace at Night",10],["Starry Night over the Rhône",8],["The Starry Night",10]],[["Fine Wind, Clear Morning",10],["Kirifuri Waterfall",10],["Rainstorm Beneath the Summit",10],["Kajikazawa in Kai Province",3.5],["Amida Falls",10],["Mishima Pass in Kai Province",10],["Under the Wave off Kanagawa",8]],[["Gardanne",10],["Bibémus Quarry",10],["Mont Sainte-Victoire with Large Pine",4],["The Bay of Marseilles, Seen from L'Estaque",10],["Château Noir",10],["Pines and Rocks",10],["Mont Sainte-Victoire Seen from Les Lauves",10]],[["Hunters in the Snow",10],["The Gloomy Day",5],["The Hay Harvest",7],["The Harvesters",6],["The Return of the Herd",7],["Landscape with the Fall of Icarus",10],["The Tower of Babel",8]],[["Dutch Boats in a Gale",10],["Calais Pier",4],["Hannibal Crossing the Alps",4.5],["The Burning of the Houses of Lords and Commons",5],["The Fighting Temeraire",4.5],["Snow Storm – Steam-Boat off a Harbour's Mouth",5],["Rain, Steam and Speed – The Great Western Railway",5]],[["View of Delft",6],["The Little Street",4.5],["The Milkmaid",3.5],["Woman Holding a Balance",4.5],["The Astronomer",3.5],["Girl with a Pearl Earring",4],["The Art of Painting",4.5]]]
const note = $('#ink-note'), idle = note.textContent
INK.forEach((room, r) => {
  const d = document.createElement('div')
  room.forEach(([name, m], i) => {
    const b = document.createElement('i'); b.style.setProperty('--v', m); if (m < 5) b.className = 'low'
    b.addEventListener('pointerenter', () => { note.textContent = `${['I', 'II', 'III', 'IV', 'V', 'VI'][r]}.${i + 1} ${name}: ${m} m` })
    d.append(b)
  })
  $('#ink').append(d)
})
$('#ink').setAttribute('role', 'img'); $('#ink').setAttribute('aria-label', 'Bar chart. Most early levels give 8 to 10 metres of ink. In rooms five and six most give 4 to 6, and the least is 3.5.')
$('#ink').addEventListener('pointerleave', () => { note.textContent = idle })
const stage = $('#stage'), gamePage = $('#roly-play .in')
function startGame(level) {
  stopGame()
  const f = document.createElement('iframe')
  f.src = 'game/roly.html' + (level ? '?level=' + level : ''); f.title = 'Roly, the game'; f.allow = 'fullscreen; autoplay'
  f.addEventListener('load', () => f.contentWindow.focus())
  stage.append(f); stage.classList.add('live'); gamePage.classList.add('playing')
}
function stopGame() { $('iframe', stage)?.remove(); stage.classList.remove('live'); gamePage.classList.remove('playing') }
$$('#roly-play [data-level]').forEach(b => b.addEventListener('click', () => startGame(b.dataset.level)))
$('#leave').addEventListener('click', () => { stopGame(); $('.play').focus() })
if (document.fullscreenEnabled) $('#full').addEventListener('click', () => { stage.requestFullscreen(); $('iframe', stage)?.contentWindow.focus() }); else $('#full').remove()

/* 3. blixel */
const CREW = [['#F0A35E', '.#...#.|..###..|.#####.|##.#.##|#######|#.###.#|..#.#..'], ['#7EDC9A', '#.....#|##...##|.#####.|.##.##.|#######|.#####.|#.#.#.#'], ['#C9A0F5', '...#...|..###..|.#####.|##.#.##|#######|.#.#.#.|#..#..#']]
const pixels = (rows, c) => `<svg viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="${c}" d="${rows.split('|').flatMap((r, y) => [...r].map((ch, x) => ch === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`
$('.crew').innerHTML = CREW.map(([c, r]) => pixels(r, c)).join('')
for (const [n, a, b] of [['slate', '#282c34', '#e06c75'], ['paper', '#f3efe6', '#a93a27'], ['forest', '#1c2a1f', '#e5c453'], ['midnight', '#16182e', '#f38fb8'], ['copper', '#2a201c', '#e8894a'], ['terminal', '#050805', '#7fe08a']]) {
  const el = document.createElement('button'); el.type = 'button'; el.textContent = n
  el.style.setProperty('--a', a); el.style.setProperty('--b', b); el.setAttribute('aria-pressed', n === 'slate')
  el.addEventListener('click', e => { $('#shot').src = `img/blixel-${n}.webp`; $('#theme-name').textContent = n; $$('#themes button').forEach(x => x.setAttribute('aria-pressed', x === el)); if (mode === 'single' && e.isTrusted) go(all.indexOf($('#blixel-screen'))) })
  $('#themes').append(el)
}

$('#shot').addEventListener('click', () => { const t = $$('#themes button'); t[(t.findIndex(x => x.getAttribute('aria-pressed') === 'true') + 1) % t.length].click() })

/* 4. Hostile Planets: an illustration, not the simulator */
scenes.planets = (() => {
  const c = $('#planets canvas'), g = c.getContext('2d')
  let d = 1, T = 0, R = [], H = []
  const near = (r, h) => Math.max(0, 1 - Math.hypot(r.x - h.x, r.y - h.y) / h.r)
  const me = {
    init() {
      R = Array.from({ length: 12 }, (_, i) => ({ x: Math.random(), y: .1 + Math.random() * .75, a: Math.random() * 7, hp: 1, i }))
      H = [{ k: 0, p: 0 }, { k: 1, p: 2.1 }, { k: 2, p: 4.2 }]
    },
    size() { d = fit(c) },
    still() { for (let i = 0; i < 200; i++) me.frame(.03) },
    frame(dt) {
      T += dt; const W = c.width, Hh = c.height; if (!W) return
      const asp = Hh / W
      for (const h of H) { h.r = Math.min(.17, asp * .27); h.x = .5 + .31 * Math.sin(T * .16 + h.p); h.y = (.5 + .2 * Math.cos(T * .16 + h.p)) * asp }
      g.fillStyle = '#8E2C1A'; g.fillRect(0, 0, W, Hh)
      for (const h of H) {
        const X = h.x * W, Y = h.y * W, r = h.r * W
        if (h.k === 0) { g.fillStyle = '#E9C23B'; for (let q = 0; q < 60; q++) { const a = q * 2.4 + T * .1, s = Math.sqrt(q / 60) * r; g.beginPath(); g.arc(X + Math.cos(a) * s, Y + Math.sin(a) * s, r * .035, 0, 7); g.fill() } }
        if (h.k === 1) { g.strokeStyle = '#FFB59C'; g.lineWidth = 2 * d; for (let q = 0; q < 5; q++) { const s = ((q / 5 + T * .25) % 1) * r; g.globalAlpha = 1 - s / r; g.beginPath(); g.arc(X, Y, s, 0, 7); g.stroke() } g.globalAlpha = 1 }
        if (h.k === 2) { g.strokeStyle = '#3B0F07'; g.lineWidth = 3 * d; for (let q = 0; q < 7; q++) { const y = Y + (q - 3) * r * .27, w = Math.sqrt(Math.max(0, r * r - (y - Y) ** 2)); g.beginPath(); for (let x = -w; x <= w; x += r * .12) g.lineTo(X + x, y + Math.sin(x / r * 22 + q * 2 + T * 9) * r * .045); g.stroke() } }
      }
      for (const r of R) {
        r.y0 = r.y * asp; const p = { x: r.x, y: r.y0 }
        const rust = near(p, H[0]), quake = near(p, H[2]); r.jam = near(p, H[1])
        r.hp = Math.max(.25, Math.min(1, r.hp + (rust ? -rust * .5 : .12) * dt))
        r.a += (Math.random() - .5) * dt * (4 + r.jam * 40)
        const v = .07 * (1 - quake * .9) * r.hp
        r.x = (r.x + Math.cos(r.a * .35) * v * dt + 1) % 1; r.y = Math.min(.94, Math.max(.06, r.y + Math.sin(r.a * .35) * v * dt / asp))
        if (r.y <= .06 || r.y >= .94) r.a = -r.a + (Math.random() - .5)
        r.sx = quake ? (Math.random() - .5) * quake * .012 : 0
      }
      g.strokeStyle = '#FFEBDA'; g.lineWidth = 1.2 * d
      for (const a of R) for (const b of R) if (a.i < b.i && !a.jam && !b.jam && Math.hypot(a.x - b.x, a.y0 - b.y0) < .24) { g.globalAlpha = .55; g.beginPath(); g.moveTo(a.x * W, a.y0 * W); g.lineTo(b.x * W, b.y0 * W); g.stroke() }
      g.globalAlpha = 1
      for (const r of R) { const s = W * .021; g.fillStyle = `rgb(${255 * (.55 + .45 * r.hp)},${235 * r.hp},${218 * r.hp})`; g.fillRect((r.x + r.sx) * W - s / 2, r.y0 * W - s / 2, s, s) }
      g.font = `900 ${W * .03}px Orbit,sans-serif`; g.textAlign = 'center'; g.fillStyle = '#FFEBDA'
      for (const h of H) { const s = ['CORRODE', 'JAM', 'QUAKE'][h.k]; g.lineWidth = W * .022; g.lineJoin = 'round'; g.strokeStyle = '#8E2C1A'; const y = h.y * W + W * .011; g.strokeText(s, h.x * W, y); g.fillText(s, h.x * W, y) }
    },
  }
  return me
})()

/* 5. Hive: the fourteen accent slots, in Catppuccin Mocha */
const ACC = { rosewater: '#f5e0dc', flamingo: '#f2cdcd', pink: '#f5c2e7', mauve: '#cba6f7', red: '#f38ba8', maroon: '#eba0ac', peach: '#fab387', yellow: '#f9e2af', green: '#a6e3a1', teal: '#94e2d5', sky: '#89dceb', sapphire: '#74c7ec', blue: '#89b4fa', lavender: '#b4befe' }
Object.entries(ACC).forEach(([n, col], i) => {
  const row = i < 5 ? 0 : i < 9 ? 1 : 2, k = i - [0, 5, 9][row]
  const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', col)
  b.style.left = 3.3 + k * 16 + (row === 1 ? 8 : 0) + 'cqw'; b.style.top = 7.3 + row * 13.8 + 'cqw'
  b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', 'false')
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5.5A1.5 1.5 0 0 1 3.5 4h5l2.2 2.5h9.8A1.5 1.5 0 0 1 22 8v10.500a1.500 1.500 0 0 1-1.500 1.500h-17A1.500 1.500 0 0 1 2 18.500z" fill="#4B2A4A"/></svg>'
  b.addEventListener('click', () => { $$('#comb button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#comb-note').textContent = `This folder is ${n} now.` })
  $('#comb').append(b)
})

/* 6. soup: 64-byte tapes, paired at random, run, split back */
scenes.soup = (() => {
  const c = $('#soup canvas'), g = c.getContext('2d'), N = 40, L = 64, M = new Uint8Array(N * L), hot = new Float32Array(N * L), A = new Uint8Array(128)
  const OPS = '<>{}-+.,[]', IS = new Uint8Array(256); [...OPS].forEach(o => { IS[o.charCodeAt(0)] = 1 })
  let runs = 0, acc = 0
  function pair() {
    const a = Math.random() * N | 0; let b = Math.random() * (N - 1) | 0; if (b >= a) b++
    A.set(M.subarray(a * L, a * L + L)); A.set(M.subarray(b * L, b * L + L), 64)
    let ip = 0, h0 = 0, h1 = 0
    for (let s = 0; s < 8192 && ip < 128; s++, ip++) {
      switch (A[ip]) {
        case 60: h0 = h0 + 127 & 127; break; case 62: h0 = h0 + 1 & 127; break
        case 123: h1 = h1 + 127 & 127; break; case 125: h1 = h1 + 1 & 127; break
        case 45: A[h0]--; break; case 43: A[h0]++; break
        case 46: A[h1] = A[h0]; break; case 44: A[h0] = A[h1]; break
        case 91: if (!A[h0]) { let n = 1; while (n && ++ip < 128) n += A[ip] === 91 ? 1 : A[ip] === 93 ? -1 : 0; if (n) ip = 999 } break
        case 93: if (A[h0]) { let n = 1; while (n && --ip >= 0) n += A[ip] === 93 ? 1 : A[ip] === 91 ? -1 : 0; if (n) ip = 999 } break
      }
    }
    for (const [t, o] of [[a, 0], [b, 64]]) for (let i = 0; i < L; i++) { const k = t * L + i; if (M[k] !== A[o + i]) { M[k] = A[o + i]; hot[k] = 1 } }
    runs++
  }
  function draw() {
    const w = c.width / L, h = c.height / N
    g.fillStyle = '#1F2A1C'; g.fillRect(0, 0, c.width, c.height)
    g.font = `700 ${Math.min(h * 1.25, w * 1.9)}px Plex,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let k = 0; k < N * L; k++) {
      const x = (k % L) * w, y = (k / L | 0) * h, v = M[k]
      if (hot[k] > .03) { g.fillStyle = `rgba(246,178,60,${hot[k] * .85})`; g.fillRect(x, y, w, h); hot[k] *= .955 }
      if (IS[v]) { g.fillStyle = hot[k] > .5 ? '#1F2A1C' : '#DDE3D0'; g.fillText(String.fromCharCode(v), x + w / 2, y + h / 2) }
      else if (v) { g.fillStyle = `hsl(95 ${16 + v / 12}% ${30 + v / 7}%)`; g.fillRect(x + w * .36, y + h * .4, w * .28, h * .2) }
    }
    $('#soup-o').textContent = runs.toLocaleString('en') + ' runs so far.'
  }
  return {
    init() { crypto.getRandomValues(M) }, size() { fit(c); draw() },
    still() { for (let i = 0; i < 300; i++) pair(); hot.fill(0); draw() },
    frame(dt) { acc += dt * 50; while (acc > 1) { acc--; pair(); if (Math.random() < .03) { const k = Math.random() * N * L | 0; M[k] = Math.random() * 256; hot[k] = 1 } } draw() },
  }
})()

/* 7. Minimal: Gauci et al. (2014), e-puck geometry, constants from configs/gauci_baseline.toml */
scenes.minimal = (() => {
  const c = $('#minimal canvas'), g = c.getContext('2d'), n = 20, rad = .037, axle = .051, vmax = .128, K = [-.7, -1, 1, -1], DT = .1
  let P = [], d = 1, scale = 1, cx = 0, cy = 0
  const scatter = () => { P = Array.from({ length: n }, () => { const r = .72 * Math.sqrt(Math.random()), a = Math.random() * 7; return { x: r * Math.cos(a), y: r * Math.sin(a), h: Math.random() * 7 } }) }
  const sees = p => { const ux = Math.cos(p.h), uy = Math.sin(p.h); for (const q of P) { if (q === p) continue; const x = q.x - p.x, y = q.y - p.y; if (x * ux + y * uy > 0 && Math.abs(x * uy - y * ux) < rad) return 1 } return 0 }
  function sim() {
    const S = P.map(sees)
    P.forEach((p, i) => { const l = K[S[i] * 2] * vmax, r = K[S[i] * 2 + 1] * vmax; p.s = S[i]; p.h += (r - l) / axle * DT; p.x += (l + r) / 2 * Math.cos(p.h) * DT; p.y += (l + r) / 2 * Math.sin(p.h) * DT })
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = P[i], b = P[j], x = b.x - a.x, y = b.y - a.y, m = Math.hypot(x, y) || 1e-6, o = (2 * rad - m) / 2; if (o > 0) { a.x -= x / m * o; a.y -= y / m * o; b.x += x / m * o; b.y += y / m * o } }
  }
  function draw() {
    const mx = P.reduce((s, p) => s + p.x, 0) / n, my = P.reduce((s, p) => s + p.y, 0) / n; cx += (mx - cx) * .04; cy += (my - cy) * .04
    scale = Math.min(c.width, c.height) / 1.9
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.save(); g.translate(c.width / 2, c.height / 2)
    for (const p of P) { const x = (p.x - cx) * scale, y = (p.y - cy) * scale, r = rad * scale; g.fillStyle = '#111'; g.beginPath(); g.arc(x, y, r * .94, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * .2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(p.h) * r * .9, y + Math.sin(p.h) * r * .9); g.stroke() }
    g.restore()
  }
  const me = {
    init() { scatter(); $('#scatter').addEventListener('click', () => { scatter(); if (still.matches) me.still() }) },
    size() { d = fit(c); draw() },
    still() { for (let i = 0; i < 6000; i++) sim(); cx = P.reduce((s, p) => s + p.x, 0) / n; cy = P.reduce((s, p) => s + p.y, 0) / n; draw() },
    frame(dt) { for (let k = Math.round(dt * 300); k > 0; k--) sim(); draw() },
  }
  return me
})()

/* 8. tuffClaude: the real frames, from opencode-style/hooks/spinners.ts (45 ms each) */
scenes.tuff = (() => {
  const at = (l, i) => l[((i % l.length) + l.length) % l.length]
  const ORBIT = [...'⣾⣽⣻⢿⡿⣟⣯⣷'], BARS = [...'▁▂▃▄▅▆▇█'], TW = [...'⋆✧✦✧'], BR = [...'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏']
  const S = {
    orbit: ['a dot circling a braille cell', f => at(ORBIT, f >> 1)],
    wave: ['a bar graph rolling like a wave', f => Array.from({ length: 8 }, (_, i) => BARS[Math.round((.5 + .5 * Math.sin((f - i * 2.2) / 3)) * 7)]).join('')],
    bounce: ['a ball bouncing along a track', f => { const s = (f >> 1) % 16, b = s < 9 ? s : 16 - s, t = s < 9 ? -1 : 1; return Array.from({ length: 9 }, (_, i) => i === b ? '●' : i === b + t ? '•' : '·').join('') }],
    pulse: ['a dot breathing in and out', () => '●', f => .2 + .8 * (.5 - .5 * Math.cos(2 * Math.PI * f / 28))],
    shimmer: ['a light sweeping across the word', f => at(TW, f >> 2)],
  }
  const box = $('#spin'), rows = Object.entries(S).map(([n, [d, fn, op]]) => { const t = document.createElement('dt'), e = document.createElement('dd'); e.innerHTML = `<b>${n}</b>${d}`; t.setAttribute('aria-hidden', 'true'); box.append(t, e); return [t, fn, op] })
  const show = f => rows.forEach(([t, fn, op]) => { const s = fn(f); if (t.textContent !== s) t.textContent = s; if (op) t.style.opacity = op(f) })
  let T = 0; show(10)
  return { frame(dt) { T += dt; show(Math.floor(T / .045)) } }
})()

/* 9. CHIP-8: the standard hex font, drawn with XOR like the machine does */
scenes.chip8 = (() => {
  const c = $('#chip8 canvas'), g = c.getContext('2d'), F = 'F0909090F02060202070F010F080F0F010F010F09090F01010F080F010F0F080F090F0F010204040F090F090F0F090F010F0F090F09090E090E090E0F0808080F0E0909090E0F080F080F0F080F08080'
  const B = Array.from({ length: 80 }, (_, i) => parseInt(F.substr(i * 2, 2), 16)), px = new Uint8Array(2048)
  let acc = 0; const Q = Array.from({ length: 7 }, (_, i) => ({ n: (i * 5 + 12) & 15, x: 4 + i * 8, y: (i * 11) % 26, u: i % 2 ? 1 : -1, v: i % 3 ? 1 : -1 }))
  function draw() {
    px.fill(0)
    for (const q of Q) for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) if (B[q.n * 5 + y] >> (7 - x) & 1) px[(q.y + y) * 64 + q.x + x] ^= 1
    g.fillStyle = '#06231A'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#9BF0B5'; px.forEach((p, i) => p && g.fillRect(i & 63, i >> 6, 1, 1))
  }
  return {
    init: draw,
    frame(dt) { if ((acc += dt) < .07) return; acc = 0; for (const q of Q) { q.x += q.u; q.y += q.v; let hit = 0; if (q.x <= 0 || q.x >= 60) { q.u *= -1; hit = 1 } if (q.y <= 0 || q.y >= 27) { q.v *= -1; hit = 1 } if (hit) q.n = q.n + 1 & 15 } draw() },
  }
})()

/* endpaper: the book's small cast */
{
  const bug = '<g transform="translate(26 26)"><circle r="17" fill="#1B1712"/><path d="M0 0L17 0A17 17 0 0 1 8.500 14.700ZM0 0L0 17A17 17 0 0 1-12 12ZM0 0L-17 0A17 17 0 0 1-12-12Z" fill="#F7E3A0"/></g>'
  const px2 = (k, x, y) => `<g transform="translate(${x} ${y}) scale(4.600)">${pixels(CREW[k][1], '#1B1712').replace(/<\/?svg[^>]*>/g, '')}</g>`
  const flame = '<g transform="translate(74 60)" fill="#1B1712"><path d="M12 0h6v6h6v6h6v18h-6v6H6v-6H0V18h6v-6h6z"/><path d="M12 24h6v12h-6z" fill="#F2C230"/></g>'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><g opacity=".2">${bug}${px2(0, 72, 8)}${flame}${px2(1, 10, 70)}</g></svg>`
  const e = $('.endpaper'); e.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`; e.style.backgroundSize = '24cqw'
  e.style.backgroundSize = '17%'
}

/* ---------- start ---------- */
const first = location.hash.length > 1 && document.getElementById(location.hash.slice(1))
if (first && all.includes(first)) cur = all.indexOf(first)
addEventListener('resize', layout)
still.addEventListener('change', () => go(cur, true))
layout()
document.fonts.ready.then(() => Object.values(scenes).forEach(s => s.ready && s.size && s.size()))
})()
