const ink = '#102451'
const icons = {
  sound:
    '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  fullscreen: '<path d="M9 4H4v5M15 4h5v5M4 15v5h5m11-5v5h-5"/>',
  restore: '<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4.5"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  prev: '<path d="m14 5-7 7 7 7" stroke-width="4"/>',
  next: '<path d="m10 5 7 7-7 7" stroke-width="4"/>',
  help: '<path d="M7.7 5.5h8.6c3.6 0 4.2 4.4 5.4 10.8.45 2.8-2.59 4-4.4 2l-3.1-3.2H9.8l-3.1 3.2c-1.8 2-4.85.8-4.4-2C3.5 9.9 4.1 5.5 7.7 5.5Z"/><path d="M6.2 10.7h4M8.2 8.7v4M14.8 11.8h.1m2.1-2.1h.1"/>',
  flag: '<path fill="#fff" d="M4 3h16v13H4z"/><path fill="currentColor" stroke="none" d="M4 3h5v4.5H4zm10 0h6v4.5h-6zM9 7.5h5V12H9zM4 12h5v4H4zm10 0h6v4h-6z"/><path d="M4 3v18"/>',
}
export function icon(name) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5">' +
    icons[name] +
    '</svg>'
  )
}
export function drawLogo() {
  const canvas = document.getElementById('logo')
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, 1500, 890)
  ctx.save()
  ctx.translate(754, 425)
  ctx.rotate(-0.083)
  ctx.transform(1, 0, -0.082, 1, 0, 0)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.textAlign = 'center'
  function word(text, y, width, top, bottom) {
    ctx.save()
    ctx.font = '416px "Lilita One"'
    const measure = ctx.measureText(text).width
    ctx.scale(width / measure, 1.2)
    ctx.translate(0, y / 1.2)
    ctx.strokeStyle = ink
    ctx.lineWidth = 61
    for (let i = 35; i >= 0; i -= 5) ctx.strokeText(text, -i * 0.35, i)
    ctx.strokeStyle = '#26396b'
    ctx.lineWidth = 11
    ctx.strokeText(text, 0, 10)
    ctx.fillStyle = bottom
    ctx.fillText(text, 0, 12)
    ctx.fillStyle = top
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }
  function sparkle(x, y, size, color) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    ctx.beginPath()
    ctx.moveTo(0, -1.15)
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(0.15, -0.15, 1.15, 0)
      ctx.rotate(Math.PI / 2)
    }
    ctx.closePath()
    ctx.fillStyle = color
    ctx.lineWidth = 0.22
    ctx.strokeStyle = ink
    ctx.stroke()
    ctx.fill()
    ctx.restore()
  }
  const rays = [
    [-613, -198, 103, 25],
    [-657, -109, 125, 25],
    [-635, -23, 85, 24],
  ]
  for (const [x, y, w, h] of rays) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + w, y)
    ctx.strokeStyle = ink
    ctx.lineWidth = h + 23
    ctx.stroke()
    ctx.lineWidth = h
    ctx.strokeStyle = '#ffdc25'
    ctx.stroke()
  }
  word('PUNCH', -4, 1095, '#fffcf0', '#9ddaff')
  word('CIRCUIT', 312, 1310, '#ffdf20', '#ff9000')
  sparkle(611, -282, 68, '#ffdc25')
  sparkle(693, -183, 28, 'white')
  ctx.restore()
}
let context,
  enabled = true
export function toggleAudio() {
  enabled = !enabled
  if (enabled) tone('tap')
  return enabled
}
export function tone(type) {
  if (!enabled) return
  const AudioEngine = window.AudioContext || window.webkitAudioContext
  if (!AudioEngine) return
  context ??= new AudioEngine()
  if (context.state === 'suspended') context.resume()
  const notes = {
    tap: [510, 720],
    countdown: [420],
    go: [780, 1120],
    jump: [390, 620],
    dive: [470, 240],
    hit: [160, 75],
    boost: [520, 690, 980],
    stage: [640, 960, 1250],
    land: [310, 490],
    fall: [410, 290, 210],
    finish: [523, 659, 784, 1047, 784, 1047, 1318],
  }
  const sequence = notes[type] || notes.tap
  const duration = type === 'finish' ? 0.14 : 0.073
  sequence.forEach((freq, i) => {
    const oscillator = context.createOscillator(),
      volume = context.createGain()
    const start = context.currentTime + i * duration
    oscillator.type = type === 'hit' ? 'sawtooth' : 'triangle'
    oscillator.frequency.setValueAtTime(freq, start)
    oscillator.frequency.exponentialRampToValueAtTime(
      freq * (type === 'jump' ? 1.3 : 0.95),
      start + duration,
    )
    volume.gain.setValueAtTime(0.0001, start)
    volume.gain.exponentialRampToValueAtTime(type === 'hit' ? 0.046 : 0.12, start + 0.009)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + duration * 1.7)
    oscillator.connect(volume).connect(context.destination)
    oscillator.start(start)
    oscillator.stop(start + duration * 1.8)
  })
}
