// Mega Hortifruti · cartazes e encartes: cada um é desenhado numa tela (canvas), que serve igual para imprimir e para mandar.
// A estrela é a foto que a pessoa escolheu. O preço vem sempre do cadastro ou da promoção: o cartaz nunca mostra um valor que o caixa não cobra.
import { h, $, $$, pinta, R, hoje, janela, avisar, ic, lerDinheiro, imprimirFolhas } from './base.js'
import { guardaSegura, guardaJson } from './api.js'
import { guardadas, guarda, janelaFoto, tela } from './fotos.js'
import { arte } from './arte.js'
import { VIDEOS, ANIMA, MUSICAS, MAX, tocador, janelaVoz, janelaPronto, roteiro, vozes } from './video.js'
import { LOGO } from './nucleo/logo.js'

// ------------------------------------------------------------------ desenho
const ESC = '#00301a', LIMA = '#a6f400', TIT = 'Montserrat', TOPO = '#topo'
// f: enfeite do topo · g: cores do topo · tit: cores da letra (de cima, de baixo) · ext: lado 3D da letra · palco: fundo onde a foto aparece (centro, borda) · nome · p: etiqueta de preço (de cima, de baixo) · pt: reais · pc: centavos · pe: rodapé · auto: título da data
export const TEMAS = {
  claro: { nome: 'Mega', f: 'pele', g: ['#0b6a3b', '#00210f'], tit: ['#d9ff6b', '#8ee000'], ext: '#00180b', palco: ['#ffffff', '#e6f2d8'], nomeP: ESC, p: ['#0a5c34', '#00301a'], pt: '#fff', pc: LIMA, fio: LIMA },
  onca: { nome: 'Mega escuro', f: 'pele', g: ['#0b6a3b', '#00210f'], tit: ['#ffffff', '#d5f79a'], ext: '#00180b', palco: ['#0f6b3d', '#001c0e'], nomeP: '#fff', p: ['#c8ff3d', '#93e000'], pt: '#06210f', fio: LIMA },
  feira: { nome: 'Dia de feira', f: 'toldo', g: ['#d5291f', '#a3130d'], tit: ['#ffffff', '#ffe9a8'], ext: '#5a0805', palco: ['#fffdf5', '#fbe7bd'], nomeP: '#3b1408', p: ['#e5322a', '#a90f0a'], pt: '#fff', pc: '#ffe27a', fio: '#ffc93c', auto: 'Dia de feira' },
  verde: { nome: 'Quinta verde', f: 'folhas', g: ['#2f9a3f', '#0b5a2a'], tit: ['#ffffff', '#dfffb0'], ext: '#04381a', palco: ['#ffffff', '#dff3c2'], nomeP: '#0a3d24', p: ['#2fa342', '#0c6a30'], pt: '#fff', pc: '#e6ff8a', fio: LIMA, auto: 'Quinta verde' },
  sabado: { nome: 'Sábado do horti', f: 'folhas', g: ['#0d6a3a', '#04311b'], tit: ['#fff07a', '#ffc400'], ext: '#02200f', palco: ['#ffffff', '#f3f0d2'], nomeP: '#0a2e1b', p: ['#ffdf3a', '#ffbe00'], pt: '#10240f', fio: '#ffd60a', auto: 'Sábado do horti' },
  verao: { nome: 'Verão', f: 'raios', g: ['#ffb300', '#f26a00'], tit: ['#ffffff', '#fff1b8'], ext: '#a62d00', palco: ['#fffef8', '#ffe7ab'], nomeP: '#7a2200', p: ['#f4511e', '#c62f08'], pt: '#fff', pc: '#ffe27a', fio: '#fff3c4', auto: 'Ofertas de verão' },
  roca: { nome: 'Direto da roça', f: 'madeira', g: ['#7b4a25', '#4a2810'], tit: ['#fff6df', '#ffd896'], ext: '#241003', palco: ['#fffaf0', '#f0dcb8'], nomeP: '#3a1e0a', p: ['#3f7d2a', '#235413'], pt: '#fff', pc: '#ffe08a', fio: '#d79a4f', auto: 'Direto da roça' },
  mes: { nome: 'Fecha mês', f: 'raios', g: ['#e01b24', '#98070e'], tit: ['#fff27a', '#ffc400'], ext: '#4d0105', palco: ['#ffffff', '#ffe3dd'], nomeP: '#3d0306', p: ['#e8232c', '#a8070f'], pt: '#fff', pc: '#ffe15a', fio: '#ffd60a', auto: 'Fecha mês' },
  festa: { nome: 'Ano novo', f: 'festa', g: ['#14211a', '#030806'], tit: ['#fff3bf', '#e0a92e'], ext: '#3a2500', palco: ['#1b2a21', '#050b08'], nomeP: '#fff', p: ['#ffe9a0', '#dba52c'], pt: '#1c1400', fio: '#e9bd55', auto: 'Ano novo' },
  diad: { nome: 'Dia D', f: 'raios', g: ['#2a2a2a', '#050505'], tit: ['#fff04a', '#ffb800'], ext: '#7a0006', palco: ['#ffffff', '#ffe9a8'], nomeP: '#161616', p: ['#e8141d', '#9c0006'], pt: '#fff', pc: '#ffe74a', fio: '#ffd60a', auto: 'Dia D' },
  terca: { nome: 'Terça da fruta', f: 'folhas', g: ['#f0457f', '#a30f4d'], tit: ['#ffffff', '#ffe0ec'], ext: '#5c0529', palco: ['#ffffff', '#ffe3ec'], nomeP: '#5c0529', p: ['#f23d78', '#b30f4f'], pt: '#fff', pc: '#fff2a8', fio: '#c8f250', auto: 'Terça da fruta' },
  sexta: { nome: 'Sextou', f: 'festa', g: ['#6a22b8', '#2a0a5c'], tit: ['#ffffff', '#ffd9fb'], ext: '#ff2fa0', palco: ['#ffffff', '#eee0ff'], nomeP: '#2a0a5c', p: ['#7b2bd6', '#47108f'], pt: '#fff', pc: '#ffe15a', fio: '#ff5bb8', auto: 'Sextou no Mega' },
  junina: { nome: 'São João', f: 'bandeiras', g: ['#1b4fa8', '#0a2557'], tit: ['#fff3a8', '#ffc62e'], ext: '#8c1d0a', palco: ['#fffdf3', '#ffe9bd'], nomeP: '#5c1d05', p: ['#e2541b', '#a8300a'], pt: '#fff', pc: '#ffe78a', fio: '#ffc62e', auto: 'Arraiá do Mega' },
  natal: { nome: 'Natal', f: 'neve', g: ['#c4161c', '#7a060b'], tit: ['#ffffff', '#ffe9b8'], ext: '#0b4a25', palco: ['#ffffff', '#e9f3ea'], nomeP: '#5c0509', p: ['#12753c', '#08451f'], pt: '#fff', pc: '#ffe08a', fio: '#e9bd55', auto: 'Natal do Mega' },
  amarelo: { nome: 'Mercado', f: 'diagonal', g: ['#e01b24', '#b40d15'], tit: ['#ffffff', '#ffffff'], ext: '#5c0207', palco: ['#ffe23d', '#ffc800'], nomeP: '#141414', p: ['#ffffff', '#f2f2f2'], pt: '#d0121b', fio: '#fff' },
  eco: { nome: 'Pouca tinta', f: null, g: null, tit: ['#000', '#000'], palco: null, nomeP: '#000', p: null, pt: '#000', fio: '#000', cinza: true },
}
export const CORES = [['', 'Do tema'], ['#00301a', 'Verde Mega'], ['#a6f400', 'Verde-lima'], ['#d0121b', 'Vermelho'], ['#ff7a00', 'Laranja'], ['#ffd60a', 'Amarelo'], ['#6a1b9a', 'Roxo'], ['#0b57d0', 'Azul']]
const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), luz = (x) => { const [r, g, b] = rgb(x); return (r * .299 + g * .587 + b * .114) / 255 }, mist = (x, y, f) => '#' + rgb(x).map((v, i) => Math.round(v + (rgb(y)[i] - v) * f).toString(16).padStart(2, '0')).join('')
const contra = (x) => (luz(x) > .55 ? '#10170f' : '#ffffff')
/** o tema com a cor que a pessoa escolheu, sempre com letra que dá para ler */
export function temaDe(o) {
  const T = { ...(TEMAS[o.tema] ?? TEMAS.claro) }, k = /^#[0-9a-f]{6}$/i.test(o.cor ?? '') ? o.cor : null
  if (k && !T.cinza) { const cl = luz(k) > .55; Object.assign(T, { g: [mist(k, '#ffffff', .12), mist(k, '#000000', .35)], f: T.f === 'pele' || T.f === 'madeira' || T.f === 'toldo' ? 'raios' : T.f, tit: cl ? [mist(k, '#000000', .8), mist(k, '#000000', .9)] : ['#ffffff', '#ffffff'], ext: cl ? '#ffffff' : mist(k, '#000000', .7), p: [mist(k, '#ffffff', .14), mist(k, '#000000', .22)], pt: contra(k), pc: null, fio: cl ? mist(k, '#000000', .5) : mist(k, '#ffffff', .55) }); if (luz(T.palco[0]) > .5) { T.palco = ['#ffffff', mist(k, '#ffffff', .86)]; T.nomeP = mist(k, '#000000', .78) } }
  T.pc ??= T.pt; T.peF = T.cinza ? null : mist(T.g[1], '#000000', .25); T.pe = T.cinza ? '#000' : contra(T.peF); return T
}
const imgs = new Map()
export const img = (u) => { if (!imgs.has(u)) imgs.set(u, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { imgs.delete(u); ok(null) }; i.src = u })); return imgs.get(u) }
export const prepara = () => Promise.all([document.fonts.load('400 40px Anton'), document.fonts.load('italic 900 40px Montserrat'), document.fonts.load('700 20px Inter'), img('/icones/onca.svg'), img('/icones/mascote.webp')])
const P_NOME = new Path2D(LOGO.t)
const caixa = (c, x, y, w, a, r) => { c.beginPath(); c.roundRect(x, y, w, a, r) }
export const degrade = (c, x0, y0, x1, y1, cs) => { const g = c.createLinearGradient(x0, y0, x1, y1); cs.forEach((k, i) => g.addColorStop(i / (cs.length - 1), k)); return g }
/** preto e branco sem depender de filtro: o iPhone não aplica filtro em desenho */
const pb = new WeakMap(); export function cinza(i) { if (!pb.has(i)) { const e = Math.min(1, 1100 / Math.max(i.width, i.height)), q = tela(i.width * e, i.height * e), c = q.getContext('2d', { willReadFrequently: true }); c.drawImage(i, 0, 0, q.width, q.height); const d = c.getImageData(0, 0, q.width, q.height), y = d.data; for (let k = 0; k < y.length; k += 4) y[k] = y[k + 1] = y[k + 2] = Math.min(255, (y[k] * .299 + y[k + 1] * .587 + y[k + 2] * .114) * 1.08); c.putImageData(d, 0, 0); pb.set(i, q) } return pb.get(i) }
/** quebra em linhas e acha a maior letra que cabe */
function cabe(c, txt, w, a, max, fonte = 'Anton', peso = '400', ent = 1.16) {
  const ps = String(txt).split(/\s+/).filter(Boolean); let lo = 4, hi = a, bom = null
  for (let k = 0; k < 18; k++) { const t = (lo + hi) / 2; c.font = `${peso} ${t}px ${fonte}`; const ls = []; let l = '', ruim = false
    for (const p of ps) { const n = l ? l + ' ' + p : p; if (c.measureText(n).width <= w) l = n; else { if (l) ls.push(l); l = p; if (c.measureText(p).width > w) ruim = true } } if (l) ls.push(l)
    if (!ruim && ls.length <= max && ls.length * t * ent <= a) { bom = { t, ls }; lo = t } else hi = t }
  return bom ?? { t: 4, ls: [String(txt)] }
}
export function texto(c, txt, x, y, w, a, { max = 1, cor, al = 'center', fonte = 'Anton', peso = '400', ent = 1.16, v = 'meio' } = {}) {
  const { t, ls } = cabe(c, txt, w, a, max, fonte, peso, ent), L = t * ent; c.font = `${peso} ${t}px ${fonte}`; c.fillStyle = cor; c.textAlign = al; c.textBaseline = 'alphabetic'
  const px = al === 'center' ? x + w / 2 : al === 'right' ? x + w : x; let yy = y + (v === 'meio' ? (a - ls.length * L) / 2 : 0) + L * (fonte === 'Anton' ? ((ent - 1.16) / 2 + .99) / ent : .78); for (const l of ls) { c.fillText(l, px, yy); yy += L } return { t, altura: ls.length * L }
}
/** preenche a área inteira com a foto, no ponto e no tamanho que a pessoa ajustou */
function cobre(c, i, x, y, w, a, q = {}) { const e = Math.max(w / i.width, a / i.height) * Math.max(1, q.z ?? 1), fw = i.width * e, fa = i.height * e; c.save(); c.beginPath(); c.rect(x, y, w, a); c.clip(); c.drawImage(i, x + (w - fw) * (.5 - (q.x ?? 0) / 2), y + (a - fa) * (.5 - (q.y ?? 0) / 2), fw, fa); c.restore() }
export const contem = (c, i, x, y, w, a) => { const e = Math.min(w / i.width, a / i.height); c.drawImage(i, x + (w - i.width * e) / 2, y + (a - i.height * e) / 2, i.width * e, i.height * e) }
export async function marca(c, x, y, a, cor, pbr) { const m = await img('/icones/mascote.webp'); let xx = x; if (m) { const w = a * m.width / m.height; c.drawImage(pbr ? cinza(m) : m, x, y, w, a); xx += w + a * .14 } const e = a * .74 / LOGO.th; c.save(); c.translate(xx, y + a * .13); c.scale(e, e); c.fillStyle = cor; c.fill(P_NOME, 'evenodd'); c.restore(); return xx + LOGO.tw * e - x }

