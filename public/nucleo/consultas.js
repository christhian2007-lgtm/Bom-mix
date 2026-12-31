// Mega Hortifruti · leituras e relatórios (nunca alteram o estado)
import { LOCAIS, diaDe, somaDias, diaSemana, divR, esperado, METODOS, FUSO, FORA_DO_RESULTADO, promoEm } from './motor.js'

const lista = (o) => Object.values(o)
const no = (em, f) => { const d = diaDe(em); return (!f.de || d >= f.de) && (!f.ate || d <= f.ate) }
const nome = (e, id) => e.usuarios[id]?.nome ?? '—'
export const custoMedio = (s) => (s && s.qtd > 0 ? divR(s.valorCent * 1000, s.qtd) : divR(s?.custoRef ?? 0, 1000))

/** lotes que ainda devem estar na loja: assume que o mais antigo saiu primeiro */
export function lotesRestantes(e, produtoId, porProduto) {
  let falta = Math.max(0, e.saldos[produtoId]?.qtd ?? 0); const r = []
  const ls = porProduto ? porProduto[produtoId] ?? [] : e.lotes.filter((l) => l.produtoId === produtoId)
  for (let i = ls.length - 1; i >= 0 && falta > 0; i--) { const q = Math.min(falta, ls[i].qtd); r.unshift({ ...ls[i], resta: q }); falta -= q }
  return r
}
/** promoção de agora, só quando é mesmo mais barata que o cadastro */
const promoDe = (e, p, em) => { const x = promoEm(lista(e.promocoes), p.id, em); return x && x.precoCent < p.precoCent ? x : null }
const DIA = 864e5, entreDias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA)
const horaDe = (em) => new Date(new Date(em).getTime() + FUSO).getUTCHours()
/** mesmo tamanho de período, em semanas cheias para trás: compara segunda com segunda */
export const periodoAntes = ({ de, ate }) => { const n = Math.ceil((entreDias(de, ate) + 1) / 7) * 7; return { de: somaDias(de, -n), ate: somaDias(ate, -n), recuo: n } }
/** o que a maquininha desconta e quando paga */
const recebivel = (cfg, metodo, valorCent, em) => { const t = cfg.taxas?.[metodo] ?? { taxa: 0, dias: 0 }, taxaCent = divR(valorCent * t.taxa, 10000); return { taxaCent, liquidoCent: valorCent - taxaCent, dia: somaDias(diaDe(em), t.dias) } }
function* meiosEletronicos(e) {
  for (const v of lista(e.vendas)) for (const p of v.pagamentos) if (p.metodo !== 'dinheiro') yield { metodo: p.metodo, valorCent: p.valorCent, em: v.em }
  for (const d of lista(e.devolucoes)) for (const p of d.estornos) if (p.metodo !== 'dinheiro') yield { metodo: p.metodo, valorCent: -p.valorCent, em: d.em }
}
const agrupa = (xs, k) => { const r = {}; for (const x of xs) (r[x[k]] ??= []).push(x); return r }

