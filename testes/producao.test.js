import test from 'node:test'
import assert from 'node:assert/strict'
import { novoEstado, executar, cnpjValido } from '../public/nucleo/motor.js'
import { consultar } from '../public/nucleo/consultas.js'
import { zpl, layoutEtiqueta, faltaNaEtiqueta, dadosProcessado, listaIngredientes } from '../public/nucleo/documentos.js'

let n = 0
const HOJE = '2027-01-12', em = HOJE + 'T15:00:00.000Z'
const faz = (e, tipo, dados, x = {}) => executar(e, { id: x.id ?? 'prod-' + String(++n).padStart(8, '0'), tipo, dados, em: x.em ?? em, por: x.por ?? 'ger' }).resultado
const nega = (cod, f) => assert.throws(f, (x) => x.codigo === cod || assert.fail(`esperava ${cod}, veio ${x.codigo}: ${x.message}`))
function cozinha(compra = em) {
  const e = novoEstado()
  for (const [id, codigo, papel] of [['adm', '001', 'admin'], ['ger', '002', 'gerente'], ['op', '003', 'operador']]) faz(e, 'usuario.salvar', { id, codigo, nome: id, papel }, { por: 'adm' })
  const p = (id, plu, unidade, precoCent, x) => faz(e, 'produto.salvar', { id, plu, nome: id, unidade, precoCent, ...x })
  p('abobora', '1', 'kg', 499); p('cenoura', '2', 'kg', 599); p('cortada', '3', 'kg', 1299, { validadeDias: 3 }); p('bandeja', '4', 'un', 899, { validadeDias: 2 })
  faz(e, 'fornecedor.salvar', { id: 'f', nome: 'Box' }); faz(e, 'compra.receber', { fornecedorId: 'f', local: 'deposito', itens: [{ produtoId: 'abobora', qtd: 20000, custoCent: 4000 }, { produtoId: 'cenoura', qtd: 10000, custoCent: 3000 }] }, { em: compra })
  faz(e, 'ficha.salvar', { produtoId: 'cortada', insumos: [{ produtoId: 'abobora', qtd: 1000 }], rende: 750, extraCent: 50 })
  faz(e, 'ficha.salvar', { produtoId: 'bandeja', insumos: [{ produtoId: 'abobora', qtd: 3000 }, { produtoId: 'cenoura', qtd: 2000 }], rende: 10000, extraCent: 500 })
  return e
}
const faça = (x = {}) => ({ produtoId: 'cortada', de: 'deposito', para: 'loja', qtd: 7300, insumos: [{ produtoId: 'abobora', qtd: 10000 }], extraCent: 500, ...x })
const total = (e) => Object.values(e.saldos).reduce((t, s) => t + s.valorCent, 0)