const sorte = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647
/** folha desenhada, com luz de um lado e nervura */
function folha(c, x, y, t, g, k1, k2, al = 1) { c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(g); const p = (s) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(t * .18, -t * .3 * s, t * .68, -t * .34 * s, t, 0) }; c.fillStyle = degrade(c, 0, 0, t, 0, [k2, k1]); p(1); c.closePath(); c.fill(); c.fillStyle = degrade(c, 0, 0, t, 0, [mist(k2, '#000000', .2), k2]); p(-1); c.closePath(); c.fill(); c.strokeStyle = mist(k1, '#ffffff', .45); c.lineWidth = t * .012; c.beginPath(); c.moveTo(0, 0); c.lineTo(t * .96, 0); for (let i = 1; i < 6; i++) { const b = t * (.1 + i * .135); for (const s of [1, -1]) { c.moveTo(b, 0); c.quadraticCurveTo(b + t * .07, -s * t * .08, b + t * .14, -s * t * .17 * Math.sin(Math.PI * (b / t + .1))) } } c.stroke(); c.restore() }
export const ENFEITES = {
  bandeiras: (c, W, a, T, u) => { const k = ['#ffc62e', '#e2371b', '#2fa84a', '#ffffff', '#ff7ab0', '#38b6e8']; for (const [y, q, f] of [[.02, .13, 0], [.24, .1, 3]]) { const n = Math.max(7, Math.round(W / (u * 11))), w = W / n; c.strokeStyle = '#ffffff90'; c.lineWidth = u * .3; c.beginPath(); c.moveTo(0, a * y); c.quadraticCurveTo(W / 2, a * (y + q * 1.6), W, a * y); c.stroke(); for (let j = 0; j < n; j++) { const m = (j + .5) / n, x = m * W, yy = a * y + 2 * m * (1 - m) * a * q * 1.6, t = Math.min(w * .36, u * 4); c.fillStyle = k[(j + f) % 6]; c.beginPath(); c.moveTo(x - t, yy); c.lineTo(x + t, yy); c.lineTo(x + t, yy + t * 2.5); c.lineTo(x, yy + t * 1.7); c.lineTo(x - t, yy + t * 2.5); c.fill() } } },
  neve: (c, W, a, T, u) => { const s = sorte(61); for (let k = 0; k < 60; k++) { c.globalAlpha = .25 + s() * .6; c.fillStyle = k % 6 ? '#fff' : '#ffe08a'; c.beginPath(); c.arc(s() * W, s() * a, u * (.3 + s() * .9), 0, 7); c.fill() } c.globalAlpha = 1; for (const [x, g] of [[0, .5], [W, 2.6]]) for (let j = -2; j < 3; j++) folha(c, x, 0, u * 27, g + j * .3, '#3aa35a', '#0b4a25') },
  pele: async (c, W, a, T, u) => { const i = await img('/icones/onca.svg'); if (!i) return; const t = u * 60; c.globalAlpha = .9; for (let y = 0; y < a; y += t) for (let x = 0; x < W; x += t) c.drawImage(i, x, y, t, t); c.globalAlpha = 1 },
  raios: (c, W, a) => { const x = W / 2, y = a * .62, r = Math.hypot(W, a), n = 36; c.fillStyle = '#ffffff1f'; for (let k = 0; k < n; k += 2) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, k * 2 * Math.PI / n, (k + 1) * 2 * Math.PI / n); c.fill() } },
  diagonal: (c, W, a, T, u) => { c.fillStyle = '#ffffff14'; const p = u * 9; for (let x = -a; x < W + a; x += p * 2) { c.beginPath(); c.moveTo(x, a); c.lineTo(x + a * .7, 0); c.lineTo(x + a * .7 + p, 0); c.lineTo(x + p, a); c.fill() } },
  folhas: (c, W, a, T, u) => { const s = sorte(23); for (let k = 0; k < 16; k++) folha(c, s() * W, s() * a, u * (14 + s() * 16), s() * 6.3, mist(T.g[0], '#ffffff', .12), T.g[1], .35); for (const [x, y, t, g] of [[-.02, .1, 30, .5], [-.03, .62, 34, -.25], [.03, 1.02, 26, -.9], [1.02, .08, 30, 2.6], [1.03, .6, 34, 3.4], [.97, 1.03, 26, 4.1]]) folha(c, x * W, y * a, u * t, g, '#a5dd3c', '#2f8a2f') },
  madeira: (c, W, a, T, u) => { const s = sorte(41), p = a / Math.max(3, Math.round(a / (u * 11))); for (let y = 0, k = 0; y < a - 1; y += p, k++) { c.fillStyle = ['#00000000', '#ffffff10', '#00000018'][k % 3]; c.fillRect(0, y, W, p); for (let l = 0; l < 10; l++) { const yy = y + s() * p, x0 = s() * W * .7 - W * .1, w = W * (.2 + s() * .6); c.strokeStyle = s() > .5 ? '#0000002e' : '#ffd9a024'; c.lineWidth = u * (.12 + s() * .25); c.beginPath(); c.moveTo(x0, yy); c.bezierCurveTo(x0 + w * .3, yy - u, x0 + w * .6, yy + u, x0 + w, yy); c.stroke() } c.fillStyle = '#1c0d03b0'; c.fillRect(0, y + p - u * .45, W, u * .45); c.fillStyle = '#ffffff1c'; c.fillRect(0, y, W, u * .25) } },
  toldo: (c, W, a, T, u) => { const n = Math.max(8, Math.round(W / (u * 10)) & ~1), w = W / n, h1 = a * .2; c.shadowColor = '#0007'; c.shadowBlur = u * 2; c.shadowOffsetY = u; for (let k = 0; k < n; k++) { c.fillStyle = k % 2 ? '#fff' : '#0b7a3e'; c.beginPath(); c.moveTo(k * w, 0); c.lineTo(k * w + w + .6, 0); c.lineTo(k * w + w + .6, h1); c.arc(k * w + w / 2, h1, w / 2, 0, Math.PI); c.fill() } c.shadowColor = 'transparent'; c.fillStyle = degrade(c, 0, 0, 0, h1 + w / 2, ['#0006', '#0000', '#0002']); c.fillRect(0, 0, W, h1) },
  festa: (c, W, a, T, u) => { const s = sorte(97); for (let k = 0; k < 26; k++) { const x = s() * W, y = s() * a, r = u * (3 + s() * 9), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#ffd97a55'); g.addColorStop(.7, '#ffcf5a22'); g.addColorStop(1, '#ffcf5a00'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() } for (let k = 0; k < 70; k++) { c.save(); c.translate(s() * W, s() * a); c.rotate(s() * 3); c.globalAlpha = .5 + s() * .5; c.fillStyle = ['#ffe9a0', '#e0a92e', '#ffffff', LIMA][k % 4]; const t = u * (.35 + s() * .6); c.fillRect(-t, -t * .35, t * 2, t * .7); c.restore() } },
}
/** topo com luz, enfeite e base em curva */
export async function topo(c, W, a, T, tit, u, o) {
  if (T.cinza) { texto(c, tit.toUpperCase(), W * .05, a * .1, W * .9, a * .74, { cor: '#000', fonte: TIT, peso: 'italic 900', ent: 1.24, max: 1 }); c.fillStyle = '#000'; return c.fillRect(W * .05, a * .94, W * .9, u * .7) }
  const curva = (d) => { c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, a - u * 5 + d); c.quadraticCurveTo(W / 2, a + u * 4 + d, 0, a - u * 5 + d); c.closePath() }
  c.save(); c.shadowColor = '#0005'; c.shadowBlur = u * 3; c.shadowOffsetY = u; c.fillStyle = T.fio; curva(u * 1.1); c.fill(); c.restore()
  c.save(); curva(0); c.clip(); c.fillStyle = degrade(c, 0, 0, W * .25, a, T.g); c.fillRect(0, 0, W, a + u * 4); const ft = o.topo
  if (ft) { cobre(c, ft, 0, 0, W, a + u * 4, ft.aj); const g = c.createRadialGradient(W / 2, a * .5, 0, W / 2, a * .5, W * .6); g.addColorStop(0, T.g[1] + 'c8'); g.addColorStop(1, T.g[1] + '59'); c.fillStyle = g; c.fillRect(0, 0, W, a + u * 4) } else { await ENFEITES[T.f]?.(c, W, a + u * 4, T, u); const g = c.createRadialGradient(W / 2, a * .4, 0, W / 2, a * .4, W * .62); g.addColorStop(0, '#ffffff38'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, W, a + u * 4); c.fillStyle = degrade(c, 0, 0, 0, a, ['#0000', '#0000', '#00000045']); c.fillRect(0, 0, W, a + u * 4) }
  c.restore(); const y0 = T.f === 'toldo' && !ft ? a * .27 : a * .07; letreiro(c, tit, W * .07, y0, W * .86, a * .9 - y0, T)
}
/** título em relevo: lado 3D, contorno, brilho. Com mais de uma palavra, a última sai maior */
export function letreiro(c, tit, x, y, w, a, T) {
  const ps = tit.toUpperCase().split(/\s+/).filter(Boolean), F = (t) => `italic 900 ${t}px ${TIT}`, mede = (s) => { c.font = F(100); return c.measureText(s).width / 100 }, acento = (s) => (/[ÇÃÕÁÉÍÓÚÂÊÔÀ]/.test(s) ? .16 : 0)
  const umaT = Math.min(w / mede(ps.join(' ')), a / (.98 + acento(tit.toUpperCase()))), ls = []
  if (ps.length > 1 && ps.at(-1).length > 2) { const fim = ps.length > 3 ? ps.slice(-2).join(' ') : ps.at(-1), ini = ps.slice(0, ps.length > 3 ? -2 : -1).join(' '), k = .58, t2 = Math.min(w / mede(fim), w / (mede(ini) * k), a / (.8 + k * .86 + acento(fim) + .1)); if (t2 > umaT * 1.02) ls.push([ini, t2 * k], [fim, t2]) }
  if (!ls.length) ls.push([ps.join(' '), umaT])
  const alt = ls.reduce((t, [s, k], n) => t + k * (n ? .82 + acento(s) : .74), 0); c.save(); c.translate(x + w / 2, y + a / 2); c.rotate(-.035); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; let yy = -alt / 2; const pos = ls.map(([s, t], n) => { yy += t * (n ? .82 + acento(s) : .74); return [s, t, yy] }), M = ls.at(-1)[1], tr = (fn) => { for (const [s, t, b] of pos) { c.font = F(t); fn(s, t, b) } }
  c.fillStyle = c.strokeStyle = T.ext; c.shadowColor = '#0006'; c.shadowBlur = M * .12; c.shadowOffsetY = M * .07; tr((s, t, b) => { c.lineWidth = M * .13; c.strokeText(s, M * .03, b + M * .07) }); c.shadowColor = 'transparent'
  for (let k = 7; k >= 0; k--) tr((s, t, b) => { c.lineWidth = M * .12; c.strokeText(s, M * .004 * k, b + M * .01 * k) })
  tr((s, t, b) => { c.fillStyle = degrade(c, 0, b - t * .74, 0, b, [T.tit[0], T.tit[0], T.tit[1]]); c.fillText(s, 0, b) }); c.restore()
}
export async function rodape(c, W, H, pH, T, u, txt) {
  const y = H - pH; if (T.peF) { c.fillStyle = T.peF; c.fillRect(0, y, W, pH); c.fillStyle = T.fio; c.fillRect(0, y, W, u * .6) } else { c.fillStyle = '#000'; c.fillRect(W * .05, y, W * .9, u * .4) }
  const a = pH * .72, lw = await marca(c, u * 5, y + u * .3 + (pH - a) / 2, a, T.pe, T.cinza); const at = pH * Math.min(.84, .36 * Math.ceil(txt.length / 28)); if (txt) texto(c, txt, u * 5 + lw + u * 4, y + u * .3 + (pH - at) / 2, W - lw - u * 14, at, { max: 3, cor: T.pe, al: 'right', fonte: 'Inter', peso: '600', ent: 1.28 })
}
export function palco(c, W, H, T, x, y) { if (!T.palco) { c.fillStyle = '#fff'; return c.fillRect(0, 0, W, H) } const g = c.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * .72); g.addColorStop(0, T.palco[0]); g.addColorStop(.35, T.palco[0]); g.addColorStop(1, T.palco[1]); c.fillStyle = g; c.fillRect(0, 0, W, H) }
/** foto recortada: grande, com sombra no chão. Foto inteira: moldura de cantos redondos, preenchendo a área */
export function poeFoto(c, f, T, x, y, w, a, u, r = u * 3) {
  const i = T.cinza ? cinza(f) : f, q = f.aj ?? {}
  if (!f.recorte) { c.save(); c.shadowColor = '#0004'; c.shadowBlur = u * 2; c.shadowOffsetY = u * .6; c.fillStyle = '#fff'; caixa(c, x, y, w, a, r); c.fill(); c.shadowColor = 'transparent'; c.clip(); cobre(c, i, x, y, w, a, q); c.restore(); return }
  const e = Math.min(w / i.width, a / i.height) * (q.z ?? 1), fw = i.width * e, fa = i.height * e, fx = x + (w - fw) / 2 + (q.x ?? 0) * w * .35, fy = y + (a - fa) / 2 + (q.y ?? 0) * a * .35
  if (!T.cinza) { c.save(); c.translate(fx + fw / 2, fy + fa * .97); c.scale(1, .13); const g = c.createRadialGradient(0, 0, 0, 0, 0, fw * .5); g.addColorStop(0, '#00000070'); g.addColorStop(.6, '#0000002b'); g.addColorStop(1, '#00000000'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, fw * .5, 0, 7); c.fill(); c.restore() }
  c.drawImage(i, fx, fy, fw, fa)
}
/** R$ pequeno, reais enormes, centavos em cima e a unidade embaixo deles */
function numeros(c, cent, un, x, y, w, a, cor, corC = cor) {
  const r = String(Math.floor(cent / 100)).replace(/\B(?=(\d{3})+$)/g, '.'), ct = ',' + String(cent % 100).padStart(2, '0'), mede = (t) => { const m = (k, s) => { c.font = `400 ${t * k}px Anton`; return c.measureText(s).width }; const a1 = m(.28, 'R$'), a2 = m(1, r), a3 = Math.max(m(.52, ct), m(.25, un)); return { a1, a2, a3, tot: a1 + a2 + a3 + t * .1 } }
  let t = a * 1.13; const m0 = mede(t); if (m0.tot > w) t *= w / m0.tot; const m = mede(t), alt = t * .86; let xx = x + (w - m.tot) / 2; const cima = y + (a - alt) / 2, base = cima + alt
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const p = (k, s, px, py, k2) => { c.font = `400 ${t * k}px Anton`; c.fillStyle = k2; c.fillText(s, px, py) }
  p(.28, 'R$', xx, cima + t * .25, corC); xx += m.a1 + t * .05; p(1, r, xx, base, cor); xx += m.a2 + t * .03; p(.52, ct, xx, cima + t * .45, corC); p(.25, un, xx + t * .05, base - t * .02, corC); return m.tot
}
/** etiqueta de preço com volume: lado, degradê, brilho e filete */
export function etiqueta(c, i, T, x, y, w, a, u) {
  const r = Math.min(a * .16, u * 5), d = T.p ? Math.min(a * .05, u * 1.4) : 0, lado = i.deCent && w > a * 2.1, de = i.deCent && !lado ? a * .2 : 0
  if (T.p) { const al = a - d; c.save(); c.shadowColor = '#0006'; c.shadowBlur = u * 2.6; c.shadowOffsetY = u * 1; c.fillStyle = mist(T.p[1], '#000000', .38); caixa(c, x, y + d, w, al, r); c.fill(); c.restore(); c.fillStyle = degrade(c, x, y, x, y + al, T.p); caixa(c, x, y, w, al, r); c.fill(); c.save(); c.clip(); c.fillStyle = luz(T.p[0]) > .55 ? '#ffffff4d' : '#ffffff1a'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + al * .3); c.quadraticCurveTo(x + w / 2, y + al * .5, x, y + al * .42); c.fill(); c.restore(); c.strokeStyle = '#ffffff55'; c.lineWidth = u * .35; caixa(c, x + u * .9, y + u * .9, w - u * 1.8, al - u * 1.8, r * .8); c.stroke() } else { c.strokeStyle = '#000'; c.lineWidth = u * .9; caixa(c, x, y, w, a, r); c.stroke() }
  const al = a - d; if (de) { const s = `De ${R(i.deCent).replace(/\u00a0/g, ' ')}`, t = de * .62; c.font = `700 ${t}px Inter`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const ws = c.measureText(s).width, wp = c.measureText('por').width, e = Math.min(1, (w * .88) / (ws + wp + t * 1.2)), t2 = t * e; c.font = `700 ${t2}px Inter`; const xs = x + w * .06, yb = y + al * .06 + t; c.fillStyle = T.pt; c.globalAlpha = .88; c.fillText(s, xs, yb); c.fillText('por', xs + ws * e + t2 * .45, yb); c.globalAlpha = 1; c.strokeStyle = T.pc; c.lineWidth = t2 * .11; c.beginPath(); c.moveTo(xs + c.measureText('De ').width - t2 * .08, yb - t2 * .2); c.lineTo(xs + ws * e + t2 * .1, yb - t2 * .48); c.stroke() }
  if (lado) {
    const lw = w * .25, lx = x + w * .045, s = R(i.deCent).replace(/\u00a0/g, ' '); texto(c, 'De', lx, y + al * .14, lw, al * .17, { cor: T.pt, al: 'left', fonte: 'Inter', peso: '700' }); const v = texto(c, s, lx, y + al * .32, lw, al * .25, { cor: T.pt, al: 'left', v: 'topo' }); c.strokeStyle = T.pc === T.pt ? '#d0121b' : T.pc; c.lineWidth = v.t * .1; c.font = `400 ${v.t}px Anton`; const ws = c.measureText(s).width; c.beginPath(); c.moveTo(lx - v.t * .06, y + al * .32 + v.t * .78); c.lineTo(lx + ws + v.t * .06, y + al * .32 + v.t * .42); c.stroke(); texto(c, 'por apenas', lx, y + al * .64, lw, al * .2, { cor: T.pt, al: 'left', fonte: 'Inter', peso: '700', v: 'topo' })
    return numeros(c, i.cent, i.un, x + w * .31, y + al * .07, w * .65, al * .86, T.pt, T.pc)
  }
  numeros(c, i.cent, i.un, x + w * .05, y + de + al * .07, w * .9, al - de - al * .14, T.pt, T.pc)
}
const pct = (i) => Math.round((1 - i.cent / i.deCent) * 100)
/** selo de desconto em estrela */
export function selo(c, i, T, x, y, r) {
  if (!i.deCent || pct(i) < 1) return; const n = 18, es = (k) => { c.beginPath(); for (let j = 0; j < n * 2; j++) { const g = j * Math.PI / n, q = k * (j % 2 ? .87 : 1); c[j ? 'lineTo' : 'moveTo'](x + Math.cos(g) * q, y + Math.sin(g) * q) } c.closePath() }, am = !T.cinza && T.p && rgb(T.p[0])[0] > 200 && luz(T.p[0]) < .6
  c.save(); c.shadowColor = '#0006'; c.shadowBlur = r * .2; c.shadowOffsetY = r * .07; c.fillStyle = '#fff'; es(r * 1.07); c.fill(); c.restore(); c.fillStyle = T.cinza ? '#000' : am ? degrade(c, x, y - r, x, y + r, ['#ffe65c', '#ffbe00']) : degrade(c, x, y - r, x, y + r, ['#f0382c', '#b70d0d']); es(r * .98); c.fill()
  const k = am ? '#3d0306' : '#fff'; c.save(); c.translate(x, y); c.rotate(-.14); texto(c, `-${pct(i)}%`, -r * .74, -r * .52, r * 1.48, r * .82, { cor: k }); texto(c, 'DESCONTO', -r * .6, r * .27, r * 1.2, r * .24, { cor: k, fonte: 'Inter', peso: '700', ent: 1.1 }); c.restore()
}
/** um produto por cartaz */
export async function cartaz(c, W, H, i, o) {
  const T = temaDe(o), deit = W > H, u = Math.min(W, H * (deit ? 1 : .72)) / 100, M = u * 5, f = i.foto, tH = H * (deit ? .27 : f ? .2 : .24), pH = H * (deit ? .13 : .088), y0 = tH + u * (T.cinza ? 2 : 1.5), y1 = H - pH - u * 2.6, aU = y1 - y0
  const nomeia = (x, y, w, a, max, al = 'center') => { const fr = i.frase ? a * .28 : 0; texto(c, i.nome.toUpperCase(), x, y, w, a - fr, { max, cor: T.nomeP, al }); if (fr) texto(c, i.frase, x, y + a - fr, w, fr * .94, { max: 2, cor: T.nomeP, al, fonte: 'Inter', peso: '600', ent: 1.22 }) }
  palco(c, W, H, T, deit && f ? W * .24 : W / 2, f ? y0 + aU * .28 : H * .5)
  if (deit) {
    const xa = f ? W * .47 : M, w = W - xa - M, na = aU * (i.frase ? .42 : .34); if (f && f.recorte) poeFoto(c, f, T, M * .4, y0 - u * 2, W * .46 - M * .4, aU + u * 3, u)
    await topo(c, W, tH, T, i.titulo, u, o); if (f && !f.recorte) poeFoto(c, f, T, M, y0 + u * 2, W * .47 - M * 1.7, aU - u * 2, u)
    nomeia(xa, y0 + u * 2, w, na, 2); etiqueta(c, i, T, xa, y0 + na + u * 4, w, aU - na - u * 4, u); if (f) selo(c, i, T, M + u * 9, y1 - u * 8, u * 10.5); else selo(c, i, T, W - M - u * 8, y0 + u * 8, u * 10)
  } else {
    await topo(c, W, tH, T, i.titulo, u, o); const pa = aU * (f ? .34 : .5), na = f ? aU * (i.frase ? .17 : .125) : aU - pa - u * 3, fa = aU - pa - na - u * 3
    if (f) poeFoto(c, f, T, f.recorte ? W * .05 : M, y0 + u * (f.recorte ? 1 : 2.5), f.recorte ? W * .9 : W - 2 * M, fa - u * 2, u)
    nomeia(M, y1 - pa - na - u * 2, W - 2 * M, na, f ? 2 : 3); etiqueta(c, i, T, M, y1 - pa, W - 2 * M, pa, u); if (f) selo(c, i, T, W - M - u * 9.5, y0 + fa - u * 10, u * 11.5); else selo(c, i, T, W - M - u * 7, y1 - pa + u * 1, u * 10.5)
  }
  await rodape(c, W, H, pH, T, u, [i.valida, o.limite && `Limite de ${o.limite} por cliente.`, f?.ilustrativa && 'Imagem ilustrativa.'].filter(Boolean).join(' '))
  if (T.cinza) { c.strokeStyle = '#000'; c.lineWidth = u * .6; c.strokeRect(u * .5, u * .5, W - u, H - u) }
}
/** vários produtos numa arte só */
export async function encarte(c, W, H, is, o) {
  const T = temaDe(o), u = Math.min(W, H * .8) / 100, st = H / W > 1.6, tH = H * (st ? .17 : .22), pH = H * .088, y0 = tH + u * 2.5, y1 = H - pH - u * 2, w0 = W - u * 8, a0 = y1 - y0, n = is.length
  palco(c, W, H, T, W / 2, H / 2); await topo(c, W, tH, T, o.tituloE, u, o)
  let melhor = [1, 1e9]; for (let k = 1; k <= Math.min(n, 4); k++) { const r = (w0 / k) / (a0 / Math.ceil(n / k)), v = Math.abs(Math.log(r / .9)) + (n % k ? .6 * (k - n % k) / k + .1 : 0); if (v < melhor[1]) melhor = [k, v] }
  const k = melhor[0], li = Math.ceil(n / k), g = u * 2, cw = (w0 - g * (k - 1)) / k, ca = (a0 - g * (li - 1)) / li
  for (const [j, i] of is.entries()) {
    const l = Math.floor(j / k), nl = l === li - 1 ? n - k * (li - 1) : k, x = (W - (nl * cw + (nl - 1) * g)) / 2 + (j % k) * (cw + g), y = y0 + l * (ca + g), dt = cw > ca * 1.2, m = Math.min(cw, ca), p = m * .055, f = i.foto, uu = m / 62
    c.save(); if (!T.cinza) { c.shadowColor = '#0003'; c.shadowBlur = u * 1.6; c.shadowOffsetY = u * .5 } c.fillStyle = '#fff'; caixa(c, x, y, cw, ca, m * .07); c.fill(); c.restore(); if (T.cinza) { c.strokeStyle = '#000'; c.lineWidth = u * .3; c.stroke() }
    const cx = x + cw * .42, Z = !f ? { n: [x + p, y + p, cw - 2 * p, ca * (dt ? .36 : .42) - p], p: [x + p, y + ca * (dt ? .42 : .47), cw - 2 * p, ca * (dt ? .58 : .53) - p] } : dt ? { a: [x + p, y + p, cw * .4 - p, ca - 2 * p], n: [cx, y + p, cw * .58 - p, ca * .34], p: [cx, y + ca * .44, cw * .58 - p, ca * .56 - p] } : { a: [x + p, y + p, cw - 2 * p, ca * .5 - p], n: [x + p, y + ca * .515, cw - 2 * p, ca * .145], p: [x + p, y + ca * .68, cw - 2 * p, ca * .32 - p] }
    if (f) poeFoto(c, f, T, ...Z.a, uu, m * .045); texto(c, i.nome.toUpperCase(), ...Z.n, { max: f ? 2 : 3, cor: T.cinza ? '#000' : '#14261b' }); etiqueta(c, i, luz(T.p?.[0] ?? '#000000') > .9 ? { ...T, p: ['#e01b24', '#a8070f'], pt: '#fff', pc: '#ffe15a' } : T, ...Z.p, uu)
  }
  await rodape(c, W, H, pH, T, u, [o.validaE, o.limite && `Limite de ${o.limite} por cliente.`, is.some((i) => i.foto?.ilustrativa) && 'Imagens ilustrativas.'].filter(Boolean).join(' '))
}
/** recado da loja, sem preço */
export async function recado(c, W, H, o) {
  const T = temaDe(o), deit = W > H, u = Math.min(W, H * (deit ? 1 : .72)) / 100, tH = H * .27, pH = H * (deit ? .14 : .095), m = deit ? null : await img('/icones/mascote.webp'); palco(c, W, H, T, W / 2, H * .55); await topo(c, W, tH, T, o.avisoT || 'Aviso', u, o)
  const a0 = H - pH - tH - u * 9, am = m ? a0 * .36 : 0; if (m) contem(c, T.cinza ? cinza(m) : m, W * .2, tH + u * 5, W * .6, am); texto(c, o.avisoP || 'Escreva o recado', W * .07, tH + u * 5 + am, W * .86, a0 - am, { max: 7, cor: T.nomeP }); await rodape(c, W, H, pH, T, u, '')
}

