// The scanner. It stays open so everything going to one place can be scanned in one go.
{
const $ = i => document.getElementById(i), {esc, cols, skein} = ART, U = window.UI, ctx = {mode: 'in', hold: [], tote: '', from: '', proj: '', pend: null};
const HINT = {in: 'Scan the location’s label, then the yarn going in it.', use: 'Scan each skein as it comes out.', move: 'Scan a skein, then the label of where it’s going.', look: 'Scan any barcode, or type a color or name below. In a store, this tells you if you already have it.'};
let cam = null, timer = 0, tick = 0, last = '', lastT = 0, seen = '', undo = null, redo = null, paused = false;
const native = 'BarcodeDetector' in window ? BarcodeDetector.getSupportedFormats().then(f => new BarcodeDetector({formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'].filter(x => f.includes(x))})).catch(() => null) : Promise.resolve(null);
const readers = [];
async function decode(c, hard = true) {
  const d = await native; if (d) try { const r = await d.detect(c); if (r[0]) return r[0].rawValue } catch {}
  // The quick read takes a fraction of the time. The thorough one copes better with a tilted or worn label, so it gets a turn now and then.
  const k = hard ? 1 : 0; if (!readers[k]) { const B = ZX.BarcodeFormat, h = new Map([[ZX.DecodeHintType.POSSIBLE_FORMATS, [B.EAN_13, B.UPC_A, B.EAN_8, B.UPC_E, B.CODE_128]]]); if (hard) h.set(ZX.DecodeHintType.TRY_HARDER, true); readers[k] = new ZX.MultiFormatReader; readers[k].setHints(h) } const reader = readers[k];
  try { return reader.decodeWithState(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.HTMLCanvasElementLuminanceSource(c)))).getText() } catch { return '' } finally { reader.reset() }
}
// The same number however it was read: 12-digit barcodes become 13.
const clean = t => { t = String(t || '').trim().toUpperCase().replace(/[\s-]/g, ''); if (/^[TM]\d{1,2}$/.test(t)) return t[0] + t.slice(1).padStart(3, '0'); return /^\d{12}$/.test(t) ? '0' + t : t };
const checks = t => !/^\d{13}$/.test(t) || (10 - [...t.slice(0, 12)].reduce((a, c, k) => a + c * (k % 2 ? 3 : 1), 0) % 10) % 10 === +t[12];
// Putting yarn away: a high beep and a green frame means it's in, a low beep and an orange one means take a look.
let tone = null; const wake = () => { try { tone ||= new (window.AudioContext || window.webkitAudioContext); tone.resume() } catch {} }, inBatch = () => ctx.mode === 'in', steady = () => ctx.mode === 'in' || ctx.mode === 'use';
const note = ok => { if (!steady()) return; wake(); try { const o = tone.createOscillator(), g = tone.createGain(), t = tone.currentTime; o.frequency.value = ok ? 1040 : 300; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + (ok ? .14 : .32)); o.connect(g).connect(tone.destination); o.start(t); o.stop(t + .35) } catch {} if (!ok) { $('cam').classList.remove('ok'); $('cam').classList.add('no'); setTimeout(() => $('cam').classList.remove('no'), 700) } };
const beep = () => { navigator.vibrate?.(60); $('cam').classList.add('ok'); setTimeout(() => $('cam').classList.remove('ok'), 450) };
function setup() {
  $('mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === ctx.mode)); if (!DB.tote(ctx.tote)) ctx.tote = DB.s.totes.length === 1 ? DB.s.totes[0].id : ''; if (!DB.tote(ctx.from)) ctx.from = ''; if (!DB.made(ctx.proj) || DB.made(ctx.proj).done) ctx.proj = '';
  $('ctx').innerHTML = ctx.mode === 'in' ? `<label class="dest${ctx.tote ? '' : ' first'}"><span>${ctx.tote ? 'Going into' : ctx.hold.length ? `${ctx.hold.length} waiting. Going into` : 'Going into'}</span><select id="cT">${ctx.tote ? '' : '<option value="">Scan it or pick it</option>'}${U.toteOpts(ctx.tote)}</select></label>` : ctx.mode === 'use' ? `<label class="dest${ctx.proj ? '' : ' first'}"><span>Using it for</span><select id="cP">${U.projOpts(ctx.proj)}<option value="+">Start a new project…</option></select></label>` : `<p style="color:#d9cbe0">${HINT[ctx.mode]}</p>`;
  if ($('cT')) $('cT').onchange = e => { const t = DB.tote(e.target.value); if (t) spot(t) };
  if ($('cP')) $('cP').onchange = e => e.target.value === '+' ? fresh1() : forProj(e.target.value);
  if (!cam) $('camT').textContent = HINT[ctx.mode]; list();
}
// Steps out to a form, then comes back to scanning.
function away(f) { paused = true; $('scan').close(); U.back = () => { U.back = null; paused = false; open(ctx.mode) }; f() }
function show(o) {
  undo = o.undo || null; $('res').classList.toggle('busy', !!o.busy); redo = o.redo || null; const pic = o.y ? U.photo(o.y) : o.m ? U.pc(o.m) : ''; $('res').hidden = false;
  $('res').innerHTML = `<div class="r"${pic ? '' : ' style="grid-template-columns:1fr;min-height:0"'}>${pic ? `<span style="--x:${o.y ? cols(o.y)[0] : '#b9a9c6'}">${pic}</span>` : ''}<div><b>${esc(o.t)}</b>${o.s ? `<p>${esc(o.s)}</p>` : ''}${o.d ? `<p class="d">${esc(o.d)}</p>` : ''}</div></div>${o.to !== undefined ? `<label class="pk">Or pick it<select id="rT"><option value="">Choose a location</option>${DB.places.filter(t => t.id !== o.to).map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label>` : ''}${o.a?.length || o.undo ? `<div class="a">${(o.a || []).map((x, i) => `<button data-i="${i}"${i ? '' : ' class="p"'}>${esc(x[0])}</button>`).join('')}${o.undo ? '<button data-i="u">Undo</button>' : ''}</div>` : ''}`; $('res').acts = (o.a || []).map(x => x[1]); if ($('rT')) $('rT').onchange = e => { const t = DB.tote(e.target.value); if (t) land(t) };
}
$('res').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; if (b.dataset.i === 'u') { undo?.(); setup(); return show({t: 'Undone', s: 'That scan was taken back.'}) } $('res').acts[b.dataset.i]() };
const where = y => [...Object.entries(y.stock).map(([t, n]) => `${n} in ${U.toteName(t)}`), ...Object.keys(y.parts).map(t => `a partial in ${U.toteName(t)}`)].join(', ') || 'None left';
const partMove = (y, x) => { ctx.pend = {y, t: x, part: true}; show({y, t: `Moving a partial ${U.yName(y)}`, s: `From ${U.toteName(x)}`, d: 'Now scan where it’s going', to: x}) };
const ps0 = y => { const x = Object.keys(y.parts)[0]; x ? partMove(y, x) : show({y, t: U.yName(y), s: 'None left to move.'}) };
// One line over the camera, so nothing on the page moves while scanning.
let sT = 0; const say = (t, ok = true) => { const e = $('camS'); clearTimeout(sT); e.textContent = t; e.className = ok ? 'on' : 'on bad'; sT = setTimeout(() => e.className = '', ok ? 2200 : 4200) };
const oops = (t, s1) => { if (!steady()) return show({t, s: s1}); note(false); say(t + '. ' + s1, false) };
// Yarn scanned before its location waits here until the location is scanned or picked.
const wait = f => { if (ctx.mode !== 'in' || ctx.tote) return false; ctx.hold.push(f); note(false); setup(); say('Now scan where it’s going', false); return true };
const act = {
  in(y, sure) { if (wait(() => act.in(y, sure))) return; if (!sure && DB.busy(y)) { $('res').hidden = true; if (!rows.some(r => r.back && r.y === y.id)) rows.unshift({y: y.id, back: true}); note(false); say('Is it left over from a project?', false); return list() } put(y) },
  // Taking yarn out. It counts as being used right away, even if the app thought there was none left, and the project can come before or after.
  use(y) { const l = Object.entries(y.stock).sort((a, b) => b[1] - a[1]), ps = Object.keys(y.parts), part = !l.length && ps.length > 0, t = part ? (y.parts[ctx.from] ? ctx.from : ps[0]) : y.stock[ctx.from] ? ctx.from : l[0]?.[0] || '', p = ctx.proj;
    DB.change(() => part ? DB.pullPart(y, t, p) : DB.pull(y, t, 1, p)); outs.unshift({y: y.id, p, t, part, l: DB.s.log.at(-1).id}); $('res').hidden = true; note(true); say(`${y.need ? 'Got it' : U.yName(y)}${p ? ', for ' + DB.made(p).name : ' is out'}`); list() },
  move(y) { const l = Object.entries(y.stock).sort((a, b) => b[1] - a[1]); if (!l.length) return ps0(y); const step = (t, n) => { ctx.pend = {y, t, n}; show({y, t: `Moving ${n} ${U.yName(y)}`, s: `From ${U.toteName(t)}`, d: 'Now scan where it’s going', a: [...(n < y.stock[t] ? [['One more', () => step(t, n + 1)], [`All ${y.stock[t]}`, () => step(t, y.stock[t])]] : []), ...Object.keys(y.parts).map(x => ['The partial from ' + U.toteName(x), () => partMove(y, x)]), ...l.filter(x => x[0] !== t).map(x => ['From ' + U.toteName(x[0]), () => step(x[0], 1)])], to: t}) }; step(l[0][0], 1) },
  look(y) { show({y, t: U.yName(y), s: U.yLine(y), d: (DB.has(y) ? `You have ${where(y)}` : DB.busy(y) ? 'None put away' : 'You’ve had this one, but it’s used up') + (DB.busy(y) ? `, ${DB.busy(y)} being used` : ''), a: [['Open it', () => away(() => U.yarn(y.id))]]}) }
};
function land(t) { const p = ctx.pend; ctx.pend = null; if (p.m) { const u = DB.change(() => { p.m.tote = t.id; DB.log('move', {m: p.m.id, n: DB.left(p.m), to: t.id}) }); return show({m: p.m, t: p.m.name, d: `Now in ${t.name}`, undo: u}) } if (p.t === t.id) return show({y: p.y, t: U.yName(p.y), d: `Already in ${t.name}`});
  const u = DB.change(() => { if (p.part) { DB.bump(p.y.parts, p.t, -1); DB.bump(p.y.parts, t.id, 1); return DB.log('move', {y: p.y.id, n: 0, part: 1, tote: p.t, to: t.id}) } const n = Math.min(p.n, p.y.stock[p.t] || 0); DB.stock(p.y, p.t, -n); DB.stock(p.y, t.id, n); DB.log('move', {y: p.y.id, n, tote: p.t, to: t.id}) }); show({y: p.y, t: U.yName(p.y), d: `Moved ${p.part ? 'the partial' : p.n} to ${t.name}`, undo: u}) }
let fresh = '';
// A location was scanned or typed by name.
function spot(t) {
  if (ctx.pend) return land(t); if (ctx.mode === 'in') { const h = ctx.hold; ctx.hold = []; ctx.tote = t.id; $('res').hidden = true; setup(); const d = $('ctx').firstElementChild; d.classList.add('set'); if (h.length) return h.forEach(f => f()); note(true); return say('Now going into ' + t.name) } if (ctx.mode === 'use') { ctx.from = t.id; note(true); return say('Taking yarn from ' + t.name) } const i = DB.inTote(t.id); return show({t: t.name, s: t.place, d: `${U.pl(DB.sum(i.yarn.map(x => x.n)), 'skein')}, ${DB.sum(i.made.map(DB.left))} finished`, a: [['See what’s inside', () => away(() => U.tote(t.id))]]})
}
function code(raw, held) {
  const c = clean(raw); if (!c) return; if (!held) beep();
  if (/^T\d{3,}$/.test(c)) { const t = DB.s.totes.find(x => x.code === c); return t ? spot(t) : oops('That location isn’t here', `Nothing has the label ${c}`) }
  if (checks(c) && wait(() => code(c, true))) return;
  if (/^M\d{3,}$/.test(c)) { const m = DB.s.made.find(x => x.code === c); if (!m) return show({t: 'That label isn’t here', s: `Nothing finished has the label ${c}.`}); const left = DB.left(m);
    if (ctx.mode === 'in' && left) { const t = ctx.tote, u = DB.change(() => { m.tote = t; DB.log('move', {m: m.id, n: left, to: t}) }); return show({m, t: m.name, d: `Now in ${U.toteName(t)}`, undo: u}) }
    if (ctx.mode === 'move' && left) { ctx.pend = {m}; return show({m, t: m.name, s: `In ${U.toteName(m.tote)}`, d: 'Now scan where it’s going', to: m.tote}) }
    return show({m, t: m.name, d: !m.done ? 'Still being made' : left ? `${left} in ${U.toteName(m.tote)}` : 'Already gone', a: [...(left ? [['Donate, give or sell', () => away(() => U.send(m.id))]] : []), ['See what made it', () => away(() => U.made(m.id))]]}) }
  fresh = ''; const add = () => { ctx.mode = 'in'; setup(); code(c) };
  if (!checks(c)) return oops('That didn’t read right', 'Try it again'); ctx.pend = null;
  const l = DB.byCode(c); if (l.length === 1) return act[ctx.mode](l[0]); if (l.length && inBatch()) { const r = rows.find(r => r.c === c); r ? r.n++ : rows.unshift({c, n: 1}); $('res').hidden = true; note(false); say('Which color is it?', false); return list() } if (l.length) return show({t: 'Which color?', s: 'This barcode is on more than one.', a: [...l.map(y => [`${U.yName(y)} (${DB.total(y)})`, () => act[ctx.mode](y)]), ['A new color', () => away(() => U.yarnForm(null, c, l[0]))]]});
  if (ctx.mode === 'in') { const t = ctx.tote, y = {id: DB.id('y'), codes: [c], color: 'New barcode', brand: '', line: '', num: '', fiber: '', note: '', weight: '', yards: 0, colors: [], pic: '', stock: {}, wip: {}, parts: {}, partOut: {}, again: false, added: Date.now(), need: true, find: true}; DB.change(s => { s.yarn.push(y); DB.stock(y, t, 1); DB.log('in', {y: y.id, n: 1, tote: t}) });
    rows.unshift({y: y.id, t, n: 1, l: DB.s.log.at(-1).id, made: true}); $('res').hidden = true; note(true); say('Got it. Next skein'); list(); return FINDER.go() }
  // Yarn the app has never seen, already on its way into a project.
  if (ctx.mode === 'use') { const y = {id: DB.id('y'), codes: [c], color: 'New barcode', brand: '', line: '', num: '', fiber: '', note: '', weight: '', yards: 0, colors: [], pic: '', stock: {}, wip: {}, parts: {}, partOut: {}, again: false, added: Date.now(), need: true, find: true}; DB.change(s => { s.yarn.push(y) }); act.use(y); outs[0].made = true; return FINDER.go() }
  if (ctx.mode === 'look') { fresh = 'x' + c; const me = fresh; show({t: 'Not in the stash', s: `Barcode ${c}`, d: 'You don’t have this one yet. Looking it up…', busy: true, a: [['Add it', add]]}); READ.find(c).then(r => { if (fresh !== me) return; const y = {brand: r?.brand, colors: r?.colors || [r?.hex], img: r?.img}; show(r?.found ? {y, t: r.color || r.yarn, s: [r.brand, r.yarn].filter(Boolean).join(' '), d: 'You don’t have this one yet', a: [['Add it', add]]} : {t: 'Not in the stash', s: `Barcode ${c}`, d: 'You don’t have this one yet', a: [['Add it', add]]}) }).catch(e => { console.error(e); if (fresh === me) show({t: 'Not in the stash', s: `Barcode ${c}`, d: 'You don’t have this one yet', a: [['Add it', add]]}) }); return }
  show({t: 'Not in the stash', s: `Barcode ${c}`, d: 'Add it first, then use it', a: [['Add it', add]]});
}
const stop = () => { clearTimeout(timer); tick++; cam?.getTracks().forEach(t => t.stop()); cam = null; $('vid').srcObject = null; $('vid').hidden = true; $('cam').classList.add('off') };
async function open(mode = ctx.mode, o = {}) {
  if (o.proj) outs = []; Object.assign(ctx, {mode, pend: null}, o); setup(); if (!$('scan').open) { $('scan').showModal(); if (!after) $('res').hidden = true } $('try').hidden = !DB.s.demo; if (after) { show(after); after = null }
  if (cam) return; const me = ++tick; $('camT').textContent = 'Starting the camera…';
  try { const s = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 1280}, height: {ideal: 720}}}); if (me !== tick || !$('scan').open) return s.getTracks().forEach(t => t.stop()); cam = s; $('vid').srcObject = s; $('vid').hidden = false; $('cam').classList.remove('off'); $('camT').textContent = ''; await $('vid').play() }
  catch (e) { console.error(e); if (me === tick) $('camT').textContent = 'The camera isn’t available here. Use a photo of the barcode, or type the number.'; return }
  const c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently: true}), v = $('vid');
  // Two matching reads in a row count as a scan. The same barcode has to leave the frame before it counts again.
  let turn = 0; const loop = async () => { if (me !== tick) return; if (v.videoWidth) { const w = v.videoWidth * .9, h = v.videoHeight * .6; c.width = Math.min(960, w); c.height = c.width * h / w; x.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height); const t = await decode(c, ++turn % 7 === 0), n = Date.now(); if (me !== tick) return; if (t) { if (t === last && n - lastT < 1500) lastT = n; else if (t === seen) { last = t; lastT = n; seen = ''; code(t) } else seen = t } } if (me === tick) timer = setTimeout(loop, 40) }; loop();
}
let after = null;
$('scan').onclose = () => { stop(); ctx.hold = [] }; $('mode').onclick = e => { const b = e.target.closest('button'); if (b) { ctx.mode = b.dataset.m; ctx.pend = null; ctx.hold = []; $('res').hidden = true; last = ''; setup() } };
$('typ').onsubmit = e => { e.preventDefault(); const v = $('typI').value.trim(); $('typI').value = ''; const at = DB.places.find(t => t.name.toLowerCase() === v.toLowerCase()); if (at) return spot(at); if (/^[tm]?[\d\s-]+$/i.test(v)) return code(v);
  const w = v.toLowerCase().split(/\s+/), hit = s => w.every(k => s.toLowerCase().includes(k)), ks = U.words(v), l = DB.s.yarn.filter(y => ks.length && ks.every(k => U.finds(y, k))), m = DB.s.made.filter(m => hit(m.name + ' ' + m.kind)), p = DB.places.filter(t => hit(t.name)); if (p.length === 1 && !l.length && !(ctx.mode === 'look' && m.length)) return spot(p[0]); if (l.length === 1 && !p.length && !(ctx.mode === 'look' && m.length)) return act[ctx.mode](l[0]);
  show(l.length + p.length + (ctx.mode === 'look' ? m.length : 0) ? {t: 'Which one?', a: [...p.map(t => [t.name, () => spot(t)]), ...l.map(y => [`${U.yName(y)} (${DB.total(y)})`, () => act[ctx.mode](y)]), ...(ctx.mode === 'look' ? m.map(x => [x.name, () => away(() => U.made(x.id))]) : [])].slice(0, 24)} : {t: 'Nothing matches', s: `No yarn or location called “${v}”.`}) };
