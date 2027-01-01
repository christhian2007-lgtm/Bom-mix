// Mega Hortifruti · cartazes e encartes: cada um é desenhado numa tela (canvas), que serve igual para imprimir e para mandar.
// O preço vem sempre do cadastro ou da promoção: o cartaz nunca mostra um valor que o caixa não cobra.
import { h, $, $$, pinta, R, hoje, janela, avisar, ic, lerDinheiro, imprimirFolhas } from './base.js'
import { guardadas, janelaFoto, tela } from './fotos.js'
import { numArte, arte } from './arte.js'
import { LOGO } from './nucleo/logo.js'

// ------------------------------------------------------------------ desenho
const ESC = '#00301a', LIMA = '#a6f400'
// f: fundo · tit: título (cor, contorno) · pe: cor da letra do rodapé · peF: faixa do rodapé · enf: desenhos ao lado do título · auto: título que combina com a data
export const TEMAS = {
  onca: { nome: 'Pele de onça', f: 'pele', tit: LIMA, nomeP: '#fff', painel: LIMA, pe: '#fff', peF: '#001a0d', fio: LIMA, cartao: '#fff' },
  claro: { nome: 'Mega claro', f: 'liso', base: '#fff', faixa: 'pele', tit: LIMA, nomeP: ESC, painel: ESC, cent: LIMA, pe: ESC, cartao: '#f0f6ea' },
  feira: { nome: 'Dia de feira', f: 'feira', base: '#fff6df', placa: ESC, tit: LIMA, nomeP: ESC, painel: ESC, cent: LIMA, pe: '#fff', peF: '#7a4a21', fio: '#a8703a', cartao: '#fff', auto: 'Dia de feira' },
  verde: { nome: 'Quinta verde', f: 'folhas', tit: '#fff', cont: '#0b5a34', nomeP: '#0a3d24', painel: '#0b5a34', cent: LIMA, pe: '#fff', peF: '#0a3d24', fio: LIMA, cartao: '#fff', auto: 'Quinta verde' },
  sabado: { nome: 'Sábado do horti', f: 'folhas', escuro: 1, tit: '#ffd60a', cont: '#0a2e1b', nomeP: '#fff', painel: '#ffd60a', pe: '#fff', peF: '#0a2e1b', fio: '#ffd60a', enf: [1, 31], cartao: '#fff', auto: 'Sábado do horti' },
  verao: { nome: 'Verão', f: 'sol', base: '#ffc21a', base2: '#ffad0d', tit: '#fff', cont: '#d6401b', nomeP: '#7a2200', painel: '#d6401b', cent: '#ffe27a', pe: '#fff', peF: '#d6401b', fio: '#fff', enf: [17, 21], cartao: '#fff', auto: 'Ofertas de verão' },
  roca: { nome: 'Direto da roça', f: 'madeira', tit: '#ffe9b0', cont: '#2a1608', nomeP: '#fff', painel: '#fff1cf', preco: '#2a1608', pe: '#ffe9b0', peF: '#2a1608', fio: '#c98b46', enf: [4, 25], cartao: '#fff6e2', auto: 'Direto da roça' },
  mes: { nome: 'Fecha mês', f: 'sol', base: '#d0121b', base2: '#b30d15', tit: '#ffd60a', cont: '#5c0207', nomeP: '#fff', painel: '#ffd60a', preco: '#b30d15', pe: '#fff', peF: '#5c0207', fio: '#ffd60a', cartao: '#fff', selo: '#141414', auto: 'Fecha mês' },
  festa: { nome: 'Ano novo', f: 'festa', tit: '#ffdf7e', cont: '#3b2a00', nomeP: '#fff', painel: '#ffdf7e', preco: '#102016', pe: '#fff', peF: '#050d09', fio: '#ffdf7e', cartao: '#fff', auto: 'Ano novo' },
  amarelo: { nome: 'Oferta clássica', f: 'liso', base: '#ffd60a', faixa: '#d0121b', tit: '#fff', nomeP: '#141414', painel: '#fff', preco: '#d0121b', pe: '#141414', cartao: '#fff', pil: '#d0121b', selo: '#141414' },
  eco: { nome: 'Pouca tinta', f: 'liso', base: '#fff', tit: '#000', nomeP: '#000', painel: null, preco: '#000', pe: '#000', cartao: '#fff', cinza: true, selo: '#000' },
}
export const CORES = [['', 'Do tema'], ['#00301a', 'Verde Mega'], ['#a6f400', 'Verde-lima'], ['#d0121b', 'Vermelho'], ['#ff7a00', 'Laranja'], ['#ffd60a', 'Amarelo'], ['#6a1b9a', 'Roxo'], ['#0b57d0', 'Azul']]
const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), luz = (x) => { const [r, g, b] = rgb(x); return (r * .299 + g * .587 + b * .114) / 255 }, mist = (x, y, f) => '#' + rgb(x).map((v, i) => Math.round(v + (rgb(y)[i] - v) * f).toString(16).padStart(2, '0')).join('')
const contra = (x) => (luz(x) > .55 ? '#10170f' : '#fff')
/** o tema com a cor que a pessoa escolheu, sempre com letra que dá para ler */
export function temaDe(o) {
  const b = TEMAS[o.tema] ?? TEMAS.claro, T = { ...b }, k = /^#[0-9a-f]{6}$/i.test(o.cor ?? '') ? o.cor : null
  if (k && !T.cinza) { Object.assign(T, { painel: k, preco: null, cent: null, pil: k }); if (T.faixa) { T.faixa = k; T.tit = contra(k) === '#fff' ? '#fff' : ESC } if (T.placa) { T.placa = k; T.tit = contra(k) } if (T.peF) { T.peF = mist(k, '#000000', .45); T.pe = contra(T.peF); T.fio = k } }
  if (T.painel) { T.preco ??= luz(T.painel) > .55 ? (luz(T.painel) > .9 ? ESC : '#0c1f12') : '#fff'; T.cent ??= T.preco } else T.cent = T.preco
  T.pil ??= T.painel ? (luz(T.painel) > .85 ? ESC : T.painel) : null; T.pilT = T.pil ? (T.pil === T.painel ? T.preco : contra(T.pil)) : '#000'; T.pilC = T.pil ? (T.pil === T.painel ? T.cent : luz(T.pil) < .4 ? '#ffd60a' : T.pilT) : '#000'; T.selo ??= '#e23d28'; return T
}
const imgs = new Map()
const img = (u) => { if (!imgs.has(u)) imgs.set(u, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { imgs.delete(u); ok(null) }; i.src = u })); return imgs.get(u) }
const prepara = () => Promise.all([document.fonts.load('400 40px Anton'), document.fonts.load('600 20px Inter'), img('/icones/onca.svg'), img('/icones/onca-e.svg'), img('/icones/onca-d.svg'), img('/icones/mascote.webp')])
const P_NOME = new Path2D(LOGO.t)
const caixa = (c, x, y, w, a, r) => { c.beginPath(); c.roundRect(x, y, w, a, r) }
async function pele(c, x, y, w, a, u) {
  const g = c.createLinearGradient(x, y, x + w * .3, y + a); g.addColorStop(0, '#0b5a34'); g.addColorStop(.55, '#00371f'); g.addColorStop(1, '#00210f'); c.fillStyle = g; c.fillRect(x, y, w, a)
  const i = await img('/icones/onca.svg'); if (!i) return; const t = u * 62; c.save(); c.beginPath(); c.rect(x, y, w, a); c.clip(); for (let yy = y; yy < y + a; yy += t) for (let xx = x; xx < x + w; xx += t) c.drawImage(i, xx, yy, t, t); c.restore()
}
/** quebra em linhas e acha a maior letra que cabe */
function cabe(c, txt, w, a, max, fonte = 'Anton', peso = 400, ent = 1.16) {
  const ps = String(txt).split(/\s+/).filter(Boolean); let lo = 4, hi = a, bom = null
  for (let k = 0; k < 18; k++) { const t = (lo + hi) / 2; c.font = `${peso} ${t}px ${fonte}`; const ls = []; let l = '', ruim = false
    for (const p of ps) { const n = l ? l + ' ' + p : p; if (c.measureText(n).width <= w) l = n; else { if (l) ls.push(l); l = p; if (c.measureText(p).width > w) ruim = true } } if (l) ls.push(l)
    if (!ruim && ls.length <= max && ls.length * t * ent <= a) { bom = { t, ls }; lo = t } else hi = t }
  return bom ?? { t: 4, ls: [String(txt)] }
}
function texto(c, txt, x, y, w, a, { max = 1, cor, cont, al = 'center', v = 'meio', fonte = 'Anton', peso = 400, ent = 1.16 } = {}) {
  const { t, ls } = cabe(c, txt, w, a, max, fonte, peso, ent), L = t * ent; c.font = `${peso} ${t}px ${fonte}`; c.fillStyle = cor; c.textAlign = al; c.textBaseline = 'alphabetic'
  let yy = y + (v === 'meio' ? (a - ls.length * L) / 2 : 0) + L * (fonte === 'Anton' ? ((ent - 1.16) / 2 + .99) / ent : .78); const px = al === 'center' ? x + w / 2 : al === 'right' ? x + w : x; if (cont) { c.lineJoin = 'round'; c.strokeStyle = cont; let y2 = yy; for (const l of ls) { c.lineWidth = t * .2; c.strokeText(l, px + t * .025, y2 + t * .05); c.lineWidth = t * .13; c.strokeText(l, px, y2); y2 += L } } for (const l of ls) { c.fillText(l, px, yy); yy += L } return { t, altura: ls.length * L }
}
const contem = (c, i, x, y, w, a) => { const e = Math.min(w / i.width, a / i.height); c.drawImage(i, x + (w - i.width * e) / 2, y + (a - i.height * e) / 2, i.width * e, i.height * e) }
async function marca(c, x, y, a, cor, cinza) { const m = await img('/icones/mascote.webp'); let xx = x; if (m) { if (cinza) c.filter = 'grayscale(1)'; const w = a * m.width / m.height; c.drawImage(m, x, y, w, a); c.filter = 'none'; xx += w + a * .14 } const e = a * .74 / LOGO.th; c.save(); c.translate(xx, y + a * .13); c.scale(e, e); c.fillStyle = cor; c.fill(P_NOME, 'evenodd'); c.restore(); return xx + LOGO.tw * e - x }
/** R$ pequeno, reais enormes, centavos em cima e a unidade embaixo deles */
function preco(c, cent, un, x, y, w, a, cor, corC = cor) {
  const r = String(Math.floor(cent / 100)).replace(/\B(?=(\d{3})+$)/g, '.'), ct = ',' + String(cent % 100).padStart(2, '0'), mede = (t) => { const f = (k) => `400 ${t * k}px Anton`, m = (k, s) => { c.font = f(k); return c.measureText(s).width }; const a1 = m(.3, 'R$'), a2 = m(1, r), a3 = Math.max(m(.5, ct), m(.27, un)); return { a1, a2, a3, tot: a1 + a2 + a3 + t * .1 } }
  let t = a * 1.12; const m0 = mede(t); if (m0.tot > w) t *= w / m0.tot; const m = mede(t), alt = t * .86; let xx = x + (w - m.tot) / 2; const topo = y + (a - alt) / 2, base = topo + alt
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const p = (k, s, px, py, k2) => { c.font = `400 ${t * k}px Anton`; c.fillStyle = k2; c.fillText(s, px, py) }
  p(.3, 'R$', xx, topo + t * .26, corC); xx += m.a1 + t * .05; p(1, r, xx, base, cor); xx += m.a2 + t * .03; p(.5, ct, xx, topo + t * .43, corC); p(.27, un, xx + t * .05, base - t * .02, corC); return m.tot
}
const risca = (c, x, y, w, t, cor) => { c.strokeStyle = cor; c.lineWidth = t * .09; c.beginPath(); c.moveTo(x - t * .1, y - t * .22); c.lineTo(x + w + t * .1, y - t * .5); c.stroke() }
const sorte = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647
const solto = async (c, n, x, y, t, g = 0, al = 1) => { const i = await img(`/icones/produtos/${n}.webp`); if (!i) return; const e = t / Math.max(i.width, i.height); c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(g); c.shadowColor = '#0005'; c.shadowBlur = t * .07; c.shadowOffsetY = t * .03; c.drawImage(i, -i.width * e / 2, -i.height * e / 2, i.width * e, i.height * e); c.restore() }
const FUNDOS = {
  liso: (c, W, H, T) => { c.fillStyle = T.base; c.fillRect(0, 0, W, H) },
  pele: async (c, W, H, T, u, b) => { await pele(c, 0, 0, W, H, u); const t = Math.min(W, H) * .26; for (const [n, x] of [['e', 0], ['d', W - t]]) { const i = await img(`/icones/onca-${n}.svg`); if (i) c.drawImage(i, x, b - t * 340 / 260, t, t * 340 / 260) } },
  feira: (c, W, H, T, u, b, tH) => { c.fillStyle = T.base; c.fillRect(0, 0, W, H); const n = Math.max(8, Math.round(W / (u * 9)) & ~1), w = W / n, a = tH * .74; for (let k = 0; k <= n; k++) { c.fillStyle = k % 2 ? '#fff' : '#0b7a3e'; c.fillRect(k * w, 0, w + 1, a); c.beginPath(); c.arc(k * w + w / 2, a, w / 2, 0, Math.PI); c.fill() } const g = c.createLinearGradient(0, 0, 0, a); g.addColorStop(0, '#0004'); g.addColorStop(.5, '#0000'); c.fillStyle = g; c.fillRect(0, 0, W, a) },
  folhas: async (c, W, H, T, u, b, tH) => { const g = c.createLinearGradient(0, 0, W * .4, H); for (const [p, k] of T.escuro ? [[0, '#1c8a4b'], [.5, '#0d5a31'], [1, '#06331b']] : [[0, '#f4ffd9'], [.55, '#cdef8a'], [1, '#93d14a']]) g.addColorStop(p, k); c.fillStyle = g; c.fillRect(0, 0, W, H); const t = u * 34; for (const [n, x, y, r, al] of [[25, 0, u * 4, -.5, 1], [25, W, u * 4, .6, 1], [26, u * 3, tH + u * 9, .9, .9], [26, W - u * 3, tH + u * 9, -2.2, .9], [25, 0, b - u * 2, -1.2, .95], [25, W, b - u * 2, 1.3, .95]]) await solto(c, n, x, y, n === 26 ? t * .6 : t, r, al) },
  sol: (c, W, H, T) => { c.fillStyle = T.base; c.fillRect(0, 0, W, H); const x = W / 2, y = H * .46, r = Math.hypot(W, H), n = 28; c.fillStyle = T.base2; for (let k = 0; k < n; k += 2) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, k * 2 * Math.PI / n, (k + 1) * 2 * Math.PI / n); c.fill() } const g = c.createRadialGradient(x, y, 0, x, y, Math.min(W, H) * .6); g.addColorStop(0, '#ffffff66'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, W, H) },
  madeira: (c, W, H, T, u) => { const s = sorte(41), p = u * 13; for (let y = 0, k = 0; y < H; y += p, k++) { c.fillStyle = ['#6b3f1d', '#754722', '#613818', '#7b4c26'][k % 4]; c.fillRect(0, y, W, p + 1); for (let l = 0; l < 7; l++) { const yy = y + s() * p, x0 = s() * W * .6, w = W * (.2 + s() * .6); c.strokeStyle = s() > .5 ? '#00000022' : '#ffd9a01c'; c.lineWidth = u * .25; c.beginPath(); c.moveTo(x0, yy); c.bezierCurveTo(x0 + w * .3, yy - u, x0 + w * .6, yy + u, x0 + w, yy); c.stroke() } c.fillStyle = '#1c0d03aa'; c.fillRect(0, y, W, u * .5); c.fillStyle = '#ffffff14'; c.fillRect(0, y + u * .5, W, u * .3) } const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, '#0000'); g.addColorStop(1, '#0009'); c.fillStyle = g; c.fillRect(0, 0, W, H) },
  festa: (c, W, H, T, u) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f2a1c'); g.addColorStop(1, '#050d09'); c.fillStyle = g; c.fillRect(0, 0, W, H); const s = sorte(97); for (const [x, y, r] of [[.1, .06, 17], [.9, .1, 20], [.06, .5, 13], [.95, .56, 14]]) { c.lineCap = 'round'; for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283, f = u * r * (.75 + s() * .25); c.strokeStyle = k % 3 ? '#ffdf7ebb' : '#a6f400aa'; c.lineWidth = u * .45; c.beginPath(); c.moveTo(x * W + Math.cos(a) * f * .35, y * H + Math.sin(a) * f * .35); c.lineTo(x * W + Math.cos(a) * f, y * H + Math.sin(a) * f); c.stroke() } } for (let k = 0; k < 90; k++) { c.save(); c.translate(s() * W, s() * H); c.rotate(s() * 3); c.globalAlpha = .35 + s() * .55; c.fillStyle = ['#ffdf7e', '#a6f400', '#fff', '#f0b429'][k % 4]; const t = u * (.5 + s() * .9); if (k % 2) { c.beginPath(); c.arc(0, 0, t * .6, 0, 7); c.fill() } else c.fillRect(-t, -t * .35, t * 2, t * .7); c.restore() } },
}
async function fundo(c, W, H, T, u, pH, tH) {
  const b = H - pH; await FUNDOS[T.f](c, W, H, T, u, b, tH); if (T.peF) { c.fillStyle = T.peF; c.fillRect(0, b, W, pH); c.fillStyle = T.fio; c.fillRect(0, b, W, u * .7) }
  if (T.cinza) { c.strokeStyle = '#000'; c.lineWidth = u * .7; c.strokeRect(u * .6, u * .6, W - u * 1.2, H - u * 1.2) }
}
async function topo(c, W, a, T, tit, u) {
  const ent = /[ÇÃÕÁÉÍÓÚÂÊÔ]/i.test(tit) ? 1.42 : 1.18; let x = W * .06, w = W * .88
  if (T.faixa === 'pele') { await pele(c, 0, 0, W, a, u); c.fillStyle = LIMA; c.fillRect(0, a, W, u * .9) } else if (T.faixa) { c.fillStyle = T.faixa; c.fillRect(0, 0, W, a) }
  if (T.placa) { c.save(); c.translate(W / 2, a * .6); c.rotate(-.022); c.shadowColor = '#0006'; c.shadowBlur = u * 2; c.shadowOffsetY = u; c.fillStyle = T.placa; caixa(c, -W * .41, -a * .4, W * .82, a * .8, u * 3); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = T.tit; c.lineWidth = u * .6; caixa(c, -W * .41 + u * 1.3, -a * .4 + u * 1.3, W * .82 - u * 2.6, a * .8 - u * 2.6, u * 2.2); c.stroke(); texto(c, tit.toUpperCase(), -W * .37, -a * .34, W * .74, a * .68, { cor: T.tit, ent }); return c.restore() }
  if (T.enf) { const t = Math.min(a * .92, W * .2); await solto(c, T.enf[0], t * .56, a * .55, t, -.18); await solto(c, T.enf[1], W - t * .56, a * .55, t, .18); x = t * 1.12; w = W - t * 2.24 }
  if (T.cont) { c.save(); c.translate(W / 2, a / 2); c.rotate(-.03); texto(c, tit.toUpperCase(), x - W / 2, -a * .42, w, a * .88, { cor: T.tit, cont: T.cont, ent: ent + .12, max: T.enf && tit.length > 10 ? 2 : 1 }); return c.restore() }
  texto(c, tit.toUpperCase(), x, a * .08, w, a * .86, { cor: T.tit, ent }); if (T.cinza) { c.fillStyle = '#000'; c.fillRect(W * .05, a, W * .9, u * .6) }
}
const pct = (i) => Math.round((1 - i.cent / i.deCent) * 100)