// ------------------------------------------------------------------ formatos
/** folha: retrato ou paisagem · n: quantos por folha [colunas, linhas] · junta: folhas coladas [colunas, linhas] */
export const FOLHAS = {
  a4: { t: 'A4, folha inteira', f: 'p', n: [1, 1] }, a4d: { t: 'A4 deitado', f: 'l', n: [1, 1] }, a5: { t: 'A5, 2 por folha', f: 'p', n: [1, 2] }, a6: { t: 'A6, 4 por folha', f: 'p', n: [2, 2] }, a7: { t: 'A7, 8 por folha', f: 'p', n: [2, 4] },
  a3: { t: 'A3, cola 2 folhas', f: 'l', n: [1, 1], junta: [1, 2] }, a2: { t: 'A2, cola 4 folhas', f: 'p', n: [1, 1], junta: [2, 2] }, a1: { t: 'A1, cola 8 folhas', f: 'l', n: [1, 1], junta: [2, 4] },
}
export const POSTS = { feed: { t: 'Instagram quadrado', px: [1080, 1080], max: 9 }, feed45: { t: 'Instagram 4 por 5', px: [1080, 1350], max: 9 }, story: { t: 'Story e Status', px: [1080, 1920], max: 10 }, a4: { t: 'A4 para imprimir', px: [1386, 1995], max: 12 } }
const TITULOS = ['Oferta', 'Promoção', 'Fresquinho', 'Chegou hoje', 'Da estação', 'Aproveite hoje', 'Oferta do dia']
const MM = 7, BORDA = 6, util = (f) => (f === 'p' ? [210 - 2 * BORDA, 297 - 2 * BORDA] : [297 - 2 * BORDA, 210 - 2 * BORDA])
const tira = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const lotes = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n))