// ---- putting yarn away: everything scanned goes straight in, and the list under the camera is where to change a count or sort one out.
let rows = [];
const redoLog = (r, y, n) => { const l = DB.s.log.find(x => x.id === r.l); if (l && n) l.n = n; else if (l) DB.s.log.splice(DB.s.log.indexOf(l), 1); else if (n) { DB.log('in', {y: y.id, n, tote: r.t}); r.l = DB.s.log.at(-1).id } };
function put(y, n = 1) { const t = ctx.tote, r = rows.find(r => r.y === y.id && r.t === t); $('res').hidden = true; note(true); if (r) { rows.splice(rows.indexOf(r), 1); rows.unshift(r); count(r, r.n + n); return say(`${y.need ? 'Another one' : U.yName(y)}, ${r.n} now`) }
  DB.change(() => { DB.stock(y, t, n); DB.log('in', {y: y.id, n, tote: t}) }); rows.unshift({y: y.id, t, n, l: DB.s.log.at(-1).id}); list(); say(y.need ? 'Got it. Next skein' : U.yName(y)) }
// Takes a change back, and puts its line back in the list.
const again = (r, at, u, was) => () => { u(); r.n = was; if (!rows.includes(r)) rows.splice(at, 0, r); list(); FINDER.go() };
function count(r, n) { n = Math.min(999, Math.max(0, Math.round(n) || 0)); const y = DB.yarn(r.y), was = r.n, at = rows.indexOf(r); if (!y || n === was) return list();
  const u = DB.change(s => { DB.stock(y, r.t, n - was); redoLog(r, y, n); if (!n && r.made && y.need && !DB.has(y)) s.yarn.splice(s.yarn.indexOf(y), 1) }); r.n = n;
  if (!n) { rows.splice(at, 1); U.toast(`Took out ${y.need ? 'that barcode' : U.yName(y)}.`, again(r, at, u, was)) } list() }
