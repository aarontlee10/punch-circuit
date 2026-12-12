import Peer from 'peerjs'
import QRCode from 'qrcode'
import { palette } from './palette.js'
import { Room, maxPlayers, colorOf } from './room.js'
import { peerName, peerOptions, alphabet } from './phone.js'

const base =
  location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname)
    ? 'https://aarontlee10.github.io/punch-circuit/'
    : location.origin + location.pathname
const $ = (id) => document.getElementById(id)
const actions = new Set([
  'jump',
  'dive',
  'pause',
  'left',
  'right',
  'play',
  'menu',
  'restart',
  'help',
])

export function phoneHost({ onAction, onConnection, getState, getPlace, getSkin, onRoster }) {
  const room = new Room()
  const panel = $('pairing')
  let peer, timer, code
  function reset() {
    clearInterval(timer)
    const old = peer
    peer = null
    room.seats = []
    old?.destroy()
    refresh()
  }
  function sendState(seat, force = false) {
    if (!seat.link?.open) return
    const index = room.seats.indexOf(seat)
    const screen = [
      getState(),
      palette[seat.skin][0],
      index + 1,
      room.seats.length,
      colorOf(seat.skin),
      getPlace(index),
    ].join('|')
    if (force || screen !== seat.lastState) {
      seat.lastState = screen
      seat.link.send({ screen })
    }
  }
  function refresh() {
    const seats = room.seats
    $('pair').classList.toggle('linked', room.connected)
    $('pair-label').textContent = room.connected
      ? 'Phones · ' + seats.length + '/' + maxPlayers
      : 'Play with phones'
    if (!room.locked && seats.length) onRoster(seats[0].skin)
    for (const seat of seats) sendState(seat)
    if (!panel.open || !$('seats')) return
    $('seats').replaceChildren()
    for (let i = 0; i < maxPlayers; i++) {
      const seat = seats[i]
      const row = document.createElement('div')
      row.className = 'seat' + (seat ? ' joined' : '')
      row.innerHTML =
        '<b>P' + (i + 1) + '</b><span>' + (seat ? palette[seat.skin][0] : 'Open') + '</span>'
      if (seat) {
        row.style.setProperty('--racer-color', colorOf(seat.skin))
        const remove = document.createElement('button')
        remove.setAttribute('aria-label', 'Remove player ' + (i + 1))
        remove.textContent = '×'
        remove.onclick = () => drop(seat, seat.link)
        row.append(remove)
      }
      $('seats').append(row)
    }
    $('room-start').disabled = !seats.length
    $('room-start').textContent =
      seats.length > 1 ? 'Start race' : seats.length ? 'Play solo' : 'Join to play'
    $('room-count').textContent = seats.length + ' / ' + maxPlayers + ' players'
    $('use-phone').hidden = seats.length > 0
  }
  function drop(seat, connection) {
    if (!seat || !connection || seat.link !== connection) return
    const index = room.seats.indexOf(seat)
    if (index < 0) return
    room.drop(seat)
    connection.close()
    if (room.locked) onConnection(index, code, false)
    refresh()
  }
  function showCode() {
    const url = base + '#pad=' + code
    $('pair-body').innerHTML = `
      <div class="join-side">
        <canvas id="qr" aria-label="Scan to connect"></canvas>
        <strong id="pair-code"></strong>
        <button id="copy-link">Copy link</button>
      </div>
      <div class="roster-side">
        <h3 id="room-count"></h3><div id="seats"></div>
        <button class="big" id="room-start"></button>
      </div>
      <p class="room-help">Scan the same code on each phone. Pick a racer, then start here or on Player 1’s phone.</p>`
    $('pair-code').textContent = code.slice(0, 4) + ' ' + code.slice(4)
    QRCode.toCanvas($('qr'), url, { width: 222, margin: 3, color: { dark: '#102451' } })
    $('copy-link').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url)
        $('copy-link').textContent = 'Copied!'
      } catch {
        window.prompt('Controller link', url)
      }
    }
    $('room-start').onclick = () => onAction('play', 0)
    refresh()
  }
  function accept(connection, host) {
    let seat
    connection.on('open', () => {
      if (host !== peer || connection.label !== 'punch-circuit') {
        connection.close()
        return
      }
      const token = connection.metadata?.seat
      const result = room.join(
        connection,
        typeof token === 'string' ? token.slice(0, 64) : '',
        getSkin(),
      )
      if (result.error) {
        connection.send({ error: result.error })
        setTimeout(() => connection.close(), 600)
        return
      }
      seat = result.seat
      if (room.locked) onConnection(room.seats.indexOf(seat), code, true)
      refresh()
    })
    connection.on('data', (data) => {
      if (!seat || seat.link !== connection || !data || typeof data !== 'object') return
      const index = room.seats.indexOf(seat)
      if (index < 0) return
      seat.lastSeen = performance.now()
      if (Number.isFinite(data.x) && Number.isFinite(data.s)) {
        seat.x = Math.max(-1, Math.min(1, data.x))
        seat.s = Math.max(-1, Math.min(1, data.s))
      }
      if (data.action === 'sleep' || data.action === 'wake') {
        seat.x = seat.s = 0
        seat.asleep = data.action === 'sleep'
        if (room.locked) onConnection(index, code, !seat.asleep)
      }
      if (actions.has(data.action)) {
        onAction(data.action, index)
        if (data.action === 'left' || data.action === 'right') refresh()
      }
    })
    connection.on('close', () => drop(seat, connection))
    connection.on('error', () => drop(seat, connection))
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
      if (host !== peer || room.connected || room.locked) return
      reset()
      $('pair-body').innerHTML =
        '<p>Couldn’t reach the pairing service. Check your connection and try again.</p><button class="small" id="retry">Retry</button>'
      $('retry').onclick = listen
    }
    const timeout = setTimeout(fail, 14000)
    host.on('open', () => {
      clearTimeout(timeout)
      if (peer === host && panel.open) showCode()
    })
    host.on('error', (error) => {
      if (!['peer-unavailable', 'webrtc'].includes(error.type)) fail()
    })
    host.on('disconnected', () => {
      if (peer === host && !host.destroyed) host.reconnect()
    })
    host.on('connection', (connection) => accept(connection, host))
    timer = setInterval(() => {
      for (const seat of room.seats) {
        if (!seat.link) continue
        if (performance.now() - seat.lastSeen > 3200) drop(seat, seat.link)
        else sendState(seat, true)
      }
    }, 350)
  }
  room.refresh = refresh
  $('pair').onclick = () => {
    panel.showModal()
    if (peer?.open || room.connected) showCode()
    else listen()
  }
  $('pair-close').onclick = () => panel.close()
  $('use-phone').onclick = () => {
    reset()
    location.hash = 'pad='
    location.reload()
  }
  panel.addEventListener('close', () => {
    if (!room.connected && !room.locked && !panel.open) reset()
  })
  window.addEventListener('pagehide', reset)
  return room
}
