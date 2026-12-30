import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { criarServidor } from '../servidor.js'
import { codigoTotp, conferirTotp, limparJpeg } from '../seguranca.js'

const novo = (tipo, dados, x = {}) => ({ cmd: { id: crypto.randomUUID(), tipo, em: new Date().toISOString(), dados, ...x } })
test('TOTP confere com os valores oficiais da RFC 6238 e não aceita reuso', () => {
  const k = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
  assert.equal(codigoTotp(k, Math.floor(59 / 30)), '287082'); assert.equal(codigoTotp(k, Math.floor(1111111109 / 30)), '081804'); assert.equal(codigoTotp(k, Math.floor(20000000000 / 30)), '353130')
  const p = conferirTotp(k, '287082', 0, 59e3); assert.equal(p, 1); assert.equal(conferirTotp(k, '287082', p, 59e3), null)
})
test('imagem: confere o conteúdo real, tira metadados e lixo anexado', () => {
  const seg = (m, ...b) => [0xff, m, ...[(b.length + 2) >> 8, (b.length + 2) & 255], ...b], txt = (s) => [...Buffer.from(s)]
  const jpg = (w, h) => Buffer.from([0xff, 0xd8, ...seg(0xe0, ...txt('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0), ...seg(0xe1, ...txt('Exif GPS-SECRETO')), ...seg(0xfe, ...txt('comentario')), ...seg(0xc0, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0), ...seg(0xda, 1, 1, 0, 0, 63, 0), ...Array(80).fill(7), 0xff, 0, 0xff, 0xd9, ...txt('<script>alert(1)</script>')])
  const r = limparJpeg(jpg(900, 1200)), s = r.jpeg.toString('latin1'); assert.deepEqual([r.w, r.h], [900, 1200]); for (const x of ['GPS-SECRETO', 'comentario', '<script>']) assert.ok(!s.includes(x))
  assert.throws(() => limparJpeg(Buffer.from('<svg onload=alert(1)>'.padEnd(200))), /não é uma imagem/); assert.throws(() => limparJpeg(jpg(9000, 900)), /pontos de lado/); assert.throws(() => limparJpeg(jpg(900, 900).subarray(0, 120)), /incompleta|corrompida/); assert.throws(() => limparJpeg(Buffer.alloc(2e6)), /grande demais/)
})
test('ataques comuns contra o servidor em modo real', async () => {
  const s = criarServidor({ arquivo: ':memory:' }); await new Promise((r) => s.servidor.listen(0, '127.0.0.1', r)); const porta = s.servidor.address().port, base = `http://127.0.0.1:${porta}`
  const pede = async (rota, corpo, token, ap = 'A'.repeat(40), h = {}) => { const r = await fetch(base + '/api/' + rota, { method: corpo ? 'POST' : 'GET', headers: { 'x-aparelho': ap, ...(token && { authorization: 'Bearer ' + token }), ...h }, body: corpo && JSON.stringify(corpo) }); return { s: r.status, j: await r.json() } }
  // administrador: PIN sozinho não entra
  let r = await pede('instalar', { nome: 'Dona', codigo: '001', pin: '482915' }); assert.equal(r.j.token, undefined); assert.equal(r.j.mfa, 'cadastrar'); const chave = r.j.chave, passo = () => Math.floor(Date.now() / 30e3)
  assert.equal((await pede('mfa', { desafio: r.j.desafio, codigo: '000000' })).j.codigo, 'MFA')
  r = await pede('mfa', { desafio: r.j.desafio, codigo: codigoTotp(chave, passo()) }); const adm = r.j.token, reserva = r.j.reservas[0]; assert.ok(adm); assert.equal(r.j.terminal, 'Caixa 1')
  r = await pede('entrar', { codigo: '001', pin: '482915' }); assert.equal(r.j.mfa, 'codigo'); assert.equal(r.j.chave, undefined); assert.equal((await pede('mfa', { desafio: r.j.desafio, codigo: reserva })).s, 200)
  r = await pede('entrar', { codigo: '001', pin: '482915' }); assert.equal((await pede('mfa', { desafio: r.j.desafio, codigo: reserva })).j.codigo, 'MFA', 'código reserva só vale uma vez')
  for (const [nome, codigo, papel, pin] of [['Gê', '002', 'gerente', '739154'], ['Op', '003', 'operador', '264813']]) assert.equal((await pede('equipe', { dados: { nome, codigo, papel }, pin }, adm)).s, 200)
  const ger = (await pede('entrar', { codigo: '002', pin: '739154' })).j.token, op = (await pede('entrar', { codigo: '003', pin: '264813' })).j.token
  // aparelho desconhecido não vira caixa
  const B = 'B'.repeat(40); assert.equal((await pede('entrar', { codigo: '003', pin: '264813' }, null, B)).j.codigo, 'APARELHO'); assert.equal((await pede('consultar', { nome: 'pdv' }, op, B)).s, 403)
  await pede('comandar', novo('produto.salvar', { id: 'banana', plu: '1', nome: 'Banana <img src=x onerror=alert(1)>', unidade: 'kg', precoCent: 699 }), ger); await pede('comandar', novo('fornecedor.salvar', { id: 'f', nome: 'Box' }), ger); await pede('comandar', novo('compra.receber', { fornecedorId: 'f', itens: [{ produtoId: 'banana', qtd: 18000, custoCent: 8000 }] }), ger)
  const eu = async (acao) => (await pede('autorizar', { proprio: true, pin: '264813', acao }, op)).j.autorizacao
  assert.equal((await pede('autorizar', { proprio: true, pin: '264813', acao: 'venda.registrar' }, op)).s, 403, 'o próprio PIN não autoriza desconto')
  const ses = (await pede('comandar', { ...novo('caixa.abrir', { terminal: 'Caixa 1', fundoCent: 0 }), autorizacao: await eu('caixa.abrir') }, op)).j.resultado.id, v = (n, precoCent, x = {}) => novo('venda.registrar', { sessaoId: ses, numero: 'C1-' + n, itens: [{ produtoId: 'banana', qtd: 1250, precoCent, origemPeso: 'balanca' }], pagamentos: [{ metodo: 'pix', valorCent: Math.round(1.25 * precoCent) || 1 }], ...x })
  // preço adulterado, total mentiroso, outro caixa, sangria e desconto sem gerente
  assert.equal((await pede('comandar', v(1, 1), op)).j.codigo, 'PRECO_NAO_AUTORIZADO'); assert.equal((await pede('comandar', v(1, 699, { descontoCent: 100 }), op)).s, 403)
  assert.equal((await pede('comandar', novo('caixa.movimentar', { sessaoId: ses, tipo: 'sangria', valorCent: 100, motivo: 'x' }), op)).s, 403); assert.equal((await pede('comandar', novo('caixa.abrir', { terminal: 'Caixa 9', fundoCent: 0 }), op)).j.codigo, 'OUTRO_CAIXA')
  assert.equal((await pede('aparelho', { numero: 2 }, ger, B)).j.terminal, 'Caixa 2'); const op2 = (await pede('entrar', { codigo: '003', pin: '264813' }, null, B)).j.token; assert.equal((await pede('comandar', v(1, 699), op2, B)).j.codigo, 'OUTRO_CAIXA'); assert.equal((await pede('consultar', { nome: 'vendas', args: { sessaoId: ses } }, op2, B)).s, 403); assert.equal((await pede('consultar', { nome: 'vendas', args: {} }, op)).s, 403)
  // alçadas: preço e desconto somados, teto que nem gerente passa, item retirado
  const ag = async (acao) => (await pede('autorizar', { codigo: '002', pin: '739154', acao }, op)).j.autorizacao, man = (n, preco, desc = 0) => { const x = v(n, preco, { descontoCent: desc }); x.cmd.dados.itens[0].precoManual = true; x.cmd.dados.pagamentos[0].valorCent = Math.max(1, Math.round(1.25 * preco) - desc); return x }
  assert.equal((await pede('comandar', man(90, 650), op)).j.codigo, 'SEM_PERMISSAO'); assert.equal((await pede('comandar', { ...man(90, 400), autorizacao: await ag('venda.registrar') }, op)).j.codigo, 'TETO'); assert.equal((await pede('comandar', { ...man(90, 600, 150), autorizacao: await ag('venda.registrar') }, op)).j.codigo, 'TETO', 'dividir entre preço e desconto não escapa'); assert.equal((await pede('comandar', { ...man(90, 600, 150) }, ger)).j.codigo, 'TETO')
  assert.equal((await pede('comandar', novo('caixa.retirado', { sessaoId: ses, tipo: 'item', valorCent: 874 }), op)).s, 403); assert.equal((await pede('comandar', { ...novo('caixa.retirado', { sessaoId: ses, tipo: 'item', valorCent: 874, motivo: 'Cliente desistiu' }), autorizacao: await ag('caixa.retirado') }, op)).j.resultado.motivo, 'Cliente desistiu')
  // dez envios simultâneos da mesma venda = uma venda
  const boa = v(1, 699), rs = await Promise.all(Array.from({ length: 10 }, () => pede('comandar', boa, op))); assert.ok(rs.every((x) => x.s === 200 && x.j.resultado.totalCent === 874)); assert.equal(rs.filter((x) => !x.j.repetido).length, 1); assert.equal(s.estado().saldos.banana.qtd, 16750)
  // preço que mudou enquanto o caixa estava sem rede ainda vale; vira pendência
  await pede('comandar', novo('produto.salvar', { id: 'banana', plu: '1', nome: 'Banana', unidade: 'kg', precoCent: 799 }), ger); assert.equal((await pede('comandar', v(2, 699), op)).s, 200); assert.ok(s.estado().pendencias.some((p) => p.tipo === 'preco_diferente'))
  // entrada malformada, origem estranha, imagem falsa, caminho de arquivo
  for (const c of [null, {}, { cmd: null }, { cmd: { id: 'x' } }, novo('__proto__', {}), novo('venda.registrar', { sessaoId: ses, numero: 'z', itens: [{ produtoId: '__proto__', qtd: 1, precoCent: 1 }] }), novo('venda.registrar', { sessaoId: ses, itens: 'x' }), novo('caixa.movimentar', { sessaoId: ses, tipo: 'suprimento', valorCent: 1e99, motivo: 'x' })]) { const z = await pede('comandar', c ?? {}, op); assert.ok(z.s >= 400 && z.s < 500, JSON.stringify([c, z])) }
  assert.equal((await pede('entrar', { codigo: '002', pin: '739154' }, null, undefined, { origin: 'https://site-falso.com' })).s, 403)
  assert.equal(await new Promise((ok) => http.get({ port: porta, path: '/api/situacao', headers: { host: 'site-falso.com' } }, (x) => ok(x.statusCode))), 421)
  assert.equal((await pede('imagem', { jpeg: Buffer.from('<svg/>'.padEnd(300)).toString('base64') }, adm)).j.codigo, 'IMAGEM'); assert.equal((await pede('imagem', { jpeg: '' }, ger)).s, 403); assert.equal((await pede('comandar', novo('aparencia.publicar', { imagem: 'a'.repeat(64), alt: 'x' }), adm)).j.codigo, 'IMAGEM')
  for (const u of ['/..%2f..%2fetc%2fpasswd', '/%2e%2e/servidor.js', '/dados/bommix.db']) assert.equal((await fetch(base + u)).status, 404)
  // desligou o funcionário: o acesso aberto morre na hora; aparelho perdido também
  const oid = Object.values(s.estado().usuarios).find((u) => u.codigo === '003').id; await pede('equipe', { dados: { id: oid, nome: 'Op', codigo: '003', papel: 'operador', ativo: false } }, adm); assert.equal((await pede('consultar', { nome: 'pdv' }, op)).s, 401)
  const seg = (await pede('seguranca', null, adm)).j; assert.equal((await pede('seguranca', null, ger)).s, 403); await pede('bloquear', { id: seg.aparelhos.find((a) => a.nome === 'Caixa 2').id }, adm); assert.equal((await pede('consultar', { nome: 'painel' }, ger, B)).j.codigo, 'APARELHO')
  const t = (await pede('seguranca', null, adm)).j.trilha.map((x) => x.tipo); for (const x of ['recusado', 'permissao_mudou', 'aparelho_bloqueado', 'segunda_etapa_ativada', 'imagem_recusada']) assert.ok(t.includes(x), x)
  assert.ok(!JSON.stringify(seg.trilha).match(/482915|739154|264813/), 'nenhum PIN na trilha'); assert.throws(() => s.db.exec('DELETE FROM trilha'), /não pode/)
  await s.fechar()
})

test('endereço temporário: só o nome gravado entra, e nunca conta como computador da loja', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path')
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bm-')), 'endereco.txt'), s = criarServidor({ arquivo: ':memory:', enderecoEm: f }); await new Promise((r) => s.servidor.listen(0, '127.0.0.1', r))
  const pede = (host, h = {}, metodo = 'GET', rota = 'situacao', corpo) => new Promise((ok, no) => { const q = http.request({ port: s.servidor.address().port, host: '127.0.0.1', path: '/api/' + rota, method: metodo, headers: { host, ...h } }, (r) => { let t = ''; r.on('data', (d) => t += d); r.on('end', () => ok({ s: r.statusCode, t })) }); q.on('error', no); q.end(corpo) })
  const x = 'lua-verde-mar.trycloudflare.com', cf = { 'x-forwarded-proto': 'https', 'cf-connecting-ip': '203.0.113.9' }
  assert.equal((await pede(x, cf)).s, 421); fs.writeFileSync(f, x); assert.equal((await pede(x, cf)).s, 200); assert.equal((await pede(x)).s, 421, 'sem HTTPS não'); assert.equal((await pede('outro.trycloudflare.com', cf)).s, 421)
  const novo = JSON.stringify({ nome: 'Invasor', codigo: '001', pin: '482915' })
  for (const h of [x, 'localhost']) assert.equal((await pede(h, { ...cf, 'content-type': 'application/json', origin: 'https://' + h }, 'POST', 'instalar', novo)).s, 403, 'primeiro acesso só no computador da loja: ' + h)
  fs.writeFileSync(f, 'mal.com'); assert.equal((await pede('mal.com', cf)).s, 421); fs.rmSync(f); assert.equal((await pede(x, cf)).s, 421)
  s.servidor.close()
})