function poeArte(c, a, i, T, x, y, w, al, u) {
  if (!a) return; c.save(); if (T.cinza) c.filter = 'grayscale(1)'
  if (i.foto && !i.foto.recorte) { const e = Math.min(w / a.width, al / a.height), fw = a.width * e, fh = a.height * e, r = u * 3; c.fillStyle = '#fff'; caixa(c, x + (w - fw) / 2, y + (al - fh) / 2, fw, fh, r); c.fill(); c.clip(); contem(c, a, x, y, w, al) } else { c.shadowColor = '#0004'; c.shadowBlur = u * 2.2; c.shadowOffsetY = u * .8; contem(c, a, x, y, w, al) } c.restore()
}
/** um produto por cartaz */
export async function cartaz(c, W, H, i, o) {
  const T = temaDe(o), deit = W > H, u = Math.min(W, H * (deit ? 1 : .72)) / 100, M = u * 5, tH = H * (deit ? .21 : .165), pH = H * (deit ? .15 : .1), a = i.foto ?? (i.arte >= 0 ? await img(`/icones/produtos/${i.arte}.webp`) : null)
  await fundo(c, W, H, T, u, pH, tH); await topo(c, W, tH, T, i.titulo, u)
  const y0 = tH + u * 2.5, y1 = H - pH - u * 1.5, desenhaArte = (x, y, w, al) => poeArte(c, a, i, T, x, y, w, al, u)
  const painel = (x, y, w, al) => {
    if (T.painel) { c.fillStyle = T.painel; caixa(c, x, y, w, al, u * 4); c.fill() } const d = i.deCent ? al * .2 : 0
    if (d) { const s = `DE ${R(i.deCent).replace(/\u00a0/g, ' ')}`, t = d * .78; c.font = `400 ${t}px Anton`; const ws = c.measureText(s).width; c.textAlign = 'left'; c.fillStyle = T.preco; const xs = x + w * .06; c.fillText(s, xs, y + al * .05 + t); risca(c, xs, y + al * .05 + t, ws, t, T.cent ?? T.preco); c.fillText('POR', x + w * .94 - c.measureText('POR').width, y + al * .05 + t) }
    preco(c, i.cent, i.un, x + w * .05, y + d + al * .05, w * .9, al - d - al * .1, T.preco, T.cent ?? T.preco)
  }
  const selo = (x, y, r) => { if (!i.deCent || pct(i) < 1) return; c.fillStyle = T.selo; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); texto(c, `-${pct(i)}%`, x - r * .8, y - r * .5, r * 1.6, r, { cor: '#fff' }) }
  const nomeia = (x, y, w, al, max) => { const f = i.frase ? al * .27 : 0; texto(c, i.nome.toUpperCase(), x, y, w, al - f, { max, cor: T.nomeP }); if (f) texto(c, i.frase, x, y + al - f, w, f * .92, { max: 2, cor: T.nomeP, fonte: 'Inter', peso: 700, ent: 1.2 }) }
  if (deit) {
    const xa = a ? W * .4 : M, wa = W * .33; desenhaArte(M, y0, wa, y1 - y0); const nh = (y1 - y0) * .34; nomeia(xa, y0, W - xa - M, nh, 2); painel(xa, y0 + nh + u * 1.5, W - xa - M, y1 - y0 - nh - u * 1.5); if (a) selo(M + u * 7, y0 + u * 7, u * 9); else selo(W - M - u * 7, y0 + u * 7, u * 8)
  } else {
    const nh = (y1 - y0) * (a ? .21 : .4) * (i.frase ? 1.15 : 1), ah = a ? (y1 - y0) * (i.foto ? .33 : .29) : 0, pa = y1 - y0 - nh - ah - u * 3; nomeia(M, y0, W - 2 * M, nh, 2 + !a); desenhaArte(W * (i.foto ? .1 : .18), y0 + nh + u, W * (i.foto ? .8 : .64), ah); painel(M, y1 - pa, W - 2 * M, pa); selo(W - M - u * 9, y1 - pa - u * 8, u * 10.5)
  }
  await rodape(c, W, H, pH, T, u, [i.valida, o.limite && `Limite de ${o.limite} por cliente.`, i.foto?.ilustrativa && 'Imagem ilustrativa.'].filter(Boolean).join(' '))
}
async function rodape(c, W, H, pH, T, u, txt) { const a = pH * .74, lw = await marca(c, u * 5, H - pH - u * .4 + (pH - a) / 2, a, T.pe, T.cinza); if (txt) texto(c, txt, u * 5 + lw + u * 4, H - pH, W - lw - u * 14, pH * .92, { max: 3, cor: T.pe, al: 'right', fonte: 'Inter', peso: 600, ent: 1.28, }) }

