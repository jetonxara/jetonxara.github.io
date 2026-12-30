/* The page around the language: editor, drawing area, lessons and buttons */
const code = $('code'), stage = $('stage'), pen = stage.getContext('2d');
let open = { kind: 'example', i: 0 }, done = new Set(JSON.parse(memory.get('done') || '[]')), message = null;

/* ---------- Drawing area: 400 x 400, with 0, 0 in the middle and up as plus ---------- */
let turtle, record;
const X = x => x + 200, Y = y => 200 - y;
function resetStage() {
  turtle = { x: 0, y: 0, angle: 90, down: true, colour: Words.colours.zi, width: 2, used: false };
  record = { out: [], lines: [], circles: [], source: code.value };
  pen.setTransform(2, 0, 0, 2, 0, 0); pen.lineCap = 'round'; pen.fillStyle = '#fff'; pen.fillRect(0, 0, 400, 400);
  $('output').replaceChildren(); showTurtle();
}
function stroke(x1, y1, x2, y2) { pen.strokeStyle = turtle.colour; pen.lineWidth = turtle.width; pen.beginPath(); pen.moveTo(X(x1), Y(y1)); pen.lineTo(X(x2), Y(y2)); pen.stroke(); }
function showTurtle() { const el = $('turtle').style; el.display = turtle.used ? '' : 'none'; el.left = X(turtle.x) / 4 + '%'; el.top = Y(turtle.y) / 4 + '%'; el.transform = `translate(-50%, -50%) rotate(${90 - turtle.angle}deg)`; }
const keep = (list, item) => { if (list.length < 5000) list.push(item); };
const keys = new Set(); let startedAt = 0;
const host = {
  printo(text) { keep(record.out, text); const p = document.createElement('p'); p.textContent = text; $('output').append(p); if ($('output').childElementCount > 300) $('output').firstChild.remove(); $('output').scrollTop = 1e9; },
  ec(n) {
    const a = turtle.angle * Math.PI / 180, x = turtle.x + Math.cos(a) * n, y = turtle.y + Math.sin(a) * n;
    if (turtle.down) { stroke(turtle.x, turtle.y, x, y); keep(record.lines, { x1: turtle.x, y1: turtle.y, x2: x, y2: y }); }
    Object.assign(turtle, { x, y, used: true });
  },
  djathtas(n) { turtle.angle -= n; turtle.used = true; }, majtas(n) { turtle.angle += n; turtle.used = true; },
  shko(x, y) { Object.assign(turtle, { x, y, used: true }); }, ngri() { turtle.down = false; }, ul() { turtle.down = true; },
  ngjyra(c) { turtle.colour = c; }, 'trashësia'(n) { turtle.width = Math.max(.5, n); },
  rreth(x, y, r) { pen.fillStyle = turtle.colour; pen.beginPath(); pen.arc(X(x), Y(y), Math.abs(r), 0, 7); pen.fill(); keep(record.circles, { x, y, r }); },
  'drejtkëndësh'(x, y, w, h) { pen.fillStyle = turtle.colour; pen.fillRect(X(x - w / 2), Y(y + h / 2), w, h); },
  'vijë': stroke,
  'etiketë'(text, x, y, size = 24) { pen.fillStyle = turtle.colour; pen.font = `700 ${size}px "Atkinson Hyperlegible Next Variable", sans-serif`; pen.fillText(text, X(x), Y(y)); },
  pastro(c = '#fff') { pen.fillStyle = c; pen.fillRect(0, 0, 400, 400); },
  shtypur: name => keys.has(Words.norm(String(name))), koha: () => (performance.now() - startedAt) / 1000
};

