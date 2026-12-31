// Mega Hortifruti · frente de caixa
import { cod, h, $, $$, pinta, R, Q, hora, lerDinheiro, lerQtd, paraCampo, qtdCampo, janela, campo, escolha, avisar, autorizar, imprimir, obriga, ic, marca, quando, reporBanca, artePadrao, confirmarPin, teclado, verDocumento, cel, Qc, NOME_METODO, guardaSegura, guardaJson, fraseSinc } from './base.js'
import { novoId, Fila } from './api.js'
import { totalItem, divR, METODOS, promoEm } from './nucleo/motor.js'
import { lerEtiqueta } from './nucleo/balanca.js'
import { montar } from './nucleo/documentos.js'
import { pluInterno } from './nucleo/balanca.js'
import * as RA from './rascunhos.js'
import { arte } from './arte.js'
import { balanca, ESTADO } from './gestor-balanca.js'

const term = () => api.terminal ?? 'Caixa 1'
const G = { get: (k, p) => guardaJson(guardaSegura, 'bommix.' + k, p), set: (k, v) => guardaSegura.setItem('bommix.' + k, JSON.stringify(v)) }
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
let api, fila, base, sessao, v, sel = null, sug = [], sugN = 0, raiz, relogio, relogio2
const vazia = () => ({ itens: [], descontoCent: 0, autorizacao: undefined })
const bruto = () => v.itens.reduce((t, i) => t + i.totalCent, 0), total = () => bruto() - v.descontoCent
const sairPara = () => (api.eu.papel === 'operador' ? '#sair' : '#inicio')
const guardar = () => { v.em = new Date().toISOString(); G.set('rascunho', v) }

export function obterFila(a) { if (!fila) { fila = new Fila({ enviar: (it) => a.enviar(it), aoMudar: () => { if (raiz?.isConnected) topo() } }); setInterval(() => fila.itens.length && a.eu && fila.processar(), 4000) } return fila }
function mandar(tipo, dados, autorizacao) { const cmd = { id: novoId(), tipo, em: new Date().toISOString(), por: api.eu.id, dados }; fila.por({ cmd, autorizacao }); fila.processar().then(() => { if (!fila.itens.length) atualizar() }); return cmd.id }

/** põe o preço de promoção nos produtos, pelo relógio do caixa: começa e termina na hora certa mesmo sem internet */
function promover() { const l = base?.promocoes ?? [], t = new Date().toISOString(); for (const p of base?.produtos ?? []) { const cheio = p.cheioCent ?? p.precoCent, x = promoEm(l, p.id, t); if (x && x.precoCent < cheio) Object.assign(p, { cheioCent: cheio, precoCent: x.precoCent, promo: x.nome || 'Promoção' }); else { p.precoCent = cheio; delete p.cheioCent; delete p.promo } } }
async function atualizar() {
  try { const b = await api.consultar('pdv', { terminal: term() }); base = b; G.set('base', b); if (!fila.itens.length) { sessao = b.sessao; G.set('sessao', sessao) } } catch (x) { if (!x.rede) throw x }
  promover(); verImpressoes(); if (raiz?.isConnected) { topo(); rapidos() }
}
let semPapel = []
const minhaImp = () => base?.config.impressao?.[term()] ?? {}
async function verImpressoes() { if (!minhaImp().impressora) return; try { const n = (await api.impressoes({ terminal: term() })).pendentes; if (n.length !== semPapel.length) { semPapel = n; topo() } semPapel = n } catch { /* sem servidor */ } }
export async function abrirPdv(el, a) {
  api = a; raiz = el; obterFila(a)
  if (!api.terminal) return telaAparelho()
  base = G.get('base', null); sessao = G.get('sessao', null); v = G.get('rascunho', null) ?? vazia(); sel = null
  await fila.processar(); await atualizar()
  if (!base) return pinta(el, h`<div class="ent"><div class="c pilha"><h2>O caixa precisa do servidor na primeira vez</h2><p class="mu">Abra o sistema no computador da loja e tente de novo.</p><a class="b" href="">Tentar de novo</a></div></div>`)
  if (!sessao) return telaAbrir()
  RA.contexto.atual = null; tela(); recuperar(); balanca.ouvintes.add(aoPesar); balanca.iniciar()
  clearInterval(relogio); relogio = setInterval(() => raiz.isConnected ? visor() : fechou(), 1000); clearInterval(relogio2); relogio2 = setInterval(() => raiz.isConnected ? atualizar().catch(() => {}) : clearInterval(relogio2), 60e3)
}
function fechou() { clearInterval(relogio); balanca.ouvintes.delete(aoPesar) }

function telaAparelho() {
  pinta(raiz, h`<div class="ent"><form>${marca}<h2>Autorizar este aparelho</h2><p class="mu">Só aparelho autorizado vende. Escolha o número deste caixa.</p>${campo('Número do caixa', 'n', api.online ? '10' : '1', { num: 1, max: 2, ajuda: api.online ? 'Pelo celular, de 10 a 99. De 1 a 9 são os computadores da loja.' : '' })}<button class="b g">Autorizar</button><a class="b s" href="${sairPara()}">Voltar</a></form></div>`)
  $('form', raiz).onsubmit = async (e) => { e.preventDefault(); try { await api.autorizarAparelho(Number(e.target.n.value)); abrirPdv(raiz, api) } catch (x) { avisar(x.message, true) } }
}
/** sem contato com o servidor por tempo demais: para de vender até validar as permissões de novo */
const horasFora = () => (api.demo ? 0 : (Date.now() - Number(guardaSegura.getItem('bommix.visto') || Date.now())) / 3600e3)
const podeVender = () => { if (horasFora() > base.config.horasOffline) throw new Error(`Mais de ${base.config.horasOffline} horas sem contato com o servidor. Religue antes de vender.`) }
function telaAbrir() {
  pinta(raiz, h`<div class="ent"><form>${marca}<h2>Abrir ${term()}</h2><label class="campo">Dinheiro para troco<input name="fundo" inputmode="decimal" value="0,00"></label><button class="b g">Abrir caixa</button><a class="b s" href="${sairPara()}">Voltar</a></form></div>`)
  const f = $('form', raiz); f.fundo.select()
  f.onsubmit = async (e) => { e.preventDefault(); const c = lerDinheiro(f.fundo.value); if (c == null) return avisar('Digite um valor como 150,00.', true)
    try { const a = base.config.pinCaixa ? await confirmarPin(api, 'caixa.abrir', 'Confirme quem está abrindo', `${api.eu.nome}, digite o seu PIN para abrir o ${term()} com ${R(c)}.`) : undefined; const s = await api.comandar('caixa.abrir', { terminal: term(), fundoCent: c }, a); sessao = { ...s, abertoPor: api.eu.nome }; G.set('sessao', sessao); await abrirPdv(raiz, api) } catch (x) { if (!x.cancelado) avisar(x.message, true) } }
}

