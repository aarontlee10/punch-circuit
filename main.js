import { phoneHost } from './host.js'
import { format, ordinal, standings, splitScreen } from './split.js'
import { Controller } from './controller.js'
import * as THREE from 'three'
import { palette } from './palette.js'
import { showroom, stadium } from './world.js'
import { Race } from './race.js'
import { finish, stageAt, stages, turn } from './course.js'
import { icon, drawLogo, tone, toggleAudio } from './ui.js'

export async function startGame() {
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
  let best = read('tower-best')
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
  const controller = new Controller()
  const keys = new Set()
  let padMode = false
  let padChoice = 0
  let canPoll = typeof navigator.getGamepads === 'function'
  const keyboardHints = $('keys').innerHTML
  $('pad-status').insertAdjacentHTML('afterbegin', icon('help'))

  const analog = { x: 0, s: 0 }
  let jump = false,
    dive = false
  const screens = splitScreen(renderer)
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false)
    const aspect = innerWidth / innerHeight
    screens.resize()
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

  function pick(skin) {
    if (selected === skin) return
    selected = skin
    lobby.pick(selected)
    $('racer').textContent = palette[selected][0]
    write('skin', selected)
  }
  function select(change) {
    if (room.seats.length) {
      room.cycle(0, change)
      room.refresh()
    } else pick((selected + change + palette.length) % palette.length)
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
    room.clearInputs()
    jump = dive = false
    analog.x = analog.s = 0
    $('stick').firstElementChild.style.transform = ''
  }
  function changeState(next) {
    state = next
    if (next === 'menu') room.unlock()
    const inMenu = next === 'menu' || next === 'help'
    game.dataset.state = inMenu ? 'menu' : next
    $('menu').hidden = !inMenu
    $('hud').hidden = inMenu || next === 'result'
    const multi = !inMenu && race?.playerCount > 1
    game.classList.toggle('multiplayer', multi)
    $('screens').hidden = !multi || $('hud').hidden
    $('pair').hidden = !inMenu
    $('pause').hidden = !['countdown', 'race'].includes(next)
    $('shade').hidden = !['help', 'pause', 'result'].includes(next)
    $('tools').inert = !$('shade').hidden
    $('menu').inert = !$('shade').hidden
    $('hud').inert = !$('shade').hidden
    if (next !== 'race') resetInput()
    if ($('shade').hidden) document.activeElement.blur()
    room.refresh()
    padChoice = 0
    highlightChoice()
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
    highlightChoice()
  }
  function instructions() {
    const touch = getComputedStyle($('touch')).display !== 'none'
    const controls = padMode
      ? ['Left stick / D-pad', 'A / ×', 'X / □ or B / ○', 'Start / Options']
      : touch
        ? ['Left stick', 'Jump', 'Dive', 'Ⅱ']
        : ['WASD / Arrows', 'Space', 'Shift', 'Esc']
    const labels = ['Move', 'Jump', 'Dive', 'Pause']
    const rows = labels.map(
      (label, i) => `<div class="row">${label}<kbd>${controls[i]}</kbd></div>`,
    )
    return `<p>Race up 16 turns solo against 12 bots or with friends using Play with phones.</p>
    ${rows.join('')}
    <p class="tip">Jump the bars and dive across gaps. If you fall, steer onto a lower track and keep climbing.</p>
    <p class="pad-tip">${
      padMode
        ? 'Use left and right to pick a racer, up and down to choose a menu option, and the bottom face button to confirm.'
        : 'To use a controller, pair it in Bluetooth settings, then press a button with the game open.'
    }</p>`
  }
  function help() {
    tone('tap')
    changeState('help')
    dialog('How to play', instructions(), start, 'Play')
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
    if (race.playerCount > 1) return dialog('Race results', standings(race), start, 'Race again')
    const place = race.rank,
      falls = race.racers[0].falls
    const record = !best || race.time < best
    if (record) {
      best = race.time
      write('tower-best', best)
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
  function report(event, index = 0) {
    tone(event)
    const notices = {
      boost: 'Boost!',
      fall: 'Steer to a lower track!',
      land: 'Back on track!',
      stage: stages[stageAt(race.racers[index].s)][0],
      hit: 'Ouch!',
    }
    if (race.playerCount > 1) {
      if (notices[event]) screens.notify(index, notices[event], race.time + 1)
      if (event === 'finish') room.refresh()
      if (race.finished < race.playerCount) return
    }
    if (notices[event]) {
      $('notice').textContent = notices[event]
      noticeTime = 1
    }
    if (event === 'finish') {
      finishTime = 1.25
      $('notice').textContent = ''
      $('callout').textContent = race.playerCount > 1 ? '' : ordinal(race.rank)
      changeState('finish')
    }
  }
  function start() {
    if ($('pairing').open) $('pairing').close()
    const skins = room.seats.length ? room.seats.map((seat) => seat.skin) : [selected]
    room.locked = true
    race = new Race(selected, report, skins)
    screens.reset(race)
    changeState('countdown')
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
    $('clock').textContent = format(race.time)
    if (race.playerCount > 1) return
    const hero = race.racers[0]
    pointer.set(hero.x, hero.y + 2.49, 0).project(stadiumView.camera)
    $('pointer').style.left = (pointer.x + 1) * 50 + '%'
    $('pointer').style.top = (1 - pointer.y) * 50 + '%'
    const stage = stageAt(hero.s)
    const level = Math.min(16, Math.floor(hero.s / turn) + 1)
    const label = level < 1 ? 'Return ramp' : stages[stage][0] + ' · ' + level + '/16'
    if ($('level').textContent !== label) $('level').textContent = label
    const rank = ordinal(race.rank)
    if ($('rank').dataset.rank !== rank) {
      $('rank').innerHTML = rank + ' <small>/ 13</small>'
      $('rank').dataset.rank = rank
    }
    $('meter').firstElementChild.style.width =
      Math.max(0, Math.min(100, (race.racers[0].s / finish) * 100)) + '%'
    $('keys').hidden = room.connected || race.time > 5.5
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
    if ($('pairing').open) return
    setPadMode(false)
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
        const inputs = room.seats.map((seat) => (seat.link ? seat : null))
        if (inputs[0] || race.playerCount === 1) {
          const first = inputs[0]
          inputs[0] = {
            x:
              (first?.x || 0) +
              controller.x +
              analog.x +
              key('ArrowRight', 'KeyD') -
              key('ArrowLeft', 'KeyA'),
            s:
              (first?.s || 0) +
              controller.s +
              analog.s +
              key('ArrowUp', 'KeyW') -
              key('ArrowDown', 'KeyS'),
            jump: jump || first?.jump,
            dive: dive || first?.dive,
          }
        }
        race.tick(1 / 120, inputs)
        for (const seat of room.seats) seat.jump = seat.dive = false
        jump = dive = false
        accumulator -= 1 / 120
      }
      if (state === 'race' && race.time > 0.68) $('callout').textContent = ''
      if ((noticeTime -= dt) < 0) $('notice').textContent = ''
    } else if (state === 'finish' && (finishTime -= dt) < 0) result()
  }
  function choices() {
    if (state === 'menu') return [$('play'), $('help')]
    if (!$('shade').hidden)
      return [$('action'), $('secondary'), $('quit')].filter((button) => !button.hidden)
    return []
  }
  function highlightChoice() {
    document.querySelector('.pad-focus')?.classList.remove('pad-focus')
    if (padMode) choices()[padChoice]?.classList.add('pad-focus')
  }
  function setPadMode(value) {
    if (padMode === value) return
    padMode = value
    game.classList.toggle('controller', value)
    $('keys').innerHTML = value
      ? '<kbd>Stick</kbd> Move <kbd>A / ×</kbd> Jump <kbd>X / □</kbd> Dive'
      : keyboardHints
    if (state === 'help') $('info').innerHTML = instructions()
    highlightChoice()
  }
  window.addEventListener('pointerdown', () => setPadMode(false), true)

  function handlePad(pressed) {
    if (state === 'race' || state === 'countdown') {
      if (pressed.includes('start')) return pause()
      if (pressed.includes('accept')) jump = true
      if (pressed.includes('dive') || pressed.includes('back')) dive = true
      return
    }
    if (state === 'finish') return
    if (pressed.includes('start')) {
      if (state === 'pause') resume()
      else start()
      return
    }
    if (pressed.includes('back')) {
      if (state === 'pause' || state === 'help') resume()
      else if (state === 'result') $('quit').click()
      return
    }
    if (state === 'menu') {
      if (pressed.includes('help')) return help()
      if (pressed.includes('left')) select(-1)
      if (pressed.includes('right')) select(1)
    }
    const options = choices()
    const direction = Number(pressed.includes('down')) - Number(pressed.includes('up'))
    if (direction && options.length > 1) {
      padChoice = (padChoice + direction + options.length) % options.length
      highlightChoice()
      tone('tap')
    }
    if (pressed.includes('accept')) options[padChoice]?.click()
  }
  function pollControllers() {
    if (!canPoll || $('pairing').open) return
    let pads
    try {
      pads = navigator.getGamepads()
    } catch {
      // Some embedded browsers block gamepad access through Permissions Policy.
      canPoll = false
      pads = []
    }
    const { lost, connected, pressed } = controller.poll(
      pads,
      document.hasFocus() && !document.hidden,
    )
    $('pad-status').hidden = !connected
    if (lost && padMode) {
      setPadMode(false)
      if (state === 'race' || state === 'countdown') {
        pause()
        $('info').textContent =
          'Controller disconnected. Reconnect it or resume with the on-screen controls or keyboard.'
      }
      return
    }
    if (pressed.length || controller.x || controller.s) {
      setPadMode(true)
      if (state === 'pause') $('info').textContent = ''
      if (pressed.length) handlePad(pressed)
    }
  }
  const room = phoneHost({
    getState: () => state,
    getPlace: (i) => (room.locked ? race.racers[i]?.place || 0 : 0),
    getSkin: () => selected,
    onRoster: pick,
    onConnection(index, code, available) {
      if (race.racers[index]?.place) return
      if (!available) pause()
      if (state !== 'pause') return
      const absent = room.seats.flatMap((seat, i) =>
        !seat.link && !race.racers[i].place ? ['P' + (i + 1)] : [],
      )
      const away = room.seats.flatMap((seat, i) =>
        seat.link && seat.asleep && !race.racers[i].place ? ['P' + (i + 1)] : [],
      )
      if (absent.length) {
        $('info').textContent =
          absent.join(', ') +
          ' disconnected. Rejoin with ' +
          code +
          ' or resume ' +
          (race.playerCount > 1 ? 'to let the computer drive.' : 'with another control.')
      } else if (away.length) {
        $('info').textContent =
          away.join(', ') + ' left the controller screen. Reopen it to keep racing.'
      } else $('info').textContent = 'All phones connected. Ready to resume.'
    },
    onAction(action, index) {
      if (action === 'pause') return pause()
      if (state === 'race' || state === 'countdown') {
        if (action === 'jump' || action === 'dive') room.seats[index][action] = true
        return
      }
      if (state === 'finish') return
      if (state === 'menu' && (action === 'left' || action === 'right')) {
        room.cycle(index, action === 'left' ? -1 : 1)
        tone('tap')
        return
      }
      if (action === 'play' && state === 'pause') return resume()
      if (index !== 0) return
      if (action === 'menu' && ['help', 'pause', 'result'].includes(state)) return $('quit').click()
      if (action === 'restart' && state === 'pause') return start()
      if (action === 'play') return start()
      if (action === 'help' && state === 'menu') {
        if ($('pairing').open) $('pairing').close()
        help()
      }
    },
  })
  function frame(now) {
    pollControllers()
    const dt = Math.min(0.1, (now - lastFrame) / 1000)
    lastFrame = now
    if (state !== 'pause') time += dt
    const menu = state === 'menu' || state === 'help'
    if (menu) {
      lobby.update(time, selected)
      renderer.render(lobby.scene, lobby.camera)
    } else {
      if (state !== 'pause') simulate(dt)
      if (race.playerCount > 1)
        screens.render(stadiumView, race, state === 'pause' ? 0 : dt, time, room)
      else {
        if (state !== 'pause') stadiumView.update(race, dt, time)
        renderer.render(stadiumView.scene, stadiumView.camera)
      }
      updateHud()
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
