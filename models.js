import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const ink = 0x172952,
  white = 0xfffdf4,
  red = 0xff314b,
  gold = 0xffc314
export const palette = [
  ['Spark', 0xffbb05, 0xff3042, 0x49faff],
  ['Blitz', 0x8753ff, 0x37eccc, 0xfaff7c],
  ['Echo', 0x00dbcd, 0xff5d45, 0x75f8ff],
  ['Pip', 0xff4f89, 0xffca02, 0x94fff8],
  ['Comet', 0x4b91ff, 0xfa3756, 0x92ffdb],
  ['Dash', 0x9edc18, 0x6644ff, 0xffff98],
]
const materials = new Map()
const geometries = new Map()
export function material(color, shiny = false) {
  if (color.isMaterial) return color
  const key = color + '-' + shiny
  if (!materials.has(key)) {
    materials.set(
      key,
      new THREE.MeshPhongMaterial({
        color,
        shininess: shiny ? 75 : 34,
        specular: shiny ? 0x555766 : 0x161824,
      }),
    )
  }
  return materials.get(key)
}
function geometry(key, create) {
  if (!geometries.has(key)) geometries.set(key, create())
  return geometries.get(key)
}
export function group(parent, x = 0, y = 0, z = 0) {
  const obj = new THREE.Group()
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function mesh(parent, geo, color, x, y, z, shiny) {
  const obj = new THREE.Mesh(geo, material(color, shiny))
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export function box(parent, color, x, y, z, w, h, d, r = 0, shiny = false) {
  const geo = geometry(['box', w, h, d, r].join(), () =>
    r ? new RoundedBoxGeometry(w, h, d, r > 0.15 ? 4 : 2, r) : new THREE.BoxGeometry(w, h, d),
  )
  return mesh(parent, geo, color, x, y, z, shiny)
}
export function ball(parent, color, x, y, z, w, h = w, d = w, shiny = false) {
  const geo = geometry('sphere', () => new THREE.SphereGeometry(1, 28, 18))
  const obj = mesh(parent, geo, color, x, y, z, shiny)
  obj.scale.set(w, h, d)
  return obj
}
export function cylinder(parent, color, x, y, z, r, h, r2 = r, segments = 32) {
  const geo = geometry(
    ['cyl', r, h, r2, segments].join(),
    () => new THREE.CylinderGeometry(r, r2, h, segments),
  )
  return mesh(parent, geo, color, x, y, z)
}
export function flat(color) {
  return new THREE.MeshBasicMaterial({ color })
}
const dark = 0x12213e,
  rubber = 0x253960
const face = new THREE.MeshPhongMaterial({ color: 0x07132e, shininess: 40, specular: 0x252c4b })
const glints = flat(0xffffff)
const shadowCanvas = document.createElement('canvas')
shadowCanvas.width = shadowCanvas.height = 128
const ctx = shadowCanvas.getContext('2d')
const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
gradient.addColorStop(0, 'rgba(12,31,78,.68)')
gradient.addColorStop(0.52, 'rgba(12,31,78,.44)')
gradient.addColorStop(1, 'rgba(12,31,78,0)')
ctx.fillStyle = gradient
ctx.fillRect(0, 0, 128, 128)
const shadeMap = new THREE.CanvasTexture(shadowCanvas)
export function shadow(parent, x, z, w, d, opacity = 0.75) {
  const obj = mesh(
    parent,
    geometry('shadow', () => new THREE.PlaneGeometry(1, 1)),
    new THREE.MeshBasicMaterial({ map: shadeMap, transparent: true, opacity, depthWrite: false }),
    x,
    0.022,
    z,
  )
  obj.rotation.x = -Math.PI / 2
  obj.scale.set(w, d, 1)
  return obj
}

export function robot(parent, index, detailed = false) {
  const [, paint, trim, lights] = palette[index]
  const root = group(parent)
  const torso = group(root, 0, 1, 0)
  const head = group(torso, 0, 0.92, 0)
  const lit = flat(lights)
  box(torso, paint, 0, -0.02, 0, 0.97, 0.91, 0.78, 0.29, true)
  box(torso, rubber, 0, -0.38, 0, 0.84, 0.24, 0.72, 0.11)
  box(torso, white, 0, -0.01, 0.362, 0.58, 0.46, 0.13, 0.095)
  box(torso, ink, 0, 0, 0.425, 0.39, 0.25, 0.044, 0.022)
  for (let i = 0; i < 3; i++) box(torso, lit, (i - 1) * 0.095, 0, 0.45, 0.055, 0.135, 0.012)
  box(torso, ink, 0, 0.01, -0.41, 0.67, 0.61, 0.24, 0.105)
  box(torso, trim, 0, 0.02, -0.51, 0.51, 0.45, 0.08, 0.039)
  for (let i = -1; i <= 1; i++)
    box(torso, white, i * 0.115, 0.015, -0.558, 0.057, 0.21, 0.025, 0.012)
  box(torso, trim, 0, 0.361, 0, 1.13, 0.235, 0.94, 0.114, true)
  const scarf = group(torso, 0.3, 0.345, -0.31)
  box(scarf, trim, 0.35, 0.01, -0.28, 1.02, 0.23, 0.15, 0.062).rotation.y = 0.58
  const tail = box(scarf, trim, 0.997, 0.121, -0.586, 0.57, 0.22, 0.138, 0.052)
  tail.rotation.z = 0.42
  tail.rotation.y = 0.25
  box(head, paint, 0, 0.08, 0, 1.76, 1.29, 1.27, 0.39, true)
  box(head, 0xdbe4ed, 0, 0.028, 0.334, 1.598, 1.054, 0.739, 0.325)
  box(head, dark, 0, 0.025, 0.39, 1.533, 0.997, 0.69, 0.31)
  box(head, face, 0, 0.024, 0.435, 1.42, 0.86, 0.66, 0.3)
  const eyes = []
  for (const side of [-1, 1]) {
    const eye = box(head, lit, side * 0.287, 0.064, 0.767, 0.153, 0.345, 0.045, 0.022)
    ball(eye, lit, 0, 0.145, 0, 0.077, 0.074, 0.024)
    ball(eye, lit, 0, -0.145, 0, 0.077, 0.074, 0.024)
    eyes.push(eye)
    if (detailed) {
      ball(head, glints, side * 0.287 - 0.021, 0.176, 0.793, 0.03, 0.047, 0.009)
      for (let i = 0; i < 3; i++)
        box(
          head,
          0xeb6273,
          side * 0.46 + (i - 1) * 0.043,
          -0.137,
          0.75,
          0.023,
          0.067,
          0.02,
          0.009,
        ).rotation.z = -0.3
    }
    const ear = group(head, side * 0.864, 0.01, 0)
    ear.rotation.z = Math.PI / 2
    cylinder(ear, dark, 0, 0, 0, 0.323, 0.14)
    cylinder(ear, paint, 0, -side * 0.093, 0, 0.273, 0.115)
    cylinder(ear, white, 0, -side * 0.155, 0, 0.152, 0.03)
    cylinder(ear, trim, 0, -side * 0.178, 0, 0.086, 0.024)
  }
  const aerial = group(head, 0.15, 0.7, -0.11)
  aerial.rotation.z = -0.24
  cylinder(aerial, dark, 0, 0.18, 0, 0.047, 0.38)
  cylinder(aerial, rubber, 0, 0.04, 0, 0.122, 0.129, 0.15)
  ball(aerial, trim, 0, 0.438, 0, 0.169, 0.169, 0.169, true)
  ball(aerial, glints, -0.052, 0.508, 0.134, 0.041, 0.045, 0.026)
  for (let i = -1; i <= 1; i++)
    box(head, dark, 0.137 * i, -0.087, -0.637, 0.071, 0.286, 0.028, 0.014)
  if (detailed) {
    const smile = new THREE.TorusGeometry(0.106, 0.022, 8, 20, Math.PI * 0.77)
    mesh(head, smile, lit, 0, -0.115, 0.77).rotation.z = Math.PI * 1.115
    for (let i = 0; i < 2; i++)
      box(head, white, -0.49 + i * 0.137, 0.699, 0.197, 0.079, 0.044, 0.356, 0.019)
  }
  const limbs = []
  for (const side of [-1, 1]) {
    const arm = group(torso, side * 0.524, 0.171, 0)
    ball(arm, rubber, 0, 0, 0, 0.184)
    cylinder(arm, dark, 0, -0.217, 0, 0.118, 0.4)
    cylinder(arm, white, 0, -0.309, 0, 0.18, 0.117)
    box(arm, paint, 0, -0.55, 0, 0.448, 0.492, 0.495, 0.19, true)
    ball(arm, paint, -side * 0.145, -0.495, 0.179, 0.136)
    const leg = group(torso, side * 0.276, -0.382, 0)
    cylinder(leg, dark, 0, -0.195, 0, 0.126, 0.42)
    cylinder(leg, white, 0, -0.278, 0, 0.167, 0.166)
    box(leg, paint, 0, -0.448, 0.078, 0.476, 0.37, 0.678, 0.152, true)
    box(leg, rubber, 0, -0.582, 0.074, 0.48, 0.145, 0.674, 0.069)
    box(leg, trim, 0, -0.57, 0.413, 0.339, 0.073, 0.03, 0.014)
    limbs.push({ arm, leg, side })
  }
  function animate(t, stride = 0, jump = 0, dive = 0, pose = 0) {
    const wave = Math.sin(t * 12)
    torso.position.y =
      1.044 + Math.sin(t * 3.5) * 0.025 + Math.abs(wave) * stride * 0.074 - dive * 0.44
    torso.rotation.x = 0.19 * stride + 1.29 * dive
    torso.rotation.z = pose * 0.087 + wave * stride * 0.06
    head.rotation.z = 0.045 * Math.sin(t * 3) + pose * 0.065
    head.rotation.x = -0.07 + Math.sin(t * 3) * 0.032
    scarf.rotation.x = Math.sin(t * 8) * 0.17 + 0.23 * stride
    aerial.rotation.z = -0.25 + 0.084 * Math.sin(t * 5)
    for (const eye of eyes) eye.scale.y = t % 4.13 < 0.11 ? 0.085 : 1
    for (const { arm, leg, side } of limbs) {
      const run = wave * stride * side
      arm.rotation.x = run * 0.98 + pose * side * 1.06 - dive * 2.54
      arm.rotation.z =
        side * (0.35 + 0.07 * Math.sin(t * 4) + jump * 1.05 + pose * (side === 1 ? 0.63 : 0.32))
      leg.rotation.x = -run * 0.92 - jump * (side === 1 ? 0.89 : -0.45) - pose * side * 0.88
      leg.rotation.z = side * (0.12 + pose * 0.15)
    }
  }
  return { root, torso, head, animate }
}

export function spinner(parent, length) {
  const base = group(parent)
  cylinder(base, ink, 0, 0.105, 0, 1.02, 0.21)
  cylinder(base, gold, 0, 0.6, 0, 0.81, 1.05)
  const axle = group(base, 0, 0.74, 0)
  box(axle, red, 0, 0, 0, length * 2, 0.64, 0.68, 0.29, true)
  for (const side of [-1, 1]) {
    for (let x = 1.4; x < length - 0.4; x += 1.25)
      box(axle, white, x * side, 0, 0, 0.32, 0.659, 0.704, 0.145).rotation.z = 0.004
    ball(axle, red, side * (length - 0.11), 0, 0, 0.47, 0.47, 0.47, true)
  }
  cylinder(base, ink, 0, 1.066, 0, 0.85, 0.15)
  cylinder(base, gold, 0, 1.245, 0, 0.765, 0.24)
  cylinder(base, white, 0, 1.38, 0, 0.43, 0.04)
  return { base, axle }
}
export function puncher(parent, side) {
  const root = group(parent)
  const base = group(root)
  box(base, ink, 0, 1.27, 0, 1.45, 2.54, 2.34, 0.26)
  box(base, gold, 0, 1.35, 0, 1.54, 1.92, 2.41, 0.23)
  for (const z of [-1.21, 1.21])
    for (let i = -1; i <= 1; i++)
      box(base, ink, 0, 1.35 + i * 0.51, z, 1.1, 0.215, 0.022).rotation.z = 0.28
  const piston = group(root, 0, 1.18, 0)
  const shaft = cylinder(root, rubber, 0, 1.18, 0, 0.43, 1)
  shaft.rotation.z = Math.PI / 2
  box(piston, red, 0, 0, 0, 1.45, 2.2, 2.72, 0.46, true)
  box(piston, 0xb61b45, side * 0.55, 0, 0, 0.61, 1.922, 2.51, 0.27)
  box(piston, white, side * 0.44, 0, 0, 0.22, 2.17, 2.72, 0.11)
  for (const z of [-1.364, 1.364])
    for (const dir of [-1, 1])
      box(piston, white, -side * 0.06, dir * 0.21, z, 0.59, 0.169, 0.03, 0.01).rotation.z =
        side * dir * 0.72
  function extend(distance) {
    piston.position.x = -side * distance
    shaft.position.x = piston.position.x * 0.5
    shaft.scale.y = distance
  }
  return { root, extend }
}