let filtro = ''
const BT = [['rapida', 'Dinheiro exato', 'F8'], ['peso', 'Digitar peso', 'F2'], ['desconto', 'Desconto', 'F3'], ['cancelar', 'Cancelar', 'F6'], ['vendas', 'Vendas e troca', 'F7'], ['caixa', 'Caixa', 'F9']]
function tela() {
  const busca = h`<div class="bus"><input id="cod" aria-label="Produto: nome, código ou código de barras" placeholder="${cel() ? 'Buscar produto' : 'Nome, código ou bipe'}" autocomplete="off" spellcheck="false" enterkeyhint="go"><ul class="sug" hidden></ul></div>`, teclas = (l) => h`<div class="tec">${BT.filter(([a]) => l.includes(a)).map(([a, t, k]) => h`<button class="b s m" data-a="${a}">${t} <kbd>${k}</kbd></button>`)}</div>`
  pinta(raiz, cel() ? h`<div class="cx cx-cel"><header class="cx-t"></header>${busca}<div class="cats"></div><div class="rap"></div><div class="placa" aria-live="polite"></div><div class="folha" data-a="fecharCesta"><section class="cesta" data-a="nada"><div class="puxa"></div><div class="dt"><h2>Cesta</h2><button class="x" data-a="fecharCesta" aria-label="Fechar">${ic('fecha')}</button></div><div class="its"></div><div class="tot"></div>${teclas(['desconto', 'cancelar', 'rapida'])}<button class="b g pag" data-a="pagar">Finalizar venda</button></section></div><button class="barra" data-a="cesta"></button></div>`
    : h`<div class="cx"><header class="cx-t"></header><div class="cx-m">
    <section class="cx-e">${busca}<div class="rap"></div><div class="car"><div class="it cab-it" aria-hidden="true"><span></span><span>Produto</span><span class="n">Quantidade</span><span class="n">Preço</span><span class="n">Desconto</span><span class="n">Subtotal</span><span></span></div><div class="its"></div></div></section>
    <aside class="cx-d"><div class="placa" aria-live="polite"></div><div class="tot"></div><button class="b g pag" data-a="pagar">Finalizar venda <kbd>F5</kbd></button>${teclas(BT.map((x) => x[0]))}</aside><figure class="lado"></figure></div></div>`)
  lado()
  topo(); rapidos(); lista(); visor()
  const cod = $('#cod', raiz)
  cod.oninput = () => buscar(cod.value); cod.onkeydown = teclaBusca
  raiz.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b?.dataset.a === 'fecharCesta' && b.classList.contains('folha') && e.target !== b) return; if (b) acoes[b.dataset.a]?.(b.dataset); else if (!e.target.closest('input,a,dialog') && matchMedia('(pointer:fine)').matches) cod.focus() }
  if (matchMedia('(pointer:fine)').matches) cod.focus()
}
document.addEventListener('keydown', (e) => { if (!raiz?.isConnected || !$('#cod', raiz) || $('dialog[open]')) return; const a = { F2: 'peso', F3: 'desconto', F5: 'pagar', F6: 'cancelar', F7: 'vendas', F8: 'rapida', F9: 'caixa' }[e.key]; if (a) { e.preventDefault(); if (!e.repeat) acoes[a]({}) } })

/** imagem lateral: carrega à parte; se falhar, fica a arte da marca e a venda segue */
function lado() {
  const f = $('.lado', raiz), x = base.config.aparencia; if (!f || f.dataset.i === (x?.imagem ?? '')) return
  f.dataset.i = x?.imagem ?? ''; pinta(f, artePadrao()); const u = x && api.urlImagem(x.imagem); if (!u) return
  const i = new Image(); i.alt = x.alt; i.decoding = 'async'; i.onload = () => { if (f.dataset.i === x.imagem) f.replaceChildren(i) }; i.src = u
}
const topo = () => { const t = $('.cx-t', raiz); if (!t) return; lado()
  const n = fila.aguardando.length, r = fila.recusados.length, fora = !fila.rede, l = balanca.atual.estado, bal = !balanca.ligada ? ['Balança desligada', 'at'] : l === 'sem_sinal' ? ['Balança sem sinal', 'er'] : [balanca.cfg.simulador ? 'Balança simulada' : 'Balança pronta', 'ok']
  const imp = semPapel.length ? h`<button class="sel bt er" data-a="papel">${semPapel.length} sem imprimir</button>` : '', chips = h`${imp}<button class="sel bt ${bal[1]}" data-a="balanca">${bal[0]}</button><button class="sel bt ${r ? 'er' : n || fora ? 'at' : 'ok'}" data-a="fila">${r ? `${r} para revisar` : n ? `${n} na fila` : fora ? 'Sem rede' : 'Sincronizado'}</button>`
  if (cel()) return void pinta(t, h`<a class="vol" href="${sairPara()}" aria-label="Voltar">${ic('volta')}</a><div class="ti"><b>${term()}</b><button data-a="fila" class="${r || n || fora ? 'ruim' : ''}">${r ? `${r} para revisar` : n ? `${n} esperando envio` : fora ? 'Sem rede' : 'Aberto · tudo salvo'}</button></div><button class="ico" data-a="vendas" aria-label="Vendas e trocas">${ic('fiscal')}</button><button class="ico" data-a="caixa" aria-label="Caixa">${ic('caixa')}</button>`)
  pinta(t, h`${marca}<span class="quem"><b>${term()}</b><span>${base.config.endereco.split(' · ')[0]}</span><span>${api.eu.nome}</span></span><span class="sep"></span><span class="sel ok esc">Caixa aberto</span>${chips}<a class="b s m" href="${sairPara()}">Sair</a>`) }