/* ---------- Running a program ---------- */
let machine = null, playing = false, waitUntil = 0, lastStep = 0, asking = false;
function begin() {
  stopRun(); resetStage(); message = null;
  try { machine = new Fillo.Machine(code.value, host); } catch (e) { trouble(e); return false; }
  startedAt = performance.now(); waitUntil = 0;
  $('pad').hidden = !Words.norm(code.value).includes('shtypur');
  return true;
}
function stopRun() { machine = null; playing = asking = false; $('ask').hidden = true; keys.clear(); mark(0); buttons(); }
function trouble(e) { if (!(e instanceof Fillo.FilloError)) throw e; stopRun(); message = e; mark(e.line, true); explainLine(); }
function handle(r) {
  if (r.state === 'line') { mark(r.line); explainLine(r.line); }
  if (r.state === 'wait') waitUntil = performance.now() + r.seconds * 1000;
  if (r.state === 'ask') { asking = true; $('question').textContent = r.question; $('ask').hidden = false; $('reply').value = ''; $('reply').focus({ preventScroll: true }); }
  if (r.state === 'done') { const ran = record; showMemory(); stopRun(); message = 'finished'; explainLine(); finishLesson(ran); }
}
function advance(options) { try { const r = machine.run(options); handle(r); return r.state; } catch (e) { showMemory(); trouble(e); return 'error'; } }
function frame(now) {
  requestAnimationFrame(frame);
  if (!machine || !playing || asking || now < waitUntil) return;
  // Programs with "prit" set their own pace, so only slow mode holds them back
  const paced = Words.norm(code.value).includes('prit('), speed = $('speed').value;
  if (speed === 'slow') { if (now - lastStep < 550) return; lastStep = now; advance({ step: true }); }
  else if (speed === 'normal' && !paced) for (let i = 0; i < 3 && machine && !asking; i++) advance({ step: true });
  else advance({ limit: 60000 });
  showTurtle(); showMemory();
}
function showMemory() {
  if (!machine) return;
  const seen = new Map([...machine.globals, ...machine.vars].filter(([k, v]) => k[0] !== '#' && v.name));
  $('memory').replaceChildren(...[...seen.values()].slice(0, 12).map(v => { const row = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = v.name; b.textContent = Fillo.show(v.value).slice(0, 40); row.append(a, b); return row; }));
  if (!seen.size) $('memory').textContent = t('nothing');
}
function buttons() { $('run').textContent = playing ? t('stop') : t('run'); $('run').classList.toggle('stop', playing); }
function run() { if (playing) return stopRun(); if (begin()) { playing = true; buttons(); if (Words.norm(code.value).includes('shtypur')) stage.focus({ preventScroll: true }); } }
const small = matchMedia('(max-width: 720px)').matches;
$('run').onclick = () => { run(); if (small && playing) document.querySelector('.see').scrollIntoView({ behavior: 'smooth' }); };
$('step').onclick = () => { if (!machine && !begin()) return; playing = false; buttons(); if (!asking) advance({ step: true }); showTurtle(); showMemory(); };
$('ask').onsubmit = e => {
  e.preventDefault(); const text = $('reply').value.trim(); if (!text) return;
  host.printo('› ' + text); record.out.pop();
  machine.answer(text); asking = false; $('ask').hidden = true;
};
const KEYS = { ArrowLeft: 'majtas', ArrowRight: 'djathtas', ArrowUp: 'lart', ArrowDown: 'poshte', ' ': 'hapesire' }, keyName = e => KEYS[e.key] || Words.norm(e.key);
addEventListener('keydown', e => { if (!machine || ['TEXTAREA', 'INPUT', 'SELECT'].includes(e.target.tagName)) return; if (KEYS[e.key] && e.target.tagName !== 'BUTTON') e.preventDefault(); keys.add(keyName(e)); });
addEventListener('keyup', e => keys.delete(keyName(e))); addEventListener('blur', () => keys.clear());
$('pad').querySelectorAll('button').forEach(b => { b.onpointerdown = () => keys.add(b.dataset.key); b.onpointerup = b.onpointerleave = b.onpointercancel = () => keys.delete(b.dataset.key); });

