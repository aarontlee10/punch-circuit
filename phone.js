import Peer from 'peerjs'

export const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const peerName = (code) => 'punch-pad-' + code.toLowerCase()
export const peerOptions = { secure: true, host: '0.peerjs.com', port: 443, path: '/' }
const $ = (id) => document.getElementById(id)
const validCode = (code) => code.length === 8 && [...code].every((char) => alphabet.includes(char))

export function phoneScreen() {
  document.title = 'Punch Circuit • Controller'
  document.body.innerHTML = `<main id="remote">
    <header><strong>Punch Circuit</strong><span id="status" role="status">Connecting…</span><button id="exit-phone">Exit</button></header>
    <form id="join" hidden>
      <h2>Join a game</h2><p>On the main screen, tap the phone icon to see your code.</p>
      <input id="code" placeholder="ABCD 2345" aria-label="Pairing code" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button class="big">Connect</button><p id="problem" role="alert"></p>
    </form>
    <section id="remote-menu" hidden>
      <h2 id="remote-title">Pick your racer</h2>
      <div id="racer-pick"><button data-action="left" aria-label="Previous racer">‹</button><span id="remote-skin"></span><button data-action="right" aria-label="Next racer">›</button></div>
      <p id="remote-note"></p>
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
  const seatKey = 'punch-controller-id'
  let seat = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  try {
    seat = sessionStorage.getItem(seatKey) || seat
    sessionStorage.setItem(seatKey, seat)
  } catch {}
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
    const [state, skin, number, total, color, place] = screen.split('|')
    const leader = number === '1'
    const multiple = Number(total) > 1
    const finished = Number(place) > 0
    const driving = ['countdown', 'race', 'finish'].includes(state) && !finished
    $('status').textContent = 'P' + number + ' · ' + skin
    $('remote').style.setProperty('--racer-color', color)
    $('join').hidden = true
    $('remote-menu').hidden = driving
    $('pad-controls').hidden = !driving
    if (!driving) neutral()
    $('remote-title').textContent =
      state === 'menu'
        ? 'Pick your racer'
        : state === 'pause'
          ? 'Paused'
          : state === 'help'
            ? 'How to play'
            : finished
              ? 'Finished #' + place
              : 'Ready'
    $('primary').textContent =
      state === 'pause'
        ? 'Resume'
        : state === 'result'
          ? 'Race again'
          : multiple
            ? 'Start race'
            : 'Play'
    $('primary').hidden =
      (!leader && state !== 'pause') || (finished && !['result', 'pause'].includes(state))
    $('remote-note').textContent = ''
    if (state === 'menu')
      $('remote-note').textContent = leader
        ? total + ' of 4 phones connected'
        : 'Player 1 starts the race.'
    else if (state === 'result' && !leader) $('remote-note').textContent = 'Waiting for Player 1.'
    else if (finished && state === 'race')
      $('remote-note').textContent = 'Waiting for the other racers.'
    else if (state === 'help' && !leader) $('remote-note').textContent = 'See the main screen.'
    $('remote-skin').textContent = skin
    $('racer-pick').hidden = state !== 'menu'
    $('remote-help').hidden = !leader || state !== 'menu'
    $('remote-restart').hidden = !leader || state !== 'pause'
    $('remote-quit').hidden = !leader || !['pause', 'result', 'help'].includes(state)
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
        metadata: { seat },
        reliable: true,
        serialization: 'json',
      })
      link = connection
      connection.on('data', (data) => {
        if (connection !== link) return
        if (typeof data?.error === 'string') return disconnect(data.error)
        if (typeof data?.screen !== 'string') return
        lastSeen = performance.now()
        clearTimeout(timeout)
        joining = false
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
    } else send('wake')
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
