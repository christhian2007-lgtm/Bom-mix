import test from 'node:test'
import assert from 'node:assert/strict'
import { novoEstado, executar, esperado, totalItem, somaDias } from '../public/nucleo/motor.js'
import { consultar } from '../public/nucleo/consultas.js'
import { lerNFe, decimal } from '../public/nucleo/nfe.js'
import { Leitor, Estabilidade, lerEtiqueta, montarEtiqueta, interpretar } from '../public/nucleo/balanca.js'

let n = 0
const id = () => 'cmd-' + String(++n).padStart(8, '0')
const HOJE = '2027-01-12', agora = (d = HOJE, h = '15:00') => `${d}T${h}:00.000Z`
const faz = (e, tipo, dados, x = {}) => executar(e, { id: x.id ?? id(), tipo, dados, em: x.em ?? agora(), por: x.por ?? 'ger', autorizadoPor: x.aut }).resultado
const nega = (cod, f) => assert.throws(f, (x) => x.codigo === cod || assert.fail(`esperava ${cod}, veio ${x.codigo}: ${x.message}`))
function loja() {
  const e = novoEstado()
  faz(e, 'usuario.salvar', { id: 'adm', codigo: '001', nome: 'Admin', papel: 'admin' }, { por: 'adm' })
  faz(e, 'usuario.salvar', { id: 'ger', codigo: '002', nome: 'Gerente', papel: 'gerente' }, { por: 'adm' })
  faz(e, 'usuario.salvar', { id: 'op', codigo: '003', nome: 'Operador', papel: 'operador' }, { por: 'adm' })
  const p = (x) => faz(e, 'produto.salvar', { categoria: 'Frutas', ...x }, { em: '2026-01-01T12:00:00Z' })
  p({ id: 'tomate', plu: '10', nome: 'Tomate', unidade: 'kg', precoCent: 699, embalagens: [{ nome: 'caixa', qtd: 18000 }] })
  p({ id: 'ovos', plu: '20', nome: 'Ovos 30un', unidade: 'un', precoCent: 2200, embalagens: [{ nome: 'caixa', qtd: 12000 }] })
  faz(e, 'fornecedor.salvar', { id: 'ceasa', nome: 'Box CEASA', cnpj: '11.222.333/0001-81' })
  return e
}
const entra = (e, itens, x = {}) => faz(e, 'compra.receber', { fornecedorId: 'ceasa', pagamento: { forma: 'pix' }, itens, ...x })
const caixa80 = [{ produtoId: 'tomate', embalagens: 1, qtd: 18000, custoCent: 8000 }]
const abre = (e, fundoCent = 10000) => faz(e, 'caixa.abrir', { terminal: 'Caixa 1', fundoCent }, { por: 'op' }).id
let nv = 0
const venda = (e, s, itens, pagamentos, x = {}) => faz(e, 'venda.registrar', { sessaoId: s, numero: 'C1-' + ++nv, itens, pagamentos, ...x.d }, { por: 'op', ...x })
const q = (e, p) => e.saldos[p]?.qtd ?? 0

