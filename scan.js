// The scanner. It stays open so everything going to one place can be scanned in one go.
{
const $ = i => document.getElementById(i), {esc, cols, skein} = ART, U = window.UI, ctx = {mode: 'in', tote: '', from: '', proj: '', pend: null};
const HINT = {in: 'Scan a location’s label to pick it, then each skein going in.', use: 'Scan each skein as it comes out. Put it back if some is left.', move: 'Scan a skein or a finished piece, then the label of where it’s going.', look: 'Scan any barcode, or type a color or name below. In a store, this tells you if you already have it.'};
let cam = null, timer = 0, tick = 0, reader = null, last = '', lastT = 0, seen = '', undo = null, redo = null, paused = false;
const native = 'BarcodeDetector' in window ? BarcodeDetector.getSupportedFormats().then(f => new BarcodeDetector({formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'].filter(x => f.includes(x))})).catch(() => null) : Promise.resolve(null);
async function decode(c) {
  const d = await native; if (d) try { const r = await d.detect(c); if (r[0]) return r[0].rawValue } catch {}
  if (!reader) { const B = ZX.BarcodeFormat; reader = new ZX.MultiFormatReader; reader.setHints(new Map([[ZX.DecodeHintType.POSSIBLE_FORMATS, [B.EAN_13, B.UPC_A, B.EAN_8, B.UPC_E, B.CODE_128]], [ZX.DecodeHintType.TRY_HARDER, true]])) }
  try { return reader.decodeWithState(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.HTMLCanvasElementLuminanceSource(c)))).getText() } catch { return '' } finally { reader.reset() }
}
// The same number however it was read: 12-digit barcodes become 13.
const clean = t => { t = String(t || '').trim().toUpperCase().replace(/[\s-]/g, ''); if (/^[TM]\d{1,2}$/.test(t)) return t[0] + t.slice(1).padStart(3, '0'); return /^\d{12}$/.test(t) ? '0' + t : t };
const checks = t => !/^\d{13}$/.test(t) || (10 - [...t.slice(0, 12)].reduce((a, c, k) => a + c * (k % 2 ? 3 : 1), 0) % 10) % 10 === +t[12];
const beep = () => { navigator.vibrate?.(60); $('cam').classList.add('ok'); setTimeout(() => $('cam').classList.remove('ok'), 450) };
function setup() {
  $('mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === ctx.mode)); if (!DB.tote(ctx.tote)) ctx.tote = DB.s.totes[0].id; if (!DB.tote(ctx.from)) ctx.from = ''; if (!DB.made(ctx.proj) || DB.made(ctx.proj).done) ctx.proj = '';
  $('ctx').innerHTML = ctx.mode === 'in' ? `<label>Going into<select id="cT">${U.toteOpts(ctx.tote)}</select></label>` : ctx.mode === 'use' ? `<label>What’s it for?<select id="cP">${U.projOpts(ctx.proj)}<option value="+">Start a new project…</option></select></label><label>Taking from<select id="cF"><option value="">Anywhere</option>${U.toteOpts(ctx.from)}</select></label>` : `<p style="color:#d9cbe0">${HINT[ctx.mode]}</p>`;
  if ($('cT')) $('cT').onchange = e => ctx.tote = e.target.value; if ($('cF')) $('cF').onchange = e => ctx.from = e.target.value;
  if ($('cP')) $('cP').onchange = e => { if (e.target.value !== '+') return ctx.proj = e.target.value; away(() => U.madeForm(null, id => { ctx.proj = id })) };
  if (!cam) $('camT').textContent = HINT[ctx.mode];
}
// Steps out to a form, then comes back to scanning.
function away(f) { paused = true; $('scan').close(); U.back = () => { U.back = null; paused = false; open(ctx.mode) }; f() }
function show(o) {
  undo = o.undo || null; $('res').classList.toggle('busy', !!o.busy); redo = o.redo || null; const pic = o.y ? U.photo(o.y) : o.m ? U.pc(o.m) : ''; $('res').hidden = false;
  $('res').innerHTML = `<div class="r"${pic ? '' : ' style="grid-template-columns:1fr;min-height:0"'}>${pic ? `<span style="--x:${o.y ? cols(o.y)[0] : '#b9a9c6'}">${pic}</span>` : ''}<div><b>${esc(o.t)}</b>${o.s ? `<p>${esc(o.s)}</p>` : ''}${o.d ? `<p class="d">${esc(o.d)}</p>` : ''}</div></div>${o.a?.length || o.undo ? `<div class="a">${(o.a || []).map((x, i) => `<button data-i="${i}"${i ? '' : ' class="p"'}>${esc(x[0])}</button>`).join('')}${o.undo ? '<button data-i="u">Undo</button>' : ''}</div>` : ''}`; $('res').acts = (o.a || []).map(x => x[1]);
}
$('res').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; if (b.dataset.i === 'u') { undo?.(); setup(); return show({t: 'Undone', s: 'That scan was taken back.'}) } $('res').acts[b.dataset.i]() };
const where = y => [...Object.entries(y.stock).map(([t, n]) => `${n} in ${U.toteName(t)}`), ...Object.keys(y.parts).map(t => `a partial in ${U.toteName(t)}`)].join(', ') || 'None left';
const partMove = (y, x) => { ctx.pend = {y, t: x, part: true}; show({y, t: `Moving a partial ${U.yName(y)}`, s: `From ${U.toteName(x)}`, d: 'Now scan where it’s going', a: DB.places.filter(t => t.id !== x).map(t => ['To ' + t.name, () => land(t)])}) };
const ps0 = y => { const x = Object.keys(y.parts)[0]; x ? partMove(y, x) : show({y, t: U.yName(y), s: 'None left to move.'}) };
const act = {
  in(y, sure) { const w = Object.keys({...y.wip, ...y.partOut}); if (w.length && !sure) { const of = p => w.length > 1 ? `, ${DB.made(p)?.name || 'no project'}` : '', done = (f, d) => { const t = ctx.tote, u = DB.change(() => f(t)); show({y, t: U.yName(y), s: `Back in ${U.toteName(t)}`, d, undo: u}) };
      return show({y, t: U.yName(y), s: `She’s using one now${w.length === 1 && DB.made(w[0]) ? ' for ' + DB.made(w[0]).name : ''}.`, d: 'What’s being put away?', a: [...w.flatMap(p => [['A partial skein' + of(p), () => done(t => DB.partLeft(y, p, t), 'Put away as a partial skein')], ...(y.wip[p] ? [['The whole skein, not used' + of(p), () => done(t => DB.back(y, p, 1, t), 'Put back as a whole skein')]] : [])]), ['A different, new skein', () => act.in(y, true)]]}) }
    const t = ctx.tote, u = DB.change(() => { DB.stock(y, t, 1); DB.log('in', {y: y.id, n: 1, tote: t}) }); if (y.find) fresh = y.id; show({y, t: y.need ? 'New yarn' : U.yName(y), busy: y.find, s: `Into ${U.toteName(t)}`, d: `${DB.total(y)} put away now${y.find ? '. Looking it up' : ''}`, undo: u, a: [['One more', () => act.in(y, true)], ['It’s a partial', () => { u(); const x = DB.yarn(y.id), v = DB.change(() => { DB.bump(x.parts, t, 1); DB.log('in', {y: x.id, n: 0, part: 1, tote: t}) }); show({y: x, t: U.yName(x), s: `Into ${U.toteName(t)}`, d: 'Saved as a partial skein', undo: v}) }], ...(y.codes.length ? [['Different color?', () => other(y)]] : [])]}) },
  use(y) {
    const l = Object.entries(y.stock).sort((a, b) => b[1] - a[1]), ps = Object.keys(y.parts), part = () => { const x = DB.yarn(y.id), t = x.parts[ctx.from] ? ctx.from : Object.keys(x.parts)[0], p = ctx.proj, u = DB.change(() => DB.pullPart(x, t, p)); show({y: x, t: U.yName(x), s: `The partial skein from ${U.toteName(t)}${p ? ', for ' + DB.made(p).name : ''}`, d: 'Being used now', undo: u}) }; if (!l.length && ps.length) return part(); if (!l.length) return show({y, t: U.yName(y), s: 'The app says there are none left.', d: 'Nothing was taken out', a: [['Take it anyway', () => { const p = ctx.proj, u = DB.change(() => DB.pull(y, '', 1, p)); show({y, t: U.yName(y), d: 'Being used now', undo: u}) }]]});
    const t = y.stock[ctx.from] ? ctx.from : l[0][0], p = ctx.proj, u = DB.change(() => DB.pull(y, t, 1, p)); show({y, t: U.yName(y), s: `Out of ${U.toteName(t)}${p ? ', for ' + DB.made(p).name : ''}`, d: `${DB.total(y) || 'None'} left`, undo: u, a: [['One more', () => act.use(y)], ...(ps.length ? [['Use the partial instead', () => { u(); part() }]] : [])]}) },
  move(y) { const l = Object.entries(y.stock).sort((a, b) => b[1] - a[1]); if (!l.length) return ps0(y); const step = (t, n) => { ctx.pend = {y, t, n}; show({y, t: `Moving ${n} ${U.yName(y)}`, s: `From ${U.toteName(t)}`, d: 'Now scan where it’s going', a: [...(n < y.stock[t] ? [['One more', () => step(t, n + 1)], [`All ${y.stock[t]}`, () => step(t, y.stock[t])]] : []), ...Object.keys(y.parts).map(x => ['The partial from ' + U.toteName(x), () => partMove(y, x)]), ...l.filter(x => x[0] !== t).map(x => ['From ' + U.toteName(x[0]), () => step(x[0], 1)]), ...DB.places.filter(x => x.id !== t).map(x => ['To ' + x.name, () => land(x)])]}) }; step(l[0][0], 1) },
  look(y) { show({y, t: U.yName(y), s: U.yLine(y), d: (DB.has(y) ? `You have ${where(y)}` : DB.busy(y) ? 'None put away' : 'You’ve had this one, but it’s used up') + (DB.busy(y) ? `, ${DB.busy(y)} being used` : ''), a: [['Open it', () => away(() => U.yarn(y.id))]]}) }
};
function land(t) { const p = ctx.pend; ctx.pend = null; if (p.m) { const u = DB.change(() => { p.m.tote = t.id; DB.log('move', {m: p.m.id, n: DB.left(p.m), to: t.id}) }); return show({m: p.m, t: p.m.name, d: `Now in ${t.name}`, undo: u}) } if (p.t === t.id) return show({y: p.y, t: U.yName(p.y), d: `Already in ${t.name}`});
  const u = DB.change(() => { if (p.part) { DB.bump(p.y.parts, p.t, -1); DB.bump(p.y.parts, t.id, 1); return DB.log('move', {y: p.y.id, n: 0, part: 1, tote: p.t, to: t.id}) } const n = Math.min(p.n, p.y.stock[p.t] || 0); DB.stock(p.y, p.t, -n); DB.stock(p.y, t.id, n); DB.log('move', {y: p.y.id, n, tote: p.t, to: t.id}) }); show({y: p.y, t: U.yName(p.y), d: `Moved ${p.part ? 'the partial' : p.n} to ${t.name}`, undo: u}) }
// Some brands print one barcode on every color, so a barcode can stand for several.
const other = y => { undo?.(); away(() => U.yarnForm(null, y.codes[0], y)) };
let fresh = '';
const FINDER_OFF = y => show({y, t: 'New yarn', s: 'It’s counted.', d: 'Name it now or later, from the Yarn page', a: [['Name it now', () => away(() => U.yarnForm(DB.yarn(y.id)))]]});
// A location was scanned or typed by name.
function spot(t) {
  if (ctx.pend) return land(t); if (ctx.mode === 'in') { ctx.tote = t.id; setup(); return show({t: t.name, d: 'Everything you scan now goes in here'}) } if (ctx.mode === 'use') { ctx.from = t.id; setup(); return show({t: t.name, d: 'Taking yarn from here'}) } const i = DB.inTote(t.id); return show({t: t.name, s: t.place, d: `${U.pl(DB.sum(i.yarn.map(x => x.n)), 'skein')}, ${DB.sum(i.made.map(DB.left))} finished`, a: [['See what’s inside', () => away(() => U.tote(t.id))]]})
}
function code(raw) {
  const c = clean(raw); if (!c) return; beep();
  if (/^T\d{3,}$/.test(c)) { const t = DB.s.totes.find(x => x.code === c); return t ? spot(t) : show({t: 'That location isn’t here', s: `Nothing has the label ${c}.`}) }
  if (/^M\d{3,}$/.test(c)) { const m = DB.s.made.find(x => x.code === c); if (!m) return show({t: 'That label isn’t here', s: `Nothing finished has the label ${c}.`}); const left = DB.left(m);
    if (ctx.mode === 'in' && left) { const t = ctx.tote, u = DB.change(() => { m.tote = t; DB.log('move', {m: m.id, n: left, to: t}) }); return show({m, t: m.name, d: `Now in ${U.toteName(t)}`, undo: u}) }
    if (ctx.mode === 'move' && left) { ctx.pend = {m}; return show({m, t: m.name, s: `In ${U.toteName(m.tote)}`, d: 'Now scan where it’s going', a: DB.places.filter(x => x.id !== m.tote).map(x => ['To ' + x.name, () => land(x)])}) }
    return show({m, t: m.name, d: !m.done ? 'Still being made' : left ? `${left} in ${U.toteName(m.tote)}` : 'Already gone', a: [...(left ? [['Donate, give or sell', () => away(() => U.send(m.id))]] : []), ['See what made it', () => away(() => U.made(m.id))]]}) }
  fresh = ''; const add = () => { ctx.mode = 'in'; setup(); code(c) };
  if (!checks(c)) return show({t: 'That number doesn’t add up', s: 'A digit looks wrong. Try the scan again.'}); ctx.pend = null;
  const l = DB.byCode(c); if (l.length === 1) return act[ctx.mode](l[0]); if (l.length) return show({t: 'Which color?', s: 'This barcode is on more than one.', a: [...l.map(y => [`${U.yName(y)} (${DB.total(y)})`, () => act[ctx.mode](y)]), ['A new color', () => away(() => U.yarnForm(null, c, l[0]))]]});
  if (ctx.mode === 'in') { const t = ctx.tote, y = {id: DB.id('y'), codes: [c], color: 'New barcode', brand: '', line: '', num: '', fiber: '', note: '', weight: '', yards: 0, colors: [], pic: '', stock: {}, wip: {}, parts: {}, partOut: {}, again: false, added: Date.now(), need: true, find: true}, u = DB.change(s => { s.yarn.push(y); DB.stock(y, t, 1); DB.log('in', {y: y.id, n: 1, tote: t}) }); fresh = y.id;
    READ.can().then(k => { if (k) FINDER.go(); else if (fresh === y.id) FINDER_OFF(y) }); return show({y, t: 'New yarn', s: `Into ${U.toteName(t)}`, d: 'Looking it up. Keep scanning', busy: true, undo: u, a: [['One more', () => act.in(DB.yarn(y.id), true)]]}) }
  if (ctx.mode === 'look') { fresh = 'x' + c; const me = fresh; show({t: 'Not in the stash', s: `Barcode ${c}`, d: 'You don’t have this one yet. Looking it up…', busy: true, a: [['Add it', add]]}); READ.find(c).then(r => { if (fresh !== me) return; const y = {brand: r?.brand, colors: r?.colors || [r?.hex], img: r?.img}; show(r?.found ? {y, t: r.color || r.yarn, s: [r.brand, r.yarn].filter(Boolean).join(' '), d: 'You don’t have this one yet', a: [['Add it', add]]} : {t: 'Not in the stash', s: `Barcode ${c}`, d: 'You don’t have this one yet', a: [['Add it', add]]}) }).catch(e => { console.error(e); if (fresh === me) show({t: 'Not in the stash', s: `Barcode ${c}`, d: 'You don’t have this one yet', a: [['Add it', add]]}) }); return }
  show({t: 'Not in the stash', s: `Barcode ${c}`, d: 'Add it first, then use it', a: [['Add it', add]]});
}
const stop = () => { clearTimeout(timer); tick++; cam?.getTracks().forEach(t => t.stop()); cam = null; $('vid').srcObject = null; $('vid').hidden = true; $('cam').classList.add('off') };
async function open(mode = ctx.mode, o = {}) {
  Object.assign(ctx, {mode, pend: null}, o); setup(); if (!$('scan').open) { $('scan').showModal(); if (!after) $('res').hidden = true } $('try').hidden = !DB.s.demo; if (after) { show(after); after = null }
  if (cam) return; const me = ++tick; $('camT').textContent = 'Starting the camera…';
  try { const s = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 1280}, height: {ideal: 720}}}); if (me !== tick || !$('scan').open) return s.getTracks().forEach(t => t.stop()); cam = s; $('vid').srcObject = s; $('vid').hidden = false; $('cam').classList.remove('off'); $('camT').textContent = ''; await $('vid').play() }
  catch (e) { console.error(e); if (me === tick) $('camT').textContent = 'The camera isn’t available here. Use a photo of the barcode, or type the number.'; return }
  const c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently: true}), v = $('vid');
  // Two matching reads in a row count as a scan. The same barcode has to leave the frame before it counts again.
  const loop = async () => { if (me !== tick) return; if (v.videoWidth) { const w = v.videoWidth * .9, h = v.videoHeight * .6; c.width = Math.min(960, w); c.height = c.width * h / w; x.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height); const t = await decode(c), n = Date.now(); if (me !== tick) return; if (t) { if (t === last && n - lastT < 1500) lastT = n; else if (t === seen) { last = t; lastT = n; seen = ''; code(t) } else seen = t } } if (me === tick) timer = setTimeout(loop, 110) }; loop();
}
let after = null;
$('scan').onclose = stop; $('mode').onclick = e => { const b = e.target.closest('button'); if (b) { ctx.mode = b.dataset.m; ctx.pend = null; $('res').hidden = true; last = ''; setup() } };
$('typ').onsubmit = e => { e.preventDefault(); const v = $('typI').value.trim(); $('typI').value = ''; const at = DB.places.find(t => t.name.toLowerCase() === v.toLowerCase()); if (at) return spot(at); if (/^[tm]?[\d\s-]+$/i.test(v)) return code(v);
  const w = v.toLowerCase().split(/\s+/), hit = s => w.every(k => s.toLowerCase().includes(k)), l = DB.s.yarn.filter(y => hit([y.brand, y.line, y.color, y.num].join(' '))), m = DB.s.made.filter(m => hit(m.name + ' ' + m.kind)), p = DB.places.filter(t => hit(t.name)); if (p.length === 1 && !l.length && !(ctx.mode === 'look' && m.length)) return spot(p[0]); if (l.length === 1 && !p.length && !(ctx.mode === 'look' && m.length)) return act[ctx.mode](l[0]);
  show(l.length + p.length + (ctx.mode === 'look' ? m.length : 0) ? {t: 'Which one?', a: [...p.map(t => [t.name, () => spot(t)]), ...l.map(y => [`${U.yName(y)} (${DB.total(y)})`, () => act[ctx.mode](y)]), ...(ctx.mode === 'look' ? m.map(x => [x.name, () => away(() => U.made(x.id))]) : [])].slice(0, 24)} : {t: 'Nothing matches', s: `No yarn or location called “${v}”.`}) };
