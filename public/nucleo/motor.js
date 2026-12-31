// Mega Hortifruti · motor de regras. Puro (sem rede, sem banco): roda igual no servidor, no caixa e nos testes.
// Dinheiro = centavos inteiros. Quantidade = milésimos inteiros (1,250 kg = 1250; 1 unidade = 1000).
// Toda alteração é um comando com id único. Repetir o mesmo id devolve o mesmo resultado, sem duplicar.

import { codigoInterno } from './balanca.js'

export class Erro extends Error { constructor(codigo, msg) { super(msg); this.codigo = codigo } }
const VI = 'VALOR_INVALIDO', SP = 'SEM_PERMISSAO', INTEIRO = 'Produto por unidade só aceita número inteiro.', SEM_CONTA = 'Conta não encontrada.', SEM_FORMA = 'Forma de pagamento inválida.' // repetidos: o arquivo do online tem limite de tamanho
const falha = (c, m) => { throw new Erro(c, m) }
const exige = (cond, c, m) => { if (!cond) falha(c, m) }
const int = (v, nome, min = 0) => { exige(Number.isSafeInteger(v) && v >= min, VI, `${nome} inválido.`); return v }
const texto = (v, nome) => { const s = String(v ?? '').trim(); exige(s, 'CAMPO_OBRIGATORIO', `Informe ${nome}.`); return s.slice(0, 200) }

/** divisão inteira com arredondamento meio para cima (longe do zero) */
export const divR = (a, b) => { const s = Math.sign(a) * Math.sign(b); a = Math.abs(a); b = Math.abs(b); return s * Math.floor((2 * a + b) / (2 * b)) }
export const soCnpj = (c) => String(c ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '')
/** aceita o CNPJ só de números e o alfanumérico novo (o cálculo é o mesmo) */
export function cnpjValido(c) {
  const s = soCnpj(c); if (!/^[0-9A-Z]{12}\d{2}$/.test(s) || /^(\d)\1{13}$/.test(s)) return false
  const dv = (n) => { let t = 0, p = 2; for (let i = n - 1; i >= 0; i--) { t += (s.charCodeAt(i) - 48) * p; p = p === 9 ? 2 : p + 1 } const r = t % 11; return r < 2 ? 0 : 11 - r }
  return dv(12) === Number(s[12]) && dv(13) === Number(s[13])
}
/** 1250 (1,250 kg) × 699 (R$ 6,99) = 874 (R$ 8,74) */
export const totalItem = (qtd, precoCent) => divR(qtd * precoCent, 1000)
export const FUSO = -3 * 3600e3 // Rio de Janeiro, sem horário de verão
export const diaDe = (em) => new Date(new Date(em).getTime() + FUSO).toISOString().slice(0, 10)
export const somaDias = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const diaSemana = (dia) => new Date(dia + 'T12:00:00Z').getUTCDay()