// ---- taking yarn out: what's come out so far, and what it's for
let outs = [];
const named = p => DB.made(p)?.name || '';
function forProj(p) { ctx.proj = p; const l = outs.filter(o => !o.p && DB.yarn(o.y)); if (p && l.length) { DB.change(s => l.forEach(o => { const y = DB.yarn(o.y), w = o.part ? y.partOut : y.wip; if (w['']) { DB.bump(w, '', -1); DB.bump(w, p, 1) } const g = s.log.find(x => x.id === o.l); if (g) g.p = p; o.p = p })); note(true); say(`${U.pl(l.length, 'skein')} for ${named(p)}`) } setup() }
const fresh1 = () => away(() => U.madeForm(null, i => forProj(i)));
function undoOut(o) { const y = DB.yarn(o.y); outs.splice(outs.indexOf(o), 1); if (y) DB.change(s => { const w = o.part ? y.partOut : y.wip; if (w[o.p]) { DB.bump(w, o.p, -1); if (o.t && DB.tote(o.t)) o.part ? DB.bump(y.parts, o.t, 1) : DB.stock(y, o.t, 1) } s.log = s.log.filter(x => x.id !== o.l); if (o.made && y.need && !DB.has(y) && !DB.busy(y)) s.yarn = s.yarn.filter(x => x !== y) }) }
function outList() {
  outs = outs.filter(o => { const y = DB.yarn(o.y); return y && (o.part ? y.partOut : y.wip)[o.p] }); const loose = outs.filter(o => !o.p).length, open = DB.s.made.filter(m => !m.done).sort((a, b) => b.started - a.started).slice(0, 5);
  $('batH').textContent = outs.length ? `${U.pl(outs.length, 'skein')} being used` : ctx.proj ? 'Now scan the yarn' : 'What are you making?'; $('batD').hidden = !outs.length;
  const pickIt = `<div class="a">${open.map(m => `<button data-p="${esc(m.id)}">${esc(m.name)}</button>`).join('')}<button data-p="+">Start a new project</button></div>`;
  $('batL').innerHTML = (loose ? `<li class="ask"><b>What’s ${loose > 1 ? 'the yarn' : 'it'} for?</b>${pickIt}</li>` : '') + (outs.length ? outs.map((o, i) => { const y = DB.yarn(o.y), look = FINDER.looking(y), other = o.part ? [] : Object.keys(y.stock).filter(t => t !== o.t);
    return `<li><span class="nm1"><span class="th" style="--x:${cols(y)[0]}">${U.photo(y)}</span><span><b>${esc(y.need ? look ? maker(y.codes[0] || '') || 'New yarn' : 'Needs a name' : U.yName(y))}</b><small>${look ? '<i class="spin"></i>Finding color' : `${o.part ? 'Partial, ' : ''}${o.p ? 'for ' + esc(named(o.p)) : 'no project yet'}`}<br>${o.t ? 'from ' + esc(U.toteName(o.t)) : 'wasn’t in a tote'}</small></span></span><button class="un" data-o="${i}">Undo</button>${other.length || (!o.part && Object.keys(y.parts).length) ? `<div class="a">${other.map(t => `<button data-o="${i}" data-t="${esc(t)}">It came from ${esc(U.toteName(t))}</button>`).join('')}${!o.part && Object.keys(y.parts).length ? `<button data-o="${i}" data-part="1">It’s the partial</button>` : ''}</div>` : ''}</li>` }).join('') : ctx.proj ? '<li class="tip">Scan each skein as it comes out. It counts as being used right away.</li>' : `<li class="ask">${pickIt}<small style="margin-top:10px">Or just scan the yarn and choose after.</small></li>`);
}
function outTap(b) { if (b.dataset.p) return b.dataset.p === '+' ? fresh1() : forProj(b.dataset.p); const o = outs[b.dataset.o]; if (!o) return; const y = DB.yarn(o.y), nm = U.yName(y);
  if (b.dataset.t) { const t = b.dataset.t; DB.change(s => { if (o.t) DB.stock(y, o.t, 1); DB.stock(y, t, -1); const g = s.log.find(x => x.id === o.l); if (g) g.tote = t; o.t = t }); return list() }
  if (b.dataset.part) { const p = o.p, at = Object.keys(y.parts)[0]; undoOut(o); DB.change(() => DB.pullPart(y, at, p)); outs.unshift({y: y.id, p, t: at, part: true, l: DB.s.log.at(-1).id}); return list() }
  undoOut(o); say(`${nm} is back${o.t ? ' in ' + U.toteName(o.t) : ''}`); list() }
