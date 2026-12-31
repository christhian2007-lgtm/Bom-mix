// Mega Hortifruti · demonstração que roda inteira no navegador, com o mesmo motor. Some ao recarregar.
import { executar, conferirChegada, Erro } from './nucleo/motor.js'
import { consultar } from './nucleo/consultas.js'
import { novoId } from './api.js'
export class ApiLocal {
  constructor(estado) { Object.assign(this, { estado, demo: true, eu: null, semRede: false, queda: false, aut: {} }) }
  #rede() { if (this.semRede) throw Object.assign(new Error('Rede desligada (simulação).'), { rede: true }) }
  async situacao() { return { instalar: false, demonstracao: true } }
  #pin(codigo, pin) { const u = Object.values(this.estado.usuarios).find((x) => x.codigo === codigo && x.ativo); if (!u || (this.pins?.[u.id] ?? '123456') !== pin) throw new Error('Código ou PIN incorreto.'); return u }
  async entrar(c, p) { return (this.eu = { ...this.#pin(c, p) }) }
  async sair() { this.eu = null }
  async consultar(n, a) { this.#rede(); return structuredClone(consultar(this.estado, n, a)) }
  async enviar({ cmd, autorizacao }) {
    this.#rede(); const k = { ...structuredClone(cmd), por: this.eu.id, autorizadoPor: this.aut[autorizacao] }; conferirChegada(this.estado, k); const r = executar(this.estado, k)
    if (this.queda) { this.queda = false; throw Object.assign(new Error('Resposta perdida (simulação).'), { rede: true }) }
    return r
  }
  async comandar(tipo, dados, autorizacao, id = novoId()) { return (await this.enviar({ cmd: { id, tipo, em: new Date().toISOString(), dados }, autorizacao })).resultado }
  async autorizar(c, p) { this.#rede(); const u = this.#pin(c, p); if (u.papel === 'operador') throw new Erro('SEM_PERMISSAO', 'Só gerente ou administrador autoriza.'); const id = novoId(); this.aut[id] = u.id; return { autorizacao: id, nome: u.nome } }
  get terminal() { return 'Caixa 1' }
  async imagem(jpeg) { const id = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join(''); (this.imgs ??= {})[id] = 'data:image/jpeg;base64,' + jpeg; return { imagem: id } }
  urlImagem(id) { return this.imgs?.[id] }
  async seguranca() { return { demo: true, aparelhos: [], acessos: [], trilha: [] } }
  async confirmar(p) { this.#rede(); this.#pin(this.eu.codigo, p); const id = novoId(); this.aut[id] = this.eu.id; return { autorizacao: id } }
  async impressoes() { return { pendentes: [] } }
  async impressoras() { return { agente: 'nenhum', impressoras: [] } }
  async salvarEquipe(d, pin) { const id = d.id || novoId(); if (!d.id && !/^\d{6}$/.test(pin)) throw new Error('O PIN deve ter 6 números.'); const r = await this.comandar('usuario.salvar', { ...d, id }); if (pin) (this.pins ??= {})[id] = pin; return r }
}
