import test from 'node:test'
import assert from 'node:assert/strict'
import { novoEstado, executar, conferirChegada } from '../public/nucleo/motor.js'
import { codigoInterno, pluInterno, lerEtiqueta, montarEtiqueta, dvEan } from '../public/nucleo/balanca.js'
let n = 0
const faz = (e, tipo, dados, id = 'cod-' + String(++n).padStart(8, '0')) => executar(e, { id, tipo, dados, em: '2027-01-12T15:00:00Z', por: 'adm' }).resultado
const base = () => { const e = novoEstado(); faz(e, 'usuario.salvar', { id: 'adm', codigo: '001', nome: 'A', papel: 'admin' }); return e }
const novo = (e, id, x = {}) => faz(e, 'produto.salvar', { id, nome: id, unidade: 'un', precoCent: 500, ...x })
test('código principal segue 1, 2, 3…, pula o que já existe e não muda', () => {
  const e = base(); assert.equal(novo(e, 'a').plu, '1'); assert.equal(novo(e, 'b').plu, '2'); novo(e, 'x', { plu: '4' }); assert.equal(novo(e, 'c').plu, '3'); assert.equal(novo(e, 'd').plu, '5')
  assert.equal(novo(e, 'a', { precoCent: 600 }).plu, '1', 'editar mantém'); novo(e, 'b', { ativo: false }); assert.equal(novo(e, 'f').plu, '6', 'inativo não devolve o número')
  const quer = (d) => conferirChegada(e, { id: 'chegada-0001', tipo: 'produto.salvar', por: 'adm', dados: d }); assert.throws(() => quer({ id: 'a', plu: '9' }), /não muda/); quer({ id: 'a', plu: '01' }); assert.throws(() => quer({ id: 'a', barras: 'abc' }), /6 a 14/)
  novo(e, 'g', { plu: '99999' }); e.cont.codigo = 99999; assert.equal(novo(e, 'h').plu, '100000', 'passa de cinco casas')
  const m = base(); novo(m, 'a'); executar(m, { id: 'mesmo-envio-1', tipo: 'produto.salvar', em: '2027-01-12T15:00:00Z', por: 'adm', dados: { id: 'z', nome: 'z', unidade: 'un', precoCent: 1 } }); executar(m, { id: 'mesmo-envio-1', tipo: 'produto.salvar', em: '2027-01-12T15:00:00Z', por: 'adm', dados: { id: 'z', nome: 'z', unidade: 'un', precoCent: 1 } }); assert.equal(novo(m, 'y').plu, '3', 'reenvio não gasta número')
})
test('código de barras igual ao do Bella, sem confundir com etiqueta de peso', () => {
  const bella = (c) => { const b = '2' + String(c).padStart(11, '0'); let s = 0; for (let i = 1; i <= 12; i++) s += Number(b[i - 1]) * (i % 2 === 0 ? 3 : 1); return b + ((10 - (s % 10)) % 10) }
  for (const c of [1, 2, 15, 999, 54321, 99999]) { assert.equal(codigoInterno(c), bella(c)); assert.equal(pluInterno(codigoInterno(c)), c); for (const digitosCodigo of [4, 5, 6]) assert.equal(lerEtiqueta(codigoInterno(c), { digitosCodigo }), null) }
  assert.equal(pluInterno(codigoInterno(100000)), 100000); const v = '004' + '000000007'; assert.equal(pluInterno(v + dvEan(v)), 7, 'etiqueta do modelo antigo ainda é lida')
  for (const plu of [1, 7, 99999]) { const t = montarEtiqueta(plu, 1274); assert.deepEqual(lerEtiqueta(t), { plu, totalCent: 1274 }); assert.equal(pluInterno(t), null) } assert.throws(() => montarEtiqueta(100000, 1), /não cabe/)
  const e = base(); assert.equal(novo(e, 'a', { gerarBarras: true }).barras, bella(1)); assert.equal(novo(e, 'b').barras, ''); novo(e, 'c', { barras: '7891000100103' })
  assert.equal(faz(e, 'produto.gerarBarras', { ids: ['b', 'c'] }).gerados, 1); assert.equal(e.produtos.b.barras, bella(2)); assert.equal(e.produtos.c.barras, '7891000100103', 'código do fabricante fica'); assert.throws(() => faz(e, 'produto.gerarBarras', { ids: 'b' }), /Escolha/)
})
