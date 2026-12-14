const $=s=>document.querySelector(s)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const cover=$('#cover'), main=$('main'), envelope=$('#envelope')
main.inert=true
cover.hidden=false
history.scrollRestoration='manual'
const canvas=$('#glints'), ctx=canvas.getContext('2d')
let width,height,frame,burst,drift=0,lastScroll=0
const flecks=Array.from({length:54},(_,i)=>({
  side:i%2,x:Math.random(),y:Math.random(),size:1+Math.random()*3,
  phase:Math.random()*Math.PI*2,speed:.05+Math.random()*.16
}))
function sizeCanvas(){
  const scale=Math.min(devicePixelRatio||1,2)
  width=innerWidth;height=innerHeight
  canvas.width=width*scale;canvas.height=height*scale
  ctx?.setTransform(scale,0,0,scale,0,0)
}
function glint(x,y,r,a,angle){
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.globalAlpha=a
  ctx.fillStyle='#d3a04e'
  ctx.beginPath()
  ctx.moveTo(0,-1.55*r)
  for(let k=0;k<4;k++){
    ctx.quadraticCurveTo(0,0,1.55*r,0)
    ctx.rotate(Math.PI/2)
  }
  ctx.fill()
  ctx.restore()
}
function animate(now){
  frame=0
  if(!ctx)return
  ctx.clearRect(0,0,width,height)
  if(reduced.matches)return
  const progress=burst?Math.min(1,Math.max(0,(now-burst.time)/1650)):1
  drift*=.948
  for(const f of flecks){
    if(progress<1){
      const range=(1-(1-progress)**3)*Math.min(width,height)*(.1+.42*f.x)
      glint(burst.x+Math.cos(f.phase)*range,burst.y+Math.sin(f.phase)*range+progress**2*60,
        f.size*1.6,.97*Math.sin(Math.PI*progress),progress*4+f.phase)
    }
    if(drift>.01){
      const edge=width<750?width*.065:Math.min(width*.105,135)
      const x=edge*f.x
      const y=((f.y*height-scrollY*f.speed-now*.012)%height+height)%height
      glint(f.side?x:width-x,y,f.size,drift*(.4+.3*Math.sin(now*.003+f.phase)),f.phase+now*.0005)
    }
  }
  if(progress<1||drift>.01)requestDraw()
}
function requestDraw(){
  if(!frame&&ctx&&!reduced.matches)frame=requestAnimationFrame(animate)
}
sizeCanvas()
addEventListener('resize',sizeCanvas)
let openingTimer
function finishOpen(){
  clearTimeout(openingTimer)
  cover.hidden=true
  main.inert=false
  if(scrollY<10)$('#top').focus({preventScroll:true})
}
function reveal(){
  if(cover.hidden)return
  if(cover.classList.contains('opening')||reduced.matches)return finishOpen()
  const rect=envelope.getBoundingClientRect()
  burst={x:rect.left+rect.width/2,y:rect.top+rect.height/2,time:performance.now()}
  requestDraw()
  cover.classList.add('opening')
  openingTimer=setTimeout(finishOpen,2200)
}
$('#open').onclick=envelope.onclick=reveal
// Measure the untransformed layout once per resize. Every pose is a pure
// function of scroll position, so reversing direction retraces the same path.
const tracks=[]
function track(selector,kind,side=1){
  document.querySelectorAll(selector).forEach(el=>tracks.push({el,kind,side}))
}
track('.hero-text > *, .verse p, .verse small, .programme-title > *, .programme .note, .venue > div > *, .reply small, .reply h2, footer h2','letter')
track('.verse .ornament,.reply .ornament','ornament')
track('.bouquet:not(.trailing)','flower')
track('.bouquet.trailing','flower',-1)
track('li:nth-child(odd) .painting','paint',-1)
track('li:nth-child(even) .painting','paint')
track('li:nth-child(odd) span','caption')
track('li:nth-child(even) span','caption',-1)
track('.venue img','building')
track('.photo','portrait')
const list=$('.programme ol'), steps=[...list.children]
let lineStart,lineLength
function pageTop(el){
  let y=0
  for(let n=el;n;n=n.offsetParent)y+=n.offsetTop
  return y
}
const clamp=n=>Math.max(0,Math.min(n,1))
function measure(){
  for(const t of tracks){
    t.mid=pageTop(t.el)+t.el.offsetHeight/2
    t.half=t.el.offsetHeight/2
    t.prev=null
  }
  lineStart=pageTop(list)+list.offsetHeight*.125
  lineLength=list.offsetHeight*.75
  paintPage()
}
function paintPage(){
  if(reduced.matches)return
  const viewport=innerHeight
  const y=Math.max(0,scrollY)
  const centre=y+viewport/2
  const travel=clamp((y+viewport*.62-lineStart)/Math.max(1,lineLength))
  list.style.setProperty('--line',travel)
  steps.forEach((step,i)=>step.style.setProperty('--bud',.58+.42*clamp((travel-i/3+.08)/.08)))
  for(const t of tracks){
    const {el,kind,mid,side,half}=t
    const p=Math.max(-1,Math.min(1,(mid-centre)/(viewport/2+half)))
    if(t.prev===p)continue
    t.prev=p
    // Leave a still, fully opaque reading zone in the middle.
    const edge=clamp((Math.abs(p)-.45)/.55)
    const eased=edge*edge*(3-2*edge)
    const direction=Math.sign(p)*eased
    let x=0,dy=0,angle=0,scale=1,opacity=1
    switch(kind){
      case 'paint':
        x=side*42*direction;dy=22*direction;angle=side*15*p;scale=1.04-.27*eased;opacity=1-.7*eased;break
      case 'caption':
        x=side*30*direction;dy=18*direction;opacity=1-.76*eased;break
      case 'letter':
        dy=32*direction;opacity=1-.76*eased;break
      case 'ornament':
        scale=1-.65*eased;break
      case 'flower':
        dy=side*p*14;angle=side*p*4;scale=1.04-.09*p;break
      case 'building':
        dy=48*p;scale=1-.12*p;opacity=1-.42*eased;break
      case 'portrait':
        el.style.setProperty('--shift',Math.min(y*.012,4)+'%')
        dy=-Math.min(35,y*.07);break
    }
    el.style.transform='translate3d('+x+'px,'+dy+'px,0) rotate('+angle+'deg) scale('+scale+')'
    el.style.opacity=opacity
  }
}
let pending=false
function schedulePaint(){
  if(pending||reduced.matches)return
  pending=true
  requestAnimationFrame(()=>{pending=false;paintPage()})
}
measure()
if(window.ResizeObserver){
  const observer=new ResizeObserver(measure)
  for(const section of main.children)observer.observe(section)
}
document.fonts?.ready.then(measure)
addEventListener('resize',measure)
function onScroll(){
  if(scrollY>6&&!cover.hidden)finishOpen()
  if(!reduced.matches){
    drift=Math.min(1,drift+Math.abs(scrollY-lastScroll)*.004)
    schedulePaint()
    requestDraw()
  }
  lastScroll=scrollY
}
addEventListener('scroll',onScroll,{passive:true})
reduced.addEventListener('change',()=>{
  for(const {el} of tracks){
    el.style.removeProperty('transform')
    el.style.removeProperty('opacity')
    el.style.removeProperty('--shift')
  }
  list.style.removeProperty('--line')
  steps.forEach(step=>step.style.removeProperty('--bud'))
  if(reduced.matches&&!cover.hidden&&cover.classList.contains('opening'))finishOpen()
  measure()
})
$('#replay').onclick=()=>{
  scrollTo({top:0,behavior:'instant'})
  history.replaceState(null,'',location.pathname+location.search)
  main.inert=true
  cover.classList.remove('opening')
  cover.hidden=false
  envelope.focus({preventScroll:true})
}
$('form').onsubmit=e=>{
  e.preventDefault()
  const guest=$('#guest').value.trim()
  if(!guest){$('#guest').focus();return}
  const reply=$('#answer').value==='yes'?'I’m delighted to join you':'I’m sorry I won’t be able to join you'
  $('textarea').value='Dear Wissal and Lune, thank you for inviting me! '+reply+' on 27 July 2027. — '+guest
  $('form').hidden=true
  $('#response').hidden=false
  $('#send').focus()
}
const statusNote=$('#status'), hint=statusNote.innerText
if(!navigator.share)$('#send').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2" />  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>Copy reply'
$('#edit').onclick=()=>{
  $('#response').hidden=true
  $('form').hidden=false
  statusNote.innerText=hint
  $('#guest').focus()
}
$('#send').onclick=async()=>{
  const text=$('textarea').value
  if(navigator.share){
    try{await navigator.share({text});return}catch(e){if(e.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(text);statusNote.textContent='Copied. Paste your reply into a message to your host.'}
  catch{$('textarea').select();statusNote.textContent='Copy the selected text and send it to your host.'}
}