const rapidos = () => { const el = $('.rap', raiz); if (!el) return
  const ps = base.produtos.slice().sort((a, b) => a.plu - b.plu)
  if (!cel()) return void pinta(el, ps.slice(0, 8).map((p) => h`<button data-a="prod" data-id="${p.id}" class="${sel?.p.id === p.id ? 'on' : ''}">${arte(p.nome)}<span><b>${p.nome}</b><small class="${p.promo ? 'pro' : ''}">${R(p.precoCent)}/${p.unidade}${p.promo ? h` <s>${R(p.cheioCent)}</s>` : ''}</small></span></button>`))
  const cs = [...new Set(ps.map((p) => p.categoria))]; pinta($('.cats', raiz), cs.length > 1 ? ['', ...cs].map((x) => h`<button data-a="cat" data-c="${x}" aria-pressed="${String(filtro === x)}">${x || 'Tudo'}</button>`) : '')
  const na = {}; for (const i of v.itens) na[i.produtoId] = (na[i.produtoId] ?? 0) + i.qtd
  pinta(el, ps.length ? ps.filter((p) => !filtro || p.categoria === filtro).map((p) => h`<button data-a="prod" data-id="${p.id}" class="${sel?.p.id === p.id ? 'on' : ''}">${na[p.id] ? h`<em>${Qc(na[p.id], p.unidade)}</em>` : ''}${arte(p.nome)}<b>${p.nome}</b><small><strong class="${p.promo ? 'pro' : ''}">${R(p.precoCent)}</strong>/${p.unidade}</small>${p.promo ? h`<i class="of">Promoção</i>` : ''}</button>`) : h`<div class="nada-app">${arte('Tomate')}<b>Nenhum produto ainda</b><p>Cadastre o que você vende para aparecer aqui.</p><a class="b" href="#produtos">Cadastrar produtos</a></div>`) }
