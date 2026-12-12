import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from './room.js'
import { Race } from './race.js'
import { finish } from './course.js'

const idle = { x: 0, s: 0 }
const run = { x: 0, s: 1 }
const step = 1 / 120

test('lobby assigns four distinct robots and skips taken colors', () => {
  const room = new Room()
  for (let i = 0; i < 4; i++) room.join({}, 'player' + i, 5)
  assert.deepEqual(
    room.seats.map((s) => s.skin),
    [5, 0, 1, 2],
  )
  assert.ok(room.join({}, 'extra', 5).error)
  room.cycle(0, 1)
  assert.equal(room.seats[0].skin, 3)
  room.drop(room.seats[0])
  assert.equal(room.seats[0].token, 'player1')
})

test('a locked room clears dropped inputs and preserves racer ownership on reconnect', () => {
  const room = new Room()
  const a = room.join({}, 'a', 1).seat
  const b = room.join({}, 'b', 1).seat
  room.locked = true
  room.cycle(1, 1)
  assert.equal(b.skin, 2)
  assert.ok(room.join({}, 'extra', 1).error)
  Object.assign(b, { x: 1, jump: true })
  room.drop(b)
  assert.equal(b.x, 0)
  assert.equal(b.jump, false)
  room.drop(a)
  assert.ok(room.join({}, 'extra', 1).error)
  assert.equal(room.join({}, 'b', 4).seat, b)
  assert.equal(room.seats[1], b)
  assert.equal(b.skin, 2)
  room.unlock()
  assert.deepEqual(room.seats, [b])
})

test('refreshing a controller before the timeout replaces the old link in place', () => {
  const room = new Room()
  let closed = false
  const { seat } = room.join(
    {
      close() {
        closed = true
      },
    },
    'tab',
    1,
  )
  room.locked = true
  const replacement = {}
  assert.equal(room.join(replacement, 'tab', 0).seat, seat)
  assert.equal(seat.link, replacement)
  assert.equal(closed, true)
  assert.equal(room.seats.length, 1)
})

test('solo still has twelve computer opponents', () => {
  const race = new Race(3)
  assert.equal(race.racers.length, 13)
  assert.equal(race.racers.filter((r) => r.human).length, 1)
  race.tick(step, run)
  assert.ok(race.racers[0].s > 0)
})
test('four independent inputs use one start and one clock', () => {
  const events = []
  const race = new Race(0, (event, i) => events.push([event, i]), [0, 1, 2, 3])
  assert.equal(race.racers.length, 4)
  assert.ok(race.racers.every((r) => r.s === 0 && r.human))
  race.tick(step, [idle, { ...run, jump: true }, { ...idle, dive: true }, { x: 1, s: 0 }])
  const [a, b, c, d] = race.racers
  assert.equal(a.s, 0)
  assert.ok(b.s > 0 && b.y > 0 && !b.dive)
  assert.ok(c.dive > 0)
  assert.ok(d.vx > 0 && !d.dive)
  assert.deepEqual(events, [
    ['jump', 1],
    ['dive', 2],
  ])
  assert.equal(race.time, step)
})
test('a missing controller uses autopilot until input returns', () => {
  const race = new Race(0, undefined, [0, 1])
  for (let i = 0; i < 120; i++) race.tick(step, [null, idle])
  const [a, b] = race.racers
  assert.ok(a.s > 0)
  assert.equal(b.s, 0)
  const speed = a.vs
  race.tick(step, [idle, idle])
  assert.ok(a.vs < speed)
})
test('each finisher keeps their own time while other racers continue', () => {
  const events = []
  const race = new Race(
    0,
    (event, i) => {
      if (event === 'finish') events.push(i)
    },
    [0, 1, 2],
  )
  const [a, b, c] = race.racers
  for (const racer of [b, c, a]) {
    racer.s = finish - 0.001
    racer.vs = 9
    race.tick(step, [run, run, run])
    assert.equal(race.finished, events.length)
  }
  assert.deepEqual(events, [1, 2, 0])
  assert.equal(race.rank, 3)
  assert.equal(race.rankOf(b), 1)
  assert.equal(race.rankOf(c), 2)
  assert.ok(b.finishTime < c.finishTime && c.finishTime < a.finishTime)
})
