// The inventory itself: what's in each tote, every movement, and every project. Nothing here draws.
{
const KEY = 'yarn-room-4', OLD = ['yarn-room-3', 'yarn-room-2', 'yarn-room-1'], now = () => Date.now(), id = p => p + now().toString(36) + Math.random().toString(36).slice(2, 6);
let S = null, heard = () => {}, warn = () => {};
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) { console.error(e); warn('This browser is out of room, so that change may not be kept. Save a backup from the menu.') } };
// Every record as text, so a change can be found by comparing before and after.
const LISTS = ['yarn', 'made', 'totes', 'log'], snap = () => { const m = new Map; for (const c of LISTS) for (const x of S[c]) m.set(c + '/' + x.id, JSON.stringify(x)); for (const k of ['size', 'demo', 'who', 'names', 'kit']) if (S[k] !== undefined) m.set('info/' + k, JSON.stringify(S[k])); return m };
// Puts one record in place. The object itself stays the same, so open forms keep pointing at the right thing.
const put = (key, text) => { const i = key.indexOf('/'), c = key.slice(0, i), k = key.slice(i + 1); if (c === 'info') { if (text == null) delete S[k]; else S[k] = JSON.parse(text); return }
  const l = S[c], at = l.findIndex(x => x.id === k); if (text == null) { if (at >= 0) l.splice(at, 1); return } const d = JSON.parse(text); if (at < 0) return void l.push(d); const o = l[at]; for (const p in o) if (!(p in d)) delete o[p]; Object.assign(o, d) };
