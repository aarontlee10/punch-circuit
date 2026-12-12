import Peer from 'peerjs'
import QRCode from 'qrcode'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const base =
  location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname)
    ? 'https://aarontlee10.github.io/punch-circuit/'
    : location.origin + location.pathname
const peerName = (code) => 'punch-pad-' + code.toLowerCase()
const peerOptions = { secure: true, host: '0.peerjs.com', port: 443, path: '/' }
const $ = (id) => document.getElementById(id)
const allowed = new Set([
  'jump',
  'dive',
  'pause',
  'left',
  'right',
  'play',
  'back',
  'menu',
  'restart',
  'help',
])
const validCode = (code) => code.length === 8 && [...code].every((char) => alphabet.includes(char))

export function phoneHost(onAction, onLost, getScreen) {
  const phone = { x: 0, s: 0, connected: false }
  const panel = $('pairing')
  let peer, link, lastSeen, lastState, timer, code
  function reset() {
    clearInterval(timer)
    const old = peer
    peer = link = null
    phone.x = phone.s = 0
    phone.connected = false
    $('pair').classList.remove('linked')
    $('pair-label').textContent = 'Phone'
    old?.destroy()
  }
  function drop(connection) {
    if (link !== connection) return
    phone.x = phone.s = 0
    phone.connected = false
    link = null
    $('pair').classList.remove('linked')
    $('pair-label').textContent = 'Phone'
    connection.close()
    onLost()
    if (panel.open) showCode()
  }
  function sendState(force = false) {
    if (!link?.open) return
    const state = getScreen()
    if (force || state !== lastState) link.send({ screen: state })
    lastState = state
  }
  function showCode() {
    const url = base + '#pad=' + code
    $('pair-body').innerHTML =
      '<canvas id="qr" aria-label="Scan to connect"></canvas><p>Scan with your phone’s camera or enter this code on your phone.</p><strong id="pair-code"></strong><button id="copy-link">Copy link</button>'
    $('pair-code').textContent = code.slice(0, 4) + ' ' + code.slice(4)
    QRCode.toCanvas($('qr'), url, { width: 226, margin: 3, color: { dark: '#102451' } })
    $('copy-link').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url)
        $('copy-link').textContent = 'Copied!'
      } catch {
        window.prompt('Controller link', url)
      }
    }
    $('use-phone').hidden = false
  }
  function listen() {
    reset()
    code = Array.from(
      crypto.getRandomValues(new Uint8Array(8)),
      (v) => alphabet[v % alphabet.length],
    ).join('')
    $('pair-body').textContent = 'Creating your pairing code…'
    $('use-phone').hidden = false
    const host = new Peer(peerName(code), peerOptions)
    peer = host
    const fail = () => {
      if (host !== peer || phone.connected) return
      reset()
      $('pair-body').innerHTML =
        '<p>Couldn’t reach the pairing service. Check your connection and try again.</p><button class="small" id="retry">Retry</button>'
      $('retry').onclick = listen
    }
    const timeout = setTimeout(fail, 14000)
    host.on('open', () => {
      clearTimeout(timeout)
      if (peer === host && !link) showCode()
    })
    host.on('error', (error) => {
      if (error.type !== 'peer-unavailable' && error.type !== 'webrtc') fail()
    })
    host.on('disconnected', () => {
      if (peer === host && !host.destroyed) host.reconnect()
    })
    host.on('connection', (connection) => {
      if (peer !== host || link || connection.label !== 'punch-circuit') {
        connection.close()
        return
      }
      connection.on('open', () => {
        if (peer !== host || link) {
          connection.close()
          return
        }
        link = connection
        lastSeen = performance.now()
        phone.connected = true
        $('pair-label').textContent = 'Paired'
        $('pair').classList.add('linked')
        panel.close()
        sendState(true)
      })
      connection.on('data', (data) => {
        if (connection !== link || !data || typeof data !== 'object') return
        lastSeen = performance.now()
        if (Number.isFinite(data.x) && Number.isFinite(data.s)) {
          phone.x = Math.max(-1, Math.min(1, data.x))
          phone.s = Math.max(-1, Math.min(1, data.s))
        }
        if (data.action === 'sleep') {
          phone.x = phone.s = 0
          onLost()
        }
        if (allowed.has(data.action)) onAction(data.action)
        sendState()
      })
      connection.on('close', () => drop(connection))
      connection.on('error', () => drop(connection))
    })
    timer = setInterval(() => {
      if (!link) return
      if (performance.now() - lastSeen > 2500) drop(link)
      else sendState(true)
    }, 350)
  }
  $('pair').onclick = () => {
    panel.showModal()
    if (phone.connected) {
      $('pair-body').innerHTML =
        '<p>Your phone is controlling this game.</p><button class="small" id="disconnect">Disconnect</button>'
      $('use-phone').hidden = true
      $('disconnect').onclick = () => {
        reset()
        panel.close()
      }
    } else if (peer?.open) showCode()
    else listen()
  }
  $('pair-close').onclick = () => panel.close()
  $('use-phone').onclick = () => {
    reset()
    location.hash = 'pad='
    location.reload()
  }
  panel.addEventListener('close', () => {
    if (!phone.connected) reset()
  })
  window.addEventListener('pagehide', reset)
  return phone
}