const lista = () => {
  const el = $('.its', raiz); if (!el) return
  let ac = 0, dado = 0; const desc = v.itens.map((i) => { ac += i.totalCent; const ate = v.descontoCent ? divR(v.descontoCent * ac, bruto()) : 0, d = ate - dado; dado = ate; return d })
  pinta(el, v.itens.length ? v.itens.map((i, n) => h`<div class="it"><span class="plu">${n + 1}</span><b>${i.nome}${i.precoManual ? h` <span class="sel at">preço alterado</span>` : i.promo ? h` <span class="sel pro">promoção</span>` : ''}</b><span class="n q">${Q(i.qtd, i.unidade)}</span><button class="n p" data-a="preco" data-n="${n}" title="Mudar preço">${R(i.precoCent)}</button><span class="n d">${desc[n] ? '−' + R(desc[n]) : '—'}</span><strong class="n">${R(i.totalCent - desc[n])}</strong><button class="x" data-a="tirar" data-n="${n}" aria-label="Tirar ${i.nome}">${ic('fecha')}</button></div>`) : h`<div class="vazio">Escolha o produto e coloque no prato. O peso entra sozinho.</div>`)
  el.scrollTop = el.scrollHeight
  pinta($('.tot', raiz), h`<span class="mu">Total · ${v.itens.length} ${v.itens.length === 1 ? 'item' : 'itens'}${v.descontoCent ? h` · desconto ${R(v.descontoCent)}` : ''}</span><strong>${R(total())}</strong>`)
  const bar = $('.barra', raiz); if (bar) { bar.hidden = !v.itens.length; pinta(bar, h`<span class="qt">${v.itens.length}</span><span>Ver cesta</span><b>${R(total())}</b>`); if (!v.itens.length) $('.folha', raiz).classList.remove('on') }
  for (const b of $$('[data-a=pagar],[data-a=rapida],[data-a=cancelar],[data-a=desconto]', raiz)) b.disabled = !v.itens.length
}
let retomada = false // só pergunta uma vez por abertura do app
export const vendaAberta = () => { const r = G.get('rascunho', null); return r?.itens?.length ? r : null }
/** a venda que estava aberta quando o app fechou, caiu ou atualizou */
function recuperar() {
  if (retomada) return; retomada = true; if (!v.itens.length) return; if (RA.contexto.auto === 'venda') { RA.contexto.auto = null; return avisar('Sua venda voltou do jeito que estava.') }
  const d = janela('Continuar a venda aberta?', h`<p class="mu">Ela ficou aberta${v.em ? ' às ' + hora(v.em) : ''} e não foi concluída.</p><div>${v.itens.map((i) => h`<div class="kv"><span>${i.nome}<div class="mu pq">${Q(i.qtd, i.unidade)}</div></span><b class="n">${R(i.totalCent)}</b></div>`)}</div>${v.pg?.length ? h`<p class="nota">Já registrado: ${v.pg.map((p) => `${NOME_METODO[p.metodo]} ${R(p.valorCent)}`).join(', ')}. Continue para receber o que falta.</p>` : ''}<div class="kv"><b>Total</b><b class="n">${R(total())}</b></div><div class="lin f"><button type="button" class="b s" data-larga>Descartar</button><button class="b" autofocus>Continuar venda</button></div>`, { rasc: false, aoEnviar: () => { if (v.pg?.length) setTimeout(() => acoes.pagar(), 60) }, aoFechar: limpar })
  $('[data-larga]', d).onclick = () => { d.close(); acoes.cancelar() }
}
function visor() {
  const el = $('.placa', raiz); if (!el) return
  if (cel()) { el.hidden = !balanca.ligada || !sel; if (el.hidden) { delete el.dataset.k; return } }
  const l = balanca.atual, g = l.g, liq = sel ? Math.max(0, g - sel.p.taraG) : g
  el.classList.toggle('esp', !!sel)
  const chave = [sel?.p.id, l.estado, g].join(); if (el.dataset.k === chave) return; el.dataset.k = chave
  pinta(el, h`<div class="p1"><span>${sel ? sel.p.nome : 'Balança'}</span><span>${sel ? R(sel.p.precoCent) + '/kg' : ''}</span></div><div class="kg">${(liq / 1000).toFixed(3).replace('.', ',')} <small>kg</small></div><div class="p3"><span>${sel && l.estado === 'vazio' ? 'Coloque no prato' : sel && l.estado === 'desligada' ? 'Digite o peso (F2)' : ESTADO[l.estado]}</span><b>${sel ? R(totalItem(liq, sel.p.precoCent)) : ''}</b></div>${balanca.driver?.simulada ? h`<div class="lin">${[350, 1250, 2480].map((x) => h`<button class="b s m" data-a="sim" data-g="${x}">${Q(x)}</button>`)}<button class="b s m" data-a="sim" data-g="0">Tirar</button></div>` : ''}`)
}
let balAntes; function aoPesar() { if (!raiz?.isConnected) return fechou(); const k = balanca.ligada + balanca.atual.estado.replace(/vazio|estavel|instavel|retire/, ''); if (k !== balAntes) { balAntes = k; topo() } tentarPeso(); visor() }
function tentarPeso() {
  const l = balanca.atual; if (!sel || !l.pronto || $('dialog[open]')) return false
  const liq = l.g - sel.p.taraG; balanca.estab.usar()
  if (liq <= 0) { avisar('O peso é menor que a tara deste produto.', true); return false }
  por(sel.p, liq, 'balanca'); return true
}
function por(p, qtd, origemPeso, totalCent) {
  const cheio = totalCent ?? totalItem(qtd, p.precoCent); if (!cheio) return avisar('O peso é baixo demais para gerar valor.', true)
  v.itens.push({ produtoId: p.id, nome: p.nome, unidade: p.unidade, precoCent: p.precoCent, qtd, origemPeso, totalCent: cheio, ...(p.promo && { promo: p.promo, cheioCent: p.cheioCent }) }); v.descontoCent = 0
  sel = null; guardar(); limpar(); lista(); visor(); rapidos()
}
const limpar = () => { const c = $('#cod', raiz); if (c) { c.value = ''; if (matchMedia('(pointer:fine)').matches) c.focus() } sug = []; $('.sug', raiz)?.setAttribute('hidden', '') }
function escolher(p, vezes = 1) {
  if (p.unidade === 'un') return por(p, vezes * 1000, 'digitado')
  sel = { p }; limpar(); rapidos()
  if (!tentarPeso()) { visor(); if (!balanca.ligada) acoes.peso() }
}
function buscar(t) {
  t = t.replace(/^\d+\*/, '').trim(); const b = semAcento(t), num = /^\d+$/.test(t)
  sug = !t ? [] : base.produtos.filter((p) => (num ? Number(p.plu) === Number(t) || p.plu.startsWith(t) || p.barras === t : semAcento(p.nome).split(/\s+/).some((x) => x.startsWith(b)) || semAcento(p.nome).includes(b))).sort((x, y) => (num ? (Number(y.plu) === Number(t)) - (Number(x.plu) === Number(t)) : semAcento(y.nome).startsWith(b) - semAcento(x.nome).startsWith(b))).slice(0, 6)
  sugN = 0; const u = $('.sug', raiz); u.hidden = !sug.length; pinta(u, sug.map((p, i) => h`<li data-a="prod" data-id="${p.id}" class="${i === sugN ? 'on' : ''}"><span class="plu">${cod(p.plu)}</span><span>${p.nome}</span><b class="${p.promo ? 'pro' : ''}">${R(p.precoCent)}/${p.unidade}</b></li>`))
}
function teclaBusca(e) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!sug.length) return; sugN = (sugN + (e.key === 'ArrowDown' ? 1 : sug.length - 1)) % sug.length; $$('.sug li', raiz).forEach((l, i) => l.classList.toggle('on', i === sugN)) }
  else if (e.key === 'Escape') { sel = null; limpar(); visor(); rapidos() }
  else if (e.key === 'Enter') {
    e.preventDefault(); let t = e.target.value.trim(); if (!t) return
    const m = /^(\d{1,3})\*(.*)$/.exec(t), vezes = m ? Math.max(1, Number(m[1])) : 1; if (m) t = m[2].trim()
    const et = base.produtos.some((p) => p.barras && p.barras === t) ? null : lerEtiqueta(t, base.config.etiqueta)
    if (et) { const p = base.produtos.find((x) => Number(x.plu) === et.plu); if (!p) return avisar(`Etiqueta com código ${et.plu}, que não está cadastrado.`, true)
      if (p.unidade === 'un') { limpar(); return avisar('Esta etiqueta é de peso, mas o produto é vendido por unidade.', true) }
      return et.qtd ? por(p, et.qtd, 'etiqueta') : por(p, divR(et.totalCent * 1000, p.precoCent), 'etiqueta', et.totalCent) }
    const pi = pluInterno(t), exato = base.produtos.find((p) => p.barras && p.barras === t) ?? (pi != null ? base.produtos.find((p) => Number(p.plu) === pi) : null) ?? (/^\d{1,9}$/.test(t) ? base.produtos.find((p) => Number(p.plu) === Number(t)) : null), p = sugN ? sug[sugN] : exato ?? (/^\d+$/.test(t) ? null : sug[0])
    if (p) escolher(p, vezes); else { e.target.select(); avisar('Produto não encontrado.', true) }
  }
}

