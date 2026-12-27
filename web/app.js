// Everything on this page is decided and drawn by systole.wasm, which is the same Blood code as the
// terminal app. This file only carries bytes: network and input in, markup and canvas strokes out.
const $ = id => document.getElementById(id)
const packer = new TextEncoder(), reader = new TextDecoder()
const wasm = (await WebAssembly.instantiateStreaming(fetch('/systole.wasm'))).instance.exports
wasm.__wasm_call_ctors?.()

// Buffers are kept by name and only replaced when they are too small.
const pool = new Map()
function room(name, size) {
  let r = pool.get(name)
  if (!r || r.size < size) {
    if (r) wasm.blood_free(r.at, r.size)
    size = Math.ceil(size * 1.5) + 64 & ~15
    r = { at: wasm.blood_alloc(size, 16) >>> 0, size }
    if (!r.at) throw Error('out of memory')
    pool.set(name, r)
  }
  return r
}
function put(name, bytes) {
  const r = room(name, bytes.byteLength)
  new Uint8Array(wasm.memory.buffer, r.at, bytes.byteLength).set(new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength))
  return [r.at, bytes.byteLength / (bytes.BYTES_PER_ELEMENT ?? 1)]
}
const f32 = (name, n) => { const r = room(name, n * 4); return [r.at, n] }
const view32 = ([at, n]) => new Float32Array(wasm.memory.buffer, at, n)
// Zero means the answer did not fit, so ask again with more room.
function text(call, ...args) {
  for (let size = 1 << 18; size <= 1 << 25; size *= 4) {
    const r = room('text', size), n = wasm[call](...args.flat(), r.at, r.size) >>> 0
    if (n) return reader.decode(new Uint8Array(wasm.memory.buffer, r.at, n))
  }
  return ''
}
const none = new Uint8Array(0)
let ui = null, uiBytes = none, scene = none, beat = none, range = none, vitals = null
const setUi = t => { ui = JSON.parse(t); uiBytes = packer.encode(t) }
const save = () => { try { localStorage.systole = JSON.stringify({ ...ui, query: '', open: '', slots: [] }) } catch {} }

function act(what) {
  if (!ui) return
  const { ui: next, post } = JSON.parse(text('web_step', put('ui', uiBytes), put('what', packer.encode(what))))
  setUi(JSON.stringify(next))
  if (post) send(post)
  if (/^(theme|view|sort|window|zoom)/.test(what)) save()
  if (/^view/.test(what)) $('query').value = ''
  dirty = moved = true
}
async function send(order) {
  try {
    const r = await fetch('/act', { method: 'POST', headers: { 'x-systole': '1' }, body: JSON.stringify(order) })
    toast((await r.json()).said)
  } catch { toast('The request did not arrive') }
  lastScene = 0
  dirty = true
}
let fading
function toast(t) { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(fading); fading = setTimeout(() => $('toast').className = '', 3500) }

// Changes only what differs, so scrolling, focus and pointer presses survive updates.
function morph(from, to) {
  const a = from.childNodes, b = [...to.childNodes]
  b.forEach((n, i) => {
    const o = a[i]
    if (!o) return from.append(n)
    if (o.nodeName !== n.nodeName) return o.replaceWith(n)
    if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return }
    for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name)
    for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value)
    morph(o, n)
  })
  while (a.length > b.length) a[a.length - 1].remove()
}
const shown = {}
const clock = t => new Date(+t).toLocaleTimeString([], { hour12: false })
function render() {
  const parts = Object.fromEntries(text('web_view', put('ui', uiBytes), put('scene', scene), put('beat', beat), put('range', range)).split('\x1e').filter(Boolean).map(p => p.split('\x1f')))
  if (!parts['@ui']) return
  setUi(parts['@ui'])
  for (const id in parts) {
    if (id[0] === '@' || shown[id] === parts[id]) continue
    shown[id] = parts[id]
    const t = document.createElement('template')
    t.innerHTML = parts[id].replace(/(<time data-t='(\d+)'>)/g, (_, tag, ms) => tag + clock(ms))
    morph($(id), t.content)
  }
  if (shown.theme !== parts['@theme']) $('theme').textContent = shown.theme = parts['@theme']
  goal = f32('goal', 140)
  wasm.web_model(...put('ui', uiBytes), ...put('scene', scene), ...put('beat', beat), ...goal)
  load(parts['@scene'], parts['@range'])
}

