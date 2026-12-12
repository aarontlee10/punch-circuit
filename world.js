import * as THREE from 'three'
import {
  group,
  box,
  ball,
  cylinder,
  robot,
  flat,
  shadow,
  spinner,
  puncher,
  white,
  ink,
  red,
  gold,
} from './models.js'
import { decks, sweeps, punches, pads, checkpoints, finish, floorAt } from './race.js'

const teal = 0x15b5dc,
  purple = 0x714cdf
const paintWhite = flat(0xfffef1)
const skyGradient = document.createElement('canvas')
skyGradient.width = 2
skyGradient.height = 512
const ctx = skyGradient.getContext('2d')
const gradient = ctx.createLinearGradient(0, 0, 0, 512)
gradient.addColorStop(0, '#239cf5')
gradient.addColorStop(0.48, '#64d6ff')
gradient.addColorStop(0.78, '#bbf6ff')
gradient.addColorStop(1, '#e3fffa')
ctx.fillStyle = gradient
ctx.fillRect(0, 0, 2, 512)
const skyTexture = new THREE.CanvasTexture(skyGradient)
skyTexture.colorSpace = THREE.SRGBColorSpace
function cloud(parent, x, y, z, s) {
  const obj = group(parent, x, y, z)
  obj.scale.setScalar(s)
  const foam = 0xf4ffff
  ball(obj, foam, 0, 0, 0, 3.7, 1.02, 1.7)
  ball(obj, foam, -1.65, 0.56, 0, 1.28, 1.18, 1.22)
  ball(obj, foam, 0, 0.9, 0, 1.55, 1.55, 1.42)
  ball(obj, foam, 1.6, 0.4, 0, 1.35, 1, 1.41)
}
function airship(parent, x, y, z, s) {
  const ship = group(parent, x, y, z)
  ship.scale.setScalar(s)
  ball(ship, gold, 0, 0, 0, 2.43, 0.99, 1.05, true)
  for (const side of [-1, 1]) {
    const stripe = cylinder(
      ship,
      white,
      side * 1.28,
      0,
      0,
      side > 0 ? 0.94 : 0.78,
      0.35,
      side > 0 ? 0.78 : 0.94,
    )
    stripe.rotation.z = Math.PI / 2
    stripe.scale.z = 1.06
  }
  box(ship, ink, 0.04, -0.998, 0, 1.18, 0.57, 0.81, 0.166)
  box(ship, teal, 0.05, -1.04, 0.26, 0.866, 0.375, 0.37, 0.154)
  for (const dir of [-1, 1])
    box(ship, red, 2.06, dir * 0.54, 0, 0.96, 0.78, 0.19, 0.085).rotation.z = dir * 0.4
  for (const dir of [-1, 1])
    box(ship, ink, 0, dir * 0.145, 0.998, 0.537, 0.129, 0.09, 0.042).rotation.z = dir * 0.58
  ship.rotation.z = 0.16
  ship.rotation.y = -0.36
  return ship
}
function world() {
  const scene = new THREE.Scene()
  scene.background = skyTexture
  scene.fog = new THREE.FogExp2(0xacebff, 0.015)
  const camera = new THREE.PerspectiveCamera(36, 1, 0.08, 190)
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.17)
  sun.position.set(-6, 11, 7)
  const rim = new THREE.DirectionalLight(0xe5ffff, 1.55)
  rim.position.set(5, 6, -7)
  scene.add(sun, rim, new THREE.HemisphereLight(0xfffaff, 0xc4cfff, 1.78))
  return { scene, camera }
}
function floor(parent, x, y, z, w, d, color) {
  const module = group(parent, x, y, z)
  box(module, ink, 0, -0.93, 0, w - 0.22, 1.24, d - 0.2, 0.32)
  box(module, gold, 0, -0.647, 0, w + 0.01, 0.25, d, 0.114)
  box(module, color, 0, -0.29, 0, w, 0.58, d, 0.2)
  for (const sign of [-1, 1]) {
    box(module, white, sign * (w / 2 - 0.36), 0.003, 0, 0.14, 0.012, d - 0.42)
    for (let i = -d / 2 + 1; i < d / 2 - 0.5; i += 2.5)
      box(module, white, sign * (w / 2 - 0.71), 0.009, i, 0.18, 0.014, 1)
  }
  return module
}
function checks(parent, x, y, z, width, count, rows) {
  const size = width / count
  for (let i = 0; i < count; i++)
    for (let j = 0; j < rows; j++)
      box(
        parent,
        (i + j) % 2 ? paintWhite : ink,
        x + (i - (count - 1) / 2) * size,
        y,
        z + j * size,
        size + 0.003,
        0.018,
        size + 0.003,
      )
}
function arrows(parent, x, y, z, size, color = white) {
  const g = group(parent, x, y, z)
  g.scale.setScalar(size)
  for (const dir of [-1, 1])
    for (let i = 0; i < 2; i++)
      box(g, color, dir * 0.346, 0, i * 0.47, 0.901, 0.023, 0.261).rotation.y = -dir * 0.55
  return g
}
function flag(parent, x, y, z, side, color) {
  const g = group(parent, x, y, z)
  cylinder(g, white, 0, 1.775, 0, 0.064, 3.55)
  ball(g, gold, 0, 3.56, 0, 0.135)
  const banner = box(g, color, side * 0.482, 2.42, 0, 1.02, 1.94, 0.102, 0.05)
  for (const sign of [-1, 1])
    for (let j = 0; j < 2; j++)
      box(banner, white, sign * 0.162, 0.307 - j * 0.41, 0.055, 0.459, 0.148, 0.018).rotation.z =
        -sign * 0.66
  cylinder(g, ink, 0, 0.154, 0, 0.215, 0.31)
  return g
}

