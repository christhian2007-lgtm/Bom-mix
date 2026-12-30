import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { criarServidor } from '../servidor.js'
import { Fila } from '../public/api.js'

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'bommix-')), arquivo = path.join(pasta, 'a.db')
async function subir(x = {}) {
  const s = criarServidor({ arquivo, demonstracao: true, ...x }); await new Promise((r) => s.servidor.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + s.servidor.address().port
  const pede = async (rota, corpo, token, h = {}) => { const r = await fetch(base + '/api/' + rota, { method: corpo ? 'POST' : 'GET', headers: { ...(token && { authorization: 'Bearer ' + token }), ...h }, body: corpo && JSON.stringify(corpo) }); return { s: r.status, j: await r.json() } }
  return { ...s, pede, base }
}
const cmd = (tipo, dados, id = crypto.randomUUID()) => ({ id, tipo, em: new Date().toISOString(), dados })

test('servidor: instalação, permissões, resposta perdida, reinício, autorização e cópia', async () => {
  let s = await subir(); const { pede } = s
  assert.equal((await pede('situacao')).j.instalar, true); assert.equal((await pede('consultar', { nome: 'painel' })).s, 401)
  const adm = (await pede('instalar', { nome: 'Dona', codigo: '001', pin: '482915' })).j.token; assert.equal((await pede('instalar', { nome: 'X', codigo: '009', pin: '482915' })).s, 422)
  assert.equal((await pede('equipe', { dados: { nome: 'Op', codigo: '003', papel: 'operador' }, pin: '739154' }, adm)).s, 200)
  const op = (await pede('entrar', { codigo: '003', pin: '739154' })).j.token
  for (const n of ['painel', 'caixas', 'faturamento', 'equipe']) assert.equal((await pede('consultar', { nome: n }, op)).s, 403)
  await pede('comandar', { cmd: cmd('produto.salvar', { id: 'tomate', plu: '1', nome: 'Tomate', unidade: 'kg', precoCent: 699 }) }, adm); await pede('comandar', { cmd: cmd('fornecedor.salvar', { id: 'f', nome: 'Box' }) }, adm)
  assert.equal((await pede('comandar', { cmd: cmd('compra.receber', { fornecedorId: 'f', itens: [{ produtoId: 'tomate', qtd: 18000, custoCent: 8000 }] }) }, op)).s, 403)
  await pede('comandar', { cmd: cmd('compra.receber', { fornecedorId: 'f', itens: [{ produtoId: 'tomate', qtd: 18000, custoCent: 8000 }] }) }, adm)
  const eu = async (acao) => (await pede('autorizar', { proprio: true, pin: '739154', acao }, op)).j.autorizacao
  assert.equal((await pede('comandar', { cmd: cmd('caixa.abrir', { terminal: 'Caixa 1', fundoCent: 10000 }) }, op)).j.codigo, 'PIN_PROPRIO')
  const ses = (await pede('comandar', { cmd: cmd('caixa.abrir', { terminal: 'Caixa 1', fundoCent: 10000 }), autorizacao: await eu('caixa.abrir') }, op)).j.resultado.id

  // o servidor grava a venda e a resposta se perde; a fila reenvia sozinha e não duplica
  const guarda = new Map(); let quedas = 1, envios = 0
  const enviar = async (it) => { envios++; const r = await pede('comandar', it, op, quedas-- > 0 ? { 'x-simular-queda': '1' } : {}).catch(() => { throw Object.assign(new Error('rede'), { rede: true }) }); if (r.s !== 200) throw Object.assign(new Error(r.j.erro), { codigo: r.j.codigo }); return r.j }
  const nova = () => new Fila({ enviar, guarda: { getItem: (k) => guarda.get(k) ?? null, setItem: (k, v) => guarda.set(k, v) } })
  const f = nova(), v = cmd('venda.registrar', { sessaoId: ses, numero: 'C1-000001', itens: [{ produtoId: 'tomate', qtd: 1250, precoCent: 699 }], pagamentos: [{ metodo: 'dinheiro', valorCent: 1000 }] })
  f.por({ cmd: v }); await f.processar(); assert.equal(f.itens.length, 1); assert.equal(Object.keys(s.estado().vendas).length, 1)
  const f2 = nova(); assert.equal(f2.itens.length, 1, 'a fila sobrevive a fechar o navegador'); await f2.processar(); assert.equal(f2.itens.length, 0); assert.equal(envios, 2)
  assert.equal(Object.keys(s.estado().vendas).length, 1); assert.equal(s.estado().saldos.tomate.qtd, 16750)

  // devolução: operador sozinho não pode; com o PIN do gerente pode, uma vez só
  const dev = () => cmd('venda.devolver', { vendaId: v.id, sessaoId: ses, motivo: 'Troca', itens: [{ item: 0, qtd: 250 }] })
  assert.equal((await pede('comandar', { cmd: dev() }, op)).s, 403); assert.equal((await pede('autorizar', { codigo: '003', pin: '739154', acao: 'venda.devolver' }, op)).s, 403)
  const a = (await pede('autorizar', { codigo: '001', pin: '482915', acao: 'venda.devolver' }, op)).j.autorizacao
  assert.equal((await pede('comandar', { cmd: cmd('pendencia.resolver', { pendenciaId: 1 }), autorizacao: a }, op)).j.codigo, 'AUTORIZACAO')
  assert.equal((await pede('comandar', { cmd: dev(), autorizacao: a }, op)).s, 200); assert.equal((await pede('comandar', { cmd: dev(), autorizacao: a }, op)).j.codigo, 'AUTORIZACAO')
  // fechamento cego: diferença grande pede justificativa e gerente, sem revelar o valor
  const longe = await pede('comandar', { cmd: cmd('caixa.fechar', { sessaoId: ses, contado: { dinheiro: 1, pix: 0, debito: 0, credito: 0 } }), autorizacao: await eu('caixa.fechar') }, op); assert.equal(longe.j.codigo, 'DIVERGENCIA'); assert.ok(!/\d/.test(longe.j.erro))
  const fe = (await pede('comandar', { cmd: cmd('caixa.fechar', { sessaoId: ses, contado: { dinheiro: 10700, pix: 0, debito: 0, credito: 0 } }), autorizacao: await eu('caixa.fechar') }, op)).j.resultado; assert.equal(fe.cego, true); assert.equal(fe.esperado, undefined)
  // trava por tentativa
  for (let i = 0; i < 5; i++) await pede('entrar', { codigo: '003', pin: '000000' }); assert.equal((await pede('entrar', { codigo: '003', pin: '739154' })).s, 429)
  // histórico imutável e nome de servidor estranho recusado
  assert.throws(() => s.db.exec("UPDATE eventos SET por='x'"), /não pode ser alterado/); assert.throws(() => s.db.exec('DELETE FROM eventos'), /não pode ser apagado/)
  assert.equal((await fetch(s.base + '/..%2fservidor.js')).status, 404)

  const foto = JSON.stringify({ ...s.estado(), comandos: 0 }), copia = s.copiar(path.join(pasta, 'copia.db')); await s.fechar()
  s = await subir(); assert.equal(JSON.stringify({ ...s.estado(), comandos: 0 }), foto, 'reiniciar reconstrói tudo igual'); await s.fechar()
  s = await subir({ arquivo: copia }); assert.equal(JSON.stringify({ ...s.estado(), comandos: 0 }), foto, 'a cópia restaura tudo igual'); await s.fechar()
  fs.rmSync(pasta, { recursive: true })
})
test('fila: recusa do servidor fica visível e não trava as próximas; rede fora para tudo em ordem', async () => {
  const m = new Map(), ok = []; let rede = false
  const f = new Fila({ enviar: async (it) => { if (!rede) throw Object.assign(new Error('x'), { rede: true }); if (it.cmd.id === 'b') throw Object.assign(new Error('Recusado'), { codigo: 'X' }); ok.push(it.cmd.id); return {} }, guarda: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } })
  for (const id of ['a', 'b', 'c']) f.por({ cmd: { id } }); await f.processar(); assert.deepEqual(ok, []); assert.equal(f.itens.length, 3)
  rede = true; await f.processar(); assert.deepEqual(ok, ['a', 'c']); assert.equal(f.itens.length, 1); assert.equal(f.itens[0].erro, 'Recusado')
})
