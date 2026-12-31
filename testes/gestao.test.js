import test from 'node:test'
import assert from 'node:assert/strict'
import { novoEstado, executar, somaMeses } from '../public/nucleo/motor.js'
import { consultar } from '../public/nucleo/consultas.js'

function loja() {
  const e = novoEstado(); let n = 0
  const faz = (tipo, dados, em = '2026-12-10T12:00:00Z', por = 'adm') => executar(e, { id: 'gestao-' + String(++n).padStart(4, '0'), tipo, em, por, dados }).resultado
  faz('usuario.salvar', { id: 'adm', codigo: '001', nome: 'Dona', papel: 'admin' }); faz('usuario.salvar', { id: 'op', codigo: '002', nome: 'Op', papel: 'operador' })
  faz('produto.salvar', { id: 'tom', nome: 'Tomate', categoria: 'Legumes', unidade: 'kg', precoCent: 1000, validadeDias: 5 }); faz('produto.salvar', { id: 'alf', nome: 'Alface', categoria: 'Folhas', unidade: 'un', precoCent: 300 })
  faz('fornecedor.salvar', { id: 'f', nome: 'Sítio' })
  const recusa = (cod, tipo, dados, em, por) => assert.throws(() => faz(tipo, dados, em, por), (x) => x.codigo === cod, `${tipo} devia recusar com ${cod}`)
  return { e, faz, recusa, ve: (q, a) => consultar(e, q, a) }
}

