/* Turns a Fillo program into real Python that anybody can run. */
const ToPython = (() => {
  const W = typeof require !== 'undefined' ? require('./words.js') : Words, F = typeof require !== 'undefined' ? require('./fillo.js') : Fillo;
  const taken = new Set('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None print input range len str int float round random math time turtle colorsys t screen list set'.split(' '));
  // Small Python helpers. A helper is only added when the program needs it: [needs, code]
  const helpers = {
    setup: [['import turtle'], 'screen = turtle.Screen()\nscreen.setup(440, 440)\nt = turtle.Turtle()\nt.speed(0)\nt.left(90)'],
    ngjyra: [['import turtle', 'import colorsys', 'setup'], `COLOURS = ${JSON.stringify(Object.fromEntries(Object.entries(W.colours).map(([k, v]) => [W.norm(k), v]))).replaceAll(',', ', ').replaceAll(':', ': ')}\n\ndef pick(c):\n    if isinstance(c, (int, float)):\n        r, g, b = colorsys.hls_to_rgb(c % 360 / 360, 0.48, 0.72)\n        return "#%02x%02x%02x" % (int(r * 255), int(g * 255), int(b * 255))\n    c = c.lower().replace("ë", "e").replace("ç", "c")\n    return COLOURS.get(c, c)`],
    shko: [['setup'], 'def shko(x, y):\n    down = t.isdown()\n    t.penup()\n    t.goto(x, y)\n    if down:\n        t.pendown()'],
    shape: [['setup'], '# A second pen for shapes, so the turtle stays where it is\npen = turtle.Turtle(visible=False)\npen.speed(0)\npen.penup()\n\ndef shape(points):\n    pen.color(t.pencolor())\n    pen.goto(points[0])\n    pen.begin_fill()\n    for p in points[1:]:\n        pen.goto(p)\n    pen.end_fill()'],
    'drejtkëndësh': [['shape'], 'def drejtkendesh(x, y, w, h):\n    shape([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)])'],
    rreth: [['shape'], 'def rreth(x, y, r):\n    pen.goto(x, y)\n    pen.dot(2 * r, t.pencolor())'],
    'vijë': [['shape'], 'def vije(x1, y1, x2, y2):\n    pen.color(t.pencolor())\n    pen.pensize(t.pensize())\n    pen.goto(x1, y1)\n    pen.pendown()\n    pen.goto(x2, y2)\n    pen.penup()'],
    'etiketë': [['shape'], 'def etikete(text, x, y, size=24):\n    pen.color(t.pencolor())\n    pen.goto(x, y)\n    pen.write(text, font=("Arial", int(size * 0.75), "bold"))'],
    pastro: [['shape', 'ngjyra'], 'def pastro(c="bardhe"):\n    t.clear()\n    pen.clear()\n    screen.bgcolor(pick(c))'],
    prit: [['import time'], 'def prit(seconds):\n    screen.update()\n    time.sleep(seconds)'],
    koha: [['import time'], 'start = time.time()'],
    shtypur: [['setup'], 'pressed = set()\nfor name, key in {"majtas": "Left", "djathtas": "Right", "lart": "Up", "poshte": "Down", "hapesire": "space"}.items():\n    screen.onkeypress(lambda n=name: pressed.add(n), key)\n    screen.onkeyrelease(lambda n=name: pressed.discard(n), key)\nscreen.listen()\n\ndef shtypur(name):\n    return name.lower().replace("ë", "e") in pressed']
  };
  function convert(source) {
    const { tree, functions, globals } = F.compile(source), need = new Set(), names = new Map();
    const use = (...x) => { for (const n of x) if (!need.has(n)) { helpers[n]?.[0].forEach(d => use(d)); need.add(n); } };
    const name = (key, text) => { if (!names.has(key)) names.set(key, taken.has(text) || ['shko', 'pick', 'shape', 'pen', 'pressed', 'start', 'COLOURS'].includes(text) ? text + '_' : text); return names.get(key); };
    const text = v => JSON.stringify(v), prec = { ose: 1, dhe: 2, not: 3, '+': 5, '-': 5, '*': 6, '/': 6, '//': 6, '%': 6, '**': 8 };
    const rank = e => e.type === 'binary' || e.type === 'logic' ? prec[e.op] ?? 4 : e.type === 'not' ? 3 : e.type === 'minus' ? 7 : 9;
    const wrap = (e, least) => rank(e) < least ? `(${value(e)})` : value(e);
    function call(s) {
      const a = s.args.map(value), all = a.join(', '), f = functions.get(s.key); if (f) return `${name(s.key, f.name)}(${all})`;
      const n = W.commandKeys.get(s.key), draw = x => { use('setup'); return x; };
      switch (n) {
        case 'printo': return `print(${all})`; case 'pyet': return `input(${s.args[0].type === 'value' ? text(s.args[0].value + ' ') : `str(${a[0]}) + " "`})`;
        case 'numër': return `int(${all})`; case 'tekst': return `str(${all})`; case 'rangu': return `range(${all})`; case 'gjatësia': return `len(${all})`; case 'rrumbullako': return `round(${all})`;
        case 'shto': return `${wrap(s.args[0], 9)}.append(${a[1]})`; case 'hiq': return `${wrap(s.args[0], 9)}.pop(${a[1]})`;
        case 'rastësi': use('import random'); return `random.randint(${all})`; case 'rrënjë': use('import math'); return `math.sqrt(${all})`;
        case 'sin': case 'cos': use('import math'); return `math.${n}(math.radians(${all}))`; case 'koha': use('koha'); return '(time.time() - start)';
        case 'ec': return draw(`t.forward(${all})`); case 'djathtas': return draw(`t.right(${all})`); case 'majtas': return draw(`t.left(${all})`); case 'ngri': return draw('t.penup()'); case 'ul': return draw('t.pendown()'); case 'trashësia': return draw(`t.pensize(${all})`);
        case 'ngjyra': use('ngjyra'); return `t.pencolor(pick(${all}))`;
        case 'prit': use('setup', 'prit'); return `prit(${all})`;
        default: use(n); return `${W.norm(n)}(${all})`;
      }
    }
    function value(e) {
      if (e.type === 'value') return typeof e.value === 'string' ? text(e.value) : e.value === true ? 'True' : e.value === false ? 'False' : e.value === null ? 'None' : String(e.value);
      if (e.type === 'name') return globals.has(e.key) || names.has(e.key) || !W.colourKeys.has(e.key) ? name(e.key, e.name) : text(W.norm(e.name));
      if (e.type === 'format') return 'f' + text(e.parts.map((x, i) => i % 2 ? `{${value(x)}}` : x).join('')).replace(/\{[^}]*\}/g, m => m.replaceAll('\\"', "'"));
      if (e.type === 'list') return `[${e.items.map(value).join(', ')}]`;
      if (e.type === 'index') return `${wrap(e.list, 9)}[${value(e.index)}]`;
      if (e.type === 'minus') return '-' + wrap(e.value, 7); if (e.type === 'not') return 'not ' + wrap(e.value, 3);
      if (e.type === 'call') return call(e);
      const op = { ose: 'or', dhe: 'and', ne: 'in' }[e.op] ?? e.op, r = rank(e), same = r === 4;
      return `${wrap(e.left, same || e.op === '**' ? r + 1 : r)} ${op} ${wrap(e.right, e.op === '**' ? 7 : r + 1)}`;
    }
    const pad = s => s.map(l => l && '    ' + l);
    function lines(list, fn) {
      const out = [];
      for (const s of list) {
        const inside = b => { const x = lines(b, fn); return pad(x.length ? x : ['pass']); };
        if (s.type === 'set') { const v = s.value, short = v.type === 'binary' && !v.wrapped && ['+', '-', '*', '/'].includes(v.op) && v.left.type === 'name' && v.left.key === s.key; out.push(short ? `${name(s.key, s.name)} ${v.op}= ${value(v.right)}` : `${name(s.key, s.name)} = ${value(v)}`); }
        else if (s.type === 'setIndex') out.push(`${wrap(s.list, 9)}[${value(s.index)}] = ${value(s.value)}`);
        else if (s.type === 'do') out.push(call(s));
        else if (s.type === 'if') { let k = s, word = 'if'; for (;;) { out.push(`${word} ${value(k.test)}:`, ...inside(k.yes)); if (k.no && !k.noLine) { k = k.no[0]; word = 'elif'; } else { if (k.no) out.push('else:', ...inside(k.no)); break; } } }
        else if (s.type === 'repeat') out.push(`for _ in range(${value(s.count)}):`, ...inside(s.body));
        else if (s.type === 'while') out.push(`while ${value(s.test)}:`, ...inside(s.body));
        else if (s.type === 'each') { const n = name(s.key, s.name); out.push(`for ${n} in ${value(s.list)}:`, ...inside(s.body)); }
        else if (s.type === 'function') {
          const mine = new Set(s.params.map(p => p.key)), shared = new Set(); s.params.forEach(p => name(p.key, p.name));
          (function visit(l) { l?.forEach(x => { if (x.type === 'each') mine.add(x.key); if (x.type === 'set' && globals.has(x.key)) shared.add(x); visit(x.body); visit(x.yes); visit(x.no); }); })(s.body);
          const g = [...new Set([...shared].filter(x => !mine.has(x.key)).map(x => name(x.key, x.name)))];
          out.push('', `def ${name(s.key, s.name)}(${s.params.map(p => name(p.key, p.name)).join(', ')}):`, ...(g.length ? ['    global ' + g.join(', ')] : []), ...inside(s.body), '');
        }
        else out.push({ return: s.value ? `return ${value(s.value)}` : 'return', stop: 'break', skip: 'continue', pass: 'pass' }[s.type]);
      }
      return out;
    }
    const body = lines(tree), imports = [...need].filter(n => n.startsWith('import')).sort();
    const extra = [...need].filter(n => helpers[n]).map(n => helpers[n][1] + (n === 'setup' && need.has('prit') ? '\nscreen.tracer(0)' : ''));
    return [imports.join('\n'), ...extra, extra.length ? '# The program' : '', body.join('\n').trim(), need.has('setup') ? 't.hideturtle()\nscreen.update()\nturtle.done()' : ''].filter(Boolean).join('\n\n').replace(/\n{3,}/g, '\n\n') + '\n';
  }
  return { convert };
})();
if (typeof module !== 'undefined') module.exports = ToPython;
