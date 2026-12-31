// Mega Hortifruti · conversa com o servidor + fila local do caixa
export const novoId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''))
const memoria = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } }
export const guardaSegura = (() => { if (globalThis.BOMMIX_MEMORIA) return memoria(); try { localStorage.setItem('bommix.t', '1'); localStorage.removeItem('bommix.t'); return localStorage } catch { return memoria() } })()
export const guardaJson = (g, k, padrao) => { try { return JSON.parse(g.getItem(k)) ?? padrao } catch { return padrao } }

/** Tudo que o caixa faz entra aqui ANTES de ir ao servidor. Sai só com a confirmação. O id do comando impede duplicar. */
export class Fila {
  constructor({ enviar, guarda = guardaSegura, chave = 'bommix.fila', aoMudar = () => {} }) { Object.assign(this, { enviar, guarda, chave, aoMudar, rede: true, itens: guardaJson(guarda, chave, []) }) }
  #salvar() { this.guarda.setItem(this.chave, JSON.stringify(this.itens)); this.aoMudar(this) }
  por(item) { this.itens.push({ ...item, entrou: new Date().toISOString(), tentativas: 0 }); try { this.#salvar() } catch { this.itens.pop(); throw new Error('Sem espaço para guardar a venda neste computador. Ela NÃO foi registrada.') } }
  get aguardando() { return this.itens.filter((i) => !i.erro) }
  get recusados() { return this.itens.filter((i) => i.erro) }
  tentarDeNovo(id) { const i = this.itens.find((x) => x.cmd.id === id); if (i) { delete i.erro; this.#salvar() } return this.processar() }
  async processar() { return (this.rodando ??= this.#rodar().finally(() => { this.rodando = null })) }
  async #rodar() {
    for (let it; (it = this.itens.find((i) => !i.erro)); ) {
      it.tentativas++
      try { const r = await this.enviar(it); this.rede = true; this.itens = this.itens.filter((x) => x !== it); this.#salvar(); it.aoConfirmar?.(r) }
      catch (x) {
        if (x.rede || x.codigo === 'SESSAO' || x.codigo === 'APARELHO') { this.rede = !x.rede; this.#salvar(); return }
        it.erro = x.message; it.codigo = x.codigo; this.#salvar()
      }
    }
    if (!this.rede) { this.rede = true; this.aoMudar(this) }
  }
}

export class ApiServidor {
  constructor() { this.token = sessionStorage.getItem('bommix.token'); this.eu = guardaJson(sessionStorage, 'bommix.eu', null); this.online = guardaSegura.getItem('bommix.online') === '1'; this.vinculado = null; this.aparelho = guardaSegura.getItem('bommix.aparelho'); if (!this.aparelho) guardaSegura.setItem('bommix.aparelho', (this.aparelho = novoId() + novoId())) }
  get terminal() { return guardaSegura.getItem('bommix.terminal') }
  async pede(rota, corpo, extra = {}) {
    let r
    try { r = await fetch('/api/' + rota, { method: corpo ? 'POST' : 'GET', headers: { 'x-aparelho': this.aparelho, ...(this.token && { authorization: 'Bearer ' + this.token }), ...extra }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(this.online || rota === 'ligar' || rota === 'sincronia' ? 45000 : 8000) }) } catch { throw Object.assign(new Error(this.online ? 'Sem internet. Confira a conexão.' : 'Sem contato com o servidor da loja.'), { rede: true }) }
    const j = await r.json().catch(() => ({}))
    if (r.status >= 500) throw Object.assign(new Error(j.erro ?? 'Falha no servidor.'), { rede: true })
    if (!r.ok) { if (j.codigo === 'SESSAO') { this.esquecer(); this.aoPerderSessao?.() } throw Object.assign(new Error(j.erro ?? 'Não foi possível concluir.'), { codigo: j.codigo }) }
    if (rota === 'comandar' || rota === 'consultar') guardaSegura.setItem('bommix.visto', String(Date.now()))
    return j
  }
  esquecer() { this.token = this.eu = null; sessionStorage.removeItem('bommix.token'); sessionStorage.removeItem('bommix.eu') }
  #entrou(r) { if (r.mfa) return r; const { token, eu, terminal } = r; if (terminal) guardaSegura.setItem('bommix.terminal', terminal); else guardaSegura.removeItem('bommix.terminal'); this.token = token; this.eu = eu; sessionStorage.setItem('bommix.token', token); sessionStorage.setItem('bommix.eu', JSON.stringify(eu)); return r }
  async mfa(desafio, codigo, confiar) { return this.#entrou(await this.pede('mfa', { desafio, codigo, confiar })) }
  async autorizarAparelho(numero) { const r = await this.pede('aparelho', { numero }); guardaSegura.setItem('bommix.terminal', r.terminal); return r }
  seguranca() { return this.pede('seguranca') }
  bloquear(id) { return this.pede('bloquear', { id }) }
  encerrar(usuarioId) { return this.pede('encerrar', { usuarioId }) }
  imagem(jpeg) { return this.pede('imagem', { jpeg }) }
  urlImagem(id) { return `/imagem/${id}.jpg` }
  async situacao() { const s = await this.pede('situacao'); this.online = !!s.online; this.vinculado = s.vinculado ?? null; guardaSegura.setItem('bommix.online', this.online ? '1' : '0'); return s }
  ligar(endereco, codigo) { return this.pede('ligar', { endereco, codigo }) }
  computador(d = {}) { return this.pede('computador', d) }
  async sincronia(agora) { return (this.vinculado = await this.pede('sincronia', { agora: !!agora })) }
  async instalar(d) { return this.#entrou(await this.pede('instalar', d)) }
  async entrar(codigo, pin) { return this.#entrou(await this.pede('entrar', { codigo, pin })) }
  async sair() { try { await this.pede('sair', {}) } catch { /* sai mesmo sem rede */ } this.esquecer() }
  consultar(nome, args) { return this.pede('consultar', { nome, args }) }
  enviar(it) { const q = this.queda; this.queda = false; return this.pede('comandar', { cmd: it.cmd, autorizacao: it.autorizacao }, q ? { 'x-simular-queda': '1' } : {}) }
  async comandar(tipo, dados, autorizacao, id = novoId()) { return (await this.enviar({ cmd: { id, tipo, em: new Date().toISOString(), por: this.eu?.id, dados }, autorizacao })).resultado }
  confirmar(pin, acao) { return this.pede('autorizar', { proprio: true, pin, acao }) }
  imprimir(tipo, ref) { return this.pede('imprimir', { tipo, ref }) }
  etiquetas(zpl) { return this.pede('etiquetas', { zpl }) }
  impressoes(x = {}) { return this.pede('impressoes', x) }
  impressoras() { return this.pede('impressoras') }
  autorizar(codigo, pin, acao, motivo) { return this.pede('autorizar', { codigo, pin, acao, motivo }) }
  salvarEquipe(dados, pin) { return this.pede('equipe', { dados, pin }) }
  async copia() { const r = await fetch('/api/copia', { headers: { 'x-aparelho': this.aparelho, authorization: 'Bearer ' + this.token } }); if (!r.ok) throw new Error('Não foi possível gerar a cópia.'); return r.blob() }
}
