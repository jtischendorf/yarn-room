// Everything drawn on screen: skeins, knitted fabric, finished pieces and barcodes.
{
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const hexOk = c => /^#[0-9a-f]{6}$/i.test(c || ''), cols = y => { const c = (y?.colors || []).filter(hexOk); return c.length ? c : ['#b9a9c6'] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (h, t, k) => '#' + rgb(h).map((v, i) => Math.round(v + (rgb(t)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const hsl = h => { const [r, g, b] = rgb(h).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2; return [d ? 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l] };
// Rainbow order, with whites, grays and blacks at the end.
const hue = y => { const [h, s, l] = hsl(cols(y)[0]); return s < .13 || l > .93 || l < .08 ? 1000 - l * 100 : ((h + 20) % 360) + (1 - l) };

// ---- skein: one symbol, colored through CSS variables
let a = '', b = '', dark = '', light = '';
for (let i = -1; i < 17; i++) { const x = i * 8, p = `M${x} 4C${x + 13} 18 ${x + 13} 46 ${x - 3} 62`; if (i % 3 === 1) a += p; if (i % 3 === 2) b += p; dark += `M${x + 4} 4C${x + 17} 18 ${x + 17} 46 ${x + 1} 62`; light += `M${x + 1} 4C${x + 14} 18 ${x + 14} 46 ${x - 2} 62` }
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<clipPath id="skc"><path d="M22 7C44 3 78 3 100 7c13 3 17 13 17 26s-4 23-17 26c-22 4-56 4-78 0C9 56 4 46 4 33S9 10 22 7z"/></clipPath>
<linearGradient id="skg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".28" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#120418" stop-opacity=".42"/></linearGradient>
<symbol id="sk" viewBox="0 0 124 66"><path d="M113 36c9 2 11 9 4 13s-11 8-2 11" fill="none" stroke="var(--a)" stroke-width="3.500" stroke-linecap="round"/><g clip-path="url(#skc)"><path d="M0 0h124v66H0z" fill="var(--a)"/><g fill="none"><path d="${a}" stroke="var(--b)" stroke-width="8"/><path d="${b}" stroke="var(--c)" stroke-width="8"/><path d="${dark}" stroke="#1a0620" stroke-opacity=".26" stroke-width="1.500"/><path d="${light}" stroke="#fff" stroke-opacity=".3" stroke-width="1.600"/></g><path d="M0 0h124v66H0z" fill="url(#skg)"/></g></symbol>
<symbol id="skb" viewBox="0 0 124 66"><path d="M42 4c7 18 7 40 0 58 13 1 26 1 39 0 7-18 7-40 0-58-13-1-26-1-39 0z" fill="#fff"/><path d="M42 4c3 7 4 14 5 21h39c-1-8-2-14-5-21-13-1-26-1-39 0z" fill="var(--l,#ee4b36)"/><path d="M54 34h26M54 40h18" stroke="#2a1533" stroke-width="2.600" opacity=".75"/><path d="M56 47v8M59 47v8M63 47v8M65 47v8M69 47v8M73 47v8M75 47v8" stroke="#2a1533" stroke-width="1.500"/><path d="M42 47c-1 6-2 10 0 15 13 1 26 1 39 0 2-5 3-9 4-14l-3 8c-13 1-27 1-40 0z" fill="#2a1533" opacity=".16"/></symbol></defs></svg>`);
const BAND = ['#ee4b36', '#1c7c7d', '#e9a400', '#6b3fa0', '#2f6db5', '#c43b7a'], hash = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h };
let uid = 0;
// Drawings for what isn't yarn: scissors, hooks and needles, or a little tin of buttons.
const TOOL = {cut: '<g fill="none" stroke-linecap="round"><path d="M40 24l74 21M40 42l74-21" stroke="#8f8a99" stroke-width="7"/><path d="M40 24l74 21M40 42l74-21" stroke="#fff" stroke-opacity=".45" stroke-width="2"/><circle cx="27" cy="19" r="12" stroke="var(--l)" stroke-width="7"/><circle cx="27" cy="47" r="12" stroke="var(--l)" stroke-width="7"/></g><circle cx="72" cy="33" r="4.500" fill="#2a1533"/>',
  hook: '<g fill="none" stroke-linecap="round"><path d="M12 52L98 17c7-3 12 2 9 7" stroke="var(--l)" stroke-width="7"/><path d="M36 42l22-9" stroke="#2a1533" stroke-opacity=".35" stroke-width="10"/><path d="M16 14l92 38" stroke="#a08a72" stroke-width="5"/><path d="M16 14l92 38" stroke="#fff" stroke-opacity=".4" stroke-width="1.500"/></g><circle cx="15" cy="14" r="7" fill="#e9a400"/>',
  tin: '<path d="M24 20h76v30c0 7-17 12-38 12s-38-5-38-12z" fill="var(--l)"/><path d="M24 20h76v30c0 7-17 12-38 12s-38-5-38-12z" fill="#120418" opacity=".16"/><ellipse cx="62" cy="20" rx="38" ry="13" fill="var(--l)"/><ellipse cx="62" cy="20" rx="31" ry="9.500" fill="#fff" opacity=".9"/><circle cx="50" cy="20" r="6" fill="#2f6db5"/><circle cx="64" cy="17" r="5.500" fill="#e9a400"/><circle cx="74" cy="22" r="5.500" fill="#1c7c7d"/><g fill="#fff"><circle cx="48.300" cy="20" r="1.200"/><circle cx="51.700" cy="20" r="1.200"/><circle cx="62.500" cy="17" r="1.100"/><circle cx="65.500" cy="17" r="1.100"/><circle cx="72.500" cy="22" r="1.100"/><circle cx="75.500" cy="22" r="1.100"/></g>'};
const thing = (y, cls) => { const n = String(y.color || '').toLowerCase(), k = /scissor|snip|cutter|shear/.test(n) ? 'cut' : /hook|needle/.test(n) ? 'hook' : 'tin'; return `<svg class="sk ${cls}" viewBox="0 0 124 66" aria-hidden="true" style="--l:${BAND[hash(n) % BAND.length]}">${TOOL[k]}</svg>` };
const skein = (y, cls = '') => { if (y.tool && window.KIT) return KIT.art(y); if (y.thing) return thing(y, cls); const c = cols(y); return `<svg class="sk ${cls}" viewBox="0 0 124 66" aria-hidden="true" style="--a:${c[0]};--b:${c[1] || c[0]};--c:${c[2] || c[1] || c[0]};--l:${BAND[hash(y.brand) % BAND.length]}"><use href="#sk"/><use href="#skb"/></svg>` };

// ---- knitted fabric
const st = (x, y, w, h) => `M${x} ${y}l${w / 2} ${h * .52}v${h * .62}l${-w / 2} ${-h * .52}zM${x + w} ${y}l${-w / 2} ${h * .52}v${h * .62}l${w / 2} ${-h * .52}z`;
function stitch(g, x, y, w, h, c) {
  const L = (k, s) => { const m = x + w / 2, e = k ? x + w - .6 : x + .6, q = k ? -1 : 1; g.beginPath(); g.moveTo(e, y + h * .1); g.bezierCurveTo(e + q * w * .1, y - h * .18, m - q * w * .02, y + h * .42, m - q * .3, y + h * .62); g.bezierCurveTo(m - q * .2, y + h * 1.050, m - q * w * .04, y + h * 1.180, m - q * w * .1, y + h * 1.120); g.bezierCurveTo(e + q * w * .16, y + h * .86, e, y + h * .62, e, y + h * .1); g.fillStyle = s; g.fill();
    g.beginPath(); g.moveTo(e + q * w * .13, y + h * .2); g.quadraticCurveTo(e + q * w * .3, y + h * .56, m - q * w * .1, y + h * .86); g.strokeStyle = mix(c, '#ffffff', .34); g.lineWidth = Math.max(.7, w * .055); g.stroke() };
  L(0, c); L(1, mix(c, '#1a0620', .13));
}
function knit(cv, color, w = 16) {
  const W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W || !H) return; cv.width = W * d; cv.height = H * d; const g = cv.getContext('2d'); g.scale(d, d);
  const n = Math.ceil(W / w), r = W / n, h = r * .8, rows = Math.ceil(H / h) + 1; g.fillStyle = '#1a0620'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) for (let y = -1; y < rows; y++) { const c = color(i, y, n, rows); if (c) { if (y < 1 || c !== color(i, y - 1, n, rows) || !i || c !== color(i - 1, y, n, rows)) { } g.fillStyle = mix(c, '#1a0620', .5); g.fillRect(i * r - .3, y * h, r + .6, h + 1); } }
  for (let y = -1; y < rows; y++) for (let i = 0; i < n; i++) { const c = color(i, y, n, rows); if (c) stitch(g, i * r, y * h, r, h, c) }
}

// ---- finished pieces, knitted in the colors that went into them
const KIND = {
  Blanket: ['M14 22q0-8 8-8h56q8 0 8 8v56q0 8-8 8H22q-8 0-8-8z', 'M14 60c22-8 50 6 72-6M50 14c-6 20 4 26-2 44'],
  Hat: ['M18 66C16 36 30 24 50 24s34 12 32 42v14q0 6-6 6H24q-6 0-6-6zM50 6a11 11 0 1 1-.1 0z', 'M18 66q32-9 64 0M29 66v19M40 63v23M50 62v24M60 63v23M71 66v19'],
  Scarf: ['M8 27C18 9 82 9 92 27c4 9 2 17-5 23-22 14-52 14-74 0-7-6-9-14-5-23zM21 28c14 11 44 11 58 0-14-10-44-10-58 0zM50 51l21-3 9 27-20 5zM25 50l24 5-2 34-22-1zM25.3 88.0h3l-0.4 9h-3zM29.7 88.2h3l-0.4 9h-3zM34.1 88.4h3l-0.4 9h-3zM38.5 88.6h3l-0.4 9h-3zM42.9 88.8h3l-0.4 9h-3zM60.5 79.5h3l2.5 9h-3zM64.9 78.3h3l2.5 9h-3zM69.3 77.1h3l2.5 9h-3zM73.7 75.9h3l2.5 9h-3zM78.1 74.7h3l2.5 9h-3z', 'M21 28c14 11 44 11 58 0M27 52q12 6 22 3M50 55l10 24M13 45q36 16 74 0'],
  Sweater: ['M36 13q14 10 28 0l17 7q6 3 8 9l7 40-15 4-7-26v40H26V47l-7 26-15-4 7-40q2-6 8-9z', 'M36 13q14 18 28 0M26 80h48M26 47v-8M74 47v-8'],
  Socks: ['M36 8h26v42q0 6 5 10l15 12q8 8 1 15t-17 4L42 72q-6-5-6-14z', 'M36 22h26M37 60q10-12 24-8M70 63q-10 6-9 20'],
  Mittens: ['M30 90V62q-14-4-18-16-2-9 5-10 6 0 13 9 0-34 22-34t22 34v45zM30 78', 'M30 76h44'],
  Shawl: ['M4 20q46-14 92 0L52 88q-2 3-4 0z', 'M18 28q32-9 64 0M32 48q18-5 36 0'],
  Toy: ['M26 12a13 13 0 0 1 12 8q12-5 24 0a13 13 0 1 1 16 17q3 13-8 20 10 8 8 24 0 12-10 11-6 0-8-6H40q-2 6-8 6-10 1-10-11-2-16 8-24-11-7-8-20a13 13 0 0 1 4-25z', 'M36 62q14 10 28 0'],
  Bag: ['M16 40h68l-6 44q-1 8-9 8H31q-8 0-9-8zM30 40q0-32 20-32t20 32h-8q0-24-12-24T38 40z', 'M17 52h66'],
  Dishcloth: ['M20 20h60v60H20z', 'M28 28h44v44H28z'],
  Other: ['M50 10a40 40 0 1 1-.1 0z', 'M16 38q34-16 68 8M12 56q36-14 72 12M30 16q-14 34 8 70M58 11q-16 38 8 76']};
const piece = (m, c) => {
  if (/^data:image\/jpeg/.test(m.pic || '')) return `<img class="pc" src="${esc(m.pic)}" alt="">`;
  c = (c || []).filter(hexOk).slice(0, 8); if (!c.length) c = ['#b9a9c6']; const id = 'p' + ++uid, k = KIND[m.kind] || KIND.Other, H = 5.6, R = 2;
  return `<svg class="pc" viewBox="-6 -4 112 106" aria-hidden="true"><defs><pattern id="${id}" width="7" height="${c.length * H * R}" patternUnits="userSpaceOnUse"><path d="M0 0h7v${c.length * H * R}H0z" fill="#1a0620"/>${c.map((x, i) => `<path d="M0 ${i * H * R}h7v${H * R}H0z" fill="${mix(x, '#1a0620', .4)}"/>`).join('')}${c.map((x, i) => `<path d="${Array.from({length: R}, (_, j) => st(0, (i * R + j) * H, 7, H)).join('')}" fill="${x}"/>`).join('')}</pattern></defs><path d="${k[0]}" fill="#1a0620" opacity=".16" transform="translate(3 5)"/><path d="${k[0]}" fill="url(#${id})" stroke="${mix(c[0], '#1a0620', .45)}" stroke-width="1.500" stroke-linejoin="round"/><path d="${k[1]}" fill="none" stroke="#1a0620" stroke-opacity=".3" stroke-width="2.200" stroke-linecap="round"/>${m.kind === 'Scarf' ? '<path d="M21 28c14 11 44 11 58 0-14-10-44-10-58 0z" fill="#1a0620" opacity=".55"/>' : ''}${m.kind === 'Toy' ? '<circle cx="42" cy="38" r="3" fill="#1a0620"/><circle cx="60" cy="38" r="3" fill="#1a0620"/><path d="M47 46h8l-4 4z" fill="#1a0620"/>' : ''}</svg>`;
};

// ---- Code 128 barcodes for locations and finished pieces
const C128 = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232'.match(/\d{6}/g).concat('2331112');
const bars = t => { const v = [104, ...[...t].map(c => c.charCodeAt(0) - 32)]; v.push(v.reduce((s, x, i) => s + x * (i || 1), 0) % 103, 106); const out = []; let x = 0; for (const k of v) [...C128[k]].forEach((w, i) => { if (i % 2 === 0) out.push([x, +w]); x += +w }); return {w: x, out} };
const barcode = t => { const b = bars(t); return `<svg class="bc" viewBox="0 0 ${b.w} 30" preserveAspectRatio="none" aria-hidden="true"><path fill="#1c1024" d="${b.out.map(([x, w]) => `M${x} 0h${w}v30h-${w}z`).join('')}"/></svg>` };

// ---- labels as a PDF: 4 x 6 inch for a thermal label printer (one or two to a label), or letter sheets of ten
const FIT = {one: [288, 432, 1, 1, 288, 432], two: [288, 432, 1, 2, 288, 216], sheet: [612, 792, 2, 5, 301.5, 144]};
function labelPdf(list, size = 'one', start = 1) {
  const [PW, PH, nx, ny, W, H] = FIT[size], per = nx * ny, cells = [...Array(size === 'sheet' ? start - 1 : 0).fill(null), ...list], pages = [];
  const safe = t => String(t || '').normalize('NFC').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e\xa1-\xff]/g, '').replace(/ +/g, ' ').trim(), put = t => t.replace(/[\\()]/g, '\\$&').replace(/[\xa1-\xff]/g, c => '\\' + c.charCodeAt(0).toString(8));
  // Bars land on whole printer dots (203 per inch), so they stay crisp.
  const dot = 72 / 203, wrap = (t, k) => { const o = [''], n = Math.max(k, Math.ceil(t.length / 2) + 3); for (const w of t.split(' ')) { const x = (o.at(-1) + ' ' + w).trim(); if (x.length <= n || !o.at(-1)) o[o.length - 1] = x; else o.push(w) } return o.length > 2 ? [o[0], o.slice(1).join(' ')] : o };
  for (let p = 0; p < cells.length; p += per) { let s = '0 g '; cells.slice(p, p + per).forEach((l, i) => { if (!l) return;
      const sheet = size === 'sheet', X = (sheet ? 11.250 : 0) + (i % nx) * W, T = PH - (sheet ? 36 : 0) - Math.floor(i / nx) * H, cw = sheet ? 288 : W, big = size === 'one', b = bars(l.code), u = dot * (sheet ? 7 : 8), bw = b.w * u, bx = X + Math.round((cw - bw) / 2 / dot) * dot;
      const L = wrap(safe(l.name) || l.code, big ? 13 : 18), solo = l.name === l.code, max = big ? (solo ? 104 : 40) : sheet ? (solo ? 34 : L.length > 1 ? 22 : 28) : solo ? 62 : 26, fs = Math.min(max, 256 / (Math.max(...L.map(x => x.length)) * .59)), text = (t, f, z, y) => { s += `BT /F${f} ${z.toFixed(1)} Tf ${(X + 16).toFixed(1)} ${y.toFixed(1)} Td (${put(t)}) Tj ET ` };
      let y = T - (big ? 26 : 12); if (!sheet) { s += `${X + 16} ${(y - 4).toFixed(1)} 256 ${big ? 7 : 4} re f `; y -= big ? 12 : 6 } for (const t of L) { y -= fs * 1.050; text(t, 1, fs, y) } const sub = safe(l.sub).slice(0, big ? 34 : 44), z = big ? 15 : 11; if (sub) { y -= z * 1.500; text(sub, 2, z, y) }
      const base = T - H + (big ? 62 : sheet ? 22 : 34), h = Math.min(big ? 170 : 90, y - base - (big ? 26 : 9)); s += b.out.map(([x, w]) => `${(bx + x * u).toFixed(3)} ${base.toFixed(1)} ${(w * u).toFixed(3)} ${h.toFixed(1)} re`).join(' ') + ' f '; const cz = big ? 30 : sheet ? 11 : 17; s += solo ? '\n' : `BT /F1 ${cz} Tf ${(X + cw / 2 - l.code.length * cz * .29).toFixed(1)} ${(base - cz * 1.050).toFixed(1)} Td (${put(l.code)}) Tj ET\n` }); pages.push(s) }
  const o = ['<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>', `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'];
  pages.forEach((s, i) => o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`));
  let t = '%PDF-1.4\n'; const at = o.map((x, i) => { const n = t.length; t += `${i + 1} 0 obj\n${x}\nendobj\n`; return n }), x = t.length;
  return new Blob([t + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`], {type: 'application/pdf'});
}
// ---- colors: which everyday color a shade is, and which colors are in a picture of a skein
const FAM = {red: '#d2323a', pink: '#f08cb4', orange: '#f0812a', yellow: '#f4c92f', green: '#3f9a4c', teal: '#1fa3a0', blue: '#3672c9', purple: '#8449b0', brown: '#8a5a35', black: '#1d1a20', gray: '#97939c', white: '#fbf7ee'};
const WORDS = {red: 'burgundy maroon crimson scarlet wine ruby cherry', pink: 'rose blush magenta fuchsia coral', orange: 'rust peach pumpkin tangerine', yellow: 'gold mustard lemon', green: 'olive sage mint lime emerald forest', teal: 'turquoise aqua cyan', blue: 'navy denim royal sky', purple: 'violet lavender lilac plum', brown: 'tan beige taupe camel chocolate', black: '', gray: 'grey silver charcoal', white: 'cream ivory ecru'}, WORD = Object.fromEntries(Object.entries(WORDS).flatMap(([f, w]) => [f, ...w.split(' ').filter(Boolean)].map(x => [x, f])));
const family = (r, g, b) => { const m = Math.max(r, g, b), n = Math.min(r, g, b), c = (m - n) / 255, l = (m + n) / 510, h = m === n ? 0 : ((m === r ? (g - b) / (m - n) + 6 : m === g ? (b - r) / (m - n) + 2 : (r - g) / (m - n) + 4) * 60) % 360;
  if (m < 34 || (l < .2 && (m - n) / m < .42)) return 'black'; if ((l > .86 && c < .12) || (l > .8 && c < .06)) return 'white'; if (c < .055) return 'gray'; if (h >= 20 && h < 70 && l > .8 && c < .22) return 'white';
  if (h < 13 || h >= 345) return l > .66 ? 'pink' : 'red'; if (h < 42) return l < .36 || c < .4 ? 'brown' : 'orange'; if (h < 66) return h > 46 && l < .42 && (m - n) / m > .4 ? 'green' : c < .33 ? 'brown' : l < .3 ? 'green' : 'yellow'; if (h < 174) return 'green'; if (h < 196) return 'teal'; if (h < 238) return 'blue'; if (h < 302) return 'purple'; return l < .3 ? 'purple' : 'pink' };
