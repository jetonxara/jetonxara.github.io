// A small model of how ARKA sells without internet. Example receipts only.
function makeTill(){
 let next=41,online=true
 const waiting=[],sent=[],menu=[['Macchiato',100],['Coffee',80],['Cappuccino',150],['Tea',100]]
 function flush(){while(online&&waiting.length)sent.push(waiting.shift())}
 return {waiting,sent,get online(){return online},
  sell(){const [name,price]=menu[next%menu.length];waiting.push({no:next++,name,price});flush()},
  connect(on){online=on;flush()}}
}
const offlineHTML=`<section class="offline"><div><h2>The sale goes through without internet.</h2>
 <p>When the connection drops, ARKA saves each sale on the device with a number only that till uses. Once it’s back, the sales are sent in the order they were made. The till then asks for everything again, in case another device changed something in the meantime.</p></div>
 <div class="tillDemo"><div class="tillControls"><button id="sell">Sell a drink</button><button id="wire" role="switch" aria-checked="true">Internet <i aria-hidden="true"></i></button></div>
 <div class="tapes"><div><h3>Waiting on this till</h3><ol id="waiting"></ol></div><div><h3>Seen by the café</h3><ol id="sent"></ol></div></div>
 <p id="tillNote" role="status"></p></div></section>
 <section class="decided"><h2>Decisions behind the till</h2><dl>
 <div><dt>A paid receipt is never deleted</dt><dd>A return is a second receipt with a minus, and it points back to the first.</dd></div>
 <div><dt>Stock follows the recipe</dt><dd>Selling one coffee takes 7 g of beans out of stock.</dd></div>
 <div><dt>Two waiters can share a table</dt><dd>They can both change the same order at the same moment.</dd></div>
 <div><dt>Tested over a full year</dt><dd>One of my tests runs a simulated year with 73,000 receipts.</dd></div></dl></section>`
const factsHTML=`<dl class="facts"><div><dt>My part</dt><dd>All the design and code, on my own</dd></div><div><dt>Runs on</dt><dd>Web, Windows, or one file in a browser</dd></div><div><dt>Languages</dt><dd>Albanian and English</dd></div><div><dt>Built with</dt><dd>Plain JavaScript, three.js and Cloudflare</dd></div></dl>`
function startOffline(){
 const till=makeTill()
 till.sell();till.sell()
 function draw(note){
  for(const id of ['waiting','sent']){
   const list=till[id].slice(-4)
   byId(id).innerHTML=list.length?list.map(s=>'<li><span>'+s.no+'</span>'+s.name+'<b>'+s.price+' L</b></li>').join(''):'<li class="none">Nothing here</li>'
  }
  byId('wire').setAttribute('aria-checked',String(till.online))
  byId('tillNote').textContent=note
 }
 byId('sell').onclick=()=>{till.sell();draw(till.online?'Sent straight away.':'Saved on this till. '+till.waiting.length+(till.waiting.length===1?' sale is':' sales are')+' waiting.')}
 byId('wire').onclick=()=>{
  const n=till.waiting.length;till.connect(!till.online)
  draw(!till.online?'No internet. Keep selling.':n?n+(n===1?' sale':' sales')+' sent in order.':'Back online.')
 }
 draw('Turn the internet off, then keep selling.')
}