$('nobar').onclick = () => { if (ctx.mode === 'in') return away(() => U.yarnForm(null)); const l = DB.s.yarn.filter(y => ctx.mode === 'look' || ctx.mode === 'in' || DB.has(y)).sort((a, b) => ART.hue(a) - ART.hue(b)); show({t: 'Which yarn is it?', a: l.map(y => [U.yName(y), () => act[ctx.mode](y)])}) };
$('try').onclick = () => { const l = DB.s.yarn.filter(y => y.codes.length && (ctx.mode === 'in' || DB.total(y))); if (l.length) code(l[Math.floor(Math.random() * l.length)].codes[0]) };
$('ph').onclick = () => $('phF').click();
$('phF').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const im = await U.load(f); for (const m of [1000, 1600, 640]) { const t = await decode(U.fit(im, m)); if (t) return code(t) } show({t: 'No barcode found', s: 'Try again closer up, or type the number.'}) } catch (x) { console.error(x); show({t: 'That photo couldn’t be read'}) } };
$('n-scan').onclick = () => open();
window.SCAN = {ctx, open, code,
  // The background lookup finished: if that skein is still the one on screen, show what it is.
  found(y) { if (!y || fresh !== y.id || !$('scan').open) return; const t = Object.keys(y.stock)[0]; show(y.need ? {y, t: 'Couldn’t find that barcode', s: `It’s counted in ${U.toteName(t)}.`, d: 'Name it now, or later from the Yarn page', a: [['Name it now', () => away(() => U.yarnForm(DB.yarn(y.id)))], ['One more', () => act.in(DB.yarn(y.id), true)]]} : {y, t: U.yName(y), s: U.yLine(y), d: `${DB.total(y)} in ${U.toteName(t)}`, a: [['One more', () => act.in(DB.yarn(y.id), true)], ['Not right?', () => away(() => U.yarnForm(DB.yarn(y.id)))]]}) }, added(y, n, t, u) { after = {y, t: U.yName(y), s: `Into ${U.toteName(t)}`, d: `${n} on hand${y.codes.length ? '. The app knows this barcode now' : ''}`, undo: u} }};
}
