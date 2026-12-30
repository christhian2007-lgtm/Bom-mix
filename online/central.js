// Bom Mix · servidor online. Mesmas regras do computador da loja, com os dados no Postgres.
// Roda na função "api" do Supabase e também nos testes: só depende de rpc(nome, argumentos).
import { randomBytes, randomUUID, randomInt, scryptSync, timingSafeEqual } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { novoEstado, executar, conferirChegada, Erro, DA_LOJA } from '../public/nucleo/motor.js'
import { consultar } from '../public/nucleo/consultas.js'
import { logoValida } from '../public/nucleo/documentos.js'
import { sha, novaChave, conferirTotp, novosReservas, limparJpeg } from '../seguranca.js'

const DO_CAIXA = new Set(['caixa.abrir', 'caixa.movimentar', 'caixa.retirado', 'caixa.fechar', 'venda.registrar'])
const LEITURA_OPERADOR = new Set(['pdv', 'vendas', 'banca'])
const STATUS = { SESSAO: 401, LOGIN: 401, VINCULO: 401, BLOQUEADO: 429, SEM_PERMISSAO: 403, APARELHO: 403, OUTRO_CAIXA: 403, PRECO_NAO_AUTORIZADO: 403, TETO: 403 }
const REGISTRA = new Set(['SEM_PERMISSAO', 'PRECO_NAO_AUTORIZADO', 'OUTRO_CAIXA', 'APARELHO', 'AUTORIZACAO', 'TETO', 'DIVERGENCIA'])
const LIVRES = new Set(['GET situacao', 'POST entrar', 'POST mfa', 'POST aparelho'])
export const PRIMEIRO_ONLINE = 10 // 1 a 9 são dos computadores da loja; 10 em diante, de quem vende pelo link