/** reimprime pela impressora do caixa; sem ela, pelo navegador */
async function papel(tipo, ref, estado, x) { if (minhaImp().impressora) { try { await api.imprimir(tipo, ref); avisar('Enviado para a impressora.') } catch (e) { avisar(e.message, true) } return setTimeout(verImpressoes, 1500) } const k = minhaImp(), d = montar(tipo, { config: base.config, usuarios: Object.fromEntries(base.usuarios.map((u) => [u.id, u])), vendas: {}, sessoes: {}, ...estado }, ref, { largura: k.largura ?? 80, colunas: k.colunas, economizar: k.economizar, ...x }); imprimir(verDocumento(d), `size:${d.largura}mm auto;margin:0`) }
const cupom = (x, re) => papel('venda', x.id, { vendas: { [x.id]: x } }, { reimpressao: re })
function concluir(pagamentos) {
  podeVender()
  const pago = pagamentos.reduce((t, p) => t + p.valorCent, 0), seq = Math.max(G.get('numero', 0), base.ultimoNumero ?? 0) + 1, prefixo = (term().match(/\d+/)?.[0] ?? '1').padStart(2, '0') // caixa com 2 números + venda com 6
  const venda = { numero: `${prefixo}${String(seq).padStart(6, '0')}`, itens: v.itens, descontoCent: v.descontoCent, totalCent: total(), pagamentos, trocoCent: pago - total(), em: new Date().toISOString() }
  venda.id = mandar('venda.registrar', { v: 2, sessaoId: sessao.id, numero: venda.numero, descontoCent: v.descontoCent, motivo: v.motivo, pagamentos, itens: v.itens.map(({ produtoId, qtd, precoCent, origemPeso, totalCent, precoManual }) => ({ produtoId, qtd, precoCent, origemPeso, ...(precoManual && { precoManual }), ...(origemPeso === 'etiqueta' && { totalCent }) })) }, v.autorizacao)
  let ac = 0, dd = 0; venda.brutoCent = bruto(); venda.por = api.eu.id; venda.itens = v.itens.map((i) => { ac += i.totalCent; const ate = venda.descontoCent ? divR(venda.descontoCent * ac, venda.brutoCent) : 0, d = ate - dd; dd = ate; return { ...i, brutoCent: i.totalCent, descontoCent: d } })
  G.set('numero', seq); v = vazia(); guardar(); lista()
  if (minhaImp().impressora) setTimeout(verImpressoes, 4000); else if (guardaSegura.getItem('bommix.imprimir') === '1') cupom(venda)
  janela('Venda concluída', h`<div><span class="mu">Troco</span><div class="troco">${R(venda.trocoCent)}</div></div><div><div class="kv"><span>Venda ${venda.numero}</span><b>${R(venda.totalCent)}</b></div><div class="kv"><span>Pagamento</span><span class="sel ok">${pagamentos.every((p) => p.metodo === 'dinheiro') ? 'Recebido em dinheiro' : 'Confirmado pelo operador'}</span></div><div class="kv"><span>Nota fiscal</span><span class="sel at">${base.config.fiscal === 'simulado' ? 'Na fila (simulação)' : 'Não emitida'}</span></div></div><div class="g2"><button type="button" class="b s" data-imp>Imprimir cupom</button><button class="b" autofocus>Nova venda</button></div>`, { aoEnviar: () => {}, aoFechar: limpar }).addEventListener('click', (e) => { if (e.target.closest('[data-imp]')) cupom(venda) })
}

