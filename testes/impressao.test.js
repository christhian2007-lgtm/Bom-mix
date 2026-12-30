import test from 'node:test'
import assert from 'node:assert/strict'
import { criarServidor } from '../servidor.js'
import { montar, escpos, bytesTexto, quebrar, ean13, zpl, logoValida } from '../public/nucleo/documentos.js'
import { codigoInterno, pluInterno } from '../public/nucleo/balanca.js'
import { semear } from '../ferramentas/semente.js'
const { estado: e } = semear('2026-12-29', 3), v = Object.values(e.vendas).find((x) => x.itens.length > 3), s = Object.values(e.sessoes).find((x) => x.fechamento)
test('documentos: nada passa da largura, nada some, e os totais são iguais em 58 e 80 mm', () => {
  e.produtos['p-1'].nome = 'Banana'; v.itens[0].nome = 'Tomate italiano orgânico selecionado bandeja especial 1kg'; v.trocoCent ||= 123
  for (const [tipo, ref, x] of [['venda', v.id], ['abertura', s.id], ['movimento', s.movs[0].id], ['fechamento', s.id], ['fechamento', s.id, { completo: true }], ['teste']]) for (const largura of [58, 80]) for (const economizar of [false, true]) {
    const d = montar(tipo, e, ref, { largura, economizar, ...x }), t = d.linhas.map((l) => l.s).join('\n'); assert.ok(d.linhas.every((l) => l.logo || l.s.length <= d.cols), `${tipo} ${largura}`); if (economizar) assert.ok(d.linhas.filter((l) => l.s === '').length <= 2)
    if (tipo === 'venda') { assert.ok(t.includes('TOTAL')); for (const p of v.itens[0].nome.split(' ')) assert.ok(t.includes(p), p) }
    if (tipo === 'fechamento') assert.equal(/Sistema|DIFERENÇA/.test(t), !!x?.completo)
  }
  const tot = (l) => montar('venda', e, v.id, { largura: l }).linhas.find((x) => x.s?.startsWith('TOTAL')).s.replace(/ +/g, ' '); assert.equal(tot(58), tot(80)); assert.deepEqual(quebrar('abcdefghij', 4), ['abcd', 'efgh', 'ij'])
})
test('ESC/POS: acentos, corte e logo no tamanho certo', () => {
  assert.deepEqual(bytesTexto('ção'), [135, 198, 111]); assert.deepEqual(bytesTexto('ção', false), [99, 97, 111]); const logo = { w: 32, h: 8, bits: btoa('\xff'.repeat(32)) }; assert.ok(logoValida(logo)); assert.ok(!logoValida({ ...logo, h: 9 }))
  const b = escpos({ linhas: [{ logo }, { s: 'x' }] }); assert.deepEqual([...b.slice(-4)], [29, 86, 66, 0]); assert.equal(Buffer.from(b).indexOf(Buffer.from([29, 118, 48, 0, 4, 0, 8, 0])), 8)
})
test('etiquetas: código interno vai e volta, EAN oficial e ZPL sem injeção', () => {
  assert.equal(pluInterno(codigoInterno(27)), 27); assert.equal(pluInterno(codigoInterno(100027).slice(1)), 100027, 'leitor que corta o zero'); assert.equal(pluInterno('7891000100103'), null); assert.equal(ean13('5901234123457'), '10100010110100111011001100100110111101001110101010110011011011001000010101110010011101000100101'); assert.equal(ean13(codigoInterno(1)).length, 95)
  const t = zpl({ nome: 'Banana^XZ^XA', preco: 'R$ 6,99/kg', codigo: codigoInterno(1) }, { copias: 3 }); assert.equal(t.match(/\^XA/g).length, 1); assert.ok(t.includes('^PQ3'))
})
test('fila de impressão: automática, sem duplicar, sobrevive à impressora desligada e registra reimpressão', async () => {
  let ligada = false; const saiu = [], srv = criarServidor({ arquivo: ':memory:', demonstracao: true, impressora: { nome: 'falsa', listar: async () => [], enviar: async (n, d) => { if (!ligada) throw new Error('Impressora desligada ou sem conexao.'); saiu.push(d) } } })
  await new Promise((r) => srv.servidor.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.servidor.address().port + '/api/', pede = async (r, c, t) => { const x = await fetch(base + r, { method: 'POST', headers: { ...(t && { authorization: 'Bearer ' + t }) }, body: JSON.stringify(c) }); return { s: x.status, j: await x.json() } }, cmd = (tipo, dados) => ({ cmd: { id: crypto.randomUUID(), tipo, em: new Date().toISOString(), dados } }), dorme = () => new Promise((r) => setTimeout(r, 60))
  const t = (await pede('instalar', { nome: 'D', codigo: '001', pin: '482915' })).j.token; await pede('comandar', cmd('config.salvar', { impressao: { 'Caixa 1': { impressora: 'Termica', largura: 58, auto: { venda: true } } } }), t); await pede('comandar', cmd('produto.salvar', { id: 'b', plu: '1', nome: 'Banana', unidade: 'kg', precoCent: 699 }), t)
  const ses = (await pede('comandar', { ...cmd('caixa.abrir', { terminal: 'Caixa 1', fundoCent: 0 }), autorizacao: (await pede('autorizar', { proprio: true, pin: '482915', acao: 'caixa.abrir' }, t)).j.autorizacao }, t)).j.resultado.id, ven = cmd('venda.registrar', { sessaoId: ses, numero: 'C1-1', itens: [{ produtoId: 'b', qtd: 1250, precoCent: 699, origemPeso: 'balanca' }], pagamentos: [{ metodo: 'pix', valorCent: 874 }] })
  for (let i = 0; i < 3; i++) assert.equal((await pede('comandar', ven, t)).s, 200); await dorme(); let p = (await pede('impressoes', {}, t)).j.pendentes; assert.equal(p.length, 1); assert.match(p[0].erro, /desligada/); assert.equal(Object.keys(srv.estado().vendas).length, 1, 'a venda não depende do papel')
  ligada = true; await pede('impressoes', { tentar: p[0].id }, t); await dorme(); assert.equal(saiu.length, 1); assert.equal((await pede('impressoes', {}, t)).j.pendentes.length, 0); assert.ok(saiu[0].toString('latin1').includes('R$ 8,74')); await pede('comandar', ven, t); await dorme(); assert.equal(saiu.length, 1)
  assert.equal((await pede('imprimir', { tipo: 'teste' }, t)).s, 200); await dorme(); saiu.pop()
  await pede('imprimir', { tipo: 'venda', ref: ven.cmd.id }, t); await dorme(); assert.equal(saiu.length, 2); assert.ok(saiu[1].toString('latin1').includes('REIMPRESS')); assert.ok(srv.db.prepare("SELECT 1 x FROM trilha WHERE tipo='reimpressao'").get()); assert.equal((await pede('imprimir', { tipo: 'venda', ref: 'nada' }, t)).s, 422); await srv.fechar()
})
