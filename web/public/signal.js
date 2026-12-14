// One sample per calendar day. Keep the exact counts for inspection, while
// smoothing only the curves between peaks for the projected terrain.
export function series(stats) {
  const {year,daily} = stats
  const start=Date.UTC(year,0,1)
  return Array.from({length:(Date.UTC(year+1,0,1)-start)/86400000},(_,i)=>{
    const day=new Date(start+i*86400000).toISOString().slice(0,10)
    return {day,n:daily[day]||0}
  })
}
// Keep the calendar annual, but give a short burst of activity room on the
// cover and poster. Label both edges whenever we zoom in.
export function activityWindow(days) {
  const first = days.findIndex(d => d.n > 0)
  if (first < 0) return days
  let last = days.length - 1
  while (!days[last].n) last--
  const span = last - first + 1
  if (span > days.length / 2) return days
  const width = Math.max(21, span + 12)
  const start = Math.max(0, Math.min(days.length - width, first - Math.floor((width - span) / 2)))
  return days.slice(start, start + width)
}

const gauss=x=>Math.exp(-x*x)
const {sin,cos,PI}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
const examplePeaks=[
  [.09,.03,.037],[.15,.06,.035],[.24,.08,.054],[.35,.20,.047],
  [.42,.14,.039],[.49,.30,.055],[.6,.39,.052],[.68,.49,.058],
  [.79,.93,.067],[.87,.45,.05],[.95,.5,.045],[1,.45,.05]
]
export function terrain(data) {
  const sample=!data
  if(sample){
    data=series({year:2025,daily:{}})
    for(const [i,d] of data.entries()){
      const x=i/364
      d.n=Math.round(11*Math.max(...examplePeaks.map(([m,h,w])=>h*gauss((x-m)/w))) * (.68+.23*sin(113*x)+.09*cos(63*x)))
    }
    data[288].n=11
  }
  const max=Math.max(...data.map(d=>d.n),1)
  const peak=Math.max(0,data.findIndex(d=>d.n===max))
  const values=data.map(d=>Math.sqrt(d.n/max))
  const spread = Math.min(1, Math.max(.18, data.length / 180))
  const profile=Float32Array.from(values,(v,i)=>{
    const x=i/(values.length-1)
    if(sample){
      const m=Math.max(...examplePeaks.map(([mu,h,w])=>h*gauss((x-mu)/w)))
      return (0.34*m+0.66*examplePeaks.reduce((a,[mu,h,w])=>a+h*gauss((x-mu)/w),0)+0.15*x)*
        (1+0.048*sin(151*x)+0.03*sin(98*x+1)+0.014*cos(293*x))
    }
    let envelope=0,local=0
    for(let j=Math.max(i-22,0);j<=Math.min(i+22,values.length-1);j++){
      envelope=Math.max(envelope,values[j]*gauss((i-j)/(8*spread)))
      local+=values[j]*gauss((i-j)/(3*spread))
    }
    return .57*envelope+.24*local/Math.max(1,5.32*spread)+.19*v
  })
  const high=Math.max(.001,...profile)
  for(let i=0;i<profile.length;i++)profile[i]=profile[i]/high
  return {data,profile,peak}
}