export function criarCentral({ rpc }) {
  let estado = novoEstado(), seq = 0, vez = Promise.resolve(), temPin = false
  const bd = (op, d = {}) => rpc('bm_acesso', { op, d })
  const linha = (l) => ({ id: l.id, tipo: l.tipo, em: new Date(l.em).toISOString(), recebidoEm: new Date(l.recebido_em).toISOString(), por: l.por, autorizadoPor: l.autorizado_por ?? undefined, dados: l.dados, sinc: l.sinc === true })
  async function atualizar() { for (;;) { const ls = await rpc('bm_eventos', { p_desde: seq, p_limite: 2000 }); for (const l of ls) if (l.seq === seq + 1) { executar(estado, linha(l)); seq = l.seq } if (ls.length < 2000) return } }
  const recomecar = () => { estado = novoEstado(); seq = 0; return atualizar() }
  const umPorVez = (f) => (vez = vez.then(f, f))
  const paraBanco = (c, x = {}) => ({ id: c.id, tipo: c.tipo, em: new Date(c.em).toISOString(), recebido_em: c.recebidoEm, por: c.por, autorizado_por: c.autorizadoPor ?? null, sinc: !!c.sinc, dados: c.dados ?? {}, ...x })

  /** executa na memória e só responde depois de gravado; se outro gravou antes, refaz com os dados novos */
  const processar = (cmd, { antes, pin, autorizacao, enviadoPor, aparelho } = {}) => umPorVez(async () => {
    for (let t = 0; t < 6; t++) {
      await atualizar(); const c = cmd && { ...cmd, recebidoEm: new Date().toISOString() }; let r
      if (c) { antes?.(c); try { r = executar(estado, c) } catch (x) { if (!(x instanceof Erro)) await recomecar(); throw x } if (r.repetido) return r }
      let g; try { g = await rpc('bm_gravar', { p: { esperada: seq, eventos: c ? [paraBanco(c, { enviado_por: enviadoPor ?? c.por, aparelho: aparelho ?? null })] : [], pin, usa_autorizacao: autorizacao ?? null } }) } catch (x) { await recomecar(); throw x }
      if (g.ok) { seq = g.seq; return r }
      await recomecar(); if (g.autorizacao_usada) throw new Erro('AUTORIZACAO', 'Esta autorização já foi usada. Peça de novo ao gerente.')
    }
    throw new Erro('OCUPADO', 'Muita gente gravando ao mesmo tempo. Tente de novo.')
  })
  const comPin = (u, pin) => { const sal = randomBytes(16).toString('hex'); return { usuario: u, sal, hash: scryptSync(pin, sal, 32).toString('hex') } }
  const validaPin = (pin) => { if (!/^\d{6}$/.test(pin ?? '')) throw new Erro('PIN', 'O PIN deve ter 6 números.'); if (/^(\d)\1+$/.test(pin) || '01234567890'.includes(pin) || '9876543210'.includes(pin)) throw new Erro('PIN', 'Escolha um PIN menos óbvio.') }
  const nomeDe = (id) => estado.usuarios[id]?.nome ?? id ?? null, gerente = (u) => u.papel !== 'operador'
  const anotar = (q, tipo, u, detalhe = '') => bd('anotar', { tipo, u: u ?? null, aparelho: q.ap?.nome ?? q.pc?.nome ?? null, ip: q.ip ?? null, detalhe: String(detalhe) })
  const segura = async (q) => { if (q.ip && (await bd('erros_ip', { ip: q.ip })) >= 20) throw new Erro('BLOQUEADO', 'Muitas tentativas. Aguarde 10 minutos.') }

  async function conferir(q, codigo, pin) {
    await segura(q); const cd = String(codigo ?? '').trim().toLowerCase(), u = Object.values(estado.usuarios).find((x) => x.ativo && (x.codigo === cd || (x.email && x.email === cd))), c = u && (await bd('cred', { u: u.id })), agora = Date.now(), ate = c?.bloqueado_ate ? Date.parse(c.bloqueado_ate) : 0
    if (ate > agora) { await anotar(q, 'acesso_bloqueado', u.id); throw new Erro('BLOQUEADO', `Muitas tentativas. Aguarde ${Math.ceil((ate - agora) / 1000)} segundos.`) }
    const h = scryptSync(String(pin ?? ''), c?.sal ?? 'x', 32), certo = c && timingSafeEqual(h, Buffer.from(c.hash, 'hex'))
    if (!certo) { if (c) await bd('falha', { u: u.id }); await anotar(q, 'pin_errado', null, 'código ' + cd.replace(/\D/g, '').slice(0, 3)); throw new Erro('LOGIN', 'Código ou PIN incorreto.') }
    await bd('acertou', { u: u.id }); return u
  }
  const eu = (u) => ({ id: u.id, nome: u.nome, papel: u.papel, codigo: u.codigo })
  const exigeAparelho = (q) => { if (q.ap?.situacao !== 'autorizado') throw new Erro('APARELHO', 'Este aparelho não está autorizado como caixa.') }
  async function abrirAcesso(q, u) { if (u.papel === 'operador') exigeAparelho(q); const t = randomBytes(32).toString('base64url'); await bd('abrir', { token: sha(t), u: u.id }); await anotar(q, 'entrou', u.id); return { token: t, eu: eu(u), terminal: q.ap?.situacao === 'autorizado' ? q.ap.nome : null } }
  /** administrador precisa da segunda etapa; no aparelho que ele marcou como confiável, só a cada 30 dias */
  async function primeiraEtapa(q, u) {
    if (u.papel !== 'admin') return abrirAcesso(q, u)
    const m = await bd('mfa', { u: u.id }); if (m?.ativo && q.apId && (await bd('confiavel', { aparelho: q.apId, u: u.id }))) return abrirAcesso(q, u)
    const id = randomBytes(24).toString('base64url'); await bd('desafio', { id: sha(id), u: u.id }); if (m?.ativo) return { mfa: 'codigo', desafio: id, confiar: true }
    const chave = novaChave(); await bd('mfa_nova', { u: u.id, chave }); return { mfa: 'cadastrar', desafio: id, confiar: true, chave, link: `otpauth://totp/Bom%20Mix:${encodeURIComponent(u.codigo)}?secret=${chave}&issuer=Bom%20Mix` }
  }
  const quem = (q) => { const u = q.acesso && estado.usuarios[q.acesso.usuario_id]; if (!u?.ativo) throw new Erro('SESSAO', 'Entre novamente.'); if (u.papel === 'operador') exigeAparelho(q); return u }
  const soAdmin = (q) => { const u = quem(q); if (u.papel !== 'admin') throw new Erro('SEM_PERMISSAO', 'Área do administrador.'); return u }
  const semEspiar = (u, tipo, r) => (tipo === 'caixa.fechar' && !gerente(u) && estado.config.fechamentoCego && r.resultado ? { ...r, resultado: { em: r.resultado.em, contado: r.resultado.contado, cego: true } } : r)
  const usaCodigo = async (q, tipo, codigo) => { await segura(q); const por = await bd('codigo_usa', { tipo, hash: sha(tipo + ':' + String(codigo ?? '').replace(/\D/g, '')) }); if (!por) { await anotar(q, 'codigo_errado', null, tipo); throw new Erro('CODIGO', 'Código errado ou vencido. Peça um novo.') } return por }
  const naLoja = () => { throw new Erro('IMPRESSORA', 'A impressão sai no computador da loja. Abra lá o Bom Mix - Caixa.') }

  const api = {
    'GET situacao': async () => { temPin ||= !!(await bd('creds')); return { ok: true, online: true, instalar: !temPin, loja: estado.config.loja } },
    async 'POST instalar'(q, b) {
      if (await bd('creds')) throw new Erro('INSTALADO', 'O sistema já foi configurado.')
      validaPin(b.pin); await usaCodigo(q, 'ativacao', b.ativacao)
      const ja = Object.values(estado.usuarios).filter((u) => u.papel === 'admin' && u.ativo), u = ja.find((x) => x.codigo === b.codigo) ?? ja[0], id = u?.id ?? randomUUID()
      await processar(u ? null : { id: randomUUID(), tipo: 'usuario.salvar', em: new Date().toISOString(), por: id, dados: { id, codigo: b.codigo, nome: b.nome, email: b.email, papel: 'admin' } }, { pin: comPin(id, b.pin) })
      return primeiraEtapa(q, estado.usuarios[id])
    },
    'POST entrar': async (q, b) => primeiraEtapa(q, await conferir(q, b.codigo, b.pin)),
    async 'POST mfa'(q, b) {
      const d = sha(String(b.desafio ?? '')), uid = await bd('desafio_usa', { id: d }), u = uid && estado.usuarios[uid]; if (!u?.ativo) throw new Erro('LOGIN', 'A verificação venceu. Entre de novo.')
      const m = await bd('mfa', { u: u.id }), c = String(b.codigo ?? '').trim().toUpperCase(); let reservas = m.reservas, passo = conferirTotp(m.chave, c, m.ultimo), reserva = false, novas
      if (!passo && m.ativo && reservas.includes(sha(c))) { reservas = reservas.filter((x) => x !== sha(c)); passo = m.ultimo; reserva = true }
      else if (!passo) { await anotar(q, 'segunda_etapa_errada', u.id); throw new Erro('MFA', 'Código incorreto. Confira a hora do celular.') }
      if (!m.ativo) { novas = novosReservas(); reservas = novas.map(sha) }
      if (!(await bd('mfa_usa', { u: u.id, passo, reservas, reserva }))) throw new Erro('MFA', 'Este código já foi usado. Espere o próximo.')
      await bd('desafio_fim', { id: d }); if (reserva) await anotar(q, 'codigo_reserva_usado', u.id, `restam ${reservas.length}`); if (novas) await anotar(q, 'segunda_etapa_ativada', u.id)
      if (b.confiar && q.apId) { await bd('confiar', { aparelho: q.apId, u: u.id }); await anotar(q, 'aparelho_confiavel', u.id, '30 dias') }
      return { ...(await abrirAcesso(q, u)), reservas: novas }
    },
    async 'POST aparelho'(q, b) {
      const u = quem(q); if (!gerente(u)) throw new Erro('SEM_PERMISSAO', 'Só gerente autoriza aparelho.'); const n = Number(b.numero)
      if (!(Number.isInteger(n) && n >= PRIMEIRO_ONLINE && n <= 99)) throw new Erro('VALOR_INVALIDO', `Pelo link, use um número de caixa de ${PRIMEIRO_ONLINE} a 99. De 1 a 9 são os computadores da loja.`)
      if (q.ap?.situacao === 'bloqueado' && u.papel !== 'admin') throw new Erro('SEM_PERMISSAO', 'Este aparelho foi bloqueado. Só o administrador libera.'); if (!q.apId) throw new Erro('APARELHO', 'Este navegador não guarda a identificação do aparelho.')
      const nome = 'Caixa ' + n; if (!(await bd('ap_novo', { id: q.apId, nome, por: u.id }))) throw new Erro('APARELHO_REPETIDO', `Já existe um ${nome}. Bloqueie o antigo ou use outro número.`); await anotar(q, 'aparelho_autorizado', u.id, nome); return { terminal: nome }
    },
    async 'GET seguranca'(q) {
      soAdmin(q); const [aps, acs, tr, pcs] = await Promise.all([bd('aps'), bd('acessos'), bd('trilha'), bd('pcs')])
      return { online: true, https: true, mfa: true, aparelhos: (aps ?? []).map((a) => ({ id: a.id, nome: a.nome, situacao: a.situacao, visto: a.visto, este: a.id === q.apId })), acessos: (acs ?? []).map((x) => ({ id: x.u, nome: nomeDe(x.u), n: x.n })), trilha: (tr ?? []).map((t) => ({ ...t, usuario: nomeDe(t.usuario) })), computadores: (pcs ?? []).map((p) => ({ id: p.id, nome: p.nome, ativo: p.ativo, visto: p.visto, faltam: Math.max(0, seq - p.seq) })) }
    },
    async 'POST bloquear'(q, b) { const u = soAdmin(q), n = await bd('ap_bloqueia', { id: String(b.id) }); if (!n) throw new Erro('APARELHO', 'Aparelho não encontrado.'); await anotar(q, 'aparelho_bloqueado', u.id, n); return {} },
    async 'POST encerrar'(q, b) { const u = soAdmin(q); await bd('sair_todos', { u: String(b.usuarioId) }); await anotar(q, 'acessos_encerrados', u.id, nomeDe(b.usuarioId)); return {} },
    async 'POST computador'(q, b) { // ligar ou desligar o computador da loja
      const u = soAdmin(q); if (b.desligar) { const n = await bd('pc_desliga', { id: String(b.desligar) }); await anotar(q, 'computador_desligado', u.id, n); return {} }
      const codigo = String(randomInt(10000000, 100000000)); await bd('codigo_novo', { tipo: 'computador', hash: sha('computador:' + codigo), minutos: 15, por: u.id }); await anotar(q, 'codigo_computador', u.id); return { codigo, minutos: 15 }
    },
    async 'POST vincular'(q, b) { const por = await usaCodigo(q, 'computador', b.codigo), t = randomBytes(32).toString('base64url'), nome = String(b.nome ?? 'Computador da loja').slice(0, 60); await bd('pc_novo', { id: sha(t), nome, por }); await anotar(q, 'computador_ligado', por, nome); return { token: t, loja: estado.config.loja } },
    /** o computador da loja manda o que fez e recebe o que mudou. Reenviar não duplica; o que não entra vira aviso. */
    async 'POST sincronizar'(q, b) {
      if (!q.pc) throw new Erro('VINCULO', 'Este computador foi desligado do online. Ligue de novo com um código.')
      const evs = Array.isArray(b.eventos) ? b.eventos.slice(0, 300) : [], desde = Number.isSafeInteger(b.desde) && b.desde >= 0 ? b.desde : 0
      const recusados = await umPorVez(async () => {
        const ruins = new Map()
        volta: for (let t = 0; t < 12; t++) {
          await atualizar(); if (!evs.some((v) => !estado.comandos[v.id])) return []
          const novos = [], fora = [], agora = new Date().toISOString()
          const roda = (c) => { const r = executar(estado, c); if (!r.repetido) novos.push(c) }
          for (const v of evs) {
            if (estado.comandos[v.id]) continue
            const t0 = Date.parse(v.em), c = { id: v.id, tipo: v.tipo, em: t0 <= Date.now() + 120e3 ? v.em : agora, por: v.por, autorizadoPor: v.autorizadoPor ?? undefined, dados: v.dados, recebidoEm: agora, sinc: true }
            let erro = ruins.get(v.id) ?? (DA_LOJA.has(v.tipo) ? null : 'Operação não permitida pelo computador da loja.')
            if (!erro) try { roda(c); continue } catch (x) { if (x instanceof Erro) erro = x.message; else { ruins.set(v.id, 'Envio inválido.'); await recomecar(); continue volta } }
            fora.push({ id: String(v.id), erro, evento: c })
            const av = { id: 'rec-' + sha(String(v.id)).slice(0, 30), tipo: 'sincronia.recusada', em: agora, por: estado.usuarios[v.por] ? v.por : Object.keys(estado.usuarios)[0], recebidoEm: agora, sinc: true, dados: { ref: String(v.id), erro, resumo: `${v.tipo} ${v.dados?.numero ?? ''} de ${new Date(t0 || Date.now()).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` } }
            try { roda(av) } catch { /* sem usuário: fica na lista de recusados */ }
          }
          let g; try { g = await rpc('bm_gravar', { p: { esperada: seq, computador: q.pc.nome, eventos: novos.map((c) => paraBanco(c, { aparelho: q.pc.nome })), recusados: fora } }) } catch (x) { await recomecar(); throw x }
          if (g.ok) { seq = g.seq; return fora.map(({ id, erro }) => ({ id, erro })) }
          await recomecar()
        }
        throw new Erro('OCUPADO', 'Tente de novo.')
      })
      const [eventos, creds] = await Promise.all([rpc('bm_eventos', { p_desde: desde, p_limite: 1000 }), bd('creds')]), marca = sha(JSON.stringify(creds ?? []))
      return { recusados, eventos, seq, mais: eventos.length === 1000, marca, ...(b.marca !== marca && { credenciais: creds ?? [] }) }
    },
    async 'POST imagem'(q, b) {
      const u = soAdmin(q); let i; try { i = limparJpeg(Buffer.from(String(b.jpeg ?? ''), 'base64')) } catch (x) { await anotar(q, 'imagem_recusada', u.id, x.message); throw new Erro('IMAGEM', x.message) }
      const id = sha(i.jpeg); await bd('img_nova', { id, jpeg: i.jpeg.toString('base64'), w: i.w, h: i.h, u: u.id }); return { imagem: id, largura: i.w, altura: i.h }
    },
    async 'POST sair'(q) { if (q.token) await bd('sair', { token: q.token }); return {} },
    'POST consultar'(q, b) {
      const u = quem(q); let args = b.args ?? {}
      if (b.nome === 'pdv') { exigeAparelho(q); args = { terminal: q.ap.nome } }
      if (b.nome === 'vendas' && !gerente(u)) { const s = args.sessaoId && estado.sessoes[args.sessaoId]; if (!s || s.fechamento || s.terminal !== q.ap.nome) throw new Erro('SEM_PERMISSAO', 'Só as vendas do seu caixa aberto.'); args = { ...args, limite: 20 } }
      if (!gerente(u) && !LEITURA_OPERADOR.has(b.nome)) throw new Erro('SEM_PERMISSAO', 'Área do gerente.')
      return consultar(estado, b.nome, args)
    },
    async 'POST comandar'(q, b) {
      const u = quem(q), c = b?.cmd ?? {}, doCaixa = DO_CAIXA.has(c.tipo); if (doCaixa) exigeAparelho(q)
      if (['usuario.salvar', 'sincronia.recusada'].includes(c.tipo)) throw new Erro('COMANDO', 'Operação não disponível aqui.')
      const agora = Date.now(), t = Date.parse(c.em), em = doCaixa && t <= agora + 120e3 ? c.em : new Date(agora).toISOString(), por = doCaixa && c.por && estado.usuarios[c.por] ? c.por : u.id
      let aut; if (b.autorizacao && !estado.comandos[c.id]) { aut = await bd('aut', { id: String(b.autorizacao) }); if (!aut || aut.usada_em || aut.acao !== c.tipo || Math.abs(Date.parse(em) - Date.parse(aut.em)) > (c.tipo === 'venda.registrar' ? 120 : 15) * 60e3) throw new Erro('AUTORIZACAO', 'A autorização venceu. Peça de novo ao gerente.') }
      const dados = c.tipo === 'venda.registrar' ? { ...c.dados, v: 2 } : c.dados
      if (c.tipo === 'aparencia.publicar' && dados?.imagem && !(await bd('img', { id: String(dados.imagem) }))) throw new Erro('IMAGEM', 'Envie a imagem primeiro.')
      if (c.tipo === 'config.salvar' && dados?.logo && !logoValida(dados.logo)) throw new Erro('IMAGEM', 'A logo não é válida.')
      return semEspiar(u, c.tipo, await processar({ id: c.id, tipo: c.tipo, em, por, autorizadoPor: aut?.usuario_id, dados }, { antes: (x) => conferirChegada(estado, x, { terminal: doCaixa ? q.ap.nome : undefined }), autorizacao: aut?.id, enviadoPor: u.id, aparelho: q.ap?.nome }))
    },
    async 'POST autorizar'(q, b) {
      const u = quem(q), id = randomUUID()
      if (b.proprio) { if (!['caixa.abrir', 'caixa.fechar'].includes(b.acao)) throw new Erro('SEM_PERMISSAO', 'Esta ação precisa do gerente.'); await conferir(q, u.codigo, b.pin); await bd('aut_nova', { id, u: u.id, acao: b.acao }); return { autorizacao: id, nome: u.nome } }
      const g = await conferir(q, b.codigo, b.pin); if (!gerente(g)) throw new Erro('SEM_PERMISSAO', 'Só gerente ou administrador autoriza.')
      await bd('aut_nova', { id, u: g.id, acao: String(b.acao) }); await anotar(q, 'autorizacao', g.id, `${b.acao} para ${u.nome}${b.motivo ? ': ' + String(b.motivo).slice(0, 220) : ''}`); return { autorizacao: id, nome: g.nome }
    },
    async 'POST equipe'(q, b) {
      const u = soAdmin(q), d = { ...b.dados, id: b.dados?.id || randomUUID() }, novo = !estado.usuarios[d.id]; if (novo || b.pin) validaPin(b.pin)
      const r = await processar({ id: b.id ?? randomUUID(), tipo: 'usuario.salvar', em: new Date().toISOString(), por: u.id, dados: d }, { pin: b.pin ? comPin(d.id, b.pin) : undefined })
      await anotar(q, novo ? 'pessoa_criada' : 'permissao_mudou', u.id, `${d.nome} · ${d.papel} · ${d.ativo === false ? 'sem acesso' : 'ativo'}${b.pin && !novo ? ' · PIN trocado' : ''}`)
      if (!novo && d.papel !== 'admin') await bd('mfa_tira', { u: d.id }); if (!novo && d.id !== u.id) await bd('sair_todos', { u: d.id }); return r.resultado
    },
    'GET impressoras': (q) => { soAdmin(q); return { agente: 'online', impressoras: [] } }, 'POST impressoes': (q) => { quem(q); return { pendentes: [] } }, 'POST imprimir': naLoja, 'POST etiquetas': naLoja,
    async 'GET copia'(q) { const u = soAdmin(q), eventos = []; for (let d = 0; ;) { const l = await rpc('bm_eventos', { p_desde: d, p_limite: 5000 }); if (!l.length) break; eventos.push(...l.map((x) => { const { recebidoEm, ...r } = linha(x); return r })); d = l.at(-1).seq } await anotar(q, 'copia_baixada', u.id); return { versao: 1, em: new Date().toISOString(), eventos } },
  }

  /** pedido = { metodo, rota, corpo, token, aparelho, vinculo, ip } → { status, corpo } ou { status, jpeg } */
  return async function tratar({ metodo, rota, corpo = {}, token, aparelho, vinculo, ip }) {
    const chave = `${metodo} ${rota}`, q = { ip, apId: typeof aparelho === 'string' && aparelho.length >= 32 ? sha(aparelho) : null, token: token ? sha(token) : null }
    try {
      const im = /^imagem\/([a-f0-9]{64})\.jpg$/.exec(rota); if (im && metodo === 'GET') { const j = await bd('img', { id: im[1] }); return j ? { status: 200, jpeg: Buffer.from(j, 'base64') } : { status: 404, corpo: { erro: 'Não encontrado.' } } }
      const f = Object.hasOwn(api, chave) ? api[chave] : null; if (!f) return { status: 404, corpo: { erro: 'Não encontrado.' } }
      if (corpo === null || typeof corpo !== 'object' || Array.isArray(corpo)) return { status: 400, corpo: { erro: 'Envio inválido.' } }
      ;[q.ap, q.acesso, q.pc] = await Promise.all([q.apId && rota !== 'sincronizar' ? bd('ap', { id: q.apId }) : null, q.token ? bd('acesso', { token: q.token }) : null, vinculo && rota === 'sincronizar' ? bd('pc', { id: sha(vinculo), seq: Number(corpo.desde) || 0 }) : null, umPorVez(atualizar)])
      if (q.ap?.situacao === 'bloqueado' && !LIVRES.has(chave)) return { status: 403, corpo: { erro: 'Este aparelho foi bloqueado.', codigo: 'APARELHO' } }
      return { status: 200, corpo: (await f(q, corpo)) ?? {} }
    } catch (x) {
      if (x instanceof Erro) { if (REGISTRA.has(x.codigo)) await anotar(q, 'recusado', q.acesso?.usuario_id, `${x.codigo} em ${rota}: ${x.message}`).catch(() => {}); return { status: STATUS[x.codigo] ?? 422, corpo: { erro: x.message, codigo: x.codigo } } }
      if (x instanceof TypeError && metodo === 'POST') return { status: 400, corpo: { erro: 'Envio inválido.', codigo: 'COMANDO' } }
      console.error('Falha:', x?.message); return { status: 500, corpo: { erro: 'Falha no servidor. Nada foi gravado.' } }
    }
  }
}
