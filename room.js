import { palette } from './palette.js'

export const maxPlayers = 4
export const colorOf = (skin) => '#' + palette[skin][1].toString(16).padStart(6, '0')

// A seat owns the input and robot. Its connection may be replaced during a race.
export class Room {
  seats = []
  locked = false

  get connected() {
    return this.seats.some((seat) => seat.link)
  }

  join(link, token, firstSkin) {
    let seat = this.seats.find((s) => token && s.token === token)
    if (!seat && this.locked) {
      const missing = this.seats.filter((s) => !s.link)
      if (missing.length === 1) seat = missing[0]
      else return { error: 'Race in progress. Join when the lobby reopens.' }
    }
    if (!seat) {
      if (this.seats.length >= maxPlayers) return { error: 'All four players have joined.' }
      let skin = firstSkin
      while (this.seats.some((s) => s.skin === skin)) skin = (skin + 1) % palette.length
      seat = { skin }
      this.seats.push(seat)
    }
    const previous = seat.link
    Object.assign(seat, {
      asleep: false,
      token,
      link,
      x: 0,
      s: 0,
      jump: false,
      dive: false,
      lastSeen: performance.now(),
      lastState: '',
    })
    previous?.close()
    return { seat }
  }
  drop(seat) {
    Object.assign(seat, { link: null, x: 0, s: 0, jump: false, dive: false })
    if (!this.locked) this.seats = this.seats.filter((s) => s !== seat)
  }
  unlock() {
    this.locked = false
    this.seats = this.seats.filter((s) => s.link)
  }
  cycle(index, delta) {
    const seat = this.seats[index]
    if (!seat || this.locked) return
    do {
      seat.skin = (seat.skin + delta + palette.length) % palette.length
    } while (this.seats.some((other) => other !== seat && other.skin === seat.skin))
  }
  clearInputs() {
    for (const seat of this.seats) Object.assign(seat, { x: 0, s: 0, jump: false, dive: false })
  }
}