// ------------------------------------------------------------------ página
const KS = 'mega.cartazes', FICA = ['tipo', 'ids', 'tema', 'cor', 'textos', 'folha', 'post', 'titulo', 'outro', 'ate', 'limite', 'avisoT', 'avisoP', 'vformato', 'vanima', 'vmusica', 'falas']
const S = { vformato: 'story', vanima: 'impacto', vmusica: 'animada', falas: {}, topo: null, tipo: 'cartaz', ids: null, tema: 'claro', cor: '', textos: {}, folha: 'a4', post: 'feed', titulo: '', outro: '', ate: '', limite: '', avisoT: 'Aviso', avisoP: '', ver: 0, fotos: {}, promo: null }
{ const g = guardaJson(guardaSegura, KS, null); if (g?.dia === hoje()) for (const k of FICA) if (g[k] !== undefined) S[k] = g[k]; if (!TEMAS[S.tema]) S.tema = 'claro' }
const lembra = () => { try { guardaSegura.setItem(KS, JSON.stringify({ dia: hoje(), ...Object.fromEntries(FICA.map((k) => [k, S[k]])) })) } catch { /* sem espaço: segue sem guardar */ } }
/** x: { c, poe, raiz } */
export async function cartazes(x, arg) {
  const t = hoje(), [ps, prs] = await Promise.all([x.c('estoque', { hoje: t }), x.c('promocoes', { hoje: t })]), ativos = ps.filter((p) => p.ativo), vale = {}
  for (const y of prs.filter((y) => y.hojeVale)) for (const i of y.itens) if (!vale[i.produtoId] || i.precoCent < vale[i.produtoId].cent) vale[i.produtoId] = { cent: i.precoCent, de: t, ate: y.ate }
  const marcada = arg && prs.find((y) => y.id === arg && y.estado !== 'fim'); if (marcada && S.promo !== arg) { S.ids = marcada.itens.map((i) => i.produtoId); S.tipo = S.tipo === 'aviso' ? 'cartaz' : S.tipo; S.ver = 0; S.ate = '' } S.promo = marcada ? arg : null
  if (marcada) for (const i of marcada.itens) vale[i.produtoId] = { cent: i.precoCent, de: marcada.de > t ? marcada.de : t, ate: marcada.ate }
  S.ids = (S.ids ?? Object.keys(vale)).filter((id) => ativos.some((p) => p.id === id)); const acha = (id) => ativos.find((p) => p.id === id), dma = (d) => d.split('-').reverse().join('/')
  const item = (id) => {
    const p = acha(id), v = vale[id] && vale[id].cent < p.precoCent ? vale[id] : null, m = p.unidade === 'un' && /^(.*?)\s*\((maço|bandeja|pacote|caixa|dúzia)\)$/i.exec(p.nome), ate = S.ate && (!v || S.ate <= v.ate) ? S.ate : v?.ate, fut = v && v.de > t
    return { id, nome: S.textos[id]?.nome || (m ? m[1] : p.nome), frase: S.textos[id]?.frase, un: m ? m[2].toLowerCase() : p.unidade, cent: v?.cent ?? p.precoCent, deCent: v ? p.precoCent : null, foto: S.fotos[id], ate, de: v?.de, titulo: S.titulo === 'outro' ? S.outro || 'Oferta' : S.titulo || TEMAS[S.tema].auto || (v ? 'Oferta' : 'Fresquinho'), valida: !ate ? '' : fut && v.de !== ate ? `Válido de ${dma(v.de)} a ${dma(ate)} ou enquanto durar o estoque.` : fut || ate === t ? `Válido somente em ${dma(ate)} ou enquanto durar o estoque.` : `Válido até ${dma(ate)} ou enquanto durar o estoque.` }
  }
  /** cada arte sabe se desenhar em qualquer tamanho */
  let tk = null; const doVideo = () => S.ids.slice(0, MAX).map(item)
  const artes = () => {
    if (S.tipo === 'video') return S.ids.length ? [{ nome: 'vídeo' }] : []
    if (S.tipo === 'aviso') return [{ nome: 'aviso', des: (c, w, a) => recado(c, w, a, S) }]; const is = S.ids.map(item)
    if (S.tipo === 'cartaz') return is.map((i) => ({ nome: tira(i.nome).replace(/[^a-z0-9]+/g, '-'), des: (c, w, a) => cartaz(c, w, a, i, S) }))
    const ds = is.filter((i) => i.ate).sort((a, b) => (a.ate < b.ate ? -1 : 1))[0], tit = S.titulo === 'outro' ? S.outro || 'Ofertas' : S.titulo || TEMAS[S.tema].auto || (is.some((i) => i.deCent) ? 'Ofertas' : 'Fresquinhos'); return lotes(is, POSTS[S.post].max).map((l, n) => ({ nome: 'encarte-' + (n + 1), des: (c, w, a) => encarte(c, w, a, l, { ...S, tituloE: tit, validaE: ds?.valida ?? '' }) }))
  }
  const medida = () => { if (S.tipo === 'encarte') return POSTS[S.post].px; const F = FOLHAS[S.folha], [w, a] = util(F.f), j = F.junta ?? [1, 1]; return [w / F.n[0] * j[0] * MM, a / F.n[1] * j[1] * MM] }
  const folhas = (n) => { const F = FOLHAS[S.folha]; return S.tipo === 'encarte' ? n : F.junta ? n * F.junta[0] * F.junta[1] : Math.ceil(n / (F.n[0] * F.n[1])) }

  const rad = (n, v, tx, on) => h`<label><input type="radio" name="${n}" value="${v}" ${on ? h`checked` : ''}><span>${tx}</span></label>`, sel = (r, n, ops, at) => h`<label class="campo">${r}<select name="${n}">${ops.map(([v, tx]) => h`<option value="${v}" ${v === at ? h`selected` : ''}>${tx}</option>`)}</select></label>`
  const desenha = () => x.poe(h`<div class="cab"><h1>Cartazes</h1></div><div class="abas">${[['cartaz', 'Cartaz'], ['encarte', 'Encarte'], ['video', 'Vídeo'], ['aviso', 'Aviso']].map(([k, n]) => h`<button data-a="tipo" data-t="${k}" aria-pressed="${String(S.tipo === k)}">${n}</button>`)}</div>
    <div class="ctz"><section class="c pilha"><div class="ctz-v" data-v></div><div class="ctz-n" data-n></div><div class="ctz-f" data-pf></div></section><form class="pilha" data-o><section class="c pilha"><h2>Tema</h2><div class="temas" role="group" aria-label="Tema">${Object.entries(TEMAS).map(([k, y]) => h`<button type="button" data-a="tema" data-t="${k}" aria-pressed="${S.tema === k}"><canvas data-mini="${k}" width="168" height="238" aria-hidden="true"></canvas><span>${y.nome}</span></button>`)}</div><button type="button" class="b s m" data-a="topo">${ic('imagem')}${S.topo ? 'Trocar a foto do topo' : 'Pôr foto no topo'}</button><fieldset class="cores"><legend>Cor</legend>${CORES.map(([v, n]) => h`<label title="${n}"><input type="radio" name="cor" value="${v}" aria-label="${n}" ${S.cor === v ? h`checked` : ''}><span style="${v ? `background:${v}` : ''}">${v ? '' : 'Tema'}</span></label>`)}<label class="livre" title="Outra cor"><input type="color" name="corLivre" value="${S.cor || '#0b5a34'}" aria-label="Outra cor"></label></fieldset></section>
    ${S.tipo === 'aviso' ? h`<section class="c pilha"><label class="campo">Título<input name="avisoT" value="${S.avisoT}" maxlength="24" autocomplete="off"></label><label class="campo">Recado<input name="avisoP" value="${S.avisoP}" maxlength="140" placeholder="Domingo abrimos das 7h às 13h" autocomplete="off"></label></section>`
    : h`<section class="c pilha"><div class="dt"><h2>Produtos</h2><span class="mu pq" data-qt></span></div><div class="bus2"><input class="in" data-q placeholder="Produto: nome ou código" autocomplete="off" enterkeyhint="done" aria-label="Produto"><div class="acha" data-sug></div></div><div class="lin f"><button type="button" class="b s m" data-a="colar">Colar lista</button>${Object.keys(vale).length ? h`<button type="button" class="b s m" data-a="promos">Em promoção</button>` : ''}<button type="button" class="b s m" data-a="limpa">Limpar</button></div><div class="plis" data-ls></div></section>`}
    <section class="c pilha">${S.tipo === 'video' ? h`${sel('Tamanho', 'vformato', Object.entries(VIDEOS).map(([k, y]) => [k, y.t]), S.vformato)}<fieldset class="opc g3"><legend>Animação</legend>${Object.entries(ANIMA).map(([k, n]) => rad('vanima', k, n, S.vanima === k))}</fieldset>${sel('Música', 'vmusica', Object.entries(MUSICAS), S.vmusica)}<button type="button" class="b s" data-a="narra">${ic('mic')}<span data-nv></span></button>` : S.tipo === 'encarte' ? sel('Tamanho', 'post', Object.entries(POSTS).map(([k, y]) => [k, y.t]), S.post) : sel('Tamanho', 'folha', Object.entries(FOLHAS).map(([k, y]) => [k, y.t]), S.folha)}
    ${S.tipo === 'aviso' ? '' : h`${sel('Título', 'titulo', [['', 'Automático'], ...TITULOS.map((y) => [y, y]), ['outro', 'Escrever outro']], S.titulo)}<label class="campo" data-ou ${S.titulo === 'outro' ? '' : h`hidden`}>Seu título<input name="outro" value="${S.outro}" maxlength="24" autocomplete="off"></label><div class="g2"><label class="campo">Válido até<input name="ate" type="date" min="${t}" value="${S.ate}"><small>Vazio: usa a data da promoção</small></label><label class="campo">Limite por cliente<input name="limite" value="${S.limite}" maxlength="20" placeholder="5 kg" autocomplete="off"><small>Opcional</small></label></div>`}<p class="mu pq">O preço vem do caixa. Para baixar, crie uma <a href="#promocoes">promoção</a>.</p></section></form></div>
    <div class="fixo"><span class="sep mu pq" data-rs></span>${S.tipo === 'video' ? h`<button class="b s" data-a="toca"></button><button class="b" data-a="filma">Criar vídeo</button>` : h`<button class="b s" data-a="manda">${ic('envia')}Enviar</button><button class="b" data-a="imprime">Imprimir</button>`}</div>`, ac)
  let vez = 0, vezM = 0, capa
  /** miniaturas: cada tema já com o produto e a cor escolhidos */
  const minis = async () => { capa = S.ids[0]; const eu = ++vezM, r = x.raiz(); await prepara(); const ex = S.ids[0] ? item(S.ids[0]) : { nome: 'Tomate', un: 'kg', cent: 499, deCent: 699, titulo: 'Oferta', valida: '' }; for (const cv of $$('[data-mini]', r)) { if (eu !== vezM || !cv.isConnected) return; const k = cv.dataset.mini, c = cv.getContext('2d'); c.clearRect(0, 0, 168, 238); await cartaz(c, 168, 238, { ...ex, valida: '', titulo: S.titulo === 'outro' ? ex.titulo : S.titulo || TEMAS[k].auto || (ex.deCent ? 'Oferta' : 'Fresquinho') }, { tema: k, cor: S.cor, limite: '', topo: S.topo }); await new Promise((ok) => setTimeout(ok)) } }
  const atualiza = async () => {
    if (S.tipo !== 'video') { tk?.fecha(); tk = null } lembra(); if (capa !== S.ids[0]) minis()
    const r = x.raiz(), eu = ++vez, as = artes(), n = as.length; S.ver = Math.max(0, Math.min(S.ver, n - 1))
    if ($('[data-ls]', r)) { $('[data-qt]', r).textContent = n ? `${S.ids.length} ${S.ids.length === 1 ? 'escolhido' : 'escolhidos'}` : ''; pinta($('[data-ls]', r), S.ids.map((id) => { const p = acha(id), i = item(id); return h`<div class="pli foto">${arte(p.nome)}<span><b>${p.nome}</b><small>${i.deCent ? h`<s>${R(i.deCent)}</s> por <b class="pro">${R(i.cent)}</b>` : R(i.cent)}/${i.un}</small></span><div class="pb"><button type="button" class="b s m" data-a="edita" data-id="${id}">Texto</button><button type="button" class="b s m" data-a="foto" data-id="${id}">Foto</button><button type="button" class="x" data-a="tira" data-id="${id}" aria-label="Tirar ${p.nome}">${ic('fecha')}</button></div></div>` })) }
    $('[data-rs]', r).textContent = !n || S.tipo === 'video' ? '' : S.tipo === 'encarte' ? `${n} ${n === 1 ? 'encarte' : 'encartes'}` : `${n} ${n === 1 ? 'cartaz' : 'cartazes'} · ${folhas(n)} ${folhas(n) === 1 ? 'folha' : 'folhas'}`
    for (const b of $$('.fixo button', r)) b.disabled = !n; pinta($('[data-n]', r), n > 1 ? h`<button type="button" class="b s m" data-a="ant" aria-label="Anterior" ${S.ver ? '' : h`disabled`}>${ic('volta')}</button><span class="mu">${S.ver + 1} de ${n}</span><button type="button" class="b s m" data-a="prox" aria-label="Próximo" ${S.ver < n - 1 ? '' : h`disabled`}>${ic('seta')}</button>` : '')
    pintaFoto(r); const v = $('[data-v]', r); if (!n) return pinta(v, h`<div class="vazio">Escolha um produto para ver o cartaz aqui.</div>`)
    if (S.tipo === 'video') {
      const is = doVideo(), l = roteiro(is, S), ok = l.filter((y) => vozes.has(y.ch)).length; $('[data-nv]', r).textContent = ok ? `Narração: ${ok} de ${l.length} gravadas` : 'Gravar narração'
      let cv = $('canvas', v); if (!cv || !tk) { cv = tela(...VIDEOS[S.vformato].px); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Prévia do vídeo'); v.replaceChildren(cv) } tk?.fecha(); tk = tocador(cv, S, is, (on) => { const b = $('[data-a=toca]', r); if (b) pinta(b, on ? h`${ic('pausa')}Parar` : h`${ic('toca')}Assistir`) }); pinta($('[data-a=toca]', r), h`${ic('toca')}Assistir`)
      const s = await tk.renova(); if (eu === vez) $('[data-rs]', r).textContent = `${Math.round(s)} seg${S.ids.length > MAX ? ` · só os ${MAX} primeiros` : ''}`; return
    }
    await prepara(); const [w, a] = medida(), e = 900 / Math.max(w, a), cv = tela(w * e, a * e); await as[S.ver].des(cv.getContext('2d'), cv.width, cv.height); if (eu !== vez || !v.isConnected) return
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Prévia de ' + as[S.ver].nome.replace(/-/g, ' ')); v.replaceChildren(cv)
  }
  /** embaixo da prévia: a foto do produto que está na tela, com tamanho e posição */
  let dela; const pintaFoto = (r) => {
    const v = $('[data-pf]', r), id = S.tipo === 'cartaz' ? S.ids[S.ver] : null, f = S.fotos[id], ch = id && id + (f ? f.recorte ? 'r' : 'f' : ''); if (ch === dela && v.firstChild) return; dela = ch; if (!id) return pinta(v, ''); const q = f?.aj ?? {}, reg = (n, t, a, b, val) => h`<label class="reg"><span>${t}</span><input type="range" name="${n}" min="${a}" max="${b}" value="${val}"></label>`
    pinta(v, f ? h`<div class="reg-g">${reg('z', 'Tamanho', f.recorte ? 50 : 100, f.recorte ? 160 : 300, Math.round((q.z ?? 1) * 100))}${reg('x', 'Lado', -100, 100, Math.round((q.x ?? 0) * 100))}${reg('y', 'Altura', -100, 100, Math.round((q.y ?? 0) * 100))}</div><button type="button" class="b s" data-a="foto" data-id="${id}">${ic('camera')}Trocar a foto</button>` : h`<button type="button" class="b" data-a="foto" data-id="${id}">${ic('camera')}Pôr a foto</button>`)
    let esp; v.oninput = (e) => { const f = S.fotos[id]; if (!f) return; f.aj = { ...f.aj, [e.target.name]: Number(e.target.value) / 100 }; atualiza(); clearTimeout(esp); esp = setTimeout(() => guarda(id, f).catch(() => {}), 500) }
  }
  let filmando = false
  const jpeg = (cv) => cv.toDataURL('image/jpeg', .93)
  const ac = {
    tema: ({ t: k }) => { S.tema = k; for (const y of $$('[data-a=tema]', x.raiz())) y.setAttribute('aria-pressed', y.dataset.t === k); atualiza() },
    tipo: ({ t: k }) => { S.tipo = k; S.ver = 0; monta() }, ant: () => { S.ver--; atualiza() }, prox: () => { S.ver++; atualiza() },
    tira: ({ id }) => { S.ids = S.ids.filter((y) => y !== id); atualiza() }, limpa: () => { S.ids = []; atualiza() }, promos: () => { S.ids = [...new Set([...S.ids, ...Object.keys(vale)])]; atualiza() },
    topo: () => janelaFoto({ api: x.api, id: TOPO, nome: 'topo do cartaz', topo: true, atual: S.topo, pronto: (cv) => { S.topo = cv; $('[data-a=topo]', x.raiz()).lastChild.textContent = cv ? 'Trocar a foto do topo' : 'Pôr foto no topo'; atualiza(); minis() } }),
    foto: ({ id }) => janelaFoto({ api: x.api, id, nome: acha(id).nome, atual: S.fotos[id], pronto: (cv) => { if (cv) S.fotos[id] = cv; else delete S.fotos[id]; if (S.tipo === 'cartaz') S.ver = S.ids.indexOf(id); dela = null; atualiza(); minis() } }),
    edita: ({ id }) => { const i = item(id); janela('Texto do cartaz', h`<label class="campo">Nome no cartaz<input name="nome" value="${i.nome}" maxlength="60" autocomplete="off"></label><label class="campo">Frase (opcional)<input name="frase" value="${i.frase ?? ''}" maxlength="60" placeholder="Madura, ótima para vitamina" autocomplete="off"></label><p class="mu pq">O preço não muda aqui: é sempre o do caixa.</p><div class="lin f"><button class="b">Salvar</button></div>`, { rasc: false, aoEnviar: (f) => { S.textos[id] = { nome: f.nome.trim(), frase: f.frase.trim() }; if (S.tipo === 'cartaz') S.ver = S.ids.indexOf(id); atualiza() } }) },
    colar: () => janela('Colar lista', h`<label class="campo">Um produto por linha<textarea name="l" rows="8" placeholder="Banana prata 5,99&#10;Tomate 4,99&#10;Alface" autofocus></textarea><small>Com ou sem preço. O cartaz sai sempre com o preço do caixa.</small></label><div class="lin f"><button class="b">Usar esta lista</button></div>`, { rasc: false, aoEnviar: (f) => {
      const fora = [], dif = []; let pos = 0
      for (const l of f.l.split('\n').map((y) => y.trim()).filter(Boolean)) {
        const m = /(?:r\$\s*)?(\d{1,4}[.,]\d{2})\s*(?:\/?\s*\w+)?\s*$/i.exec(l), nome = tira((m ? l.slice(0, m.index) : l).replace(/\b(kg|un|unid|quilo|cada)\b\.?/gi, ' ').replace(/[-–:•*]/g, ' ')).trim(), pal = nome.split(/\s+/).filter((y) => y.length > 1); if (!pal.length) continue
        const p = ativos.map((y) => { const pn = tira(y.nome).split(/[^a-z0-9]+/).filter((z) => z.length > 1), ig = pal.filter((z) => pn.includes(z) || pn.includes(z.replace(/s$/, ''))).length; return { y, n: ig / pal.length + ig / pn.length / 10, ok: ig && (ig === pal.length || ig >= pn.length) } }).filter((y) => y.ok).sort((a, b) => b.n - a.n)[0]?.y
        if (!p) { fora.push(l); continue } if (!S.ids.includes(p.id)) S.ids.push(p.id); pos++; const v = m && lerDinheiro(m[1]); if (v && v !== item(p.id).cent) dif.push(`${p.nome}: na lista ${R(v)}, no caixa ${R(item(p.id).cent)}`)
      }
      if (!pos) throw new Error('Nenhum produto desta lista está no cadastro.'); atualiza()
      if (fora.length || dif.length) setTimeout(() => janela('Confira a lista', h`${dif.length ? h`<div class="c pilha"><b>Preço diferente do caixa</b>${dif.map((y) => h`<p class="pq">${y}</p>`)}<p class="mu pq">O cartaz sai com o preço do caixa. Mude em Produtos ou crie uma promoção.</p></div>` : ''}${fora.length ? h`<div class="c pilha"><b>Não achei no cadastro</b>${fora.map((y) => h`<p class="pq">${y}</p>`)}</div>` : ''}<div class="lin f"><button type="button" class="b" data-fecha>Entendi</button></div>`, { rasc: false }), 350)
      else avisar(`${pos} ${pos === 1 ? 'produto' : 'produtos'} na lista.`)
    } }),
    toca: () => (tk?.tocando() ? tk.para() : tk?.toca()),
    narra: () => { tk?.para(); janelaVoz(doVideo(), S, () => { lembra(); atualiza() }) },
    filma: async () => {
      if (filmando || !tk) return; filmando = true; const t = document.createElement('div'); t.className = 'trocando filma'; t.setAttribute('role', 'alert'); pinta(t, h`<b>Criando o vídeo…</b><div class="prog pv"><i></i></div><p>Leva o mesmo tempo do vídeo. Fique nesta tela até terminar.</p>`); document.body.append(t); let f
      try { f = await tk.grava((k) => { $('.pv i', t).style.width = Math.round(k * 100) + '%' }) } catch (y) { avisar(y.message, true) } finally { filmando = false; t.remove() } if (f) janelaPronto(f)
    },
    imprime: async () => {
      await prepara(); const as = artes(), pg = []; let orient = 'p'
      if (S.tipo === 'encarte') { const [w, a] = POSTS.a4.px, m = medida(); for (const y of as) { const cv = tela(w, a), k = Math.min(w / m[0], a / m[1]), q = tela(m[0], m[1]); await y.des(q.getContext('2d'), m[0], m[1]); const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, w, a); c.drawImage(q, (w - m[0] * k) / 2, (a - m[1] * k) / 2, m[0] * k, m[1] * k); pg.push([jpeg(cv)]) } }
      else { const F = FOLHAS[S.folha], [w, a] = medida(); orient = F.f
        if (F.junta) { const [jc, jl] = F.junta, pw = w / jc, pa = a / jl; for (const y of as) for (let l = 0; l < jl; l++) for (let k = 0; k < jc; k++) { const cv = tela(pw, pa), c = cv.getContext('2d'); c.translate(-k * pw, -l * pa); await y.des(c, w, a); pg.push([jpeg(cv)]) } }
        else { const l = []; for (const y of as) { const cv = tela(w, a); await y.des(cv.getContext('2d'), w, a); l.push(jpeg(cv)) } pg.push(...lotes(l, F.n[0] * F.n[1])) } }
      const F = S.tipo === 'encarte' ? { n: [1, 1] } : FOLHAS[S.folha]; await imprimirFolhas(h`${pg.map((l) => h`<div class="folha ${orient}" style="--c:${F.n[0]};--l:${F.n[1]}">${l.map((u) => h`<img alt="" src="${u}">`)}</div>`)}`, `size:A4 ${orient === 'p' ? 'portrait' : 'landscape'};margin:0`)
    },
    manda: async () => {
      await prepara(); const as = artes(), fs = [], [w, a] = medida(), e = S.tipo === 'encarte' ? 1 : Math.min(1, 1800 / Math.max(w, a)); if (as.length > 20) return avisar('Envie até 20 por vez.', true)
      for (const y of as) { const cv = tela(w * e, a * e); await y.des(cv.getContext('2d'), cv.width, cv.height); const b = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', .92)); fs.push(new File([b], `mega-${y.nome}.jpg`, { type: 'image/jpeg' })) }
      if (navigator.canShare?.({ files: fs })) try { return await navigator.share({ files: fs }) } catch (y) { if (y.name === 'AbortError') return }
      for (const f of fs) { const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 30e3); await new Promise((ok) => setTimeout(ok, 250)) } avisar(fs.length === 1 ? 'Imagem salva neste aparelho.' : `${fs.length} imagens salvas neste aparelho.`)
    },
  }
  const monta = () => {
    tk?.fecha(); tk = null; dela = null; desenha(); const r = x.raiz(), q = $('[data-q]', r), sug = $('[data-sug]', r), f = $('[data-o]', r)
    f.onsubmit = (e) => e.preventDefault()
    const poeP = (id) => { S.ids.push(id); S.ver = S.tipo === 'cartaz' ? S.ids.length - 1 : 0; q.value = ''; pinta(sug, ''); atualiza() }
    const busca = () => { const k = tira(q.value.trim()), l = k ? ativos.filter((p) => !S.ids.includes(p.id) && (tira(p.nome).includes(k) || Number(p.plu) === Number(k))).slice(0, 5) : []; pinta(sug, l.length ? l.map((p) => h`<button type="button" data-add="${p.id}">${arte(p.nome)}<span><b>${p.nome}</b><small>${R(item(p.id).cent)}/${p.unidade}</small></span></button>`) : k ? h`<p class="mu pq">Nenhum produto com esse nome.</p>` : '') }
    let esp; f.oninput = (e) => { if (e.target === q) return busca(); const n = e.target.name; if (n === 'corLivre') { S.cor = e.target.value; for (const y of $$('[name=cor]', f)) y.checked = y.value === S.cor; clearTimeout(esp); esp = setTimeout(() => { atualiza(); minis() }, 200); return } if (!(n in S)) return; S[n] = e.target.value; if (n === 'cor' || n === 'titulo') minis(); if (n === 'titulo') $('[data-ou]', r).hidden = S.titulo !== 'outro'; clearTimeout(esp); esp = setTimeout(atualiza, e.target.matches('input:not([type=radio])') ? 250 : 0) }
    f.onkeydown = (e) => { if (e.key === 'Enter' && e.target === q) { e.preventDefault(); const b = $('[data-add]', sug); if (b) poeP(b.dataset.add) } }; f.onclick = (e) => { const b = e.target.closest('[data-add]'); if (b) poeP(b.dataset.add) }
    minis(); return atualiza()
  }
  await monta(); const fs = await guardadas([TOPO, ...ativos.map((p) => p.id)]); if (Object.keys(fs).length) { S.topo ??= fs[TOPO] ?? null; delete fs[TOPO]; dela = null; S.fotos = { ...fs, ...S.fotos }; atualiza(); minis() }
}