export const LOCAIS = { loja: 'Banca', deposito: 'Depósito' }
export const METODOS = ['dinheiro', 'pix', 'debito', 'credito']
export const MOTIVOS_PERDA = ['Maduro demais', 'Estragado', 'Amassado', 'Vencido', 'Quebra de peso', 'Furto', 'Consumo interno', 'Devolução sem reuso', 'Outro']
/** despesas da loja. As três últimas saem do dinheiro, mas não são custo do mês: ficam fora do resultado. */
export const CATEGORIAS = ['Aluguel', 'Salários', 'Energia', 'Água', 'Internet e telefone', 'Embalagens', 'Material para a loja', 'Manutenção', 'Transporte', 'Impostos', 'Contador', 'Divulgação', 'Outras despesas', 'Móveis e equipamentos', 'Obra e reforma', 'Retirada do dono']
export const FORA_DO_RESULTADO = ['Móveis e equipamentos', 'Obra e reforma', 'Retirada do dono', 'Equipamento e obra'] // a última é o nome usado na versão 0.8
const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const diaCerto = (d, nome) => { exige(typeof d === 'string' && DIA.test(d) && somaDias(d, 0) === d, VI, `${nome}: confira a data.`); return d }
/** mesmo dia, n meses depois; 31 vira o último dia do mês curto */
export function somaMeses(dia, n) { const [a, m, d] = dia.split('-').map(Number), t = a * 12 + m - 1 + n, ano = Math.floor(t / 12), mes = t % 12, fim = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate(); return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(d, fim)).padStart(2, '0')}` }
const promoNoDia = (x, dia) => dia >= x.de && dia <= x.ate && (!x.semana.length || x.semana.includes(diaSemana(dia)))
/** a promoção que vale para o produto naquele instante; com mais de uma, a mais barata. Roda igual no servidor e no caixa sem internet. */
export function promoEm(lista, produtoId, em) {
  const t = Date.parse(em), dia = diaDe(em); let r = null
  for (const x of lista) if (promoNoDia(x, dia) && !(x.encerradaEm && t >= Date.parse(x.encerradaEm))) for (const i of x.itens) if (i.produtoId === produtoId && (!r || i.precoCent < r.precoCent)) r = { id: x.id, nome: x.nome, ate: x.ate, precoCent: i.precoCent }
  return r
}
/** preço de promoção que valeu há pouco: o caixa podia estar sem rede ou com a venda aberta */
const promoRecente = (e, produtoId, precoCent, desde, em) => {
  const t0 = Math.max(desde, Date.parse(em) - 48 * 3600e3); return Object.values(e.promocoes).find((x) => {
    if (x.encerradaEm && Date.parse(x.encerradaEm) < t0) return false; if (!x.itens.some((i) => i.produtoId === produtoId && i.precoCent === precoCent)) return false
    for (let d = diaDe(t0); d <= diaDe(em); d = somaDias(d, 1)) if (promoNoDia(x, d)) return true; return false }) ?? null }
const NIVEL = { operador: 1, gerente: 2, admin: 3 }

const hash = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) } return (a >>> 0).toString(36) + (b >>> 0).toString(36) }
const canon = (v) => Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => k + ':' + canon(v[k])).join() + '}' : JSON.stringify(v ?? null)

const mapa = () => Object.create(null) // sem herança: id "__proto__" não alcança nada
export function novoEstado() {
  return {
    versao: 1, seq: 0, comandos: mapa(),
    config: { loja: 'Mega Hortifruti', endereco: 'Paciência · Rio de Janeiro', empresa: null, fiscal: 'desligado', fechamentoCego: true, pesoDigitado: 'gerente', lojaId: 'loja-1', sangriaGerente: true, horasOffline: 12, aparencia: null, pinCaixa: true, pinRetirar: true, descontoManual: true, tetoDescontoPct: 20, tetoItemPct: 30, precoManual: true, variacaoPrecoPct: 20, limiteDiferencaCent: 1000, logo: null, impressao: {}, etiqueta: { digitosCodigo: 5, conteudo: 'preco' }, orcamentoCompraCent: 0, diasHistorico: 28, limiteDescontoPct: 0, taxas: { pix: { taxa: 0, dias: 0 }, debito: { taxa: 0, dias: 1 }, credito: { taxa: 0, dias: 30 } }, metaDiaCent: 0 },
    usuarios: mapa(), produtos: mapa(), fornecedores: mapa(), pedidos: mapa(), notas: mapa(), recebimentos: mapa(), contas: mapa(),
    saldos: mapa(), movimentos: [], lotes: [], sessoes: mapa(), vendas: mapa(), devolucoes: mapa(), calendario: mapa(), deParaXml: mapa(), fichas: mapa(), producoes: mapa(), concorrentes: mapa(), promocoes: mapa(), pendencias: [],
    cont: { pedido: 0, recebimento: 0, devolucao: 0, sessao: 0, producao: 0, codigo: 0 },
  }
}

// ---------------------------------------------------------------- estoque
const saldo = (e, p) => (e.saldos[p] ??= { qtd: 0, valorCent: 0, custoRef: 0, locais: { loja: 0, deposito: 0 } }) // custoRef: centavos por kg/un × 1000
function mover(e, ctx, { produtoId, tipo, qtd, custoCent, origem, motivo, obs, local = 'loja' }) {
  const s = saldo(e, produtoId), antes = s.qtd, valorAntes = s.valorCent
  let custo
  if (qtd > 0) {
    custo = custoCent ?? divR(qtd * s.custoRef, 1e6)
    s.qtd += qtd; s.valorCent += custo
    if (antes < 0) { // havia venda sem entrada: acerta o valor para o custo real do que ficou
      const certo = s.qtd > 0 ? divR(custo * s.qtd, qtd) : divR(s.qtd * divR(custo * 1e6, qtd), 1e6)
      s.valorCent = certo
    }
    if (custoCent != null && custoCent > 0) s.custoRef = s.qtd > 0 && s.valorCent > 0 ? divR(s.valorCent * 1e6, s.qtd) : divR(custoCent * 1e6, qtd)
  } else if (qtd < 0) {
    const sai = -qtd
    if (custoCent != null) custo = custoCent
    else if (antes > 0 && sai <= antes) custo = divR(s.valorCent * sai, antes)
    else custo = (antes > 0 ? s.valorCent : 0) + divR((sai - Math.max(antes, 0)) * s.custoRef, 1e6)
    s.qtd -= sai; s.valorCent -= custo; custo = -custo
  } else custo = 0
  if (s.qtd === 0) s.valorCent = 0
  s.locais[local] += qtd
  const acertoCent = s.valorCent - valorAntes - custo // só difere de zero quando a venda veio antes da entrada
  const m = { id: e.movimentos.length + 1, produtoId, loja: e.config.lojaId, local, saldoLocal: s.locais[local], tipo, qtd, custoCent: custo, acertoCent, saldo: s.qtd, origem, motivo, obs, em: ctx.em, por: ctx.por }
  e.movimentos.push(m)
  return m
}
const localDe = (l) => { const x = l ?? 'loja'; exige(Object.hasOwn(LOCAIS, x), VI, 'Local inválido.'); return x }
const custoDe = (m) => Math.abs(m.custoCent)
const pend = (e, ctx, tipo, msg, ref) => e.pendencias.push({ id: e.pendencias.length + 1, tipo, msg, ref, em: ctx.em, resolvida: null })
const prod = (e, id) => e.produtos[id] ?? falha('PRODUTO_NAO_ENCONTRADO', 'Produto não encontrado.')
const sessaoAberta = (e, id) => { const s = e.sessoes[id]; exige(s, 'CAIXA_NAO_ENCONTRADO', 'Caixa não encontrado.'); exige(!s.fechamento, 'CAIXA_FECHADO', 'Este caixa já foi fechado.'); return s }
/** o que o computador da loja pode fazer sem internet e mandar depois */
export const DA_LOJA = new Set(['caixa.abrir', 'caixa.movimentar', 'caixa.retirado', 'caixa.fechar', 'venda.registrar', 'venda.devolver', 'estoque.perda', 'estoque.transferir', 'estoque.contar', 'producao.registrar', 'producao.estornar', 'config.impressao'])
// lançamento que já aconteceu na loja e chega depois: a permissão foi conferida lá, com as regras daquela hora
let confia = false
const nivel = (e, id) => (e.usuarios[id] && (e.usuarios[id].ativo || confia) ? NIVEL[e.usuarios[id].papel] : 0) ?? 0
const exigeGerente = (e, ctx, oque) => exige(confia || nivel(e, ctx.autorizadoPor ?? ctx.por) >= 2, SP, `${oque} precisa de autorização do gerente.`)

function conferirInsumos(e, p, ls) {
  exige(ls?.length, 'SEM_ITENS', 'Informe a matéria-prima.')
  const visto = new Set()
  return ls.map((i) => { const x = prod(e, i.produtoId); exige(x.id !== p.id, 'ITEM', 'O produto não pode ser ingrediente dele mesmo.'); exige(!visto.has(x.id), 'ITEM', `${x.nome} está repetido.`); visto.add(x.id); int(i.qtd, `Quantidade de ${x.nome}`, 1); exige(x.unidade === 'kg' || i.qtd % 1000 === 0, VI, `${x.nome} só aceita número inteiro.`); return { produtoId: x.id, qtd: i.qtd } })
}
const conferirRendimento = (e, p, qtd, ls) => exige(p.unidade !== 'kg' || ls.some((i) => e.produtos[i.produtoId].unidade !== 'kg') || qtd <= ls.reduce((t, i) => t + i.qtd, 0), 'RENDIMENTO', 'Saiu mais peso do que entrou. Confira os números.')

/** dinheiro que deveria estar na gaveta */
export function esperado(e, sessaoId) {
  const s = e.sessoes[sessaoId]
  const r = { fundo: s.fundoCent, suprimentos: 0, sangrias: 0, devolucoes: 0, vendas: { dinheiro: 0, pix: 0, debito: 0, credito: 0 }, cupons: 0 }
  for (const m of s.movs) r[m.tipo === 'suprimento' ? 'suprimentos' : 'sangrias'] += m.valorCent
  for (const id of s.vendas) { const v = e.vendas[id]; r.cupons++; for (const p of v.pagamentos) r.vendas[p.metodo] += p.valorCent; r.vendas.dinheiro -= v.trocoCent }
  const dev = { dinheiro: 0, pix: 0, debito: 0, credito: 0 }
  for (const id of s.devolucoes) for (const p of e.devolucoes[id].estornos) dev[p.metodo] += p.valorCent
  r.devolucoes = dev.dinheiro + dev.pix + dev.debito + dev.credito
  r.porMetodo = {}
  for (const m of METODOS) r.porMetodo[m] = r.vendas[m] - dev[m]
  r.porMetodo.dinheiro += r.fundo + r.suprimentos - r.sangrias
  return r
}

/** confere tudo antes de mexer em qualquer coisa */
function conferirBaixa(e, d, valor, ctx) {
  exige(obj(d) && ['caixa', 'dinheiro', 'pix', 'debito', 'credito'].includes(d.forma), VI, 'Escolha a forma de pagamento.')
  exige(diaCerto(d.dia ?? diaDe(ctx.em), 'Data do pagamento') <= diaDe(ctx.em), VI, 'O pagamento não pode ter data futura.'); if (d.forma === 'caixa') sessaoAberta(e, d.sessaoId)
}
function baixar(e, x, d, valor, id, ctx) {
  if (d.forma === 'caixa') sessaoAberta(e, d.sessaoId).movs.push({ id, tipo: x.tipo === 'pagar' ? 'sangria' : 'suprimento', valorCent: valor, motivo: x.descricao, conta: x.id, em: ctx.em, por: ctx.por })
  x.situacao = 'paga'; x.pago = { dia: d.dia ?? diaDe(ctx.em), forma: d.forma, valorCent: valor, em: ctx.em, por: ctx.por, ...(d.forma === 'caixa' && { sessaoId: d.sessaoId }) }
  return x
}
// ---------------------------------------------------------------- comandos
const C = {
  'config.salvar'(e, d, ctx) {
    exige(nivel(e, ctx.por) >= 3, SP, 'Só o administrador muda as configurações.')
    exige(!d.fiscal || ['desligado', 'simulado'].includes(d.fiscal), VI, 'Modo fiscal inválido.')
    for (const k of ['limiteDescontoPct', 'tetoDescontoPct', 'tetoItemPct', 'variacaoPrecoPct']) if (d[k] !== undefined) exige(Number.isInteger(d[k]) && d[k] >= 0 && d[k] <= 100, VI, 'Os limites vão de 0 a 100%.')
    exige((d.limiteDescontoPct ?? e.config.limiteDescontoPct) <= (d.tetoDescontoPct ?? e.config.tetoDescontoPct) || d.tetoDescontoPct === undefined, VI, 'O limite do operador não pode passar do teto da loja.')
    if (d.taxas !== undefined) { exige(obj(d.taxas), VI, 'Taxas inválidas.'); d = { ...d, taxas: Object.fromEntries(['pix', 'debito', 'credito'].map((m) => { const x = d.taxas[m] ?? {}; exige(int(x.taxa, 'Taxa') <= 3000 && int(x.dias, 'Prazo') <= 365, VI, 'Confira a taxa e o prazo da maquininha.'); return [m, { taxa: x.taxa, dias: x.dias }] })) } }
    if (d.metaDiaCent !== undefined) int(d.metaDiaCent, 'Meta de vendas')
    if (d.empresa) { const x = d.empresa; exige(cnpjValido(x.cnpj), VI, 'Confira o CNPJ.'); d = { ...d, empresa: { razao: texto(x.razao, 'a razão social'), cnpj: soCnpj(x.cnpj), endereco: texto(x.endereco, 'o endereço completo') } } }
    for (const k of Object.keys(e.config)) if (d[k] !== undefined && !['aparencia', 'lojaId'].includes(k)) e.config[k] = d[k]
    return e.config
  },
  /** impressora e bobina de um caixa: ajuste do próprio computador */
  'config.impressao'(e, d, ctx) {
    exigeGerente(e, ctx, 'Impressão'); const t = texto(d.terminal, 'o caixa'); exige(obj(d.dados) && JSON.stringify(d.dados).length < 2000, VI, 'Configuração inválida.')
    e.config.impressao = { ...e.config.impressao, [t]: d.dados }; return e.config.impressao[t]
  },
  /** algo feito sem internet que o online não pôde aceitar: vira aviso para o gerente, nunca some */
  'sincronia.recusada'(e, d, ctx) { exige(confia, SP, 'Operação interna.'); pend(e, ctx, 'sincronia', `Lançamento feito sem internet não entrou: ${String(d.resumo ?? '').slice(0, 120)}. ${String(d.erro ?? '').slice(0, 160)}`, String(d.ref ?? '')); return null },
  /** troca só a referência da imagem: a venda em andamento não percebe */
  'aparencia.publicar'(e, d, ctx) {
    exige(nivel(e, ctx.por) >= 3, SP, 'Só o administrador muda a imagem do caixa.')
    if (!d.imagem) return (e.config.aparencia = null)
    exige(/^[a-f0-9]{64}$/.test(d.imagem), VI, 'Imagem inválida.')
    return (e.config.aparencia = { imagem: d.imagem, alt: texto(d.alt, 'a descrição da imagem'), loja: e.config.lojaId, em: ctx.em, por: ctx.por })
  },
  'usuario.salvar'(e, d, ctx) {
    exige(Object.keys(e.usuarios).length === 0 || nivel(e, ctx.por) >= 3, SP, 'Só o administrador cadastra a equipe.')
    exige(/^\d{3}$/.test(d.codigo), VI, 'O código deve ter 3 números.')
    exige(NIVEL[d.papel], VI, 'Perfil inválido.')
    exige(!Object.values(e.usuarios).some((u) => u.codigo === d.codigo && u.id !== d.id), 'CODIGO_REPETIDO', 'Já existe alguém com este código.')
    const ativo = d.ativo !== false, email = String(d.email ?? e.usuarios[d.id]?.email ?? '').trim().toLowerCase()
    exige(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), VI, 'Confira o e-mail.')
    exige(!email || !Object.values(e.usuarios).some((u) => u.email === email && u.id !== d.id), 'CODIGO_REPETIDO', 'Já existe alguém com este e-mail.')
    const outroAdmin = Object.values(e.usuarios).some((u) => u.id !== d.id && u.ativo && u.papel === 'admin')
    exige((d.papel === 'admin' && ativo) || outroAdmin, 'ULTIMO_ADMIN', 'É preciso manter ao menos um administrador ativo.')
    return (e.usuarios[d.id] = { id: d.id, codigo: d.codigo, nome: texto(d.nome, 'o nome'), papel: d.papel, ativo, terminais: (Array.isArray(d.terminais) ? d.terminais : e.usuarios[d.id]?.terminais ?? []).map(String).slice(0, 20), ...(email && { email }) })
  },
  'produto.salvar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Cadastro de produto')
    exige(['kg', 'un'].includes(d.unidade), VI, 'Unidade deve ser kg ou un.')
    int(d.precoCent, 'Preço', 1)
    const velho = e.produtos[d.id]
    exige(!velho || velho.unidade === d.unidade || !e.movimentos.some((m) => m.produtoId === d.id), 'UNIDADE_TRAVADA', 'Este produto já tem movimento: cadastre outro para mudar a unidade.')
    // código principal: 1, 2, 3… dado pelo sistema, sem repetir nem voltar atrás
    let plu = String(d.plu ?? velho?.plu ?? '').trim()
    if (!plu) { const usados = new Set(Object.values(e.produtos).map((p) => Number(p.plu))); let n = e.cont.codigo; do n++; while (usados.has(n)); plu = String(n) }
    exige(/^\d{1,9}$/.test(plu) && Number(plu) > 0, VI, 'O código deve ter só números.')
    const barras = String(d.barras ?? '').trim() || (d.gerarBarras ? codigoInterno(plu) : '')
    for (const p of Object.values(e.produtos)) if (p.id !== d.id) {
      exige(Number(p.plu) !== Number(plu), 'CODIGO_REPETIDO', `O código ${plu} já é de ${p.nome}.`)
      exige(!barras || p.barras !== barras, 'CODIGO_REPETIDO', `Este código de barras já é de ${p.nome}.`)
    }
    const embalagens = (d.embalagens ?? velho?.embalagens ?? []).map((x) => ({ nome: texto(x.nome, 'a embalagem'), qtd: int(x.qtd, 'Conteúdo da embalagem', 1) }))
    const p = e.produtos[d.id] = {
      id: d.id, plu, barras, nome: texto(d.nome, 'o nome'), categoria: String(d.categoria ?? '').trim() || 'Outros', unidade: d.unidade, precoCent: d.precoCent,
      taraG: int(d.taraG ?? 0, 'Tara'), validadeDias: int(d.validadeDias ?? 0, 'Validade'), coberturaDias: Math.min(4, int(d.coberturaDias ?? 2, 'Cobertura', 1)),
      precoMinCent: int(d.precoMinCent ?? velho?.precoMinCent ?? 0, 'Preço mínimo'), metaDia: int(d.metaDia ?? 0, 'Meta por dia'), minEmbalagens: int(d.minEmbalagens ?? 1, 'Mínimo', 1), ncm: String(d.ncm ?? '').trim(), embalagens, ativo: d.ativo !== false,
      historicoPreco: velho?.historicoPreco ?? [], ...(velho?.contado && { contado: velho.contado, contadoEm: velho.contadoEm }),
    }
    if (!d.plu && !velho) e.cont.codigo = Number(plu)
    if (!velho || velho.precoCent !== d.precoCent) p.historicoPreco.push({ precoCent: d.precoCent, em: ctx.em, por: ctx.por })
    return p
  },
  /** gera o código de barras interno dos produtos escolhidos; quem já tem código fica como está */
  'produto.gerarBarras'(e, d, ctx) {
    exigeGerente(e, ctx, 'Código de barras')
    exige(Array.isArray(d.ids) && d.ids.length && d.ids.length <= 500, 'SEM_ITENS', 'Escolha os produtos.')
    const ps = [...new Set(d.ids.map(String))].map((id) => prod(e, id)).filter((p) => !p.barras)
    for (const p of ps) exige(!Object.values(e.produtos).some((x) => x.barras === codigoInterno(p.plu)), 'CODIGO_REPETIDO', `O código de barras de ${p.nome} já está em uso.`)
    for (const p of ps) p.barras = codigoInterno(p.plu)
    return { gerados: ps.length }
  },
  /** promoção rápida: um ou mais produtos, um período e, se quiser, só alguns dias da semana. Não mexe no preço do cadastro. */
  'promocao.criar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Promoção')
    const de = diaCerto(d.de, 'Começo'), ate = diaCerto(d.ate, 'Fim'), hoje = diaDe(ctx.em); exige(ate >= de, VI, 'O fim não pode ser antes do começo.'); exige(ate >= hoje, VI, 'Esta data já passou.'); exige(ate <= somaDias(de, 366), VI, 'A promoção pode durar até um ano.')
    exige(d.semana === undefined || (Array.isArray(d.semana) && d.semana.every((x) => Number.isInteger(x) && x >= 0 && x <= 6)), VI, 'Dias da semana inválidos.')
    const semana = [...new Set(d.semana ?? [])].sort(); if (semana.length) { let tem = false; for (let i = 0, x = de; i < 7 && x <= ate; i++, x = somaDias(x, 1)) tem ||= semana.includes(diaSemana(x)); exige(tem, VI, 'Nenhum dos dias escolhidos cai neste período.') }
    exige(d.itens?.length && d.itens.length <= 100, 'SEM_ITENS', 'Escolha ao menos um produto.')
    const visto = new Set(), itens = d.itens.map((i) => { const p = prod(e, i.produtoId); exige(!visto.has(p.id), 'ITEM', `${p.nome} está repetido.`); visto.add(p.id); int(i.precoCent, `Preço de ${p.nome}`, 1)
      exige(i.precoCent < p.precoCent, 'PROMO_PRECO', `${p.nome}: a promoção precisa ser menor que o preço normal.`); exige(!p.precoMinCent || i.precoCent >= p.precoMinCent, 'PROMO_PRECO', `${p.nome}: o preço mínimo do cadastro é ${(p.precoMinCent / 100).toFixed(2).replace('.', ',')}.`)
      return { produtoId: p.id, precoCent: i.precoCent, normalCent: p.precoCent } })
    return (e.promocoes[d.id] = { id: d.id, nome: String(d.nome ?? '').trim().slice(0, 60), de, ate, semana, itens, encerradaEm: null, em: ctx.em, por: ctx.por })
  },
  'promocao.encerrar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Promoção'); const x = e.promocoes[d.promocaoId] ?? falha('PROMOCAO', 'Promoção não encontrada.'); exige(!x.encerradaEm && x.ate >= diaDe(ctx.em), 'PROMO_ENCERRADA', 'Esta promoção já terminou.')
    x.encerradaEm = ctx.em; return x
  },
  'fornecedor.salvar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Cadastro de fornecedor')
    return (e.fornecedores[d.id] = { id: d.id, nome: texto(d.nome, 'o nome'), cnpj: String(d.cnpj ?? '').replace(/\D/g, ''), telefone: String(d.telefone ?? '').trim(), ativo: d.ativo !== false })
  },
  'calendario.salvar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Calendário')
    exige(/^\d{4}-\d\d-\d\d$/.test(d.dia), VI, 'Data inválida.')
    if (d.remover) { delete e.calendario[d.dia]; return null }
    return (e.calendario[d.dia] = { dia: d.dia, tipo: d.tipo, nome: String(d.nome ?? ''), fatorPct: int(d.fatorPct ?? 100, 'Fator') })
  },

  // ------------ compras
  'pedido.criar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Pedido de compra')
    exige(e.fornecedores[d.fornecedorId], 'FORNECEDOR', 'Escolha o fornecedor.')
    exige(d.itens?.length, 'SEM_ITENS', 'O pedido está sem itens.')
    const itens = d.itens.map((i) => ({ produtoId: prod(e, i.produtoId).id, embalagem: String(i.embalagem ?? ''), embalagens: int(i.embalagens, 'Quantidade', 1), qtdPorEmb: int(i.qtdPorEmb, 'Conteúdo', 1), custoEmbCent: int(i.custoEmbCent ?? 0, 'Custo'), recebidas: 0, recebidoQtd: 0, ...(i.sugerido != null && { sugerido: int(i.sugerido, 'Sugestão') }) }))
    const justificativa = String(d.justificativa ?? '').trim()
    exige(justificativa || itens.every((i) => i.sugerido == null || i.sugerido === i.embalagens), 'CAMPO_OBRIGATORIO', 'Explique por que mudou a quantidade sugerida.')
    return (e.pedidos[d.id] = { id: d.id, numero: ++e.cont.pedido, fornecedorId: d.fornecedorId, itens, entrega: d.entrega ?? null, confirmado: !!d.confirmado, status: 'aberto', em: ctx.em, por: ctx.por, justificativa, obs: String(d.obs ?? '') })
  },
  'pedido.situacao'(e, d, ctx) {
    exigeGerente(e, ctx, 'Pedido de compra')
    const p = e.pedidos[d.pedidoId] ?? falha('PEDIDO', 'Pedido não encontrado.')
    exige(['aberto', 'parcial'].includes(p.status), 'PEDIDO_ENCERRADO', 'Este pedido já foi encerrado.')
    if (d.confirmado !== undefined) p.confirmado = !!d.confirmado
    if (d.entrega) p.entrega = d.entrega
    if (d.encerrar) p.status = 'encerrado'
    return p
  },
  'nota.importar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Importação de nota')
    exige(/^\d{44}$/.test(d.chave), 'CHAVE_INVALIDA', 'A chave da nota é inválida.')
    exige(!e.notas[d.chave], 'NOTA_DUPLICADA', `Esta nota (nº ${e.notas[d.chave]?.numero}) já foi importada.`)
    exige(d.itens?.length, 'SEM_ITENS', 'A nota está sem itens.')
    const f = Object.values(e.fornecedores).find((x) => x.cnpj && x.cnpj === d.cnpj)
    const itens = d.itens.map((i) => ({ ...i, produtoId: e.deParaXml[d.cnpj + '|' + i.codigo] ?? Object.values(e.produtos).find((p) => p.barras && p.barras === i.ean)?.id ?? null }))
    const pedido = f && Object.values(e.pedidos).filter((p) => p.fornecedorId === f.id && ['aberto', 'parcial'].includes(p.status)).sort((a, b) => b.numero - a.numero)[0]
    return (e.notas[d.chave] = { chave: d.chave, numero: d.numero, cnpj: d.cnpj, emitente: d.emitente, emissao: d.emissao, totalCent: int(d.totalCent, 'Total'), itens, fornecedorId: f?.id ?? null, pedidoId: pedido?.id ?? null, status: 'a_conferir', em: ctx.em, por: ctx.por })
  },
  /** Recebimento conferido: aqui (e só aqui) a compra entra no estoque, com o peso líquido real. */
  'compra.receber'(e, d, ctx) {
    exigeGerente(e, ctx, 'Recebimento')
    const ped = d.pedidoId ? e.pedidos[d.pedidoId] ?? falha('PEDIDO', 'Pedido não encontrado.') : null
    const nota = d.notaChave ? e.notas[d.notaChave] ?? falha('NOTA', 'Nota não encontrada.') : null
    exige(!ped || ['aberto', 'parcial'].includes(ped.status), 'PEDIDO_ENCERRADO', 'Este pedido já foi encerrado.')
    exige(!nota || nota.status === 'a_conferir', 'NOTA_JA_RECEBIDA', 'Esta nota já foi recebida.')
    const fornecedorId = d.fornecedorId ?? ped?.fornecedorId ?? nota?.fornecedorId
    exige(e.fornecedores[fornecedorId], 'FORNECEDOR', 'Escolha o fornecedor.')
    exige(d.itens?.length, 'SEM_ITENS', 'Informe o que chegou.')
    for (const i of d.itens) { prod(e, i.produtoId); int(i.qtd, 'Peso ou quantidade recebida', 1); int(i.custoCent, 'Custo'); int(i.embalagens ?? 0, 'Embalagens'); exige(prod(e, i.produtoId).unidade === 'kg' || i.qtd % 1000 === 0, VI, INTEIRO) }
    const freteCent = int(d.freteCent ?? 0, 'Frete'), produtosCent = d.itens.reduce((s, i) => s + i.custoCent, 0), totalCent = produtosCent + freteCent
    exige(!freteCent || produtosCent, VI, 'Informe o custo dos produtos para dividir o frete.')
    let acFrete = 0, dadoFrete = 0 // frete dividido pelo valor de cada item, sem perder centavo
    const pg = d.pagamento ?? { forma: 'pendente' }
    exige(['caixa', 'dinheiro', 'pix', 'debito', 'credito', 'pendente'].includes(pg.forma), VI, SEM_FORMA)
    if (pg.vence) diaCerto(pg.vence, 'Vencimento')
    const local = localDe(d.local)
    let sess = null
    if (pg.forma === 'caixa') sess = sessaoAberta(e, pg.sessaoId)
    const divergencias = []
    const itens = d.itens.map((i) => {
      const p = prod(e, i.produtoId), emb = i.embalagens ?? 0
      const pi = ped?.itens.find((x) => x.produtoId === i.produtoId)
      const previsto = i.previsto ?? (pi ? emb * pi.qtdPorEmb : null)
      if (previsto && previsto !== i.qtd) divergencias.push({ produtoId: p.id, tipo: 'peso', previsto, real: i.qtd })
      if (pi) {
        if (pi.custoEmbCent && emb && emb * pi.custoEmbCent !== i.custoCent) divergencias.push({ produtoId: p.id, tipo: 'custo', previsto: emb * pi.custoEmbCent, real: i.custoCent })
        pi.recebidas += emb; pi.recebidoQtd += i.qtd
      }
      acFrete += i.custoCent; const ate = freteCent ? divR(freteCent * acFrete, produtosCent) : 0, frete = ate - dadoFrete; dadoFrete = ate
      const m = mover(e, ctx, { produtoId: p.id, tipo: 'entrada', local, qtd: i.qtd, custoCent: i.custoCent + frete, origem: { tipo: 'recebimento', id: d.id } })
      const validade = i.validade || (p.validadeDias ? somaDias(diaDe(ctx.em), p.validadeDias) : null)
      e.lotes.push({ produtoId: p.id, lote: String(i.lote ?? ''), validade, qtd: i.qtd, em: ctx.em, recebimentoId: d.id })
      if (nota && i.codigoXml) e.deParaXml[nota.cnpj + '|' + i.codigoXml] = p.id
      return { produtoId: p.id, embalagens: emb, qtd: i.qtd, custoCent: i.custoCent, freteCent: frete, previsto, validade, lote: String(i.lote ?? ''), movimentoId: m.id }
    })
    if (ped) ped.status = ped.itens.every((i) => i.recebidas >= i.embalagens) ? 'recebido' : 'parcial'
    if (nota) { nota.status = 'recebida'; nota.recebimentoId = d.id; if (nota.totalCent !== produtosCent) divergencias.push({ tipo: 'total_nota', previsto: nota.totalCent, real: produtosCent }) }
    const numero = ++e.cont.recebimento
    if (sess) sess.movs.push({ id: d.id, tipo: 'sangria', valorCent: totalCent, motivo: `Compra nº ${numero} · ${e.fornecedores[fornecedorId].nome}`, compra: true, em: ctx.em, por: ctx.por })
    return (e.recebimentos[d.id] = { id: d.id, numero, fornecedorId, pedidoId: ped?.id ?? null, notaChave: nota?.chave ?? null, itens, local, totalCent, freteCent, divergencias, pagamento: { forma: pg.forma, pagoEm: pg.forma === 'pendente' ? null : ctx.em, ...(pg.forma === 'pendente' && pg.vence && { vence: pg.vence }) }, em: ctx.em, por: ctx.por })
  },
  'compra.pagar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Pagamento de compra')
    const r = e.recebimentos[d.recebimentoId] ?? falha('RECEBIMENTO', 'Compra não encontrada.')
    exige(!r.pagamento.pagoEm, 'JA_PAGO', 'Esta compra já está paga.')
    exige(['caixa', 'dinheiro', 'pix', 'debito', 'credito'].includes(d.forma), VI, SEM_FORMA)
    if (d.forma === 'caixa') sessaoAberta(e, d.sessaoId).movs.push({ id: d.id, tipo: 'sangria', valorCent: r.totalCent, motivo: `Compra nº ${r.numero}`, compra: true, em: ctx.em, por: ctx.por })
    r.pagamento = { forma: d.forma, pagoEm: ctx.em }
    return r
  },

  // ------------ financeiro
  /** conta a pagar ou a receber: uma vez, repetida todo mês ou dividida em parcelas. Editar só enquanto está aberta. */
  'conta.salvar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Financeiro')
    exige(['pagar', 'receber'].includes(d.tipo), VI, 'Escolha se é para pagar ou receber.')
    const velha = e.contas[d.id]; exige(!velha || velha.situacao === 'aberta', 'CONTA_ENCERRADA', 'Esta conta já foi encerrada e não muda mais.')
    const valor = int(d.valorCent, 'Valor', 1), vence = diaCerto(d.vence, 'Vencimento'), como = velha ? 'uma' : d.como ?? 'uma', vezes = como === 'uma' ? 1 : int(d.vezes, 'Quantidade de meses', 2)
    exige(['uma', 'repete', 'parcela'].includes(como) && vezes <= 36, VI, 'Use de 2 a 36 meses.'); exige(como !== 'parcela' || valor >= vezes, VI, 'O valor é pequeno demais para dividir.')
    exige(d.tipo === 'receber' || CATEGORIAS.includes(d.categoria) || d.categoria === 'Equipamento e obra', 'CAMPO_OBRIGATORIO', 'Escolha a categoria.'); exige(!d.fornecedorId || e.fornecedores[d.fornecedorId], 'FORNECEDOR', 'Fornecedor não encontrado.')
    const base = { tipo: d.tipo, descricao: texto(d.descricao, 'o que é a conta'), categoria: d.tipo === 'pagar' ? d.categoria : 'Outras entradas', fornecedorId: d.fornecedorId || null, obs: String(d.obs ?? '').trim().slice(0, 200) }
    if (velha) return Object.assign(velha, base, { valorCent: valor, vence })
    for (let i = 0; i < vezes; i++) exige(!e.contas[i ? `${d.id}-${i + 1}` : d.id], 'CONTA', 'Esta conta já existe.')
    if (d.paga) { exige(vezes === 1, VI, 'Conta parcelada é paga uma por vez.'); conferirBaixa(e, d.paga, valor, ctx) } // já saiu do bolso: lança e baixa de uma vez
    let dado = 0; const ids = []
    for (let i = 0; i < vezes; i++) {
      const ate = como === 'parcela' ? divR(valor * (i + 1), vezes) : 0, v = como === 'parcela' ? ate - dado : valor; dado = ate
      const id = i ? `${d.id}-${i + 1}` : d.id; ids.push(id)
      e.contas[id] = { id, ...base, valorCent: v, vence: somaMeses(vence, i), grupo: vezes > 1 ? d.id : null, parcela: vezes > 1 ? `${i + 1} de ${vezes}` : '', situacao: 'aberta', pago: null, em: ctx.em, por: ctx.por }
    }
    if (d.paga) baixar(e, e.contas[d.id], d.paga, valor, d.id, ctx)
    return { ...e.contas[d.id], ids }
  },
  'conta.baixar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Pagamento de conta')
    const x = e.contas[d.contaId] ?? falha('CONTA', SEM_CONTA); exige(x.situacao === 'aberta', 'JA_PAGO', 'Esta conta já foi encerrada.')
    const valor = int(d.valorCent ?? x.valorCent, 'Valor pago', 1); conferirBaixa(e, d, valor, ctx); return baixar(e, x, d, valor, d.id, ctx)
  },
  /** pagou por engano: a conta volta a ficar aberta. Se saiu da gaveta, o dinheiro volta para o mesmo caixa. */
  'conta.estornar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Estorno')
    const x = e.contas[d.contaId] ?? falha('CONTA', SEM_CONTA); exige(x.situacao === 'paga', 'CONTA', 'Esta conta não está paga.')
    if (x.pago.forma === 'caixa') { exige(!e.sessoes[x.pago.sessaoId]?.fechamento, 'CAIXA_FECHADO', 'O caixa deste pagamento já foi fechado. Lance uma conta nova para acertar.'); e.sessoes[x.pago.sessaoId].movs.push({ id: d.id, tipo: x.tipo === 'pagar' ? 'suprimento' : 'sangria', valorCent: x.pago.valorCent, motivo: 'Estorno: ' + x.descricao, conta: x.id, em: ctx.em, por: ctx.por }) }
    x.situacao = 'aberta'; x.pago = null; return x
  },
  'conta.excluir'(e, d, ctx) {
    exigeGerente(e, ctx, 'Exclusão de conta')
    const x = e.contas[d.contaId] ?? falha('CONTA', SEM_CONTA); exige(x.situacao === 'aberta', 'CONTA_ENCERRADA', 'Só dá para tirar conta em aberto.')
    const ls = d.seguintes && x.grupo ? Object.values(e.contas).filter((y) => y.grupo === x.grupo && y.situacao === 'aberta' && y.vence >= x.vence) : [x]
    for (const y of ls) { y.situacao = 'cancelada'; y.canceladaPor = ctx.por }
    return { tiradas: ls.length }
  },
  /** preço visto em outra loja: serve para comparar, não muda o nosso */
  'concorrente.anotar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Preço do concorrente')
    const p = prod(e, d.produtoId), x = { loja: texto(d.loja, 'a loja').slice(0, 60), precoCent: int(d.precoCent, 'Preço', 1), em: ctx.em, por: ctx.por }
    ;(e.concorrentes[p.id] ??= []).push(x); return x
  },

  // ------------ estoque
  /** depósito → banca (ou de volta). Não muda o total nem o custo, só o lugar. */
  'estoque.transferir'(e, d, ctx) {
    const de = localDe(d.de), para = localDe(d.para); exige(de !== para, VI, 'Escolha locais diferentes.'); exige(d.itens?.length, 'SEM_ITENS', 'Informe o que mudou de lugar.')
    const visto = new Set()
    for (const i of d.itens) { const p = prod(e, i.produtoId); int(i.qtd, 'Quantidade', 1); exige(!visto.has(p.id), 'ITEM', 'Produto repetido.'); visto.add(p.id); exige(p.unidade === 'kg' || i.qtd % 1000 === 0, VI, INTEIRO); exige(i.qtd <= saldo(e, p.id).locais[de], 'LOCAL_SEM_SALDO', `${LOCAIS[de]} não tem essa quantidade de ${p.nome}.`) }
    for (const i of d.itens) { const s = saldo(e, i.produtoId); for (const [local, qtd] of [[de, -i.qtd], [para, i.qtd]]) { s.locais[local] += qtd; e.movimentos.push({ id: e.movimentos.length + 1, produtoId: i.produtoId, loja: e.config.lojaId, local, saldoLocal: s.locais[local], tipo: 'transferencia', qtd, custoCent: 0, acertoCent: 0, saldo: s.qtd, origem: { tipo: 'transferencia', id: d.id }, em: ctx.em, por: ctx.por }) } }
    return { itens: d.itens.length, de, para }
  },
  'estoque.perda'(e, d, ctx) {
    const local = localDe(d.local)
    const p = prod(e, d.produtoId); int(d.qtd, 'Quantidade', 1)
    exige(MOTIVOS_PERDA.includes(d.motivo), 'CAMPO_OBRIGATORIO', 'Escolha o motivo da perda.')
    exige(p.unidade === 'kg' || d.qtd % 1000 === 0, VI, INTEIRO)
    exige(!d.local || d.qtd <= saldo(e, p.id).locais[local], 'PERDA_MAIOR', `A perda é maior que o saldo em ${LOCAIS[local]}. Transfira ou conte antes.`)
    exige(d.qtd <= saldo(e, p.id).qtd, 'PERDA_MAIOR', 'A perda é maior que o estoque. Faça uma contagem antes.')
    const m = mover(e, ctx, { produtoId: p.id, tipo: 'perda', local, qtd: -d.qtd, origem: { tipo: 'perda', id: d.id }, motivo: d.motivo, obs: String(d.obs ?? '') })
    return { movimentoId: m.id, custoCent: custoDe(m), saldo: m.saldo }
  },
  'estoque.contar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Ajuste de estoque')
    exige(d.itens?.length, 'SEM_ITENS', 'Informe a contagem.')
    const local = localDe(d.local)
    return d.itens.map((i) => {
      const p = prod(e, i.produtoId); int(i.contado, 'Contagem')
      exige(p.unidade === 'kg' || i.contado % 1000 === 0, VI, INTEIRO)
      const antes = d.local ? saldo(e, p.id).locais[local] : saldo(e, p.id).qtd
      const m = mover(e, ctx, { produtoId: p.id, tipo: 'ajuste', local, qtd: i.contado - antes, origem: { tipo: 'contagem', id: d.id }, motivo: 'Contagem', obs: String(d.obs ?? '') })
      p.contadoEm = ctx.em; (p.contado ??= {})[local] = ctx.em
      return { produtoId: p.id, antes, contado: i.contado, diferenca: i.contado - antes, custoCent: m.custoCent }
    })
  },

  // ------------ produção: bandejas, cortados e misturas feitos na loja
  /** receita: o que entra, quanto rende e o custo de bandeja, filme e mão de obra. Quem tem ficha é produzido, não comprado. */
  'ficha.salvar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Receita')
    const p = prod(e, d.produtoId), rende = int(d.rende, 'Rendimento', 1), insumos = conferirInsumos(e, p, d.insumos)
    exige(p.unidade === 'kg' || rende % 1000 === 0, VI, 'O rendimento em unidades deve ser inteiro.')
    conferirRendimento(e, p, rende, insumos)
    const tMin = int(d.tempMin ?? 0, 'Temperatura mínima'), tMax = int(d.tempMax ?? 10, 'Temperatura máxima'); exige(tMin < tMax && tMax <= 10, VI, 'A refrigeração de vegetais vai de 0 a 10 °C.')
    exige(['', 'nao', 'sim'].includes(d.gluten ?? ''), VI, 'Informe sobre o glúten.')
    const usa = (id, visto = new Set()) => { if (id === p.id) return true; if (visto.has(id)) return false; visto.add(id); return (e.fichas[id]?.insumos ?? []).some((i) => usa(i.produtoId, visto)) }
    exige(!insumos.some((i) => usa(i.produtoId)), 'RECEITA_CIRCULAR', 'Um ingrediente desta receita já é feito com o próprio produto.')
    return (e.fichas[p.id] = { produtoId: p.id, insumos, rende, extraCent: int(d.extraCent ?? 0, 'Custo de embalagem'), conservacao: String(d.conservacao ?? '').trim().slice(0, 60), ingredientes: String(d.ingredientes ?? '').trim().slice(0, 300), tempMin: tMin, tempMax: tMax, gluten: d.gluten ?? '', alergicos: String(d.alergicos ?? '').trim().slice(0, 120), pesoG: int(d.pesoG ?? 0, 'Peso líquido da bandeja'), ativo: d.ativo !== false, em: ctx.em, por: ctx.por })
  },
  /** baixa a matéria-prima pelo custo médio e dá entrada no pronto com esse custo mais a embalagem. A apara fica no custo do que sobrou. */
  'producao.registrar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Produção')
    const p = prod(e, d.produtoId), f = e.fichas[p.id]; exige(f?.ativo, 'SEM_RECEITA', 'Cadastre a receita deste produto antes.')
    const de = localDe(d.de), para = localDe(d.para), qtd = int(d.qtd, 'Quantidade pronta', 1), insumos = conferirInsumos(e, p, d.insumos), extraCent = int(d.extraCent ?? 0, 'Custo de embalagem')
    exige(p.unidade === 'kg' || qtd % 1000 === 0, VI, 'Bandeja com preço fixo só aceita número inteiro.')
    conferirRendimento(e, p, qtd, insumos)
    for (const i of insumos) exige(i.qtd <= saldo(e, i.produtoId).locais[de] && i.qtd <= saldo(e, i.produtoId).qtd, 'LOCAL_SEM_SALDO', `${LOCAIS[de]} não tem essa quantidade de ${e.produtos[i.produtoId].nome}.`)
    const dia = diaDe(ctx.em), validade = d.validade || (p.validadeDias ? somaDias(dia, p.validadeDias) : null)
    exige(!validade || (/^\d{4}-\d\d-\d\d$/.test(validade) && validade >= dia), VI, 'A validade não pode ser antes de hoje.')
    const numero = ++e.cont.producao, origem = { tipo: 'producao', id: d.id }, lote = String(numero).padStart(4, '0')
    const usados = insumos.map((i) => ({ ...i, custoCent: custoDe(mover(e, ctx, { produtoId: i.produtoId, tipo: 'consumo', local: de, qtd: -i.qtd, origem })) }))
    const custoCent = usados.reduce((t, i) => t + i.custoCent, extraCent)
    const m = mover(e, ctx, { produtoId: p.id, tipo: 'producao', local: para, qtd, custoCent, origem })
    e.lotes.push({ produtoId: p.id, lote, validade, qtd, em: ctx.em, producaoId: d.id })
    return (e.producoes[d.id] = { id: d.id, numero, lote, produtoId: p.id, qtd, insumos: usados, extraCent, custoCent, de, para, validade, previstoQtd: divR(insumos.reduce((t, i) => t + i.qtd, 0) * f.rende, f.insumos.reduce((t, i) => t + i.qtd, 0)), movimentoId: m.id, estorno: null, em: ctx.em, por: ctx.por })
  },
  'producao.estornar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Estorno de produção')
    const x = e.producoes[d.producaoId] ?? falha('PRODUCAO', 'Produção não encontrada.'); exige(!x.estorno, 'JA_ESTORNADA', 'Esta produção já foi desfeita.')
    const motivo = texto(d.motivo, 'o motivo')
    exige(!e.movimentos.slice(x.movimentoId).some((m) => m.produtoId === x.produtoId), 'JA_MOVIMENTOU', 'Este produto já foi vendido ou movimentado depois. Acerte por contagem ou perda.')
    const origem = { tipo: 'producao', id: x.id }
    mover(e, ctx, { produtoId: x.produtoId, tipo: 'producao', local: x.para, qtd: -x.qtd, custoCent: x.custoCent, origem, motivo: 'Produção desfeita' })
    for (const i of x.insumos) mover(e, ctx, { produtoId: i.produtoId, tipo: 'consumo', local: x.de, qtd: i.qtd, custoCent: i.custoCent, origem, motivo: 'Produção desfeita' })
    e.lotes = e.lotes.filter((l) => l.producaoId !== x.id)
    x.estorno = { em: ctx.em, por: ctx.por, motivo }; return { numero: x.numero }
  },

  // ------------ caixa
  'caixa.abrir'(e, d, ctx) {
    int(d.fundoCent, 'Fundo de troco')
    const terminal = texto(d.terminal, 'o caixa')
    exige(!Object.values(e.sessoes).some((s) => s.terminal === terminal && !s.fechamento), 'CAIXA_JA_ABERTO', `O ${terminal} já está aberto.`)
    return (e.sessoes[d.id] = { id: d.id, numero: ++e.cont.sessao, terminal, fundoCent: d.fundoCent, abertoEm: ctx.em, abertoPor: ctx.por, movs: [], vendas: [], devolucoes: [], retirados: [], fechamento: null })
  },
  'caixa.movimentar'(e, d, ctx) {
    const s = sessaoAberta(e, d.sessaoId)
    exige(['sangria', 'suprimento'].includes(d.tipo), VI, 'Tipo inválido.')
    int(d.valorCent, 'Valor', 1)
    const m = { id: d.id, tipo: d.tipo, valorCent: d.valorCent, motivo: texto(d.motivo, 'o motivo'), em: ctx.em, por: ctx.por, autorizadoPor: ctx.autorizadoPor ?? null }
    s.movs.push(m); return m
  },
  /** itens tirados ou venda desistida antes de pagar: não mexe em nada, mas fica registrado para o gerente */
  'caixa.retirado'(e, d, ctx) {
    const s = e.sessoes[d.sessaoId] ?? falha('CAIXA_NAO_ENCONTRADO', 'Caixa não encontrado.')
    const r = { tipo: d.tipo === 'venda' ? 'venda' : 'item', valorCent: int(d.valorCent, 'Valor'), descricao: String(d.descricao ?? '').slice(0, 300), motivo: String(d.motivo ?? '').slice(0, 120), em: ctx.em, por: ctx.por, autorizadoPor: ctx.autorizadoPor ?? null }
    s.retirados.push(r); return r
  },
  'caixa.fechar'(e, d, ctx) {
    const s = sessaoAberta(e, d.sessaoId), esp = esperado(e, s.id), dif = {}
    for (const m of METODOS) { int(d.contado?.[m], `Contagem de ${m}`); dif[m] = d.contado[m] - esp.porMetodo[m] }
    s.fechamento = { em: ctx.em, por: ctx.por, contado: d.contado, esperado: esp.porMetodo, diferenca: dif, totalDiferenca: METODOS.reduce((t, m) => t + dif[m], 0), obs: String(d.obs ?? ''), autorizadoPor: ctx.autorizadoPor ?? null }
    if (METODOS.some((m) => dif[m])) pend(e, ctx, 'caixa_diferenca', `Caixa ${s.numero} fechou com diferença`, s.id)
    return s.fechamento
  },

  // ------------ venda: já aconteceu no balcão, então nunca se perde. O que estiver estranho vira pendência.
  'venda.registrar'(e, d, ctx) {
    const s = e.sessoes[d.sessaoId] ?? falha('CAIXA_NAO_ENCONTRADO', 'Abra o caixa antes de vender.')
    exige(d.itens?.length, 'SEM_ITENS', 'A venda está sem itens.')
    const itens = d.itens.map((i) => {
      const p = prod(e, i.produtoId); int(i.qtd, 'Quantidade', 1); int(i.precoCent, 'Preço', 1)
      exige(p.unidade === 'kg' || i.qtd % 1000 === 0, VI, `${p.nome} é vendido por unidade inteira.`)
      let bruto = totalItem(i.qtd, i.precoCent)
      if (i.origemPeso === 'etiqueta' && i.totalCent != null) { exige(Math.abs(i.totalCent - bruto) <= Math.ceil(i.precoCent / 1000) + 1, 'ETIQUETA_INCOERENTE', 'O valor da etiqueta não bate com o peso.'); bruto = i.totalCent }
      return { produtoId: p.id, nome: p.nome, categoria: p.categoria, unidade: p.unidade, qtd: i.qtd, precoCent: i.precoCent, ...(i.precoManual && { precoManual: true, precoTabelaCent: p.precoCent }), brutoCent: bruto, origemPeso: i.origemPeso ?? 'digitado', descontoCent: 0, devolvidoQtd: 0, devolvidoCent: 0, devolvidoCusto: 0 }
    })
    const brutoCent = itens.reduce((t, i) => t + i.brutoCent, 0), desc = int(d.descontoCent ?? 0, 'Desconto')
    exige(desc < brutoCent || desc === 0, 'DESCONTO', 'O desconto é maior que a venda.')
    if (desc * 100 > brutoCent * e.config.limiteDescontoPct) exigeGerente(e, ctx, 'Desconto')
    let ac = 0, dado = 0 // rateia o desconto sem perder centavo
    for (const i of itens) { ac += i.brutoCent; const ate = divR(desc * ac, brutoCent); i.descontoCent = ate - dado; dado = ate; i.totalCent = i.brutoCent - i.descontoCent }
    const totalCent = brutoCent - desc
    const pagamentos = (d.pagamentos ?? []).map((p) => { exige(METODOS.includes(p.metodo), VI, SEM_FORMA); return { metodo: p.metodo, valorCent: int(p.valorCent, 'Pagamento', 1), confirmacao: p.metodo === 'dinheiro' ? 'gaveta' : 'manual', nsu: String(p.nsu ?? '') } })
    const pago = pagamentos.reduce((t, p) => t + p.valorCent, 0), din = pagamentos.filter((p) => p.metodo === 'dinheiro').reduce((t, p) => t + p.valorCent, 0)
    exige(pago >= totalCent, 'PAGAMENTO_MENOR', 'O pagamento é menor que o total.')
    const trocoCent = pago - totalCent
    exige(trocoCent <= din, 'TROCO', 'Só há troco de pagamento em dinheiro.')
    const v = { id: d.id, numero: texto(d.numero, 'o número da venda'), sessaoId: s.id, terminal: s.terminal, itens, brutoCent, descontoCent: desc, totalCent, pagamentos, trocoCent, em: ctx.em, por: ctx.por, autorizadoPor: ctx.autorizadoPor ?? (desc ? ctx.por : null), motivo: String(d.motivo ?? '').slice(0, 200), recebidaEm: ctx.recebidoEm, fiscal: { status: e.config.fiscal === 'simulado' ? 'pendente' : 'nao_emitido', simulado: e.config.fiscal === 'simulado', historico: [] } }
    exige(!s.vendas.some((id) => e.vendas[id].numero === v.numero), 'NUMERO_REPETIDO', 'Número de venda repetido neste caixa.')
    for (const i of itens) {
      const m = mover(e, ctx, { produtoId: i.produtoId, tipo: 'venda', qtd: -i.qtd, origem: { tipo: 'venda', id: v.id } })
      i.custoCent = custoDe(m)
      const p = e.produtos[i.produtoId], vig = [...p.historicoPreco].reverse().find((h) => h.em <= ctx.em) ?? p.historicoPreco[0]
      const pr = i.precoManual || !vig || i.precoCent >= vig.precoCent ? null : promoRecente(e, p.id, i.precoCent, Date.parse(ctx.em) - e.config.horasOffline * 3600e3, ctx.em)
      if (pr) { i.promocaoId = pr.id; i.precoCheioCent = vig.precoCent }
      if (vig && vig.precoCent !== i.precoCent && !i.precoManual && !pr) pend(e, ctx, 'preco_diferente', `${p.nome}: vendido a preço diferente do cadastro na venda ${v.numero}`, v.id)
      if (m.saldo < 0) pend(e, ctx, 'estoque_negativo', `${p.nome} ficou negativo na venda ${v.numero}`, p.id)
    }
    if (d.v >= 2 && e.config.pesoDigitado === 'gerente' && nivel(e, ctx.autorizadoPor ?? ctx.por) < 2 && itens.some((i) => i.unidade === 'kg' && i.origemPeso === 'digitado')) pend(e, ctx, 'peso_digitado', `Venda ${v.numero} teve peso digitado sem autorização`, v.id)
    if (s.fechamento) pend(e, ctx, 'venda_tardia', `Venda ${v.numero} chegou depois do fechamento do caixa ${s.numero}`, v.id)
    s.vendas.push(v.id); e.vendas[v.id] = v
    return { numero: v.numero, totalCent, trocoCent }
  },
  'venda.devolver'(e, d, ctx) {
    exigeGerente(e, ctx, 'Cancelamento ou devolução')
    const v = e.vendas[d.vendaId] ?? falha('VENDA', 'Venda não encontrada.'), s = sessaoAberta(e, d.sessaoId)
    const motivo = texto(d.motivo, 'o motivo')
    const pedidos = d.tudo ? v.itens.map((i, n) => ({ item: n, qtd: i.qtd - i.devolvidoQtd, destino: d.destino ?? 'estoque' })).filter((x) => x.qtd > 0) : d.itens
    exige(pedidos?.length, 'SEM_ITENS', 'Não há o que devolver nesta venda.')
    const visto = new Set()
    for (const x of pedidos) { const i = v.itens[x.item]; exige(i && !visto.has(x.item), 'ITEM', 'Item inválido.'); visto.add(x.item); int(x.qtd, 'Quantidade', 1); exige(x.qtd <= i.qtd - i.devolvidoQtd, 'DEVOLUCAO_MAIOR', `Só restam ${(i.qtd - i.devolvidoQtd) / 1000} de ${i.nome} para devolver.`); exige(i.unidade === 'kg' || x.qtd % 1000 === 0, VI, 'Quantidade inteira.') }
    const calc = pedidos.map((x) => { const i = v.itens[x.item], q = i.devolvidoQtd + x.qtd; return { ...x, valorCent: divR(i.totalCent * q, i.qtd) - i.devolvidoCent, custoCent: divR(i.custoCent * q, i.qtd) - i.devolvidoCusto } })
    const totalCent = calc.reduce((t, x) => t + x.valorCent, 0)
    const estornos = d.estornos ?? [{ metodo: 'dinheiro', valorCent: totalCent }]
    for (const x of estornos) { exige(METODOS.includes(x.metodo), VI, 'Forma inválida.'); int(x.valorCent, 'Estorno') }
    exige(estornos.reduce((t, x) => t + x.valorCent, 0) === totalCent, 'ESTORNO', 'O estorno deve somar o valor devolvido.')
    const itens = calc.map((x) => {
      const i = v.itens[x.item]
      i.devolvidoQtd += x.qtd; i.devolvidoCent += x.valorCent; i.devolvidoCusto += x.custoCent
      mover(e, ctx, { produtoId: i.produtoId, tipo: 'devolucao', qtd: x.qtd, custoCent: x.custoCent, origem: { tipo: 'devolucao', id: d.id } })
      if (x.destino === 'descarte') mover(e, ctx, { produtoId: i.produtoId, tipo: 'perda', qtd: -x.qtd, custoCent: x.custoCent, origem: { tipo: 'devolucao', id: d.id }, motivo: 'Devolução sem reuso' })
      return { ...x, produtoId: i.produtoId }
    })
    const dv = e.devolucoes[d.id] = { id: d.id, numero: ++e.cont.devolucao, vendaId: v.id, sessaoId: s.id, itens, totalCent, estornos, motivo, em: ctx.em, por: ctx.por, autorizadoPor: ctx.autorizadoPor ?? ctx.por }
    s.devolucoes.push(dv.id)
    if (estornos.some((x) => x.metodo !== 'dinheiro' && x.valorCent)) pend(e, ctx, 'estorno_maquininha', `Conferir estorno eletrônico da venda ${v.numero}`, dv.id)
    if (['autorizado', 'contingencia'].includes(v.fiscal.status)) pend(e, ctx, 'fiscal_devolucao', `Venda ${v.numero} tem nota: tratar cancelamento ou devolução fiscal`, v.id)
    return { numero: dv.numero, totalCent }
  },
  /** Situação do documento fiscal. Independente do pagamento e da sincronização. */
  'fiscal.registrar'(e, d, ctx) {
    exigeGerente(e, ctx, 'Fila fiscal')
    const v = e.vendas[d.vendaId] ?? falha('VENDA', 'Venda não encontrada.')
    exige(d.simulado === true && e.config.fiscal === 'simulado', 'FISCAL_NAO_HOMOLOGADO', 'Emissão real ainda não está ligada: falta o integrador homologado.')
    const pode = { nao_emitido: ['pendente'], pendente: ['autorizado', 'rejeitado', 'contingencia'], contingencia: ['autorizado', 'rejeitado'], rejeitado: ['pendente'], autorizado: [] }
    exige(pode[v.fiscal.status].includes(d.status), 'FISCAL_TRANSICAO', `A nota está como "${v.fiscal.status}" e não pode ir para "${d.status}".`)
    v.fiscal.status = d.status; v.fiscal.simulado = true
    v.fiscal.historico.push({ status: d.status, motivo: String(d.motivo ?? ''), em: ctx.em, por: ctx.por })
    return v.fiscal
  },
  'pendencia.resolver'(e, d, ctx) {
    exigeGerente(e, ctx, 'Pendência')
    const p = e.pendencias.find((x) => x.id === d.pendenciaId) ?? falha('PENDENCIA', 'Pendência não encontrada.')
    exige(!p.resolvida, 'JA_RESOLVIDA', 'Já resolvida.')
    p.resolvida = { em: ctx.em, por: ctx.por, obs: String(d.obs ?? '') }; return p
  },
}

const obj = (x) => x && typeof x === 'object' && !Array.isArray(x)
const forma = (cmd) => { exige(obj(cmd) && typeof cmd.tipo === 'string' && (cmd.dados === undefined || obj(cmd.dados)), 'COMANDO', 'Envio inválido.'); for (const k of ['itens', 'pagamentos', 'estornos', 'embalagens', 'insumos']) { const l = cmd.dados?.[k]; exige(l === undefined || (Array.isArray(l) && l.length <= 500 && l.every(obj)), 'COMANDO', 'Envio inválido.') } }
/** Conferência feita na chegada, antes de gravar. Fica fora do replay: o histórico já aceito não é julgado de novo. */
export function conferirChegada(e, cmd, { terminal } = {}) {
  forma(cmd)
  if (e.comandos[cmd.id]) return // reenvio: já foi conferido
  const d = cmd.dados ?? {}, c = e.config, u = e.usuarios[cmd.por], manda = nivel(e, cmd.autorizadoPor ?? cmd.por) >= 2, sess = e.sessoes[d.sessaoId]
  if (cmd.tipo === 'produto.salvar') { // o código principal não muda depois de criado: etiquetas já impressas dependem dele
    const v = e.produtos[d.id], b = String(d.barras ?? '').trim()
    exige(!v || d.plu === undefined || Number(d.plu) === Number(v.plu), 'CODIGO_FIXO', `O código de ${v?.nome} é ${v?.plu} e não muda.`)
    exige(!b || b === v?.barras || /^\d{6,14}$/.test(b), VI, 'O código de barras tem de 6 a 14 números.')
  }
  const doCaixa = cmd.tipo.startsWith('caixa.') || cmd.tipo === 'venda.registrar'
  if (doCaixa) {
    const t = cmd.tipo === 'caixa.abrir' ? d.terminal : sess?.terminal
    exige(!terminal || !t || t === terminal, 'OUTRO_CAIXA', 'Este aparelho não pode mexer em outro caixa.')
    exige(!u?.terminais?.length || !t || u.terminais.includes(t), SP, `${u?.nome} não trabalha no ${t}.`)
  }
  if (['caixa.abrir', 'caixa.fechar'].includes(cmd.tipo) && c.pinCaixa) exige(cmd.autorizadoPor, 'PIN_PROPRIO', 'Confirme com o seu PIN.')
  if (cmd.tipo === 'caixa.movimentar' && d.tipo === 'sangria' && c.sangriaGerente) exige(manda, SP, 'Sangria precisa de autorização do gerente.')
  if (cmd.tipo === 'caixa.retirado' && c.pinRetirar) exige(manda, SP, 'Tirar item ou cancelar a venda precisa de autorização do gerente.')
  if (cmd.tipo === 'caixa.fechar' && sess && !sess.fechamento && c.limiteDiferencaCent > 0) {
    const x = esperado(e, sess.id).porMetodo, passou = METODOS.some((m) => Math.abs((d.contado?.[m] ?? 0) - x[m]) > c.limiteDiferencaCent)
    exige(!passou || (manda && String(d.obs ?? '').trim()), 'DIVERGENCIA', 'A contagem não fecha com o sistema. Conte de novo ou justifique e chame o gerente.')
  }
  if (cmd.tipo === 'venda.registrar') conferirPrecos(e, cmd, manda)
}
/** Preço manual e desconto valem juntos: dividir o abatimento em várias ações não escapa do limite. Acima do teto, nem gerente. */
export function conferirPrecos(e, cmd, manda) {
  const d = cmd.dados, c = e.config, desde = Date.parse(cmd.em) - c.horasOffline * 3600e3, ls = []
  for (const i of d.itens ?? []) {
    const p = e.produtos[i.produtoId]; if (!p || !Number.isSafeInteger(i.qtd) || !Number.isSafeInteger(i.precoCent)) continue
    // vale o preço de agora ou um que valeu nas últimas horas (o caixa podia estar sem rede)
    const h = p.historicoPreco, deTabela = h.some((x, n) => x.precoCent === i.precoCent && (n === h.length - 1 || Date.parse(h[n + 1].em) >= desde)) || !!promoRecente(e, p.id, i.precoCent, desde, cmd.em)
    let tab = i.precoCent
    if (!deTabela) {
      exige(i.precoManual, 'PRECO_NAO_AUTORIZADO', `O preço de ${p.nome} não confere com o cadastro.`)
      exige(c.precoManual, 'TETO', 'A loja não permite mudar preço no caixa.')
      tab = Math.min(p.precoCent, promoEm(Object.values(e.promocoes), p.id, cmd.em)?.precoCent ?? Infinity)
      exige(Math.abs(i.precoCent - tab) * 100 <= tab * c.variacaoPrecoPct, 'TETO', `${p.nome}: o preço só pode variar até ${c.variacaoPrecoPct}% do cadastro.`)
      exige(manda, SP, 'Mudar preço precisa de autorização do gerente.')
    }
    exige(!p.precoMinCent || i.precoCent >= p.precoMinCent, 'TETO', `${p.nome} não pode sair por menos de ${(p.precoMinCent / 100).toFixed(2).replace('.', ',')}.`)
    const bruto = i.origemPeso === 'etiqueta' && Number.isSafeInteger(i.totalCent) ? i.totalCent : totalItem(i.qtd, i.precoCent)
    ls.push({ p, bruto, tabela: tab === i.precoCent ? bruto : totalItem(i.qtd, tab) })
  }
  const desc = d.descontoCent ?? 0, bruto = ls.reduce((t, l) => t + l.bruto, 0), tabela = ls.reduce((t, l) => t + l.tabela, 0), efetivo = tabela - bruto + desc
  if (desc) exige(c.descontoManual, 'TETO', 'A loja não permite desconto manual.')
  exige(efetivo <= 0 || efetivo * 100 <= tabela * c.tetoDescontoPct, 'TETO', `O desconto passa do teto da loja (${c.tetoDescontoPct}%).`)
  for (const l of ls) { const x = l.tabela - l.bruto + (bruto ? (desc * l.bruto) / bruto : 0); exige(x <= 0 || x * 100 <= l.tabela * c.tetoItemPct + 100, 'TETO', `${l.p.nome}: o desconto passa do teto por item (${c.tetoItemPct}%).`) }
  exige(efetivo <= 0 || efetivo * 100 <= tabela * c.limiteDescontoPct || manda, SP, 'Este desconto precisa de autorização do gerente.')
}

/** cmd = {id, tipo, em, por, autorizadoPor?, dados}. Lança Erro sem alterar o estado quando recusa. */
export function executar(e, cmd) {
  exige(cmd && /^[\w-]{8,64}$/.test(cmd.id ?? ''), 'COMANDO', 'Comando sem identificação.')
  forma(cmd)
  const f = Object.hasOwn(C, cmd.tipo) ? C[cmd.tipo] : falha('COMANDO', 'Operação desconhecida.')
  exige(!Number.isNaN(Date.parse(cmd.em)), 'COMANDO', 'Data inválida.')
  const h = hash(cmd.tipo + canon(cmd.dados)), ja = e.comandos[cmd.id]
  if (ja) { exige(ja.h === h, 'ID_REUTILIZADO', 'Este identificador já foi usado em outra operação.'); return { repetido: true, resultado: ja.r } }
  const inicial = Object.keys(e.usuarios).length === 0 && cmd.tipo === 'usuario.salvar'
  exige(inicial || nivel(e, cmd.por) >= 1 || (cmd.sinc === true && e.usuarios[cmd.por]), SP, 'Entre com um usuário ativo.')
  const ctx = { em: new Date(cmd.em).toISOString(), recebidoEm: cmd.recebidoEm ?? cmd.em, por: cmd.por, autorizadoPor: cmd.autorizadoPor }
  let r; confia = cmd.sinc === true; try { r = f(e, { ...cmd.dados, id: cmd.dados?.id ?? cmd.id }, ctx) } finally { confia = false }
  e.comandos[cmd.id] = { h, r: r === undefined ? null : JSON.parse(JSON.stringify(r)) }
  e.seq++
  return { repetido: false, resultado: e.comandos[cmd.id].r }
}
