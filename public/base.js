// Mega Hortifruti · peças comuns das telas
import { LOGO } from './nucleo/logo.js'
import { ICONES } from './icones.js'
import { novoId, guardaSegura, guardaJson } from './api.js'
import * as RA from './rascunhos.js'
import { diaDe, somaDias } from './nucleo/motor.js'
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
class Html { constructor(s) { this.s = s } toString() { return this.s } }
/** só para marcação escrita no próprio código, nunca para dados */
const val = (v) => (v instanceof Html ? v.s : Array.isArray(v) ? v.map(val).join('') : v == null || v === false || v === true ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]))
/** todo valor é escapado; só outro h`` entra como marcação */
export const h = (s, ...v) => new Html(s.reduce((t, x, i) => t + val(v[i - 1]) + x))
h.cru = (s, ...v) => new Html(s.reduce((t, x, i) => t + v[i - 1] + x))
export const $ = (q, r = document) => r.querySelector(q)
export const $$ = (q, r = document) => [...r.querySelectorAll(q)]
export const pinta = (el, x) => { el.innerHTML = val(x); return el }

const nf = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const R = (c) => nf.format((c ?? 0) / 100) // espaço que não quebra: o R$ nunca se separa do valor
export const Q = (q, un) => (un === 'un' ? (q / 1000).toLocaleString('pt-BR') + '\u00a0un' : (q / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + '\u00a0kg')
export const pct = (x) => (x == null ? '—' : x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%')
export const hora = (em) => new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
export const data = (d) => (d ? d.slice(0, 10).split('-').reverse().slice(0, 2).join('/') : '—')
export const quando = (em) => data(diaDe(em)) + ' ' + hora(em)
export const hoje = () => diaDe(Date.now())
/** "12,50" → 1250 · "1.250" → 125000 · inválido → null */
export function lerDinheiro(s) { s = String(s ?? '').replace(/[R$\s]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(s); return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0) : null }
/** "1,25" ou "1.250" kg → 1250 milésimos; unidade só inteira */
export function lerQtd(s, un = 'kg') { const m = /^(\d{1,6})(?:[.,](\d{1,3}))?$/.exec(String(s ?? '').trim()); if (!m || (un === 'un' && Number(m[2] ?? 0))) return null; return Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0') || 0) }
export const paraCampo = (c) => (c / 100).toFixed(2).replace('.', ',')
export const qtdCampo = (q, un) => (un === 'un' ? String(q / 1000) : (q / 1000).toFixed(3).replace('.', ','))

export const Qc = (q, un) => (q / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + '\u00a0' + un
export const DEDO = matchMedia('(pointer:coarse)').matches
/** iPhone: o teclado cobre a página em vez de encolher. As janelas sobem para ficar sempre acima dele. */
if (globalThis.visualViewport) { const v = visualViewport, r = document.documentElement, mede = () => { const tecla = Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)), aberto = innerHeight - v.height > 120 && v.scale < 1.05; r.classList.toggle('tecla', aberto); r.style.setProperty('--tecla', (aberto ? tecla : 0) + 'px'); r.style.setProperty('--visivel', aberto ? Math.round(v.height) + 'px' : '100dvh') }; v.addEventListener('resize', mede); v.addEventListener('scroll', mede) }
document.addEventListener('focusin', (e) => { if (DEDO && e.target.closest('dialog') && e.target.matches('input,select,textarea')) setTimeout(() => e.target.isConnected && e.target.scrollIntoView({ block: 'nearest' }), 350) })
export const cel = () => matchMedia('(max-width:800px)').matches
export const ic = (n, cheio) => h`<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><path d="${ICONES[cheio ? n + '_' : n] ?? ICONES[n]}"/></svg>`
const P = (d, x = '') => `<path fill="currentColor" fill-rule="evenodd" ${x} d="${d}"/>`
const LOGO_SVG = `<svg viewBox="0 0 ${LOGO.w} ${LOGO.h}" role="img" aria-label="Mega Hortifruti"><path class="lg-s" d="${LOGO.s}"/><path fill="#fff" fill-rule="evenodd" d="${LOGO.m}"/>${P(LOGO.t, `transform="translate(${LOGO.tx} ${LOGO.ty})"`)}</svg>`
/** logo deitada: barras, menu e janelas */
export const marca = h`<span class="marca">${h.cru`${LOGO_SVG}`}</span>`
export const LOGO_NOME = h.cru`<svg class="lgn" viewBox="0 0 ${LOGO.tw} ${LOGO.th}" role="img" aria-label="Mega Hortifruti">${P(LOGO.t)}</svg>`
/** menu escuro do computador: mascote colorido ao lado do nome */
export const marcaMenu = h`<span class="marca lad"><img src="/icones/mascote.webp" alt="" width="426" height="479">${LOGO_NOME}</span>`
/** logo em pé com o mascote colorido: entrada, PIN e atualização. Sem a foto, fica o nome. */
export const marcaGrande = h`<span class="marca pe"><img src="/icones/mascote.webp" alt="" width="426" height="479">${h.cru`<svg viewBox="0 0 ${LOGO.tw} ${LOGO.th}" role="img" aria-label="Mega Hortifruti">${P(LOGO.t)}</svg>`}</span>`

export function avisar(msg, erro = false) { const a = document.createElement('div'); a.className = 'aviso' + (erro ? ' er' : ''); a.textContent = msg; const alvo = $$('dialog[open]').at(-1); ($('#avisos')).append(a); if (alvo) { a.style.position = 'fixed'; a.style.cssText += ';top:14px;left:50%;transform:translateX(-50%);z-index:99;animation:none;width:min(460px,calc(100vw - 24px))'; alvo.append(a) } setTimeout(() => a.remove(), erro ? 6000 : 3000) }
/** Janela com formulário. aoEnviar recebe (campos, janela). O mesmo id é reusado se a rede falhar no meio: não duplica. */
export function janela(titulo, corpo, { aoEnviar, largo, aoFechar, rasc } = {}) {
  const d = document.createElement('dialog'); d.className = largo ? 'l' : ''
  pinta(d, h`<form method="dialog" novalidate><div class="dt"><h2>${titulo}</h2><button type="button" class="x" data-fecha aria-label="Fechar">${ic('fecha')}</button></div>${corpo}</form>`)
  d.cmdId = novoId(); d.tabIndex = -1; document.body.append(d); d.showModal()
  d.addEventListener('close', () => { for (const a of $$('.aviso', d)) { a.style.cssText = 'animation:none'; $('#avisos').append(a) } d.remove(); aoFechar?.() }); d.addEventListener('click', (e) => { if (e.target.closest('[data-fecha]')) { ra?.desistiu(); d.close() } }); d.addEventListener('cancel', () => ra?.desistiu())
  const ra = aoEnviar && rasc !== false && (rasc || RA.contexto.atual) ? ligarRascunho(d, titulo, rasc || {}) : null
  d.addEventListener('submit', async (e) => {
    if (e.target !== d.firstElementChild) return
    e.preventDefault(); if (!aoEnviar || d.ocupado) return
    d.ocupado = true; const bt = e.submitter; if (bt) bt.disabled = true
    ra?.enviando()
    try { if ((await aoEnviar(Object.fromEntries(new FormData(e.target, bt)), d)) !== false) { ra?.salvou(); d.close() } } catch (x) { if (!x.rede) ra?.naoFoi(); avisar(x.message, true) } finally { d.ocupado = false; if (bt) bt.disabled = false }
  })
  // no celular o foco fica na janela: o teclado só sobe quando a pessoa toca no campo
  const f = $('[autofocus]', d) ?? $('input:not([type=hidden]),select', d); if (DEDO && f?.inputMode !== 'none') d.focus(); else { f?.focus(); f?.select?.() }
  return d
}
/** guarda o que se digita na janela e, se ela não chegou a ser salva, oferece continuar */
function ligarRascunho(d, titulo, { abrir = RA.contexto.atual, ler, por }) {
  const f = d.firstElementChild, C = RA.chaveDe(titulo, abrir), v = RA.achar(C); let fim = false, mexeu = false; if (!RA.temCampos(f) && !ler) return null
  const guardar = () => { if (!fim) RA.guardar({ chave: C, titulo, abrir, campos: RA.copiar(f), linhas: ler?.(), id: d.cmdId, enviou: d.enviou }) }, tira = () => $('.rasc', f)?.remove()
  const volta = () => { tira(); if (v.enviou) { d.cmdId = v.id; d.enviou = true } RA.devolver(f, v.campos); if (v.linhas && por) por(v.linhas); RA.devolver(f, v.campos.filter((x) => x[2] !== 1)); guardar() }
  const mudou = () => { mexeu = true; setTimeout(guardar) }
  d.addEventListener('input', (e) => { if (e.isTrusted) tira(); mudou() }); d.addEventListener('change', mudou); d.addEventListener('click', (e) => { if (ler && e.target.closest('[data-rm],[data-mais]')) mudou() })
  if (v && RA.contexto.auto === C) { RA.contexto.auto = null; setTimeout(volta); avisar(v.enviou ? 'Este envio pode já ter sido salvo. Enviar de novo não duplica.' : 'Voltamos com o que você tinha digitado.') }
  else if (v) { const n = document.createElement('div'); n.className = 'nota rasc'; pinta(n, h`<span>Você começou isto em ${quando(v.em)} e não terminou.</span><div class="lin"><button type="button" class="b m" data-volta>Continuar</button><button type="button" class="b s m" data-larga>Descartar</button></div>`); $('.dt', f).after(n); $('[data-volta]', n).onclick = volta; $('[data-larga]', n).onclick = () => { tira(); RA.apagar(C) } }
  return { enviando: () => { d.enviou = true; if (mexeu) guardar() }, naoFoi: () => { d.enviou = false; if (mexeu) guardar() }, salvou: () => { fim = true; RA.apagar(C) }, desistiu: () => { fim = true; RA.mudar(C, { fechou: true }) } }
}
export const cod = (plu) => String(plu).padStart(2, '0')
export const campo = (rotulo, nome, valor = '', x = {}) => h`<label class="campo">${rotulo}<input name="${nome}" value="${valor}" ${x.foco ? h`autofocus` : ''} ${x.tipo ? h`type="${x.tipo}"` : ''} ${x.num ? h`inputmode="decimal"` : ''} ${x.max ? h`maxlength="${x.max}"` : ''} placeholder="${x.dica ?? ''}" autocomplete="off">${x.ajuda ? h`<small>${x.ajuda}</small>` : ''}</label>`
export const escolha = (rotulo, nome, ops, atual) => h`<label class="campo">${rotulo}<select name="${nome}">${ops.map(([v, t]) => h`<option value="${v}" ${v === atual ? h`selected` : ''}>${t}</option>`)}</select></label>`
export const obriga = (v, msg) => { if (v == null || v === '') throw new Error(msg); return v }

/** Aprovação de ação sensível. Mostra o que muda, pede motivo e, se quem opera não é gerente, o PIN de um. Vale para uma ação só. */
export function autorizar(api, acao, titulo, { linhas = [], motivo } = {}) {
  const precisa = api.eu.papel === 'operador'; if (!precisa && !motivo) return Promise.resolve({})
  return new Promise((ok, nao) => { let feito = false
    janela(titulo, h`${linhas.length ? h`<div class="c">${linhas.map(([a, b]) => h`<div class="kv"><span class="mu">${a}</span><b class="n">${b}</b></div>`)}</div>` : ''}${motivo ? escolha('Motivo', 'mot', [...motivo, 'Outro'].map((m) => [m, m])) : ''}${motivo ? campo('Detalhe (se for outro)', 'det') : ''}${precisa ? h`<p class="mu pq">O gerente digita o código ou e-mail e o PIN. Vale só para esta ação.</p><div class="g2">${campo('Código do gerente', 'codigo')}${campo('PIN', 'pin', '', { num: 1, max: 6, tipo: 'password' })}</div>` : ''}<div class="lin f"><button class="b">${precisa ? 'Autorizar' : 'Confirmar'}</button></div>`, {
      aoEnviar: async (c) => { if (motivo && c.mot === 'Outro' && !c.det.trim()) throw new Error('Descreva o motivo.'); const m = motivo ? [c.mot === 'Outro' ? '' : c.mot, c.det.trim()].filter(Boolean).join(': ') : ''
        const x = precisa ? await api.autorizar(c.codigo.trim(), c.pin, acao, [titulo, ...linhas.map((l) => l.join(' ')), m].filter(Boolean).join(' · ')) : {}; feito = true; ok({ autorizacao: x.autorizacao, motivo: m }) }, aoFechar: () => feito || nao(Object.assign(new Error('Ação não autorizada.'), { cancelado: true })) }) })
}
/** a própria pessoa confirma quem é: abertura e fechamento do caixa */
export function confirmarPin(api, acao, titulo, texto) {
  return new Promise((ok, nao) => { let feito = false; const d = janela(titulo, h`<p class="mu">${texto}</p>${pinPad('Confirmar')}`, { aoEnviar: async (c) => { try { const x = await api.confirmar(c.pin, acao); feito = true; ok(x.autorizacao) } catch (x) { limpaPin(d); throw x } }, aoFechar: () => feito || nao(Object.assign(new Error('Confirmação cancelada.'), { cancelado: true })) }); ligaPin(d) })
}
/** PIN com bolinhas e teclado, como a tela de bloqueio do celular */
export const pinPad = (rotulo) => h`<div class="pin"><input name="pin" type="password" inputmode="none" maxlength="6" autocomplete="off" aria-label="PIN de 6 números"><div class="bol" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(() => h`<i></i>`)}</div><div class="tcl">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => h`<button type="button" data-t="${n}">${n}</button>`)}<span></span><button type="button" data-t="0">0</button><button type="button" data-t="x" class="ap" aria-label="Apagar">${ic('apaga')}</button></div><button class="b" hidden>${rotulo}</button></div>`
const bolas = (r) => { const i = $('.pin input', r); $$('.bol i', r).forEach((b, n) => b.classList.toggle('on', n < i.value.length)); if (i.value.length === 6) i.form.requestSubmit() }
export function ligaPin(r) { const i = $('.pin input', r); i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); bolas(r) }); $('.tcl', r).addEventListener('click', (e) => { const t = e.target.closest('[data-t]')?.dataset.t; if (!t) return; i.value = t === 'x' ? i.value.slice(0, -1) : (i.value + t).slice(0, 6); bolas(r) }); if (matchMedia('(pointer:fine)').matches) i.focus() }
export function limpaPin(r) { const i = $('.pin input', r); if (i) { i.value = ''; bolas(r); $('.pin', r).classList.add('nao'); setTimeout(() => $('.pin', r)?.classList.remove('nao'), 400) } }
/** teclado de números para peso e dinheiro no celular: digita da direita para a esquerda, sem vírgula */
export const teclado = () => (matchMedia('(pointer:coarse)').matches ? h`<div class="tcl num">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '00', 0].map((n) => h`<button type="button" data-n="${n}">${n}</button>`)}<button type="button" data-n="x" class="ap" aria-label="Apagar">${ic('apaga')}</button></div>` : '')
document.addEventListener('click', (e) => { const b = e.target.closest('.tcl.num [data-n]'); if (!b) return; const i = $('[data-casas]', b.closest('form')); if (!i) return; const c = Number(i.dataset.casas); let d = i.dataset.novo ? i.value.replace(/\D/g, '').replace(/^0+/, '') : ''; i.dataset.novo = 1; d = b.dataset.n === 'x' ? d.slice(0, -1) : (d + b.dataset.n).replace(/^0+/, '').slice(0, 8); d = d.padStart(c + 1, '0'); i.value = d.slice(0, -c) + ',' + d.slice(-c); i.dispatchEvent(new Event('input', { bubbles: true })) })
/** depósito → banca. Usada no caixa e na retaguarda. */
export async function reporBanca(api, pronto) {
  let ls; try { ls = await api.consultar('banca', { hoje: hoje() }) } catch (x) { return avisar(x.message, true) }
  if (!ls.length) return avisar('O depósito está vazio no sistema.')
  janela('Levar do depósito para a banca', h`<p class="mu">Já vem com a sugestão para um dia de venda. Corrija para o que você levou.</p><div>${ls.map((p) => h`<label class="kv"><span><b>${p.nome}</b><div class="mu pq">Banca ${Q(p.banca, p.unidade)} · depósito ${Q(p.deposito, p.unidade)}</div></span><span><input class="qtdb" name="${p.id}" inputmode="decimal" value="${p.sugerido ? qtdCampo(p.sugerido, p.unidade) : ''}" aria-label="Quantidade de ${p.nome}"> ${p.unidade}</span></label>`)}</div><div class="lin f"><button class="b">Confirmar reposição</button></div>`, { aoEnviar: async (f, d) => {
    const itens = ls.filter((p) => f[p.id].trim()).map((p) => { const q = lerQtd(f[p.id], p.unidade); if (q == null || q > p.deposito) throw new Error(`Confira ${p.nome}: o depósito tem ${Q(p.deposito, p.unidade)}.`); return { produtoId: p.id, qtd: q } }).filter((i) => i.qtd)
    if (!itens.length) throw new Error('Informe ao menos um produto.'); await api.comandar('estoque.transferir', { de: 'deposito', para: 'loja', itens }, undefined, d.cmdId); avisar(`${itens.length} produto(s) na banca.`); pronto?.() } })
}
/** arte padrão da marca: aparece quando não há foto ou ela falha */
export const artePadrao = () => h`<svg class="arte" viewBox="0 0 300 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mega Hortifruti"><defs><radialGradient id="ap" cx=".5" cy=".45" r=".7"><stop stop-color="#0f6b3e"/><stop offset="1" stop-color="#01381E"/></radialGradient><pattern id="ao" width="260" height="260" patternUnits="userSpaceOnUse"><image href="/icones/onca.svg" width="260" height="260"/></pattern></defs><rect width="300" height="900" fill="url(#ap)"/><rect width="300" height="900" fill="url(#ao)"/><image href="/icones/onca-e.svg" x="-20" y="704" width="150" height="196"/><image href="/icones/onca-d.svg" x="170" y="704" width="150" height="196"/><image href="/icones/mascote.webp" x="28" y="270" width="244" height="275"/>${h.cru`<path fill="#fff" fill-rule="evenodd" transform="translate(${150 - LOGO.tw * .128} 572) scale(.256)" d="${LOGO.t}"/>`}</svg>`
const VER = { '&': '&amp;', '<': '&lt;' }
/** prévia fiel: mesma quebra de linha que vai para a bobina */
export const verDocumento = (d) => h.cru`<div class="papel l${d.largura}${d.economizar ? ' eco' : ''}">${d.linhas.map((l) => (l.logo ? `<img alt="" src="${logoImagem(l.logo)}">` : `<div class="${l.n ? 'n1 ' : ''}${l.g ? 'g1' : ''}">${l.s.replace(/[&<]/g, (c) => VER[c]) || ' '}</div>`)).join('')}</div>`
const lgs = new Map()
export function logoImagem(l) { if (!lgs.has(l.bits)) { const c = document.createElement('canvas'); c.width = l.w; c.height = l.h; const x = c.getContext('2d'), im = x.createImageData(l.w, l.h), b = atob(l.bits); for (let i = 0; i < l.w * l.h; i++) { const p = b.charCodeAt(i >> 3) & (128 >> (i & 7)); im.data.set(p ? [0, 0, 0, 255] : [255, 255, 255, 255], i * 4) } x.putImageData(im, 0, 0); lgs.set(l.bits, c.toDataURL()) } return lgs.get(l.bits) }
/** pelo navegador: abre a caixa de impressão, ou imprime direto na janela instalada do caixa */
/** cartazes: espera as imagens ficarem prontas antes de abrir a impressão */
export async function imprimirFolhas(conteudo, pagina) { if (globalThis.BOMMIX_API) return avisar('A impressão não funciona na demonstração.'); pinta($('#cupom'), conteudo); await Promise.all($$('#cupom img').map((i) => i.decode().catch(() => {}))); imprimir(null, pagina) }
export function imprimir(conteudo, pagina = 'margin:0') { if (globalThis.BOMMIX_API) return avisar('A impressão funciona no computador do caixa.'); if (conteudo) pinta($('#cupom'), conteudo); let st = $('#pagina'); if (!st) { st = document.createElement('style'); st.id = 'pagina'; document.head.append(st) } st.textContent = `@media print{@page{${pagina}}}`; setTimeout(() => print(), 80) }
export const PER = { hoje: 'Hoje', ontem: 'Ontem', d7: '7 dias', d28: '28 dias' }
export function periodo(k) { const t = hoje(); return k === 'ontem' ? { de: somaDias(t, -1), ate: somaDias(t, -1) } : k === 'd7' ? { de: somaDias(t, -6), ate: t } : k === 'd28' ? { de: somaDias(t, -27), ate: t } : { de: t, ate: t } }
export const NOME_METODO = { dinheiro: 'Dinheiro', pix: 'Pix', debito: 'Débito', credito: 'Crédito' }
export { guardaSegura, guardaJson }

/** o que o dono precisa saber sobre a ligação da loja com o online */
export const fraseSinc = (s) => !s ? '' : h`<p class="nota ${s.desligado || s.recusados || s.atualizar ? 'er' : s.pendentes || s.erro ? '' : 'ok'}">${s.desligado ? 'Este computador foi desligado do online. O caixa continua vendendo, mas nada sobe.' : s.atualizar ? 'Atualize o Mega Hortifruti deste computador: o online está numa versão mais nova.' : s.pendentes ? `${s.pendentes} ${s.pendentes === 1 ? 'lançamento espera' : 'lançamentos esperam'} a internet. ${s.erro ? 'Sobem sozinhos quando ela voltar.' : 'Subindo agora.'}` : s.erro ? 'Sem internet. O caixa funciona normalmente.' : 'Loja e celular estão iguais.'}${s.ultima ? ' Última troca: ' + quando(s.ultima) + '.' : ''}${s.recusados ? ` ${s.recusados} não ${s.recusados === 1 ? 'entrou' : 'entraram'}: veja os avisos no início.` : ''}</p>`
