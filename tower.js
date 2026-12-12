import * as THREE from 'three'
import {
  group,
  box,
  cylinder,
  ball,
  shadow,
  spinner,
  puncher,
  ink,
  white,
  gold,
  red,
  flat,
} from './models.js'
import { radius, slope, turn, finish, stages, sections, segmentAt, center } from './course.js'

export function place(obj, x, s, y = 0) {
  const angle = s / radius
  obj.position.set((radius + x) * Math.cos(angle), s * slope + y, -(radius + x) * Math.sin(angle))
  obj.rotation.order = 'YXZ'
  obj.rotation.y = angle
  return obj
}

function mount(parent, x, s, y = 0) {
  const frame = place(group(parent), x, s, y)
  frame.rotation.x = Math.atan((slope * radius) / (radius + x))
  return frame
}

// Form a continuous helical road. Each ribbon shares the collision surface's
// radius, height and angular coordinate, including the undersides seen in a fall.
const roadMaterial = new THREE.MeshPhongMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
  flatShading: true,
})
function ribbon(parent, deck, color) {
  const { from, to, width } = deck
  const half = width / 2
  const coords = [],
    colors = [],
    indices = [],
    offsets = []
  function vertex(x, s, y, tint) {
    const a = s / radius
    coords.push((radius + x) * Math.cos(a), s * slope + y, -(radius + x) * Math.sin(a))
    offsets.push(Math.cos(a), -Math.sin(a))
    const c = new THREE.Color(tint)
    colors.push(c.r, c.g, c.b)
  }
  function quad(a, b, c, d, tint) {
    const i = coords.length / 3
    for (const point of [a, b, c, d]) vertex(...point, tint)
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
  const steps = Math.ceil(to - from)
  for (let i = 0; i < steps; i++) {
    const a = from + ((to - from) * i) / steps,
      b = from + ((to - from) * (i + 1)) / steps
    const stripe = (l, r, y, tint) => quad([l, a, y], [r, a, y], [l, b, y], [r, b, y], tint)
    stripe(-half, half, 0, color)
    for (const side of [-1, 1]) {
      const edge = side * half
      stripe(edge - side * 0.38, edge - side * 0.23, 0.015, white)
      if (i % 3 === 0) stripe(edge - side * 0.81, edge - side * 0.56, 0.018, white)
      for (const [y1, y2, tint] of [
        [0, -0.26, color],
        [-0.26, -0.53, gold],
        [-0.53, -1.26, ink],
      ]) {
        quad([edge, a, y1], [edge, a, y2], [edge, b, y1], [edge, b, y2], tint)
      }
    }
    if (i % 4 === 0)
      quad(
        [-half + 0.95, a, 0.01],
        [half - 0.95, a, 0.01],
        [-half + 0.95, a + 0.036, 0.01],
        [half - 0.95, a + 0.036, 0.01],
        0x8adbff,
      )
    stripe(-half, half, -1.26, ink)
  }
  for (const s of [from, to]) {
    quad([-half, s, 0], [half, s, 0], [-half, s, -1.26], [half, s, -1.26], ink)
    const line = s === to ? to - 0.36 : from + 0.36
    quad([-half, s, 0], [half, s, 0], [-half, s, -0.32], [half, s, -0.32], gold)
    if (to - from < 30)
      quad(
        [-half, line, 0.02],
        [half, line, 0.02],
        [-half, line + 0.16, 0.02],
        [half, line + 0.16, 0.02],
        gold,
      )
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const surface = new THREE.Mesh(geo, roadMaterial)
  parent.add(surface)
  const position = geo.attributes.position
  function shift(x) {
    for (let i = 0; i < position.count; i++) {
      position.setX(i, coords[3 * i] + offsets[2 * i] * x)
      position.setZ(i, coords[3 * i + 2] + offsets[2 * i + 1] * x)
    }
    position.needsUpdate = true
  }
  if (deck.amplitude) surface.frustumCulled = false
  shift(deck.x)
  return deck.amplitude ? (time) => shift(center(deck, time)) : null
}

function arch(parent, s, name, accent) {
  const frame = mount(parent, 0, s)
  for (const side of [-1, 1]) {
    box(frame, ink, side * 7.55, 3.25, 0, 0.72, 6.5, 0.8, 0.22)
    for (let i = 0; i < 6; i++)
      box(frame, i % 2 ? white : accent, side * 7.55, i + 0.5, 0, 0.81, 0.95, 0.87, 0.15)
  }
  box(frame, ink, 0, 6.38, 0, 16.2, 2.15, 1, 0.32)
  box(frame, accent, 0, 7.49, 0, 15.6, 0.15, 0.65, 0.06)
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 136
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffdf2b'
  ctx.font = '108px "Lilita One"'
  ctx.textAlign = 'center'
  ctx.fillText(name.toUpperCase(), 512, 106, 984)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 1.86),
    new THREE.MeshBasicMaterial({ map, transparent: true }),
  )
  sign.position.set(0, 6.38, 0.51)
  frame.add(sign)
}
function obstacle(parent, o, arrows) {
  const frame = mount(parent, 0, o.s)
  if (o.kind === 'spin') {
    const rotor = spinner(frame, 7.5)
    shadow(frame, 0, 0, 3.7, 3.3)
    const shade = shadow(frame, 0.08, 0.095, 18, 1.44, 0.62)
    return () => {
      rotor.axle.rotation.y = shade.rotation.z = o.angle
    }
  }
  if (o.kind === 'punch') {
    const press = puncher(frame, o.side)
    press.root.position.x = o.side * 8.03
    const shade = shadow(frame, 0, 0, 3.4, 4.2)
    return () => {
      press.extend(o.amount)
      shade.position.x = o.side * (8.03 - o.amount)
    }
  }
  if (o.kind === 'bumper') {
    const drum = group(frame, o.x, 0, 0)
    cylinder(drum, ink, 0, 0.1, 0, 1.6, 0.2)
    cylinder(drum, red, 0, 0.72, 0, 1.48, 1.17)
    cylinder(drum, white, 0, 0.75, 0, 1.5, 0.23)
    cylinder(drum, gold, 0, 1.31, 0, 1.45, 0.15)
    cylinder(drum, red, 0, 1.393, 0, 0.93, 0.025)
    cylinder(drum, white, 0, 1.41, 0, 0.48, 0.028)
  }
  if (o.kind === 'gate') {
    box(frame, ink, 0, 0.035, 0, 15.82, 0.058, 0.32)
    const block = group(frame)
    box(block, ink, 0, 1.52, 0, 4.61, 3.04, 1.4, 0.29)
    box(block, red, 0, 1.66, 0, 4.68, 2.75, 1.58, 0.35)
    for (const side of [-1, 1]) {
      const arrow = arrows(block, side * 1.11, 1.66, 0.81, 1)
      arrow.rotation.order = 'ZXY'
      arrow.rotation.x = Math.PI / 2
      arrow.rotation.z = (-side * Math.PI) / 2
    }
    return () => {
      block.position.x = o.x
    }
  }
  if (o.kind === 'hurdle') {
    const width = o.x === 0 ? 15.6 : 5.96
    box(frame, red, o.x, 0.58, 0, width, 0.85, 0.64, 0.26)
    for (let x = -width / 2 + 0.6; x < width / 2 - 0.2; x += 1.25)
      box(frame, white, o.x + x, 0.58, 0, 0.31, 0.86, 0.66, 0.12)
    for (const side of [-1, 1])
      box(frame, ink, o.x + side * (width / 2 - 0.16), 0.5, 0, 0.41, 1.02, 0.79, 0.14)
  }
  if (o.kind === 'wind') {
    const fan = group(frame, -o.side * 7.85, 2.1, 0)
    fan.rotation.y = (o.side * Math.PI) / 2
    box(fan, ink, 0, 0, 0, 4.53, 4.46, 0.64, 0.39)
    const ring = cylinder(fan, white, 0, 0, 0.38, 1.99, 0.23)
    ring.rotation.x = Math.PI / 2
    const blades = group(fan, 0, 0, 0.52)
    for (let i = 0; i < 3; i++)
      box(blades, 0x27c6ed, 0, 0, 0, 3.7, 0.54, 0.14, 0.068).rotation.z = (i * Math.PI) / 3
    ball(blades, gold, 0, 0, 0.1, 0.47)
    for (const z of [-4, 0, 4])
      for (const x of [-3.6, 0, 3.6])
        arrows(mount(parent, x, o.s + z, 0.046), 0, 0, 0, 1.15, white).rotation.y =
          (-o.side * Math.PI) / 2
    return (t) => {
      blades.rotation.z = t * 7 * o.side
    }
  }
}