test('1. caixa de R$ 80 com 18 kg; 1,250 kg a R$ 6,99 = R$ 8,74 e baixa exata', () => {
  const e = loja(); entra(e, caixa80); const s = abre(e)
  assert.equal(totalItem(1250, 699), 874)
  const r = venda(e, s, [{ produtoId: 'tomate', qtd: 1250, precoCent: 699 }], [{ metodo: 'dinheiro', valorCent: 1000 }])
  assert.deepEqual([r.totalCent, r.trocoCent], [874, 126])
  assert.equal(e.movimentos.at(-1).qtd, -1250); assert.equal(q(e, 'tomate'), 16750)
  assert.equal(e.movimentos.at(-1).custoCent, -556); assert.equal(e.saldos.tomate.valorCent, 7444)
})
test('2. descarte de 2 kg baixa estoque e registra custo, sem venda', () => {
  const e = loja(); entra(e, caixa80)
  const r = faz(e, 'estoque.perda', { produtoId: 'tomate', qtd: 2000, motivo: 'Estragado' }, { por: 'op' })
  assert.equal(q(e, 'tomate'), 16000); assert.equal(r.custoCent, 889); assert.equal(Object.keys(e.vendas).length, 0)
  const p = consultar(e, 'painel', { de: HOJE, ate: HOJE }); assert.equal(p.perdasCent, 889); assert.equal(p.faturamentoCent, 0)
  nega('PERDA_MAIOR', () => faz(e, 'estoque.perda', { produtoId: 'tomate', qtd: 99000, motivo: 'Estragado' }))
})
const chave = (() => { const c = '3327011122233300018155001000000123100000012'.padEnd(43, '7').slice(0, 43); let s = 0, p = 2; for (let i = 42; i >= 0; i--) { s += c[i] * p; p = p === 9 ? 2 : p + 1 } const r = s % 11; return c + (r < 2 ? 0 : 11 - r) })()
const XML = `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${chave}" versao="4.00"><ide><nNF>123</nNF><dhEmi>2027-01-12T05:10:00-03:00</dhEmi></ide><emit><CNPJ>11222333000181</CNPJ><xNome>Box &amp; Filhos</xNome></emit><det nItem="1"><prod><cProd>T1</cProd><cEAN>SEM GTIN</cEAN><xProd>TOMATE CX</xProd><NCM>07020000</NCM><uCom>cx</uCom><qCom>3.0000</qCom><vProd>240.00</vProd></prod></det><total><ICMSTot><vNF>240.00</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`
test('3. recebimento parcial, divergência e XML repetido', () => {
  const e = loja()
  const p = faz(e, 'pedido.criar', { fornecedorId: 'ceasa', confirmado: true, entrega: HOJE, itens: [{ produtoId: 'tomate', embalagem: 'caixa', embalagens: 3, qtdPorEmb: 18000, custoEmbCent: 8000 }] })
  const nf = lerNFe(XML); assert.equal(nf.itens[0].qtd, 3000); assert.equal(nf.emitente, 'Box & Filhos'); assert.equal(decimal('80.005', 2), 8001)
  const nota = faz(e, 'nota.importar', nf); assert.equal(nota.pedidoId, p.id); assert.equal(nota.fornecedorId, 'ceasa')
  nega('NOTA_DUPLICADA', () => faz(e, 'nota.importar', nf)); assert.equal(q(e, 'tomate'), 0)
  const r = faz(e, 'compra.receber', { pedidoId: p.id, notaChave: chave, pagamento: { forma: 'pix' }, itens: [{ produtoId: 'tomate', embalagens: 2, qtd: 35200, custoCent: 16000, codigoXml: 'T1' }] })
  assert.equal(e.pedidos[p.id].status, 'parcial'); assert.equal(q(e, 'tomate'), 35200)
  assert.ok(r.divergencias.some((d) => d.tipo === 'peso' && d.previsto === 36000 && d.real === 35200)); assert.ok(r.divergencias.some((d) => d.tipo === 'total_nota'))
  nega('NOTA_JA_RECEBIDA', () => faz(e, 'compra.receber', { notaChave: chave, fornecedorId: 'ceasa', itens: caixa80 }))
  faz(e, 'compra.receber', { pedidoId: p.id, itens: caixa80 }); assert.equal(e.pedidos[p.id].status, 'recebido')
  assert.equal(e.deParaXml['11222333000181|T1'], 'tomate')
})
test('4. fechamento com dinheiro, Pix, cartão, sangria, compra paga na gaveta e diferença', () => {
  const e = loja(); entra(e, caixa80); const s = abre(e), i = [{ produtoId: 'tomate', qtd: 1000, precoCent: 699 }]
  venda(e, s, i, [{ metodo: 'dinheiro', valorCent: 1000 }]); venda(e, s, i, [{ metodo: 'pix', valorCent: 699 }]); venda(e, s, i, [{ metodo: 'credito', valorCent: 400 }, { metodo: 'dinheiro', valorCent: 300 }])
  faz(e, 'caixa.movimentar', { sessaoId: s, tipo: 'sangria', valorCent: 5000, motivo: 'Cofre' }, { por: 'op' }); faz(e, 'caixa.movimentar', { sessaoId: s, tipo: 'suprimento', valorCent: 6000, motivo: 'Troco' }, { por: 'op' })
  entra(e, [{ produtoId: 'ovos', embalagens: 1, qtd: 12000, custoCent: 9000 }], { pagamento: { forma: 'caixa', sessaoId: s } })
  const din = 10000 + 699 + 299 - 5000 + 6000 - 9000
  assert.deepEqual(esperado(e, s).porMetodo, { dinheiro: din, pix: 699, debito: 0, credito: 400 })
  const f = faz(e, 'caixa.fechar', { sessaoId: s, contado: { dinheiro: din - 200, pix: 699, debito: 0, credito: 400 } }, { por: 'op' })
  assert.equal(f.totalDiferenca, -200); assert.ok(e.pendencias.some((p) => p.tipo === 'caixa_diferenca'))
  nega('CAIXA_FECHADO', () => faz(e, 'caixa.movimentar', { sessaoId: s, tipo: 'sangria', valorCent: 1, motivo: 'x' }))
})
test('5. venda reenviada não duplica; devolução parcial mantém caixa, estoque e relatório iguais', () => {
  const e = loja(); entra(e, caixa80); const s = abre(e)
  const cmd = { id: 'venda-offline-1', tipo: 'venda.registrar', em: agora(), por: 'op', dados: { sessaoId: s, numero: 'C1-900', itens: [{ produtoId: 'tomate', qtd: 1250, precoCent: 699 }], pagamentos: [{ metodo: 'dinheiro', valorCent: 874 }] } }
  const a = executar(e, cmd), foto = JSON.stringify([e.saldos, e.vendas, e.movimentos.length]), b = executar(e, structuredClone(cmd))
  assert.equal(a.repetido, false); assert.equal(b.repetido, true); assert.deepEqual(a.resultado, b.resultado); assert.equal(JSON.stringify([e.saldos, e.vendas, e.movimentos.length]), foto)
  nega('ID_REUTILIZADO', () => executar(e, { ...cmd, dados: { ...cmd.dados, numero: 'C1-901' } }))
  nega('SEM_PERMISSAO', () => faz(e, 'venda.devolver', { vendaId: cmd.id, sessaoId: s, motivo: 'x', itens: [{ item: 0, qtd: 250 }] }, { por: 'op' }))
  const d = faz(e, 'venda.devolver', { vendaId: cmd.id, sessaoId: s, motivo: 'Passado', itens: [{ item: 0, qtd: 250, destino: 'descarte' }] }, { por: 'op', aut: 'ger' })
  assert.equal(d.totalCent, 175); assert.equal(q(e, 'tomate'), 16750); assert.equal(esperado(e, s).porMetodo.dinheiro, 10000 + 874 - 175)
  const l = consultar(e, 'faturamento', { de: HOJE, ate: HOJE }).linhas[0]
  assert.deepEqual([l.kg, l.un, l.faturamentoCent, l.confere], [1000, null, 699, true])
  faz(e, 'venda.devolver', { vendaId: cmd.id, sessaoId: s, motivo: 'Resto', tudo: true })
  assert.equal(consultar(e, 'faturamento', {}).total.faturamentoCent, 0); assert.equal(e.vendas[cmd.id].itens[0].devolvidoCusto, e.vendas[cmd.id].itens[0].custoCent)
  nega('SEM_ITENS', () => faz(e, 'venda.devolver', { vendaId: cmd.id, sessaoId: s, motivo: 'x', tudo: true }))
})
test('6. relatório por produto separa kg de unidade e bate com o estoque', () => {
  const e = loja(); entra(e, [...caixa80, { produtoId: 'ovos', embalagens: 1, qtd: 12000, custoCent: 18000 }]); const s = abre(e)
  venda(e, s, [{ produtoId: 'tomate', qtd: 2500, precoCent: 699 }, { produtoId: 'ovos', qtd: 2000, precoCent: 2200 }], [{ metodo: 'pix', valorCent: 6048 }], { d: { descontoCent: 100 }, aut: 'ger' })
  const r = consultar(e, 'faturamento', { de: HOJE, ate: HOJE }), v = Object.values(e.vendas)[0]
  assert.deepEqual([r.total.kg, r.total.un, r.total.faturamentoCent, r.total.confere], [2500, 2000, 6048, true])
  assert.equal(v.itens.reduce((t, i) => t + i.totalCent, 0), v.totalCent)
  assert.equal(e.movimentos.filter((m) => m.produtoId === 'ovos').reduce((t, m) => t + m.qtd, 0), q(e, 'ovos'))
})
test('estoque negativo não trava a venda, vira pendência e o custo se acerta na entrada', () => {
  const e = loja(), s = abre(e); venda(e, s, [{ produtoId: 'tomate', qtd: 1000, precoCent: 650 }], [{ metodo: 'pix', valorCent: 650 }])
  assert.deepEqual(e.pendencias.map((p) => p.tipo), ['preco_diferente', 'estoque_negativo'])
  entra(e, caixa80); assert.equal(q(e, 'tomate'), 17000); assert.equal(e.saldos.tomate.valorCent, 7556)
  const soma = e.movimentos.reduce((t, m) => t + m.custoCent + m.acertoCent, 0); assert.equal(soma, 7556)
})
test('recusas não alteram o estado', () => {
  const e = loja(); entra(e, caixa80); const s = abre(e), foto = JSON.stringify(e), i = [{ produtoId: 'tomate', qtd: 1000, precoCent: 699 }]
  nega('PAGAMENTO_MENOR', () => venda(e, s, i, [{ metodo: 'pix', valorCent: 600 }])); nega('TROCO', () => venda(e, s, i, [{ metodo: 'pix', valorCent: 900 }]))
  nega('SEM_PERMISSAO', () => venda(e, s, i, [{ metodo: 'pix', valorCent: 600 }], { d: { descontoCent: 99 } })); nega('CAIXA_JA_ABERTO', () => abre(e)); nega('VALOR_INVALIDO', () => venda(e, s, [{ produtoId: 'ovos', qtd: 1500, precoCent: 2200 }], []))
  nega('SEM_PERMISSAO', () => faz(e, 'produto.salvar', { id: 'x', plu: '1', nome: 'x', unidade: 'kg', precoCent: 1 }, { por: 'op' })); nega('COMANDO', () => faz(e, 'constructor', {}))
  assert.equal(JSON.stringify(e), foto)
})
test('fiscal: rejeição e contingência são estados separados do pagamento', () => {
  const e = loja(); entra(e, caixa80); faz(e, 'config.salvar', { fiscal: 'simulado' }, { por: 'adm' }); const s = abre(e)
  venda(e, s, [{ produtoId: 'tomate', qtd: 1000, precoCent: 699 }], [{ metodo: 'pix', valorCent: 699 }]); const v = Object.values(e.vendas)[0], f = (status) => faz(e, 'fiscal.registrar', { vendaId: v.id, status, simulado: true })
  f('rejeitado'); nega('FISCAL_TRANSICAO', () => f('autorizado')); f('pendente'); f('contingencia'); f('autorizado'); assert.equal(v.fiscal.simulado, true); assert.equal(v.pagamentos[0].valorCent, 699)
})
test('sugestão usa o mesmo dia da semana, ignora ruptura e respeita caixa e orçamento', () => {
  const e = loja(), ini = '2026-12-15'; let d = ini
  for (let k = 0; k < 28; k++, d = somaDias(d, 1)) {
    const x = { em: agora(d, '11:00') }
    faz(e, 'compra.receber', { fornecedorId: 'ceasa', itens: [{ produtoId: 'tomate', embalagens: 1, qtd: 18000, custoCent: 8000, validade: '2027-12-31' }] }, x)
    const s = faz(e, 'caixa.abrir', { terminal: 'Caixa 1', fundoCent: 0 }, { ...x, por: 'op' }).id, qtd = k === 22 ? 19000 : new Date(d + 'T12:00Z').getUTCDay() === 3 ? 12000 : 8000
    venda(e, s, [{ produtoId: 'tomate', qtd, precoCent: 699 }], [{ metodo: 'pix', valorCent: totalItem(qtd, 699) }], { em: agora(d, '14:00') })
    faz(e, 'caixa.fechar', { sessaoId: s, contado: { dinheiro: 0, pix: 0, debito: 0, credito: 0 } }, { em: agora(d, '20:00') })
    if (q(e, 'tomate') > 0) faz(e, 'estoque.contar', { itens: [{ produtoId: 'tomate', contado: 1000 }] }, { em: agora(d, '21:00') })
  }
  assert.equal(d, HOJE)
  const l = consultar(e, 'sugestao', { hoje: HOJE }).linhas.find((x) => x.produtoId === 'tomate') // terça → quarta (12) + quinta (8)
  assert.equal(l.demanda, 20000); assert.equal(l.base, 'historico'); assert.equal(l.embalagens, Math.ceil(l.necessidade / 18000))
  assert.equal(l.necessidade, l.demanda + l.folga - Math.max(0, l.vendavel - l.restoHoje) - l.chegando)
  const o = consultar(e, 'sugestao', { hoje: HOJE, orcamentoCent: 100 }); assert.equal(o.totalCent, 0); assert.ok(o.linhas.some((x) => x.cortado))
})
test('balança: quadros quebrados, instável, negativo, sobrecarga, ProtF e lixo', () => {
  const b = (s) => [...s].map((c) => c.charCodeAt(0)), l = new Leitor()
  assert.deepEqual(l.alimentar(b('xx\x02012')), []); assert.deepEqual(l.alimentar(b('50\x03\x02III')), [{ estado: 'peso', g: 1250 }])
  assert.deepEqual(l.alimentar(b('II\x03\x02NNNNN\x03\x02SSSSS\x03\x02+ 1.250\x03\x0299\x03')), [{ estado: 'instavel' }, { estado: 'negativo' }, { estado: 'sobrecarga' }, { estado: 'peso', g: 1250 }])
  assert.deepEqual(interpretar('-0.100'), { estado: 'negativo' }); assert.equal(interpretar('12A50'), null)
})
test('balança: só peso estável, e um lançamento por colocação', () => {
  const s = new Estabilidade(), p = (g) => s.ler({ estado: 'peso', g })
  assert.equal(p(1250).pronto, false); assert.equal(p(1248).pronto, false); p(1250); p(1250); assert.equal(p(1250).pronto, true); s.usar(); assert.equal(p(1250).estado, 'retire')
  p(0); p(0); assert.equal(p(0).estado, 'vazio'); p(800); p(800); assert.equal(p(800).pronto, true)
})
test('etiqueta de balança: ida e volta, dígito errado e venda pelo valor impresso', () => {
  const c = montarEtiqueta(10, 874); assert.deepEqual(lerEtiqueta(c), { plu: 10, totalCent: 874 }); assert.equal(lerEtiqueta(c.slice(0, 12) + ((+c[12] + 1) % 10)), null)
  const e = loja(); entra(e, caixa80); const s = abre(e), qtd = Math.round((874 * 1000) / 699)
  assert.equal(venda(e, s, [{ produtoId: 'tomate', qtd, precoCent: 699, origemPeso: 'etiqueta', totalCent: 874 }], [{ metodo: 'pix', valorCent: 874 }]).totalCent, 874)
  nega('ETIQUETA_INCOERENTE', () => venda(e, s, [{ produtoId: 'tomate', qtd, precoCent: 699, origemPeso: 'etiqueta', totalCent: 500 }], [{ metodo: 'pix', valorCent: 500 }]))
})
test('emissão fiscal real é recusada enquanto não houver integrador', () => {
  const e = loja(); entra(e, caixa80); const s = abre(e); venda(e, s, [{ produtoId: 'tomate', qtd: 1000, precoCent: 699 }], [{ metodo: 'pix', valorCent: 699 }])
  nega('FISCAL_NAO_HOMOLOGADO', () => faz(e, 'fiscal.registrar', { vendaId: Object.keys(e.vendas)[0], status: 'pendente' }))
})
test('frete entra no custo por kg sem perder centavo e a compra paga inclui o frete', () => {
  const e = loja(), r = entra(e, [...caixa80, { produtoId: 'ovos', embalagens: 1, qtd: 12000, custoCent: 4001 }], { freteCent: 1000 })
  assert.equal(r.totalCent, 13001); assert.equal(e.saldos.tomate.valorCent + e.saldos.ovos.valorCent, 13001); assert.equal(e.saldos.tomate.valorCent, 8667)
  assert.equal(consultar(e, 'painel', {}).comprasPagasCent, 13001)
})
test('mudar a sugestão exige justificativa', () => {
  const e = loja(), p = (x) => faz(e, 'pedido.criar', { fornecedorId: 'ceasa', itens: [{ produtoId: 'tomate', embalagens: 3, sugerido: 2, qtdPorEmb: 18000 }], ...x })
  nega('CAMPO_OBRIGATORIO', () => p({})); assert.equal(p({ justificativa: 'Preço bom' }).justificativa, 'Preço bom')
})
test('peso digitado sem gerente não perde a venda, mas vira pendência', () => {
  const e = loja(); entra(e, caixa80); const s = abre(e), i = [{ produtoId: 'tomate', qtd: 1000, precoCent: 699, origemPeso: 'digitado' }], pg = [{ metodo: 'pix', valorCent: 699 }]
  venda(e, s, i, pg, { d: { v: 2 }, aut: 'ger' }); assert.equal(e.pendencias.length, 0)
  venda(e, s, [{ ...i[0], origemPeso: 'balanca' }], pg, { d: { v: 2 } }); assert.equal(e.pendencias.length, 0)
  venda(e, s, i, pg, { d: { v: 2 } }); assert.equal(e.pendencias[0].tipo, 'peso_digitado')
})
test('conferência por produto fecha com entrada, venda, devolução, perda e contagem', () => {
  const e = loja(); entra(e, caixa80, {}); const s = abre(e); venda(e, s, [{ produtoId: 'tomate', qtd: 1250, precoCent: 699 }], [{ metodo: 'pix', valorCent: 874 }])
  faz(e, 'venda.devolver', { vendaId: Object.keys(e.vendas)[0], sessaoId: s, motivo: 'x', itens: [{ item: 0, qtd: 250 }] }); faz(e, 'estoque.perda', { produtoId: 'tomate', qtd: 2000, motivo: 'Estragado' }); faz(e, 'estoque.contar', { itens: [{ produtoId: 'tomate', contado: 14900 }] })
  const l = consultar(e, 'conciliacao', { de: HOJE, ate: HOJE })[0]
  assert.deepEqual([l.inicial, l.entrada, l.venda, l.devolucao, l.perda, l.ajuste, l.final, l.confere], [0, 18000, -1250, 250, -2000, -100, 14900, true])
})
test('depósito e banca: recebe atrás, repõe, vende da banca, e o total nunca muda na transferência', () => {
  const e = loja(); entra(e, caixa80, { local: 'deposito' }); const s = abre(e), L = () => e.saldos.tomate.locais, t = (de, para, qtd) => faz(e, 'estoque.transferir', { de, para, itens: [{ produtoId: 'tomate', qtd }] }, { por: 'op' })
  assert.deepEqual(L(), { loja: 0, deposito: 18000 }); nega('LOCAL_SEM_SALDO', () => t('deposito', 'loja', 18001)); nega('LOCAL_SEM_SALDO', () => t('loja', 'deposito', 1))
  t('deposito', 'loja', 8000); assert.deepEqual([q(e, 'tomate'), e.saldos.tomate.valorCent], [18000, 8000])
  venda(e, s, [{ produtoId: 'tomate', qtd: 1250, precoCent: 699 }], [{ metodo: 'pix', valorCent: 874 }]); assert.deepEqual(L(), { loja: 6750, deposito: 10000 })
  nega('PERDA_MAIOR', () => faz(e, 'estoque.perda', { produtoId: 'tomate', local: 'loja', qtd: 7000, motivo: 'Estragado' })); faz(e, 'estoque.perda', { produtoId: 'tomate', local: 'deposito', qtd: 2000, motivo: 'Estragado' })
  faz(e, 'estoque.contar', { local: 'deposito', itens: [{ produtoId: 'tomate', contado: 7900 }] }); assert.deepEqual(L(), { loja: 6750, deposito: 7900 }); assert.equal(q(e, 'tomate'), 14650)
  for (const local of [undefined, 'loja', 'deposito']) assert.ok(consultar(e, 'conciliacao', { de: HOJE, ate: HOJE, local })[0].confere)
  venda(e, s, [{ produtoId: 'tomate', qtd: 7000, precoCent: 699 }], [{ metodo: 'pix', valorCent: 4893 }]); assert.ok(consultar(e, 'pendencias').some((p) => p.tipo === 'banca')); assert.equal(q(e, 'tomate'), 7650)
})
