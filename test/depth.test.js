import test from 'node:test'
import assert from 'node:assert/strict'
import { project, strands } from '../web/public/depth.js'

test('a settled calendar projects exactly onto its SVG, including split years', () => {
  for (const width of [280, 330, 1080, 1900]) {
    for (const x of [-width/2, 0, width/2]) {
      const [px, py, scale] = project(x, 95, 0, 0, 0, width*1.32)
      assert.equal(px, x)
      assert.equal(py, 95)
      assert.equal(scale, 1)
    }
  }
})

test('calendar pillars rise toward the viewer and mirror on reverse navigation', () => {
  const [x,y,k] = project(110, 32, 57, 1.06, .17, 440)
  const [rx,ry,rk] = project(-110, 32, 57, 1.06, -.17, 440)
  assert.equal(x, -rx)
  assert.equal(y, ry)
  assert.equal(k, rk)
  const [,base,scale] = project(110, 32, 0, 1.06, .17, 440)
  assert.ok(y < base)
  assert.ok(k > scale)
})

test('profile and persona shape the orbit without crossing the camera plane', () => {
  const lines = strands([0, 0.55, 1], 1)
  assert.notDeepEqual(lines[0], strands([1, 1, 1], 1)[0])
  assert.notDeepEqual(lines[0], strands([0, 0.55, 1], 2)[0])
  for (const line of lines) {
    for (const point of line) assert.ok(Math.hypot(...point) < 1.25)
  }
})