const drop = r => { rows.splice(rows.indexOf(r), 1); list() }, of1 = p => DB.made(p) ? ' from ' + DB.made(p).name : '';
// What a skein that's already out on a project could be, and what a line in the list can still be changed to.
const backs = (r, y) => [...Object.keys({...y.wip, ...y.partOut}).flatMap(p => { const go = (f, d) => () => { const t = ctx.tote, u = DB.change(() => f(t)); drop(r); U.toast(`${d} ${U.toteName(t)}.`, u) }; return [['A partial left over' + of1(p), go(t => DB.partLeft(y, p, t), 'Partial put in')], ...(y.wip[p] ? [['A whole one, not used' + of1(p), go(t => DB.back(y, p, 1, t), 'Whole skein back in')]] : [])] }), ['No, a new skein', () => { drop(r); put(y) }]];
const extras = (r, y) => (y.need || y.short) && !FINDER.looking(y) ? [['Photograph its label', () => { r.open = false; U.snapLabel(y.id) }], ['Type it in', () => { r.open = false; away(() => U.yarnForm(y)) }]] : [['It’s a partial', () => { const was = r.n, at = rows.indexOf(r), u = DB.change(() => { DB.stock(y, r.t, -1); redoLog(r, y, was - 1); DB.bump(y.parts, r.t, 1); DB.log('in', {y: y.id, n: 0, part: 1, tote: r.t}) }); r.n--; r.open = false; if (!r.n) rows.splice(at, 1); list(); U.toast('Saved as a partial skein.', again(r, at, u, was)) }],
  ...(y.codes.length && !y.need ? [['It’s a different color', () => { const c = y.codes[0]; r.open = false; DB.change(() => { DB.stock(y, r.t, -1); redoLog(r, y, r.n - 1) }); r.n--; if (!r.n) rows.splice(rows.indexOf(r), 1); away(() => U.yarnForm(null, c, y)) }]] : []), ['Fix the details', () => { r.open = false; away(() => U.yarnForm(DB.yarn(r.y))) }]];