const send = d => { if (DB.push) DB.push(d); else keep() };
const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), next = (l, p) => p + String(Math.max(0, ...l.map(x => +String(x.code).slice(1) || 0)) + 1).padStart(3, '0');
// y.stock: whole skeins by tote. y.parts: partial skeins by tote. y.wip and y.partOut: the same two, out of the totes
// and being used, by project ('' = no project yet). A whole skein counts as used once; its leftover never counts again.
const upgrade = d => { d.yarn.forEach(y => { y.wip ||= {}; y.parts ||= {}; y.partOut ||= {} }); if (d.v !== 2) { for (const l of d.log) if (l.k === 'use' && d.made.some(m => m.id === l.p && !m.done)) { const y = d.yarn.find(y => y.id === l.y); if (y) { y.wip[l.p] = (y.wip[l.p] || 0) + l.n; l.k = 'pull' } } d.v = 2 } return d };
// Counts are saved as "one more" or "one less", so two people scanning at the same moment both count.
const COUNTS = ['stock', 'wip', 'parts', 'partOut'];
const DB = window.DB = {
  // Who is using this phone, whose yarn room is open, and everyone who has worked in it. me is blank in the preview.
  me: '', room: '', COUNTS, by: x => x.by || DB.room, crew: () => [...new Set([DB.room, ...Object.keys(S.names || {})])].filter(DB.nameOf), nameOf: u => u && (S.names?.[u] || (u === DB.room ? S.who : '')) || '', shared: () => DB.crew().length > 1,
  get s() { return S }, on: f => heard = f, onWarn: f => warn = f, id, sum,
  // The list holds everything that goes in totes. Hooks, scissors and the like are marked thing, and stay out of the yarn's numbers.
  get yarns() { return S.yarn.filter(y => !y.thing) }, get things() { return S.yarn.filter(y => y.thing && !y.tool) },
  yarn: i => S.yarn.find(y => y.id === i), made: i => S.made.find(m => m.id === i), tote: i => S.totes.find(t => t.id === i),
  total: y => sum(y.stock), out: y => sum(y.wip), parts: y => sum(y.parts), partsOut: y => sum(y.partOut), has: y => sum(y.stock) + sum(y.parts), busy: y => sum(y.wip) + sum(y.partOut), bump(o, k, n) { const v = Math.max(0, (o[k] || 0) + n); if (v) o[k] = v; else delete o[k] }, left: m => m.done ? Math.max(0, m.qty - m.out.reduce((a, o) => a + o.n, 0)) : 0,
  byCode: c => S.yarn.filter(y => y.codes.includes(c)),
  // Every change goes through here, so any of them can be undone.
  change(f) { const a = snap(); f(S); if (DB.me) for (const c of ['yarn', 'made', 'log']) for (const x of S[c]) if (!x.by && !a.has(c + '/' + x.id)) x.by = DB.me; const b = snap(), d = []; for (const [k, t] of b) if (a.get(k) !== t) d.push([k, a.get(k) ?? null, t]); for (const [k, t] of a) if (!b.has(k)) d.push([k, t, null]); send(d.map(x => [x[0], x[2], x[1]])); heard();
    // Undo puts back only the parts of a record that this change touched, so anything filled in since then stays.
    return () => { const now = snap(), out = []; for (const [k, was, is] of d) { let t = was; const cur = now.get(k); if (was && is && cur && was[0] === '{') { const w = JSON.parse(was), i = JSON.parse(is), c = JSON.parse(cur); for (const p of new Set([...Object.keys(w), ...Object.keys(i)])) if (JSON.stringify(w[p]) !== JSON.stringify(i[p])) { if (COUNTS.includes(p) && w[p] && i[p] && c[p]) { for (const k of new Set([...Object.keys(w[p]), ...Object.keys(i[p])])) DB.bump(c[p], k, (w[p][k] || 0) - (i[p][k] || 0)) } else if (p in w) c[p] = w[p]; else delete c[p] } t = JSON.stringify(c) } put(k, t); out.push([k, t, cur ?? null]) } send(out); heard() } },
  push: null, live: false, ready: true, put, empty() { S = {v: 2, yarn: [], made: [], log: [], totes: []} }, upgrade: () => upgrade(S), redraw: () => heard('later'),
  log(k, d) { S.log.push({id: id('l'), t: now(), k, ...d}) },
  stock(y, tote, n) { const v = Math.max(0, (y.stock[tote] || 0) + n); if (v) y.stock[tote] = v; else delete y.stock[tote] },
  used: m => { const o = {}, add = (y, n, p) => { const x = o[y] ||= {n: 0, part: 0}; x.n += n; x.part += p }; for (const l of S.log) if (l.k === 'use' && l.p === m.id) add(l.y, l.n, l.part || 0); for (const y of S.yarn) if (y.wip[m.id] || y.partOut[m.id]) add(y.id, y.wip[m.id] || 0, y.partOut[m.id] || 0); return Object.entries(o).map(([y, x]) => ({y: DB.yarn(y), ...x})).filter(x => x.y) },
  went: y => { const o = {}, add = (p, n, k) => { const x = o[p] ||= {n: 0, part: 0}; x.n += n; x.part += k }; for (const l of S.log) if (l.k === 'use' && l.y === y.id) add(l.p || '', l.n, l.part || 0); for (const p in y.wip) if (p) add(p, y.wip[p], 0); for (const p in y.partOut) if (p) add(p, 0, y.partOut[p]); return Object.entries(o).map(([p, x]) => ({m: DB.made(p), ...x})) },
  inTote: t => ({yarn: S.yarn.filter(y => y.stock[t] || y.parts[t]).map(y => ({y, n: y.stock[t] || 0, part: y.parts[t] || 0})), made: S.made.filter(m => m.done && m.tote === t && DB.left(m) > 0)}),
  // A location can be called anything. Its code is only what the barcode says, and never changes, so labels survive a new name.
  newTote: (name, place, color, spot) => { const code = next(S.totes, 'T'), t = {id: id('t'), code, name: name || 'Location ' + +code.slice(1), place, color, ...(spot && {spot: true})}; S.totes.push(t); return t },
  get places() { return S.totes.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true, sensitivity: 'base'})) },
  newMade: d => { const m = {id: id('m'), code: next(S.made, 'M'), name: '', kind: 'Other', qty: 1, done: '', tote: '', out: [], note: '', pic: '', started: now(), ...d}; S.made.push(m); return m },
  // Taking a skein out: it leaves the tote and counts as being used until its project is finished.
  pull(y, tote, n, p) { DB.stock(y, tote, -n); DB.bump(y.wip, p || '', n); DB.log('pull', {y: y.id, n, tote, p: p || ''}) },
  back(y, p, n, tote) { n = Math.min(n, y.wip[p] || 0); DB.bump(y.wip, p, -n); DB.stock(y, tote, n); DB.log('back', {y: y.id, n, tote, p}) },
  // Off one project and onto another.
  swap(y, p, to, n, part = 0) { n = Math.min(n, y.wip[p] || 0); part = Math.min(part, y.partOut[p] || 0); DB.bump(y.wip, p, -n); DB.bump(y.wip, to, n); DB.bump(y.partOut, p, -part); DB.bump(y.partOut, to, part); DB.log('swap', {y: y.id, n, ...(part && {part}), p: to, was: p}) },
  // The tote a yarn on a project last came out of, or nothing if it never was in one.
  cameFrom(y, p) { const l = S.log.filter(l => l.k === 'pull' && l.y === y.id).sort((a, b) => a.t - b.t); const x = l.filter(l => l.p === p).at(-1) || l.at(-1); return x && DB.tote(x.tote) ? x.tote : '' },
  pullPart(y, tote, p) { DB.bump(y.parts, tote, -1); DB.bump(y.partOut, p || '', 1); DB.log('pull', {y: y.id, n: 0, part: 1, tote, p: p || ''}) },
  // Only part of a skein is left: the skein is used, and the leftover goes in a tote as a partial.
  partLeft(y, p, tote) { if (y.wip[p]) { DB.bump(y.wip, p, -1); DB.log('use', {y: y.id, n: 1, p}) } else { DB.bump(y.partOut, p, -1); DB.log('use', {y: y.id, n: 0, part: 1, p}) } DB.bump(y.parts, tote, 1); DB.log('back', {y: y.id, n: 0, part: 1, tote, p}) },
  wip: p => S.yarn.filter(y => y.wip[p] || y.partOut[p]).map(y => ({y, n: y.wip[p] || 0, part: y.partOut[p] || 0})),
  gone: () => S.made.flatMap(m => m.out.map(o => ({...o, m}))),
  backup: () => JSON.stringify({app: 'yarn-room', ...S}),
  restore(t) { const d = JSON.parse(t); if (d.app !== 'yarn-room' || !['yarn', 'made', 'log', 'totes'].every(k => Array.isArray(d[k]))) throw Error('not a backup'); return DB.change(() => { S = upgrade({v: d.v, yarn: d.yarn, made: d.made, log: d.log, totes: d.totes, size: d.size, ...(d.kit && {kit: d.kit}), who: d.who || S.who, ...(S.names && {names: S.names})}) }) },
  clear() { return DB.change(() => { S = {v: 2, yarn: [], made: [], log: [], totes: [], ...(S.who && {who: S.who}), ...(S.names && {names: S.names})}; DB.newTote('', '', '#1c7c7d') }) },
  start() { const get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }; S = get(KEY);
    if (!S?.yarn) { S = OLD.map(get).find(d => d?.yarn && !(d.demo && [...d.yarn, ...d.made].every(x => /^[ym]\d+$/.test(x.id)))) || sample() } upgrade(S); heard() }
};
// Made-up brands and barcodes, only there to show how it works.
function sample() {
  const day = 864e5, T = now(), totes = [['Craft room, top shelf', '#1c7c7d'], ['Big red bin', '#ee4b36'], ['Hall closet', '#e58fb0'], ['Under the bed', '#e9a400'], ['Finished things', '#6b3fa0']].map(([name, color], i) => ({id: 't' + i, code: 'T00' + (i + 1), name, place: '', color})), home = i => 't' + (i * 7 + (i >> 2)) % 4;
  const Y = [['Dairyland Wool Co.', 'Barnyard', 'Cranberry bog', '#a3182f', 0, 6, 4, 220], ['Dairyland Wool Co.', 'Barnyard', 'Silo blue', '#2f5f9e', 0, 5, 4, 220], ['Dairyland Wool Co.', 'Barnyard', 'Hayfield', '#d9a52b', 0, 3, 4, 220], ['Dairyland Wool Co.', 'Barnyard', 'Fresh cream', '#f3ead6', 0, 8, 4, 220], ['Dairyland Wool Co.', 'Barnyard', 'Spruce line', '#1e5b45', 0, 4, 4, 220], ['Dairyland Wool Co.', 'Barnyard', 'Woodsmoke', '#6d6a73', 0, 2, 4, 220],
    ['Loop and Lark', 'Pop', 'Tangerine', '#f47b20', 1, 4, 3, 180], ['Loop and Lark', 'Pop', 'Hot pink', '#e62e84', 1, 5, 3, 180], ['Loop and Lark', 'Pop', 'Lagoon', '#12a5a5', 1, 6, 3, 180], ['Loop and Lark', 'Pop', 'Lemon peel', '#fbd52e', 1, 3, 3, 180], ['Loop and Lark', 'Pop', 'Grape soda', '#7a3fa8', 1, 4, 3, 180], ['Loop and Lark', 'Pop', 'Popsicle', '#ef4c5c,#ffd34a,#3fb7d6', 1, 3, 3, 160],
    ['Little Lamb', 'Feather', 'Blush', '#f3bcc8', 2, 6, 2, 300], ['Little Lamb', 'Feather', 'Robin egg', '#a4dbe0', 2, 4, 2, 300], ['Little Lamb', 'Feather', 'Mint', '#b7e3c5', 2, 3, 2, 300], ['Little Lamb', 'Feather', 'Milk', '#fbf8f1', 2, 5, 2, 300], ['Little Lamb', 'Feather', 'Lavender mist', '#c9b7e4', 2, 2, 2, 300],
    ['North Woods', 'Lodge', 'Campfire', '#c4451c,#7c2416', 3, 3, 6, 87], ['North Woods', 'Lodge', 'Midnight lake', '#1c2c52', 3, 4, 6, 87], ['North Woods', 'Lodge', 'Birch bark', '#d8cfc3,#8d8279', 3, 5, 6, 87], ['North Woods', 'Lodge', 'Moss', '#7c8b3a', 3, 0, 6, 87]];
  const ean = i => { const s = '2000000' + String(10007 + i * 37).padStart(5, '0'); return s + (10 - [...s].reduce((t, c, k) => t + c * (k % 2 ? 3 : 1), 0) % 10) % 10 };
  const yarn = Y.map(([brand, line, color, c, t, n, weight, yards], i) => ({id: 'y' + i, brand, line, color, num: '', colors: c.split(','), weight, yards, fiber: ['Wool', 'Cotton', 'Acrylic', 'Wool blend'][t], codes: [ean(i)], stock: n > 5 ? {[home(i)]: n - 2, [home(i + 1)]: 2} : n ? {[home(i)]: n} : {}, wip: {}, parts: i === 3 ? {t1: 1} : i === 17 ? {t2: 1} : {}, partOut: {}, pic: '', note: '', again: !n, added: T - (300 - i * 4) * day}));
  const M = [['Lake house scarf', 'Scarf', 1, 290, [[1, 1], [3, 1]], 1, [[1, 240, 'gift', 'Aunt Carol']]], ['Church bazaar scarves', 'Scarf', 6, 215, [[0, 2], [2, 2], [4, 2]], 6, [[4, 160, 'donated', 'Church bazaar'], [2, 60, 'donated', 'Coat drive']]], ['Sherbet baby blanket', 'Blanket', 1, 150, [[12, 3], [15, 2], [13, 1]], 1, [[1, 110, 'donated', 'Hospital nursery']]], ['Campfire scarf', 'Scarf', 1, 96, [[17, 2], [20, 1]], 1, []], ['Coat drive scarves', 'Scarf', 5, 70, [[4, 2], [0, 1], [3, 2]], 5, [[5, 42, 'donated', 'Coat drive']]], ['Lagoon scarf', 'Scarf', 2, 34, [[8, 2], [9, 1]], 2, []], ['Bertie the bear', 'Toy', 1, 22, [[19, 1], [2, 1]], 1, []], ['Rainbow scarf', 'Scarf', 1, 8, [[7, 1], [6, 1], [9, 1], [8, 1], [10, 1]], 0, []], ['Red cabin scarf', 'Scarf', 1, 4, [[0, 2], [3, 1]], 0, []]];
  const log = []; let k = 0; const add = (kind, ago, d) => log.push({id: 's' + k++, t: T - ago * day - (k % 7) * 36e5, k: kind, ...d});
  const made = M.map(([name, kind, qty, ago, use, done, out], i) => { const end = ago - Math.min(12, ago / 2); use.forEach(([y, n]) => add('use', done ? end : ago, {y: 'y' + y, n, p: 'm' + i, tote: home(y)})); const d = done ? T - (ago - Math.min(12, ago / 2)) * day : ''; if (d) add('make', ago - Math.min(12, ago / 2), {m: 'm' + i, n: qty, tote: 't4'}); out.forEach(([n, a, how, to]) => add('out', a, {m: 'm' + i, n, how, to}));
    return {id: 'm' + i, code: 'M00' + (i + 1), name, kind, qty, done: d, tote: done ? 't4' : '', out: out.map(([n, a, how, to]) => ({n, t: T - a * day, how, to})), note: '', pic: '', started: T - ago * day} });
  Y.forEach(([, , , , , n], y) => add('in', 330 - y * 14.500, {y: 'y' + y, n: n + 2, tote: home(y)})); log.sort((a, b) => a.t - b.t);
  return {yarn, made, log, totes, demo: true};
}
// ---- Claude reads labels and looks barcodes up in the preview. The live site plugs its own reader in here.
const ASK = code => { const u = code.replace(/^0(?=\d{12}$)/, ''); return `Use Google Search to find the yarn sold with barcode ${u} (UPC). Search for "${u}" and for "UPC ${u} yarn". Pages such as upcitemdb.com, walmart.com, amazon.com, ebay.com and joann.com often show it.
Then, if you know which yarn and color it is, search for that product's yarn weight, yards per skein and fiber.
Only say found if a page shows this exact number together with a yarn. Reply with JSON only: {"found":boolean,"brand":string,"yarn":string,"color":string,"number":string,"weight":string,"yards":number,"fiber":string,"hex":string,"site":string}.
brand: such as Red Heart. yarn: the product line, such as Super Saver, without the brand. color: the maker's color name only, such as Honeydew, never a plain description like "Green" if a color name is shown. number: the maker's color number, or "". weight: the standard yarn weight number from 0 (lace) to 7 (jumbo), or "". yards: per skein, or 0. hex: your best match for that color as #rrggbb. site: the domain of the page that shows the number. If no page shows this number with a yarn, reply {"found":false}. Never guess the brand, yarn or color.` };
const ai = window.claude?.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null);
if (!window.CLOUD?.live) window.READ = {
  can: async () => !!await ai,
find: async code => { const s = await ai; if (!s || !(await s.limits()).webSearch) return null; return s.json(ASK(code), {webSearch: true, modelTier: 'default'}) },
  photo: async (p, l) => (await ai).json(p, {images: [l].flat(), modelTier: 'default'})
};
}
