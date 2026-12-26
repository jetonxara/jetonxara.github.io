// The page of Vatra OS: clock, active section, the four styles, recorded answers.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// The clock of the bar
const clock = $('.clock');
function tick() {
  const d = new Date(), two = n => String(n).padStart(2, '0');
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  clock.innerHTML = `<span class="date">${day}&ensp;</span>${two(d.getHours())}:${two(d.getMinutes())}`;
  clock.dateTime = d.toISOString();
  setTimeout(tick, 60000 - d % 60000);
}
tick();

// Which section is on the screen
const parts = $$('main > section'), links = $$('.tabs a, .dock a');
let seen = '';
function mark() {
  const y = innerHeight * .4;
  let id = parts.filter(s => s.getBoundingClientRect().top <= y).pop()?.id || 'start';
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) id = 'get';
  if (id === seen) return;
  seen = id;
  for (const a of links) a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  $('.now').textContent = $('.tabs a[aria-current] .t').textContent;
}
addEventListener('scroll', mark, { passive: true });
addEventListener('resize', mark);
mark();

// The four styles: the picture, the words and the menu of this page
const styles = {
  Vatra: ['a wide bar on top, and windows that share the screen without covering each other.', 'files, an editor and a terminal side by side under a wide bar'],
  Dock: ['a slim bar on top, the programs in a dock below, and windows that lie where you put them.', 'three windows over each other, a slim bar on top and a dock below'],
  Centred: ['one bar at the bottom with the programs in its middle.', 'three windows over each other and a bar at the bottom with the programs in the middle'],
  Island: ['a bar that floats, with round corners and air between the windows.', 'files, an editor and a terminal side by side under a floating bar']
};
const pic = $('#stylepic');
for (const b of $$('.pick button')) b.onclick = () => {
  const n = b.dataset.pick, f = n.toLowerCase(), top = b.getBoundingClientRect().top;
  $$('.pick button').forEach(x => x.setAttribute('aria-pressed', x === b));
  document.body.dataset.style = n;
  pic.srcset = `img/${f}-small.webp 1000w, img/${f}.webp 1920w`;
  pic.src = `img/${f}.webp`;
  pic.alt = `Vatra OS in the style ${n}: ${styles[n][1]}`;
  $('#styletext').textContent = `${n}: ${styles[n][0]}`;
  scrollBy({ top: b.getBoundingClientRect().top - top, behavior: 'instant' });
};

// Answers of the assistant, recorded from Vatra 0.7. Lines that begin with > are commands it shows.
const talk = [
  ['remember that my server is 192.168.1.20', 'I will remember: my server is 192.168.1.20.'],
  ['what is the address of my server', 'You told me: my server is 192.168.1.20.'],
  ['how do i make it look like a mac', 'Settings, Style. Dock is a slim bar with a dock below, Centred puts the programs in the middle, Island is a bar that floats, Vatra is the usual one. Below that every part can be changed by itself: height, corners, shadows, the side of the window buttons, the launcher in the middle.\n>  vatra style use Dock'],
  ['15% of 240', '15% of 240 = 36'],
  ['what does ripgrep do', 'In the terminal: rg searches words in all files below a folder, fast. Its long name is ripgrep.\n>  rg WORD   in every file below here\n>  rg -i WORD   large and small letters alike\n>  rg -l WORD   only the names of the files']
];
const out = $('#screen'), still = matchMedia('(prefers-reduced-motion: reduce)');
let run = 0;
const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; out.append(e); out.scrollTop = out.scrollHeight; return e; };
function answer(a) {
  for (const l of a.split('\n')) l[0] === '>' ? add('i', l.slice(1) + '\n') : add('span', l + '\n');
}
async function say([q, a], slow) {
  const me = ++run;
  if (out.lastChild?.dataset?.open) { out.lastChild.textContent += '\n'; delete out.lastChild.dataset.open; }
  add('i', '~ › ');
  const line = add('b', '');
  if (slow && !still.matches) {
    line.dataset.open = 1;
    for (const c of 'ask ' + q) { if (me !== run) return; line.textContent += c; out.scrollTop = out.scrollHeight; await new Promise(r => setTimeout(r, 22)); }
    if (me !== run) return;
    delete line.dataset.open;
  } else line.textContent = 'ask ' + q;
  line.textContent += '\n';
  answer(a);
}
for (const t of talk) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = t[0];
  b.onclick = () => { b.classList.add('done'); say(t, true); };
  $('#qs').append(b);
}
say(talk[4], false);
$('#qs').lastChild.classList.add('done');
