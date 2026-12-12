import * as THREE from 'three'
import { palette } from './palette.js'
import { colorOf } from './room.js'
import { finish, turn } from './course.js'

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][n < 11 ? n : 0] || 'th')
}
export function format(seconds) {
  const centiseconds = Math.round(seconds * 100)
  return (
    Math.floor(centiseconds / 6000) +
    ':' +
    ((centiseconds % 6000) / 100).toFixed(2).padStart(5, '0')
  )
}
const nameOf = (racer) => 'P' + (racer.index + 1) + ' · ' + palette[racer.skin][0]

export function standings(race) {
  const order = [...race.racers].sort((a, b) => race.rankOf(a) - race.rankOf(b))
  return order
    .map(
      (r) => `<div class="standing" style="--racer-color:${colorOf(r.skin)}">
    <span>${ordinal(race.rankOf(r))}</span><b>${nameOf(r)}</b>
    <span>${r.place ? format(r.finishTime) : Math.floor(Math.max(0, r.s)) + ' m'}</span></div>`,
    )
    .join('')
}

// Use one WebGL context and one simulation for every pane. The chase transforms
// are per player, so cameras can follow different floors of the same tower.
export function splitScreen(renderer) {
  const container = document.getElementById('screens')
  const point = new THREE.Vector3()
  const panes = []
  let board,
    rows,
    columns,
    nextRefresh = 0
  function reset(race) {
    container.replaceChildren()
    panes.length = 0
    board = null
    nextRefresh = 0
    if (race.playerCount === 1) return
    for (const r of race.racers) {
      const pane = document.createElement('div')
      pane.className = 'pane'
      pane.style.setProperty('--racer-color', colorOf(r.skin))
      pane.innerHTML = `<div class="player-tag"><b>${nameOf(r)}</b><span></span></div>
        <div class="pane-progress"><div><i></i></div><span></span></div>
        <div class="player-arrow"></div><div class="player-message"></div>`
      container.append(pane)
      panes.push({
        rank: pane.querySelector('.player-tag span'),
        meter: pane.querySelector('i'),
        level: pane.querySelector('.pane-progress span'),
        pointer: pane.querySelector('.player-arrow'),
        message: pane.querySelector('.player-message'),
        until: 0,
      })
    }
    if (panes.length === 3) {
      board = document.createElement('div')
      board.className = 'leaderboard'
      container.append(board)
    }
    resize()
  }
  function resize() {
    columns = panes.length === 2 && innerHeight > innerWidth ? 1 : 2
    rows = Math.ceil(panes.length / columns)
    container.style.gridTemplateColumns = 'repeat(' + columns + ',1fr)'
    container.style.gridTemplateRows = 'repeat(' + Math.max(1, rows) + ',1fr)'
  }
  function notify(index, message, until) {
    const pane = panes[index]
    pane.message.textContent = message
    pane.until = until
  }
  function render(view, race, dt, time, room) {
    const w = innerWidth / columns,
      h = innerHeight / rows
    view.resize(w / h)
    renderer.setScissorTest(true)
    for (const [i, pane] of panes.entries()) {
      const r = race.racers[i]
      const x = (i % columns) * w,
        y = innerHeight - (1 + Math.floor(i / columns)) * h
      renderer.setViewport(x, y, w, h)
      renderer.setScissor(x, y, w, h)
      view.update(race, dt, time, i)
      renderer.render(view.scene, view.camera)
      const rank = ordinal(race.rankOf(r))
      const label = room.seats[i]?.link ? rank : 'Auto · ' + rank
      if (pane.rank.textContent !== label) pane.rank.textContent = label
      const level = r.place
        ? format(r.finishTime)
        : r.s < 0
          ? 'Ramp'
          : 'Turn ' + Math.min(16, Math.floor(r.s / turn) + 1) + '/16'
      if (pane.level.textContent !== level) pane.level.textContent = level
      pane.meter.style.width = Math.min(100, Math.max(0, (r.s / finish) * 100)) + '%'
      point.set(r.x, r.y + 2.48, 0).project(view.camera)
      pane.pointer.style.left = (point.x + 1) * 50 + '%'
      pane.pointer.style.top = (1 - point.y) * 50 + '%'
      pane.pointer.hidden = !!r.place
      if (r.place && pane.until !== Infinity)
        notify(i, rank + ' · ' + format(r.finishTime), Infinity)
      if (race.time > pane.until && pane.message.textContent) pane.message.textContent = ''
    }
    if (board && race.time >= nextRefresh) {
      board.innerHTML = '<h3>Standings</h3>' + standings(race)
      nextRefresh = race.time + 0.25
    }
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, innerWidth, innerHeight)
  }
  return { reset, render, resize, notify }
}