test('legume cortado: baixa o bruto, entra o limpo, e a casca fica no custo', () => {
  const e = cozinha(), antes = total(e), r = faz(e, 'producao.registrar', faça())
  assert.equal(e.saldos.abobora.qtd, 10000); assert.equal(e.saldos.abobora.locais.deposito, 10000); assert.equal(e.saldos.cortada.locais.loja, 7300)
  assert.equal(r.custoCent, 2500, 'R$ 20,00 de abóbora + R$ 5,00 de embalagem'); assert.equal(r.validade, '2027-01-15'); assert.equal(r.previstoQtd, 7500); assert.equal(total(e), antes + 500)
  const d = consultar(e, 'producao', { hoje: HOJE }); assert.equal(Math.round(d.producoes[0].rendimentoPct), 73); assert.equal(d.ultimas.cortada.lote, '0001')
  assert.ok(consultar(e, 'conciliacao', {}).every((l) => l.confere)); assert.equal(consultar(e, 'extrato', { produtoId: 'cortada' })[0].documento, 'Produção nº 1')
})
test('bandeja com preço fixo, com vários ingredientes, vendida no caixa com o custo certo', () => {
  const e = cozinha(); faz(e, 'producao.registrar', { produtoId: 'bandeja', de: 'deposito', para: 'loja', qtd: 10000, insumos: [{ produtoId: 'abobora', qtd: 3000 }, { produtoId: 'cenoura', qtd: 2000 }], extraCent: 500 })
  const s = faz(e, 'caixa.abrir', { terminal: 'Caixa 1', fundoCent: 0 }, { por: 'op' }).id; faz(e, 'venda.registrar', { sessaoId: s, numero: 'C1-1', itens: [{ produtoId: 'bandeja', qtd: 2000, precoCent: 899 }], pagamentos: [{ metodo: 'pix', valorCent: 1798 }] }, { por: 'op' })
  assert.equal(Object.values(e.vendas)[0].itens[0].custoCent, 340, '(6,00 + 6,00 + 5,00) ÷ 10 × 2'); assert.equal(e.saldos.bandeja.qtd, 8000)
})
test('recusas não mexem no estoque', () => {
  const e = cozinha(), foto = JSON.stringify([e.saldos, e.movimentos, e.cont, e.fichas])
  nega('LOCAL_SEM_SALDO', () => faz(e, 'producao.registrar', faça({ de: 'loja' }))); nega('LOCAL_SEM_SALDO', () => faz(e, 'producao.registrar', faça({ insumos: [{ produtoId: 'abobora', qtd: 20001 }] })))
  nega('RENDIMENTO', () => faz(e, 'producao.registrar', faça({ qtd: 10001 }))); nega('SEM_RECEITA', () => faz(e, 'producao.registrar', faça({ produtoId: 'cenoura' }))); nega('SEM_PERMISSAO', () => faz(e, 'producao.registrar', faça(), { por: 'op' }))
  nega('VALOR_INVALIDO', () => faz(e, 'producao.registrar', faça({ validade: '2027-01-11' }))); nega('COMANDO', () => faz(e, 'producao.registrar', faça({ insumos: 'x' }))); nega('ITEM', () => faz(e, 'producao.registrar', faça({ insumos: [{ produtoId: 'abobora', qtd: 1 }, { produtoId: 'abobora', qtd: 1 }] })))
  nega('RECEITA_CIRCULAR', () => faz(e, 'ficha.salvar', { produtoId: 'abobora', insumos: [{ produtoId: 'cortada', qtd: 1000 }], rende: 500 }))
  assert.equal(JSON.stringify([e.saldos, e.movimentos, e.cont, e.fichas]), foto)
})
test('repetir o envio não produz duas vezes; desfazer devolve tudo, mas não depois de vender', () => {
  const e = cozinha(), antes = JSON.stringify(e.saldos.abobora); faz(e, 'producao.registrar', faça(), { id: 'producao-unica' }); faz(e, 'producao.registrar', faça(), { id: 'producao-unica' }); assert.equal(e.saldos.cortada.qtd, 7300)
  faz(e, 'producao.estornar', { producaoId: 'producao-unica', motivo: 'errei' }); assert.equal(JSON.stringify(e.saldos.abobora), antes); assert.equal(e.saldos.cortada.qtd, 0); assert.equal(e.saldos.cortada.valorCent, 0); assert.ok(!e.lotes.some((l) => l.produtoId === 'cortada')); assert.ok(consultar(e, 'conciliacao', {}).every((l) => l.confere))
  nega('JA_ESTORNADA', () => faz(e, 'producao.estornar', { producaoId: 'producao-unica', motivo: 'x' }))
  const r = faz(e, 'producao.registrar', faça()); faz(e, 'estoque.perda', { produtoId: 'cortada', qtd: 100, motivo: 'Vencido', local: 'loja' }); nega('JA_MOVIMENTOU', () => faz(e, 'producao.estornar', { producaoId: r.id, motivo: 'x' }))
})
test('compra sugerida pede a matéria-prima usada na produção, nunca o processado', () => {
  const e = cozinha('2026-12-19T12:00:00Z'); faz(e, 'compra.receber', { fornecedorId: 'f', local: 'deposito', itens: [{ produtoId: 'abobora', qtd: 200000, custoCent: 40000 }] }, { em: '2026-12-20T12:00:00Z' }); const s = faz(e, 'caixa.abrir', { terminal: 'Caixa 1', fundoCent: 0 }, { por: 'op', em: '2026-12-20T12:00:00Z' }).id
  for (let i = 0; i < 20; i++) { const x = new Date(Date.parse('2026-12-21T12:00:00Z') + i * 864e5).toISOString(); faz(e, 'producao.registrar', faça(), { em: x }); faz(e, 'venda.registrar', { sessaoId: s, numero: 'C1-' + (i + 10), itens: [{ produtoId: 'cortada', qtd: 7000, precoCent: 1299 }], pagamentos: [{ metodo: 'pix', valorCent: 9093 }] }, { por: 'op', em: x }) }
  const l = consultar(e, 'sugestao', { hoje: HOJE }).linhas; assert.ok(!l.some((x) => ['cortada', 'bandeja'].includes(x.produtoId))); assert.equal(l.find((x) => x.produtoId === 'abobora').futuros[0].qtd, 10000)
  assert.ok(consultar(e, 'producao', { hoje: HOJE }).fichas.find((f) => f.produtoId === 'cortada').sugerido > 0)
})
const empresa = { razao: 'Bom Mix Hortifruti Comércio de Alimentos Ltda', cnpj: '11222333000181', endereco: 'Estrada de Teste, 1000, Paciência, Rio de Janeiro, RJ, CEP 23000-000' }
const ficha = { insumos: [{ nome: 'Cenoura', qtd: 200 }, { nome: 'Abóbora', qtd: 900 }], ingredientes: '', gluten: 'nao', tempMin: 0, tempMax: 10, conservacao: 'Após aberto, consumir em 1 dia', alergicos: '', pesoG: 300 }, lote = { lote: '0012', em: '2027-01-12T11:05:00Z', validade: '2027-01-15' }
test('etiqueta traz tudo o que a vigilância pede, sem cortar nem sobrepor', () => {
  const e = { nome: 'Mix de legumes para sopa', peso: '0,850 kg', unitario: 'R$ 12,99/kg', preco: 'R$ 11,04', codigo: '2000030011042', ...dadosProcessado({ empresa, ficha, lote }) }
  for (const [w, h] of [[60, 40], [80, 60], [100, 60]]) {
    const l = layoutEtiqueta(e, { w, h }), tudo = l.itens.map((i) => i.t).join(' ')
    for (const x of ['Mix de legumes', 'PESO LÍQUIDO', '0,850 kg', 'VALIDADE', '15/01/2027', 'LOTE', '0012', 'FRACIONADO EM', '12/01/2027 08:05', 'abóbora, cenoura', 'NÃO CONTÉM GLÚTEN', '0 °C a 10 °C', 'Comércio de Alimentos Ltda', '11.222.333/0001-81', 'CEP 23000-000', 'Produto brasileiro']) assert.ok(tudo.includes(x), `${w}x${h} sem ${x}`)
    assert.ok(l.letraMm >= 1, 'letra de ao menos 1 mm'); assert.ok(l.itens.find((i) => i.t === '0,850 kg').s * .72 / 8 >= 2, 'peso com ao menos 2 mm'); assert.ok(Math.max(...l.itens.map((i) => i.y + i.s)) <= l.barra.y + 2); assert.ok(l.itens.every((i) => i.x >= 0)); assert.ok(l.itens.find((i) => i.t === 'R$ 11,04').s > 1.5 * l.itens.find((i) => i.t === '15/01/2027').s, 'preço é o maior'); assert.ok(zpl(e, { w, h }).includes('^GFA,'))
    assert.match(zpl(e, { w, h }), /^\^XA[^]*\^BEN,\d+,Y,N\^FD200003001104\^FS\^PQ1\^XZ$/)
  }
  assert.ok(layoutEtiqueta(e, { w: 80, h: 60 }).letraMm >= 1.4)
  assert.throws(() => layoutEtiqueta(e, { w: 50, h: 30 }), /pequena/); assert.throws(() => layoutEtiqueta({ ...e, ...dadosProcessado({ empresa, ficha: { ...ficha, ingredientes: 'legume selecionado, '.repeat(40) }, lote }) }, { w: 60, h: 40 }), /não couberam/)
})
test('etiqueta incompleta ou de lote vencido não sai', () => {
  const x = { empresa, ficha, lote, hoje: '2027-01-15', unidade: 'un' }; assert.deepEqual(faltaNaEtiqueta(x), [])
  assert.match(faltaNaEtiqueta({ ...x, hoje: '2027-01-16' }).join(), /não pode ganhar nova data/); assert.equal(faltaNaEtiqueta({ hoje: HOJE, unidade: 'un', ficha: { ...ficha, gluten: '', pesoG: 0 } }).length, 4)
  assert.equal(listaIngredientes({ insumos: [{ nome: 'Abóbora', qtd: 1 }] }), '', 'um só ingrediente dispensa a lista')
  assert.ok(cnpjValido('11.222.333/0001-81')); assert.ok(cnpjValido('12.ABC.345/01DE-35'), 'CNPJ alfanumérico'); for (const c of ['11.222.333/0001-82', '00000000000000', '', '123']) assert.ok(!cnpjValido(c))
  const e = cozinha(); nega('VALOR_INVALIDO', () => faz(e, 'config.salvar', { empresa: { razao: 'x', cnpj: '1', endereco: 'y' } }, { por: 'adm' })); assert.equal(faz(e, 'config.salvar', { empresa: { ...empresa, cnpj: '11.222.333/0001-81' } }, { por: 'adm' }).empresa.cnpj, '11222333000181')
  nega('VALOR_INVALIDO', () => faz(e, 'ficha.salvar', { produtoId: 'cortada', insumos: [{ produtoId: 'abobora', qtd: 1000 }], rende: 750, tempMax: 15 }))
})

test('códigos da loja só com números', () => {
  const e = cozinha(), r = faz(e, 'producao.registrar', faça()); assert.match(r.lote, /^\d{4,}$/)
  const s = faz(e, 'caixa.abrir', { terminal: 'Caixa 1', fundoCent: 0 }, { por: 'op' }).id, v = (numero) => faz(e, 'venda.registrar', { sessaoId: s, numero, itens: [{ produtoId: 'cortada', qtd: 1000, precoCent: 1299 }], pagamentos: [{ metodo: 'pix', valorCent: 1299 }] }, { por: 'op' }), ult = () => consultar(e, 'pdv', { terminal: 'Caixa 1' }).ultimoNumero
  v('C1-000007'); assert.equal(ult(), 7, 'continua a contagem do modelo antigo'); v('01000008'); assert.equal(ult(), 8); v('011000000'); assert.equal(ult(), 1000000, 'passa de seis casas')
})