export function showroom(selection) {
  const { scene, camera } = world()
  const stage = group(scene)
  const course = group(stage, 0, 0, -1.8)
  course.rotation.y = -0.27
  const deck = floor(course, 1.4, 0, -6.6, 10.9, 23, 0x278fec)
  for (let i = 0; i < 6; i++) {
    box(deck, 0x52baff, 0, 0.003, -10 + i * 3.8, 10, 0.007, 0.038)
  }
  checks(course, 1.4, 0.017, -1.48, 10.1, 20, 2)
  for (const x of [-2.3, 1.3, 4.65]) arrows(course, x, 0.02, -4.85, 1.43)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = 1.4 + side * 5.4
      box(course, i % 2 ? white : gold, x, 0.257, -3.14 - i * 3.29, 0.45, 0.59, 3.27, 0.21)
    }
    flag(course, 1.4 + side * 5.41, 0, -2.34, side, side > 0 ? red : purple)
    flag(course, 1.4 + side * 5.41, 0, -12.1, side, side > 0 ? purple : red)
  }
  const rotor = spinner(course, 4.85)
  rotor.base.position.set(1.4, 0, -8.4)
  shadow(course, 1.4, -8.4, 4, 3)
  const press = puncher(course, -1)
  press.root.position.set(-4.1, 0, -14.2)
  const bridge = group(course, 1.4, 0, -18)
  bridge.rotation.x = 0.18
  floor(bridge, 0, 0, -8, 10.7, 16.2, 0x8759fc)
  for (let i = 0; i < 4; i++) arrows(bridge, 0, 0.02, -2.8 - i * 3.6, 1.6)
  for (const side of [-1, 1]) {
    box(bridge, gold, side * 5.16, 0.24, -8, 0.46, 0.58, 16, 0.21)
    flag(bridge, side * 5, 0, -15, side, red)
  }
  const heroShadow = shadow(stage, 0.09, 0.03, 3.23, 1.72, 0.96)
  const heroBase = group(stage)
  const models = Array.from({ length: 6 }, (_, i) => robot(heroBase, i, true))
  const rivals = []
  for (const [index, x, y, z, scale, yaw] of [
    [1, 3.47, 0.22, -3.96, 0.68, -0.52],
    [2, -2.07, 0.08, -4.15, 0.58, 0.28],
    [3, -0.96, 0.63, -6.7, 0.48, -0.22],
  ]) {
    const bot = robot(stage, index)
    bot.root.position.set(x, y, z)
    bot.root.rotation.y = yaw
    bot.root.scale.setScalar(scale)
    const shade = shadow(stage, x, z, scale * 3, scale * 1.85)
    rivals.push({ bot, y, index, shade })
  }
  const ship = airship(scene, 0, 0, -21, 1.14)
  const clouds = group(scene)
  for (const args of [
    [-16, 2, -17, 1.18],
    [-8, -0.6, -11, 1.16],
    [-16, -5, -22, 2.8],
    [14, 0.5, -16, 1.35],
    [8, -1, -19, 0.94],
    [19, 6.6, -24, 1.45],
    [-23, 6.7, -29, 1.78],
    [1, -5, -36, 3.4],
    [0, -1, -42, 2.25],
    [-5, -3.8, -5, 1.38],
  ])
    cloud(clouds, ...args)
  const confetti = group(scene)
  const pieces = []
  const colors = [red, gold, white, purple, 0x00dfbd, 0xff518d]
  for (let i = 0; i < 56; i++) {
    const chip = box(confetti, colors[i % 6], 0, 0, 0, 0.113, 0.275, 0.035, 0.016)
    pieces.push(chip)
  }
  camera.position.set(0, 3.08, 9)
  const pick = (i) =>
    models.forEach(({ root }, k) => {
      root.visible = k === i
    })
  pick(selection)
  function resize(aspect) {
    const narrow = aspect <= 1
    const size = narrow ? 0.665 : Math.min(1.06, aspect / 1.43)
    camera.aspect = aspect
    camera.fov = narrow ? 40 : 36
    camera.rotation.x = narrow ? -0.176 : -0.166
    camera.updateProjectionMatrix()
    const extent = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 9
    stage.position.x = narrow ? 0 : extent * aspect * 0.2
    stage.position.y = narrow ? 0.046 : 0
    heroBase.scale.setScalar(size)
    heroShadow.scale.set(3.23 * size, 1.72 * size, 1)
    ship.position.x = narrow ? -4 : extent * aspect * 0.093 * 3.25
    ship.scale.setScalar(narrow ? 0.63 : 1.05)
    rivals.forEach(({ bot, shade }, i) => {
      bot.root.visible = shade.visible = narrow ? i === 1 : aspect >= 1.45 || i !== 1
      if (i === 0) {
        bot.root.position.x = shade.position.x = Math.min(3.7, aspect * 2.06)
      }
    })
    pieces.forEach((chip, i) => {
      const x = ((i * 0.61803399 + 0.032) % 1) - 0.5
      const y = ((i * 0.32367 + 0.015) % 1) - 0.5
      chip.position.set(x * extent * aspect * 1.31, 1.58 + y * extent * 1.29, -2.55)
      chip.visible = !(x > 0.026 && x < 0.29 && Math.abs(y) < 0.33)
      chip.scale.setScalar(0.55 + (i % 9) * 0.089)
    })
  }
  function update(t, index) {
    heroBase.rotation.y = -0.39 + Math.sin(t * 0.91) * 0.08
    heroBase.position.y = 0.115 + 0.06 * Math.sin(t * 3.5)
    models[index].animate(t, 0, 0, 0, 1)
    rivals.forEach(({ bot, y, index }) => {
      bot.animate(t + index, 0, 0.2, 0, 0.82)
      bot.root.position.y = y + Math.sin(t * 3.5 + index) * 0.072
    })
    rotor.axle.rotation.y = t * 0.65
    press.extend(2.8 + Math.sin(t * 1.7) * 1.52)
    ship.position.y = 5.24 + 0.22 * Math.sin(t)
    clouds.position.x = Math.sin(t * 0.19) * 0.44
    pieces.forEach((chip, i) => {
      chip.rotation.set(i + t * 0.5, i * 4 + t * 0.71, i * 8 + t * 0.31)
      chip.position.z = -2.55 + 0.35 * Math.sin(t * 0.7 + i * 22)
    })
    confetti.position.y = 0.115 * Math.sin(t * 1.12)
  }
  return { scene, camera, update, resize, pick }
}