const maker = c => /^0073650/.test(c) ? 'Red Heart' : /^0023032/.test(c) ? 'Lion Brand' : '';
const plus = d => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12${d ? 'M10 4v12' : ''}" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>`;
let top = null;
function list() {
  if (ctx.mode === 'use') { $('bat').hidden = false; $('scan').classList.add('batch'); return outList() }
  rows = rows.filter(r => r.c || DB.yarn(r.y)); const on = inBatch(), ask = rows.filter(r => r.c || r.back).length, l = rows.filter(r => r.t), n = DB.sum(l.map(r => r.n)); $('bat').hidden = !on; $('scan').classList.toggle('batch', on); if (!on) return;
  $('batH').textContent = rows.length ? `${U.pl(n, 'skein')}${l.length ? ` in ${U.pl(new Set(l.map(r => r.y)).size, 'color')}` : ''}${ask ? `, ${ask} to sort out` : ''}` : ctx.tote ? 'Now scan the yarn' : 'Scan the location first'; $('batD').hidden = !rows.length;
  if ($('batL').contains(document.activeElement) && document.activeElement.matches('input')) return; const many = new Set(l.map(r => r.t)).size > 1, btns = (i, a) => `<div class="a">${a.map((x, k) => `<button data-i="${i}" data-k="${k}">${esc(x[0])}</button>`).join('')}</div>`, isNew = rows[0] !== top; top = rows[0];
  $('batL').innerHTML = rows.length ? rows.map((r, i) => { if (r.c) return `<li class="ask"><b>Which color?</b><small>This barcode is on more than one.</small><div class="a">${DB.byCode(r.c).map(y => `<button data-i="${i}" data-pick="${esc(y.id)}">${esc(U.yName(y))}</button>`).join('')}<button data-i="${i}" data-pick="+">A new color</button></div></li>`;
    const y = DB.yarn(r.y); if (r.back) return `<li class="ask"><b>${esc(U.yName(y))}</b><small>You’re using this one now. What’s being put away?</small>${btns(i, backs(r, y))}</li>`;
    const look = FINDER.looking(y), m = maker(y.codes[0] || ''), nm = y.need ? look ? m || 'New yarn' : 'Needs a name' : y.short && !look ? 'What color is it?' : U.yName(y); return `<li${!i && isNew ? ' class="new"' : ''}><button class="nm1" data-i="${i}" data-open="1" aria-expanded="${!!r.open}"><span class="th" style="--x:${cols(y)[0]}">${U.photo(y)}</span><span><b>${esc(nm)}</b><small>${look ? `<i class="spin"></i>${(y.need || y.short) && !y.find ? 'Reading the label' : 'Finding color'}` : esc(y.need ? 'Not listed online' : U.yLine(y))}${many ? `<br>${esc(U.toteName(r.t))}` : ''}</small></span></button><div class="ct2"><button data-i="${i}" data-d="-1" aria-label="${r.n > 1 ? 'One less' : 'Take out'}, ${esc(nm)}">${plus(0)}</button><input type="number" inputmode="numeric" min="0" max="999" value="${r.n}" data-i="${i}" aria-label="How many, ${esc(nm)}"><button data-i="${i}" data-d="1" aria-label="One more, ${esc(nm)}">${plus(1)}</button></div>${r.open || ((y.need || y.short) && !look) ? btns(i, extras(r, y)) : ''}</li>` }).join('') : `<li class="tip">${ctx.tote ? 'Each one goes straight in with a beep. Got several of the same yarn? Scan one and change its number.' : 'Scan the label on the tote or shelf, or pick it above.'}</li>`;
  if (isNew) $('batL').scrollTop = 0;
}
$('batL').onclick = e => { const b = e.target.closest('button'); if (b && ctx.mode === 'use') return outTap(b); const r = b && rows[b.dataset.i]; if (!r) return; const y = r.y && DB.yarn(r.y); if (b.dataset.d) return count(r, r.n + +b.dataset.d); if (b.dataset.k) return (r.back ? backs(r, y) : extras(r, y))[b.dataset.k][1]();
  if (b.dataset.open) { r.open = !r.open; return list() }
  rows.splice(rows.indexOf(r), 1); if (b.dataset.pick !== '+') return put(DB.yarn(b.dataset.pick), r.n); away(() => { U.yarnForm(null, r.c, DB.byCode(r.c)[0]); $('yn').value = r.n }) };
