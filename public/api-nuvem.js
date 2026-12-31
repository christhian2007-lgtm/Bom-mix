// Mega Hortifruti · versão que abre no celular pela conta Claude do dono. Mesmo motor; grava num banco privado, em blocos de eventos.
// Um aparelho grava por vez (trava curta). Antes de gravar, cada um lê o que os outros fizeram.
import { novoEstado, executar, conferirChegada, Erro } from './nucleo/motor.js'
import { consultar } from './nucleo/consultas.js'
import { novoId, guardaSegura } from './api.js'
const POR_BLOCO = 120, MAX_BYTES = 150e3
const rede = (m) => Object.assign(new Error(m), { rede: true }), idBloco = (n) => String(n).padStart(6, '0'), espera = (ms) => new Promise((r) => setTimeout(r, ms))
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
async function resumo(pin, sal) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 200000 }, k, 256)) }
export class ApiNuvem {
  constructor() { Object.assign(this, { nuvem: true, demo: false, eu: null, aut: {}, imgs: {}, estado: novoEstado(), n: 1, lidos: 0, epoca: 0, visto: 0, vez: Promise.resolve(), aparelho: guardaSegura.getItem('bommix.aparelho') ?? novoId() }); guardaSegura.setItem('bommix.aparelho', this.aparelho) }
  get terminal() { return 'Caixa 1' }
  async #ler(caminho) { // só vale resposta confirmada pelo banco, nunca cópia antiga do aparelho
    for (let i = 0; i < 6; i++) { let s; try { s = await this.db.doc(caminho).get() } catch (x) { if (x.code === 'revoked' || x.code === 'not_granted') throw rede('Perdi o acesso ao banco. Feche e abra o app.'); await espera(400 * (i + 1)); continue } if (!s.metadata?.fromCache) return s.exists ? structuredClone(s.data()) : null; await espera(300 * (i + 1)) }
    throw rede('Sem contato com o banco agora.')
  }
  #aplicar(evs) { for (const c of evs) { executar(this.estado, c); this.lidos++ } }
  async #sincronizar() {
    const meta = await this.#ler('meta/loja'); const ep = meta?.epoca ?? 0; this.cadastro = meta?.email ?? ''
    if (this.sujo || ep !== this.epoca) { this.estado = novoEstado(); this.n = 1; this.lidos = 0; this.epoca = ep; this.sujo = false; this.bloco = null }
    for (;;) {
      const b = (await this.#ler(`blocos-${this.epoca}/${idBloco(this.n)}`))?.eventos ?? []
      if (b.length > this.lidos) this.#aplicar(b.slice(this.lidos))
      this.bloco = b; const prox = b.length && (await this.#ler(`blocos-${this.epoca}/${idBloco(this.n + 1)}`))
      if (!prox) break; this.n++; this.lidos = 0
    }
    this.visto = Date.now(); guardaSegura.setItem('bommix.visto', String(this.visto)); this.#foto()
  }
  #emFila(f) { const r = this.vez.then(f, f); this.vez = r.catch(() => {}); return r }
  async #comTrava(f) {
    for (let i = 0; i < 8; i++) { let t; try { t = await this.db.doc('trava/escrita').acquire({ holder: this.aparelho, ttlMs: 20000 }) } catch (x) { throw rede(x.code === 'quota_exceeded' ? 'O banco de teste está cheio.' : 'Sem contato com o banco agora.') } if (t.acquired) { await this.#sincronizar(); return f() } await espera(500 + Math.random() * 500) }
    throw rede('Outro aparelho está gravando. Tente de novo.')
  }
  async #gravar(novos) {
    let b = this.bloco ?? []
    if (b.length && (b.length + novos.length > POR_BLOCO || JSON.stringify(b).length + JSON.stringify(novos).length > MAX_BYTES)) { this.n++; this.lidos = 0; b = [] }
    b = [...b, ...novos]
    try { await this.db.doc(`blocos-${this.epoca}/${idBloco(this.n)}`).set({ eventos: b }) } catch (x) { this.sujo = true; throw rede(x.code === 'quota_exceeded' ? 'O banco de teste está cheio.' : 'Não consegui gravar agora.') }
    this.bloco = b; this.lidos = b.length
  }
  /** executa e grava um ou vários comandos de uma vez */
  #executarVarios(itens) {
    return this.#emFila(() => this.#comTrava(async () => {
      const novos = [], rs = []
      try { for (const { cmd, autorizacao } of itens) { const c = { id: cmd.id, tipo: cmd.tipo, em: cmd.em, por: cmd.por ?? this.eu.id, dados: JSON.parse(JSON.stringify(cmd.dados ?? {})), ...(this.aut[autorizacao] && { autorizadoPor: this.aut[autorizacao] }) }; if (!cmd.primeiro) conferirChegada(this.estado, c); const r = executar(this.estado, c); rs.push(r); if (!r.repetido) novos.push(c) } } catch (x) { if (novos.length || !(x instanceof Erro)) this.sujo = true; throw x }
      if (novos.length) await this.#gravar(novos)
      return rs
    }))
  }
  async situacao() {
    this.db ??= await Promise.race([globalThis.claude?.use?.('db') ?? null, espera(30000).then(() => null)])
    if (!this.db) throw new Error('Abra este app entrando na sua conta Claude. Sem ela não dá para gravar.')
    await this.#emFila(() => this.#sincronizar()); return { instalar: !Object.keys(this.estado.usuarios).length, demonstracao: false, email: this.cadastro }
  }
  #validar(pin) { if (!/^\d{6}$/.test(pin ?? '')) throw new Error('O PIN deve ter 6 números.'); if (/^(\d)\1+$/.test(pin) || '01234567890'.includes(pin) || '9876543210'.includes(pin)) throw new Error('Escolha um PIN menos óbvio.') }
  async #guardarPin(uid, pin) { const sal = novoId(); await this.db.doc(`credenciais-${this.epoca}/${uid}`).set({ sal, hash: await resumo(pin, sal), falhas: 0, ate: 0 }) }
  async #pin(quem, pin) {
    const q = String(quem).trim().toLowerCase(), u = Object.values(this.estado.usuarios).find((x) => x.ativo && (x.codigo === q || x.email === q)), cam = u && `credenciais-${this.epoca}/${u.id}`, c = u && (await this.#ler(cam))
    if (c?.ate > Date.now()) throw new Error(`Muitas tentativas. Aguarde ${Math.ceil((c.ate - Date.now()) / 1000)} segundos.`)
    if (!c || (await resumo(String(pin), c.sal)) !== c.hash) { if (c) await this.db.doc(cam).set({ ...c, falhas: c.falhas + 1, ate: c.falhas >= 4 ? Date.now() + 30e3 * 2 ** Math.min(5, c.falhas - 4) : 0 }); throw new Error('E-mail, código ou PIN incorreto.') }
    if (c.falhas) await this.db.doc(cam).set({ ...c, falhas: 0, ate: 0 }); return u
  }
  async instalar({ nome, codigo, email, pin }) {
    this.#validar(pin); const id = 'dono-' + novoId().slice(0, 8)
    if (Object.keys(this.estado.usuarios).length) throw new Error('O app já foi configurado. Recarregue a página.')
    await this.#guardarPin(id, pin)
    await this.#executarVarios([{ cmd: { id: novoId(), tipo: 'usuario.salvar', em: new Date().toISOString(), por: id, primeiro: true, dados: { id, codigo, nome, email, papel: 'admin' } } }]); this.eu = { ...this.estado.usuarios[id] }; return { eu: this.eu }
  }
  async entrar(q, pin) { await this.#emFila(() => this.#sincronizar()); this.eu = { ...(await this.#pin(q, pin)) }; return { eu: this.eu } }
  async sair() { this.eu = null }
  async consultar(n, a) {
    if (Date.now() - this.visto > 5000 || this.sujo) await this.#emFila(() => (Date.now() - this.visto > 5000 || this.sujo ? this.#sincronizar() : 0))
    if (this.eu && !this.estado.usuarios[this.eu.id]?.ativo) { this.eu = null; this.aoPerderSessao?.(); throw Object.assign(new Error('Entre novamente.'), { codigo: 'SESSAO' }) }
    return structuredClone(consultar(this.estado, n, a))
  }
  async enviar(it) { if (!this.eu) throw Object.assign(new Error('Entre novamente.'), { codigo: 'SESSAO' }); return (await this.#executarVarios([it.cmd.tipo === 'venda.registrar' ? { ...it, cmd: { ...it.cmd, dados: { ...it.cmd.dados, v: 2 } } } : it]))[0] }
  async comandar(tipo, dados, autorizacao, id = novoId()) { return (await this.enviar({ cmd: { id, tipo, em: new Date().toISOString(), dados }, autorizacao })).resultado }
  async comandarVarios(lista) { return this.#executarVarios(lista.map(([tipo, dados]) => ({ cmd: { id: novoId(), tipo, em: new Date().toISOString(), dados } }))) }
  async autorizar(q, pin) { const u = await this.#pin(q, pin); if (u.papel === 'operador') throw new Erro('SEM_PERMISSAO', 'Só gerente ou administrador autoriza.'); const id = novoId(); this.aut[id] = u.id; return { autorizacao: id, nome: u.nome } }
  async confirmar(p) { const u = await this.#pin(this.eu.codigo, p), id = novoId(); this.aut[id] = u.id; return { autorizacao: id } }
  async impressoes() { return { pendentes: [] } }
  async impressoras() { return { agente: 'nenhum', impressoras: [] } }
  async salvarEquipe(d, pin) { const id = d.id || 'p-' + novoId().slice(0, 12); if (!d.id || pin) this.#validar(pin); const r = await this.comandar('usuario.salvar', { ...d, id }); if (pin) await this.#guardarPin(id, pin); return r }
  async seguranca() { return { nuvem: true, aparelhos: [], acessos: [], trilha: [] } }
  async imagem(jpeg) { if (jpeg.length > 235e3) throw new Error('Esta foto ficou pesada demais para a versão do celular.'); const id = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(jpeg))); await this.db.doc(`imagens/${id}`).set({ jpeg }); this.imgs[id] = 'data:image/jpeg;base64,' + jpeg; return { imagem: id } }
  async #foto() { const id = this.estado.config.aparencia?.imagem; if (!id || this.imgs[id]) return; try { const d = await this.#ler(`imagens/${id}`); if (/^[A-Za-z0-9+/=]+$/.test(d?.jpeg ?? '')) this.imgs[id] = 'data:image/jpeg;base64,' + d.jpeg } catch { /* fica a arte da marca */ } }
  urlImagem(id) { return this.imgs[id] }
  async copia() {
    await this.#emFila(() => this.#sincronizar()); const evs = []; for (let i = 1; i <= this.n; i++) evs.push(...((await this.#ler(`blocos-${this.epoca}/${idBloco(i)}`))?.eventos ?? []))
    const d = await globalThis.claude.use('downloads'); if (!d) throw new Error('Este aparelho não permite baixar por aqui.'); await d.save({ filename: `bommix-${new Date().toISOString().slice(0, 10)}.json`, data: JSON.stringify({ bommix: 1, eventos: evs }) })
  }
  /** começa do zero: apaga testes, pessoas e PINs */
  async zerar() {
    await this.#emFila(() => this.#comTrava(async () => { const velha = this.epoca, ids = Object.keys(this.estado.usuarios), n = this.n; await this.db.doc('meta/loja').set({ epoca: velha + 1, email: this.cadastro }); for (let i = 1; i <= n; i++) await this.db.doc(`blocos-${velha}/${idBloco(i)}`).delete(); for (const u of ids) await this.db.doc(`credenciais-${velha}/${u}`).delete() })); for (const k of ['fila', 'sessao', 'base', 'rascunho', 'numero']) guardaSegura.removeItem('bommix.' + k)
  }
}
