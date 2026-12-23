/* Fillo: a programming language in Albanian that works like Python.
   A program goes through four steps:
     1. read()    cuts the text into words, numbers and symbols (tokens)
     2. parse()   builds a tree that shows what belongs together
     3. compile() turns the tree into a list of very small instructions
     4. Machine   carries out those instructions one by one, so it can pause, wait or be stopped at any moment */
const Fillo = (() => {
  const W = typeof require !== 'undefined' ? require('./words.js') : Words;
  const { norm } = W;

  class FilloError extends Error {
    constructor(key, line, args = [], hint = null) { super(key); Object.assign(this, { key, line, args, hint }); }
    say(lang) {
      const i = lang === 'en' ? 1 : 0;
      return W.fill(W.errors[this.key][i], this.args) + (this.hint ? ' ' + W.fill(W.errors.didYouMean[i], [this.hint]) : '');
    }
  }
  // The closest known word, for "did you mean...?"
  function closest(word, list) {
    if (Object.hasOwn(W.instead, norm(word))) return W.instead[norm(word)];
    const a = norm(word); let best = null, least = Math.max(1, Math.floor(a.length / 3)) + .5;
    for (const w of list) {
      const b = norm(w); let row = [...Array(b.length + 1).keys()];
      for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
      if (row[b.length] < least) { least = row[b.length]; best = w; }
    }
    return best;
  }

  /* ---------- 1. Text to tokens ---------- */
  function read(source, line = 1) {
    const tokens = [], indents = [0]; let i = 0, depth = 0, fresh = true;
    const add = (type, value, start) => tokens.push({ type, value, line, start, end: i, key: type === 'name' ? norm(value) : value });
    while (i < source.length) {
      if (fresh && !depth) {                                                // spaces at the start show which lines belong together
        const space = /^[ \t]*/.exec(source.slice(i))[0], next = source[i + space.length]; i += space.length; fresh = false;
        if (next !== undefined && next !== '\n' && next !== '#' && next !== '\r') {
          const width = space.replaceAll('\t', '    ').length;
          if (width > indents.at(-1)) { indents.push(width); add('indent', '', i); }
          while (width < indents.at(-1)) { indents.pop(); add('dedent', '', i); }
          if (width !== indents.at(-1)) throw new FilloError('badIndent', line);
        }
        continue;
      }
      const c = source[i], start = i;
      if (c === '\n') { i++; if (!depth && tokens.length && !['line', 'indent', 'dedent'].includes(tokens.at(-1).type)) add('line', '', start); line++; fresh = true; }
      else if (/\s/.test(c)) i++;
      else if (c === '#') while (i < source.length && source[i] !== '\n') i++;
      else if (/\d/.test(c)) { const m = /^\d+(\.\d+)?/.exec(source.slice(i)); i += m[0].length; add('number', +m[0], start); }
      else if ('"“”„\''.includes(c) || /[fF]/.test(c) && '"“”„\''.includes(source[i + 1] ?? ' ')) {
        const format = /[fF]/.test(c); if (format) i++;
        const close = source[i] === "'" ? "'" : '"“”'; let text = ''; i++;
        while (i < source.length && !close.includes(source[i]) && source[i] !== '\n') text += source[i++];
        if (i >= source.length || source[i] === '\n') throw new FilloError('openText', line);
        i++; add(format ? 'format' : 'text', text, start);
      }
      else if (/[\p{L}_]/u.test(c)) { const m = /^[\p{L}\p{N}\p{M}_]+/u.exec(source.slice(i)); i += m[0].length; add('name', m[0], start); }
      else {
        const two = source.slice(i, i + 2), op = ['==', '!=', '<=', '>=', '**', '//', '+=', '-=', '*=', '/='].includes(two) ? two : c;
        if (!'+-*/%=<>()[],.:'.includes(op[0]) && op !== '!=') throw new FilloError('badCharacter', line, [c]);
        i += op.length; if ('(['.includes(op)) depth++; if (')]'.includes(op)) depth = Math.max(0, depth - 1);
        add('symbol', op, start);
      }
    }
    if (tokens.length && tokens.at(-1).type !== 'line') add('line', '', i);
    while (indents.pop()) add('dedent', '', i);
    add('end', '', i);
    return tokens;
  }

  /* ---------- 2. Tokens to tree ---------- */
  function parse(source, firstLine = 1, single = false) {
    const tokens = read(source, firstLine); let p = 0;
    const now = () => tokens[p], fail = (key, args, hint, at = now()) => { throw new FilloError(key, at.line, args, hint); };
    const isWord = w => now().type === 'name' && now().key === w, isSymbol = s => now().type === 'symbol' && now().value === s;
    const isKeyword = t => t.type === 'name' && W.keywordKeys.has(t.key);
    const takeWord = w => isWord(w) && !!++p, takeSymbol = s => isSymbol(s) && !!++p;
    const needWord = w => { if (!takeWord(w)) fail('needWord', [W.keywordKeys.get(w)], null, tokens[p - 1]); };
    const needSymbol = s => { if (!takeSymbol(s)) fail(isSymbol('=') ? 'doubleEquals' : 'needSymbol', [s], null, tokens[p - 1]); };
    const oddWord = t => fail('unexpected', [t.value || '…'], Object.hasOwn(W.instead, t.key) ? W.instead[t.key] : null, t);
    const endLine = () => { if (now().type === 'end' || now().type === 'dedent') return; if (now().type !== 'line') isSymbol('=') ? fail('doubleEquals') : oddWord(now()); p++; };
    const node = (type, start, more) => ({ type, line: tokens[start].line, code: source.slice(tokens[start].start, tokens[p - 1].end), ...more });
    function newName() {
      const t = now(); if (t.type !== 'name') fail('needValue', [], null, tokens[Math.max(0, p - 1)]);
      if (isKeyword(t) || W.commandKeys.has(t.key)) fail('reserved', [t.value]);
      p++; return t;
    }

    /* Calculations, from the weakest operator to the strongest */
    const levels = [['ose'], ['dhe'], null, ['==', '!=', '<', '>', '<=', '>=', 'ne'], ['+', '-'], ['*', '/', '%', '//']];
    function expression(level = 0) {
      const start = p;
      if (level === 6) return unary();
      if (level === 2) { if (!takeWord('jo')) return expression(3); const value = expression(2); return node('not', start, { value }); }
      let left = expression(level + 1);
      while ((now().type === 'symbol' || now().type === 'name') && levels[level].includes(now().key)) {
        const op = now().key; p++;
        const right = expression(level + 1);
        left = node(level < 2 ? 'logic' : 'binary', start, { op, left, right });
      }
      return left;
    }
    function unary() { const start = p; if (takeSymbol('-')) { const value = unary(); return node('minus', start, { value }); } return power(); }
    function power() { const start = p, left = postfix(); if (takeSymbol('**')) { const right = unary(); return node('binary', start, { op: '**', left, right }); } return left; }
    function postfix() {
      const start = p; let value = primary();
      for (;;) {
        if (takeSymbol('[')) { const index = expression(); needSymbol(']'); value = node('index', start, { list: value, index }); }
        else if (takeSymbol('.')) {                                         //  lista.shto(5)  is the same as  shto(lista, 5)
          const t = now(); if (t.type !== 'name') fail('needValue'); p++; needSymbol('(');
          const args = many(')'); value = node('call', start, { name: t.value, key: t.key, args: [value, ...args], method: true });
        } else return value;
      }
    }
    function many(close) { const out = []; if (!isSymbol(close)) do { if (isSymbol(close)) break; out.push(expression()); } while (takeSymbol(',')); needSymbol(close); return out; }
    function primary() {
      const start = p, t = now();
      if (t.type === 'number' || t.type === 'text') { p++; return node('value', start, { value: t.value }); }
      if (t.type === 'format') {                                            //  f"Tung {emri}"
        p++; const parts = t.value.split(/{([^{}]*)}/).map((x, i) => i % 2 ? parse(x, t.line, true) : x);
        return node('format', start, { parts });
      }
      if (takeSymbol('(')) { const e = expression(); needSymbol(')'); return { ...e, code: source.slice(t.start, tokens[p - 1].end), wrapped: true }; }
      if (takeSymbol('[')) { const items = many(']'); return node('list', start, { items }); }
      if (t.type !== 'name') fail('needValue', [], null, tokens[Math.max(0, p - 1)]);
      if (['vertete', 'gabuar', 'asgje'].includes(t.key)) { p++; return node('value', start, { value: t.key === 'asgje' ? null : t.key === 'vertete' }); }
      if (isKeyword(t)) oddWord(t);
      p++;
      if (takeSymbol('(')) { const args = many(')'); return node('call', start, { name: t.value, key: t.key, args }); }
      return node('name', start, { name: t.value, key: t.key });
    }
    if (single) { const e = expression(); if (now().type !== 'line') oddWord(now()); return e; }

    /* Lines */
    function block() {                                                      // a colon, then the lines that are moved to the right
      if (!takeSymbol(':')) { if (isSymbol('=')) fail('doubleEquals'); now().type === 'line' ? fail('needColon', [], null, tokens[p - 1]) : oddWord(now()); }
      if (now().type !== 'line') return [statement()];
      const opener = tokens[p - 1]; p++;
      if (now().type !== 'indent') fail('needBlock', [], null, opener);
      p++; const body = lines('dedent'); p++;
      return body;
    }
    function lines(stop) { const body = []; while (now().type !== stop) { if (now().type === 'indent') fail('extraIndent'); body.push(statement()); } return body; }
    function when() {
      const t = now(); p++;
      const test = expression(), yes = block(), other = now(); let no = null, noLine = 0;
      if (takeWord('perndryshe')) { if (isWord('nese')) no = [when()]; else { noLine = other.line; no = block(); } }
      return { type: 'if', line: t.line, test, yes, no, noLine };
    }
    function statement() {
      const start = p, t = now(), at = { line: t.line }, finish = s => { endLine(); return s; };
      if (isWord('nese')) return when();
      if (isWord('perndryshe')) fail('elseAlone');
      if (takeWord('perserit')) { const count = expression(); needWord('here'); return { type: 'repeat', ...at, count, body: block() }; }
      if (takeWord('perderisa')) { const test = expression(); return { type: 'while', ...at, test, body: block() }; }
      if (takeWord('per')) { const v = newName(); needWord('ne'); const list = expression(); return { type: 'each', ...at, name: v.value, key: v.key, list, body: block() }; }
      if (takeWord('funksioni')) {
        const v = newName(), params = []; needSymbol('(');
        if (!isSymbol(')')) do params.push(newName()); while (takeSymbol(',')); needSymbol(')');
        return { type: 'function', ...at, name: v.value, key: v.key, params: params.map(x => ({ name: x.value, key: x.key })), body: block() };
      }
      if (takeWord('kthe')) return finish({ type: 'return', ...at, value: now().type === 'line' ? null : expression() });
      for (const [word, type] of [['ndalo', 'stop'], ['vazhdo', 'skip'], ['kalo', 'pass']]) if (takeWord(word)) return finish({ type, ...at });
      const next = tokens[p + 1];
      if (t.type === 'name' && next.type === 'symbol' && ['=', '+=', '-=', '*=', '/='].includes(next.value)) {
        const v = newName(); p++; let value = expression();
        if (next.value !== '=') value = { type: 'binary', line: t.line, op: next.value[0], left: { type: 'name', line: t.line, name: v.value, key: v.key, code: v.value }, right: value, code: `${v.value} ${next.value[0]} ${value.code}` };
        return finish({ type: 'set', ...at, name: v.value, key: v.key, value });
      }
      // printo "Tung"  works too: the brackets are added by the tidy button
      if (t.type === 'name' && !isKeyword(t) && (['number', 'text', 'format', 'line'].includes(next.type) || next.type === 'name' && !isKeyword(next))) {
        p++; const args = []; if (now().type !== 'line') do args.push(expression()); while (takeSymbol(','));
        return finish(node('do', start, { name: t.value, key: t.key, args, bare: true }));
      }
      const e = expression();
      if (e.type === 'call' && !e.wrapped) return finish({ ...e, type: 'do' });
      const change = ['=', '+=', '-=', '*=', '/='].find(isSymbol);
      if (e.type === 'index' && change) {
        p++; let value = expression(); if (change !== '=') value = { type: 'binary', line: t.line, op: change[0], left: e, right: value, code: `${e.code} ${change[0]} ${value.code}` };
        return finish({ type: 'setIndex', ...at, list: e.list, index: e.index, value });
      }
      if (now().type !== 'line') oddWord(now());
      fail('notCommand', [e.code], null, t);
    }
    if (now().type === 'indent') fail('extraIndent');
    return lines('end');
  }

  /* ---------- 3. Tree to small instructions ---------- */
  function compile(source) {
    const tree = parse(source), code = [], functions = new Map(), globals = new Set(); let hidden = 0;
    const emit = (op, a, b) => code.push({ op, a, b }) - 1, here = () => code.length;
    const walk = (list, visit) => list?.forEach(s => { visit(s); ['body', 'yes', 'no'].forEach(k => walk(s[k], visit)); });
    // Names given a value outside functions are shared by the whole program
    tree.forEach(function top(s) { if (s.type === 'function') return; if (['set', 'each'].includes(s.type)) globals.add(s.key); ['body', 'yes', 'no'].forEach(k => s[k]?.forEach(top)); });
    walk(tree, s => { if (s.type === 'function') functions.set(s.key, { name: s.name, params: s.params, node: s }); });

    function scope(fn) {
      const local = new Set(fn?.params.map(x => x.key));
      if (fn) walk(fn.body, s => { if (s.type === 'each' || s.type === 'set' && !globals.has(s.key)) local.add(s.key); });
      const isLocal = key => !fn || local.has(key) || key[0] === '#', loops = [];
      const load = (key, name, line) => emit(isLocal(key) ? 'load' : 'loadGlobal', key, { name, line }), store = (key, name) => emit(isLocal(key) ? 'store' : 'storeGlobal', key, name);
      const num = v => emit('push', v);
      function call(s, line) {
        const f = functions.get(s.key), known = W.commandKeys.get(s.key);
        if (!f && !known) throw new FilloError('unknownCommand', line, [s.name], closest(s.name, [...W.commandKeys.values(), ...W.keywordKeys.values(), ...[...functions.values()].map(x => x.name)]));
        const spec = f ? null : W.commands[known][0].split(' ').filter(Boolean), least = f ? f.params.length : spec.filter(x => !x.endsWith('?')).length, most = f ? least : spec.some(x => x.endsWith('+')) ? 99 : spec.length;
        if (s.args.length < least || s.args.length > most) throw new FilloError('argCount', line, [f ? f.name : known, least, s.args.length]);
        s.args.forEach(value); emit(f ? 'call' : 'command', f ? s.key : known, { count: s.args.length, line });
      }
      function value(e) {
        const line = e.line;
        if (e.type === 'value') num(e.value);
        else if (e.type === 'name') load(e.key, e.name, line);
        else if (e.type === 'list') { e.items.forEach(value); emit('list', e.items.length); }
        else if (e.type === 'index') { value(e.list); value(e.index); emit('index', line); }
        else if (e.type === 'format') { e.parts.forEach(x => typeof x === 'string' ? num(x) : value(x)); emit('format', e.parts.length); }
        else if (e.type === 'minus') { num(0); value(e.value); emit('binary', '-', line); }
        else if (e.type === 'not') { value(e.value); emit('not'); }
        else if (e.type === 'binary') { value(e.left); value(e.right); emit('binary', e.op, line); }
        else if (e.type === 'logic') { value(e.left); const j = emit(e.op === 'dhe' ? 'jumpFalseKeep' : 'jumpTrueKeep'); value(e.right); code[j].a = here(); }
        else call(e, line);
      }
      // before: once. test: every round. each: start of a round. after: end of a round, also after "vazhdo"
      function loop(s, before, test, each, after) {
        before(); const top = here(); emit('line', s.line); test(); const out = emit('jumpFalse'), jumps = { stop: [], skip: [] }; loops.push(jumps);
        each(); lines(s.body); jumps.skip.forEach(j => code[j].a = here()); after(); emit('jump', top); code[out].a = here(); jumps.stop.forEach(j => code[j].a = here()); loops.pop();
      }
      function lines(list) {
        for (const s of list) {
          const id = '#' + hidden++;
          if (s.type === 'function') continue;
          if (['set', 'setIndex', 'do', 'if', 'return', 'stop', 'skip', 'pass'].includes(s.type)) emit('line', s.line);
          if (s.type === 'set') { value(s.value); store(s.key, s.name); }
          else if (s.type === 'setIndex') { value(s.list); value(s.index); value(s.value); emit('setIndex', s.line); }
          else if (s.type === 'do') { call(s, s.line); emit('pop'); }
          else if (s.type === 'if') { value(s.test); const j = emit('jumpFalse'); lines(s.yes); if (s.no) { const k = emit('jump'); code[j].a = here(); lines(s.no); code[k].a = here(); } else code[j].a = here(); }
          else if (s.type === 'return') { if (!fn) throw new FilloError('returnOutside', s.line); s.value ? value(s.value) : num(null); emit('return'); }
          else if (s.type === 'stop' || s.type === 'skip') { if (!loops.length) throw new FilloError('stopOutside', s.line, [s.type === 'stop' ? 'ndalo' : 'vazhdo']); loops.at(-1)[s.type].push(emit('jump')); }
          else if (s.type === 'while') loop(s, () => {}, () => value(s.test), () => {}, () => {});
          else if (s.type === 'repeat') loop(s, () => { value(s.count); emit('needNumber', s.line); store(id); }, () => { load(id); num(1); emit('binary', '>=', s.line); }, () => {}, () => { load(id); num(1); emit('binary', '-', s.line); store(id); });
          else if (s.type === 'each' && s.list.type === 'call' && s.list.key === 'rangu' && s.list.args.length > 0 && s.list.args.length < 4) {   // counting without building a list
            const [from, to, step] = s.list.args.length === 1 ? [null, s.list.args[0]] : s.list.args, number = (e, other, name) => { e ? value(e) : num(other); emit('needNumber', s.line); store(name); };
            loop(s, () => { number(from, 0, id); number(to, 0, id + 'e'); number(step, 1, id + 's'); }, () => { load(id); load(id + 'e'); load(id + 's'); emit('inRange'); },
              () => { load(id); store(s.key, s.name); }, () => { load(id); load(id + 's'); emit('binary', '+', s.line); store(id); });
          }
          else if (s.type === 'each') loop(s, () => { value(s.list); emit('needList', s.line); store(id); num(0); store(id + 'i'); }, () => { load(id + 'i'); load(id); emit('size'); emit('binary', '<', s.line); },
            () => { load(id); load(id + 'i'); emit('index', s.line); store(s.key, s.name); }, () => { load(id + 'i'); num(1); emit('binary', '+', s.line); store(id + 'i'); });
        }
      }
      return lines;
    }
    scope(null)(tree); emit('finish');
    for (const f of functions.values()) { f.start = here(); scope(f.node)(f.node.body); emit('push', null); emit('return'); }
    return { code, functions, tree, globals };
  }

  /* ---------- 4. The machine ---------- */
  const show = v => typeof v === 'number' ? String(+v.toFixed(6)) : v === true ? 'Vërtetë' : v === false ? 'Gabuar' : v == null ? 'Asgjë' : Array.isArray(v) ? '[' + v.map(x => typeof x === 'string' ? `"${x}"` : show(x)).join(', ') + ']' : String(v);
  const quoted = v => typeof v === 'string' ? `"${v}"` : show(v);
  const truth = v => v != null && v !== false && v !== 0 && v !== '' && !(Array.isArray(v) && !v.length);
  const same = (a, b) => Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => same(x, b[i])) : a === b;
  const deg = x => x * Math.PI / 180, tidy = x => +x.toFixed(12);

  class Machine {
    // host does everything outside the machine: writing, drawing, asking
    constructor(source, host = {}) {
      Object.assign(this, compile(source), { host, at: 0, stack: [], line: 0, done: false });
      this.globals = new Map(); this.frames = [{ vars: this.globals, back: -1 }];
    }
    get vars() { return this.frames.at(-1).vars; }
    needNumber(v, line) { if (typeof v !== 'number' || Number.isNaN(v)) throw new FilloError('needNumber', line, [quoted(v)]); return v; }
    needList(v, line) { if (!Array.isArray(v)) throw new FilloError('needList', line, [quoted(v)]); return v; }
    place(list, i, line) { this.needNumber(i, line); if (i < -list.length || i >= list.length || i % 1) throw new FilloError('outOfList', line, [show(i), list.length]); return i < 0 ? i + list.length : i; }
    calculate(op, a, b, line) {
      if (op === '==') return same(a, b); if (op === '!=') return !same(a, b);
      if (op === 'ne') return typeof b === 'string' ? b.includes(show(a)) : this.needList(b, line).some(x => same(a, x));
      const texts = (typeof a === 'string') + (typeof b === 'string');
      if (op === '+' && texts === 2) return a + b;
      if (op === '+' && Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
      if (op === '+' && texts) throw new FilloError('joinText', line);
      if (op === '*' && texts === 1) { const [t, n] = typeof a === 'string' ? [a, b] : [b, a]; return t.repeat(Math.max(0, Math.min(1e5, this.needNumber(n, line)))); }
      if (['<', '>', '<=', '>='].includes(op) && texts) { if (texts === 1) throw new FilloError('compareText', line, [quoted(a), quoted(b)]); }
      else { this.needNumber(a, line); this.needNumber(b, line); }
      if (['/', '%', '//'].includes(op) && b === 0) throw new FilloError('divideZero', line);
      return { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '//': Math.floor(a / b), '%': ((a % b) + b) % b, '**': a ** b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[op];
    }
    command(name, args, line) {
      W.commands[name][0].split(' ').forEach((kind, i) => { if (args[i] === undefined) return; if (kind[0] === 'n') this.needNumber(args[i], line); if (kind[0] === 'l') this.needList(args[i], line); });
      const [a, b] = args;
      switch (name) {
        case 'rastësi': { const lo = Math.ceil(Math.min(a, b)), hi = Math.floor(Math.max(a, b)); return lo + Math.floor(Math.random() * (hi - lo + 1)); }
        case 'rrumbullako': return Math.round(a);
        case 'rrënjë': return Math.sqrt(Math.max(0, a));
        case 'sin': return tidy(Math.sin(deg(a)));
        case 'cos': return tidy(Math.cos(deg(a)));
        case 'gjatësia': return Array.isArray(a) ? a.length : show(a).length;
        case 'shto': a.push(b); return null;
        case 'tekst': return show(a);
        case 'numër': { const n = typeof a === 'string' ? (a.trim() ? Number(a.replace(',', '.')) : NaN) : Number(a); if (Number.isNaN(n) || Array.isArray(a)) throw new FilloError('notNumberText', line, [quoted(a)]); return n; }
        case 'rangu': { const [from, to] = b === undefined ? [0, a] : [a, b], by = args[2] ?? 1, out = []; if (by) for (let i = from; by > 0 ? i < to : i > to; i += by) { if (out.push(i) > 1e5) break; } return out; }
        case 'hiq': return a.splice(this.place(a, b, line), 1)[0];
        case 'ngjyra': case 'pastro': {
          if (a === undefined) return this.host[name]?.();
          const colour = typeof a === 'number' ? `hsl(${((a % 360) + 360) % 360} 72% 48%)` : W.colours[W.colourKeys.get(norm(String(a)))] || (/^#[0-9a-f]{6}$/i.test(a) ? a : null);
          if (!colour) throw new FilloError('badColour', line, [quoted(a)]);
          return this.host[name]?.(colour);
        }
        case 'printo': return this.host.printo?.(args.map(show).join(' '));
        case 'etiketë': return this.host['etiketë']?.(show(a), ...args.slice(1));
        default: return this.host[name]?.(...args);
      }
    }
    answer(value) { this.stack.push(value); }                              // gives the answer to pyet() back to the program
    /* Runs until something interesting happens. Returns:
       'line' (only when stepping), 'wait', 'ask', 'more' (time for a break) or 'done' */
    run({ step = false, limit = 100000 } = {}) {
      const { code, stack } = this;
      while (limit-- > 0) {
        const { op, a, b } = code[this.at++];
        switch (op) {
          case 'line': this.line = a; if (step) return { state: 'line', line: a }; break;
          case 'push': stack.push(a); break;
          case 'pop': stack.pop(); break;
          case 'load': case 'loadGlobal': {
            const vars = op === 'load' ? this.vars : this.globals;
            if (vars.has(a)) stack.push(vars.get(a).value);
            else if (W.colourKeys.has(a)) stack.push(W.colourKeys.get(a));  // lets people write  ngjyra kuqe
            else throw new FilloError('unknownName', b?.line ?? this.line, [b?.name], closest(b?.name ?? '', [...this.vars.values(), ...this.globals.values()].map(x => x.name).filter(Boolean)));
            break;
          }
          case 'store': this.vars.set(a, { name: b, value: stack.pop() }); break;
          case 'storeGlobal': this.globals.set(a, { name: b, value: stack.pop() }); break;
          case 'list': stack.push(a ? stack.splice(-a) : []); break;
          case 'size': stack.push(stack.pop().length); break;
          case 'format': stack.push(stack.splice(-a).map(show).join('')); break;
          case 'index': { const i = stack.pop(), l = stack.pop(); if (typeof l === 'string') stack.push(l[this.place(l, i, a)]); else stack.push(this.needList(l, a)[this.place(l, i, a)]); break; }
          case 'setIndex': { const v = stack.pop(), i = stack.pop(), l = this.needList(stack.pop(), a); l[this.place(l, i, a)] = v; break; }
          case 'binary': { const r = stack.pop(), l = stack.pop(); stack.push(this.calculate(a, l, r, b)); break; }
          case 'not': stack.push(!truth(stack.pop())); break;
          case 'needNumber': this.needNumber(stack.at(-1), a); break;
          case 'needList': stack.push([...this.needList(stack.pop(), a)]); break;
          case 'inRange': { const s = stack.pop(), to = stack.pop(), i = stack.pop(); stack.push(s > 0 ? i < to - 1e-9 : s < 0 ? i > to + 1e-9 : false); break; }
          case 'jump': this.at = a; break;
          case 'jumpFalse': if (!truth(stack.pop())) this.at = a; break;
          case 'jumpFalseKeep': if (!truth(stack.at(-1))) this.at = a; else stack.pop(); break;
          case 'jumpTrueKeep': if (truth(stack.at(-1))) this.at = a; else stack.pop(); break;
          case 'call': {
            if (this.frames.length > 1500) throw new FilloError('tooDeep', b.line);
            const f = this.functions.get(a), args = b.count ? stack.splice(-b.count) : [];
            this.frames.push({ vars: new Map(f.params.map((x, i) => [x.key, { name: x.name, value: args[i] }])), back: this.at, name: f.name }); this.at = f.start; break;
          }
          case 'return': this.at = this.frames.pop().back; break;
          case 'command': {
            const args = b.count ? stack.splice(-b.count) : [], result = this.command(a, args, b.line);
            if (a === 'prit') { stack.push(null); return { state: 'wait', seconds: Math.max(0, args[0]) }; }
            if (a === 'pyet') return { state: 'ask', question: show(args[0]) };
            stack.push(result ?? null); break;
          }
          case 'finish': this.at--; this.done = true; return { state: 'done' };
        }
      }
      return { state: 'more' };
    }
  }

  /* ---------- Help for people: explain a line, tidy a program ---------- */
  const lineTexts = {
    set: ['Mbaj mend {1} me emrin {0}.', 'Remember {1} under the name {0}.'], setIndex: ['Ndrysho gjënë numër {1} të listës {0} në {2}.', 'Change item number {1} of the list {0} to {2}.'],
    if: ['Nëse {0}, bëj rreshtat brenda. Përndryshe kaloji.', 'If {0}, do the lines inside. Otherwise skip them.'], repeat: ['Bëj {0} herë rreshtat brenda.', 'Do the lines inside {0} times.'],
    while: ['Përsërit rreshtat brenda për sa kohë që {0}.', 'Keep repeating the lines inside for as long as {0}.'], each: ['Merr një nga një gjërat e {1} dhe quaji {0}.', 'Take the things in {1} one by one and call each {0}.'],
    upTo: ['Numëro nga 0 dhe ndalo para {1}. Çdo herë numri quhet {0}.', 'Count from 0 and stop before {1}. Each time, the number is called {0}.'], range: ['Numëro nga {1} dhe ndalo para {2}. Çdo herë numri quhet {0}.', 'Count from {1} and stop before {2}. Each time, the number is called {0}.'],
    stepped: ['Numëro nga {1}, me hapa nga {3}, dhe ndalo para {2}. Çdo herë numri quhet {0}.', 'Count from {1} in steps of {3} and stop before {2}. Each time, the number is called {0}.'],
    function: ['Mëso një komandë të re me emrin {0}. Ajo punon kur e thërret.', 'Teach a new command called {0}. It runs when you call it.'], return: ['Mbaro funksionin dhe kthe {0}.', 'Finish the function and give back {0}.'], leave: ['Mbaro funksionin këtu.', 'Finish the function here.'],
    stop: ['Dil nga përsëritja.', 'Leave the loop.'], skip: ['Kalo menjëherë te hera tjetër e përsëritjes.', 'Go straight to the next round of the loop.'], pass: ['Mos bëj asgjë.', 'Do nothing.'],
    own: ['Bëj komandën tënde {0}.', 'Do your own command {0}.'], else: ['Përndryshe, bëj rreshtat brenda.', 'Otherwise, do the lines inside.']
  };
  function explain(source, lang) {
    const i = lang === 'en' ? 1 : 0, out = new Map(), tell = (line, key, ...args) => out.set(line, W.fill(lineTexts[key][i], args)), c = x => x?.code ?? '';
    const answer = v => { const ask = v.key === 'pyet' ? v : v.key === 'numer' && v.args?.[0]?.key === 'pyet' ? v.args[0] : null; return ask?.args.length ? (i ? 'the answer to ' : 'përgjigjen e pyetjes ') + c(ask.args[0]) : c(v); };
    (function visit(list) {
      list?.forEach(s => {
        if (s.type === 'do') { const known = W.commandKeys.get(s.key); known ? out.set(s.line, W.fill(W.commands[known][1 + i], s.args.map(c))) : tell(s.line, 'own', s.name); }
        else if (s.type === 'each' && s.list.key === 'rangu' && s.list.args?.length) tell(s.line, ['upTo', 'range', 'stepped'][Math.min(3, s.list.args.length) - 1], s.name, ...s.list.args.map(c));
        else if (s.type === 'return' && !s.value) tell(s.line, 'leave');
        else tell(s.line, s.type, ...({ set: () => [s.name, answer(s.value)], setIndex: () => [c(s.list), c(s.index), c(s.value)], if: () => [c(s.test)], repeat: () => [c(s.count)], while: () => [c(s.test)], each: () => [s.name, c(s.list)], function: () => [s.name], return: () => [c(s.value)] }[s.type]?.() ?? []));
        if (s.noLine) tell(s.noLine, 'else');
        visit(s.body); visit(s.yes); visit(s.no);
      });
    })(parse(source));
    return out;
  }
  // Writes known words with their proper ë and ç, uses 4 spaces for every level, and adds forgotten brackets
  function tidyUp(source) {
    const bare = new Set(), levels = [0]; try { (function visit(l) { l?.forEach(s => { if (s.bare) bare.add(s.line); visit(s.body); visit(s.yes); visit(s.no); }); })(parse(source)); } catch {}
    return source.split('\n').map((raw, n) => {
      const line = raw.trim(); if (!line) return '';
      const width = /^[ \t]*/.exec(raw)[0].replaceAll('\t', '    ').length;
      if (line[0] !== '#') { if (width > levels.at(-1)) levels.push(width); while (width < levels.at(-1)) levels.pop(); }
      let text = line.split(/([fF]?"[^"]*"?|[fF]?'[^']*'?|#.*)/).map((s, i) => i % 2 ? s : s.replace(/[\p{L}\p{N}\p{M}_]+/gu, w => W.keywordKeys.get(norm(w)) ?? W.commandKeys.get(norm(w)) ?? w)).join('');
      if (bare.has(n + 1) && !text.includes('#')) text = text.replace(/^([\p{L}\p{N}\p{M}_]+)\s*(.*)$/u, '$1($2)');
      return '    '.repeat(levels.length - 1) + text;
    }).join('\n');
  }
  return { FilloError, Machine, compile, parse, read, explain, tidyUp, show, closest };
})();
if (typeof module !== 'undefined') module.exports = Fillo;
