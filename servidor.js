// Mega Hortifruti · servidor da loja. Sem dependências: só Node 22.13+ (SQLite embutido).
//   node servidor.js                 → banco real em dados/bommix.db, só neste computador
//   node servidor.js --rede          → também abre para celulares no Wi-Fi da loja
//   node servidor.js --demonstracao  → dados fictícios em dados/demonstracao.db
//   node servidor.js --recuperar 001       → PIN provisório para um código, só neste computador
//   node servidor.js --conferir-copia X.db → testa se uma cópia de segurança restaura
import http from 'node:http'
import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
const emitir = process.emitWarning; process.emitWarning = (m, ...a) => (String(m).includes('SQLite') ? undefined : emitir.call(process, m, ...a))
const { DatabaseSync } = await import('node:sqlite')
import { criarSincronia } from './sincronia.js'
import { novoEstado, executar, conferirChegada, Erro, diaDe, DA_LOJA } from './public/nucleo/motor.js'
import { consultar } from './public/nucleo/consultas.js'
import { montar, escpos, logoValida } from './public/nucleo/documentos.js'
import { criarImpressao } from './impressao.js'
import { sha, novaChave, conferirTotp, novosReservas, limparJpeg } from './seguranca.js'

const AQUI = path.dirname(fileURLToPath(import.meta.url)), PUBLICO = path.join(AQUI, 'public')
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff': 'font/woff' }
/** operações que o caixa pode guardar sem rede e mandar depois, com a hora e o operador originais */
const DO_CAIXA = new Set(['caixa.abrir', 'caixa.movimentar', 'caixa.retirado', 'caixa.fechar', 'venda.registrar'])
const LEITURA_OPERADOR = new Set(['pdv', 'vendas', 'banca'])