export function phoneScreen() {
  document.title = 'Punch Circuit • Controller'
  document.body.innerHTML = `<main id="remote">
    <header><strong>Punch Circuit</strong><span id="status" role="status">Connecting…</span><button id="exit-phone">Exit</button></header>
    <form id="join" hidden>
      <h2>Join a game</h2><p>On the game screen, tap Phone to see your code.</p>
      <input id="code" placeholder="ABCD 2345" aria-label="Pairing code" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button class="big">Connect</button><p id="problem" role="alert"></p>
    </form>
    <section id="remote-menu" hidden>
      <h2 id="remote-title">Pick your racer</h2>
      <div id="racer-pick"><button data-action="left" aria-label="Previous racer">‹</button><span id="remote-skin"></span><button data-action="right" aria-label="Next racer">›</button></div>
      <button class="big" id="primary" data-action="play">Play</button>
      <button class="small" data-action="help" id="remote-help">How to play</button>
      <button class="small" data-action="restart" id="remote-restart">Restart</button>
      <button class="small" data-action="menu" id="remote-quit">Main menu</button>
    </section>
    <section id="pad-controls" hidden>
      <button data-action="pause" id="remote-pause" aria-label="Pause">Ⅱ</button>
      <div id="remote-stick" aria-label="Move"><span></span></div>
      <button data-action="jump" id="remote-jump">Jump</button>
      <button data-action="dive" id="remote-dive">Dive</button>
    </section>
  </main>`
  const stick = $('remote-stick')
  let peer,
    link,
    x = 0,
    s = 0,
    lastSeen = 0,
    screen = '',
    joining = false,
    timeout
  let code = location.hash.slice(5).trim().toUpperCase()
  function send(action) {
    if (link?.open) link.send({ x, s, action })
  }
  function neutral() {
    x = s = 0
    stick.firstElementChild.style.transform = ''
    send()
  }
  function display(next) {
    if (next === screen) return
    screen = next
    const [state, skin] = screen.split('|')
    const driving = ['race', 'countdown', 'finish'].includes(state)
    $('join').hidden = true
    $('remote-menu').hidden = driving
    $('pad-controls').hidden = !driving
    if (!driving) neutral()
    $('remote-title').textContent =
      { menu: 'Pick your racer', help: 'How to play', pause: 'Paused', result: 'Race over' }[
        state
      ] || 'Ready'
    $('primary').textContent =
      state === 'pause' ? 'Resume' : state === 'result' ? 'Race again' : 'Play'
    $('remote-skin').textContent = skin
    $('racer-pick').hidden = state !== 'menu'
    $('remote-help').hidden = state !== 'menu'
    $('remote-restart').hidden = state !== 'pause'
    $('remote-quit').hidden = state === 'menu'
  }
  function disconnect(message) {
    const old = peer
    peer = link = null
    joining = false
    clearTimeout(timeout)
    neutral()
    old?.destroy()
    screen = ''
    $('status').textContent = 'Offline'
    $('remote-menu').hidden = $('pad-controls').hidden = true
    $('join').hidden = false
    $('problem').textContent = message
    $('code').value = code
    $('join').querySelector('button').disabled = false
  }
  function connect() {
    if (joining) return
    if (!validCode(code)) {
      disconnect('Enter the eight characters shown on the game screen.')
      return
    }
    joining = true
    $('status').textContent = 'Connecting…'
    $('problem').textContent = ''
    $('join').querySelector('button').disabled = true
    const client = new Peer(peerOptions)
    peer = client
    const fail = () => {
      if (peer === client)
        disconnect('Connection lost. Use the same Wi-Fi and try your code again.')
    }
    timeout = setTimeout(fail, 14000)
    client.on('error', fail)
    client.on('open', () => {
      if (peer !== client) return
      const connection = client.connect(peerName(code), {
        label: 'punch-circuit',
        reliable: true,
        serialization: 'json',
      })
      link = connection
      connection.on('data', (data) => {
        if (connection !== link || typeof data?.screen !== 'string') return
        lastSeen = performance.now()
        clearTimeout(timeout)
        joining = false
        $('status').textContent = 'Connected'
        display(data.screen)
      })
      connection.on('close', fail)
      connection.on('error', fail)
    })
  }
  $('join').onsubmit = (e) => {
    e.preventDefault()
    code = $('code').value.replace(/\s/g, '').toUpperCase()
    history.replaceState(null, '', '#pad=' + encodeURIComponent(code))
    connect()
  }
  $('exit-phone').onclick = () => {
    disconnect('')
    location.hash = ''
    location.reload()
  }
  const steer = (e) => {
    if (!stick.hasPointerCapture(e.pointerId)) return
    const rect = stick.getBoundingClientRect()
    const dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2
    const reach = rect.width * 0.32
    const len = Math.max(reach, Math.hypot(dx, dy))
    x = dx / len
    s = -dy / len
    stick.firstElementChild.style.transform = `translate(${x * reach}px,${-s * reach}px)`
    send()
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    steer(e)
  }
  stick.onpointermove = steer
  stick.onlostpointercapture = neutral
  for (const button of document.querySelectorAll('[data-action]')) {
    const press = () => send(button.dataset.action)
    if (['jump', 'dive'].includes(button.dataset.action)) button.onpointerdown = press
    else button.onclick = press
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      neutral()
      send('sleep')
    }
  })
  window.addEventListener('pagehide', () => {
    neutral()
    peer?.destroy()
  })
  window.addEventListener(
    'pointerdown',
    async () => {
      try {
        if (navigator.wakeLock) await navigator.wakeLock.request('screen')
      } catch {}
    },
    { once: true },
  )
  setInterval(() => {
    if (!link?.open || joining) return
    if (performance.now() - lastSeen > 3800)
      disconnect('Game disconnected. Reconnect with your pairing code.')
    else send()
  }, 200)
  if (code) connect()
  else disconnect('')
}
