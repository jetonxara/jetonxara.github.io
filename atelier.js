// The preview is a local raster of the same A4 document linked on the sheet.
;(()=>{
 const print=byId('print'), paper=byId('paper')
 function feed(on){
  printer.classList.toggle('ready',on)
  print.setAttribute('aria-expanded',String(on))
  print.setAttribute('aria-label',on?'Retract CV preview':'Print a preview of Jeton Xara’s CV')
  paper.inert=!on
  byId('printText').textContent=on?'Select the page to open my CV':'Press the printer to reveal my CV'
 }
 for(const a of document.querySelectorAll('[data-cv]'))a.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey)return
  e.preventDefault();feed(false);printer.showModal();printer.scrollTop=0
 }
 print.onclick=()=>feed(paper.inert)
 byId('dismiss').onclick=()=>printer.close()
 for(const d of [printer,profile])d.onclick=e=>{
  const r=d.getBoundingClientRect()
  if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
 }
 const pages=document.querySelectorAll('.sample>div'),items=document.querySelectorAll('.decisions button')
 items.forEach((btn,i)=>btn.onclick=()=>items.forEach((other,j)=>{
  other.setAttribute('aria-pressed',String(i===j));pages[j].hidden=i!==j
 }))
})()

byId('rock').onclick=()=>{hold=!hold;byId('rock').textContent=hold?'▶':'Ⅱ';byId('rock').setAttribute('aria-label',hold?'Play posters':'Pause posters');runOrbit()}
if(hold){byId('rock').textContent='▶';byId('rock').setAttribute('aria-label','Play posters')}
reduced.addEventListener('change',()=>{if(hold!==reduced.matches)byId('rock').click()})