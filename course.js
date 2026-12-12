export const segmentLength = 48
export const turn = 4 * segmentLength
export const rise = 18
export const slope = rise / turn
export const radius = turn / (2 * Math.PI)
export const stages = [
  ['Launch Bay', 0x258af2, 0x04bedc, 'spin boost slalom hurdles fork punch spin islands'],
  ['Piston Works', 0xfe7341, 0xe64972, 'punch slalom gates boost hurdles double fork weave'],
  ['Tidal Steps', 0x02b6cb, 0x308bf4, 'islands weave ferry gates fork hurdles slalom double'],
  ['Neon Narrows', 0x9653e9, 0x4a6cee, 'weave gates spin slalom bridges punch ferry rush'],
  ['Gust Garden', 0x12b999, 0x44a7cf, 'wind fork hurdles double gates wind bridges ferry'],
  ['Gravity Park', 0xf2528c, 0x9456da, 'rush islands slalom wind ferry weave double gates'],
  ['Thunder Loop', 0x4965dd, 0xb44cdb, 'double bridges wind rush weave gates islands punch'],
  ['Sunrise Summit', 0xfa8040, 0xe24572, 'ferry double rush bridges gates wind weave final'],
]
export const finish = stages.length * 2 * turn
export const segmentAt = (s) =>
  Math.max(0, Math.min(sections.length - 1, Math.floor(s / segmentLength) + 4))
export const stageAt = (s) => Math.max(0, Math.min(stages.length - 1, Math.floor(s / (turn * 2))))
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

// Four apron segments below the start form a continuous recovery path up to the grid.
export const sections = []
const layouts = stages.flatMap((stage) => stage[3].split(' '))
for (let i = -4; i < layouts.length; i++) {
  const start = i * segmentLength
  const stage = stageAt(start)
  const color = i < 0 ? 0x149dc7 : stages[stage][1 + (i % 2)]
  const type = layouts[i] ?? 'return'
  const section = { start, type, stage, color, decks: [], obstacles: [], gaps: [], pads: [] }
  const mirror = (stage + i) % 2 === 0 ? 1 : -1
  function deck(from, to, width = 16, x = 0, amplitude = 0) {
    section.decks.push({
      from: start + from,
      to: start + to,
      width,
      x: x * mirror,
      amplitude,
      phase: i * 1.62 + from,
    })
  }
  function gap(at, length) {
    section.gaps.push({ at: start + at, length })
  }
  function hazard(kind, at, x = 0, side = 1) {
    const difficulty = stage / 7
    section.obstacles.push({
      kind,
      s: start + at,
      x: x * mirror,
      side: side * mirror,
      phase: i * 1.14 + at * 0.56,
      speed: 1.1 + difficulty * 0.78,
      angle: 0,
      amount: 0,
    })
  }
  function boost(at, x = 0) {
    section.pads.push({ s: start + at, x: x * mirror })
  }
  switch (type) {
    case 'return':
      deck(0, 48, 24)
      for (const at of [7, 22, 37]) for (const x of [-5, 0, 5]) boost(at, x)
      break
    case 'islands':
      deck(0, 12)
      deck(15.2, 26, 10.6, -2.5)
      deck(29.3, 40, 10.6, 2.5)
      deck(40, 48)
      gap(12, 3.2)
      gap(26, 3.3)
      break
    case 'fork':
      deck(0, 9)
      for (const side of [-1, 1]) deck(9, 39, 6.1, side * 4.8)
      deck(39, 48)
      hazard('hurdle', 20, -4.8)
      hazard('bumper', 26, 5.6)
      boost(30, -4.8)
      break
    case 'weave':
      deck(0, 9)
      deck(9, 19, 10.5, -2.75)
      deck(19, 30, 9.5, 3.25)
      deck(30, 40, 10.5, -2.75)
      deck(40, 48)
      hazard('bumper', 15, -0.6)
      hazard('bumper', 26, 1.3)
      hazard('bumper', 36, -1.1)
      break
    case 'bridges':
      deck(0, 10)
      deck(10, 24, 6.4, -2.4)
      deck(27.6, 39, 7.2, 1.8)
      deck(39, 48)
      gap(24, 3.6)
      boost(42)
      break
    case 'ferry':
      deck(0, 10)
      deck(13, 24, 8.9, 0, 3.25)
      deck(27, 38, 9.5, 0, 2.85)
      deck(38, 48)
      gap(10, 3)
      gap(24, 3)
      break
    default:
      deck(0, type === 'final' ? 61 : 48)
  }
  switch (type) {
    case 'spin':
      hazard('spin', 19)
      boost(34, -4)
      boost(34, 4)
      break
    case 'double':
      hazard('spin', 13)
      hazard('spin', 35, 0, -1)
      break
    case 'punch':
      hazard('punch', 10, 0, -1)
      hazard('punch', 23)
      hazard('punch', 36, 0, -1)
      break
    case 'boost':
      for (const x of [-4, 0, 4]) boost(9, x)
      hazard('hurdle', 26)
      boost(39)
      break
    case 'gates':
      hazard('gate', 11)
      hazard('gate', 25, 0, -1)
      hazard('gate', 39)
      break
    case 'hurdles':
      for (const at of [10, 24, 38]) hazard('hurdle', at)
      break
    case 'wind':
      hazard('wind', 13, 0, -1)
      hazard('wind', 34)
      hazard('hurdle', 25)
      break
    case 'slalom':
      for (let j = 0; j < 4; j++) {
        const x = j % 2 === 0 ? -1 : 1
        hazard('bumper', 9 + j * 10, x * 1.4)
        hazard('bumper', 9 + j * 10, x * 5.7)
      }
      break
    case 'rush':
      boost(5)
      hazard('spin', 17)
      hazard('gate', 33)
      boost(42, 3)
      break
    case 'final':
      hazard('spin', 12)
      hazard('punch', 25)
      for (const x of [-4, 0, 4]) boost(35, x)
      break
  }
  sections.push(section)
}

export function center(deck, time) {
  return deck.x + deck.amplitude * Math.sin(time * 1.27 + deck.phase)
}
export function platformAt(x, s, time = 0) {
  const section = sections[segmentAt(s)]
  return section.decks.find(
    (d) =>
      s >= d.from - 0.06 && s <= d.to + 0.06 && Math.abs(x - center(d, time)) <= d.width / 2 + 0.09,
  )
}
export function floorAt(x, s, time = 0) {
  return Boolean(platformAt(x, s, time))
}
export function animateSection(section, time) {
  for (const o of section.obstacles) {
    const phase = time * o.speed + o.phase
    if (o.kind === 'spin') o.angle = phase * o.side
    if (o.kind === 'punch')
      o.amount = 1.41 + 8.38 * clamp((Math.sin(phase * 1.61) + 0.08) * 1.55, 0, 1)
    if (o.kind === 'gate') o.x = 5.42 * Math.sin(phase) * o.side
  }
}
