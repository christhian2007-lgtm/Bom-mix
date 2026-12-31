// Mega Hortifruti · tudo que sai impresso nasce aqui: uma descrição só, para bobina de 58 e 80 mm, prévia na tela e impressora.
import { METODOS, diaDe, FUSO } from './motor.js'
import { dvEan } from './balanca.js'
import { LOGO_CUPOM, LOGO_ETIQUETA } from './logo.js'
/** sem escolha, sai a logo oficial; false = a loja preferiu sem logo */
export const logoDe = (config) => (config.logo === false ? null : config.logo ?? LOGO_CUPOM)
export const COLUNAS = { 80: 48, 58: 32 }
const NM = { dinheiro: 'Dinheiro', pix: 'Pix', debito: 'Débito', credito: 'Crédito' }
const mil = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.')
export const reais = (c) => (c < 0 ? '-' : '') + 'R$ ' + mil(Math.floor(Math.abs(c) / 100)) + ',' + String(Math.abs(c) % 100).padStart(2, '0')
export const quantia = (q, un) => (un === 'un' ? mil(q / 1000) + ' un' : mil(Math.floor(q / 1000)) + ',' + String(q % 1000).padStart(3, '0') + ' kg')
const hora = (em) => { const s = new Date(new Date(em).getTime() + FUSO).toISOString(); return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)} ${s.slice(11, 16)}` }
/** quebra por palavra; palavra maior que a linha é partida, nunca cortada */
export function quebrar(s, n) { const r = []; let l = ''; for (let p of String(s).trim().split(/\s+/)) { while (p.length > n) { if (l) { r.push(l); l = '' } r.push(p.slice(0, n)); p = p.slice(n) } if (!l) l = p; else if (l.length + 1 + p.length <= n) l += ' ' + p; else { r.push(l); l = p } } if (l || !r.length) r.push(l); return r }

class Papel {
  constructor(cols, eco) { this.c = cols; this.eco = eco; this.l = [] }
  t(s, x = {}) { for (const p of quebrar(s, this.c)) this.l.push({ s: x.al === 'c' ? ' '.repeat(Math.floor((this.c - p.length) / 2)) + p : p, n: !!x.n, g: !!x.g }); return this }
  p(a, b, x = {}) { a = String(a); b = String(b); if (a.length + b.length + 1 <= this.c) this.l.push({ s: a + ' '.repeat(this.c - a.length - b.length) + b, n: !!x.n, g: !!x.g }); else { this.t(a, x); this.l.push({ s: b.padStart(this.c), n: !!x.n, g: !!x.g }) } return this }
  r() { this.l.push({ s: '-'.repeat(this.c) }); return this }
  b() { if (!this.eco) this.l.push({ s: '' }); return this }
}
const cab = (p, e, titulo) => { const lg = logoDe(e.config); if (lg) p.l.push({ logo: lg }); p.t(e.config.loja, { al: 'c', n: 1 }); if (e.config.endereco) p.t(e.config.endereco, { al: 'c' }); p.b().t(titulo, { al: 'c', n: 1 }).r() }
const quem = (e, id) => e.usuarios[id]?.nome ?? '-'
const assina = (p, a) => { p.b().b(); p.l.push({ s: '' }, { s: '_'.repeat(Math.min(p.c, 32)) }); p.t(a) }

const D = {
  venda(p, e, id) {
    const v = e.vendas[id]; if (!v) throw new Error('Venda não encontrada.')
    cab(p, e, 'CUPOM NÃO FISCAL')
    for (const i of v.itens) { p.t(i.nome); p.p(` ${quantia(i.qtd, i.unidade)} x ${reais(i.precoCent)}`, reais(i.brutoCent)); if (i.precoCheioCent) p.t(` promoção: de ${reais(i.precoCheioCent)}`); if (i.descontoCent) p.p(' desconto', '-' + reais(i.descontoCent)) }
    p.r(); if (v.descontoCent) p.p('Subtotal', reais(v.brutoCent)).p('Desconto', '-' + reais(v.descontoCent))
    const eco = v.itens.reduce((t, i) => t + (i.precoCheioCent ? Math.max(0, Math.round((i.qtd * i.precoCheioCent) / 1000) - i.brutoCent) : 0), 0)
    p.p('TOTAL', reais(v.totalCent), { n: 1, g: 1 }); if (eco) p.p('Você economizou', reais(eco)); for (const x of v.pagamentos) p.p(NM[x.metodo], reais(x.valorCent)); if (v.trocoCent) p.p('Troco', reais(v.trocoCent))
    p.r().p('Venda ' + v.numero, hora(v.em)); p.t('Operador: ' + quem(e, v.por)); if (!p.eco) p.b().t('Obrigado pela preferência', { al: 'c' })
  },
  abertura(p, e, id) { const s = e.sessoes[id]; if (!s) throw new Error('Caixa não encontrado.'); cab(p, e, 'ABERTURA DE CAIXA'); p.p(s.terminal, 'nº ' + s.numero).p('Aberto em', hora(s.abertoEm)).t('Operador: ' + quem(e, s.abertoPor)).p('Fundo de troco', reais(s.fundoCent), { n: 1, g: 1 }); assina(p, 'Operador') },
  movimento(p, e, id) { const s = Object.values(e.sessoes).find((x) => x.movs.some((m) => m.id === id)), m = s?.movs.find((x) => x.id === id); if (!m) throw new Error('Movimento não encontrado.'); cab(p, e, m.tipo === 'sangria' ? 'SANGRIA' : 'SUPRIMENTO'); p.p(s.terminal, 'nº ' + s.numero).p('Data', hora(m.em)).t('Motivo: ' + m.motivo).p('VALOR', reais(m.valorCent), { n: 1, g: 1 }).t('Operador: ' + quem(e, m.por)); if (m.autorizadoPor && m.autorizadoPor !== m.por) p.t('Autorizou: ' + quem(e, m.autorizadoPor)); assina(p, 'Responsável') },
  /** completo = versão do gerente. Às cegas, o papel do operador não mostra o esperado. */
  fechamento(p, e, id, { completo } = {}) {
    const s = e.sessoes[id], f = s?.fechamento; if (!f) throw new Error('Este caixa ainda não foi fechado.')
    cab(p, e, 'FECHAMENTO DE CAIXA'); p.p(s.terminal, 'nº ' + s.numero).p('Aberto', hora(s.abertoEm)).p('Fechado', hora(f.em)).t('Operador: ' + quem(e, f.por)).r()
    const soma = (o) => METODOS.reduce((t, m) => t + o[m], 0)
    if (completo) {
      const mv = (t) => s.movs.filter((m) => m.tipo === t).reduce((x, m) => x + m.valorCent, 0)
      p.p('Vendas', s.vendas.length).p('Fundo de troco', reais(s.fundoCent)).p('Suprimentos', reais(mv('suprimento'))).p('Sangrias', '-' + reais(mv('sangria')))
      for (const m of METODOS) p.r().t(NM[m], { n: 1 }).p(' Sistema', reais(f.esperado[m])).p(' Contado', reais(f.contado[m])).p(' Diferença', reais(f.diferenca[m]))
      p.r().p('DIFERENÇA', reais(f.totalDiferenca), { n: 1, g: 1 }); if (s.retirados?.length) p.p('Itens retirados', s.retirados.length)
    } else { for (const m of METODOS) p.p(NM[m], reais(f.contado[m])); p.r().p('TOTAL CONTADO', reais(soma(f.contado)), { n: 1, g: 1 }) }
    if (f.obs) p.t('Obs.: ' + f.obs); assina(p, 'Operador'); if (completo) assina(p, 'Gerente')
  },
  teste(p, e) { cab(p, e, 'TESTE DE IMPRESSÃO'); p.t('0123456789'.repeat(5).slice(0, p.c)).t('áéíóú âêô ãõ ç ÁÉÍÓÚ ÂÊÔ ÃÕ Ç').p('Banana 1,250 kg', 'R$ 8,74').p('TOTAL', 'R$ 8,74', { n: 1, g: 1 }).r().t(`${p.c} letras por linha. A régua de números deve ocupar a linha inteira, sem quebrar nem sobrar.`) },
}
export const DOCUMENTOS = { venda: 'Comprovante de venda', abertura: 'Abertura', movimento: 'Sangria e suprimento', fechamento: 'Fechamento' }
export function montar(tipo, e, ref, { largura = 80, colunas, economizar = false, completo, reimpressao } = {}) {
  if (!Object.hasOwn(D, tipo)) throw new Error('Documento desconhecido.')
  const cols = Math.min(64, Math.max(24, colunas || COLUNAS[largura] || 48)), p = new Papel(cols, economizar)
  D[tipo](p, e, ref, { completo }); if (reimpressao) p.r().t('REIMPRESSÃO', { al: 'c', n: 1 })
  return { largura: Number(largura), cols, economizar, linhas: p.l }
}

// ------------------------------------------------ impressora térmica (ESC/POS)
const P850 = { á: 160, à: 133, â: 131, ã: 198, ä: 132, é: 130, ê: 136, è: 138, í: 161, ó: 162, ô: 147, õ: 228, ú: 163, ü: 129, ç: 135, Á: 181, À: 183, Â: 182, Ã: 199, É: 144, Ê: 210, Í: 214, Ó: 224, Ô: 226, Õ: 229, Ú: 233, Ü: 154, Ç: 128, º: 167, ª: 166, '·': 250, ñ: 164 }
const simples = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export function bytesTexto(s, acentos = true) { const r = []; for (const c of String(s).replace(/[−–—]/g, '-').replace(/\u00a0/g, ' ')) { const n = c.codePointAt(0); if (n >= 32 && n < 127) r.push(n); else if (acentos && P850[c]) r.push(P850[c]); else { const k = simples(c).charCodeAt(0); r.push(k >= 32 && k < 127 ? k : c === 'º' ? 111 : 63) } } return r }
export function escpos(doc, { acentos = true, gaveta = false, cortar = true } = {}) {
  const b = [27, 64, 27, 116, 2]
  if (gaveta) b.push(27, 112, 0, 25, 250)
  if (doc.economizar) b.push(27, 51, 26)
  for (const l of doc.linhas) {
    if (l.logo) { const { w, h, bits } = l.logo, d = Uint8Array.from(atob(bits), (c) => c.charCodeAt(0)); b.push(27, 97, 1, 29, 118, 48, 0, (w / 8) & 255, (w / 8) >> 8, h & 255, h >> 8, ...d, 10, 27, 97, 0); continue }
    b.push(27, 69, l.n ? 1 : 0, 29, 33, l.g ? 1 : 0, ...bytesTexto(l.s, acentos), 10)
  }
  b.push(27, 69, 0, 29, 33, 0, 27, 100, doc.economizar ? 3 : 5); if (cortar) b.push(29, 86, 66, 0)
  return Uint8Array.from(b)
}
export function logoValida(l) { return !!l && Number.isInteger(l.w) && Number.isInteger(l.h) && l.w % 8 === 0 && l.w >= 32 && l.w <= 576 && l.h >= 8 && l.h <= 300 && typeof l.bits === 'string' && /^[A-Za-z0-9+/]+=*$/.test(l.bits) && atob(l.bits).length === (l.w / 8) * l.h }

// ------------------------------------------------ etiquetas
const LG = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
const inv = (s) => [...s].map((c) => (c === '1' ? '0' : '1')).join('')
/** barras do EAN-13 em 95 módulos */
export function ean13(c) { if (!/^\d{13}$/.test(c) || dvEan(c.slice(0, 12)) !== Number(c[12])) throw new Error('Código de barras inválido.'); let r = '101'; for (let i = 1; i < 7; i++) { const l = LG[c[i]]; r += PAR[c[0]][i - 1] === 'L' ? l : [...inv(l)].reverse().join('') } r += '01010'; for (let i = 7; i < 13; i++) r += inv(LG[c[i]]); return r + '101' }
const z = (s) => String(s).replace(/[\^~\\]/g, ' ')
// Etiqueta de processado: reúne RDC Anvisa 727/2022, Portaria IVISA-Rio 2/2020, regra do Inmetro para peso no ponto de venda e Lei 10.674/2003.
const FUSO_ET = -3 * 3600e3, d2 = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const local = (em) => new Date(new Date(em).getTime() + FUSO_ET).toISOString()
export const formataCnpj = (c) => String(c).replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5')
/** ingredientes do maior para o menor peso; com um só, a lista é dispensada */
export const listaIngredientes = (f) => f.ingredientes || (f.insumos.length > 1 ? [...f.insumos].sort((a, b) => b.qtd - a.qtd).map((i) => i.nome.toLowerCase()).join(', ') : '')
/** o que impede a etiqueta de sair. Lista vazia = pode imprimir */
export function faltaNaEtiqueta({ empresa, ficha, lote, hoje, unidade }) {
  const r = []
  if (!empresa?.razao || !empresa?.cnpj || !empresa?.endereco) r.push('razão social, CNPJ e endereço da loja')
  if (!ficha.gluten) r.push('se contém glúten')
  if (unidade === 'un' && !ficha.pesoG) r.push('peso líquido da bandeja')
  if (!lote) r.push('registrar a produção, que dá data, hora e lote'); else if (!lote.validade) r.push('data de validade'); else if (lote.validade < hoje) r.push(`lote dentro da validade: o ${lote.lote} venceu em ${d2(lote.validade)} e não pode ganhar nova data`)
  return r
}
export function dadosProcessado({ empresa, ficha, lote }) {
  const l = local(lote.em), ing = listaIngredientes(ficha)
  return {
    destaque: [['VALIDADE', d2(lote.validade)], ['FRACIONADO EM', `${d2(l)} ${l.slice(11, 16)}`], ['LOTE', lote.lote]],
    textos: [
      { t: ficha.gluten === 'sim' ? 'CONTÉM GLÚTEN' : 'NÃO CONTÉM GLÚTEN', n: 1 }, ficha.alergicos && { t: `ALÉRGICOS: CONTÉM ${ficha.alergicos.toUpperCase()}.`, n: 1 }, ing && { t: `Ingredientes: ${ing.replace(/\.$/, '')}.` },
      { t: `Conservar refrigerado de ${ficha.tempMin} °C a ${ficha.tempMax} °C.${ficha.conservacao ? ' ' + ficha.conservacao.replace(/\.?$/, '.') : ''}` }, { t: `Fracionado por ${empresa.razao}, CNPJ ${formataCnpj(empresa.cnpj)}. ${empresa.endereco}. Produto brasileiro.` },
    ].filter(Boolean),
  }
}
const larg = (t, s, n) => { let x = 0; for (const c of t) x += /[A-ZÀ-Ý]/.test(c) ? .67 : /\d/.test(c) ? .6 : /[ .,:;il°|/()-]/.test(c) ? .32 : .56; return x * s * (n ? 1.05 : 1) }
const quebra = (t, s, L, n) => { const r = []; let a = ''; for (const p of t.split(' ')) { const x = a ? a + ' ' + p : p; if (a && larg(x, s, n) > L) { r.push(a); a = p } else a = x } r.push(a); return r }
/** posições em pontos de 203 dpi, iguais na tela, no navegador e na ZPL. Em cima, o que vende; no meio, datas e lote; embaixo, o texto legal. Nada obrigatório é cortado: ou cabe, ou avisa. */
export function layoutEtiqueta(e, { w, h }) {
  if (w < 60 || h < 40) throw new Error('Esta etiqueta é pequena para os dados obrigatórios. Use 60 × 40 mm ou maior.')
  const W = w * 8, H = h * 8, gr = h >= 60 && w >= 80, m = gr ? 16 : 12, L = W - 2 * m, itens = [], caixas = [], mod = e.codigo ? (gr ? 3 : 2) : 0, bh = e.codigo ? (gr ? 50 : 30) : 0, chao = H - 8 - (bh ? bh + 26 : 0)
  const cabe = (t, s, larguraMax, n) => { while (s > 14 && larg(t, s, n) > larguraMax) s--; return s }, põe = (x, y, s, t, n) => itens.push({ x, y, s, t, n })
  const lg = LOGO_ETIQUETA[gr ? 80 : 60], logo = { ...lg, x: W - m - lg.w, y: gr ? 10 : 7 }, Ln = L - lg.w - 14
  let y = gr ? 12 : 8, s = gr ? 46 : 30, ns = [e.nome]
  while (larg(e.nome, s, 1) > Ln && s > (gr ? 36 : 26)) s--
  if (larg(e.nome, s, 1) > Ln) { s = gr ? 28 : 18; ns = quebra(e.nome, s, Ln, 1); if (ns.length > 2) throw new Error('O nome é comprido demais para a etiqueta. Encurte o nome do produto.') }
  ns.forEach((t, i) => põe(m, y + (ns.length === 1 ? Math.round((lg.h - s) / 2) : 0) + Math.round(i * s * 1.02), s, t, 1)); y += Math.max(lg.h, ns.length * s) + (gr ? 10 : 5)
  if (e.preco) { // preço em quadro; peso e preço por kg ao lado
    const a = gr ? 84 : 52, lp = Math.round(L * .46), xp = W - m - lp, k = gr ? 18 : 14, col = Math.floor((L - lp - 8) / (e.unitario ? 2 : 1))
    caixas.push({ x: xp, y, w: lp, h: a, e: gr ? 4 : 3 }); const sp = cabe(e.preco, gr ? 70 : 44, lp - 24, 1); itens.push({ x: xp, y: y + Math.round((a - sp) / 2), s: sp, t: e.preco, n: 1, meio: lp })
    ;[['PESO LÍQUIDO', e.peso], e.unitario && ['PREÇO POR KG', e.unitario.replace('/kg', '')]].filter(Boolean).forEach(([r, v], i) => { const x = m + i * col; põe(x, y + 4, cabe(r, k, col - 6, 1), r, 0); põe(x, y + 4 + Math.round(k * 1.35), cabe(v, gr ? 38 : 25, col - 8, 1), v, 1) }); y += a + (gr ? 10 : 5)
  }
  if (e.destaque) {
    const a = gr ? 60 : 38, ps = [.3, .46, .24]; let x = m; caixas.push({ x: m, y, w: L, h: a, e: 2 })
    e.destaque.forEach(([r, v], i) => { const lc = Math.round(L * ps[i]); if (i) caixas.push({ x, y, w: 2, h: a, e: 2 }); põe(x + 9, y + (gr ? 7 : 4), gr ? 16 : 13, r, 0); põe(x + 9, y + (gr ? 26 : 18), cabe(v, gr ? 29 : 18, lc - 16, 1), v, 1); x += lc }); y += a + (gr ? 9 : 5)
  }
  for (let f = e.codigo ? (gr ? 24 : 18) : gr ? 34 : 26; ; f--) {
    if (f < 13) throw new Error('Os dados obrigatórios não couberam. Use a etiqueta de 80 × 60 mm ou encurte ingredientes e endereço.') // 13 pontos = letra com mais de 1 mm
    const ls = e.textos.flatMap((b) => quebra(b.t, f, L, b.n).map((t) => ({ t, n: b.n }))), passo = Math.round(f * 1.14)
    if (y + ls.length * passo <= chao && ls.every((l) => larg(l.t, f, l.n) <= L)) { ls.forEach((l, i) => põe(m, y + i * passo, f, l.t, l.n)); return { W, H, itens, caixas, logo, letraMm: (Math.min(...itens.map((i) => i.s)) * .72) / 8, barra: bh && { x: Math.round((W - 95 * mod) / 2), y: H - bh - 30, h: bh, mod } } }
  }
}
const hexa = (b64) => [...atob(b64)].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase()
/** ZPL para impressora de etiqueta de 203 dpi (8 pontos por mm) */
export function zpl(e, { w = 60, h = 40, copias = 1 } = {}) {
  const fim = `^PQ${Math.min(500, Math.max(1, copias))}^XZ`
  if (e.textos) { const l = layoutEtiqueta(e, { w, h }); return `^XA^CI28^PW${l.W}^LL${l.H}^LH0,0^FO${l.logo.x},${l.logo.y}^GFA,${(l.logo.w / 8) * l.logo.h},${(l.logo.w / 8) * l.logo.h},${l.logo.w / 8},${hexa(l.logo.bits)}^FS${l.caixas.map((c) => `^FO${c.x},${c.y}^GB${c.w},${c.h},${c.e}^FS`).join('')}${l.itens.map((i) => { const a = `^A0N,${i.s},${Math.round(i.s * .95)}${i.meio ? `^FB${i.meio},1,0,C` : ''}^FD${z(i.t)}^FS`; return `^FO${i.x},${i.y}${a}${i.n ? `^FO${i.x + 1},${i.y}${a}` : ''}` }).join('')}${l.barra ? `^FO${l.barra.x},${l.barra.y}^BY${l.barra.mod}^BEN,${l.barra.h},Y,N^FD${e.codigo.slice(0, 12)}^FS` : ''}${fim}` }
  const W = w * 8, H = h * 8, m = 12, L = W - 2 * m, f = (k) => Math.max(16, Math.round(H * k)), mod = Math.min(3, Math.max(1, Math.floor(L / 105))), bh = Math.round(H * .24), dir = e.peso ? `^FO${m},${f(.36)}^A0N,${f(.1)},${f(.1)}^FD${z(e.peso)} x ${z(e.unitario)}^FS` : ''
  return `^XA^CI28^PW${W}^LL${H}^LH0,0^FO${m},${f(.05)}^A0N,${f(.13)},${f(.12)}^FB${L},2,0,L^FD${z(e.nome)}^FS${dir}^FO${m},${f(e.peso ? .47 : .36)}^A0N,${f(.2)},${f(.19)}^FD${z(e.preco)}^FS^FO${Math.round((W - 95 * mod) / 2)},${H - bh - f(.1)}^BY${mod}^BEN,${bh},Y,N^FD${e.codigo.slice(0, 12)}^FS${fim}`
}
