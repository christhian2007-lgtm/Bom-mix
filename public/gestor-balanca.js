// Mega Hortifruti · liga a balança escolhida ao caixa e reconecta sozinho
import { MODELOS, Serial, Simulada, Estabilidade, detectar } from './nucleo/balanca.js'
import { guardaSegura, guardaJson } from './api.js'
const CH = 'bommix.balanca'
export const balanca = {
  cfg: { modelo: 'toledo_prix3fit', baud: 9600, porta: null, simulador: false, ...guardaJson(guardaSegura, CH, {}) },
  driver: null, estab: new Estabilidade(), leitura: { estado: 'desligada', g: 0, pronto: false }, em: 0, ouvintes: new Set(), bruto: '',
  get suporta() { return !!globalThis.navigator?.serial }, get ligada() { return !!this.driver },
  salvar(x) { Object.assign(this.cfg, x); guardaSegura.setItem(CH, JSON.stringify(this.cfg)) },
  avisa() { for (const f of this.ouvintes) f(this.leitura) },
  /** leitura velha nunca é usada: cabo solto não pode vender o peso anterior */
  get atual() { return this.ligada && Date.now() - this.em < 700 ? this.leitura : { estado: this.ligada ? 'sem_sinal' : 'desligada', g: 0, pronto: false } },
  receber(l) { this.em = Date.now(); this.leitura = this.estab.ler(l); this.avisa() },
  async ligarPorta(porta) {
    await this.desligar()
    const s = new Serial(porta, { baud: this.cfg.baud, pergunta: MODELOS[this.cfg.modelo].pergunta })
    await s.abrir((l) => this.receber(l), () => { this.driver = null; this.leitura = { estado: 'desligada', g: 0, pronto: false }; this.avisa(); porta.close().catch(() => {}) }, (b) => { this.bruto = (this.bruto + ' ' + [...b].map((x) => x.toString(16).padStart(2, '0')).join(' ')).slice(-192) })
    this.driver = s; const i = porta.getInfo(); this.salvar({ porta: i.usbVendorId ? { v: i.usbVendorId, p: i.usbProductId } : { v: 0 }, simulador: false }); this.avisa()
  },
  async escolher() { return navigator.serial.requestPort() },
  async conectar() { await this.ligarPorta(await this.escolher()) },
  async detectar(aoTentar) { await this.desligar(); const p = await this.escolher(), r = await detectar(p, aoTentar); if (r.ok) { this.salvar({ baud: r.baud }); await this.ligarPorta(p) } return r },
  async ligarSimulador() { await this.desligar(); const s = new Simulada(); await s.abrir((l) => this.receber(l)); this.driver = s; this.salvar({ simulador: true }); this.avisa() },
  async desligar() { const d = this.driver; this.driver = null; this.estab.zerar(); this.leitura = { estado: 'desligada', g: 0, pronto: false }; await d?.fechar(); this.avisa() },
  async automatico() {
    if (this.driver || this.tentando) return; this.tentando = true
    try { if (this.cfg.simulador) await this.ligarSimulador(); else if (this.suporta && this.cfg.porta) { const p = (await navigator.serial.getPorts()).find((x) => { const i = x.getInfo(); return this.cfg.porta.v ? i.usbVendorId === this.cfg.porta.v && i.usbProductId === this.cfg.porta.p : true }); if (p) await this.ligarPorta(p) } } catch { /* tenta de novo em 3 s */ } finally { this.tentando = false }
  },
  iniciar() { if (this.t) return; this.automatico(); this.t = setInterval(() => { this.automatico(); if (this.ligada && Date.now() - this.em > 700) this.avisa() }, 3000) },
}
export const ESTADO = { desligada: 'Balança desligada', sem_sinal: 'Sem sinal da balança', vazio: 'Prato vazio', instavel: 'Pesando…', estavel: 'Peso estável', retire: 'Retire o produto', negativo: 'Prato negativo: zere a balança', sobrecarga: 'Peso acima do limite' }