test('mês seguinte respeita mês curto e virada do ano', () => {
  assert.deepEqual([somaMeses('2027-01-31', 1), somaMeses('2028-01-31', 1), somaMeses('2026-12-15', 1), somaMeses('2026-11-30', 14)], ['2027-02-28', '2028-02-29', '2027-01-15', '2028-01-30'])
})
test('conta: uma vez, repetida, parcelada sem perder centavo, paga, estornada e tirada', () => {
  const { e, faz, recusa, ve } = loja()
  faz('conta.salvar', { id: 'alug', tipo: 'pagar', descricao: 'Aluguel', categoria: 'Aluguel', valorCent: 200000, vence: '2026-12-31', como: 'repete', vezes: 3 })
  assert.deepEqual(['alug', 'alug-2', 'alug-3'].map((i) => e.contas[i].vence), ['2026-12-31', '2027-01-31', '2027-02-28'])
  faz('conta.salvar', { id: 'freez', tipo: 'pagar', descricao: 'Freezer', categoria: 'Equipamento e obra', valorCent: 100000, vence: '2026-12-05', como: 'parcela', vezes: 3 })
  assert.equal(['freez', 'freez-2', 'freez-3'].reduce((t, i) => t + e.contas[i].valorCent, 0), 100000)
  let f = ve('financeiro', { hoje: '2026-12-10' }); assert.equal(f.resumo.atrasadas, 1); assert.equal(f.resumo.atrasadoCent, 33333); assert.equal(f.dias[0].saiCent, 33333); assert.equal(f.dias[21].saiCent, 200000)
  assert.equal(ve('pendencias', { hoje: '2026-12-10' }).filter((p) => p.tipo === 'conta').length, 1)
  faz('conta.baixar', { contaId: 'freez', forma: 'pix' }); recusa('JA_PAGO', 'conta.baixar', { contaId: 'freez', forma: 'pix' }); recusa('CONTA_ENCERRADA', 'conta.salvar', { id: 'freez', tipo: 'pagar', descricao: 'x', categoria: 'Aluguel', valorCent: 1, vence: '2026-12-05' })
  recusa('CONTA_ENCERRADA', 'conta.excluir', { contaId: 'freez' }); faz('conta.estornar', { contaId: 'freez' }); assert.equal(e.contas.freez.situacao, 'aberta')
  assert.equal(faz('conta.excluir', { contaId: 'alug-2', seguintes: true }).tiradas, 2); assert.equal(e.contas.alug.situacao, 'aberta')
  recusa('VALOR_INVALIDO', 'conta.salvar', { tipo: 'pagar', descricao: 'x', categoria: 'Aluguel', valorCent: 100, vence: '2026-02-30' }); recusa('CAMPO_OBRIGATORIO', 'conta.salvar', { tipo: 'pagar', descricao: 'x', categoria: 'Nada', valorCent: 100, vence: '2026-12-01' })
  recusa('SEM_PERMISSAO', 'conta.salvar', { tipo: 'pagar', descricao: 'x', categoria: 'Aluguel', valorCent: 100, vence: '2026-12-01' }, undefined, 'op'); recusa('VALOR_INVALIDO', 'conta.baixar', { contaId: 'alug', forma: 'pix', dia: '2026-12-11' })
})
test('conta paga com dinheiro da gaveta sai do caixa e volta no estorno', () => {
  const { e, faz, recusa } = loja(); faz('caixa.abrir', { id: 'sess', terminal: 'Caixa 1', fundoCent: 10000 })
  faz('conta.salvar', { id: 'gas', tipo: 'pagar', descricao: 'Gelo', categoria: 'Outras despesas', valorCent: 1500, vence: '2026-12-10' }); faz('conta.baixar', { contaId: 'gas', forma: 'caixa', sessaoId: 'sess' })
  assert.deepEqual(e.sessoes.sess.movs.map((m) => [m.tipo, m.valorCent]), [['sangria', 1500]]); faz('conta.estornar', { contaId: 'gas' }); assert.deepEqual(e.sessoes.sess.movs.map((m) => m.tipo), ['sangria', 'suprimento'])
  recusa('CAIXA_NAO_ENCONTRADO', 'conta.baixar', { contaId: 'gas', forma: 'caixa', sessaoId: 'outro' }); assert.equal(e.contas.gas.situacao, 'aberta')
})
test('resultado, cartão a cair, início e indicadores batem na conta', () => {
  const { faz, recusa, ve } = loja()
  faz('config.salvar', { taxas: { pix: { taxa: 0, dias: 0 }, debito: { taxa: 100, dias: 1 }, credito: { taxa: 300, dias: 30 } }, metaDiaCent: 20000 }); recusa('VALOR_INVALIDO', 'config.salvar', { taxas: { pix: { taxa: -1, dias: 0 } } })
  faz('compra.receber', { fornecedorId: 'f', itens: [{ produtoId: 'tom', qtd: 20000, custoCent: 8000 }, { produtoId: 'alf', qtd: 10000, custoCent: 1000 }], pagamento: { forma: 'pendente', vence: '2026-12-20' } }, '2026-12-09T12:00:00Z')
  faz('caixa.abrir', { id: 'sess', terminal: 'Caixa 1', fundoCent: 0 })
  faz('venda.registrar', { id: 'v1', numero: '1-1', sessaoId: 'sess', itens: [{ produtoId: 'tom', qtd: 10000, precoCent: 1000 }], pagamentos: [{ metodo: 'credito', valorCent: 10000 }] }, '2026-12-10T13:30:00Z')
  faz('estoque.perda', { produtoId: 'tom', qtd: 1000, motivo: 'Amassado' })
  faz('conta.salvar', { tipo: 'pagar', descricao: 'Luz', categoria: 'Energia', valorCent: 2000, vence: '2026-12-15' }); faz('conta.salvar', { tipo: 'pagar', descricao: 'Retirada', categoria: 'Retirada do dono', valorCent: 1000, vence: '2026-12-15' }); faz('conta.salvar', { tipo: 'receber', descricao: 'Caixa vazia', valorCent: 500, vence: '2026-12-15' })
  const r = ve('resultado', { de: '2026-12-01', ate: '2026-12-31' })
  assert.deepEqual([r.vendasCent, r.cmvCent, r.perdasCent, r.taxasCent, r.despesasCent, r.outrasCent, r.resultadoCent, r.ficouCent], [10000, 4000, 400, 300, 2000, 500, 3800, 2800])
  assert.equal(r.empateDiaCent, Math.ceil(2000 / .53 / 31))
  const f = ve('financeiro', { hoje: '2026-12-11' }); assert.equal(f.resumo.cartaoCent, 9700); assert.equal(f.dias.find((d) => d.dia === '2027-01-09').entraCent, 9700); assert.equal(f.abertas.find((x) => x.origem === 'compra').vence, '2026-12-20')
  assert.equal(ve('pendencias', { hoje: '2026-12-11' }).some((p) => p.tipo === 'compra_pagar'), false); assert.equal(ve('pendencias', { hoje: '2026-12-20' }).some((p) => p.tipo === 'compra_pagar'), true)
  const i = ve('inicio', { de: '2026-12-10', ate: '2026-12-10', hoje: '2026-12-10', agora: '2026-12-10T20:00:00Z' }); assert.equal(i.porHora[10], 10000); assert.equal(i.p.faturamentoCent, 10000); assert.equal(i.metaCent, 20000); assert.equal(i.antes.cupons, 0); assert.deepEqual(i.passos, [true, true, true, true, true])
  const antes = ve('inicio', { de: '2026-12-17', ate: '2026-12-17', hoje: '2026-12-17', agora: '2026-12-17T13:00:00Z' }).antes, depois = ve('inicio', { de: '2026-12-17', ate: '2026-12-17', hoje: '2026-12-17', agora: '2026-12-17T14:00:00Z' }).antes
  assert.deepEqual([antes.faturamentoCent, depois.faturamentoCent, depois.margemCent], [0, 10000, 6000]) // compara até a mesma hora
  const k = ve('indicadores', { de: '2026-12-01', ate: '2026-12-31' }); assert.equal(k.abc[0].classe, 'A'); assert.deepEqual(k.parados.map((p) => p.produtoId), ['alf']); assert.equal(k.horas[10].cupons, 1)
  const v = ve('validade', { hoje: '2026-12-12' }); assert.equal(v[0].dias, 2); assert.equal(v[0].resta, 9000)
})
test('concorrente guarda o último preço de cada loja; TV nunca leva custo', () => {
  const { faz, ve } = loja(); faz('concorrente.anotar', { produtoId: 'tom', loja: 'Mercado A', precoCent: 900 }); faz('concorrente.anotar', { produtoId: 'tom', loja: 'mercado a', precoCent: 850 }); faz('concorrente.anotar', { produtoId: 'tom', loja: 'Feira', precoCent: 950 })
  const t = ve('concorrencia')[0]; assert.equal(t.id, 'tom'); assert.equal(t.menorCent, 850); assert.equal(t.notas.length, 2); assert.doesNotMatch(JSON.stringify(ve('tv')), /custo|margem/i)
})
test('promoção rápida: vale só no período e nos dias, caixa sem rede tem tolerância, histórico e cupom certos', async () => {
  const { conferirPrecos, promoEm } = await import('../public/nucleo/motor.js'), { montar } = await import('../public/nucleo/documentos.js')
  const { e, faz, recusa, ve } = loja(), it = (precoCent) => [{ produtoId: 'tom', precoCent }]; const Q = '2026-12-09' // quarta
  recusa('PROMO_PRECO', 'promocao.criar', { de: Q, ate: Q, itens: it(1000) }, Q + 'T12:00:00Z'); recusa('SEM_ITENS', 'promocao.criar', { de: Q, ate: Q, itens: [] }, Q + 'T12:00:00Z'); recusa('VALOR_INVALIDO', 'promocao.criar', { de: '2026-12-01', ate: '2026-12-02', itens: it(500) }, Q + 'T12:00:00Z'); recusa('VALOR_INVALIDO', 'promocao.criar', { de: Q, ate: Q, semana: [1], itens: it(500) }, Q + 'T12:00:00Z'); recusa('SEM_PERMISSAO', 'promocao.criar', { de: Q, ate: Q, itens: it(500) }, Q + 'T12:00:00Z', 'op')
  faz('promocao.criar', { id: 'qua', nome: 'Quarta', de: Q, ate: '2026-12-31', semana: [3], itens: it(700) }, Q + 'T12:00:00Z'); const l = Object.values(e.promocoes), em = (d, h = '15:00') => `${d}T${h}:00Z`
  assert.equal(promoEm(l, 'tom', em(Q)).precoCent, 700); assert.equal(promoEm(l, 'tom', em('2026-12-10')), null); assert.equal(promoEm(l, 'tom', em('2026-12-16')).precoCent, 700); assert.equal(promoEm(l, 'alf', em(Q)), null)
  assert.equal(promoEm(l, 'tom', em('2026-12-10', '02:59')).precoCent, 700); assert.equal(promoEm(l, 'tom', em('2026-12-10', '03:00')), null) // vira à meia-noite do Rio
  faz('compra.receber', { fornecedorId: 'f', itens: [{ produtoId: 'tom', qtd: 50000, custoCent: 20000 }] }, em(Q, '12:30')); faz('caixa.abrir', { id: 'sess', terminal: 'Caixa 1', fundoCent: 0 }, em(Q, '12:40'))
  const venda = (id, precoCent, qd, x = {}) => ({ id, tipo: 'venda.registrar', em: qd, por: 'op', dados: { v: 2, id, numero: id, sessaoId: 'sess', itens: [{ produtoId: 'tom', qtd: 2000, precoCent, origemPeso: 'balanca', ...x }], pagamentos: [{ metodo: 'pix', valorCent: 2 * precoCent }] } }), passa = (v) => conferirPrecos(e, v, false), barra = (v) => assert.throws(() => passa(v), (y) => y.codigo === 'PRECO_NAO_AUTORIZADO')
  passa(venda('venda-001', 700, em(Q))); barra(venda('venda-002', 699, em(Q))); passa(venda('venda-003', 1000, em(Q))); passa(venda('venda-004', 700, em('2026-12-10', '05:00'))); barra(venda('venda-005', 700, em('2026-12-11', '20:00')))
  executar(e, venda('venda-001', 700, em(Q))); const i = e.vendas['venda-001'].itens[0]; assert.deepEqual([i.promocaoId, i.precoCheioCent, i.totalCent], ['qua', 1000, 1400]); assert.equal(e.pendencias.length, 0)
  const cupom = montar('venda', e, 'venda-001', {}).linhas.map((x) => x.s ?? '').join('\n'); assert.match(cupom, /promoção: de R?\$?\s?10,00/); assert.match(cupom, /economizou.*6,00/)
  executar(e, venda('venda-003', 1000, em(Q))); assert.equal(e.vendas['venda-003'].itens[0].promocaoId, undefined)
  const r = ve('promocoes', { hoje: Q })[0]; assert.deepEqual([r.estado, r.hojeVale, r.itens[0].vendidoQtd, r.itens[0].vendidoCent, r.itens[0].sobrouCent], ['agora', true, 2000, 1400, 600]); assert.equal(ve('promocoes', { hoje: '2026-12-10' })[0].hojeVale, false)
  faz('promocao.encerrar', { promocaoId: 'qua' }, em(Q, '16:00')); assert.equal(promoEm(Object.values(e.promocoes), 'tom', em(Q, '16:01')), null); assert.equal(promoEm(Object.values(e.promocoes), 'tom', em(Q, '15:59')).precoCent, 700); recusa('PROMO_ENCERRADA', 'promocao.encerrar', { promocaoId: 'qua' }, em(Q, '17:00')); assert.equal(e.produtos.tom.precoCent, 1000)
})
test('despesa já paga entra de uma vez, extrato fecha com o dinheiro e nada fica pela metade', () => {
  const { e, faz, recusa, ve } = loja(); faz('caixa.abrir', { id: 'sess', terminal: 'Caixa 1', fundoCent: 5000 })
  faz('conta.salvar', { id: 'mesa', tipo: 'pagar', descricao: 'Mesa expositora', categoria: 'Móveis e equipamentos', valorCent: 85000, vence: '2026-12-10', paga: { forma: 'pix', dia: '2026-12-10' } }); assert.equal(e.contas.mesa.situacao, 'paga')
  faz('conta.salvar', { id: 'gelo', tipo: 'pagar', descricao: 'Gelo', categoria: 'Outras despesas', valorCent: 1500, vence: '2026-12-10', paga: { forma: 'caixa', sessaoId: 'sess' } }); assert.equal(e.sessoes.sess.movs[0].valorCent, 1500)
  recusa('CAIXA_NAO_ENCONTRADO', 'conta.salvar', { id: 'ruim', tipo: 'pagar', descricao: 'x', categoria: 'Energia', valorCent: 100, vence: '2026-12-10', paga: { forma: 'caixa', sessaoId: 'nao' } }); assert.equal(e.contas.ruim, undefined); recusa('VALOR_INVALIDO', 'conta.salvar', { tipo: 'pagar', descricao: 'x', categoria: 'Energia', valorCent: 1000, vence: '2026-12-10', como: 'parcela', vezes: 2, paga: { forma: 'pix' } })
  faz('compra.receber', { fornecedorId: 'f', itens: [{ produtoId: 'tom', qtd: 10000, custoCent: 4000 }], pagamento: { forma: 'pix' } })
  faz('venda.registrar', { id: 'v', numero: '1', sessaoId: 'sess', itens: [{ produtoId: 'tom', qtd: 5000, precoCent: 1000 }], pagamentos: [{ metodo: 'dinheiro', valorCent: 3000 }, { metodo: 'pix', valorCent: 2500 }] })
  const d = ve('dinheiro', { de: '2026-12-10', ate: '2026-12-10' }); assert.deepEqual([d.entraCent, d.saiCent, d.saldoCent], [5000, 90500, -85500]); assert.equal(d.porCategoria[0].nome, 'Móveis e equipamentos'); assert.equal(d.linhas.filter((l) => l.entra).length, 2)
  const r = ve('resultado', { de: '2026-12-01', ate: '2026-12-31' }); assert.equal(r.despesasCent, 1500); assert.equal(r.foraCent, 85000)
})
test('curva ABC: 20% que mais vendem, 70% do meio, 10% que menos vendem, por valor ou quantidade', () => {
  const { faz, ve } = loja(); faz('caixa.abrir', { id: 'sess', terminal: 'Caixa 1', fundoCent: 0 })
  for (let i = 1; i <= 10; i++) { faz('produto.salvar', { id: 'p' + i, nome: 'Produto ' + i, unidade: 'un', precoCent: i * 100 }); faz('venda.registrar', { id: 'v' + i, numero: String(i), sessaoId: 'sess', itens: [{ produtoId: 'p' + i, qtd: (11 - i) ** 3 * 1000, precoCent: i * 100 }], pagamentos: [{ metodo: 'pix', valorCent: (11 - i) ** 3 * i * 100 }] }) }
  const q = (por) => { const { abc } = ve('indicadores', { de: '2026-12-10', ate: '2026-12-10', por }); return ['A', 'B', 'C'].map((k) => abc.filter((x) => x.classe === k).map((x) => x.produtoId)) }
  const v = q('valor'), n = q('qtd'); assert.deepEqual(v.map((x) => x.length), [2, 7, 1]); assert.deepEqual(n[0], ['p1', 'p2']); assert.deepEqual(n[2], ['p10']); assert.deepEqual(v[0], ['p3', 'p2'])
})