let sceneUrl = '', rangeUrl = '', lastScene = 0, asking = 0
async function load(url, sum) {
  if (sum !== rangeUrl) {
    rangeUrl = sum
    range = none
    if (sum) fetch(sum).then(r => r.ok ? r.arrayBuffer() : none).then(b => { if (rangeUrl === sum) { range = new Uint8Array(b); dirty = true } }).catch(() => {})
  }
  const now = performance.now()
  if (url === sceneUrl && (ui.at || now - lastScene < 950)) return
  sceneUrl = url
  lastScene = now
  const turn = ++asking
  try {
    const r = await fetch(url)
    if (r.status === 401) return location.reload()
    const b = await r.arrayBuffer()
    // A slow answer to an older question must not replace a newer one.
    if (turn === asking && r.ok) { scene = new Uint8Array(b); dirty = true }
  } catch {}
}

function connect() {
  const live = new EventSource('/live')
  live.addEventListener('hello', e => {
    let saved = ''
    try { saved = localStorage.systole ?? '' } catch {}
    if (ui) saved = JSON.stringify(ui)
    const { at, open, from, to, follow } = ui ?? {}
    setUi(text('web_begin', put('hello', packer.encode(e.data)), put('saved', packer.encode(saved))))
    if (at !== undefined) setUi(JSON.stringify({ ...ui, at, open, from, to, follow }))
    size()
  })
  live.addEventListener('beat', e => {
    beat = packer.encode(e.data)
    const b = JSON.parse(e.data)
    vitals = b.frame.vitals
    gpu = b.frame.gpus.length > 0
    act(`beat:${b.t}:${b.first}`)
    if (rows.length && loadedTo >= b.t - 5000) {
      const more = new Float32Array(rows.length + 11)
      more.set(rows)
      more.set([(b.t - base) / 1000, ...vitals, ...vitals], rows.length)
      rows = more
      loadedTo = b.t
    }
  })
  live.onerror = () => {
    act('lost')
    if (live.readyState === 2) { live.close(); fetch('/scene').then(r => r.status === 401 && location.reload()).catch(() => {}); setTimeout(connect, 2000) }
  }
}

// The history on hand covers more than the window, so panning has something to show at once.
let rows = new Float32Array(0), base = 0, loadedFrom = 0, loadedTo = 0, loadedSpan = 0, loadedAt = 0, loading = false
async function history() {
  if (loading || !ui?.now) return
  const span = ui.to - ui.from, wide = Math.min(1000, Math.max(200, chart.clientWidth / 1.6)), age = performance.now() - loadedAt
  const covered = loadedSpan && ui.from >= loadedFrom - 1 && (ui.to <= loadedTo + 1000 || ui.follow) && span < loadedSpan * 1.25 && span > loadedSpan / 1.25
  if (covered && !(ui.follow && age > Math.max(4000, span / wide * 6))) return
  loading = true
  const from = Math.max(0, Math.round(ui.from - span / 2)), to = Math.round(ui.to + span / 2)
  try {
    const r = await fetch(`/history?from=${from}&to=${to}&points=${Math.round(wide * 2)}`)
    if (r.ok) {
      rows = new Float32Array(await r.arrayBuffer())
      base = from; loadedFrom = from; loadedSpan = span; loadedTo = Math.min(to, ui.now); moved = true
    }
  } catch {}
  loadedAt = performance.now()
  loading = false
}

