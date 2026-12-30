import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { criarServidor } from '../servidor.js'
import { codigoTotp } from '../seguranca.js'
import { temBanco, banco, porta } from './apoio-online.js'
const pula = temBanco() ? false : 'precisa de um Postgres de teste (PGHOST)', sha = (s) => createHash('sha256').update(s).digest('hex'), AP = 'A'.repeat(48), passo = (d = 0) => Math.floor(Date.now() / 30e3) + d
const cliente = (url, ap = AP) => { let token; return async (rota, corpo, h = {}) => { const r = await fetch(`${url}/api/${rota}`, { method: corpo ? 'POST' : 'GET', headers: { 'x-aparelho': ap, ...(token && { authorization: 'Bearer ' + token }), ...h }, body: corpo && JSON.stringify(corpo) }), j = await r.json(); if (j.token && j.eu) token = j.token; return { s: r.status, j } } }
const cmd = (tipo, dados, x = {}) => ({ cmd: { id: randomUUID(), tipo, em: new Date().toISOString(), dados, ...x } })
async function preparar(nome) {
  const bd = banco(nome), P = await porta(bd), adm = cliente(P.url); bd.sql(`insert into loja.codigos values ('ativacao', '${sha('ativacao:12345678')}', now() + interval '1 hour', 0, 'x')`)
  let r = await adm('instalar', { nome: 'Dona', codigo: '001', pin: '482915', email: 'd@d.com', ativacao: '1234 5678' }); assert.equal(r.j.mfa, 'cadastrar', JSON.stringify(r)); const chave = r.j.chave
  r = await adm('mfa', { desafio: r.j.desafio, codigo: codigoTotp(chave, passo(-1)), confiar: true }); assert.equal(r.s, 200); assert.equal(r.j.reservas.length, 8)
  const ok = async (t, d) => { const x = await adm('comandar', cmd(t, d)); assert.equal(x.s, 200, JSON.stringify(x.j)); return x.j.resultado }
  for (const [n, c, p, pin] of [['Gê', '002', 'gerente', '739154'], ['Op', '003', 'operador', '264813']]) assert.equal((await adm('equipe', { dados: { nome: n, codigo: c, papel: p }, pin })).s, 200)
  await ok('produto.salvar', { id: 'banana', nome: 'Banana', unidade: 'kg', precoCent: 699 }); await ok('fornecedor.salvar', { id: 'f', nome: 'Box' }); await ok('compra.receber', { fornecedorId: 'f', local: 'loja', itens: [{ produtoId: 'banana', qtd: 50000, custoCent: 10000 }] })
  return { bd, P, adm, ok, chave }
}
async function loja({ P, adm }) {
  const s = criarServidor({ arquivo: ':memory:' }); await new Promise((r) => s.servidor.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${s.servidor.address().port}`, pc = cliente(url, 'L'.repeat(48)), { codigo } = (await adm('computador', {})).j
  const r = await pc('ligar', { endereco: P.url, codigo }); assert.equal(r.s, 200, JSON.stringify(r.j)); return { s, pc, url, codigo }
}
const autoriza = async (c, acao, pin = '264813') => (await c('autorizar', { proprio: true, pin, acao })).j.autorizacao
const vende = (sessaoId, n, qtd = 1000, precoCent = 699) => cmd('venda.registrar', { sessaoId, numero: '01' + String(n).padStart(6, '0'), itens: [{ produtoId: 'banana', qtd, precoCent, origemPeso: 'balanca' }], pagamentos: [{ metodo: 'pix', valorCent: Math.round((qtd * precoCent) / 1000) }] })

test('online: primeiro acesso só com o código, segunda etapa, aparelho confiável e papéis', { skip: pula }, async () => {
  const X = await preparar('bm_t1'), { P, bd, adm, chave } = X, z = cliente(P.url, 'Z'.repeat(48))
  assert.equal((await z('instalar', { nome: 'x', codigo: '009', pin: '482915', ativacao: '12345678' })).j.codigo, 'INSTALADO'); assert.equal((await z('situacao')).j.instalar, false)
  let r = await z('entrar', { codigo: 'd@d.com', pin: '482915' }); assert.equal(r.j.mfa, 'codigo'); assert.equal(r.j.chave, undefined); assert.equal((await z('mfa', { desafio: r.j.desafio, codigo: codigoTotp(chave, passo(-1)) })).j.codigo, 'MFA', 'código já usado não vale de novo')
  assert.ok((await cliente(P.url)('entrar', { codigo: '001', pin: '482915' })).j.token, 'aparelho confiável entra só com PIN'); assert.equal((await z('consultar', { nome: 'estoque', args: {} })).s, 401)
  assert.equal((await z('entrar', { codigo: '003', pin: '264813' })).j.codigo, 'APARELHO', 'operador só em aparelho autorizado')
  const g = cliente(P.url, 'G'.repeat(48)); await g('entrar', { codigo: '002', pin: '739154' }); assert.equal((await g('equipe', { dados: { nome: 'Hacker', codigo: '666', papel: 'admin' }, pin: '482916' })).s, 403); assert.equal((await g('seguranca')).s, 403); assert.equal((await g('computador', {})).s, 403); assert.equal((await g('copia')).s, 403)
  assert.equal((await g('aparelho', { numero: 1 })).s, 422, '1 a 9 são da loja'); assert.equal((await g('aparelho', { numero: 10 })).j.terminal, 'Caixa 10')
  assert.equal((await adm('comandar', cmd('sincronia.recusada', {}))).s, 422); assert.equal((await adm('sincronizar', { desde: 0 })).s, 401, 'sem vínculo não sincroniza'); assert.equal((await z('sincronizar', { desde: 0 }, { 'x-vinculo': 'f'.repeat(43) })).s, 401)
  for (let i = 0; i < 5; i++) await z('entrar', { codigo: '002', pin: '000000' }); assert.equal((await z('entrar', { codigo: '002', pin: '739154' })).s, 429, 'trava após 5 erros')
  for (const c of [null, [], 'x', { cmd: null }, { cmd: { tipo: '__proto__' } }, { cmd: { tipo: 'produto.salvar', dados: 5 } }]) assert.ok([400, 422].includes((await adm('comandar', c ?? {})).s))
  // o banco: navegador não chega em nada, e o histórico não se altera nem com a chave do servidor
  for (const papel of ['anon', 'authenticated']) for (const q of ['select * from loja.eventos', 'select public.bm_eventos(0)', "select public.bm_acesso('creds')", "select public.bm_gravar('{}')"]) assert.throws(() => bd.sql(`set role ${papel}; ${q}`), /./, papel + ' ' + q)
  for (const q of ['update loja.eventos set por = 1', 'delete from loja.eventos', 'delete from loja.trilha', 'truncate loja.eventos']) assert.throws(() => bd.sql(q)); assert.doesNotMatch(JSON.stringify((await adm('copia')).j), /482915|"hash"|"sal"/)
  await P.fim()
})
test('vários aparelhos gravando juntos: nada se perde, nada duplica, códigos em sequência', { skip: pula }, async () => {
  const X = await preparar('bm_t2'), rs = await Promise.all(Array.from({ length: 24 }, (_, i) => X.adm('comandar', cmd('produto.salvar', { id: 'n' + i, nome: 'N' + i, unidade: 'un', precoCent: 100 })))); assert.ok(rs.every((r) => r.s === 200), JSON.stringify(rs.find((r) => r.s !== 200)))
  assert.deepEqual(rs.map((r) => Number(r.j.resultado.plu)).sort((a, b) => a - b), Array.from({ length: 24 }, (_, i) => i + 2)); const c = cmd('produto.salvar', { id: 'rep', nome: 'Rep', unidade: 'un', precoCent: 1 }), d = await Promise.all([1, 2, 3].map(() => X.adm('comandar', c))); assert.deepEqual([...new Set(d.map((r) => r.j.resultado.plu))], ['26'])
  assert.equal(X.bd.sql('select count(*) = max(seq) and count(distinct id) = count(*) from loja.eventos'), 't'); await X.P.fim()
})
test('loja sem internet: abre, vende, tira dinheiro, fecha; na volta sobe tudo uma vez só', { skip: pula }, async () => {
  const X = await preparar('bm_t3'), L = await loja(X), { pc, s } = L, { P, adm, ok, bd } = X
  assert.equal((await cliente(L.url, 'Q'.repeat(48))('ligar', { endereco: P.url, codigo: L.codigo })).j.codigo, 'INSTALADO')
  let r = await pc('entrar', { codigo: '001', pin: '482915' }); assert.equal(r.j.eu.papel, 'gerente', 'na loja, administrador vale como gerente'); assert.equal(r.j.terminal, 'Caixa 1')
  assert.equal((await pc('comandar', cmd('produto.salvar', { id: 'z', nome: 'z', unidade: 'un', precoCent: 1 }))).j.codigo, 'NO_ONLINE'); assert.equal((await pc('comandar', cmd('config.salvar', { tetoDescontoPct: 100 }))).j.codigo, 'NO_ONLINE'); assert.equal((await pc('equipe', { dados: {} })).j.codigo, 'NO_ONLINE')
  r = await pc('entrar', { codigo: '003', pin: '264813' }); assert.equal(r.s, 200, JSON.stringify(r.j))
  P.cair(true)
  r = await pc('comandar', { ...cmd('caixa.abrir', { terminal: 'Caixa 1', fundoCent: 10000 }), autorizacao: await autoriza(pc, 'caixa.abrir') }); assert.equal(r.s, 200, JSON.stringify(r.j)); const ses = r.j.resultado.id
  for (let i = 1; i <= 12; i++) assert.equal((await pc('comandar', vende(ses, i))).s, 200)
  const g = (await pc('autorizar', { codigo: '002', pin: '739154', acao: 'caixa.movimentar', motivo: 'Segurança' })).j.autorizacao; assert.equal((await pc('comandar', { ...cmd('caixa.movimentar', { sessaoId: ses, tipo: 'sangria', valorCent: 5000, motivo: 'Segurança' }), autorizacao: g })).s, 200)
  await s.sinc.rodar(); assert.equal(s.sinc.situacao().pendentes, 14); assert.match(s.sinc.situacao().erro, /internet/i); assert.equal((await pc('entrar', { codigo: '003', pin: '264813' })).s, 200, 'login sem internet')
  P.cair(false)
  // enquanto isso, a dona muda o preço, desliga a operadora e lança uma perda pelo celular
  await ok('produto.salvar', { id: 'banana', nome: 'Banana', unidade: 'kg', precoCent: 799 }); await ok('estoque.perda', { produtoId: 'banana', qtd: 3000, motivo: 'Vencido', local: 'loja' })
  const op = Object.values((await adm('consultar', { nome: 'equipe' })).j).find((u) => u.codigo === '003'); await adm('equipe', { dados: { ...op, ativo: false } })
  P.perderResposta(2); await s.sinc.rodar(); await s.sinc.rodar(); await s.sinc.rodar() // o online gravou, mas a resposta sumiu
  assert.deepEqual([s.sinc.situacao().pendentes, s.sinc.situacao().recusados, s.sinc.situacao().erro], [0, 0, null])
  const e = (await adm('consultar', { nome: 'estoque', args: { hoje: '2030-01-01' } })).j.find((p) => p.id === 'banana'); assert.equal(e.qtd, 50000 - 12000 - 3000); assert.equal(e.precoCent, 799)
  assert.equal(bd.sql("select count(*) || '/' || count(distinct dados->>'numero') from loja.eventos where tipo = 'venda.registrar'"), '12/12'); assert.equal(s.estado().produtos.banana.precoCent, 799, 'preço novo chegou ao caixa')
  const limpa = (x) => JSON.stringify(x, (k, v) => (['recebidaEm'].includes(k) ? undefined : v)); const cp = (await adm('copia')).j; assert.equal(cp.eventos.length, Number(bd.sql('select count(*) from loja.eventos')))
  assert.equal((await pc('entrar', { codigo: '003', pin: '264813' })).s, 401, 'desligada no celular, não entra mais na loja')
  // os dois lados chegam ao mesmo resultado
  const { novoEstado, executar } = await import('../public/nucleo/motor.js'); const n = novoEstado(); for (const c of cp.eventos) executar(n, c); for (const k of ['saldos', 'vendas', 'sessoes', 'produtos', 'cont']) assert.equal(limpa(s.estado()[k]), limpa(n[k]), k)
  // fechar no dia seguinte ainda funciona com a gerente
  await pc('entrar', { codigo: '002', pin: '739154' }); r = await pc('comandar', { ...cmd('caixa.fechar', { sessaoId: ses, contado: { dinheiro: 5000, pix: 12 * 699, debito: 0, credito: 0 }, obs: '' }), autorizacao: await autoriza(pc, 'caixa.fechar', '739154') }); assert.equal(r.s, 200, JSON.stringify(r.j)); await s.sinc.rodar(); assert.equal((await adm('consultar', { nome: 'caixas', args: {} })).j[0].fechamento.totalDiferenca, 0)
  s.sinc.parar(); await P.fim(); await s.fechar()
})
test('conflito de verdade vira aviso, não some, e não trava as vendas seguintes', { skip: pula }, async () => {
  const X = await preparar('bm_t4'), L = await loja(X), { pc, s } = L, { P, ok, adm } = X; await pc('entrar', { codigo: '002', pin: '739154' }); P.cair(true)
  assert.equal((await pc('comandar', cmd('estoque.perda', { produtoId: 'banana', qtd: 48000, motivo: 'Estragado', local: 'loja' }))).s, 200); const ses = (await pc('comandar', { ...cmd('caixa.abrir', { terminal: 'Caixa 1', fundoCent: 0 }), autorizacao: await autoriza(pc, 'caixa.abrir', '739154') })).j.resultado.id; await pc('comandar', vende(ses, 1))
  P.cair(false); await ok('estoque.perda', { produtoId: 'banana', qtd: 30000, motivo: 'Vencido', local: 'loja' }); await s.sinc.rodar()
  assert.deepEqual([s.sinc.situacao().pendentes, s.sinc.situacao().recusados], [0, 1]); const p = (await adm('consultar', { nome: 'pendencias', args: { hoje: '2020-01-01' } })).j; assert.ok(p.some((x) => x.tipo === 'sincronia' && /não entrou/.test(x.msg)), JSON.stringify(p)); assert.equal(s.estado().saldos.banana.qtd, 19000)
  // computador desligado pela dona para de receber e de mandar, mas continua vendendo
  const id = (await adm('seguranca')).j.computadores[0].id; await adm('computador', { desligar: id }); await pc('comandar', vende(ses, 2)); await s.sinc.rodar(); assert.equal(s.sinc.situacao().desligado, true); assert.equal(s.sinc.situacao().pendentes, 1); assert.equal((await pc('comandar', vende(ses, 3))).s, 200)
  s.sinc.parar(); await P.fim(); await s.fechar()
})
test('código do computador: uma vez só, e trava depois de seis erros', { skip: pula }, async () => {
  const X = await preparar('bm_t5'), z = cliente(X.P.url, 'Z'.repeat(48)), c = (await X.adm('computador', {})).j.codigo; assert.ok((await z('vincular', { codigo: c })).j.token); assert.equal((await z('vincular', { codigo: c })).j.codigo, 'CODIGO')
  const d = (await X.adm('computador', {})).j.codigo; for (let i = 0; i < 6; i++) await z('vincular', { codigo: '00000000' }, { 'x-ip': '198.51.100.' + i }); assert.equal((await z('vincular', { codigo: d }, { 'x-ip': '198.51.100.99' })).j.codigo, 'CODIGO', 'acertar depois de seis erros não vale'); await X.P.fim()
})
