// Course coordinates use s for distance down the track and x for lateral position.
const blue = 0x288ced,
  violet = 0x805ceb,
  cyan = 0x10b6db
export const finish = 213
export const decks = [
  [-7, 32, 16, 0, blue],
  [35.3, 67, 16, 0, cyan],
  [70.5, 78, 6.8, -4.1, violet],
  [70.5, 78, 6.8, 4.1, violet],
  [81.4, 110, 16, 0, blue],
  [113.8, 122, 10, -2.7, cyan],
  [125.5, 133.4, 10, 2.7, violet],
  [137, 166, 16, 0, cyan],
  [169.5, 178, 6.5, -4, violet],
  [169.5, 178, 6.5, 4, violet],
  [181.7, 225, 16, 0, blue],
]
export const sweeps = [
  [18, 7.5, 1.24, 0.4],
  [55, 7.52, -1.55, 2.5],
  [93, 7.53, 1.79, 1],
  [103, 7.51, -1.45, -0.5],
  [154, 7.52, -1.84, 0.6],
  [201, 7.5, 1.89, 1.55],
]
export const punches = [
  [42, -1, 0],
  [48, 1, 1.36],
  [144, 1, 0.92],
  [149, -1, 2.2],
  [188, -1, 2.68],
  [194, 1, 1.42],
]
export const pads = [
  [-4, 26],
  [4, 26],
  [0, 61],
  [-4, 107],
  [3, 160],
  [-3, 160],
  [4, 207],
  [-4, 207],
]
export const checkpoints = [0, 36.8, 83.2, 138.8, 183.3]
const edges = [32, 67, 78, 110, 122, 133.4, 166, 178]
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export function floorAt(x, s) {
  return decks.some(
    ([start, end, width, center]) =>
      s >= start - 0.12 && s <= end + 0.12 && Math.abs(x - center) < width / 2 + 0.09,
  )
}
function racer(index, skin) {
  const row = Math.floor((index - 1) / 4)
  const lane = (index - 1) % 4
  const x = index === 0 ? 0 : (lane - 1.5) * 3.13 + (row === 1 ? 0.35 : 0)
  const s = index === 0 ? 0 : 2.48 - row * 2.48
  return {
    human: index === 0,
    skin,
    x,
    s,
    y: 0,
    vx: 0,
    vs: 0,
    vy: 0,
    grounded: true,
    coyote: 0.1,
    dive: 0,
    usedDive: false,
    boost: 0,
    stun: 0,
    grace: 0,
    jumpBuffer: 0,
    checkpoint: 0,
    place: 0,
    falls: 0,
    lane: x,
    phase: Math.random() * 6.28,
    speed: index === 0 ? 10.75 : 8.25 + Math.random() * 2.2,
    delay: Math.random() * 0.55,
    reaction: Math.random(),
    avoidAt: -1,
    lastPad: -1,
  }
}