$('batL').onchange = e => { const r = rows[e.target.dataset.i], v = e.target.value; e.target.blur(); if (r) v === '' ? list() : count(r, +v) };
$('batL').addEventListener('focusin', e => { if (e.target.matches('input')) e.target.select() }); $('batL').addEventListener('focusout', e => { if (e.target.matches('input')) setTimeout(list) });
$('batL').onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur() } };
$('batD').onclick = () => { if (ctx.mode === 'use') { const n = outs.length, p = [...new Set(outs.map(o => o.p))], none = outs.some(o => !o.p); outs = []; $('scan').close(); return U.toast(`${U.pl(n, 'skein')} being used${p.length === 1 && p[0] ? ' for ' + named(p[0]) : ''}.${none ? ' Pick its project under Working on now.' : ''}`) } if (rows.some(r => r.c || r.back)) return U.toast('Answer the question at the top of the list first.'); const l = rows, n = DB.sum(l.map(r => r.n)), k = l.filter(r => { const y = DB.yarn(r.y); return (y?.need || y?.short) && !FINDER.looking(y) }).length; rows = []; $('scan').close(); U.toast(`${U.pl(n, 'skein')} put away.${k ? ` ${k} still ${k === 1 ? 'needs' : 'need'} a label photo, on the Yarn page.` : ''}`) };
$('nobar').onclick = () => { if (ctx.mode === 'in') return show({t: 'What is it?', a: [['Yarn, photograph its label', () => { if (!ctx.tote) return oops('Scan where it’s going first', 'Or pick it above'); $('res').hidden = true; U.snapLabel() }], ['Yarn, type it in', () => away(() => U.yarnForm(null))], ['Finished pieces', () => away(() => U.past())]]}); const l = DB.s.yarn.filter(y => ctx.mode === 'look' || ctx.mode === 'in' || DB.has(y)).sort((a, b) => ART.hue(a) - ART.hue(b)); show({t: 'Which yarn is it?', a: l.map(y => [U.yName(y), () => act[ctx.mode](y)])}) };
$('try').onclick = () => { const l = DB.s.yarn.filter(y => y.codes.length && (ctx.mode === 'in' || DB.total(y))); if (l.length) code(l[Math.floor(Math.random() * l.length)].codes[0]) };
$('ph').onclick = () => $('phF').click();
$('phF').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const im = await U.load(f); for (const m of [1000, 1600, 640]) { const t = await decode(U.fit(im, m)); if (t) return code(t) } show({t: 'No barcode found', s: 'Try again closer up, or type the number.'}) } catch (x) { console.error(x); show({t: 'That photo couldn’t be read'}) } };
$('n-scan').onclick = () => { wake(); open() };
// The phone's own camera takes over for a photo, which can leave the scanner's picture frozen. This starts it again.
const wakeCam = () => { if (!$('scan').open || !cam) return; const p = ctx.pend; stop(); open(ctx.mode); ctx.pend = p };
document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeCam() }); for (const i of ['picF', 'phF']) { $(i).addEventListener('change', wakeCam); $(i).addEventListener('cancel', wakeCam) }
window.SCAN = {ctx, open, code,
  // Yarn with no barcode at all, about to be named from a photo.
  blank() { const t = ctx.tote || DB.s.totes[0].id, y = {id: DB.id('y'), codes: [], color: 'New yarn', brand: '', line: '', num: '', fiber: '', note: '', weight: '', yards: 0, colors: [], pic: '', stock: {}, wip: {}, parts: {}, partOut: {}, again: false, added: Date.now(), need: true}; DB.change(s => { s.yarn.push(y); DB.stock(y, t, 1); DB.log('in', {y: y.id, n: 1, tote: t}) }); rows.unshift({y: y.id, t, n: 1, l: DB.s.log.at(-1).id, made: true}); return y.id },
  stored(m, u) { after = {m, t: m.name, s: `${U.pl(m.qty, 'piece')} in ${U.toteName(m.tote)}`, undo: u} },
  // A background lookup finished.
  found(y) { if ((y?.need || y?.short) && !y.find && ctx.mode === 'in' && rows.some(r => r.y === y.id) && $('scan').open) { note(false); say(y.short ? 'No color name for one. Photograph its label' : 'One wasn’t listed. Photograph its label', false) } list() },
 added(y, n, t) { if (n) rows.unshift({y: y.id, t, n, l: DB.s.log.filter(l => l.k === 'in' && l.y === y.id).at(-1)?.id}) }};
}