// Canvas strokes, as laid out in body.blood.
const inks = new Map()
function ink(c, a) {
  const k = c * 256 + Math.round(a * 255)
  let s = inks.get(k)
  if (!s) { if (inks.size > 4000) inks.clear(); inks.set(k, s = `rgba(${c >> 16},${c >> 8 & 255},${c & 255},${a.toFixed(3)})`) }
  return s
}
function paint(g, v, words) {
  const clear = c => ink(c, 0)
  for (let i = 0; i < v.length;) switch (v[i++]) {
    case 1: g.beginPath(); break
    case 2: g.moveTo(v[i++], v[i++]); break
    case 3: g.lineTo(v[i++], v[i++]); break
    case 4: g.bezierCurveTo(v[i++], v[i++], v[i++], v[i++], v[i++], v[i++]); break
    case 5: g.closePath(); break
    case 6: g.strokeStyle = ink(v[i++], v[i++]); g.lineWidth = v[i++]; g.stroke(); break
    case 7: g.fillStyle = ink(v[i++], v[i++]); g.fill(); break
    case 8: { const x = v[i++], y = v[i++], r = Math.max(0, v[i++]); g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); break }
    case 9: {
      const x = v[i++], y = v[i++], s = v[i++]
      g.fillStyle = ink(v[i++], 1)
      g.textAlign = ['left', 'center', 'right'][v[i++]]
      g.font = `${v[i++] ? 600 : 400} ${s}px ${face}`
      g.fillText(words[v[i++]], x, y)
      break
    }
    case 10: g.save(); g.clip(); break
    case 11: g.restore(); break
    case 12: {
      const x = v[i++], y = v[i++], r = v[i++], c = v[i++], a = v[i++], f = g.createRadialGradient(x, y, 0, x, y, r)
      f.addColorStop(0, ink(c, a)); f.addColorStop(.45, ink(c, a * .38)); f.addColorStop(1, clear(c))
      g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2)
      break
    }
    case 14: { const x = v[i++], y = v[i++], r = v[i++], from = v[i++], to = v[i++]; g.moveTo(x + r * Math.cos(from), y + r * Math.sin(from)); g.arc(x, y, r, from, to); break }
    case 16: { const c = v[i++], y0 = v[i++], a0 = v[i++], y1 = v[i++], a1 = v[i++], f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, ink(c, a0)); f.addColorStop(1, ink(c, a1)); g.fillStyle = f; g.fill(); break }
    default: throw Error('unknown stroke')
  }
}
const face = getComputedStyle(document.body).fontFamily
const map = $('map'), chart = $('chart')
function fit(c) {
  const d = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d)
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  const g = c.getContext('2d')
  g.setTransform(d, 0, 0, d, 0, 0)
  g.clearRect(0, 0, w, h)
  g.lineJoin = g.lineCap = c === map ? 'round' : 'butt'
  if (c === chart) g.lineJoin = 'round'
  return g
}
function size() { act(`size:${map.clientWidth}:${map.clientHeight}`) }

let dirty = false, moved = false, goal = null, hover = 0, last = 0, seen = true, gpu = true
let from = 0, to = 0, cursor = -1, drag = null
const calm = matchMedia('(prefers-reduced-motion: reduce)')
f32('now', 140); f32('phase', 32)
view32([pool.get('now').at, 140]).fill(0); view32([pool.get('phase').at, 32]).fill(0)
function drawBody(dt, t) {
  const now = [pool.get('now').at, 140], phase = [pool.get('phase').at, 32]
  wasm.web_ease(...now, ...goal, ...phase, dt)
  const out = f32('strokes', 60000), n = wasm.web_body(...now, ...phase, map.clientWidth, map.clientHeight, ui.theme, hover, calm.matches ? 0 : t, ...out) >>> 0
  paint(fit(map), view32([out[0], n]), [])
}
function drawChart() {
  const w = chart.clientWidth, h = chart.clientHeight
  const look = new Float64Array([from, to, drag?.on ? -1 : cursor, drag?.on ? drag.a : -1, drag?.on ? drag.b : -1, ui.at, ui.sel_a, ui.sel_b])
  const out = f32('lines', 120000), words = room('words', 8192)
  const n = wasm.web_chart(...put('rows', rows), base, ...put('look', look), w, h, ui.theme, -new Date().getTimezoneOffset(), gpu ? 1 : 0, ...out, words.at, words.size) >>> 0
  if (!n) return
  const all = new Uint8Array(wasm.memory.buffer, words.at, words.size)
  paint(fit(chart), view32([out[0], n]), reader.decode(all.slice(0, all.indexOf(0))).split('\n'))
}
function tick(ms) {
  requestAnimationFrame(tick)
  if (!ui) return
  const dt = Math.min(.1, (ms - last) / 1000)
  if (dirty) { dirty = false; render() }
  if (goal && seen && (!calm.matches || ms - last > 900 || moved)) drawBody(calm.matches ? 1 : dt, ms / 1000)
  else if (calm.matches && !moved) return
  last = ms
  history()
  // The window glides to where it should be.
  const k = !from || calm.matches ? 1 : 1 - Math.exp(-dt * 14), span = ui.to - ui.from
  if (Math.abs(from - ui.from) + Math.abs(to - ui.to) > span / 4000) { from += (ui.from - from) * k; to += (ui.to - to) * k; moved = true }
  if (moved && to > from) { moved = false; drawChart() }
}

