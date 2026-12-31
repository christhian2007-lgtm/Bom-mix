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