// A draw call can render a whole set of matching track markings or cloud lobes.
function batchScenery(parent) {
  parent.updateMatrixWorld(true)
  const batches = new Map()
  parent.traverse((obj) => {
    if (!obj.isMesh || obj.material.transparent) return
    const key = [
      obj.geometry.id,
      obj.material.id,
      Math.floor(obj.matrixWorld.elements[14] / 45),
    ].join()
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(obj)
  })
  for (const objects of batches.values()) {
    if (objects.length < 3) continue
    const { geometry, material } = objects[0]
    const instances = new THREE.InstancedMesh(geometry, material, objects.length)
    objects.forEach((obj, i) => {
      instances.setMatrixAt(i, obj.matrixWorld)
      obj.removeFromParent()
    })
    parent.add(instances)
  }
}

export function stadium() {
  const { scene, camera } = world()
  const track = group(scene)
  const scenery = group(scene)
  for (const [from, to, width, x, color] of decks) {
    floor(track, x, 0, -(from + to) / 2, width, to - from, color)
    if (to - from > 10) {
      for (let s = from + 4; s < to - 1; s += 4)
        box(track, 0x7dccff, x, 0.004, -s, width - 1.9, 0.01, 0.036)
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      box(track, i % 2 ? white : gold, side * 7.82, 0.32, 5 - i * 3, 0.49, 0.69, 2.99, 0.216)
    for (const z of [6, 24, 55, 83, 111, 139, 163, 185, finish])
      flag(track, side * 7.74, 0, -z, side, z % 2 ? purple : red)
  }
  checks(track, 0, 0.018, -4.6, 15, 30, 2)
  for (const x of [-4.45, 0, 4.45]) arrows(track, x, 0.018, -8.1, 1.51)
  for (const pos of checkpoints.slice(1)) {
    box(track, 0x35fed4, 0, 0.025, -pos, 15.66, 0.035, 0.44)
    for (const x of [-5, 0, 5]) arrows(track, x, 0.032, -pos - 1.42, 0.95)
  }
  for (const [x, s] of pads) {
    box(track, ink, x, 0.021, -s, 3.68, 0.097, 3.61, 0.042)
    box(track, 0x12edcf, x, 0.079, -s, 3.45, 0.056, 3.38, 0.024)
    arrows(track, x, 0.129, -s - 0.35, 1.53, ink)
  }
  batchScenery(track)
  const rotors = sweeps.map(([s, length]) => {
    const rotor = spinner(track, length)
    rotor.base.position.z = -s
    shadow(track, 0, -s, 3.55, 3.2)
    rotor.shade = shadow(track, 0.08, -s + 0.095, length * 2.48, 1.44, 0.64)
    return rotor
  })
  const presses = punches.map(([s, side]) => {
    const press = puncher(track, side)
    press.shade = shadow(track, 0, -s, 3.4, 4.2, 0.7)
    press.root.position.set(side * 8.03, 0, -s)
    return press
  })
  checks(track, 0, 0.021, -finish - 1.3, 15, 24, 4)
  for (const sign of [-1, 1]) {
    box(track, ink, sign * 7.2, 3.21, -finish, 0.85, 6.42, 0.91, 0.31)
    for (let i = 0; i < 6; i++)
      box(track, i % 2 ? white : red, sign * 7.2, 0.5 + i, -finish, 0.94, 0.99, 0.99, 0.16)
  }
  box(track, ink, 0, 6.38, -finish, 15.6, 2.15, 1, 0.31)
  checks(track, 0, 0.013, -finish - 5, 15, 24, 2)
  const label = document.createElement('canvas')
  label.width = 1024
  label.height = 152
  const pen = label.getContext('2d')
  pen.fillStyle = '#ffdd34'
  pen.font = '138px "Lilita One"'
  pen.textAlign = 'center'
  pen.fillText('FINISH', 512, 123)
  const map = new THREE.CanvasTexture(label)
  map.colorSpace = THREE.SRGBColorSpace
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 1.86),
    new THREE.MeshBasicMaterial({ map, transparent: true }),
  )
  sign.position.set(0, 6.4, -finish + 0.514)
  track.add(sign)
  for (let i = 0; i < 44; i++) {
    const side = i % 2 ? 1 : -1
    cloud(
      scenery,
      side * (15 + ((i * 13) % 31)),
      -6 + Math.sin(i * 9) * 5,
      -i * 5.91 + 7,
      1.66 + (i % 4) * 0.66,
    )
  }
  batchScenery(scenery)
  const ships = []
  for (let i = 0; i < 6; i++)
    ships.push(
      airship(scenery, (i % 2 ? 1 : -1) * (14 + (i % 3) * 6), 6 + (i % 3) * 2, -22 - i * 38, 1.3),
    )
  const characters = []
  const wake = Array.from({ length: 16 }, (_, i) => {
    const streak = box(
      scene,
      i % 2 ? paintWhite : flat(0x4ffff0),
      0,
      0,
      0,
      0.072,
      0.075,
      0.89,
      0.032,
    )
    streak.visible = false
    return streak
  })
  const particles = []
  for (let i = 0; i < 65; i++) {
    const piece = box(
      scene,
      [red, gold, white, purple, 0x28e3cc][i % 5],
      0,
      0,
      0,
      0.12,
      0.23,
      0.033,
    )
    piece.visible = false
    particles.push(piece)
  }
  function start(racers) {
    while (characters.length) {
      const { model, shade } = characters.pop()
      scene.remove(model.root, shade)
      shade.material.dispose()
    }
    for (const racer of racers) {
      const model = robot(scene, racer.skin, racer.human)
      model.root.scale.setScalar(racer.human ? 0.68 : 0.615)
      const shade = shadow(scene, 0, 0, 2.31, 1.48)
      characters.push({ model, shade })
    }
    camera.position.set(0, 5.2, 8.3)
  }
  function resize(aspect) {
    camera.aspect = aspect
    camera.fov = aspect < 1 ? 72 : 56
    camera.updateProjectionMatrix()
  }
  function update(race, dt, t) {
    const hero = race.racers[0]
    const end = hero.place > 0
    for (let i = 0; i < characters.length; i++) {
      const { model, shade } = characters[i]
      const r = race.racers[i]
      const speed = Math.hypot(r.vx, r.vs)
      const inAir = r.y > 0.06
      const dive = Math.max(0, Math.min(1, r.dive * 9))
      model.root.position.set(r.x, r.y, -r.s)
      model.root.visible = r.s > hero.s - 7 && r.s < hero.s + 45
      const targetYaw = r.place ? 0 : Math.PI - Math.atan2(r.vx, Math.max(0, r.vs))
      model.root.rotation.y =
        r.stun > 0 ? t * 14 : r.vs < -0.6 ? Math.atan2(r.vx, -r.vs) : targetYaw
      model.root.rotation.z = r.stun > 0 ? -0.46 : 0
      model.animate(
        t + i * 4.3,
        inAir ? 0 : Math.min(1, speed * 0.117),
        inAir ? 1 : 0,
        dive,
        r.place ? 0.48 : 0,
      )
      shade.position.set(r.x, 0.031, -r.s)
      shade.visible = model.root.visible && r.y >= -0.03 && floorAt(r.x, r.s)
      shade.material.opacity = 0.83 / (1 + Math.max(0, r.y) * 0.62)
    }
    for (const [i, rotor] of rotors.entries()) {
      rotor.axle.rotation.y = race.angles[i]
      rotor.shade.rotation.z = race.angles[i]
    }
    for (const [i, press] of presses.entries()) {
      press.extend(race.extensions[i])
      press.shade.position.x = punches[i][1] * (8.03 - race.extensions[i])
    }
    const chase = camera.position
    const smoothing = 1 - Math.exp(-dt * 8)
    chase.x += (hero.x * 0.84 - chase.x) * smoothing
    chase.y += (5.08 + Math.max(hero.y, 0) * 0.39 - chase.y) * smoothing
    chase.z = -hero.s + (end ? 6.2 : 7.88)
    camera.lookAt(chase.x * 0.91, 1.12 + Math.max(0, hero.y) * 0.23, -hero.s - (end ? 0 : 3.85))
    camera.updateMatrixWorld()
    ships.forEach((ship, i) => {
      ship.position.y = 6 + (i % 3) * 2 + Math.sin(t + i)
    })
    wake.forEach((streak, i) => {
      streak.visible = (hero.dive > 0 || hero.boost > 0) && !end
      if (!streak.visible) return
      const age = (t * 3.8 + i / 16) % 1
      const side = i % 2 ? 1 : -1
      streak.position.set(
        hero.x + side * (0.42 + 0.58 * age),
        hero.y + 0.4 + 0.45 * Math.sin(i * 3.6),
        -hero.s + 0.63 + age * 3.86,
      )
      streak.scale.setScalar(1 - age)
      streak.rotation.y = side * 0.16
    })
    particles.forEach((piece, i) => {
      piece.visible = end
      if (end) {
        piece.position.set(
          hero.x + Math.sin(i * 12) * 4,
          7 - ((i * 0.213 + t * 2.8) % 7),
          -hero.s + Math.cos(i) * 3.4,
        )
        piece.rotation.set(i + t * 2, i * 5 + t * 3, t + i * 2)
      }
    })
  }
  return { scene, camera, resize, start, update }
}