// A press belongs to what was under it when it began, even if the list moves before it ends.
let pressed = null
addEventListener('pointerdown', e => {
  const b = e.target.closest?.('[data-do]')
  pressed = b && [b, b.dataset.do]
  if (!e.target.closest?.('#pick')) $('pick').open = false
}, true)
addEventListener('click', e => {
  const b = e.target.closest('[data-do]')
  if (!b) return
  const what = pressed?.[0] === b ? pressed[1] : b.dataset.do
  pressed = null
  act(what)
  if (/^(open|show|view:2)/.test(what) && innerWidth <= 1080 && ui.open) $('side').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
})
$('query').addEventListener('input', e => act('query:' + e.target.value))
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.target.id === 'query') { if (e.key === 'Escape') { e.target.value = ''; e.target.blur(); act('query:') } return }
  if (e.key === '/') { e.preventDefault(); return $('query').focus() }
  if (e.key === ' ' && e.target !== document.body && e.target !== chart) return
  if (e.key === 'Escape' && $('pick').open) return $('pick').open = false
  if (['Escape', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) { if (e.key !== 'Escape') e.preventDefault(); act('key:' + e.key) }
})
const spot = e => { const r = map.getBoundingClientRect(); return goal ? wasm.web_hit(pool.get('now').at, 140, r.width, r.height, e.clientX - r.left, e.clientY - r.top) >>> 0 : 0 }
map.addEventListener('pointermove', e => { hover = spot(e); map.style.cursor = hover ? 'pointer' : '' })
map.addEventListener('pointerleave', () => hover = 0)
map.addEventListener('click', e => { const i = spot(e); if (i) act('open:' + text('web_target', put('ui', uiBytes), i)) })

const across = e => { const r = chart.getBoundingClientRect(); return (e.clientX - r.left) / r.width }
chart.addEventListener('pointerdown', e => {
  if (e.button > 1) return
  chart.setPointerCapture(e.pointerId)
  drag = { a: across(e), b: across(e), x: e.clientX, on: false, pan: e.shiftKey || e.button === 1 }
})
chart.addEventListener('pointermove', e => {
  cursor = across(e)
  if (drag) {
    if (drag.pan) { act(`pan:${drag.b - cursor}`); drag.b = cursor; drag.went = true }
    else { drag.b = cursor; drag.on ||= Math.abs(e.clientX - drag.x) > 5 }
  }
  moved = true
})
chart.addEventListener('pointerup', () => {
  const d = drag
  drag = null
  if (!d || d.went) return
  act(d.on ? `select:${d.a}:${d.b}` : `pick:${d.a}`)
})
chart.addEventListener('pointercancel', () => { drag = null; moved = true })
chart.addEventListener('pointerleave', () => { if (!drag) cursor = -1; moved = true })
// Someone scrolling down the page is not trying to zoom just because the timeline passed by.
let scrolled = 0
addEventListener('wheel', e => { if (e.target !== chart) scrolled = e.timeStamp }, { passive: true })
chart.addEventListener('wheel', e => {
  if (e.timeStamp - scrolled < 350) { scrolled = e.timeStamp; return }
  e.preventDefault()
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) act(`pan:${e.deltaX / chart.clientWidth}`)
  else act(`zoom:${Math.exp(e.deltaY * (e.deltaMode ? .05 : .0018))}:${across(e)}`)
}, { passive: false })
new ResizeObserver(() => { size(); moved = true }).observe(map)
new ResizeObserver(() => moved = true).observe(chart)
new IntersectionObserver(e => seen = e[0].isIntersecting).observe(map)
connect()
requestAnimationFrame(tick)
