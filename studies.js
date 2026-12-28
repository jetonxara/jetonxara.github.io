// Original small illustrations of the ideas behind each project, separate from product screenshots.
const studies=[
 ['Move a table','Drag table 3 up or down, or use the slider.','Table position',45],
 ['One NAND gate','Change the two inputs and watch the output.','Binary inputs',3],
 ['From day to night','Slide between two views of Tirana.','Night view',42],
 ['Pattern and repetition','Change the number of diamonds in each row.','Pattern density',60],
 ['Reading the road','Adjust the heading of the car to redirect the sensors.','Steering',46],
 ['Turn a page','Open the book and turn the page.','Page turn',30],
 ['Inside the stack','Separate the layers of a burger.','Layer spacing',65],
 ['The hearth','Move the ember into the centre of the V.','Ember position',38],
 ['Finding a gap','Change the duration of an appointment to see which slots fit.','Duration',32]
]
function studyHTML(i){
 const [name,desc,label,value]=studies[i]
 return `<div class="study"><div id="sketch"></div><div class="adjust"><div><b>${name}</b><p>${desc}</p></div><input id="dial" type="range" min="0" max="${i===1?3:100}" value="${value}" aria-label="${label}"></div></div>`
}
function drawStudy(i){
 const n=Number(byId('dial').value),f=n/100,sketch=byId('sketch')
 const seq=(k,fn)=>Array.from({length:k},(_,j)=>fn(j)).join('')
 let s=''
 const txt=(x,y,c,size=24)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="currentColor" stroke="none" font-size="${size}" font-weight="600">${c}</text>`
 if(i===0){
  s='<path d="M70 60H530V323H70ZM70 116H420V60M455 60V116H530"/>'+txt(244,96,'BAR',21)
  s+=seq(5,k=>`<g transform="translate(${125+k*87} ${k===2?161+127*f:210})"><rect x="-30" y="-25" width="60" height="50" rx="8" fill="${k===2?'currentColor':'none'}"/><path d="M-17 -34h34m-34 68h34" stroke-width="6"/>${txt(0,8,k+1).replace('currentColor',k===2?'var(--ink0)':'currentColor')}</g>`)
 }else if(i===1){
  const a=n>>1,b=n%2,o=1-a*b
  s='<path d="M100 132H223M100 248H223M223 90H290A100 100 0 0 1 290 290H223ZM420 190H510"/><circle cx="405" cy="190" r="15"/>'
  s+=txt(79,144,a,36)+txt(79,260,b,36)+txt(545,202,o,40)+txt(298,200,'NAND',29)
 }else if(i===2){
  if(!sketch.children.length)sketch.innerHTML='<img src="assets/metropolis-v2.webp" alt="Central Tirana by day"><img src="assets/metropolis-v2-night.webp" alt="Central Tirana at night">'
  sketch.lastChild.style.clipPath='inset(0 '+(100-n)+'% 0 0)';return
 }else if(i===3){
  const cols=3+Math.round(f*7),r=570/cols
  s=seq(cols*6,k=>`<g transform="translate(${15+(k%cols+.5)*r} ${190+(Math.floor(k/cols)-2.5)*r})scale(${r/100})">`+seq(4,j=>`<rect width="${68-16*j}" height="${68-16*j}" x="${-34+8*j}" y="${-34+8*j}" transform="rotate(45)" stroke="none" fill="${['#181623','#edc477','#7e010d','#edf3fc'][(j+k%cols%2)%4]}"/>`)+'</g>')
 }else if(i===4){
  s='<path d="M80 385 C82 168 181 82 581 75M461 385Q438 306 601 310" stroke-width="8"/>'
  s+=`<g transform="translate(298 270)rotate(${(f-.5)*110})">`+seq(7,k=>`<path d="M0 0V-194" transform="rotate(${-69+k*23})" opacity=".75" stroke-dasharray="7 5"/>`)+'<rect x="-21" y="-44" width="42" height="85" rx="11" stroke="none" fill="#ff612c"/><rect x="-16" y="-22" width="32" height="36" fill="#1e2821"/></g>'
 }else if(i===5){
  if(!sketch.children.length)sketch.innerHTML='<img src="assets/flete-night.webp" alt="Night reading"><img src="assets/flete-page.webp" alt="An open book">'
  sketch.lastChild.style.transform='perspective(850px) rotateY('+(-98*f)+'deg)';sketch.lastChild.style.transformOrigin='left';return
 }else if(i===6){
  const layers=['<path fill="#de8128" d="M-144 0a144 65 0 0 1 288 0Z"/><path d="M-82 -28l10 -5m50 -9l9 6m40 -15l10 4m17 18l10 -4" stroke="#fff1bc" stroke-width="5"/>','<rect x="-138" y="-11" width="276" height="23" fill="#d53b1c" rx="10"/>','<path fill="#688337" d="M-148 -13h296v27l-22 -10 -30 14 -39 -15 -45 17 -38 -16 -36 13 -41 -12 -45 9Z"/>','<rect x="-142" y="-14" width="284" height="28" rx="14" fill="#5c291d"/>','<rect x="-146" y="-9" width="292" height="43" rx="19" fill="#e6973a"/>']
  s=seq(5,k=>`<g transform="translate(300 ${205+(k-2)*(25+f*33)})" stroke="none">${layers[k]}</g>`)
 }else if(i===7){
  s=`<g transform="translate(140 34)scale(5)" stroke="none"><path fill="#f1f0ee" d="M3 17L17 17L32 45.5L47 17L61 17L38.5 60L25.5 60Z"/><g transform="translate(0 ${(f-.5)*23})"><path fill="#e8582d" d="M34.5 2L40.5 17.5L32 33.5L24 18.5Z"/><path fill="#f4a340" d="M34.5 2L24 18.5L32 33.5Z"/></g></g>`
 }else{
  const duration=1+Math.round(3*f)
  s=txt(300,108,duration*15+' min',48)+seq(8,k=>{
   const available=k!==3&&k!==6&&k!==7
   const fits=(k+duration<=3)||(k>=4&&k+duration<=6)
   return `<rect x="${44+k*65}" y="162" width="57" height="90" rx="5" fill="${!available?'#94bcab':fits?'#045548':'none'}"/>${txt(72+k*65,282,(9+(k>>2))+':'+['00','15','30','45'][k%4],18)}`
  })+txt(300,338,'Dark green marks available start times',18)
 }
 sketch.innerHTML='<svg viewBox="0 0 600 380" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">'+s+'</svg>'
}