// Draw a stack of luminous contours. Coordinates are shared by the still
// poster, the video and the interactive surface, including its cursor.
export function drawSignal(ctx,w,h,model,layers=86){
  const p=model.profile, n=p.length-1
  const steps=Math.max(420,Math.ceil(w/1.7))
  const sample=x=>{
    const v=clamp(x)*n, i=Math.floor(v)
    // A cubic spline rounds the short-window contours between daily samples.
    const a=p[i-1] ?? p[i], b=p[i], c=p[i+1] ?? b, d=p[i+2] ?? c
    const t=v-i
    return clamp(b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(3*(b-c)+d-a))))
  }
  const floor=h*.974, scale=h*.925
  const crest=x=>floor-scale*sample(x)
  ctx.save()
  ctx.clearRect(0,0,w,h)
  ctx.globalCompositeOperation='lighter'
  // A warm bloom around the crest. Thin cores are painted last.
  for(let j=layers-1;j>=0;j--){
    const z=j/(layers-1)
    const path=new Path2D()
    for(let i=0;i<=steps;i++){
      const x=i/steps
      const offset=z*(.018*sin(14*x+4*z)+.031*sin(7*x+2*z)+.016*sin(27*x-6*z))
      const y=sample(x+offset)
      const fold=sin(PI*z)*(.11*sin(27*x-7*z)+.083*cos(43*x+9*z)+.06*sin(64*x-11*z)+.023*sin(115*x+3*z))
      const height=y*((1-z)**.92 + fold) + .012*sin(PI*z)*sin(32*x-6*z)
      path.lineTo(w*x,floor-scale*height)
    }
    const hot=j===0||j===1||j===Math.floor(layers*.39)||j===Math.floor(layers*.72)
    if(hot){
      for(const [width,opacity] of [[30,.026],[14,.06],[6,.16],[2,.34]]){
        ctx.lineWidth=width
        ctx.strokeStyle='rgba(255,69,2,'+opacity*(j===0?1:.52)+')'
        ctx.stroke(path)
      }
    }
    const intensity=.55+.38*cos(j*1.51)+.07*sin(j*9)
    ctx.lineWidth=hot?1.12:.78
    ctx.strokeStyle=j===0?'#ffb76c':hot?'rgba(255,116,33,.68)':
      'rgba(255,'+Math.round(35+65*(1-z)**3)+',7,'+(.21+.72*intensity)*(1-.52*z)+')'
    ctx.stroke(path)
  }
  for(let i=2;i<n;i++){
    if(p[i]<.06||p[i]<p[i+1]||p[i]<p[i-1])continue
    const x=i/n*w,y=crest(i/n)
    ctx.fillStyle='rgba(255,200,128,.9)'
    ctx.beginPath();ctx.arc(x,y,.85,0,2*PI);ctx.fill()
  }
  ctx.restore()
  return crest
}

export const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches:false }
export function sweep(reverse=false){
  if(motion.matches)return
  const el=document.getElementById('shutter')
  el.getAnimations().forEach(a=>a.cancel())
  el.animate([
    {transform:'translateX('+ (reverse?'105':'-105')+'%) skewX(-16deg)',opacity:0},
    {opacity:.85,offset:.34},
    {transform:'translateX('+ (reverse?'-105':'105')+'%) skewX(-16deg)',opacity:0}
  ],{duration:610,easing:'cubic-bezier(.23,.62,.27,1)'})
}

export function initLandscape(){
  const land=document.getElementById('land'),wave=document.getElementById('wave')
  const ruler=document.getElementById('ruler'), probe=document.getElementById('probe')
  const pin=document.getElementById('pin')
  const model=terrain()
  const glint=document.getElementById('glint')
  let crest,selected=model.peak
  probe.max=model.data.length-1
  function mark(i){
    if(!crest)return
    selected=i
    const {day,n}=model.data[i], x=i/(model.data.length-1)
    const label=new Date(day+'T00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'2-digit'}).toUpperCase()
    pin.firstElementChild.textContent=label+'\n'+n+' commit'+(n===1?'':'s')
    pin.classList.toggle('left',x>.74)
    pin.style.left=x*100+'%'
    pin.style.top=crest(x)+'px'
    ruler.style.setProperty('--pos',x*100+'%')
    for(const m of ruler.children)m.classList.toggle('selected',m.textContent===day.slice(5,7))
    probe.value=i
    probe.setAttribute('aria-valuetext',label+' · '+n+' commits')
  }
  function render(){
    const w=wave.clientWidth,h=wave.clientHeight
    if(!w||!h)return
    const dpr=Math.min(devicePixelRatio,2)
    wave.width=w*dpr;wave.height=h*dpr
    const ctx=wave.getContext('2d')
    ctx.scale(dpr,dpr)
    crest=drawSignal(ctx,w,h,model,w<600?59:98)
    glint.width=wave.width
    glint.height=wave.height
    glint.getContext('2d').drawImage(wave,0,0)
    mark(selected)
  }
  for(let i=1;i<=12;i++){
    const m=document.createElement('span')
    m.textContent=String(i).padStart(2,'0')
    ruler.append(m)
  }
  probe.oninput=()=>mark(+probe.value)
  probe.onpointermove=e=>{
    if(e.pointerType==='mouse')mark(Math.round(clamp(e.offsetX/probe.clientWidth)*Number(probe.max)))
  }
  probe.onpointerleave=()=>{if(!probe.matches(':focus-visible'))mark(model.peak)}
  probe.onblur=()=>mark(model.peak)
  new ResizeObserver(render).observe(wave)
}