const chan = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), own = y => [...new Set((y.colors || []).map(c => family(...chan(c))))], hues = y => y.mix === undefined ? own(y) : y.hues, mixed = y => y.mix === undefined ? own(y).length > 1 : y.mix;
// Store pictures show a skein on white with the label across its middle. This drops the background and the label, and sorts what's left.
function readColors(im) {
  const k = Math.min(1, 450 / Math.max(im.naturalWidth, im.naturalHeight)), W = Math.round(im.naturalWidth * k), H = Math.round(im.naturalHeight * k), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, bg = new Uint8Array(W * H), q = [];
  for (let x = 0; x < W; x++) q.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) q.push(y * W, y * W + W - 1);
  while (q.length) { const p = q.pop(), i = p * 4; if (bg[p] || (d[i + 3] > 40 && Math.min(d[i], d[i + 1], d[i + 2]) < 238)) continue; bg[p] = 1; const x = p % W; if (x) q.push(p - 1); if (x < W - 1) q.push(p + 1); if (p >= W) q.push(p - W); if (p < W * (H - 1)) q.push(p + W) }
  let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let p = 0; p < W * H; p++) if (!bg[p]) { const x = p % W, y = p / W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } if (x1 <= x0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, F = {}; let N = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = y * W + x, u = (x - x0) / w, v = (y - y0) / h, t = w >= h * .95 ? u : v; if (bg[p] || (t > .3 && t < .7) || v > .9 || v < .06) continue; const i = p * 4, m = Math.max(d[i], d[i + 1], d[i + 2]), a = (m - Math.min(d[i], d[i + 1], d[i + 2])) / 255, o = F[family(d[i], d[i + 1], d[i + 2])] ||= [0, 0, 0, 0, 0], z = (a + .05) * m * m; o[0] += d[i] * z; o[1] += d[i + 1] * z; o[2] += d[i + 2] * z; o[3] += z; o[4] += .3 + a; N += .3 + a }
  const all = Object.entries(F).map(([f, o]) => [f, o[4] / N, '#' + o.slice(0, 3).map(z => Math.round(z / o[3]).toString(16).padStart(2, '0')).join('')]).sort((a, b) => b[1] - a[1]); return sortColors(all);
}
// Decides whether a skein is one color or mixed. all: [color, share, shade], biggest first. The shaded and sunny sides of one color often
// land next door (red and pink, blue and purple), and shadows look gray, brown or black, so those don't make a yarn mixed unless they're big.
const NEXT = {red: 'pink brown orange', pink: 'red purple white', orange: 'brown red yellow', yellow: 'brown orange green white', green: 'teal yellow brown', teal: 'green blue', blue: 'purple teal', purple: 'blue pink', brown: 'orange yellow gray white black', black: 'gray blue purple brown', gray: 'black white blue brown purple', white: 'gray brown yellow'};
function sortColors(all) {
  const [f, n] = all[0], big = {gray: .22, black: .2, brown: .14, white: .055}, l = all.filter(([g, k], i) => !i || (k >= (NEXT[f].includes(g) ? Math.max(.2, n * .3) : big[g] || Math.max(.07, n * .1)))), mix = l.length > 1 || n < .4;
  // Only colors that stand out. A yarn with a bit of everything is just mixed.
  const main = l.filter(([, k]) => k >= n * .15 || k >= .1).slice(0, 3); return {mix, hues: !mix ? [f] : l.length > 4 || n < .3 ? [] : main.map(x => x[0]), colors: (mix ? l : [all[0]]).slice(0, 3).map(x => x[2])};
}
window.ART = {FAM, WORD, hues, mixed, readColors, esc, cols, hue, skein, knit, piece, barcode, bars, labelPdf, kinds: Object.keys(KIND), mix, hsl};
}
