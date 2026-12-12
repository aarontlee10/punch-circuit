import './style.css'
import * as THREE from 'three'
import { palette } from './models.js'
import { showroom, stadium } from './world.js'
import { Race, finish } from './race.js'
import { icon, drawLogo, tone, toggleAudio } from './ui.js'

const $ = (id) => document.getElementById(id)
const game = $('game')
function createRenderer() {
  try {
    return new THREE.WebGLRenderer({
      canvas: $('world'),
      antialias: true,
      powerPreference: 'high-performance',
    })
  } catch (error) {
    game.innerHTML =
      '<div id="shade"><section id="panel"><h2>Punch Circuit</h2><p id="info">Enable hardware acceleration or open the game in a browser that supports WebGL 2.</p></section></div>'
    throw error
  }
}
const renderer = createRenderer()
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7))
function read(key) {
  try {
    return Number(localStorage.getItem('pc-' + key)) || 0
  } catch {
    return 0
  }
}
function write(key, value) {
  try {
    localStorage.setItem('pc-' + key, value)
  } catch {}
}
let selected = Math.abs(Math.floor(read('skin'))) % palette.length
let best = read('best')
let race,
  stadiumView,
  countdown,
  noticeTime = 0,
  finishTime = 0,
  previous = 'menu'
let state = 'menu',
  time = 1,
  lastFrame = performance.now(),
  accumulator = 0
const lobby = showroom(selected)
const pointer = new THREE.Vector3()
const keys = new Set()
const analog = { x: 0, s: 0 }
let jump = false,
  dive = false
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n < 11 ? n : 0] || 'th')
function format(seconds) {
  const centiseconds = Math.round(seconds * 100)
  const minutes = Math.floor(centiseconds / 6000)
  return minutes + ':' + ((centiseconds % 6000) / 100).toFixed(2).padStart(5, '0')
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false)
  const aspect = innerWidth / innerHeight
  lobby.resize(aspect)
  stadiumView?.resize(aspect)
}
window.addEventListener('resize', resize)
resize()
for (const name of ['sound', 'fullscreen', 'pause', 'close', 'prev', 'next'])
  $(name).innerHTML = icon(name)
$('help').insertAdjacentHTML('afterbegin', icon('help'))
$('finishIcon').innerHTML = icon('flag')
$('racer').textContent = palette[selected][0]
await document.fonts.load('100px "Lilita One"')
drawLogo()

