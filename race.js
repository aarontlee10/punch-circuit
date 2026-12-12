import {
  animateSection,
  sections,
  clamp,
  segmentAt,
  stageAt,
  finish,
  floorAt,
  turn,
  rise,
  radius,
  platformAt,
  center,
} from './course.js'

function racer(index, skin, playerCount) {
  const row = Math.floor((index - 1) / 4)
  const lane = (index - 1) % 4
  const human = index < playerCount
  const x =
    playerCount > 1
      ? (index - (playerCount - 1) / 2) * 3.25
      : index === 0
        ? 0
        : (lane - 1.5) * 3.13 + (row === 1 ? 0.35 : 0)
  const s = human ? 0 : 2.48 - row * 2.48
  return {
    human,
    index,
    finishTime: 0,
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
    stage: 0,
    falling: false,
    place: 0,
    falls: 0,
    lane: x,
    phase: Math.random() * 6.28,
    speed: human ? 10.75 : 8.25 + Math.random() * 2.2,
    delay: Math.random() * 0.55,
    reaction: Math.random(),
    avoidAt: -1,
    lastPad: null,
  }
}

export class Race {
  constructor(skin, report = () => {}, skins = [skin]) {
    this.report = report
    this.playerCount = skins.length
    this.racers = skins.map((choice, i) => racer(i, choice, skins.length))
    if (skins.length === 1) {
      for (let i = 1; i < 13; i++) this.racers.push(racer(i, (skin + 1 + ((i - 1) % 5)) % 6, 1))
    }
    this.time = 0
    this.finished = 0
    this.updateObstacles()
  }
  get rank() {
    return this.rankOf(this.racers[0])
  }
  rankOf(hero) {
    return hero.place || 1 + this.racers.filter((other) => other.place || other.s > hero.s).length
  }
  updateObstacles() {
    for (const section of sections) animateSection(section, this.time)
  }
  botInput(r) {
    if (this.time < r.delay) return { x: 0, s: 0 }
    const section = sections[segmentAt(r.s)]
    let lane = r.lane + Math.sin(r.s * 0.211 + r.phase) * 0.86
    const sign = Math.sign(r.lane) || 1
    const next = sections[segmentAt(r.s + 7)]
    const layout = next !== section && next.type === 'fork' ? next : section
    if (layout.type === 'fork') lane = sign * 3.35
    if (['islands', 'weave', 'bridges', 'ferry'].includes(layout.type)) lane = r.lane * 0.08
    if (section.type === 'weave') {
      const pos = r.s - section.start
      const side = Math.sign(section.decks[1].x)
      lane = side * (pos < 15.5 || pos > 26 ? 3.65 : -3.65)
    }
    if (layout.type === 'slalom') lane = sign * 3.54
    if (layout.type === 'wind') lane = 0
    let jump =
      r.grounded &&
      section.gaps.some(({ at }) => at - r.s > -0.2 && at - r.s < 1.5 + r.reaction * 0.71)
    for (const o of section.obstacles) {
      const ahead = o.s - r.s
      if (o.kind === 'punch' && ahead > -1 && ahead < 10) lane = -o.side * 4.17 + r.lane * 0.24
      if (o.kind === 'gate' && ahead > -1.2 && ahead < 10) {
        const future = Math.sin((this.time + ahead / r.speed) * o.speed + o.phase) * o.side
        lane = (future > 0 ? -1 : 1) * 4.5
      }
      if (
        o.kind === 'bumper' &&
        ahead > 0 &&
        ahead < 4.1 &&
        Math.abs(r.x - o.x) < 2.1 &&
        r.grounded
      )
        jump = true
      if (o.kind === 'hurdle' && ahead > 0 && ahead < 3.65 && r.grounded) jump = true
      if (o.kind !== 'spin' || Math.abs(ahead) > 7.7) continue
      if (r.falls >= 2 || Math.abs(lane) < 2.25) lane = sign * 2.75
      const angle = o.angle + o.speed * o.side * 0.23
      const nearBar = Math.abs((2.14 - ahead) * Math.cos(angle) - r.x * Math.sin(angle)) < 1.17
      if (nearBar && r.grounded && r.avoidAt !== o.s && Math.sin(r.phase + o.s + r.falls) > -0.56) {
        jump = true
        r.avoidAt = o.s
      }
    }
    if (r.falling) lane = 0
    return { x: clamp((lane - r.x) * 0.43, -0.92, 0.92), s: 1, jump }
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
    if (r.human) this.report('hit', r.index)
  }
  collide(r, dt) {
    const section = sections[segmentAt(r.s)]
    for (const o of section.obstacles) {
      const delta = r.s - o.s
      if (Math.abs(delta) > 10.5) continue
      // Resolve contacts in the same tangent frame used by the 3D obstacle.
      const along = (radius + r.x) * Math.sin(delta / radius)
      const lateral = (radius + r.x) * Math.cos(delta / radius) - radius
      if (o.kind === 'wind' && Math.abs(along) < 8) {
        r.x += o.side * (r.grounded ? 3.5 : 5.25) * dt
        continue
      }
      if (o.kind === 'spin') {
        const distance = Math.hypot(along, lateral)
        if (distance < 1.19 && r.y < 1.36) {
          const side = Math.sign(r.x) || 1
          r.x += side * (1.195 - distance)
          r.vx = side * 3
        }
        if (r.y > 1.05 || r.grace > 0) continue
        const u = Math.cos(o.angle),
          v = Math.sin(o.angle)
        const span = clamp(lateral * u + along * v, -7.5, 7.5)
        if (Math.hypot(lateral - span * u, along - span * v) < 0.747) {
          const dir = Math.sign(o.side * span) || 1
          this.hit(r, -v * dir * 11, u * dir * 10 - 2.35)
        }
      }
      if (o.kind === 'punch' && Math.abs(along) < 1.62 && r.y < 2.31) {
        const contact = 8.03 - o.amount - 1.03
        if (r.x * o.side > contact && r.x * o.side < 8.5) {
          r.x = o.side * contact
          this.hit(r, -o.side * 11.2, -1.7)
        }
      }
      if (
        o.kind === 'hurdle' &&
        Math.abs(along) < 0.65 &&
        r.y < 1.03 &&
        Math.abs(r.x - o.x) < (o.x === 0 ? 7.96 : 3.16)
      ) {
        this.hit(r, 0, -4)
      }
      if (o.kind === 'bumper' && r.y < 1.32 && Math.hypot(r.x - o.x, along) < 1.83) {
        this.hit(r, (Math.sign(r.x - o.x) || 1) * 8.6, -2.8)
      }
      if (o.kind === 'gate' && Math.abs(along) < 1.1 && Math.abs(r.x - o.x) < 2.65 && r.y < 2.95) {
        this.hit(r, (Math.sign(r.x - o.x) || 1) * 9.5, -3.25)
      }
    }
    for (const pad of section.pads) {
      if (
        r.grounded &&
        r.lastPad !== pad &&
        Math.abs(r.x - pad.x) < 1.85 &&
        Math.abs(r.s - pad.s) < 1.78
      ) {
        r.lastPad = pad
        r.boost = 0.86
        if (r.human) this.report('boost', r.index)
      }
    }
  }
  // A turn spans exactly one revolution. Changing coordinates here keeps the
  // same world position, velocity and camera while dropping to the track below.
  land(r, previous) {
    r.grounded = false
    if (r.y > 0 || r.vy > 0) return
    if (previous >= -0.016 && floorAt(r.x, r.s, this.time)) {
      r.grounded = true
      r.y = r.vy = 0
      if (!r.dive) r.usedDive = false
      const stage = stageAt(r.s)
      if (r.falling) {
        r.falling = false
        r.grace = 1.1
        r.lastPad = null
        r.avoidAt = -1
        if (r.human) this.report('land', r.index)
      } else if (stage > r.stage && r.human) this.report('stage', r.index)
      r.stage = stage
      return
    }
    if (r.y < -0.35 && !r.falling) {
      r.falling = true
      r.falls++
      if (r.human) this.report('fall', r.index)
    }
    if (r.y <= -rise) {
      r.s = Math.max(0, r.s) - turn
      r.y += rise
      this.land(r, previous + rise)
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
        if (r.human) this.report('jump', r.index)
      }
      if (input.dive && !r.usedDive && r.y > -0.18) {
        r.usedDive = true
        r.dive = 0.4
        r.coyote = 0
        r.vx = dx * 15
        r.vs = (ds || (!dx ? 1 : 0)) * 15
        r.vy = Math.max(2.95, r.vy * 0.45)
        r.grounded = false
        if (r.human) this.report('dive', r.index)
      }
      if (!r.dive) {
        const accel = 1 - Math.exp(-dt * (r.grounded ? 16 : 6.6))
        r.vx += (dx * r.speed - r.vx) * accel
        r.vs += (ds * r.speed * (r.boost ? 1.52 : 1) - r.vs) * accel
      }
    }
    if (r.grounded) {
      const platform = platformAt(r.x, r.s, this.time - dt)
      if (platform?.amplitude) r.x += center(platform, this.time) - center(platform, this.time - dt)
    }
    r.x += r.vx * dt
    r.s = Math.max(-turn + 1, r.s + r.vs * dt)
    if (r.s < 11 && !r.falling) r.x = clamp(r.x, r.s < 0 ? -11.5 : -7.3, r.s < 0 ? 11.5 : 7.3)
    // Airflow at the outer edges nudges a tumbling racer back over the tower.
    if (r.falling) {
      r.s = Math.max(0, r.s)
      if (Math.abs(r.x) > 6.5) r.x -= Math.sign(r.x) * Math.min(Math.abs(r.x) - 6.5, dt * 14.5)
      r.x = clamp(r.x, -10.5, 10.5)
    }
    const previous = r.y
    r.vy = Math.max(-23, r.vy - 25 * dt)
    r.y += r.vy * dt
    this.land(r, previous)
    if (!r.falling && r.y >= -0.1) this.collide(r, dt)
    if (r.s >= finish && !r.falling && r.y >= 0 && Math.abs(r.x) < 8.1) {
      r.place = ++this.finished
      r.finishTime = this.time
      r.vx = r.vs = r.vy = r.dive = r.stun = 0
      r.y = 0
      if (r.human) this.report('finish', r.index)
      else r.s = finish + 3 + Math.random() * 5
    }
  }
  tick(dt, input) {
    this.time += dt
    this.updateObstacles()
    for (const racer of this.racers) {
      const controls = Array.isArray(input) ? input[racer.index] : input
      this.move(racer, racer.human && controls ? controls : this.botInput(racer), dt)
    }
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i]
      if (a.place || a.y < 0 || a.falling) continue
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j]
        if (b.place || b.falling || Math.abs(a.y - b.y) > 1.18) continue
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