export class Race {
  constructor(skin, report = () => {}) {
    this.report = report
    this.racers = [racer(0, skin)]
    for (let i = 1; i < 13; i++) this.racers.push(racer(i, (skin + 1 + ((i - 1) % 5)) % 6))
    this.time = 0
    this.finished = 0
    this.angles = sweeps.map((a) => a[3])
    this.extensions = punches.map(() => 1.6)
    this.updateObstacles()
  }
  get rank() {
    const hero = this.racers[0]
    return (
      hero.place || 1 + this.racers.slice(1).filter((bot) => bot.place || bot.s > hero.s).length
    )
  }
  updateObstacles() {
    for (const [i, [, , rate, phase]] of sweeps.entries()) this.angles[i] = this.time * rate + phase
    for (const [i, [, , phase]] of punches.entries()) {
      const cycle = Math.sin(this.time * 2.57 + phase)
      this.extensions[i] = 1.41 + 8.38 * clamp((cycle + 0.08) * 1.55, 0, 1)
    }
  }
  botInput(r) {
    if (this.time < r.delay) return { x: 0, s: 0 }
    let lane = r.lane + Math.sin(r.s * 0.211 + r.phase) * 0.94
    const sign = Math.sign(r.lane)
    if ((r.s > 57 && r.s < 84) || (r.s > 156 && r.s < 184))
      lane = sign * (3.46 + 0.71 * Math.sin(r.phase))
    if (r.s > 104 && r.s <= 117) lane = -1.57 + r.lane * 0.26
    if (r.s > 117 && r.s <= 135) lane = 1.76 + r.lane * 0.29
    for (const [s, side] of punches) {
      if (r.s > s - 7.8 && r.s < s + 1) lane = -side * 3.35 + r.lane * 0.31
    }
    let jump = false
    const edge = edges.find((e) => e >= r.s - 0.3)
    if (edge !== undefined && edge - r.s < 1.12 + r.reaction * 0.83 && r.grounded) jump = true
    for (const [i, [s]] of sweeps.entries()) {
      if (Math.abs(s - r.s) > 6) continue
      if (Math.abs(lane) < 2.25) lane = sign * 2.75
      const angle = this.angles[i] + sweeps[i][2] * 0.23
      const nearBar = Math.abs((r.s + 2.14 - s) * Math.cos(angle) - r.x * Math.sin(angle)) < 1.18
      if (nearBar && r.grounded && r.avoidAt !== s && Math.sin(r.phase + s + r.falls) > -0.42) {
        jump = true
        r.avoidAt = s
      }
    }
    return { x: clamp((lane - r.x) * 0.36, -0.85, 0.85), s: 1, jump }
  }
  respawn(r) {
    r.s = checkpoints[r.checkpoint]
    r.x = r.human ? 0 : r.lane * 0.83
    r.y = 0
    r.vx = r.vy = r.vs = r.dive = r.stun = r.boost = 0
    r.grace = 1.1
    r.usedDive = false
    r.grounded = true
    r.coyote = 0.1
    r.falls++
    r.avoidAt = -1
    if (r.human) this.report('respawn')
  }
  hit(r, vx, vs) {
    if (r.grace > 0) return
    r.stun = 0.36
    r.dive = r.boost = 0
    r.grace = 1.06
    r.vx = vx
    r.vs = vs
    r.vy = 5.6
    r.grounded = false
    r.coyote = 0
    if (r.human) this.report('hit')
  }
  collide(r) {
    for (const [i, [s, length, rate]] of sweeps.entries()) {
      const along = r.s - s
      if (Math.abs(along) > length + 1 || r.y < -0.2) continue
      const distance = Math.hypot(along, r.x)
      if (distance < 1.19 && r.y < 1.36) {
        const side = Math.sign(r.x) || 1
        r.x += side * (1.195 - distance)
        r.vx = side * 3
      }
      if (r.y > 1.05 || r.grace > 0) continue
      const angle = this.angles[i]
      const u = Math.cos(angle),
        v = Math.sin(angle)
      const span = clamp(r.x * u + along * v, -length, length)
      if (Math.hypot(r.x - span * u, along - span * v) < 0.747) {
        const direction = Math.sign(rate * span) || 1
        this.hit(r, -v * direction * 12, u * direction * 10 - 2.35)
      }
    }
    for (const [i, [s, side]] of punches.entries()) {
      if (Math.abs(s - r.s) > 1.62 || r.y > 2.31 || r.y < -0.25) continue
      const contact = 8.03 - this.extensions[i] - 1.03
      if (side * r.x > contact && side * r.x < 8.5) {
        r.x = side * contact
        this.hit(r, -side * 11.2, -1.7)
      }
    }
    for (const [i, [x, s]] of pads.entries()) {
      if (Math.abs(r.s - s) < 1.78 && Math.abs(x - r.x) < 1.85 && r.grounded && r.lastPad !== i) {
        r.lastPad = i
        r.boost = 0.86
        if (r.human) this.report('boost')
      }
    }
  }
  move(r, input, dt) {
    if (r.place) return
    for (const k of ['stun', 'grace', 'dive', 'boost', 'coyote', 'jumpBuffer'])
      r[k] = Math.max(0, r[k] - dt)
    if (r.grounded) r.coyote = 0.098
    if (input.jump) r.jumpBuffer = 0.13
    const length = Math.max(1, Math.hypot(input.x, input.s))
    const dx = input.x / length,
      ds = input.s / length
    if (r.stun <= 0) {
      if (r.jumpBuffer > 0 && r.coyote > 0 && !r.dive) {
        r.vy = 10.45
        r.grounded = false
        r.coyote = r.jumpBuffer = 0
        if (r.human) this.report('jump')
      }
      if (input.dive && !r.usedDive && r.y > -0.18) {
        r.usedDive = true
        r.dive = 0.4
        r.coyote = 0
        r.vx = dx * 15
        r.vs = (ds || (!dx ? 1 : 0)) * 15
        r.vy = Math.max(2.95, r.vy * 0.45)
        r.grounded = false
        if (r.human) this.report('dive')
      }
      if (!r.dive) {
        const accel = 1 - Math.exp(-dt * (r.grounded ? 16 : 6.6))
        r.vx += (dx * r.speed - r.vx) * accel
        r.vs += (ds * r.speed * (r.boost ? 1.52 : 1) - r.vs) * accel
      }
    }
    r.x += r.vx * dt
    r.s = Math.max(-5.4, r.s + r.vs * dt)
    if (r.s < 10.7) r.x = clamp(r.x, -7.31, 7.31)
    const previous = r.y
    r.vy -= 25 * dt
    r.y += r.vy * dt
    r.grounded = false
    if (r.y <= 0 && previous >= -0.016 && floorAt(r.x, r.s) && r.vy <= 0) {
      r.grounded = true
      r.y = r.vy = 0
      if (!r.dive) r.usedDive = false
      const next = r.checkpoint + 1
      if (next < checkpoints.length && r.s >= checkpoints[next]) {
        r.checkpoint = next
        if (r.human) this.report('checkpoint')
      }
    }
    if (r.y < -4.2) {
      this.respawn(r)
      return
    }
    this.collide(r)
    if (r.s >= finish && r.y >= 0 && Math.abs(r.x) < 8.1) {
      r.place = ++this.finished
      r.vx = r.vs = r.vy = r.dive = r.stun = 0
      r.y = 0
      if (r.human) this.report('finish')
      else r.s = finish + 3 + Math.random() * 5
    }
  }
  tick(dt, input) {
    this.time += dt
    this.updateObstacles()
    for (const racer of this.racers)
      this.move(racer, racer.human ? input : this.botInput(racer), dt)
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i]
      if (a.place || a.y < 0) continue
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j]
        if (b.place || Math.abs(a.y - b.y) > 1.18) continue
        const dx = a.x - b.x,
          ds = a.s - b.s
        const d = Math.hypot(dx, ds)
        if (d < 0.91 && d > 0.001) {
          const push = ((0.91 - d) * 0.43) / d
          a.x += dx * push
          b.x -= dx * push
          a.s += ds * push
          b.s -= ds * push
        }
      }
    }
  }
}
