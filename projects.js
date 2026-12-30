const base='https://jetonxara.github.io/projects/'
const projects=[
{
 id:'arka',name:'ARKA',type:'Café till & table management',status:'Web app',url:'https://app.arka-al.workers.dev/',cta:'Visit ARKA',
 colors:['#0a3326','#cdf163','#f5f4eb'],title:'A till that looks like the room.',
 story:'ARKA is a till and management platform for bars, cafés and shops. When a waiter walks back to a busy table, the fastest way to recognise it can be its position in the room.',
 design:'The business draws its layout. ARKA turns it into a 3D floor plan and puts the open bills on the tables. Staff can switch between the plan and a list. A receipt with a cut edge carries the A in the app icon.',
 build:'A sale connects the table, the current shift and the ingredients in stock. The till supports offline orders, so a loss of connectivity doesn’t have to stop service. The public demo keeps an example café in the browser. Its data is separate from a real business.',
 action:'Choose Try the demo on the ARKA website and find a table on the floor plan. Add an item, then go back to the room and check the bill.',caption:'The café floor plan with open tables and their running totals.',tech:'3D floor plan · Offline sales · Private source'
},
{
 id:'porta',name:'Porta',type:'16-bit computer',status:'Simulator',url:base+'porta/',cta:'Run Porta',
 colors:['#0016b6','#f2f4ff','#fcba51'],title:'From one logic gate to a desktop.',
 story:'What would it take to draw a window using only NAND gates? I connected 10,328 of them to build a 16-bit computer. You can follow a program from the desktop down to the gates switching underneath it.',
 design:'Two views show the same machine at different scales. The screen runs the operating system in Albanian. The chip view lets you zoom in until individual gates and their connections are visible.',
 build:'The gate simulator compiles the circuit to WebAssembly. A separate processor emulator runs the same programs faster. To check the circuit, I compare the state after each completed instruction. Both implementations have to agree.',
 action:'Run the graphing calculator, then switch to the chip and advance the clock.',caption:'The simulated desktop running a rotating cube and a graphing calculator.',tech:'NAND logic · WebAssembly · Fillo'
},
{
 id:'metropolis-v2',name:'Metropolis',type:'Tirana in 3D',status:'Version 2',url:base+'metropolis-v2/',cta:'Explore Tirana',more:[base+'metropolis/','Traffic simulator'],
 colors:['#efe8e5','#1c2620','#d8431f'],title:'Which side of the street gets the sun?',
 story:'I live in Tirana. When comparing two apartments, I’d like to know how far it is to the nearest bus, how loud the street might be and when the sun reaches the building. Metropolis lets me ask those questions on a miniature of the city.',
 design:'I modelled trees and towers in Blender. You can move from an aerial view to a single building, then compare nearby schools, shops and bus stops. The sunlight and traffic views are simulations.',
 build:'I wrote the rendering engine around open map data. In the first version, cars look for routes around a blocked street. In V2 you can also place a proposed tower and see how its shadow changes the surrounding homes.',
 action:'Tap a building near Skanderbeg Square, then change the time of day.',caption:'Central Tirana and Skanderbeg Square in the miniature city.',tech:'OpenStreetMap · Blender · 3D rendering',extra:['live','night']
},
{
 id:'fillo',name:'Fillo',type:'Programming in Albanian',status:'Interactive lessons',url:base+'fillo/',cta:'Write a program',
 colors:['#7e010d','#f8efe0','#203a8a'],title:'A first program in your own language.',
 story:'Learning loops and variables is hard enough without translating every keyword. I made a language with Albanian instructions, eight lessons and a guide that explains each word.',
 design:'The lesson, editor and output share one workspace. The woven patterns of an Albanian kilim give students a way to see what changing a number inside a loop does.',
 build:'A compiler turns Fillo into instructions for its virtual machine. A separate translator produces Python, giving learners a way to compare the two languages. A small neural network trained on Fillo can suggest programs and spot mistakes.',
 action:'Open the kilim lesson and change the colours. Compare your code with the Python translation.',caption:'The kilim lesson beside its running program and woven output.',tech:'Compiler · Virtual machine · Python translation'
},
{
 id:'timon',name:'Timon',type:'Self-driving experiment',status:'Simulation',url:base+'timon/',cta:'Start training',
 colors:['#1f2107','#f0f1df','#ff612c'],title:'Can a car learn the next bend?',
 story:'Forty cars begin with no driving experience. Some crash almost immediately. The cars that travel farthest influence the next generation, and you can watch the driving improve.',
 design:'I put the neural network next to the road. The diagram connects what the car can sense to its steering and acceleration, so you can follow a decision while the car is making it.',
 build:'The experiment separates training from testing. You can watch a population learn on one route, then draw an unfamiliar track to find out whether the controller can handle a bend it hasn’t seen.',
 action:'Draw a tight turn followed by a long straight and watch where the car slows down.',caption:'A car on the 3D track and the inputs and outputs of its network.',tech:'Neural network · Evolutionary training · 3D track'
},
{
 id:'flete',name:'Fletë',type:'Digital bookshelf',status:'Live · Free',url:'https://flete-books.pages.dev/',cta:'Open the library',
 colors:['#750105','#f8ecd9','#e9b76b'],title:'A bookmark that travels with you.',
 story:'I wanted choosing a digital book to feel like reaching for one on a shelf. Fletë opens with a collection of classics. You can also bring your own EPUB and read offline.',
 design:'Spines turn to reveal their covers. Inside, the type and margins take over. Pages turn by hand, and a night palette gives the text a quieter background.',
 build:'The reader and its server are built without a framework. Reading works without signing in. An optional account keeps your place and notes across devices, while search, highlights and read-aloud controls stay with the book.',
 action:'Pull out a book, turn the first page and highlight a sentence.',caption:'The featured shelf with a book turned towards the reader.',tech:'EPUB · Offline reading · Optional sync',extra:['page','night']
},
{
 id:'platecraft',name:'PlateCraft',type:'Build-your-own menu',status:'Interactive demo',url:base+'platecraft/',cta:'Build a dish',
 colors:['#fedb6d','#19221d','#c2371b'],title:'The kitchen sees what you built.',
 story:'A long ticket can be difficult to picture. In PlateCraft, guests build a pizza, burger or bowl from available ingredients. The kitchen sees an image of the finished combination.',
 design:'Each choice changes the dish on screen. A guest can see how a layer fits before committing, and the kitchen can refer to that same picture when assembling the order.',
 build:'The menu and inventory use the same ingredient list. A restaurant can add an ingredient with a phone photo. Orders affect stock, which determines what can be selected next and what needs replenishing.',
 action:'Make a double burger and switch to the kitchen view. The demo sends no real orders.',caption:'A custom burger assembled from the available ingredients.',tech:'Image composition · Inventory · Kitchen queue'
},
{
 id:'vatra-os',name:'Vatra OS',type:'Linux operating system',status:'Beta · 0.7',url:'https://github.com/jetonxara/vatra-os',cta:'Read the source',more:[base+'vatra-os/','Desktop tour'],
 colors:['#0e0f12','#f1f0ee','#ff8241'],title:'What happens before the desktop appears?',
 story:'I built a small Linux system for virtual machines, starting with the first userspace process and working up to a desktop with files, an editor and a software store. Version 0.7 is a beta.',
 design:'Vatra means hearth. The V holds a small ember, and that orange becomes the active colour in a mostly charcoal and ash interface. The desktop offers four styles.',
 build:'I used Rust for the init and package system, and C for the desktop and applications. The package system supports rolling back updates, giving me a way to recover from a change to the system.',
 action:'Compare the desktop styles in the tour, or inspect the startup and package code in the repository.',caption:'The Dock style with a file manager, editor and terminal.',tech:'Linux · Rust · C'
},
{
 id:'rezervo',name:'Rezervo',type:'Appointment booking',status:'Public beta',url:'https://rezervo.pages.dev/',cta:'Explore Rezervo',
 colors:['#caeddd','#045548','#f9f5ea'],title:'One free slot, one booking.',
 story:'A client needs a time that works. A salon needs to know who is working, how long each service takes and which appointments are already in the diary. Rezervo connects the two views.',
 design:'Clients choose a service, a person and a time through a booking link. On the other side, the team sees the day’s appointments, remaining gaps and totals together.',
 build:'The available times depend on shift boundaries, service duration and existing bookings. The same calendar has to protect against two clients choosing the same slot. The beta also links appointments with receipts, stock and loyalty cards.',
 action:'Compare the example salon’s daily agenda with the booking flow on a phone.',caption:'The example salon’s agenda with its next appointment and daily summary.',tech:'Scheduling · Inventory · Public beta'
}]
