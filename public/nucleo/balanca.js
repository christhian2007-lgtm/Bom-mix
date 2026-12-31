// Mega Hortifruti · balanças. Protocolos seriais + detecção de peso estável. Sem dependência do navegador, para poder ser testado.
const ENQ = 0x05, STX = 0x02, ETX = 0x03, CR = 0x0d

/** situacao: 'homologar' = protocolo implementado pelo manual/uso de mercado, falta testar com o aparelho da loja */
export const MODELOS = {
  toledo_prix3fit: { nome: 'Toledo Prix 3 Fit', baud: 9600, pergunta: true, ajuste: 'Na balança: protocolo Prt3, velocidade 9600.', fonte: 'Manual Toledo: Prt3 responde ao ENQ e avisa peso instável, negativo e sobrecarga.' },
  elgin_dp30ck: { nome: 'Elgin DP30CK (embutir no caixa)', baud: 9600, pergunta: true, ajuste: 'Na balança: serial ligada, 9600, protocolo PB 05 em modo Demanda.', fonte: 'Manual Elgin: PB 05 usa o mesmo formato do Prt3.' },
  elgin_dp: { nome: 'Elgin DP15 / DP30 de balcão', baud: 2400, pergunta: true, ajuste: 'Na balança: RS-232 ligada, protocolo 1 (demanda), 2400.', fonte: 'Guia de outro PDV; confirmar no aparelho.' },
  urano_pops: { nome: 'Urano POP-S', baud: 9600, pergunta: true, ajuste: 'Na balança: F, 3 e escolha ProtF. Desligue e ligue.', fonte: 'O manual dá o conteúdo do ProtF, mas não os bytes nem o gatilho: use "Detectar balança".' },
  generica: { nome: 'Outra (compatível Toledo/Filizola)', baud: 9600, pergunta: true, ajuste: 'Escolha o protocolo compatível com Toledo Prt3 e use "Detectar balança".', fonte: '' },
}
export const VELOCIDADES = [9600, 2400, 4800, 19200, 115200]