/** vários produtos numa arte só */
export async function encarte(c, W, H, is, o) {
  const T = temaDe(o), u = Math.min(W, H * .8) / 100, st = H / W > 1.6, tH = H * (st ? .15 : .17), pH = H * (st ? .1 : .1), y0 = tH + u * 3, y1 = H - pH - u, w0 = W - u * 8, a0 = y1 - y0, n = is.length
  await fundo(c, W, H, T, u, pH, tH); await topo(c, W, tH, T, o.tituloE, u)
  let melhor = [1, 1e9]; for (let k = 1; k <= Math.min(n, 4); k++) { const r = (w0 / k) / (a0 / Math.ceil(n / k)), v = Math.abs(Math.log(r / .9)) + (n % k ? .6 * (k - n % k) / k + .1 : 0); if (v < melhor[1]) melhor = [k, v] }
  const k = melhor[0], li = Math.ceil(n / k), g = u * 2, cw = (w0 - g * (k - 1)) / k, ca = (a0 - g * (li - 1)) / li
  for (const [j, i] of is.entries()) {
    const l = Math.floor(j / k), nl = l === li - 1 ? n - k * (li - 1) : k, x = (W - (nl * cw + (nl - 1) * g)) / 2 + (j % k) * (cw + g), y = y0 + l * (ca + g), dt = cw > ca * 1.2, a = i.foto ?? (i.arte >= 0 ? await img(`/icones/produtos/${i.arte}.webp`) : null), p = Math.min(cw, ca) * .06
    c.fillStyle = T.cartao; caixa(c, x, y, cw, ca, Math.min(cw, ca) * .09); c.fill(); if (T.cinza) { c.strokeStyle = '#000'; c.lineWidth = u * .3; c.stroke() }
    const Z = dt ? { a: [x + p, y + p, cw * .36, ca - 2 * p], n: [x + cw * .36 + 2 * p, y + p, cw * .64 - 3 * p, ca * .32], p: [x + cw * .36 + 2 * p, y + ca * .42, cw * .64 - 3 * p, ca * .58 - p] } : { a: [x + p, y + p * .8, cw - 2 * p, ca * .46 - p], n: [x + p, y + ca * .465, cw - 2 * p, ca * .165], p: [x + p, y + ca * .65, cw - 2 * p, ca * .35 - p] }
    if (a) poeArte(c, a, i, T, ...Z.a, u * .6); else texto(c, i.nome[0].toUpperCase(), ...Z.a, { cor: '#0b5a34' })
    texto(c, i.nome.toUpperCase(), ...Z.n, { max: 2, cor: T.cinza ? '#000' : '#14261b' })
    const [px, py, pw, pa] = Z.p, C = [T.pil, T.pilT, T.pilC]; if (C[0]) { c.fillStyle = C[0]; caixa(c, px, py, pw, pa, pa * .18); c.fill() }
    const d = i.deCent ? pa * .24 : 0; if (d) { const t = d * .8, s = `de ${R(i.deCent).replace(/\u00a0/g, ' ')}`; c.font = `600 ${t}px Inter`; c.textAlign = 'left'; c.fillStyle = C[1]; const ws = c.measureText(s).width, xs = px + (pw - ws) / 2; c.fillText(s, xs, py + pa * .06 + t * .85); risca(c, xs, py + pa * .06 + t * .9, ws, t * .9, C[2]) }
    preco(c, i.cent, i.un, px + pw * .06, py + d + pa * .07, pw * .88, pa - d - pa * .14, C[1], C[2])
  }
  await rodape(c, W, H, pH, T, u, [o.validaE, o.limite && `Limite de ${o.limite} por cliente.`, is.some((i) => i.foto?.ilustrativa) && 'Imagens ilustrativas.'].filter(Boolean).join(' '))
}
/** recado da loja, sem preço */
export async function recado(c, W, H, o) {
  const T = temaDe(o), deit = W > H, u = Math.min(W, H * (deit ? 1 : .72)) / 100, tH = H * .24, pH = H * (deit ? .16 : .11), m = deit ? null : await img('/icones/mascote.webp')
  await fundo(c, W, H, T, u, pH, tH); await topo(c, W, tH, T, o.avisoT || 'AVISO', u); const a0 = H - pH - tH - u * 8, am = m ? a0 * .36 : 0; if (m) { if (T.cinza) c.filter = 'grayscale(1)'; contem(c, m, W * .2, tH + u * 4, W * .6, am); c.filter = 'none' }
  texto(c, o.avisoP || 'Escreva o recado', W * .07, tH + u * 4 + am, W * .86, a0 - am, { max: 7, cor: T.nomeP }); await rodape(c, W, H, pH, T, u, '')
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
const S = { tipo: 'cartaz', ids: null, tema: 'claro', cor: '', textos: {}, folha: 'a4', post: 'feed', titulo: '', outro: '', ate: '', limite: '', avisoT: 'Aviso', avisoP: '', ver: 0, fotos: {}, promo: null }
/** x: { c, poe, raiz } */
export async function cartazes(x, arg) {
  const t = hoje(), [ps, prs] = await Promise.all([x.c('estoque', { hoje: t }), x.c('promocoes', { hoje: t })]), ativos = ps.filter((p) => p.ativo), vale = {}
  for (const y of prs.filter((y) => y.hojeVale)) for (const i of y.itens) if (!vale[i.produtoId] || i.precoCent < vale[i.produtoId].cent) vale[i.produtoId] = { cent: i.precoCent, de: t, ate: y.ate }
  const marcada = arg && prs.find((y) => y.id === arg && y.estado !== 'fim'); if (marcada && S.promo !== arg) { S.ids = marcada.itens.map((i) => i.produtoId); S.tipo = S.tipo === 'aviso' ? 'cartaz' : S.tipo; S.ver = 0; S.ate = '' } S.promo = marcada ? arg : null
  if (marcada) for (const i of marcada.itens) vale[i.produtoId] = { cent: i.precoCent, de: marcada.de > t ? marcada.de : t, ate: marcada.ate }
  S.ids = (S.ids ?? Object.keys(vale)).filter((id) => ativos.some((p) => p.id === id)); const acha = (id) => ativos.find((p) => p.id === id), dma = (d) => d.split('-').reverse().join('/')
  const item = (id) => {
    const p = acha(id), v = vale[id] && vale[id].cent < p.precoCent ? vale[id] : null, m = p.unidade === 'un' && /^(.*?)\s*\((maço|bandeja|pacote|caixa|dúzia)\)$/i.exec(p.nome), ate = S.ate && (!v || S.ate <= v.ate) ? S.ate : v?.ate, fut = v && v.de > t
    return { id, nome: S.textos[id]?.nome || (m ? m[1] : p.nome), frase: S.textos[id]?.frase, un: m ? m[2].toLowerCase() : p.unidade, cent: v?.cent ?? p.precoCent, deCent: v ? p.precoCent : null, arte: numArte(p.nome), foto: S.fotos[id], ate, de: v?.de, titulo: S.titulo === 'outro' ? S.outro || 'Oferta' : S.titulo || TEMAS[S.tema].auto || (v ? 'Oferta' : 'Fresquinho'), valida: !ate ? '' : fut && v.de !== ate ? `Válido de ${dma(v.de)} a ${dma(ate)} ou enquanto durar o estoque.` : fut || ate === t ? `Válido somente em ${dma(ate)} ou enquanto durar o estoque.` : `Válido até ${dma(ate)} ou enquanto durar o estoque.` }
  }
  /** cada arte sabe se desenhar em qualquer tamanho */
  const artes = () => {
    if (S.tipo === 'aviso') return [{ nome: 'aviso', des: (c, w, a) => recado(c, w, a, S) }]; const is = S.ids.map(item)
    if (S.tipo === 'cartaz') return is.map((i) => ({ nome: tira(i.nome).replace(/[^a-z0-9]+/g, '-'), des: (c, w, a) => cartaz(c, w, a, i, S) }))
    const ds = is.filter((i) => i.ate).sort((a, b) => (a.ate < b.ate ? -1 : 1))[0], tit = S.titulo === 'outro' ? S.outro || 'Ofertas' : S.titulo || TEMAS[S.tema].auto || (is.some((i) => i.deCent) ? 'Ofertas' : 'Fresquinhos'); return lotes(is, POSTS[S.post].max).map((l, n) => ({ nome: 'encarte-' + (n + 1), des: (c, w, a) => encarte(c, w, a, l, { ...S, tituloE: tit, validaE: ds?.valida ?? '' }) }))
  }
  const medida = () => { if (S.tipo === 'encarte') return POSTS[S.post].px; const F = FOLHAS[S.folha], [w, a] = util(F.f), j = F.junta ?? [1, 1]; return [w / F.n[0] * j[0] * MM, a / F.n[1] * j[1] * MM] }
  const folhas = (n) => { const F = FOLHAS[S.folha]; return S.tipo === 'encarte' ? n : F.junta ? n * F.junta[0] * F.junta[1] : Math.ceil(n / (F.n[0] * F.n[1])) }

  const rad = (n, v, tx, on) => h`<label><input type="radio" name="${n}" value="${v}" ${on ? h`checked` : ''}><span>${tx}</span></label>`, sel = (r, n, ops, at) => h`<label class="campo">${r}<select name="${n}">${ops.map(([v, tx]) => h`<option value="${v}" ${v === at ? h`selected` : ''}>${tx}</option>`)}</select></label>`
  const desenha = () => x.poe(h`<div class="cab"><h1>Cartazes</h1></div><div class="abas">${[['cartaz', 'Cartaz'], ['encarte', 'Encarte'], ['aviso', 'Aviso']].map(([k, n]) => h`<button data-a="tipo" data-t="${k}" aria-pressed="${String(S.tipo === k)}">${n}</button>`)}</div>
    <div class="ctz"><section class="c pilha"><div class="ctz-v" data-v></div><div class="ctz-n" data-n></div></section><form class="pilha" data-o><section class="c pilha"><h2>Tema</h2><div class="temas" role="group" aria-label="Tema">${Object.entries(TEMAS).map(([k, y]) => h`<button type="button" data-a="tema" data-t="${k}" aria-pressed="${S.tema === k}"><canvas data-mini="${k}" width="168" height="238" aria-hidden="true"></canvas><span>${y.nome}</span></button>`)}</div><fieldset class="cores"><legend>Cor</legend>${CORES.map(([v, n]) => h`<label title="${n}"><input type="radio" name="cor" value="${v}" aria-label="${n}" ${S.cor === v ? h`checked` : ''}><span style="${v ? `background:${v}` : ''}">${v ? '' : 'Tema'}</span></label>`)}<label class="livre" title="Outra cor"><input type="color" name="corLivre" value="${S.cor || '#0b5a34'}" aria-label="Outra cor"></label></fieldset></section>
    ${S.tipo === 'aviso' ? h`<section class="c pilha"><label class="campo">Título<input name="avisoT" value="${S.avisoT}" maxlength="24" autocomplete="off"></label><label class="campo">Recado<input name="avisoP" value="${S.avisoP}" maxlength="140" placeholder="Domingo abrimos das 7h às 13h" autocomplete="off"></label></section>`
    : h`<section class="c pilha"><div class="dt"><h2>Produtos</h2><span class="mu pq" data-qt></span></div><div class="bus2"><input class="in" data-q placeholder="Produto: nome ou código" autocomplete="off" enterkeyhint="done" aria-label="Produto"><div class="acha" data-sug></div></div><div class="lin f"><button type="button" class="b s m" data-a="colar">Colar lista</button>${Object.keys(vale).length ? h`<button type="button" class="b s m" data-a="promos">Em promoção</button>` : ''}<button type="button" class="b s m" data-a="limpa">Limpar</button></div><div class="plis" data-ls></div></section>`}
    <section class="c pilha">${S.tipo === 'encarte' ? sel('Tamanho', 'post', Object.entries(POSTS).map(([k, y]) => [k, y.t]), S.post) : sel('Tamanho', 'folha', Object.entries(FOLHAS).map(([k, y]) => [k, y.t]), S.folha)}
    ${S.tipo === 'aviso' ? '' : h`${sel('Título', 'titulo', [['', 'Automático'], ...TITULOS.map((y) => [y, y]), ['outro', 'Escrever outro']], S.titulo)}<label class="campo" data-ou ${S.titulo === 'outro' ? '' : h`hidden`}>Seu título<input name="outro" value="${S.outro}" maxlength="24" autocomplete="off"></label><div class="g2"><label class="campo">Válido até<input name="ate" type="date" min="${t}" value="${S.ate}"><small>Vazio: usa a data da promoção</small></label><label class="campo">Limite por cliente<input name="limite" value="${S.limite}" maxlength="20" placeholder="5 kg" autocomplete="off"><small>Opcional</small></label></div>`}<p class="mu pq">O preço vem do caixa. Para baixar, crie uma <a href="#promocoes">promoção</a>.</p></section></form></div>
    <div class="fixo"><span class="sep mu pq" data-rs></span><button class="b s" data-a="manda">${ic('envia')}Enviar</button><button class="b" data-a="imprime">Imprimir</button></div>`, ac)
  let vez = 0, vezM = 0, capa
  /** miniaturas: cada tema já com o produto e a cor escolhidos */
  const minis = async () => { capa = S.ids[0]; const eu = ++vezM, r = x.raiz(); await prepara(); const ex = S.ids[0] ? item(S.ids[0]) : { nome: 'Tomate', un: 'kg', cent: 499, deCent: 699, arte: 1, titulo: 'Oferta', valida: '' }; for (const cv of $$('[data-mini]', r)) { if (eu !== vezM || !cv.isConnected) return; const k = cv.dataset.mini, c = cv.getContext('2d'); c.clearRect(0, 0, 168, 238); await cartaz(c, 168, 238, { ...ex, valida: '', titulo: S.titulo === 'outro' ? ex.titulo : S.titulo || TEMAS[k].auto || (ex.deCent ? 'Oferta' : 'Fresquinho') }, { tema: k, cor: S.cor, limite: '' }); await new Promise((ok) => setTimeout(ok)) } }
  const atualiza = async () => {
    if (capa !== S.ids[0]) minis()
    const r = x.raiz(), eu = ++vez, as = artes(), n = as.length; S.ver = Math.max(0, Math.min(S.ver, n - 1))
    if ($('[data-ls]', r)) { $('[data-qt]', r).textContent = n ? `${S.ids.length} ${S.ids.length === 1 ? 'escolhido' : 'escolhidos'}` : ''; pinta($('[data-ls]', r), S.ids.map((id) => { const p = acha(id), i = item(id); return h`<div class="pli foto">${arte(p.nome)}<span><b>${p.nome}</b><small>${i.deCent ? h`<s>${R(i.deCent)}</s> por <b class="pro">${R(i.cent)}</b>` : R(i.cent)}/${i.un}</small></span><div class="pb"><button type="button" class="b s m" data-a="edita" data-id="${id}">Texto</button><button type="button" class="b s m" data-a="foto" data-id="${id}">Foto</button><button type="button" class="x" data-a="tira" data-id="${id}" aria-label="Tirar ${p.nome}">${ic('fecha')}</button></div></div>` })) }
    $('[data-rs]', r).textContent = !n ? '' : S.tipo === 'encarte' ? `${n} ${n === 1 ? 'encarte' : 'encartes'}` : `${n} ${n === 1 ? 'cartaz' : 'cartazes'} · ${folhas(n)} ${folhas(n) === 1 ? 'folha' : 'folhas'}`
    for (const b of $$('.fixo button', r)) b.disabled = !n; pinta($('[data-n]', r), n > 1 ? h`<button type="button" class="b s m" data-a="ant" aria-label="Anterior" ${S.ver ? '' : h`disabled`}>${ic('volta')}</button><span class="mu">${S.ver + 1} de ${n}</span><button type="button" class="b s m" data-a="prox" aria-label="Próximo" ${S.ver < n - 1 ? '' : h`disabled`}>${ic('seta')}</button>` : '')
    const v = $('[data-v]', r); if (!n) return pinta(v, h`<div class="vazio">Escolha um produto para ver o cartaz aqui.</div>`)
    await prepara(); const [w, a] = medida(), e = 900 / Math.max(w, a), cv = tela(w * e, a * e); await as[S.ver].des(cv.getContext('2d'), cv.width, cv.height); if (eu !== vez || !v.isConnected) return
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Prévia de ' + as[S.ver].nome.replace(/-/g, ' ')); v.replaceChildren(cv)
  }
  const jpeg = (cv) => cv.toDataURL('image/jpeg', .93)
  const ac = {
    tema: ({ t: k }) => { S.tema = k; for (const y of $$('[data-a=tema]', x.raiz())) y.setAttribute('aria-pressed', y.dataset.t === k); atualiza() },
    tipo: ({ t: k }) => { S.tipo = k; S.ver = 0; monta() }, ant: () => { S.ver--; atualiza() }, prox: () => { S.ver++; atualiza() },
    tira: ({ id }) => { S.ids = S.ids.filter((y) => y !== id); atualiza() }, limpa: () => { S.ids = []; atualiza() }, promos: () => { S.ids = [...new Set([...S.ids, ...Object.keys(vale)])]; atualiza() },
    foto: ({ id }) => janelaFoto({ api: x.api, id, nome: acha(id).nome, atual: S.fotos[id], pronto: (cv) => { if (cv) S.fotos[id] = cv; else delete S.fotos[id]; if (S.tipo === 'cartaz') S.ver = S.ids.indexOf(id); atualiza(); minis() } }),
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
    desenha(); const r = x.raiz(), q = $('[data-q]', r), sug = $('[data-sug]', r), f = $('[data-o]', r)
    f.onsubmit = (e) => e.preventDefault()
    const poeP = (id) => { S.ids.push(id); S.ver = S.tipo === 'cartaz' ? S.ids.length - 1 : 0; q.value = ''; pinta(sug, ''); atualiza() }
    const busca = () => { const k = tira(q.value.trim()), l = k ? ativos.filter((p) => !S.ids.includes(p.id) && (tira(p.nome).includes(k) || Number(p.plu) === Number(k))).slice(0, 5) : []; pinta(sug, l.length ? l.map((p) => h`<button type="button" data-add="${p.id}">${arte(p.nome)}<span><b>${p.nome}</b><small>${R(item(p.id).cent)}/${p.unidade}</small></span></button>`) : k ? h`<p class="mu pq">Nenhum produto com esse nome.</p>` : '') }
    let esp; f.oninput = (e) => { if (e.target === q) return busca(); const n = e.target.name; if (n === 'corLivre') { S.cor = e.target.value; for (const y of $$('[name=cor]', f)) y.checked = y.value === S.cor; clearTimeout(esp); esp = setTimeout(() => { atualiza(); minis() }, 200); return } if (!(n in S)) return; S[n] = e.target.value; if (n === 'cor' || n === 'titulo') minis(); if (n === 'titulo') $('[data-ou]', r).hidden = S.titulo !== 'outro'; clearTimeout(esp); esp = setTimeout(atualiza, e.target.matches('input:not([type=radio])') ? 250 : 0) }
    f.onkeydown = (e) => { if (e.key === 'Enter' && e.target === q) { e.preventDefault(); const b = $('[data-add]', sug); if (b) poeP(b.dataset.add) } }; f.onclick = (e) => { const b = e.target.closest('[data-add]'); if (b) poeP(b.dataset.add) }
    minis(); return atualiza()
  }
  await monta(); const fs = await guardadas(ativos.map((p) => p.id)); if (Object.keys(fs).length) { S.fotos = { ...fs, ...S.fotos }; atualiza(); minis() }
}