export const consultas = {
  pdv(e, { terminal }) {
    const s = lista(e.sessoes).find((x) => x.terminal === terminal && !x.fechamento)
    return {
      config: e.config, sessao: s ? { id: s.id, numero: s.numero, terminal: s.terminal, abertoEm: s.abertoEm, abertoPor: nome(e, s.abertoPor), fundoCent: s.fundoCent, movs: s.movs.map(({ id, tipo, valorCent, motivo }) => ({ id, tipo, valorCent, motivo })) } : null,
      ultimoNumero: Math.max(0, ...lista(e.vendas).filter((v) => v.terminal === terminal).map((v) => Number(v.numero.includes('-') ? v.numero.split('-').pop() : v.numero.slice(2)) || 0)),
      produtos: lista(e.produtos).filter((p) => p.ativo).map(({ historicoPreco, ...p }) => ({ ...p, saldo: e.saldos[p.id]?.qtd ?? 0, locais: e.saldos[p.id]?.locais ?? { loja: 0, deposito: 0 } })),
      promocoes: lista(e.promocoes).filter((x) => !x.encerradaEm && x.ate >= diaDe(Date.now())).map(({ id, nome: n, de, ate, semana, itens }) => ({ id, nome: n, de, ate, semana, itens: itens.map(({ produtoId, precoCent }) => ({ produtoId, precoCent })) })),
      usuarios: lista(e.usuarios).filter((u) => u.ativo).map(({ id, codigo, nome: n, papel }) => ({ id, codigo, nome: n, papel })),
    }
  },
  /** quantidade em kg e em unidades sempre em campos separados */
  faturamento(e, f) {
    const L = {}
    const linha = (id) => (L[id] ??= { produtoId: id, nome: e.produtos[id].nome, plu: e.produtos[id].plu, categoria: e.produtos[id].categoria, unidade: e.produtos[id].unidade, vendidoQtd: 0, devolvidoQtd: 0, brutoCent: 0, descontoCent: 0, devolvidoCent: 0, cmvCent: 0, estoqueQtd: 0 })
    for (const v of lista(e.vendas)) if (no(v.em, f)) for (const i of v.itens) { const l = linha(i.produtoId); l.vendidoQtd += i.qtd; l.brutoCent += i.brutoCent; l.descontoCent += i.descontoCent; l.cmvCent += i.custoCent }
    for (const d of lista(e.devolucoes)) if (no(d.em, f)) for (const i of d.itens) { const l = linha(i.produtoId); l.devolvidoQtd += i.qtd; l.devolvidoCent += i.valorCent; l.cmvCent -= i.custoCent }
    for (const m of e.movimentos) if ((m.tipo === 'venda' || m.tipo === 'devolucao') && no(m.em, f)) linha(m.produtoId).estoqueQtd -= m.qtd
    const linhas = lista(L).filter((l) => !f.categoria || l.categoria === f.categoria).map((l) => {
      const liq = l.vendidoQtd - l.devolvidoQtd, fat = l.brutoCent - l.descontoCent - l.devolvidoCent
      return { ...l, liquidoQtd: liq, kg: l.unidade === 'kg' ? liq : null, un: l.unidade === 'un' ? liq : null, faturamentoCent: fat, precoMedioCent: liq ? divR(fat * 1000, liq) : 0, margemCent: fat - l.cmvCent, margemPct: fat > 0 ? ((fat - l.cmvCent) / fat) * 100 : null, confere: l.estoqueQtd === liq }
    }).sort((a, b) => b.faturamentoCent - a.faturamentoCent)
    const t = (k) => linhas.reduce((s, l) => s + (l[k] ?? 0), 0)
    return { linhas, total: { kg: t('kg'), un: t('un'), brutoCent: t('brutoCent'), descontoCent: t('descontoCent'), devolvidoCent: t('devolvidoCent'), faturamentoCent: t('faturamentoCent'), cmvCent: t('cmvCent'), margemCent: t('margemCent'), confere: linhas.every((l) => l.confere) } }
  },
  painel(e, f) {
    const fat = consultas.faturamento(e, f).total, vendas = lista(e.vendas).filter((v) => no(v.em, f)), devs = lista(e.devolucoes).filter((d) => no(d.em, f))
    const meios = Object.fromEntries(METODOS.map((m) => [m, 0]))
    for (const v of vendas) { for (const p of v.pagamentos) meios[p.metodo] += p.valorCent; meios.dinheiro -= v.trocoCent }
    for (const d of devs) for (const x of d.estornos) meios[x.metodo] -= x.valorCent
    const perdas = e.movimentos.filter((m) => m.tipo === 'perda' && no(m.em, f)), perdasCent = perdas.reduce((s, m) => s - m.custoCent, 0)
    const pagas = lista(e.recebimentos).filter((r) => r.pagamento.pagoEm && no(r.pagamento.pagoEm, f))
    const cancel = vendas.filter((v) => v.itens.every((i) => i.devolvidoQtd === i.qtd)).length, cupons = vendas.length - cancel
    const porDia = {}
    for (const v of vendas) (porDia[diaDe(v.em)] ??= 0, porDia[diaDe(v.em)] += v.totalCent)
    for (const d of devs) (porDia[diaDe(d.em)] ??= 0, porDia[diaDe(d.em)] -= d.totalCent)
    return {
      ...fat, cupons, ticketCent: cupons ? divR(fat.faturamentoCent, cupons) : 0, meios, entrouAgoraCent: meios.dinheiro + meios.pix, aReceberCartaoCent: meios.debito + meios.credito,
      perdasCent, perdasPct: fat.faturamentoCent > 0 ? (perdasCent / fat.faturamentoCent) * 100 : 0, resultadoCent: fat.margemCent - perdasCent,
      comprasPagasCent: pagas.reduce((s, r) => s + r.totalCent, 0), estoqueCent: lista(e.saldos).reduce((s, x) => s + x.valorCent, 0),
      porDia: Object.entries(porDia).sort().map(([dia, cent]) => ({ dia, cent })), pendencias: consultas.pendencias(e).length,
    }
  },
  pendencias(e, { hoje } = {}) {
    const r = e.pendencias.filter((p) => !p.resolvida).map((p) => ({ ...p, resolvivel: true }))
    const add = (tipo, msg, ref) => r.push({ tipo, msg, ref })
    for (const n of lista(e.notas)) if (n.status === 'a_conferir') add('nota', `Nota ${n.numero} de ${n.emitente} aguarda conferência`, n.chave)
    for (const x of lista(e.recebimentos)) if (!x.pagamento.pagoEm && !(hoje && x.pagamento.vence > hoje)) add('compra_pagar', x.pagamento.vence && hoje ? `Compra nº ${x.numero} ${x.pagamento.vence < hoje ? 'está vencida' : 'vence hoje'}` : `Compra nº ${x.numero} sem pagamento registrado`, x.id)
    if (hoje) for (const x of lista(e.contas)) if (x.situacao === 'aberta' && x.vence <= hoje) add('conta', `${x.descricao}: ${x.tipo === 'pagar' ? 'conta' : 'valor a receber'} ${x.vence < hoje ? 'em atraso' : 'para hoje'}`, x.id)
    for (const p of lista(e.pedidos)) if (p.status === 'parcial') add('pedido', `Pedido nº ${p.numero} chegou incompleto`, p.id)
    const fis = {}; for (const v of lista(e.vendas)) if (['pendente', 'rejeitado', 'contingencia'].includes(v.fiscal.status)) fis[v.fiscal.status] = (fis[v.fiscal.status] ?? 0) + 1
    for (const [k, n] of Object.entries(fis)) add('fiscal', `${n} nota(s) fiscal(is) em situação "${k}" (simulado)`, k)
    for (const [id, s] of Object.entries(e.saldos)) if (s.locais.loja < 0 && s.locais.deposito > 0) add('banca', `${e.produtos[id].nome}: a banca vendeu mais do que recebeu do depósito. Lance a reposição`, id)
    if (hoje) { const pp = agrupa(e.lotes, 'produtoId'); for (const id of Object.keys(pp)) for (const l of lotesRestantes(e, id, pp)) if (l.validade && l.validade <= hoje) add('validade', `${e.produtos[id].nome}: cerca de ${(l.resta / 1000).toLocaleString('pt-BR')} ${e.produtos[id].unidade} ${l.validade < hoje ? 'com validade vencida' : 'vence hoje'}`, id) }
    return r
  },
  /** tudo que a tela de início mostra, numa consulta só */
  inicio(e, { hoje, agora, ...f }) {
    const p = consultas.painel(e, f), a = periodoAntes(f), corte = f.ate === hoje && agora ? new Date(agora).getTime() - a.recuo * DIA : Infinity, vale = (x) => no(x.em, a) && Date.parse(x.em) <= corte
    const antes = { faturamentoCent: 0, cupons: 0, margemCent: 0 }
    for (const v of lista(e.vendas)) if (vale(v)) { antes.faturamentoCent += v.totalCent; antes.margemCent += v.totalCent - v.itens.reduce((t, i) => t + i.custoCent, 0); if (!v.itens.every((i) => i.devolvidoQtd === i.qtd)) antes.cupons++ }
    for (const d of lista(e.devolucoes)) if (vale(d)) { antes.faturamentoCent -= d.totalCent; antes.margemCent -= d.totalCent - d.itens.reduce((t, i) => t + i.custoCent, 0) }
    antes.ticketCent = antes.cupons ? divR(antes.faturamentoCent, antes.cupons) : 0
    const porHora = f.de === f.ate ? Array(24).fill(0) : null; if (porHora) for (const v of lista(e.vendas)) if (no(v.em, f)) porHora[horaDe(v.em)] += v.totalCent
    const val = consultas.validade(e, { hoje }), dias = entreDias(f.de, f.ate) + 1
    return {
      p, antes, porHora, dias, metaCent: (e.config.metaDiaCent ?? 0) * dias, pendencias: consultas.pendencias(e, { hoje }), topo: consultas.faturamento(e, f).linhas.slice(0, 5).map(({ produtoId, nome: n, unidade, liquidoQtd, faturamentoCent }) => ({ produtoId, nome: n, unidade, liquidoQtd, faturamentoCent })),
      validade: val.filter((x) => x.dias <= 2).slice(0, 5), financeiro: consultas.financeiro(e, { hoje }).resumo,
      passos: [lista(e.produtos).length > 0, lista(e.fornecedores).length > 0, lista(e.recebimentos).length > 0, lista(e.saldos).some((s) => s.locais.loja > 0) || lista(e.vendas).length > 0, lista(e.vendas).length > 0],
    }
  },
  /** lotes que ainda devem estar na loja, do que vence primeiro para o que vence depois */
  validade(e, { hoje }) {
    const pp = agrupa(e.lotes, 'produtoId')
    return Object.keys(pp).flatMap((id) => { const p = e.produtos[id], cm = custoMedio(e.saldos[id]); return lotesRestantes(e, id, pp).filter((l) => l.validade).map((l) => ({ produtoId: id, nome: p.nome, unidade: p.unidade, lote: l.lote, validade: l.validade, dias: entreDias(hoje, l.validade), resta: l.resta, custoCent: divR(l.resta * cm, 1000), precoCent: p.precoCent })) }).sort((a, b) => a.validade.localeCompare(b.validade) || b.custoCent - a.custoCent)
  },
  /** contas, compras a pagar e cartão a cair. O cartão é previsão: usa a taxa e o prazo cadastrados. */
  financeiro(e, { hoje }) {
    const forn = (id) => e.fornecedores[id]?.nome ?? ''
    const abertas = [
      ...lista(e.contas).filter((x) => x.situacao === 'aberta').map((x) => ({ origem: 'conta', id: x.id, tipo: x.tipo, descricao: x.descricao, categoria: x.categoria, fornecedorId: x.fornecedorId, fornecedor: forn(x.fornecedorId), valorCent: x.valorCent, vence: x.vence, parcela: x.parcela, grupo: x.grupo, obs: x.obs })),
      ...lista(e.recebimentos).filter((r) => !r.pagamento.pagoEm).map((r) => ({ origem: 'compra', id: r.id, tipo: 'pagar', descricao: `Compra nº ${r.numero}`, categoria: 'Compra de mercadoria', fornecedor: forn(r.fornecedorId), valorCent: r.totalCent, vence: r.pagamento.vence ?? diaDe(r.em), parcela: '' })),
    ].sort((a, b) => a.vence.localeCompare(b.vence) || b.valorCent - a.valorCent)
    const encerradas = lista(e.contas).filter((x) => x.situacao === 'paga').sort((a, b) => b.pago.em.localeCompare(a.pago.em)).slice(0, 100).map((x) => ({ id: x.id, tipo: x.tipo, descricao: x.descricao, categoria: x.categoria, fornecedor: forn(x.fornecedorId), parcela: x.parcela, vence: x.vence, pago: { dia: x.pago.dia, forma: x.pago.forma, valorCent: x.pago.valorCent, quem: nome(e, x.pago.por) } }))
    const dias = Array.from({ length: 30 }, (_, i) => ({ dia: somaDias(hoje, i), entraCent: 0, saiCent: 0 })), D = Object.fromEntries(dias.map((d) => [d.dia, d]))
    let cartaoCent = 0; for (const x of meiosEletronicos(e)) if (x.metodo !== 'pix') { const r = recebivel(e.config, x.metodo, x.valorCent, x.em); if (r.dia > hoje) { cartaoCent += r.liquidoCent; if (D[r.dia]) D[r.dia].entraCent += r.liquidoCent } }
    for (const x of abertas) { const d = D[x.vence < hoje ? hoje : x.vence]; if (d) d[x.tipo === 'pagar' ? 'saiCent' : 'entraCent'] += x.valorCent }
    const soma = (f) => abertas.filter(f).reduce((t, x) => t + x.valorCent, 0), pagar = (f) => soma((x) => x.tipo === 'pagar' && f(x)), sem = somaDias(hoje, 7)
    return {
      abertas, encerradas, dias, taxas: e.config.taxas, metaDiaCent: e.config.metaDiaCent,
      resumo: { atrasadoCent: pagar((x) => x.vence < hoje), atrasadas: abertas.filter((x) => x.tipo === 'pagar' && x.vence < hoje).length, hojeCent: pagar((x) => x.vence === hoje), semanaCent: pagar((x) => x.vence > hoje && x.vence <= sem), pagarCent: pagar(() => true), receberCent: soma((x) => x.tipo === 'receber'), cartaoCent },
    }
  },
  /** dinheiro que entrou e saiu de verdade, dia a dia. Sangria não aparece: o dinheiro só mudou de lugar. O cartão entra no dia em que cai, pela taxa cadastrada. */
  dinheiro(e, f) {
    const L = [], D = {}, no_ = (d) => d >= f.de && d <= f.ate, soma = (dia, k, v) => { if (v && no_(dia)) (D[dia] ??= {})[k] = (D[dia][k] ?? 0) + v }
    for (const v of lista(e.vendas)) { for (const p of v.pagamentos) if (p.metodo === 'dinheiro') soma(diaDe(v.em), 'Vendas em dinheiro', p.valorCent); soma(diaDe(v.em), 'Vendas em dinheiro', -v.trocoCent) }
    for (const d of lista(e.devolucoes)) for (const p of d.estornos) if (p.metodo === 'dinheiro') soma(diaDe(d.em), 'Vendas em dinheiro', -p.valorCent)
    for (const x of meiosEletronicos(e)) { const r = recebivel(e.config, x.metodo, x.valorCent, x.em); soma(r.dia, x.metodo === 'pix' ? 'Vendas no Pix' : 'Cartão que caiu', r.liquidoCent) }
    for (const [dia, o] of Object.entries(D)) for (const [k, v] of Object.entries(o)) if (v) L.push({ dia, entra: v > 0, descricao: k, categoria: 'Vendas', valorCent: Math.abs(v), previsto: k === 'Cartão que caiu' })
    for (const x of lista(e.contas)) if (x.situacao === 'paga' && no_(x.pago.dia)) L.push({ dia: x.pago.dia, entra: x.tipo === 'receber', descricao: x.descricao, categoria: x.categoria, forma: x.pago.forma, valorCent: x.pago.valorCent, contaId: x.id })
    for (const r of lista(e.recebimentos)) if (r.pagamento.pagoEm && no_(diaDe(r.pagamento.pagoEm))) L.push({ dia: diaDe(r.pagamento.pagoEm), entra: false, descricao: `Compra nº ${r.numero}`, categoria: e.fornecedores[r.fornecedorId]?.nome ?? 'Mercadoria', forma: r.pagamento.forma, valorCent: r.totalCent })
    const s = (g) => L.filter((x) => x.entra === g).reduce((t, x) => t + x.valorCent, 0), entraCent = s(true), saiCent = s(false), cat = {}
    for (const x of L) if (!x.entra) { const k = x.contaId ? x.categoria : x.categoria === 'Vendas' ? 'Devoluções' : 'Compra de mercadoria'; cat[k] = (cat[k] ?? 0) + x.valorCent }
    return { linhas: L.sort((a, b) => b.dia.localeCompare(a.dia) || b.entra - a.entra || b.valorCent - a.valorCent), entraCent, saiCent, saldoCent: entraCent - saiCent, porCategoria: Object.entries(cat).map(([nome_, valorCent]) => ({ nome: nome_, valorCent })).sort((a, b) => b.valorCent - a.valorCent) }
  },
  /** resultado da loja: o que vendeu, menos o que custou, perdeu e gastou. Despesa entra pelo vencimento. */
  resultado(e, f) {
    const conta = (f) => {
      const p = consultas.painel(e, f), ajusteCent = e.movimentos.filter((m) => m.tipo === 'ajuste' && no(m.em, f)).reduce((t, m) => t + m.custoCent, 0)
      let taxasCent = 0; for (const x of meiosEletronicos(e)) if (no(x.em, f)) taxasCent += recebivel(e.config, x.metodo, x.valorCent, x.em).taxaCent
      const cs = lista(e.contas).filter((x) => x.situacao !== 'cancelada' && x.vence >= f.de && x.vence <= f.ate), v = (x) => x.pago?.valorCent ?? x.valorCent, cat = {}, fora = {}
      for (const x of cs) if (x.tipo === 'pagar') { const g = FORA_DO_RESULTADO.includes(x.categoria) ? fora : cat; g[x.categoria] = (g[x.categoria] ?? 0) + v(x) }
      const total = (o) => lista(o).reduce((t, x) => t + x, 0), outrasCent = cs.filter((x) => x.tipo === 'receber').reduce((t, x) => t + v(x), 0), despesasCent = total(cat)
      const resultadoCent = p.faturamentoCent - p.cmvCent - p.perdasCent + ajusteCent - taxasCent - despesasCent + outrasCent
      return { vendasCent: p.faturamentoCent, cmvCent: p.cmvCent, margemCent: p.margemCent, perdasCent: p.perdasCent, ajusteCent, taxasCent, despesas: cat, despesasCent, outrasCent, resultadoCent, fora, foraCent: total(fora), ficouCent: resultadoCent - total(fora) }
    }
    const x = conta(f), dias = entreDias(f.de, f.ate) + 1, sobraPct = x.vendasCent > 0 ? (x.vendasCent - x.cmvCent - x.perdasCent + x.ajusteCent - x.taxasCent) / x.vendasCent : 0
    return { ...x, dias, empateDiaCent: sobraPct > 0 && x.despesasCent ? Math.ceil(x.despesasCent / sobraPct / dias) : null }
  },
  /** curva ABC (por valor ou por quantidade), horários e dias mais fortes, e o que está parado */
  indicadores(e, f) {
    const { linhas, total } = consultas.faturamento(e, f), base = linhas.reduce((t, l) => t + Math.max(0, l.faturamentoCent), 0), k = f.por === 'qtd' ? 'liquidoQtd' : 'faturamentoCent'
    // A = os 20% de produtos que mais vendem, C = os 10% que menos vendem, B = os 70% do meio
    const rank = linhas.filter((l) => l[k] > 0).sort((a, b) => b[k] - a[k] || b.faturamentoCent - a.faturamentoCent), nA = Math.ceil(rank.length * .2), nC = Math.floor(rank.length * .1)
    const abc = rank.map((l, n) => ({ produtoId: l.produtoId, nome: l.nome, unidade: l.unidade, liquidoQtd: l.liquidoQtd, faturamentoCent: l.faturamentoCent, margemCent: l.margemCent, margemPct: l.margemPct, partePct: base ? (Math.max(0, l.faturamentoCent) / base) * 100 : 0, classe: n < nA ? 'A' : n >= rank.length - nC ? 'C' : 'B' }))
    const horas = Array.from({ length: 24 }, (_, h) => ({ h, cent: 0, cupons: 0 })), semana = Array.from({ length: 7 }, (_, d) => ({ d, cent: 0, dias: new Set() }))
    for (const v of lista(e.vendas)) if (no(v.em, f)) { const h = horas[horaDe(v.em)], d = diaDe(v.em), s = semana[diaSemana(d)]; h.cent += v.totalCent; h.cupons++; s.cent += v.totalCent; s.dias.add(d) }
    const vendeu = new Set(linhas.filter((l) => l.vendidoQtd > 0).map((l) => l.produtoId))
    const parados = lista(e.produtos).filter((p) => p.ativo && !vendeu.has(p.id) && (e.saldos[p.id]?.qtd ?? 0) > 0).map((p) => ({ produtoId: p.id, nome: p.nome, unidade: p.unidade, qtd: e.saldos[p.id].qtd, valorCent: e.saldos[p.id].valorCent })).sort((a, b) => b.valorCent - a.valorCent)
    return { total, abc, horas, semana: semana.map((s) => ({ d: s.d, mediaCent: s.dias.size ? divR(s.cent, s.dias.size) : 0, dias: s.dias.size })), parados }
  },
  /** nosso preço ao lado do último preço visto em cada concorrente */
  concorrencia(e) {
    return lista(e.produtos).filter((p) => p.ativo).map((p) => { const ult = {}; for (const x of e.concorrentes[p.id] ?? []) ult[x.loja.toLowerCase()] = { loja: x.loja, precoCent: x.precoCent, em: x.em }; const notas = lista(ult).sort((a, b) => a.precoCent - b.precoCent); return { id: p.id, nome: p.nome, unidade: p.unidade, precoCent: p.precoCent, custoMedioCent: custoMedio(e.saldos[p.id]), notas, menorCent: notas[0]?.precoCent ?? null } }).sort((a, b) => !!b.notas.length - !!a.notas.length || a.nome.localeCompare(b.nome, 'pt-BR'))
  },
  /** promoções com o que cada uma já vendeu e quanto deixou depois do custo */
  promocoes(e, { hoje }) {
    const V = {}; for (const v of lista(e.vendas)) for (const i of v.itens) if (i.promocaoId) { const k = (V[i.promocaoId + '|' + i.produtoId] ??= { qtd: 0, cent: 0, custo: 0 }), f = i.qtd - i.devolvidoQtd; k.qtd += f; k.cent += i.totalCent - i.devolvidoCent; k.custo += i.custoCent - i.devolvidoCusto }
    return lista(e.promocoes).map((x) => ({ ...x, quem: nome(e, x.por), estado: x.encerradaEm || x.ate < hoje ? 'fim' : x.de > hoje ? 'depois' : 'agora', hojeVale: !x.encerradaEm && x.de <= hoje && x.ate >= hoje && (!x.semana.length || x.semana.includes(diaSemana(hoje))),
      itens: x.itens.map((i) => { const p = e.produtos[i.produtoId], k = V[x.id + '|' + i.produtoId]; return { ...i, nome: p.nome, unidade: p.unidade, vendidoQtd: k?.qtd ?? 0, vendidoCent: k?.cent ?? 0, sobrouCent: k ? k.cent - k.custo : 0 } }) })).sort((a, b) => (a.estado === 'fim' ? b.em.localeCompare(a.em) : a.de.localeCompare(b.de)))
  },
  /** o que a TV da loja mostra: só nome e preço, nunca custo */
  tv: (e) => ({ produtos: lista(e.produtos).filter((p) => p.ativo).map((p) => ({ id: p.id, nome: p.nome, categoria: p.categoria, unidade: p.unidade, precoCent: promoDe(e, p, Date.now())?.precoCent ?? p.precoCent, ...(promoDe(e, p, Date.now()) && { deCent: p.precoCent }), tem: (e.saldos[p.id]?.qtd ?? 0) > 0 })).sort((a, b) => !!b.deCent - !!a.deCent || a.nome.localeCompare(b.nome, 'pt-BR')) }),
  estoque(e, { hoje }) {
    const pp = agrupa(e.lotes, 'produtoId')
    return lista(e.produtos).map(({ historicoPreco, ...p }) => {
      const precos = historicoPreco.slice(-6).reverse().map((x) => ({ precoCent: x.precoCent, em: x.em, quem: nome(e, x.por) }))
      const s = e.saldos[p.id] ?? { qtd: 0, valorCent: 0, custoRef: 0 }, ls = lotesRestantes(e, p.id, pp), cm = custoMedio(s)
      const vencido = ls.filter((l) => l.validade && l.validade < hoje).reduce((t, l) => t + l.resta, 0)
      return { ...p, precos, promo: promoDe(e, p, Date.now()), qtd: s.qtd, locais: s.locais ?? { loja: 0, deposito: 0 }, valorCent: s.valorCent, custoMedioCent: cm, margemPct: cm ? ((p.precoCent - cm) / p.precoCent) * 100 : null, vencidoQtd: vencido, vendavelQtd: Math.max(0, s.qtd - vencido), proximaValidade: ls.map((l) => l.validade).filter(Boolean).sort()[0] ?? null }
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  },
  extrato(e, { produtoId, tipo, local, limite = 200, ...f }) {
    const doc = (o) => o?.tipo === 'venda' ? 'Venda ' + e.vendas[o.id]?.numero : o?.tipo === 'recebimento' ? 'Compra nº ' + e.recebimentos[o.id]?.numero : o?.tipo === 'devolucao' ? 'Devolução nº ' + e.devolucoes[o.id]?.numero : o?.tipo === 'contagem' ? 'Contagem' : o?.tipo === 'transferencia' ? 'Reposição' : o?.tipo === 'producao' ? 'Produção nº ' + e.producoes[o.id]?.numero : 'Perda'
    return e.movimentos.filter((m) => (!produtoId || m.produtoId === produtoId) && (!tipo || m.tipo === tipo) && (!local || m.local === local) && no(m.em, f)).slice(-limite).reverse().map((m) => ({ ...m, produto: e.produtos[m.produtoId].nome, unidade: e.produtos[m.produtoId].unidade, documento: doc(m.origem), lugar: LOCAIS[m.local], quem: nome(e, m.por) }))
  },
  /** saldo inicial + entradas − vendas + devoluções − perdas ± contagem = saldo final, produto por produto */
  conciliacao(e, f) {
    const L = {}
    for (const m of e.movimentos) {
      const d = diaDe(m.em); if ((f.ate && d > f.ate) || (f.local && m.local !== f.local)) continue
      const l = (L[m.produtoId] ??= { produtoId: m.produtoId, nome: e.produtos[m.produtoId].nome, unidade: e.produtos[m.produtoId].unidade, inicial: 0, entrada: 0, venda: 0, devolucao: 0, perda: 0, ajuste: 0, transferencia: 0, producao: 0, final: 0 })
      if (f.de && d < f.de) l.inicial += m.qtd; else l[m.tipo === 'consumo' ? 'producao' : m.tipo] += m.qtd
      l.final = f.local ? m.saldoLocal : m.saldo
    }
    return lista(L).map((l) => ({ ...l, confere: l.inicial + l.entrada + l.venda + l.devolucao + l.perda + l.ajuste + l.transferencia + l.producao === l.final })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  },
  /** inventário rotativo: primeiro o que está há mais tempo sem contar e vale mais */
  contagem(e, { limite = 8, local = 'loja' }) {
    const visto = (p) => p.contado?.[local] ?? (local === 'loja' ? p.contadoEm : null) ?? 0
    return lista(e.produtos).filter((p) => p.ativo && (local === 'loja' || e.saldos[p.id]?.locais.deposito || p.contado?.deposito)).sort((a, b) => diaDe(visto(a)).localeCompare(diaDe(visto(b))) || (e.saldos[b.id]?.valorCent ?? 0) - (e.saldos[a.id]?.valorCent ?? 0)).slice(0, limite).map((p) => ({ id: p.id, nome: p.nome, unidade: p.unidade, contadoEm: visto(p) || null }))
  },
  /** o que levar do depósito para a banca: completa a previsão de um dia, até onde o depósito alcança */
  banca(e, { hoje }) {
    const prev = Object.fromEntries(consultas.sugestao(e, { hoje, todos: true }).linhas.map((l) => [l.produtoId, l.futuros[0].qtd]))
    return lista(e.produtos).filter((p) => p.ativo && (e.saldos[p.id]?.locais.deposito ?? 0) > 0).map((p) => {
      const { loja, deposito } = e.saldos[p.id].locais, falta = Math.max(0, (prev[p.id] || p.embalagens[0]?.qtd || 1000) - loja), passo = p.unidade === 'un' ? 1000 : 500
      return { id: p.id, nome: p.nome, unidade: p.unidade, banca: loja, deposito, sugerido: Math.min(deposito, Math.ceil(falta / passo) * passo) }
    }).sort((a, b) => a.banca / (prev[a.id] || 1) - b.banca / (prev[b.id] || 1))
  },
  /** receitas com custo de hoje, quanto dá para fazer e o que a previsão pede; e o que já foi produzido */
  producao(e, { hoje, ...f }) {
    const prev = Object.fromEntries(consultas.sugestao(e, { hoje, todos: true }).linhas.map((l) => [l.produtoId, l]))
    const pi = (i) => ({ ...i, nome: e.produtos[i.produtoId].nome, unidade: e.produtos[i.produtoId].unidade })
    const rend = (p, qtd, ls) => (p.unidade === 'kg' && ls.every((i) => e.produtos[i.produtoId].unidade === 'kg') ? (qtd / ls.reduce((t, i) => t + i.qtd, 0)) * 100 : null)
    const pp = agrupa(e.lotes, 'produtoId')
    return {
      fichas: lista(e.fichas).filter((x) => x.ativo).map((x) => {
        const { historicoPreco, ...p } = e.produtos[x.produtoId], s = e.saldos[p.id], custo = x.insumos.reduce((t, i) => t + divR(i.qtd * custoMedio(e.saldos[i.produtoId]), 1000), x.extraCent), semCusto = x.insumos.some((i) => !custoMedio(e.saldos[i.produtoId]))
        const cent = divR(custo * 1000, x.rende), vezes = Math.max(0, Math.min(...x.insumos.map((i) => (e.saldos[i.produtoId]?.qtd ?? 0) / i.qtd))), da = Math.floor(vezes * x.rende)
        const insumos = x.insumos.map((i) => ({ ...pi(i), locais: e.saldos[i.produtoId]?.locais ?? { loja: 0, deposito: 0 }, vencido: lotesRestantes(e, i.produtoId, pp).some((l) => l.validade && l.validade < hoje) }))
        return { ...x, produto: { ...p, qtd: s?.qtd ?? 0 }, insumos, custoCent: cent, semCusto, margemPct: semCusto ? null : ((p.precoCent - cent) / p.precoCent) * 100, rendimentoPct: rend(p, x.rende, x.insumos), daParaFazer: p.unidade === 'un' ? Math.floor(da / 1000) * 1000 : da, sugerido: prev[p.id]?.necessidade ?? 0 }
      }).sort((a, b) => b.sugerido - a.sugerido || a.produto.nome.localeCompare(b.produto.nome, 'pt-BR')),
      producoes: lista(e.producoes).filter((x) => no(x.em, f)).reverse().slice(0, 100).map((x) => { const p = e.produtos[x.produtoId]; return { ...x, nome: p.nome, unidade: p.unidade, insumos: x.insumos.map(pi), rendimentoPct: rend(p, x.qtd, x.insumos), previstoPct: rend(p, x.previstoQtd, x.insumos), quem: nome(e, x.por) } }),
      ultimas: Object.fromEntries(lista(e.producoes).filter((x) => !x.estorno).map((x) => [x.produtoId, { id: x.id, lote: x.lote, validade: x.validade, em: x.em }])),
    }
  },
  compras(e) {
    const f = (id) => e.fornecedores[id]?.nome ?? '—', pn = (i) => ({ ...i, nome: e.produtos[i.produtoId]?.nome ?? null, unidade: e.produtos[i.produtoId]?.unidade })
    return {
      fornecedores: lista(e.fornecedores).filter((x) => x.ativo), pedidos: lista(e.pedidos).map((p) => ({ ...p, fornecedor: f(p.fornecedorId), itens: p.itens.map(pn) })).reverse().slice(0, 60),
      notas: lista(e.notas).map((n) => ({ ...n, itens: n.itens.map(pn) })).reverse().slice(0, 60), recebimentos: lista(e.recebimentos).map((r) => ({ ...r, fornecedor: f(r.fornecedorId), itens: r.itens.map(pn), quem: nome(e, r.por) })).reverse().slice(0, 60),
    }
  },
  vendas(e, { sessaoId, busca, limite = 100, ...f }) {
    return lista(e.vendas).filter((v) => (sessaoId ? v.sessaoId === sessaoId : no(v.em, f)) && (!busca || v.numero.includes(busca))).slice(-limite).reverse().map((v) => ({ ...v, quem: nome(e, v.por), devolvidoCent: v.itens.reduce((t, i) => t + i.devolvidoCent, 0) }))
  },
  caixas(e, f) {
    return lista(e.sessoes).filter((s) => !s.fechamento || no(s.abertoEm, f)).reverse().map((s) => ({ id: s.id, numero: s.numero, terminal: s.terminal, abertoEm: s.abertoEm, abriu: nome(e, s.abertoPor), fundoCent: s.fundoCent, movs: s.movs.map((m) => ({ ...m, quem: nome(e, m.por) })), fechamento: s.fechamento && { ...s.fechamento, quem: nome(e, s.fechamento.por) }, retirados: s.retirados.map((x) => ({ ...x, quem: nome(e, x.por) })), resumo: esperado(e, s.id) }))
  },
  equipe: (e) => lista(e.usuarios),
  configuracao: (e) => ({ config: e.config, calendario: lista(e.calendario).sort((a, b) => a.dia.localeCompare(b.dia)) }),

  /** Compra sugerida. Devolve a conta inteira, passo a passo, para o comprador revisar. */
  sugestao(e, { hoje, orcamentoCent = 0, todos = false }) {
    const ini = somaDias(hoje, -e.config.diasHistorico), dias = []
    for (let d = ini; d < hoje; d = somaDias(d, 1)) dias.push(d)
    const V = {}, falta = {}, perda = {}, entrada = {}, primeiro = {}, abertos = new Set()
    for (const m of e.movimentos) {
      const d = diaDe(m.em), p = m.produtoId; primeiro[p] ??= d
      if (d < ini) continue
      if (m.tipo === 'venda' || m.tipo === 'devolucao') { (V[p] ??= {})[d] = (V[p][d] ?? 0) - m.qtd; if (m.tipo === 'venda') abertos.add(d) }
      if (m.tipo === 'consumo') (V[p] ??= {})[d] = (V[p][d] ?? 0) - m.qtd // o que vira bandeja também precisa ser comprado
      if (m.tipo === 'perda') perda[p] = (perda[p] ?? 0) - m.qtd
      if (m.tipo === 'entrada') entrada[p] = (entrada[p] ?? 0) + m.qtd
      if (m.saldo <= 0) (falta[p] ??= new Set()).add(d)
    }
    // dia sem nenhum movimento e com a prateleira já zerada também é ruptura
    const porProd = agrupa(e.movimentos, 'produtoId'), lotesP = agrupa(e.lotes, 'produtoId')
    for (const [p, ms] of Object.entries(porProd)) { let k = 0, s = 0; for (const d of dias) { while (k < ms.length && diaDe(ms[k].em) < d) s = ms[k++].saldo; const teve = k < ms.length && diaDe(ms[k].em) === d; if (!teve && s <= 0) (falta[p] ??= new Set()).add(d) } }

    const linhas = lista(e.produtos).filter((p) => p.ativo && (todos || !e.fichas[p.id]?.ativo)).map((p) => {
      const validos = dias.filter((d) => abertos.has(d) && d >= (primeiro[p.id] ?? '9999') && !e.calendario[d] && !falta[p.id]?.has(d))
      const val = (d) => Math.max(0, V[p.id]?.[d] ?? 0), media = (ds) => ds.reduce((t, d) => t + val(d), 0) / ds.length
      const base = validos.length >= 7 ? 'historico' : p.metaDia ? 'meta' : validos.length ? 'pouco_historico' : 'sem_base'
      const inteiro = (x) => (p.unidade === 'un' ? Math.round(x / 1000) * 1000 : Math.round(x)) // unidade não se divide
      const preve = (d) => {
        const iguais = validos.filter((x) => diaSemana(x) === diaSemana(d)), cal = e.calendario[d]
        const b = base === 'meta' ? p.metaDia : base === 'sem_base' ? 0 : iguais.length >= 2 ? media(iguais) : media(validos)
        return { dia: d, base: Math.round(b), iguais: iguais.length, fatorPct: cal?.fatorPct ?? 100, evento: cal?.nome ?? null, qtd: inteiro((b * (cal?.fatorPct ?? 100)) / 100) }
      }
      const futuros = Array.from({ length: p.coberturaDias }, (_, i) => preve(somaDias(hoje, i + 1)))
      const demanda = futuros.reduce((t, x) => t + x.qtd, 0), restoHoje = Math.max(0, preve(hoje).qtd - val(hoje))
      const quebraPct = entrada[p.id] ? Math.min(30, Math.round(((perda[p.id] ?? 0) / entrada[p.id]) * 100)) : 0, folga = p.unidade === 'un' ? Math.ceil((demanda * quebraPct) / 1e5) * 1000 : Math.round((demanda * quebraPct) / 100)
      const saldoAtual = e.saldos[p.id]?.qtd ?? 0, ultimo = somaDias(hoje, p.coberturaDias)
      const vencendo = lotesRestantes(e, p.id, lotesP).filter((l) => l.validade && l.validade <= hoje).reduce((t, l) => t + l.resta, 0)
      const vendavel = Math.max(0, saldoAtual - vencendo)
      const chegando = lista(e.pedidos).filter((x) => x.confirmado && ['aberto', 'parcial'].includes(x.status) && (!x.entrega || x.entrega <= ultimo)).flatMap((x) => x.itens).filter((i) => i.produtoId === p.id).reduce((t, i) => t + Math.max(0, i.embalagens - i.recebidas) * i.qtdPorEmb, 0)
      const sobra = Math.max(0, vendavel - restoHoje), necessidade = Math.max(0, demanda + folga - sobra - chegando)
      const emb = p.embalagens[0] ?? { nome: p.unidade === 'kg' ? 'kg' : 'unidade', qtd: 1000 }
      const embalagens = necessidade > 0 ? Math.max(p.minEmbalagens, Math.ceil(necessidade / emb.qtd)) : 0
      const custoEmbCent = divR((e.saldos[p.id]?.custoRef ?? 0) * emb.qtd, 1e6), porDia = demanda / p.coberturaDias
      return { produtoId: p.id, nome: p.nome, unidade: p.unidade, base, diasUsados: validos.length, rupturas: falta[p.id]?.size ?? 0, futuros, demanda, quebraPct, folga, saldoAtual, vencendo, vendavel, restoHoje, chegando, necessidade, embalagem: emb.nome, qtdPorEmb: emb.qtd, embalagens, custoEmbCent, custoCent: embalagens * custoEmbCent, durabilidade: porDia ? sobra / porDia : 99, sugerido: embalagens, cortado: false }
    }).sort((a, b) => a.durabilidade - b.durabilidade || b.demanda - a.demanda)
    let gasto = 0 // com orçamento: atende primeiro o que acaba antes
    for (const l of linhas) { if (orcamentoCent > 0 && l.embalagens && l.custoEmbCent) { const cabe = Math.floor((orcamentoCent - gasto) / l.custoEmbCent), q = Math.min(l.embalagens, Math.max(0, cabe)); l.cortado = q < l.embalagens; l.embalagens = q; l.custoCent = q * l.custoEmbCent } gasto += l.custoCent }
    return { hoje, paraCompraEm: somaDias(hoje, 1), orcamentoCent, totalCent: gasto, linhas }
  },
}
export function consultar(e, nomeC, args = {}) {
  if (!Object.hasOwn(consultas, nomeC)) throw new Error('Consulta desconhecida.')
  return consultas[nomeC](e, args)
}