function buildSection(parent, section, helpers) {
  const { arrows, checks, flag } = helpers
  const { start, decks, stage, color, type } = section
  const road = group(parent)
  const props = group(parent)
  const updates = []
  for (const deck of decks) {
    const move = ribbon(road, deck, deck.amplitude ? 0x9e56e5 : color)
    if (move) updates.push(move)
  }
  for (const gap of section.gaps) {
    const frame = mount(props, 0, gap.at - 1.25, 0.052)
    if (!decks.find((d) => d.to === gap.at)?.amplitude) arrows(frame, 0, 0, 0, 1.08, gold)
  }
  if (start === 0) checks(mount(props, 0, 4), 0, 0.02, -0.6, 15, 24, 2)
  if (start === finish - 48) {
    checks(mount(props, 0, finish), 0, 0.025, -1.3, 15, 24, 4)
    arch(props, finish, 'Finish', red)
  }
  if (start > 0 && start % (turn * 2) === 0) arch(props, start + 1, stages[stage][0], color)
  if (start >= 0) {
    const flags = mount(props, 0, start + 3)
    for (const side of [-1, 1]) flag(flags, side * 7.71, 0, 0, side, side === 1 ? red : 0x784adb)
    if (type !== 'final') arrows(mount(props, 0, start + 4, 0.05), 0, 0, 0, 1.06)
  }
  for (const pad of section.pads) {
    const frame = mount(props, pad.x, pad.s, 0.055)
    box(frame, ink, 0, 0, 0, 3.68, 0.097, 3.61, 0.042)
    box(frame, 0x12edcf, 0, 0.057, 0, 3.45, 0.056, 3.38, 0.024)
    arrows(frame, 0, 0.105, -0.35, 1.53, ink)
  }
  for (const o of section.obstacles) {
    const update = obstacle(props, o, arrows)
    if (update) updates.push(update)
  }
  return { road, props, updates }
}