export function criarServidor({ arquivo, demonstracao = false, copias = null, tls = null, impressora = null, enderecoEm = null, buscar = globalThis.fetch }) {
  const exigir = !demonstracao // verificação em duas etapas e aparelho autorizado
  if (arquivo !== ':memory:') fs.mkdirSync(path.dirname(arquivo), { recursive: true })
  const db = new DatabaseSync(arquivo)
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS eventos (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, tipo TEXT NOT NULL, em TEXT NOT NULL, recebido_em TEXT NOT NULL, por TEXT NOT NULL, autorizado_por TEXT, enviado_por TEXT, dados TEXT NOT NULL CHECK (json_valid(dados))) STRICT;
    CREATE TRIGGER IF NOT EXISTS eventos_sem_edicao BEFORE UPDATE ON eventos BEGIN SELECT RAISE(ABORT, 'O histórico não pode ser alterado'); END;
    CREATE TRIGGER IF NOT EXISTS eventos_sem_exclusao BEFORE DELETE ON eventos BEGIN SELECT RAISE(ABORT, 'O histórico não pode ser apagado'); END;
    CREATE TABLE IF NOT EXISTS credenciais (usuario_id TEXT PRIMARY KEY, sal TEXT NOT NULL, hash TEXT NOT NULL, falhas INTEGER NOT NULL DEFAULT 0, bloqueado_ate INTEGER NOT NULL DEFAULT 0) STRICT;
    CREATE TABLE IF NOT EXISTS acessos (token TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, expira INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS autorizacoes (id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, acao TEXT NOT NULL, em TEXT NOT NULL, usada_em TEXT) STRICT;
    CREATE TABLE IF NOT EXISTS mfa (usuario_id TEXT PRIMARY KEY, chave TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 0, ultimo INTEGER NOT NULL DEFAULT 0, reservas TEXT NOT NULL DEFAULT '[]') STRICT;
    CREATE TABLE IF NOT EXISTS aparelhos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, situacao TEXT NOT NULL CHECK (situacao IN ('autorizado','bloqueado')), em TEXT NOT NULL, por TEXT NOT NULL, visto TEXT) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS aparelho_nome ON aparelhos (nome) WHERE situacao='autorizado';
    CREATE TABLE IF NOT EXISTS imagens (id TEXT PRIMARY KEY, loja TEXT NOT NULL, jpeg BLOB NOT NULL, largura INTEGER NOT NULL, altura INTEGER NOT NULL, em TEXT NOT NULL, por TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS trilha (id INTEGER PRIMARY KEY AUTOINCREMENT, em TEXT NOT NULL, tipo TEXT NOT NULL, usuario TEXT, aparelho TEXT, ip TEXT, detalhe TEXT NOT NULL DEFAULT '') STRICT;
    CREATE TRIGGER IF NOT EXISTS trilha_sem_edicao BEFORE UPDATE ON trilha BEGIN SELECT RAISE(ABORT, 'A trilha não pode ser alterada'); END;
    CREATE TRIGGER IF NOT EXISTS trilha_sem_exclusao BEFORE DELETE ON trilha BEGIN SELECT RAISE(ABORT, 'A trilha não pode ser apagada'); END;`)
  if (!db.prepare('PRAGMA table_info(eventos)').all().some((c) => c.name === 'aparelho')) db.exec('ALTER TABLE eventos ADD COLUMN aparelho TEXT')
  const S = {
    ler: db.prepare('SELECT * FROM eventos ORDER BY seq'), gravar: db.prepare('INSERT INTO eventos (id,tipo,em,recebido_em,por,autorizado_por,enviado_por,dados,aparelho) VALUES (?,?,?,?,?,?,?,?,?)'),
    cred: db.prepare('SELECT * FROM credenciais WHERE usuario_id=?'), falha: db.prepare('UPDATE credenciais SET falhas=?, bloqueado_ate=? WHERE usuario_id=?'),
    pin: db.prepare('INSERT INTO credenciais (usuario_id,sal,hash) VALUES (?,?,?) ON CONFLICT(usuario_id) DO UPDATE SET sal=excluded.sal, hash=excluded.hash, falhas=0, bloqueado_ate=0'),
    acesso: db.prepare('SELECT * FROM acessos WHERE token=? AND expira>?'), entra: db.prepare('INSERT INTO acessos VALUES (?,?,?)'), sai: db.prepare('DELETE FROM acessos WHERE token=? OR expira<?'), saiTodos: db.prepare('DELETE FROM acessos WHERE usuario_id=?'),
    mfa: db.prepare('SELECT * FROM mfa WHERE usuario_id=?'), mfaNova: db.prepare('INSERT INTO mfa (usuario_id,chave) VALUES (?,?) ON CONFLICT(usuario_id) DO UPDATE SET chave=excluded.chave, ativo=0, ultimo=0'), mfaUsa: db.prepare('UPDATE mfa SET ativo=1, ultimo=?, reservas=? WHERE usuario_id=?'), mfaTira: db.prepare('DELETE FROM mfa WHERE usuario_id=?'),
    ap: db.prepare('SELECT * FROM aparelhos WHERE id=?'), aps: db.prepare('SELECT * FROM aparelhos ORDER BY em'), apNovo: db.prepare("INSERT INTO aparelhos (id,nome,situacao,em,por) VALUES (?,?,'autorizado',?,?) ON CONFLICT(id) DO UPDATE SET nome=excluded.nome, situacao='autorizado', em=excluded.em, por=excluded.por"), apBloq: db.prepare("UPDATE aparelhos SET situacao='bloqueado' WHERE id=?"), apVisto: db.prepare('UPDATE aparelhos SET visto=? WHERE id=?'),
    img: db.prepare('SELECT jpeg FROM imagens WHERE id=?'), imgNova: db.prepare('INSERT OR IGNORE INTO imagens VALUES (?,?,?,?,?,?,?)'),
    trilha: db.prepare('INSERT INTO trilha (em,tipo,usuario,aparelho,ip,detalhe) VALUES (?,?,?,?,?,?)'), trilhaLer: db.prepare('SELECT * FROM trilha ORDER BY id DESC LIMIT 150'),
    aut: db.prepare('SELECT * FROM autorizacoes WHERE id=?'), autNova: db.prepare('INSERT INTO autorizacoes (id,usuario_id,acao,em) VALUES (?,?,?,?)'), autUsa: db.prepare('UPDATE autorizacoes SET usada_em=? WHERE id=?'),
  }
  const impressao = criarImpressao(db, impressora)
  let estado
  const sinc = criarSincronia({ db, buscar, credencial: S.pin, imagem: S.imgNova, aoMudar: { recarregar: () => recarregar(), estado: () => estado } })
  const recarregar = () => { estado = novoEstado(); if (sinc.ligado()) return sinc.refazer(estado); for (const l of S.ler.iterate()) executar(estado, { id: l.id, tipo: l.tipo, em: l.em, recebidoEm: l.recebido_em, por: l.por, autorizadoPor: l.autorizado_por ?? undefined, dados: JSON.parse(l.dados) }) }
  recarregar()

  /** Um processo, um comando por vez. Só responde "ok" depois de gravado em disco. */
  function processar(cmd, { enviadoPor, aoGravar, aparelho } = {}) {
    const recebidoEm = new Date().toISOString()
    db.exec('BEGIN IMMEDIATE')
    let mudou = false
    try {
      const r = executar(estado, { ...cmd, recebidoEm })
      if (!r.repetido) { mudou = true; if (sinc.ligado()) sinc.guardar({ ...cmd, recebidoEm, enviadoPor: enviadoPor ?? cmd.por, aparelho }); else S.gravar.run(cmd.id, cmd.tipo, new Date(cmd.em).toISOString(), recebidoEm, cmd.por, cmd.autorizadoPor ?? null, enviadoPor ?? cmd.por, JSON.stringify(cmd.dados ?? {}), aparelho ?? null); aoGravar?.() }
      db.exec('COMMIT'); if (!r.repetido) sinc.logo(); return r
    } catch (x) { db.exec('ROLLBACK'); if (mudou || !(x instanceof Erro)) recarregar(); throw x }
  }
  const gravarPin = (id, pin) => { const sal = randomBytes(16).toString('hex'); S.pin.run(id, sal, scryptSync(pin, sal, 32).toString('hex')) }
  const validaPin = (pin) => { if (!/^\d{6}$/.test(pin ?? '')) throw new Erro('PIN', 'O PIN deve ter 6 números.'); if (!demonstracao && (/^(\d)\1+$/.test(pin) || '01234567890'.includes(pin) || '9876543210'.includes(pin))) throw new Erro('PIN', 'Escolha um PIN menos óbvio.') }
  const nomeDe = (id) => estado.usuarios[id]?.nome ?? id ?? null
  /** eventos de segurança: sem PIN, sem código e sem dado de cliente */
  const anotar = (req, tipo, usuario, detalhe = '') => S.trilha.run(new Date().toISOString(), tipo, usuario ?? null, req?.ap?.nome ?? null, req?.socket.remoteAddress ?? null, String(detalhe).slice(0, 300))
  const erradas = new Map() // por endereço: segura quem testa vários códigos
  function conferir(req, codigo, pin) {
    const ip = (deFora(req) && req.headers['cf-connecting-ip']) || req.socket.remoteAddress, x = erradas.get(ip); if (x && x.n >= 20 && Date.now() - x.t < 600e3) throw new Erro('BLOQUEADO', 'Muitas tentativas deste aparelho. Aguarde 10 minutos.')
    try { const u = conferirPin(codigo, pin); erradas.delete(ip); return u } catch (e) { if (e instanceof Erro) { const y = erradas.get(ip); erradas.set(ip, { n: y && Date.now() - y.t < 600e3 ? y.n + 1 : 1, t: Date.now() }); anotar(req, e.codigo === 'BLOQUEADO' ? 'acesso_bloqueado' : 'pin_errado', null, 'código ' + String(codigo).replace(/\D/g, '').slice(0, 3)) } throw e }
  }
  function conferirPin(codigo, pin) {
    const u = Object.values(estado.usuarios).find((x) => x.ativo && (x.codigo === String(codigo) || (x.email && x.email === String(codigo).trim().toLowerCase()))), c = u && S.cred.get(u.id), agora = Date.now()
    if (c && c.bloqueado_ate > agora) throw new Erro('BLOQUEADO', `Muitas tentativas. Aguarde ${Math.ceil((c.bloqueado_ate - agora) / 1000)} segundos.`)
    const h = scryptSync(String(pin ?? ''), c?.sal ?? 'x', 32), certo = c && timingSafeEqual(h, Buffer.from(c.hash, 'hex'))
    if (!certo) { if (c) { const f = c.falhas + 1; S.falha.run(f, f >= 5 ? agora + Math.min(900e3, 30e3 * 2 ** (f - 5)) : 0, u.id) } throw new Erro('LOGIN', 'Código ou PIN incorreto.') }
    S.falha.run(0, 0, u.id); return u
  }
  /** administrador só entra com a segunda etapa. O desafio vale 5 minutos e 5 tentativas. */
  const desafios = new Map()
  function primeiraEtapa(req, u) {
    if (!exigir || u.papel !== 'admin' || sinc.ligado()) return abrirAcesso(req, u) // ligado ao online, aqui o administrador vale como gerente; o resto ele faz no online, com a segunda etapa
    for (const [k, d] of desafios) if (d.ate < Date.now()) desafios.delete(k)
    const m = S.mfa.get(u.id), id = randomBytes(24).toString('base64url'); desafios.set(id, { u: u.id, ate: Date.now() + 300e3, n: 0 })
    if (m?.ativo) return { mfa: 'codigo', desafio: id }
    const chave = novaChave(); S.mfaNova.run(u.id, chave); return { mfa: 'cadastrar', desafio: id, chave, link: `otpauth://totp/Mega%20Hortifruti:${encodeURIComponent(u.codigo)}?secret=${chave}&issuer=Mega%20Hortifruti` }
  }
  const aparelho = (req) => { const t = req.headers['x-aparelho']; return typeof t === 'string' && t.length >= 32 ? S.ap.get(sha(t)) : null }
  const exigeAparelho = (req) => { if (exigir && req.ap?.situacao !== 'autorizado') throw new Erro('APARELHO', 'Este aparelho não está autorizado como caixa.') }
  const autorizarAparelho = (req, nome, por) => { const t = req.headers['x-aparelho']; if (typeof t !== 'string' || t.length < 32) return; if (S.aps.all().some((a) => a.nome === nome && a.situacao === 'autorizado' && a.id !== sha(t))) throw new Erro('APARELHO_REPETIDO', `Já existe um ${nome}. Bloqueie o antigo ou use outro nome.`); S.apNovo.run(sha(t), nome, new Date().toISOString(), por); req.ap = S.ap.get(sha(t)); anotar(req, 'aparelho_autorizado', por, nome) }
  const papelAqui = (u) => (sinc.ligado() && u.papel === 'admin' ? 'gerente' : u.papel)
  const eu = (u) => ({ id: u.id, nome: u.nome, papel: papelAqui(u), codigo: u.codigo })
  const abrirAcesso = (req, u) => { if (exigir && !S.aps.all().length && local(req)) autorizarAparelho(req, 'Caixa 1', u.id); if (exigir && u.papel === 'operador') exigeAparelho(req); anotar(req, 'entrou', u.id); const t = randomBytes(32).toString('base64url'); S.sai.run('', Date.now()); S.entra.run(sha(t), u.id, Date.now() + 16 * 3600e3); return { token: t, eu: eu(u), terminal: req.ap?.situacao === 'autorizado' ? req.ap.nome : exigir ? null : 'Caixa 1' } }
  // endereço externo: fixo (ENDERECO) ou o temporário, que "Ligar no celular.bat" grava e apaga
  const externo = () => { if (process.env.ENDERECO) return process.env.ENDERECO; if (!enderecoEm) return null; try { return /^[a-z0-9-]+\.trycloudflare\.com$/.exec(fs.readFileSync(enderecoEm, 'utf8').trim())?.[0] ?? null } catch { return null } }
  // o túnel chega pelo próprio computador: qualquer marca da Cloudflare já conta como de fora
  const deFora = (req) => !!(req.headers['cf-connecting-ip'] || req.headers['cf-ray'] || req.headers['x-forwarded-for']) || (!!externo() && (req.headers.host ?? '') === externo())
  const local = (req) => !deFora(req) && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
  const quem = (req) => { const t = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1], a = t && S.acesso.get(sha(t), Date.now()), u = a && estado.usuarios[a.usuario_id]; if (!u?.ativo) throw new Erro('SESSAO', 'Entre novamente.'); if (u.papel === 'operador') exigeAparelho(req); return { ...u, papel: papelAqui(u), t } }
  const gerente = (u) => u.papel !== 'operador'
  const semEspiar = (u, tipo, r) => (tipo === 'caixa.fechar' && !gerente(u) && estado.config.fechamentoCego && r.resultado ? { ...r, resultado: { em: r.resultado.em, contado: r.resultado.contado, cego: true } } : r)

  const doComputador = (req) => { const u = quem(req); if (sinc.ligado() ? u.papel === 'operador' : u.papel !== 'admin') throw new Erro('SEM_PERMISSAO', 'Área do gerente.'); return u }
  const soAdmin = (req) => { const u = quem(req); if (sinc.ligado()) throw new Erro('NO_ONLINE', 'Faça isso na gestão online.'); if (u.papel !== 'admin') throw new Erro('SEM_PERMISSAO', 'Área do administrador.'); return u }

  // ---------------- impressão: situação própria, separada da venda, do pagamento e da nota
  const cfgImp = (t) => estado.config.impressao?.[t] ?? {}
  function porNaFila(id, terminal, tipo, ref, x = {}) {
    const k = cfgImp(terminal); if (!k.impressora) return false
    const doc = montar(tipo, estado, ref, { largura: k.largura, colunas: k.colunas, economizar: k.economizar, ...x })
    impressao.por({ id, terminal, tipo, ref: ref ?? '', impressora: k.impressora, dados: Buffer.from(escpos(doc, { acentos: k.acentos !== false, cortar: k.cortar !== false, gaveta: !!k.gaveta && tipo === 'venda' && !x.reimpressao && estado.vendas[ref]?.pagamentos.some((p) => p.metodo === 'dinheiro') })) }); return true
  }
  /** o id do trabalho nasce do id da operação: reenviar a venda não imprime outra vez */
  function imprimirSozinho(cmd, terminal) {
    const [tipo, ref] = { 'venda.registrar': ['venda', cmd.id], 'caixa.abrir': ['abertura', cmd.id], 'caixa.movimentar': ['movimento', cmd.id], 'caixa.fechar': ['fechamento', cmd.dados?.sessaoId] }[cmd.tipo] ?? []
    if (!tipo || !cfgImp(terminal).auto?.[tipo]) return
    try { porNaFila(`${tipo}:${ref}`, terminal, tipo, ref) } catch (x) { console.error('Impressão:', x.message) }
  }
  const meuTerminal = (req, b) => (exigir && req.ap?.situacao === 'autorizado' ? req.ap.nome : b.terminal || 'Caixa 1')

  const api = {
    async 'GET /api/impressoras'(req) { doComputador(req); return { agente: impressao.nome, impressoras: await impressao.listar() } },
    'POST /api/imprimir'(req, b) {
      const u = quem(req), t = meuTerminal(req, b), tipo = String(b.tipo), ref = String(b.ref ?? '')
      if (tipo === 'teste') { doComputador(req); if (!porNaFila('teste:' + randomUUID(), t, 'teste')) throw new Erro('IMPRESSORA', 'Escolha a impressora deste caixa primeiro.'); return {} }
      if (!gerente(u) && !(tipo === 'venda' ? estado.sessoes[estado.vendas[ref]?.sessaoId]?.terminal === t : ['abertura', 'movimento', 'fechamento'].includes(tipo))) throw new Erro('SEM_PERMISSAO', 'Só documentos do seu caixa.')
      const n = impressao.quantas(`${tipo}:${ref}`), completo = gerente(u) || !estado.config.fechamentoCego
      let ok; try { ok = porNaFila(`${tipo}:${ref}${n ? ':r' + n : ''}`, t, tipo, ref, { completo, reimpressao: n > 0 }) } catch (x) { throw new Erro('DOCUMENTO', x.message) }
      if (!ok) throw new Erro('IMPRESSORA', 'Nenhuma impressora configurada neste caixa.')
      if (n) anotar(req, 'reimpressao', u.id, `${tipo} ${estado.vendas[ref]?.numero ?? ''}`); return {}
    },
    'POST /api/etiquetas'(req, b) { const u = quem(req); if (!gerente(u)) throw new Erro('SEM_PERMISSAO', 'Área do gerente.'); const t = meuTerminal(req, b), k = cfgImp(t); if (!k.etiquetadora) throw new Erro('IMPRESSORA', 'Escolha a impressora de etiquetas em Configurações.'); const z = String(b.zpl ?? ''); if (!/^(\^XA[^]*\^XZ)+$/.test(z) || z.length > 200e3) throw new Erro('VALOR_INVALIDO', 'Etiqueta inválida.'); impressao.por({ id: 'etiqueta:' + randomUUID(), terminal: t, tipo: 'etiqueta', ref: '', impressora: k.etiquetadora, dados: Buffer.from(z) }); return {} },
    'POST /api/impressoes'(req, b) { quem(req); const t = meuTerminal(req, b); if (b.tentar) impressao.tentar(String(b.tentar), t); if (b.desistir) { const u = quem(req); impressao.desistir(String(b.desistir), t); anotar(req, 'impressao_descartada', u.id, String(b.desistir).slice(0, 60)) } return { pendentes: impressao.pendentes(t) } },
    'GET /api/situacao': () => ({ ok: true, ...(sinc.ligado() && { vinculado: sinc.situacao() }), instalar: Object.keys(estado.usuarios).length === 0, demonstracao, loja: estado.config.loja }),
    'POST /api/instalar'(req, b) {
      if (Object.keys(estado.usuarios).length) throw new Erro('INSTALADO', 'O sistema já foi configurado.')
      if (!local(req)) throw new Erro('SEM_PERMISSAO', 'Faça a primeira configuração no computador da loja.')
      validaPin(b.pin); const id = randomUUID()
      processar({ id: randomUUID(), tipo: 'usuario.salvar', em: new Date().toISOString(), por: id, dados: { id, codigo: b.codigo, nome: b.nome, email: b.email, papel: 'admin' } }, { aoGravar: () => gravarPin(id, b.pin) })
      return primeiraEtapa(req, estado.usuarios[id])
    },
    /** primeira vez neste computador: usa o que já está no online */
    async 'POST /api/ligar'(req, b) {
      if (!local(req)) throw new Erro('SEM_PERMISSAO', 'Faça isso no computador da loja.')
      if (demonstracao || Object.keys(estado.usuarios).length) throw new Erro('INSTALADO', 'Este computador já tem dados. Só um computador novo pode ser ligado ao online.')
      await sinc.ligar(String(b.endereco ?? ''), String(b.codigo ?? '')); return { ok: true }
    },
    async 'POST /api/sincronia'(req, b) { quem(req); if (!sinc.ligado()) return {}; if (b.agora) await sinc.rodar(); return sinc.situacao() },
    'POST /api/entrar': (req, b) => primeiraEtapa(req, conferir(req, b.codigo, b.pin)),
    'POST /api/mfa'(req, b) {
      const d = desafios.get(b.desafio), u = d && estado.usuarios[d.u]
      if (!d || d.ate < Date.now() || ++d.n > 5 || !u?.ativo) { desafios.delete(b.desafio); throw new Erro('LOGIN', 'A verificação venceu. Entre de novo.') }
      const m = S.mfa.get(u.id), c = String(b.codigo ?? '').trim().toUpperCase(); let reservas = JSON.parse(m.reservas), passo = conferirTotp(m.chave, c, m.ultimo), novas
      if (!passo && m.ativo && reservas.includes(sha(c))) { reservas = reservas.filter((x) => x !== sha(c)); passo = m.ultimo; anotar(req, 'codigo_reserva_usado', u.id, `restam ${reservas.length}`) }
      else if (!passo) { anotar(req, 'segunda_etapa_errada', u.id); throw new Erro('MFA', 'Código incorreto. Confira a hora do celular.') }
      if (!m.ativo) { novas = novosReservas(); reservas = novas.map(sha); anotar(req, 'segunda_etapa_ativada', u.id) }
      S.mfaUsa.run(passo, JSON.stringify(reservas), u.id); desafios.delete(b.desafio); return { ...abrirAcesso(req, u), reservas: novas }
    },
    'POST /api/aparelho'(req, b) { const u = quem(req); if (!gerente(u)) throw new Erro('SEM_PERMISSAO', 'Só gerente autoriza aparelho.'); const n = Number(b.numero), ate = sinc.ligado() ? 9 : 99; if (!(Number.isInteger(n) && n >= 1 && n <= ate)) throw new Erro('VALOR_INVALIDO', `Use um número de caixa de 1 a ${ate}.`); if (req.ap?.situacao === 'bloqueado' && u.papel !== 'admin') throw new Erro('SEM_PERMISSAO', 'Este aparelho foi bloqueado. Só o administrador libera.'); autorizarAparelho(req, 'Caixa ' + n, u.id); return { terminal: req.ap.nome } },
    'GET /api/seguranca'(req) { soAdmin(req); return { aparelhos: S.aps.all().map((a) => ({ id: a.id, nome: a.nome, situacao: a.situacao, visto: a.visto, este: a.id === req.ap?.id })), acessos: db.prepare('SELECT usuario_id u, count(*) n FROM acessos WHERE expira>? GROUP BY 1').all(Date.now()).map((x) => ({ id: x.u, nome: nomeDe(x.u), n: x.n })), trilha: S.trilhaLer.all().map((t) => ({ ...t, usuario: nomeDe(t.usuario) })), https: !!tls, mfa: exigir } },
    'POST /api/bloquear'(req, b) { const u = soAdmin(req), a = S.ap.get(String(b.id)); if (!a) throw new Erro('APARELHO', 'Aparelho não encontrado.'); S.apBloq.run(a.id); anotar(req, 'aparelho_bloqueado', u.id, a.nome); return {} },
    'POST /api/encerrar'(req, b) { const u = soAdmin(req); S.saiTodos.run(String(b.usuarioId)); anotar(req, 'acessos_encerrados', u.id, nomeDe(b.usuarioId)); return {} },
    'POST /api/imagem'(req, b) {
      const u = soAdmin(req); let i; try { i = limparJpeg(Buffer.from(String(b.jpeg ?? ''), 'base64')) } catch (x) { anotar(req, 'imagem_recusada', u.id, x.message); throw new Erro('IMAGEM', x.message) }
      const id = sha(i.jpeg); S.imgNova.run(id, estado.config.lojaId, i.jpeg, i.w, i.h, new Date().toISOString(), u.id); return { imagem: id, largura: i.w, altura: i.h }
    },
    'POST /api/sair'(req) { S.sai.run(sha(quem(req).t), Date.now()); return {} },
    'POST /api/consultar'(req, b) {
      const u = quem(req); let args = b.args ?? {}
      if (b.nome === 'pdv' && exigir) { exigeAparelho(req); args = { terminal: req.ap.nome } }
      if (b.nome === 'vendas' && !gerente(u) && !(args.sessaoId && estado.sessoes[args.sessaoId] && !estado.sessoes[args.sessaoId].fechamento && (!exigir || estado.sessoes[args.sessaoId].terminal === req.ap.nome))) throw new Erro('SEM_PERMISSAO', 'Só as vendas do seu caixa aberto.')
      if (!gerente(u)) { if (!LEITURA_OPERADOR.has(b.nome)) throw new Erro('SEM_PERMISSAO', 'Área do gerente.'); if (b.nome === 'vendas') args = { ...args, limite: 20 } }
      return consultar(estado, b.nome, args)
    },
    'POST /api/comandar'(req, b) {
      const u = quem(req), c = b?.cmd ?? {}, doCaixa = DO_CAIXA.has(c.tipo)
      if (doCaixa) exigeAparelho(req)
      if (sinc.ligado() && !DA_LOJA.has(c.tipo)) throw new Erro('NO_ONLINE', 'Faça isso na gestão online. Aqui ficam o caixa e o que a loja precisa sem internet.')
      if (c.tipo === 'sincronia.recusada') throw new Erro('COMANDO', 'Operação interna.')
      if (c.tipo === 'usuario.salvar') throw new Erro('COMANDO', 'Use o cadastro de equipe.')
      const agora = Date.now(), t = Date.parse(c.em), em = doCaixa && t <= agora + 120e3 ? c.em : new Date(agora).toISOString()
      const por = doCaixa && c.por && estado.usuarios[c.por] ? c.por : u.id
      let autorizadoPor, aut
      if (b.autorizacao && !estado.comandos[c.id]) {
        aut = S.aut.get(b.autorizacao)
        if (!aut || aut.usada_em || aut.acao !== c.tipo || Math.abs(Date.parse(em) - Date.parse(aut.em)) > (c.tipo === 'venda.registrar' ? 120 : 15) * 60e3) throw new Erro('AUTORIZACAO', 'A autorização venceu. Peça de novo ao gerente.')
        autorizadoPor = aut.usuario_id
      }
      const dados = c.tipo === 'venda.registrar' ? { ...c.dados, v: 2 } : c.dados, cmd = { id: c.id, tipo: c.tipo, em, por, autorizadoPor, dados }
      if (c.tipo === 'aparencia.publicar' && dados?.imagem && !S.img.get(String(dados.imagem))) throw new Erro('IMAGEM', 'Envie a imagem primeiro.')
      if (c.tipo === 'config.salvar' && dados?.logo && !logoValida(dados.logo)) throw new Erro('IMAGEM', 'A logo não é válida.')
      conferirChegada(estado, cmd, { terminal: exigir && doCaixa ? req.ap.nome : undefined })
      const resposta = processar(cmd, { aparelho: req.ap?.nome, enviadoPor: u.id, aoGravar: () => aut && S.autUsa.run(new Date().toISOString(), aut.id) })
      imprimirSozinho(cmd, req.ap?.nome ?? 'Caixa 1')
      return semEspiar(u, c.tipo, resposta)
    },
    'POST /api/autorizar'(req, b) {
      const u = quem(req)
      if (b.proprio) { // reautenticação: a própria pessoa confirma com o PIN dela
        if (!['caixa.abrir', 'caixa.fechar'].includes(b.acao)) throw new Erro('SEM_PERMISSAO', 'Esta ação precisa do gerente.')
        conferir(req, u.codigo, b.pin); const id = randomUUID(); S.autNova.run(id, u.id, b.acao, new Date().toISOString()); return { autorizacao: id, nome: u.nome }
      }
      const g = conferir(req, b.codigo, b.pin); if (!gerente(g)) throw new Erro('SEM_PERMISSAO', 'Só gerente ou administrador autoriza.')
      const id = randomUUID(); S.autNova.run(id, g.id, String(b.acao), new Date().toISOString()); anotar(req, 'autorizacao', g.id, `${b.acao} para ${u.nome}${b.motivo ? ': ' + String(b.motivo).slice(0, 220) : ''}`); return { autorizacao: id, nome: g.nome }
    },
    'POST /api/equipe'(req, b) {
      if (sinc.ligado()) throw new Erro('NO_ONLINE', 'Faça isso na gestão online.')
      const u = quem(req), d = { ...b.dados, id: b.dados?.id || randomUUID() }, novo = !estado.usuarios[d.id]
      if (novo || b.pin) validaPin(b.pin)
      const r = processar({ id: b.id ?? randomUUID(), tipo: 'usuario.salvar', em: new Date().toISOString(), por: u.id, dados: d }, { aoGravar: () => b.pin && gravarPin(d.id, b.pin) })
      anotar(req, novo ? 'pessoa_criada' : 'permissao_mudou', u.id, `${d.nome} · ${d.papel} · ${d.ativo === false ? 'sem acesso' : 'ativo'}${b.pin && !novo ? ' · PIN trocado' : ''}`)
      if (!novo && d.papel !== 'admin') S.mfaTira.run(d.id)
      if (!novo) S.saiTodos.run(d.id === u.id ? '' : d.id)
      return r.resultado
    },
    'GET /api/copia'(req) { if (doComputador(req).papel === 'operador') throw new Erro('SEM_PERMISSAO', 'Só o administrador baixa a cópia.'); anotar(req, 'copia_baixada', quem(req).id); return { arquivo: copiar(path.join(os.tmpdir(), `bommix-${randomUUID()}.db`)) } },
  }
  function copiar(destino) { fs.mkdirSync(path.dirname(destino), { recursive: true }); fs.rmSync(destino, { force: true }); db.prepare('VACUUM INTO ?').run(destino); return destino }
  function copiaAutomatica() {
    for (const pasta of copias ?? []) try {
      copiar(path.join(pasta, `bommix-${new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 13).replace('T', '-')}h.db`))
      const velhas = fs.readdirSync(pasta).filter((f) => /^bommix-[\d-]+h\.db$/.test(f)).sort().slice(0, -72); for (const f of velhas) fs.rmSync(path.join(pasta, f))
    } catch (x) { console.error('Cópia de segurança falhou em', pasta, '-', x.message) }
  }
  if (copias) { copiaAutomatica(); setInterval(copiaAutomatica, 3600e3).unref() }

  const STATUS = { SESSAO: 401, LOGIN: 401, BLOQUEADO: 429, SEM_PERMISSAO: 403, APARELHO: 403, OUTRO_CAIXA: 403, PRECO_NAO_AUTORIZADO: 403, TETO: 403 }
  const servidor = (tls ? https.createServer.bind(https, tls) : http.createServer)(async (req, res) => {
    if (tls) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    const host = (req.headers.host ?? '').replace(/:\d+$/, '')
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    const json = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)) }
    try {
      if (!/^(localhost|\[::1\]|\d+\.\d+\.\d+\.\d+)$/.test(host) && !(host === externo() && (tls || req.headers['x-forwarded-proto'] === 'https'))) return json(421, { erro: 'Endereço não permitido.' })
      const url = new URL(req.url, 'http://x')
      if (url.pathname.startsWith('/api/')) {
        const f = api[`${req.method} ${url.pathname}`]; if (!f) return json(404, { erro: 'Não encontrado.' })
        const origem = req.headers.origin; if (origem && origem !== `${tls || deFora(req) ? 'https' : 'http'}://${req.headers.host}`) return json(403, { erro: 'Origem não permitida.' })
        req.ap = aparelho(req)
        if (req.ap?.situacao === 'bloqueado' && !['/api/situacao', '/api/entrar', '/api/mfa', '/api/aparelho'].includes(url.pathname)) return json(403, { erro: 'Este aparelho foi bloqueado.', codigo: 'APARELHO' })
        if (req.ap) S.apVisto.run(new Date().toISOString(), req.ap.id)
        let corpo = {}
        if (req.method === 'POST') { const ps = []; let n = 0; for await (const p of req) { n += p.length; if (n > 6e6) return json(413, { erro: 'Envio grande demais.' }); ps.push(p) } try { corpo = JSON.parse(Buffer.concat(ps).toString() || '{}') } catch { return json(400, { erro: 'Envio inválido.' }) } }
        const r = await f(req, corpo)
        if (r?.arquivo) { res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="bommix-${diaDe(Date.now())}.db"` }); return fs.createReadStream(r.arquivo).pipe(res).on('close', () => fs.rm(r.arquivo, () => {})) }
        if (demonstracao && req.headers['x-simular-queda']) return req.socket.destroy() // gravou, mas a resposta se perde
        return json(200, r)
      }
      const im = /^\/imagem\/([a-f0-9]{64})\.jpg$/.exec(url.pathname); if (im && req.method === 'GET') { const x = S.img.get(im[1]); if (!x) return json(404, { erro: 'Não encontrado.' }); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' }); return res.end(Buffer.from(x.jpeg)) }
      if (req.method !== 'GET') return json(405, { erro: 'Método não permitido.' })
      const arq = path.normalize(path.join(PUBLICO, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)))
      if (!arq.startsWith(PUBLICO + path.sep) || !fs.existsSync(arq) || !fs.statSync(arq).isFile()) return json(404, { erro: 'Não encontrado.' })
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }); fs.createReadStream(arq).pipe(res)
    } catch (x) {
      if (x instanceof Erro && ['SEM_PERMISSAO', 'PRECO_NAO_AUTORIZADO', 'OUTRO_CAIXA', 'APARELHO', 'AUTORIZACAO', 'TETO', 'DIVERGENCIA'].includes(x.codigo)) { let u; try { u = quem(req).id } catch { /* sem acesso */ } anotar(req, 'recusado', u, `${x.codigo} em ${String(req.url).slice(0, 40)}: ${x.message}`) }
      if (x instanceof Erro) return json(STATUS[x.codigo] ?? 422, { erro: x.message, codigo: x.codigo })
      if (x instanceof TypeError && req.method === 'POST' && !res.headersSent) { console.error('Envio inválido:', x.message); return json(400, { erro: 'Envio inválido.', codigo: 'COMANDO' }) }
      console.error(x); if (!res.headersSent) json(500, { erro: 'Falha interna. Nada foi gravado.' })
    }
  })
  function recuperar(codigo) { const u = Object.values(estado.usuarios).find((x) => x.codigo === codigo && x.ativo); if (!u) return null; const pin = String(100000 + (randomBytes(4).readUInt32BE() % 900000)); gravarPin(u.id, pin); S.mfaTira.run(u.id); S.saiTodos.run(u.id); anotar(null, 'recuperacao_no_computador', u.id, 'PIN provisório criado'); return { nome: u.nome, pin } }
  sinc.comecar()
  return { servidor, db, impressao, sinc, recuperar, processar, gravarPin, copiar, estado: () => estado, fechar: () => new Promise((r) => { impressao.parar(); sinc.parar(); servidor.closeAllConnections(); servidor.close(() => { db.close(); r() }) }) }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (a) => process.argv.includes(a), demo = arg('--demonstracao'), rede = arg('--rede'), porta = Number(process.env.PORTA ?? 3737), dados = process.env.BOMMIX_DADOS ?? path.join(AQUI, 'dados')
  const arquivo = path.join(dados, demo ? 'demonstracao.db' : 'bommix.db')
  if (demo) for (const x of ['', '-wal', '-shm']) fs.rmSync(arquivo + x, { force: true }) // demonstração recomeça limpa
  const depois = (a) => { const i = process.argv.indexOf(a); return i > 0 ? process.argv[i + 1] : null }
  if (depois('--conferir-copia')) { // restaura numa pasta à parte: o banco da loja não é tocado
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'bommix-copia-')), alvo = path.join(pasta, 'copia.db')
    try { const orig = depois('--conferir-copia'); fs.copyFileSync(orig, alvo); if (fs.existsSync(orig + '-wal')) fs.copyFileSync(orig + '-wal', alvo + '-wal'); const t = criarServidor({ arquivo: alvo }), e = t.estado(), i = t.db.prepare('PRAGMA integrity_check').get().integrity_check, u = t.db.prepare('SELECT max(recebido_em) m FROM eventos').get().m; t.db.close(); if (!Object.keys(e.usuarios).length) throw new Error('o arquivo está vazio.'); console.log(`Cópia ${i === 'ok' ? 'íntegra' : 'COM DEFEITO: ' + i}. ${Object.keys(e.produtos).length} produtos, ${Object.keys(e.vendas).length} vendas, último registro em ${u ? new Date(u).toLocaleString('pt-BR') : 'nenhum'}.`) } catch (x) { console.error('A cópia NÃO restaura:', x.message); process.exitCode = 1 } finally { fs.rmSync(pasta, { recursive: true, force: true }) }
    process.exit()
  }
  if (process.argv.includes('--recuperar')) { const t = criarServidor({ arquivo }), r = t.recuperar(depois('--recuperar')); console.log(r ? `PIN provisório de ${r.nome}: ${r.pin}\nEntre e troque em Cadastros > Equipe. A segunda etapa será cadastrada de novo.` : 'Código não encontrado.'); process.exit() }
  if (depois('--importar')) { // traz os lançamentos da versão do celular para um banco vazio
    const t = criarServidor({ arquivo }), l = JSON.parse(fs.readFileSync(depois('--importar'), 'utf8')).eventos
    if (Object.keys(t.estado().usuarios).length) { console.error('O banco já tem dados. A importação só vale para banco vazio.'); process.exit(1) }
    for (const c of l) t.processar(c); console.log(`${l.length} lançamentos importados. Agora crie o PIN de cada pessoa com --recuperar CÓDIGO.`); process.exit()
  }
  const cert = path.join(dados, 'certificado'), tls = !demo && fs.existsSync(path.join(cert, 'chave.pem')) && fs.existsSync(path.join(cert, 'cert.pem')) ? { key: fs.readFileSync(path.join(cert, 'chave.pem')), cert: fs.readFileSync(path.join(cert, 'cert.pem')) } : null, H = tls ? 'https' : 'http'
  const s = criarServidor({ arquivo, demonstracao: demo, tls, enderecoEm: demo ? null : path.join(dados, 'endereco.txt'), copias: demo ? null : [path.join(dados, 'copias'), process.env.COPIA_EXTRA].filter(Boolean) })
  if (demo) { const { semear } = await import('./ferramentas/semente.js'); s.db.exec('PRAGMA synchronous=OFF'); for (const c of semear().cmds) s.processar(c); s.db.exec('PRAGMA synchronous=FULL'); for (const u of Object.keys(s.estado().usuarios)) s.gravarPin(u, '123456') }
  s.servidor.on('error', (x) => { console.error(x.code === 'EADDRINUSE' ? `A porta ${porta} já está em uso: o sistema já deve estar aberto.` : x.message); process.exit(1) })
  s.servidor.listen(porta, rede ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`\n  Mega Hortifruti ${demo ? '· DEMONSTRAÇÃO (dados fictícios)' : ''}\n\n  Caixa:   ${H}://localhost:${porta}`)
    if (rede) for (const i of Object.values(os.networkInterfaces()).flat()) if (i.family === 'IPv4' && !i.internal) console.log(`  Celular: ${H}://${i.address}:${porta}  (mesmo Wi-Fi)`)
    if (demo) console.log('\n  Entrar:  001 administração · 002 gerente · 003 operador · PIN 123456')
    console.log('\n  Deixe esta janela aberta enquanto a loja usa o sistema.\n')
  })
}