/* ---------- Editor ---------- */
function paint() {
  $('paint').innerHTML = colourCode(code.value) + '\n';
  $('gutter').textContent = code.value.split('\n').map((_, i) => i + 1).join('\n');
  scroll();
}
let marked = 0;
function scroll() { $('paint').style.transform = `translate(${-code.scrollLeft}px, ${-code.scrollTop}px)`; $('gutter').style.transform = `translateY(${-code.scrollTop}px)`; $('mark').style.transform = `translateY(calc(${marked - 1} * var(--row) - ${code.scrollTop}px))`; }
function mark(line, error = false) {
  marked = line; $('mark').style.display = line ? 'block' : ''; $('mark').classList.toggle('error', error);
  if (line) { const row = parseFloat(getComputedStyle(code).lineHeight), top = (line - 1) * row; if (top < code.scrollTop || top > code.scrollTop + code.clientHeight - 3 * row) code.scrollTop = Math.max(0, top - code.clientHeight / 3); }
  scroll();
}
const caretLine = () => code.value.slice(0, code.selectionStart).split('\n').length;
let explained = { source: null };
function explainLine(line) {
  const box = $('explain'), error = message instanceof Fillo.FilloError; box.classList.toggle('error', error);
  if (error) return void (box.textContent = `${t('line')} ${message.line}: ${message.say(lang)}`);
  if (message) return void (box.textContent = t(message));
  if (explained.source !== code.value || explained.lang !== lang) { explained = { source: code.value, lang, lines: new Map() }; try { explained.lines = Fillo.explain(code.value, lang); } catch {} }
  const at = line || caretLine(), text = explained.lines.get(at);
  box.textContent = text ? `${t('line')} ${at}: ${text}` : t('welcome');
}
code.oninput = () => { if (machine) stopRun(); message = null; mark(0); paint(); explainLine(); };
code.onscroll = scroll;
document.addEventListener('selectionchange', () => { if (document.activeElement === code && !playing) { if (message && !(message instanceof Fillo.FilloError)) message = null; explainLine(); } });
const type = text => document.execCommand('insertText', false, text);
let freeTab = false;                                                        // Esc, then Tab leaves the editor
code.onkeydown = e => {
  const start = code.selectionStart, before = code.value.slice(0, start).split('\n').at(-1);
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
  else if (e.key === 'Enter') {                                             // keep the spaces of the line above, and add 4 after a colon
    e.preventDefault(); const last = Words.norm(before.trim());
    const less = /^(kthe|ndalo|vazhdo|kalo)\b/.test(last) ? 4 : 0;
    type('\n' + ' '.repeat(Math.max(0, /^ */.exec(before)[0].length - less)) + (before.replace(/#.*/, '').trimEnd().endsWith(':') ? '    ' : ''));
  }
  else if (e.key === 'Escape') { freeTab = true; return; }
  else if (e.key === 'Tab' && !freeTab) {
    e.preventDefault(); const from = code.value.lastIndexOf('\n', start - 1) + 1, end = code.selectionEnd, many = code.value.slice(start, end).includes('\n');
    if (!e.shiftKey && !many) type('    ');
    else { const block = code.value.slice(from, end), moved = e.shiftKey ? block.replace(/^ {1,4}/gm, '') : block.replace(/^(?=.)/gm, '    '); if (moved !== block) { code.setSelectionRange(from, end); moved ? type(moved) : document.execCommand('delete'); if (many) code.setSelectionRange(from, from + moved.length); } }
  }
  else if (e.key === 'Backspace' && start === code.selectionEnd && before && !before.trim() && before.length % 4 === 0) { e.preventDefault(); code.setSelectionRange(start - 4, start); document.execCommand('delete'); }
  freeTab = false;
};
function setCode(text) { stopRun(); code.value = text; code.scrollTop = 0; code.setSelectionRange(0, 0); message = null; paint(); resetStage(); $('memory').textContent = t('nothing'); explainLine(); }
$('tidy').onclick = () => { const neat = Fillo.tidyUp(code.value); if (neat !== code.value) { stopRun(); code.value = neat; paint(); explainLine(); } };
$('python').onclick = () => {
  let text; try { text = ToPython.convert(code.value); } catch (e) { return trouble(e); }
  $('python-code').textContent = text; $('python-copy').textContent = t('copy'); $('python-box').showModal();
};
$('python-copy').onclick = async () => { try { await navigator.clipboard.writeText($('python-code').textContent); $('python-copy').textContent = t('copied'); } catch { getSelection().selectAllChildren($('python-code')); } };
$('python-close').onclick = () => $('python-box').close();
$('share').onclick = async () => {
  history.replaceState(null, '', toAddress(code.value));
  try { await navigator.clipboard.writeText(location.href); message = 'shared'; } catch { message = 'shareFail'; } explainLine();
};

/* ---------- Lessons ---------- */
function show(kind, i) { mine = null; $('undo').hidden = true; open = { kind, i }; setCode((kind === 'lesson' ? LESSONS : EXAMPLES)[i].code); drawLessons(); }
function finishLesson(ran) {
  if (open.kind !== 'lesson' || !LESSONS[open.i].check(ran)) return;
  done.add(open.i); memory.set('done', JSON.stringify([...done])); open.won = true; drawLessons();
}
function drawLessons() {
  const lesson = open.kind === 'lesson', item = (lesson ? LESSONS : EXAMPLES)[open.i];
  $('lesson-title').textContent = pick(item.title); $('lesson-text').textContent = lesson ? pick(item.text) : t('exampleText');
  $('lesson-task').textContent = open.won ? t('done') : lesson ? pick(item.task) : t('exampleTask'); $('lesson-task').classList.toggle('done', !!open.won);
  const last = open.i === LESSONS.length - 1;
  $('next').textContent = !lesson ? t('begin') : open.won ? (last ? pick(EXAMPLES[1].title) : t('next')) : t('again');
  $('next').onclick = () => !lesson ? show('lesson', 0) : !open.won ? show('lesson', open.i) : last ? show('example', 1) : show('lesson', open.i + 1);
  const list = (id, items, kind) => $(id).replaceChildren(...items.map((x, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('i');
    if (kind === 'lesson') { n.textContent = done.has(i) ? '✓' : i + 1; n.className = done.has(i) ? 'ok' : ''; b.append(n); }
    b.append(pick(x.title)); b.setAttribute('aria-current', open.kind === kind && open.i === i); b.onclick = () => show(kind, i); li.append(b); return li;
  }));
  list('lessons', LESSONS, 'lesson'); list('examples', EXAMPLES, 'example');
}

/* ---------- The helper ---------- */
let chat = [], brain = null, lastAnswer = null, mine = null;
const ideas = [['Vizato një lule rozë', 'Draw a pink flower'], ['Bëj lojën e gjarprit', 'Make the snake game'], ['Çfarë bën përsërit?', 'What does përsërit do?'], ['Rregullo kodin tim', 'Fix my code']];
function showTab(name) {
  for (const x of ['lessons', 'helper']) { $('tab-' + x).setAttribute('aria-selected', x === name); $('tab-' + x).tabIndex = x === name ? 0 : -1; $('panel-' + x).hidden = x !== name; }
  if (name === 'helper') { wake().catch(() => {}); if (!small) $('wish').focus({ preventScroll: true }); }
}
// The brain is loaded only when somebody opens the helper. After a failed download the next question tries again
function wake() {
  return brain ??= new Promise((ok, no) => { const ready = () => ok(Brain.load(MODEL)); if (typeof MODEL !== 'undefined') return ready(); const s = document.createElement('script'); s.src = 'ai/model.js'; s.onload = ready; s.onerror = () => { brain = null; s.remove(); no(new Error('The helper did not load')); }; document.head.append(s); });
}
function drawChat() {
  $('wish').placeholder = t('helperPlace'); $('wish').setAttribute('aria-label', t('helperTab'));
  const chips = list => { const box = document.createElement('div'); box.className = 'chips'; list.forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.onclick = () => wish(x); box.append(b); }); return box; };
  const items = chat.map(m => {
    const el = document.createElement('div'), p = document.createElement('p'); el.className = m.mine ? 'mine' : 'reply'; p.textContent = m.text; el.append(p);
    if (m.code) {
      const pre = document.createElement('pre'), use = document.createElement('button'); pre.innerHTML = colourCode(m.code); pre.tabIndex = 0; use.type = 'button'; use.className = 'use'; use.textContent = t('use');
      use.onclick = () => { if (mine === null) mine = code.value; setCode(m.code); $('undo').hidden = false; run(); if (small) document.querySelector('.see').scrollIntoView({ behavior: 'smooth' }); }; el.append(pre, use);
    }
    if (m.choices) el.append(chips(m.choices)); return el;
  });
  const intro = document.createElement('p'); intro.textContent = t('helperIntro');
  $('chat').replaceChildren(intro, ...(chat.length ? [] : [chips(ideas.map(pick))]), ...items); $('chat').scrollTop = 1e9;
}
async function wish(text) {
  text = text.trim(); if (!text) return;
  const waiting = { text: t('loading') }; chat.push({ mine: true, text }, waiting); drawChat();
  const model = await wake().catch(() => null), reply = model ? Helper.answer(model, text, lang, { last: lastAnswer, source: code.value }) : { text: t('helperFail') };
  if (reply.details) lastAnswer = reply; const at = chat.indexOf(waiting); if (at >= 0) chat[at] = reply; if (chat.length > 40) chat = chat.slice(-40); drawChat();
  const all = $('chat').children, asked = all[all.length - 2]; $('chat').scrollTop = asked.offsetTop - $('chat').offsetTop - 8;   // show the answer from its start
}
$('ask-helper').onsubmit = e => { e.preventDefault(); const text = $('wish').value; $('wish').value = ''; wish(text); };
$('tab-lessons').onclick = () => showTab('lessons'); $('tab-helper').onclick = () => showTab('helper');
document.querySelector('.tabs').onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const next = $('panel-helper').hidden ? 'helper' : 'lessons'; showTab(next); $('tab-' + next).focus(); } };
$('undo').onclick = () => { setCode(mine); mine = null; $('undo').hidden = true; };

/* ---------- Words and language of the page ---------- */
function drawPage() {
  drawTexts();
  [...$('speed').options].forEach(o => o.textContent = t(o.value));
  code.setAttribute('aria-label', t('code')); stage.setAttribute('aria-label', t('stage'));
  buttons(); drawLessons(); explainLine(); if (!machine && !$('memory').childElementCount) $('memory').textContent = t('nothing');
}
onLanguage(() => { drawPage(); drawChat(); });

/* ---------- Start ---------- */
$('speed').value = 'normal'; resetStage(); drawPage();
const sent = fromAddress(location.hash);
setCode(sent ?? EXAMPLES[0].code); drawChat(); requestAnimationFrame(frame);
if (sent === null) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('speed').value = 'fast'; run(); }
if (location.hash === '#ndihmesi') showTab('helper');
