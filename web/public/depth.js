// Perspective scenes for the interactive story. The exported images and the
// underlying accessible charts stay independent of the transition layers.
import { motion } from './signal.js'

const { sin, cos, PI } = Math
const clamp = v => Math.max(0, Math.min(1, v))
const smooth = v => clamp(v) ** 2 * (3 - 2 * clamp(v))

function surface(canvas, width, height) {
  const scale = Math.min(2, devicePixelRatio, Math.sqrt(2400000 / (width * height)))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  return ctx
}

// Travel through a valley of wire contours. Project world-space cross sections
// from far to near, moving the camera along the valley's depth axis.
export function flyThrough() {
  if (motion.matches) return
  const canvas = document.createElement('canvas')
  canvas.className = 'flight'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)
  const w = canvas.clientWidth, h = canvas.clientHeight
  const ctx = surface(canvas, w, h)
  const focal = Math.max(.78 * w, .84 * h)
  const start = performance.now()
  function frame(now) {
    const t = clamp((now - start) / 1060)
    if (t === 1 || motion.matches || !canvas.isConnected) {
      canvas.remove()
      return
    }
    const travel = 7 * smooth(t)
    const horizon = h * (.56 - .25 * smooth(t))
    const eye = .85 + .68 * smooth((t - .55) / .45)
    const center = w * (.5 + .08 * sin(2*PI*t))
    canvas.style.opacity = smooth(t / .36) * smooth((1-t) / .48)
    ctx.fillStyle = '#030303'
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    const glow = ctx.createRadialGradient(center,horizon,0,center,horizon,.6*h)
    glow.addColorStop(0, '#ff51033d')
    glow.addColorStop(1, '#ff410000')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    for (let j = 108; j >= 0; j--) {
      const index = Math.floor(travel * 8) + j
      const z = index / 8
      const depth = z - travel
      if (depth < .28) continue
      const k = focal / depth
      const energy = smooth((13-depth)/9)
      ctx.beginPath()
      for (let i = 0; i <= 128; i++) {
        const x = (i / 128 * 1.12 - .06) * w
        const u = (x - center)/k
        const ridge = 1.24 + .39*sin(u*2+z*1.9) + .24*cos(u*4-z*2.8) + .08*sin(9*u+z*6)
        const height = ridge * smooth((Math.abs(u+.17*sin(z*2))-.12)/1.65) + .05*sin(u*6+z*2)
        ctx.lineTo(x, horizon + k*(eye-height))
      }
      ctx.lineWidth = (index%8 ? .7 : 1.6) + energy*.52
      ctx.strokeStyle = 'rgba(255,' + (index%8 ? 68 : 148) + ',18,' + (.035+energy*.69) + ')'
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
    requestAnimationFrame(frame)
  }
  frame(start)
}

export function project(x, y, z, tilt, yaw, distance) {
  const across = x*cos(yaw) - y*sin(yaw)
  const along = x*sin(yaw) + y*cos(yaw)
  const depth = along*sin(tilt) + z*cos(tilt)
  const scale = distance / (distance - depth)
  return [across*scale, (along*cos(tilt)-z*sin(tilt))*scale, scale]
}

