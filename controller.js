// Standard Gamepad layout uses button positions, independent of the printed labels.
const deadZone = 0.18

function readPad(pad) {
  const held = (index) => Boolean(pad.buttons[index]?.pressed)
  let x = pad.axes[0] || 0
  let s = -(pad.axes[1] || 0)
  const magnitude = Math.hypot(x, s)
  const strength = Math.min(1, Math.max(0, (magnitude - deadZone) / (1 - deadZone)))
  const scale = magnitude ? strength / magnitude : 0
  x *= scale
  s *= scale

  const horizontal = Number(held(15)) - Number(held(14))
  const vertical = Number(held(12)) - Number(held(13))
  if (horizontal || vertical) {
    x = horizontal
    s = vertical
  }
  return {
    x,
    s,
    left: x < -0.58 || held(4),
    right: x > 0.58 || held(5),
    up: s > 0.58,
    down: s < -0.58,
    accept: held(0),
    back: held(1),
    dive: held(2),
    help: held(3),
    start: held(9),
  }
}

const actions = ['left', 'right', 'up', 'down', 'accept', 'back', 'dive', 'help', 'start']

export class Controller {
  previous = new Map()
  active = null
  x = 0
  s = 0

  // Snapshot button booleans since browsers may reuse the same Gamepad object.
  poll(pads, focused) {
    const current = new Map()
    const presses = new Map()
    let changed = null
    for (const pad of pads) {
      if (!pad?.connected || pad.buttons.length < 2) continue
      const id = pad.index + ':' + pad.id
      const input = readPad(pad)
      const last = this.previous.get(id)
      current.set(id, input)
      const pressed = actions.filter((action) => input[action] && !last?.[action])
      presses.set(id, pressed)
      if (pressed.length || ((input.x || input.s) && !last?.x && !last?.s)) changed = id
    }
    const lost = this.active !== null && !current.has(this.active)
    this.previous = current
    if (lost) this.active = null
    if (focused && changed) this.active = changed
    const input = current.get(this.active)
    this.x = focused && input ? input.x : 0
    this.s = focused && input ? input.s : 0
    return {
      lost,
      connected: current.size > 0,
      pressed: focused && input && !lost ? presses.get(this.active) : [],
    }
  }
}