const acoes = {
  prod: ({ id }) => escolher(base.produtos.find((p) => p.id === id)),
  sim({ g }) { balanca.driver.colocar(Number(g)) },
  nada() {}, cesta() { $('.folha', raiz).classList.add('on') }, fecharCesta() { $('.folha', raiz)?.classList.remove('on') }, cat({ c }) { filtro = c; rapidos() },
  peso() { if (!sel) return avisar('Escolha primeiro o produto.'); const p = sel.p, d = janela(p.nome, h`<div class="grande">${cel() ? arte(p.nome) : ''}<label class="campo">Peso líquido em kg<input name="q" data-casas="3" inputmode="${matchMedia('(pointer:coarse)').matches ? 'none' : 'decimal'}" placeholder="0,000" autocomplete="off" autofocus></label><div class="mu" data-v>${R(p.precoCent)} por kg</div></div>${teclado()}<button class="b g">Adicionar</button>`, { aoEnviar: async ({ q }) => { const n = lerQtd(q); if (!n) throw new Error('Digite o peso, por exemplo 1,250.'); if (n > 60000) throw new Error('Peso acima de 60 kg. Confira a vírgula.'); if (base.config.pesoDigitado === 'gerente' && !v.autorizacao) { const a = await autorizar(api, 'venda.registrar', 'Autorizar peso digitado', { linhas: [['Produto', p.nome], ['Peso', Q(n)]] }); v.autorizacao = a.autorizacao } por(p, n, 'digitado') }, aoFechar: () => { sel = null; visor(); limpar(); rapidos() } }); d.addEventListener('input', () => { const n = lerQtd($('[name=q]', d).value); $('[data-v]', d).textContent = n ? `${R(p.precoCent)} por kg = ${R(totalItem(n, p.precoCent))}` : R(p.precoCent) + ' por kg' }) },
  async tirar({ n }) { const i = v.itens[Number(n)]; if (!i) return; try { const a = base.config.pinRetirar ? await autorizar(api, 'caixa.retirado', 'Tirar item da venda', { linhas: [['Produto', i.nome], ['Quantidade', Q(i.qtd, i.unidade)], ['Valor', R(i.totalCent)]], motivo: ['Cliente desistiu', 'Lançado errado', 'Pesado errado'] }) : {}; mandar('caixa.retirado', { sessaoId: sessao.id, tipo: 'item', valorCent: i.totalCent, motivo: a.motivo, descricao: `${i.nome} ${Q(i.qtd, i.unidade)}` }, a.autorizacao); v.itens.splice(v.itens.indexOf(i), 1); v.descontoCent = 0; guardar(); lista(); rapidos(); limpar() } catch (x) { if (!x.cancelado) avisar(x.message, true) } },
  async cancelar() { if (!v.itens.length) return; try { const a = await autorizar(api, 'caixa.retirado', 'Cancelar a venda em andamento', { linhas: [['Itens', v.itens.length], ['Valor', R(total())]], motivo: ['Cliente desistiu', 'Sem dinheiro', 'Lançada errado'] }); mandar('caixa.retirado', { sessaoId: sessao.id, tipo: 'venda', valorCent: total(), motivo: a.motivo, descricao: v.itens.map((i) => `${i.nome} ${Q(i.qtd, i.unidade)}`).join(', ') }, a.autorizacao); v = vazia(); sel = null; guardar(); lista(); visor(); rapidos(); limpar() } catch (x) { if (!x.cancelado) avisar(x.message, true) } },
  preco({ n }) { const i = v.itens[Number(n)], c = base.config, p = base.produtos.find((x) => x.id === i.produtoId); if (!c.precoManual) return avisar('A loja não permite mudar preço no caixa.', true); if (i.origemPeso === 'etiqueta') return avisar('O preço veio da etiqueta. Imprima outra se estiver errado.', true); const tab = i.precoTabela ?? i.precoCent
    janela('Mudar preço', h`<div class="c"><div class="kv"><span>${i.nome}</span><b>${R(tab)}/${i.unidade}</b></div></div>${campo(`Novo preço por ${i.unidade}`, 'p', paraCampo(i.precoCent), { num: 1, ajuda: `Pode variar até ${c.variacaoPrecoPct}%.` })}<div class="lin f"><button class="b">Mudar preço</button></div>`, { aoEnviar: async (f) => { const x = lerDinheiro(f.p); if (!x) throw new Error('Digite o preço.'); if (Math.abs(x - tab) * 100 > tab * c.variacaoPrecoPct) throw new Error(`Passa do limite de ${c.variacaoPrecoPct}% da loja.`); if (p?.precoMinCent && x < p.precoMinCent) throw new Error(`O preço mínimo é ${R(p.precoMinCent)}.`)
      if (x !== tab) { const a = await autorizar(api, 'venda.registrar', 'Autorizar mudança de preço', { linhas: [['Produto', i.nome], ['Preço atual', R(tab)], ['Novo preço', R(x)]], motivo: ['Produto maduro', 'Preço da placa', 'Negociado'] }); v.autorizacao = a.autorizacao ?? v.autorizacao; v.motivo = [v.motivo, a.motivo].filter(Boolean).join(' | '); Object.assign(i, { precoTabela: tab, precoCent: x, precoManual: true }) } else { i.precoCent = tab; delete i.precoManual } i.totalCent = totalItem(i.qtd, x); v.descontoCent = 0; guardar(); lista() }, aoFechar: limpar }) },
  desconto() { if (!v.itens.length) return; const c = base.config; if (!c.descontoManual) return avisar('A loja não permite desconto manual.', true); const tab = v.itens.reduce((t, i) => t + totalItem(i.qtd, i.precoTabela ?? i.precoCent), 0)
    janela('Desconto na venda', h`${campo('Desconto em reais ou %', 'd', '', { dica: '2,00 ou 5%', ajuda: `Você pode dar até ${c.limiteDescontoPct}%. Com gerente, até ${c.tetoDescontoPct}%.` })}<div class="lin f"><button class="b">Aplicar desconto</button></div>`, { aoEnviar: async ({ d }) => { const m = /^\s*(\d{1,2})(?:[.,](\d))?\s*%\s*$/.exec(d), x = m ? divR(bruto() * (Number(m[1]) * 10 + Number(m[2] ?? 0)), 1000) : lerDinheiro(d); if (x == null || x >= bruto()) throw new Error('O desconto deve ser menor que a venda.'); const ef = tab - bruto() + x
      if (ef * 100 > tab * c.tetoDescontoPct) throw new Error(`Passa do teto da loja: no máximo ${R(Math.max(0, Math.floor(tab * c.tetoDescontoPct / 100) - (tab - bruto())))}.`)
      if (ef * 100 > tab * c.limiteDescontoPct) { const a = await autorizar(api, 'venda.registrar', 'Autorizar desconto', { linhas: [['Venda', R(bruto())], ['Desconto', R(x)], ['Fica', R(bruto() - x)]], motivo: ['Produto maduro', 'Cliente frequente', 'Compra grande'] }); v.autorizacao = a.autorizacao ?? v.autorizacao; v.motivo = [v.motivo, a.motivo].filter(Boolean).join(' | ') } v.descontoCent = x; guardar(); lista() }, aoFechar: limpar }) },
  papel() { const d = janela('Impressões pendentes', h`<p class="mu">A venda já está salva. Falta só o papel.</p><div>${semPapel.map((i) => h`<div class="kv"><span>${{ venda: 'Comprovante', abertura: 'Abertura', movimento: 'Sangria ou suprimento', fechamento: 'Fechamento', etiqueta: 'Etiquetas', teste: 'Teste' }[i.tipo] ?? i.tipo}<div class="mu pq">${hora(i.em)} · ${i.erro ?? 'na fila'}</div></span><span class="lin f"><button type="button" class="b s m" data-des="${i.id}">Descartar</button><button type="button" class="b m" data-ten="${i.id}">Tentar de novo</button></span></div>`)}</div>`, { aoFechar: limpar }); d.addEventListener('click', async (e) => { const t = e.target.dataset.ten, x = e.target.dataset.des; if (!t && !x) return; try { await api.impressoes({ terminal: term(), tentar: t, desistir: x }); d.close(); setTimeout(verImpressoes, 2500); avisar(t ? 'Enviado de novo.' : 'Descartado.') } catch (y) { avisar(y.message, true) } }) },
  rapida() { acoes.fecharCesta(); if (v.itens.length) try { concluir([{ metodo: 'dinheiro', valorCent: total() }]) } catch (x) { avisar(x.message, true) } },
  pagar() {
    if (!v.itens.length) return; const pg = v.pg ?? []; v.pg = pg; let met = 'dinheiro'; const falta = () => total() - pg.reduce((t, p) => t + p.valorCent, 0)
    const corpo = () => h`<div class="tot"><span class="mu">${pg.length ? 'Falta' : 'Total'}</span><strong>${R(falta())}</strong></div>${pg.map((p) => h`<div class="kv"><span>${NOME_METODO[p.metodo]}</span><b>${R(p.valorCent)}</b></div>`)}<div class="met">${METODOS.map((m, i) => h`<button type="button" class="b s ${m === met ? 'on' : ''}" data-m="${m}">${NOME_METODO[m]} <kbd>F${i + 1}</kbd></button>`)}</div><label class="campo">${met === 'dinheiro' ? 'Quanto o cliente entregou' : 'Valor nesta forma'}<input name="val" data-casas="2" inputmode="${matchMedia('(pointer:coarse)').matches ? 'none' : 'decimal'}" value="${paraCampo(falta())}"></label>${teclado()}${met === 'dinheiro' ? '' : h`<p class="nota">Confirme só depois de ver a aprovação na maquininha ou no aplicativo do banco. O sistema ainda não consulta a adquirente.</p>`}<button class="b g">${met === 'dinheiro' ? 'Receber' : 'Pagamento aprovado'} <kbd>Enter</kbd></button>`
    const d = janela('Pagamento', h`<div class="pilha" data-c></div>`, { aoEnviar: ({ val }) => { const c = lerDinheiro(val); if (!c) throw new Error('Digite o valor recebido.'); if (met !== 'dinheiro' && c > falta()) throw new Error('No Pix e no cartão o valor não pode passar do que falta.'); pg.push({ metodo: met, valorCent: c }); if (falta() <= 0) { try { concluir(pg) } catch (x) { pg.pop(); throw x } return } met = 'dinheiro'; guardar(); des(); return false }, aoFechar: () => { if (v.pg === pg) { delete v.pg; guardar() } limpar() } })
    const des = () => { pinta($('[data-c]', d), corpo()); const i = $('[name=val]', d); i.focus(); i.select() }; des()
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { met = b.dataset.m; des() } }); d.addEventListener('keydown', (e) => { const n = ['F1', 'F2', 'F3', 'F4'].indexOf(e.key); if (n >= 0) { e.preventDefault(); met = METODOS[n]; des() } })
  },
  caixa() {
    const d = janela('Caixa', h`<div class="menu"><button type="button" class="b s" data-x="suprimento">Suprimento: colocar troco</button><button type="button" class="b s" data-x="sangria">Sangria: retirar dinheiro</button><button type="button" class="b s" data-x="repor">Repor a banca com o depósito</button><button type="button" class="b p" data-x="fechar">Fechar o caixa</button></div>`)
    d.addEventListener('click', (e) => { const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return; d.close(); if (x === 'fechar') return fechar(); if (x === 'repor') return reporBanca(api, atualizar)
      janela(x === 'sangria' ? 'Sangria' : 'Suprimento', h`${campo('Valor', 'val', '', { num: 1 })}${escolha('Motivo', 'motivo', (x === 'sangria' ? ['Segurança', 'Despesa da loja', 'Pagamento de fornecedor', 'Outro'] : ['Troco', 'Outro']).map((m) => [m, m]))}${campo('Detalhe', 'obs')}<div class="lin f"><button class="b">Registrar</button></div>`, { aoEnviar: async (c) => { const n = lerDinheiro(c.val); if (!n) throw new Error('Digite o valor.'); const a = x === 'sangria' && base.config.sangriaGerente ? (await autorizar(api, 'caixa.movimentar', 'Autorizar sangria', { linhas: [['Valor', R(n)], ['Motivo', c.motivo]] })).autorizacao : undefined; mandar('caixa.movimentar', { sessaoId: sessao.id, tipo: x, valorCent: n, motivo: c.motivo + (c.obs ? ' · ' + c.obs : '') }, a); avisar('Registrado.') }, aoFechar: limpar }) })
  },
  async vendas() {
    let vs; try { vs = await api.consultar('vendas', { sessaoId: sessao.id }) } catch (x) { return avisar(x.message, true) }
    const d = janela('Vendas deste caixa', h`${cel() ? vs.map((x) => h`<div class="kv"><span><b>${R(x.totalCent)}</b><div class="mu pq">${x.numero} às ${hora(x.em)}</div>${x.devolvidoCent ? h`<div class="ruim pq">devolvido ${R(x.devolvidoCent)}</div>` : ''}</span><button type="button" class="b s m" data-imp="${x.id}">Cupom</button><button type="button" class="b s m" data-dev="${x.id}">Trocar</button></div>`) : h`<div class="rol"><table><thead><tr><th>Venda</th><th>Hora</th><th class="n">Total</th><th></th></tr></thead><tbody>${vs.map((x) => h`<tr><td>${x.numero}</td><td>${hora(x.em)}</td><td class="n">${R(x.totalCent)}${x.devolvidoCent ? h`<div class="ruim pq">devolvido ${R(x.devolvidoCent)}</div>` : ''}</td><td class="n"><button type="button" class="b s m" data-imp="${x.id}">Cupom</button> <button type="button" class="b s m" data-dev="${x.id}">Trocar</button></td></tr>`)}</tbody></table></div>`}${vs.length ? '' : h`<p class="vazio">Nenhuma venda enviada ainda.</p>`}`, { largo: 1, aoFechar: limpar })
    d.addEventListener('click', (e) => { const i = e.target.closest('[data-imp]'), t = e.target.closest('[data-dev]'); if (i) cupom(vs.find((x) => x.id === i.dataset.imp), true); if (t) { d.close(); devolver(vs.find((x) => x.id === t.dataset.dev)) } })
  },
  fila() {
    const d = janela('Envios do caixa', h`<div data-c></div><div data-on></div>${api.demo ? h`<div class="c pilha"><b>Testar falhas (só na demonstração)</b><div class="lin"><button type="button" class="b s m ${api.semRede ? 'on' : ''}" data-f="rede">${api.semRede ? 'Religar a rede' : 'Desligar a rede'}</button><button type="button" class="b s m" data-f="queda">Perder a próxima resposta</button></div><p class="mu pq">Desligue, faça uma venda e religue: ela sobe uma vez só.</p></div>` : ''}<div class="lin f"><button type="button" class="b" data-f="ja">Enviar agora</button></div>`, { aoFechar: limpar })
    const des = () => pinta($('[data-c]', d), fila.itens.length ? fila.itens.map((i) => h`<div class="kv"><span>${{ 'venda.registrar': 'Venda ' + i.cmd.dados.numero, 'caixa.abrir': 'Abertura', 'caixa.fechar': 'Fechamento', 'caixa.movimentar': 'Movimento de caixa', 'caixa.retirado': 'Item retirado' }[i.cmd.tipo]}<div class="mu pq">${hora(i.entrou)} · ${i.tentativas} tentativa(s)${i.erro ? h` · <span class="ruim">${i.erro}</span>` : ''}</div></span>${i.erro ? h`<button type="button" class="b s m" data-de="${i.cmd.id}">Tentar de novo</button>` : h`<span class="sel at">Guardada aqui</span>`}</div>`) : h`<p class="nota ok">Tudo que este caixa fez já está no servidor.</p>`)
    const on = async (ja) => { if (api.vinculado) try { pinta($('[data-on]', d), fraseSinc(await api.sincronia(ja))) } catch { /* aparece na próxima */ } }; on()
    des(); d.addEventListener('click', async (e) => { const f = e.target.closest('[data-f]')?.dataset.f, r = e.target.closest('[data-de]')?.dataset.de; if (f === 'rede') { api.semRede = !api.semRede; e.target.textContent = api.semRede ? 'Religar a rede' : 'Desligar a rede'; if (!api.semRede) { await fila.processar(); atualizar() } } if (f === 'queda') { api.queda = true; avisar('A resposta da próxima venda vai se perder. A fila reenvia sozinha.') } if (f === 'ja') { await fila.processar(); await on(true) } if (r) await fila.tentarDeNovo(r); if (f || r) des() })
  },
  async balanca() { try { if (balanca.ligada) return (location.hash = '#balanca'); if (balanca.cfg.porta && balanca.suporta) { await balanca.conectar(); topo(); return } location.hash = '#balanca' } catch (x) { if (x.name !== 'NotFoundError') avisar('A balança não conectou: ' + x.message, true) } },
}
function devolver(x) {
  janela('Devolver da venda ' + x.numero, h`<table><tbody>${x.itens.map((i, n) => { const r = i.qtd - i.devolvidoQtd; return h`<tr><td><b>${i.nome}</b><div class="mu pq">Pode devolver ${Q(r, i.unidade)}</div></td><td class="n"><input class="qtdb" name="q${n}" inputmode="decimal" placeholder="0" ${r ? '' : h`disabled`} aria-label="Quantidade de ${i.nome}"></td></tr>` })}</tbody></table>${escolha('O que fazer com o produto', 'destino', [['descarte', 'Descartar (vira perda)'], ['estoque', 'Voltar para a prateleira']])}${escolha('Devolver o dinheiro em', 'metodo', METODOS.map((m) => [m, NOME_METODO[m]]), x.pagamentos[0].metodo)}${campo('Motivo', 'motivo')}<div class="lin f"><button class="b s" name="tudo" value="1">Cancelar a venda inteira</button><button class="b">Devolver itens</button></div>`, { aoEnviar: async (c, d) => {
    const itens = x.itens.map((i, n) => { const r = i.qtd - i.devolvidoQtd, q = c.tudo ? r : c['q' + n] ? lerQtd(c['q' + n], i.unidade) : 0; if (q == null || q > r) throw new Error(`Confira a quantidade de ${i.nome}.`); return { item: n, qtd: q, destino: c.destino } }).filter((i) => i.qtd)
    if (!itens.length) throw new Error('Informe a quantidade devolvida.'); obriga(c.motivo.trim(), 'Informe o motivo.')
    const valorCent = itens.reduce((t, k) => { const i = x.itens[k.item]; return t + divR(i.totalCent * (i.devolvidoQtd + k.qtd), i.qtd) - i.devolvidoCent }, 0)
    const a = (await autorizar(api, 'venda.devolver', 'Autorizar devolução', { linhas: [['Venda', x.numero], ['Devolver', R(valorCent)], ['Motivo', c.motivo]] })).autorizacao
    await api.comandar('venda.devolver', { vendaId: x.id, sessaoId: sessao.id, itens, motivo: c.motivo, estornos: [{ metodo: c.metodo, valorCent }] }, a, d.cmdId); avisar(`Devolvido: ${R(valorCent)} em ${NOME_METODO[c.metodo].toLowerCase()}.`); atualizar() }, aoFechar: limpar })
}
function fechar() {
  if (v.itens.length) return avisar('Termine ou desista da venda aberta antes de fechar.', true)
  const NOTAS = [20000, 10000, 5000, 2000, 1000, 500, 200], cego = base.config.fechamentoCego
  const d = janela('Fechar o caixa', h`<p class="mu">Conte e preencha o que existe de verdade${cego ? '. A diferença aparece só para o gerente' : ''}.</p><details><summary>Contar por cédula</summary><div class="g2" style="margin-top:10px">${NOTAS.map((n) => h`<label class="campo">${R(n)}<input data-n="${n}" inputmode="numeric" placeholder="0"></label>`)}<label class="campo">Moedas em R$<input data-moeda inputmode="decimal" placeholder="0,00"></label></div></details><div class="g2">${METODOS.map((m) => campo({ dinheiro: 'Dinheiro na gaveta', pix: 'Pix (relatório)', debito: 'Débito (maquininha)', credito: 'Crédito (maquininha)' }[m], m, '', { num: 1, dica: '0,00' }))}</div>${campo('Observação', 'obs')}<div class="lin f"><button class="b">Fechar caixa</button></div>`, { rasc: { abrir: { hash: 'caixa', a: 'fechar', d: { id: sessao.id } } }, aoEnviar: async (c, d) => {
    const contado = {}; for (const m of METODOS) contado[m] = obriga(c[m] === '' ? null : lerDinheiro(c[m]), `Preencha ${NOME_METODO[m]}. Se não teve, digite 0.`)
    await fila.processar(); if (fila.aguardando.length) throw new Error('Há vendas esperando envio. Religue o servidor e feche depois.')
    const dados = { sessaoId: sessao.id, contado, obs: c.obs.trim() }, meu = base.config.pinCaixa ? await confirmarPin(api, 'caixa.fechar', 'Confirme quem está fechando', `${api.eu.nome}, digite o seu PIN para fechar o ${term()}.`) : undefined
    const id = sessao.id; let f; try { f = await api.comandar('caixa.fechar', dados, meu, d.cmdId) } catch (x) { if (x.codigo !== 'DIVERGENCIA') throw x; if (!dados.obs) throw new Error(x.message); const g = await autorizar(api, 'caixa.fechar', 'Fechar com diferença', { linhas: [['Caixa', term()], ['Justificativa', dados.obs]] }); f = await api.comandar('caixa.fechar', dados, g.autorizacao ?? await confirmarPin(api, 'caixa.fechar', 'Fechar com diferença', 'Digite o seu PIN para assumir a diferença.'), d.cmdId) }
    if (!minhaImp().auto?.fechamento) { if (minhaImp().impressora) papel('fechamento', id); else if (guardaSegura.getItem('bommix.imprimir') === '1') papel('fechamento', id, { sessoes: { [id]: { ...sessao, fechamento: { em: new Date().toISOString(), por: api.eu.id, contado, ...f } } } }) }
    sessao = null; G.set('sessao', null); fechou(); location.hash = sairPara(); avisar('Caixa fechado.') } })
  d.addEventListener('input', (e) => { if (e.target.dataset.n === undefined && e.target.dataset.moeda === undefined) return; const s = $$('[data-n]', d).reduce((t, i) => t + Number(i.dataset.n) * (parseInt(i.value) || 0), 0) + (lerDinheiro($('[data-moeda]', d).value) ?? 0); $('[name=dinheiro]', d).value = paraCampo(s) })
}