// The final camera position maps each pillar onto its precise SVG circle.
// Use the visible layout to support the two half-years on a phone.
export function raiseCalendar(chart, direction) {
  const box = chart.getBoundingClientRect()
  const w = box.width, h = box.height
  const dots = []
  for (const svg of chart.querySelectorAll('svg')) {
    const rect = svg.getBoundingClientRect()
    if (!rect.width) continue
    const k = rect.width / svg.viewBox.baseVal.width
    for (const dot of svg.querySelectorAll('circle')) {
      const r = dot.r.baseVal.value
      dots.push({
        x: rect.left - box.left + k*dot.cx.baseVal.value - w/2,
        y: rect.top - box.top + k*dot.cy.baseVal.value - h/2,
        r: r*k, color: dot.getAttribute('fill'),
        height: Math.max(0, (r-2.3)/4.4) * Math.min(w*.23, h*.86)
      })
    }
  }
  const canvas = document.createElement('canvas')
  canvas.className = 'pillars'
  canvas.setAttribute('aria-hidden','true')
  chart.append(canvas)
  const cw = canvas.clientWidth, ch = canvas.clientHeight
  const ctx = surface(canvas, cw, ch)
  ctx.translate(cw/2, ch/2)
  chart.classList.add('projected')
  let id
  function finish() {
    cancelAnimationFrame(id)
    chart.classList.remove('projected')
    chart.style.removeProperty('--reveal')
    canvas.remove()
  }
  const start = performance.now()
  function frame(now) {
    const t = clamp((now-start)/1240)
    if (t >= 1 || motion.matches || !canvas.isConnected) return finish()
    const p = 1-smooth((t-.36)/.59)
    const tilt = p*1.06
    const yaw = direction*p*Math.min(.23, h/w*.62)
    const blend = smooth((t-.83)/.17)
    chart.style.setProperty('--reveal', blend)
    ctx.clearRect(-cw/2, -ch/2, cw, ch)
    ctx.globalAlpha = (1-blend)*smooth(t/.18)
    // Fit the entire tilted field inside the chart, even on narrow screens.
    let halfWidth = 1, top = 0, bottom = 0
    const pillars = dots.map(({x,y,r,height,color}) => {
      const lift = height*p*smooth((t-.13)/.25)
      const [bx,by] = project(x,y,0,tilt,yaw,w*1.32)
      const [tx,ty,s] = project(x,y,lift,tilt,yaw,w*1.32)
      halfWidth = Math.max(halfWidth,Math.abs(bx)+r*s,Math.abs(tx)+r*s)
      top = Math.min(top,ty-r*s)
      bottom = Math.max(bottom,by+r*s)
      return {bx,by,tx,ty,s,lift,r,color}
    })
    const fit = Math.min(1,(cw-2)/(2*halfWidth),(ch-2)/(bottom-top))
    ctx.save()
    ctx.scale(fit,fit)
    const offset = -(top+bottom)*.5*smooth(p*3)
    for (const {bx,by,tx,ty,s,lift,r,color} of pillars) {
      if (lift > .1) {
        ctx.strokeStyle = '#ff4d0877'
        ctx.lineWidth = Math.max(1,r*s*1.12)
        ctx.beginPath()
        ctx.moveTo(bx,by+offset)
        ctx.lineTo(tx,ty+offset)
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.fillStyle = color
      ctx.arc(tx,ty+offset,r*s,0,2*PI)
      ctx.fill()
    }
    ctx.restore()
    id = requestAnimationFrame(frame)
  }
  frame(start)
  return finish
}

// A bundle of closed curves wound around a torus. The persona sets the
// winding, and the activity profile changes the thickness of the bundle.
export function strands(profile, seed) {
  const lines = []
  const wind = 3 + 2*(seed%3)
  for (let j=0; j<32; j++) {
    const line = []
    const phi = j*2*PI/32
    for (let i=0; i<224; i++) {
      const a = i*2*PI/224
      const d = profile[Math.floor(i/224*profile.length)]
      const radius = .105+.066*d
      const ring = .69 + .24*cos(wind*a) + radius*cos(phi+3*a)
      line.push([ring*cos(2*a), ring*sin(2*a), .36*sin(wind*a) + radius*sin(phi+3*a)])
    }
    lines.push(line)
  }
  return lines
}

export function spinOrbit(canvas, lines, direction) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const ctx = surface(canvas,w,h)
  const size = .415*Math.min(w,h)
  ctx.translate(w/2,h/2)
  const start = performance.now()
  let id, last = -Infinity
  const colors = Array.from({length:18}, (_,i) =>
    'rgba(255,'+(42+6*i)+','+(6+2*i)+','+(.13+i*.035)+')')
  function frame(now) {
    if (!canvas.isConnected) return
    const elapsed = motion.matches ? 1200 : now-start
    if (!motion.matches) id = requestAnimationFrame(frame)
    if (!motion.matches && elapsed>1100 && now-last<30) return
    last = now
    const intro = 1-smooth(elapsed/1050)
    const angle = elapsed*.00042 + direction*intro*1.65
    const tilt = .58 + .5*sin(elapsed*.00064) - intro*1.29
    const ca=cos(angle), sa=sin(angle), ct=cos(tilt), st=sin(tilt)
    ctx.clearRect(-w/2,-h/2,w,h)
    ctx.globalCompositeOperation = 'lighter'
    const paths = colors.map(()=>new Path2D())
    for (const line of lines) {
      let prevX,prevY
      for(let i=0;i<=line.length;i++) {
        const [x,y,z] = line[i%line.length]
        const side = ca*x+sa*z
        const back = ca*z-sa*x
        const depth = st*y+ct*back
        const scale = size*3.8/(3.8-depth+intro*2)
        const px = side*scale, py = (ct*y-st*back)*scale
        if(i) {
          const path = paths[Math.min(17,Math.max(0,Math.floor(9+8*depth)))]
          path.moveTo(prevX,prevY)
          path.lineTo(px,py)
        }
        prevX=px
        prevY=py
      }
    }
    for (const [i,path] of paths.entries()) {
      ctx.strokeStyle = colors[i]
      ctx.lineWidth = .72 + .039*i
      ctx.stroke(path)
    }
  }
  frame(start)
  return () => cancelAnimationFrame(id)
}