function select(change) {
  selected = (selected + change + palette.length) % palette.length
  lobby.pick(selected)
  $('racer').textContent = palette[selected][0]
  write('skin', selected)
  tone('tap')
}
$('prev').onclick = () => select(-1)
$('next').onclick = () => select(1)
$('sound').onclick = () => {
  const enabled = toggleAudio()
  $('sound').innerHTML = icon(enabled ? 'sound' : 'muted')
  $('sound').title = enabled ? 'Mute sound' : 'Enable sound'
  $('sound').setAttribute('aria-label', $('sound').title)
}
$('fullscreen').hidden = !document.fullscreenEnabled
$('fullscreen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement
  $('fullscreen').innerHTML = icon(full ? 'restore' : 'fullscreen')
  $('fullscreen').title = full ? 'Exit full screen' : 'Full screen'
  $('fullscreen').setAttribute('aria-label', $('fullscreen').title)
})
function resetInput() {
  keys.clear()
  jump = dive = false
  analog.x = analog.s = 0
  $('stick').firstElementChild.style.transform = ''
}
function changeState(next) {
  state = next
  const inMenu = next === 'menu' || next === 'help'
  game.dataset.state = inMenu ? 'menu' : next
  $('menu').hidden = !inMenu
  $('hud').hidden = inMenu || next === 'result'
  $('pause').hidden = !['countdown', 'race'].includes(next)
  $('shade').hidden = !['help', 'pause', 'result'].includes(next)
  $('tools').inert = !$('shade').hidden
  $('menu').inert = !$('shade').hidden
  $('hud').inert = !$('shade').hidden
  if (next !== 'race') resetInput()
  if ($('shade').hidden) document.activeElement.blur()
}
function dialog(title, body, action, label, secondary = '') {
  $('heading').textContent = title
  $('info').innerHTML = body
  $('action').textContent = label
  $('action').onclick = action
  $('secondary').hidden = !secondary
  $('secondary').textContent = secondary
  $('secondary').onclick = start
  $('close').hidden = state === 'result'
  $('quit').hidden = state === 'help'
  $('action').focus({ preventScroll: true })
}
function help() {
  tone('tap')
  changeState('help')
  const touch = getComputedStyle($('touch')).display !== 'none'
  dialog(
    'How to play',
    `
    <p>Beat 12 rivals to the finish line.</p>
    <div class="row">Move <kbd>${touch ? 'Left stick' : 'WASD / Arrows'}</kbd></div>
    <div class="row">Jump <kbd>${touch ? 'Jump' : 'Space'}</kbd></div>
    <div class="row">Dive <kbd>${touch ? 'Dive' : 'Shift'}</kbd></div>
    <div class="row">Pause <kbd>${touch ? 'Ⅱ' : 'Esc'}</kbd></div>
    <p class="tip">Jump over the spinning bars and dive in midair to clear a gap. Mint arrows boost your speed. Falling sends you back to the last checkpoint.</p>`,
    start,
    'Play',
  )
}
function pause() {
  if (state !== 'race' && state !== 'countdown') return
  previous = state
  changeState('pause')
  dialog('Paused', '', resume, 'Resume', 'Restart')
}
function resume() {
  tone('tap')
  changeState(state === 'help' ? 'menu' : previous)
}
function result() {
  changeState('result')
  const place = race.rank,
    falls = race.racers[0].falls
  const record = !best || race.time < best
  if (record) {
    best = race.time
    write('best', best)
  }
  dialog(
    place === 1 ? 'You win!' : ordinal(place) + ' place',
    `
    <p>${record ? 'New best time!' : 'Race time'}</p><strong>${format(race.time)}</strong>
    <p>Best ${format(best)} &nbsp; · &nbsp; ${falls} ${falls === 1 ? 'fall' : 'falls'}</p>`,
    start,
    'Race again',
  )
}
function report(event) {
  tone(event)
  const notices = {
    boost: 'Boost!',
    respawn: 'Back on track!',
    checkpoint: 'Checkpoint!',
    hit: 'Ouch!',
  }
  if (notices[event]) {
    $('notice').textContent = notices[event]
    noticeTime = 1
  }
  if (event === 'finish') {
    finishTime = 1.25
    $('notice').textContent = ''
    $('callout').textContent = ordinal(race.rank)
    changeState('finish')
  }
}
function start() {
  changeState('countdown')
  race = new Race(selected, report)
  stadiumView ??= stadium()
  stadiumView.start(race.racers)
  stadiumView.resize(innerWidth / innerHeight)
  countdown = 3
  accumulator = 0
  $('callout').textContent = '3'
  $('notice').textContent = ''
  $('keys').hidden = false
  tone('countdown')
  stadiumView.update(race, 0, time)
  updateHud()
}
function updateHud() {
  const hero = race.racers[0]
  pointer.set(hero.x, hero.y + 2.49, -hero.s).project(stadiumView.camera)
  $('pointer').style.left = (pointer.x + 1) * 50 + '%'
  $('pointer').style.top = (1 - pointer.y) * 50 + '%'
  const rank = ordinal(race.rank)
  if ($('rank').dataset.rank !== rank) {
    $('rank').innerHTML = rank + ' <small>/ 13</small>'
    $('rank').dataset.rank = rank
  }
  $('clock').textContent = format(race.time)
  $('meter').firstElementChild.style.width =
    Math.max(0, Math.min(100, (race.racers[0].s / finish) * 100)) + '%'
  $('keys').hidden = race.time > 5.5
}
$('play').onclick = start
$('help').onclick = help
$('pause').onclick = pause
$('close').onclick = resume
$('quit').onclick = () => {
  tone('tap')
  changeState('menu')
}
window.addEventListener('blur', () => {
  resetInput()
  pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('keydown', (e) => {
  const key = e.code
  if (key === 'Escape' && !e.repeat) {
    if (state === 'pause' || state === 'help') resume()
    else pause()
    return
  }
  if (state === 'menu') {
    if (e.repeat) return
    if (key === 'ArrowLeft' || key === 'ArrowRight') select(key === 'ArrowLeft' ? -1 : 1)
    if ((key === 'Enter' || key === 'Space') && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault()
      start()
    }
    return
  }
  if (state !== 'race' && state !== 'countdown') return
  if (key.startsWith('Arrow') || key === 'Space') e.preventDefault()
  keys.add(key)
  if (e.repeat) return
  if (key === 'Space') jump = true
  if (key === 'ShiftLeft' || key === 'ShiftRight') dive = true
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
const stick = $('stick')
function steer(e) {
  if (!stick.hasPointerCapture(e.pointerId)) return
  const rect = stick.getBoundingClientRect()
  const x = e.clientX - rect.left - rect.width / 2,
    y = e.clientY - rect.top - rect.height / 2
  const length = Math.max(38, Math.hypot(x, y))
  analog.x = x / length
  analog.s = -y / length
  stick.firstElementChild.style.transform = `translate(${analog.x * 34}px,${-analog.s * 34}px)`
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  steer(e)
}
stick.onpointermove = steer
stick.onlostpointercapture = () => {
  analog.x = analog.s = 0
  stick.firstElementChild.style.transform = ''
}
$('jump').onpointerdown = () => {
  jump = true
}
$('dive').onpointerdown = () => {
  dive = true
}
const key = (a, b) => Number(keys.has(a) || keys.has(b))
function simulate(dt) {
  if (state === 'countdown') {
    const prev = Math.ceil(countdown)
    countdown -= dt
    if (countdown <= 0) {
      tone('go')
      changeState('race')
      $('callout').textContent = 'GO!'
    } else if (Math.ceil(countdown) !== prev) {
      tone('countdown')
      $('callout').textContent = Math.ceil(countdown)
    }
  } else if (state === 'race') {
    accumulator += dt
    while (accumulator >= 1 / 120 && state === 'race') {
      race.tick(1 / 120, {
        x: analog.x + key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA'),
        s: analog.s + key('ArrowUp', 'KeyW') - key('ArrowDown', 'KeyS'),
        jump,
        dive,
      })
      jump = dive = false
      accumulator -= 1 / 120
    }
    if (state === 'race' && race.time > 0.68) $('callout').textContent = ''
    if ((noticeTime -= dt) < 0) $('notice').textContent = ''
  } else if (state === 'finish' && (finishTime -= dt) < 0) result()
}
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000)
  lastFrame = now
  if (state !== 'pause') time += dt
  const menu = state === 'menu' || state === 'help'
  const view = menu ? lobby : stadiumView
  if (menu) lobby.update(time, selected)
  else if (state !== 'pause') {
    simulate(dt)
    stadiumView.update(race, dt, time)
    updateHud()
  }
  renderer.render(view.scene, view.camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