export function tower(scene, helpers) {
  const root = group(scene)
  const built = new Map()
  const shaft = group(root)
  cylinder(shaft, 0x2663b5, 0, 135, 0, 7.6, 350, 7.6, 20)
  for (let i = -1; i < 18; i++) {
    cylinder(shaft, ink, 0, i * 18, 0, 9.4, 1.1, 9.4, 24)
    cylinder(shaft, i % 2 ? gold : white, 0, i * 18 + 0.8, 0, 9, 0.5, 9, 24)
  }
  function update(hero, time) {
    // Hide distant layers and the ledge above a falling player so the camera
    // can follow the entire drop without looking through the road surface.
    const relative = hero.s + Math.min(0, hero.y) / slope
    const first = segmentAt(relative - turn - 58)
    const last = segmentAt(relative + 140)
    for (let i = first; i <= last; i++) {
      if (!built.has(i)) built.set(i, buildSection(root, sections[i], helpers))
    }
    for (const [i, chunk] of built) {
      const diff = sections[i].start - hero.s
      const overhead = hero.y < -2.4 && diff >= -75 && diff < 70
      chunk.road.visible = i >= first && i <= last && !overhead
      chunk.props.visible = chunk.road.visible && (diff >= -64 || hero.falling || diff < -105)
      if (chunk.road.visible) for (const fn of chunk.updates) fn(time)
    }
    root.rotation.y = -hero.s / radius
    root.position.set(-radius, -hero.s * slope, 0)
  }
  return { root, update }
}