/** Conteúdo entre STX e ETX/CR → leitura. Devolve null se não for peso. */
export function interpretar(corpo) {
  const s = corpo.replace(/[\x00-\x1f]/g, '').trim()
  if (/^I+$/i.test(s)) return { estado: 'instavel' }
  if (/^N+$/i.test(s)) return { estado: 'negativo' }
  if (/^S+$/i.test(s)) return { estado: 'sobrecarga' }
  const m = /^([+-]?)\s*(\d+)(?:[.,](\d{1,3}))?\s*(?:kg)?$/i.exec(s); if (!m) return null
  let g
  if (m[3] !== undefined) g = Number(m[2]) * 1000 + Number(m[3].padEnd(3, '0'))
  else if (m[2].length === 5 || m[2].length === 6) g = Number(m[2]) // Prt1/Prt3: gramas, sem ponto
  else return null
  if (m[1] === '-' && g > 0) return { estado: 'negativo' }
  return { estado: 'peso', g }
}
/** Recebe bytes em pedaços de qualquer tamanho e devolve só leituras completas. */
export class Leitor {
  #b = []; #dentro = false
  alimentar(bytes) {
    const r = []
    for (const x of bytes) {
      const c = x & 0x7f // tolera paridade
      if (c === STX) { this.#b = []; this.#dentro = true }
      else if (this.#dentro && (c === ETX || c === CR)) { this.#dentro = false; const l = interpretar(String.fromCharCode(...this.#b)); if (l) r.push(l) }
      else if (this.#dentro) { this.#b.push(c); if (this.#b.length > 24) this.#dentro = false }
    }
    return r
  }
}
/** Só libera peso repetido N vezes. Depois de usar, exige que o prato esvazie para não lançar o mesmo produto duas vezes. */
export class Estabilidade {
  constructor({ repeticoes = 3, minimoG = 10 } = {}) { this.n = repeticoes; this.min = minimoG; this.zerar() }
  zerar() { this.ult = null; this.c = 0; this.travado = false }
  usar() { this.travado = true }
  ler(l) {
    if (l.estado !== 'peso') { this.c = 0; this.ult = null; return { estado: l.estado, g: 0, pronto: false } }
    this.c = l.g === this.ult ? this.c + 1 : 1; this.ult = l.g
    const firme = this.c >= this.n
    if (firme && l.g < this.min) { this.travado = false; return { estado: 'vazio', g: l.g, pronto: false } }
    return { estado: this.travado ? 'retire' : firme ? 'estavel' : 'instavel', g: l.g, pronto: firme && !this.travado }
  }
}

/** Etiqueta de balança: 2 + código (4 a 6) + zeros + valor ou peso (5) + dígito */
export function dvEan(c) { let s = 0; for (let i = 0; i < c.length; i++) s += c[c.length - 1 - i] * (i % 2 ? 1 : 3); return (10 - (s % 10)) % 10 }
export function lerEtiqueta(cod, { digitosCodigo = 5, conteudo = 'preco' } = {}) {
  if (!/^2\d{12}$/.test(cod) || dvEan(cod.slice(0, 12)) !== Number(cod[12])) return null
  const plu = Number(cod.slice(1, 1 + digitosCodigo)), valor = Number(cod.slice(7, 12))
  return plu && valor ? { plu, [conteudo === 'peso' ? 'qtd' : 'totalCent']: valor } : null
}
/** código de barras gerado pela loja, igual ao do Bella: 2 + código com 11 casas + dígito. Acima de 99999 usa a faixa 04 para nunca parecer etiqueta de peso. */
export const codigoInterno = (plu) => { const c = Number(plu) <= 99999 ? '2' + String(Number(plu)).padStart(11, '0') : '004' + String(plu).padStart(9, '0'); return c + dvEan(c) }
export function pluInterno(cod) { const c = String(cod).padStart(13, '0'); if (cod.length < 12 || !/^\d{13}$/.test(c) || dvEan(c.slice(0, 12)) !== Number(c[12])) return null; return /^2000000\d{6}$/.test(c) && c.slice(7, 12) !== '00000' ? Number(c.slice(7, 12)) : /^004/.test(c) ? Number(c.slice(3, 12)) : null }
export function montarEtiqueta(plu, valor, { digitosCodigo = 5 } = {}) { if (String(plu).length > digitosCodigo) throw new Error(`O código ${plu} não cabe na etiqueta de peso, que aceita ${digitosCodigo} números.`); const c = '2' + String(plu).padStart(digitosCodigo, '0') + '0'.repeat(6 - digitosCodigo) + String(valor).padStart(5, '0'); return c + dvEan(c) }

/** Balança de mentira, com os mesmos bytes de uma real: instável e depois estável. */
export class Simulada {
  constructor() { this.nome = 'Simulador'; this.g = 0; this.instaveis = 0; this.simulada = true }
  colocar(g) { this.g = Math.max(0, Math.round(g)); this.instaveis = 3 }
  async abrir(aoLer) { const l = new Leitor(); this.t = setInterval(() => { const c = this.instaveis-- > 0 ? 'IIIII' : String(this.g).padStart(5, '0'); for (const x of l.alimentar([STX, ...[...c].map((k) => k.charCodeAt(0)), ETX])) aoLer(x) }, 120) }
  async fechar() { clearInterval(this.t) }
}
/** Balança real por cabo serial/USB, direto do Chrome ou Edge do computador (Web Serial). */
export class Serial {
  constructor(porta, { baud, pergunta }) { Object.assign(this, { porta, baud, pergunta, ativo: false }) }
  async abrir(aoLer, aoCair, aoBruto) {
    await this.porta.open({ baudRate: this.baud, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none' })
    this.ativo = true
    const l = new Leitor()
    this.laco = (async () => {
      let motivo = null
      try { while (this.ativo && this.porta.readable) { this.leitor = this.porta.readable.getReader(); try { for (;;) { const { value, done } = await this.leitor.read(); if (done) break; aoBruto?.(value); for (const x of l.alimentar(value)) aoLer(x) } } finally { this.leitor.releaseLock() } } } catch (x) { motivo = x }
      if (this.ativo) { this.ativo = false; clearInterval(this.t); aoCair?.(motivo) }
    })()
    if (this.pergunta) this.t = setInterval(async () => { if (this.escrevendo || !this.porta.writable) return; this.escrevendo = true; try { const w = this.porta.writable.getWriter(); try { await w.write(new Uint8Array([ENQ])) } finally { w.releaseLock() } } catch { /* o laço de leitura avisa a queda */ } this.escrevendo = false }, 150)
  }
  async fechar() { this.ativo = false; clearInterval(this.t); try { await this.leitor?.cancel() } catch { /* já caiu */ } await this.laco; try { await this.porta.close() } catch { /* já fechada */ } }
}
/** Tenta cada velocidade até a balança responder num formato conhecido. */
export async function detectar(porta, aoTentar = () => {}) {
  const amostras = []
  for (const baud of VELOCIDADES) {
    aoTentar(baud); let ok = 0; const bruto = []
    const s = new Serial(porta, { baud, pergunta: true })
    try { await s.abrir(() => ok++, null, (b) => bruto.length < 64 && bruto.push(...b)) } catch (x) { return { ok: false, erro: 'A porta não abriu. Feche outro programa que use a balança.', amostras } }
    await new Promise((r) => setTimeout(r, 1500)); await s.fechar()
    amostras.push({ baud, hex: bruto.slice(0, 32).map((x) => x.toString(16).padStart(2, '0')).join(' ') })
    if (ok >= 2) return { ok: true, baud, amostras }
  }
  return { ok: false, erro: amostras.some((a) => a.hex) ? 'A balança respondeu num formato desconhecido.' : 'A balança não respondeu. Confira o cabo e o protocolo.', amostras }
}
