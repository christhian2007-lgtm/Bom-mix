// Massa FICTÍCIA para o piloto: 4 semanas de loja. Mesma semente = mesmos números.
import { executar, novoEstado, somaDias, diaDe, diaSemana, totalItem, esperado, MOTIVOS_PERDA } from '../public/nucleo/motor.js'
import { consultar } from '../public/nucleo/consultas.js'
const P = [ // plu, nome, categoria, un, preço, custo por emb., embalagem, conteúdo, validade, cobertura, venda/dia, ncm
  [1, 'Banana prata', 'Frutas', 'kg', 699, 7000, 'caixa', 20000, 4, 2, 24000], [2, 'Tomate', 'Legumes', 'kg', 699, 8000, 'caixa', 18000, 5, 2, 16000],
  [3, 'Batata inglesa', 'Legumes', 'kg', 549, 14500, 'saco', 50000, 12, 4, 22000], [4, 'Cebola', 'Legumes', 'kg', 499, 5200, 'saco', 20000, 14, 4, 13000],
  [5, 'Maçã gala', 'Frutas', 'kg', 1199, 12600, 'caixa', 18000, 10, 3, 8000], [6, 'Laranja pera', 'Frutas', 'kg', 449, 5600, 'caixa', 22000, 8, 3, 17000],
  [7, 'Mamão formosa', 'Frutas', 'kg', 799, 7200, 'caixa', 16000, 4, 2, 9000], [8, 'Cenoura', 'Legumes', 'kg', 599, 6400, 'caixa', 20000, 8, 3, 9000],
  [9, 'Limão taiti', 'Frutas', 'kg', 599, 6200, 'caixa', 20000, 10, 3, 6000], [10, 'Melancia', 'Frutas', 'kg', 299, 9000, 'fardo', 60000, 6, 3, 21000],
  [11, 'Alface crespa', 'Folhas', 'un', 299, 1900, 'engradado', 12000, 2, 1, 22000], [12, 'Couve (maço)', 'Folhas', 'un', 299, 1700, 'engradado', 12000, 2, 1, 14000],
  [13, 'Cheiro-verde (maço)', 'Folhas', 'un', 250, 1500, 'engradado', 12000, 2, 1, 19000], [14, 'Ovos brancos 30 un', 'Ovos', 'un', 2199, 18600, 'caixa', 12000, 20, 4, 9000],
  [15, 'Abacaxi', 'Frutas', 'un', 699, 4400, 'caixa', 10000, 5, 2, 7000], [16, 'Alho', 'Legumes', 'kg', 2990, 19000, 'caixa', 10000, 30, 4, 1500],
  [17, 'Pimentão verde', 'Legumes', 'kg', 799, 4600, 'caixa', 10000, 5, 2, 3500], [18, 'Morango (bandeja)', 'Frutas', 'un', 899, 2200, 'caixa', 4000, 2, 1, 6000],
]
export function semear(hoje = diaDe(Date.now()), diasQtd = 28) {
  let s = 20270112; const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32), cmds = [], e = novoEstado(); let n = 0
  const faz = (tipo, dados, em, por = 'u-ger') => { const c = { id: 'demo-' + String(++n).padStart(6, '0'), tipo, dados, em, por }; const r = executar(e, c).resultado; cmds.push(c); return r }
  const T = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00-03:00') + (h * 60 + m) * 60e3).toISOString()
  const ini = somaDias(hoje, -diasQtd), t0 = T(ini, 5)
  for (const [id, codigo, nome, papel] of [['u-adm', '001', 'Administração', 'admin'], ['u-ger', '002', 'Gerente teste', 'gerente'], ['u-op', '003', 'Operador teste', 'operador']]) faz('usuario.salvar', { id, codigo, nome, papel }, t0, 'u-adm')
  for (const [id, nome, cnpj] of [['f-1', 'Box Exemplo Frutas (fictício)', '11222333000181'], ['f-2', 'Sítio Exemplo Folhas (fictício)', ''], ['f-3', 'Granja Exemplo (fictícia)', '']]) faz('fornecedor.salvar', { id, nome, cnpj }, t0)
  faz('config.salvar', { fiscal: 'simulado' }, t0, 'u-adm')
  for (const [plu, nome, categoria, unidade, precoCent, , emb, qtd, validadeDias, coberturaDias] of P) faz('produto.salvar', { id: 'p-' + plu, plu: String(plu), nome, categoria, unidade, precoCent, validadeDias, coberturaDias, embalagens: [{ nome: emb, qtd }] }, t0)
  const peso = [1.25, .7, .8, .9, 1, 1.25, 1.6], forn = (c) => c === 'Folhas' ? 'f-2' : c === 'Ovos' ? 'f-3' : 'f-1'
  let num = 0
  for (let d = ini; d <= hoje; d = somaDias(d, 1)) {
    const f = peso[diaSemana(d)], entradas = {}, atual = d === hoje
    for (const [plu, , cat, un, , custo, , qtd, , cob, media] of P) {
      const id = 'p-' + plu, tem = e.saldos[id]?.qtd ?? 0, alvo = media * f * (cob + .25)
      if (tem < media * f * 1.05) { const c = Math.max(1, Math.ceil((alvo - tem) / qtd)), real = un === 'kg' ? Math.round((c * qtd * (.965 + rnd() * .05)) / 10) * 10 : c * qtd; (entradas[forn(cat)] ??= []).push({ produtoId: id, embalagens: c, previsto: c * qtd, qtd: real, custoCent: Math.round(c * custo * (.94 + rnd() * .12)) }) }
    }
    const ses = faz('caixa.abrir', { terminal: 'Caixa 1', fundoCent: 15000 }, T(d, 6, 40), 'u-op').id
    for (const [fornecedorId, itens] of Object.entries(entradas)) faz('compra.receber', { fornecedorId, itens, local: 'deposito', pagamento: { forma: 'pix' } }, T(d, 6, 50))
    const repor = (alvo, em) => { const itens = P.map(([plu, , , un, , , , , , , media]) => { const l = e.saldos['p-' + plu]?.locais; if (!l) return null; const q = Math.min(l.deposito, Math.max(0, Math.ceil((media * f * alvo - l.loja) / 1000) * 1000)); return { produtoId: 'p-' + plu, qtd: un === 'un' ? Math.floor(q / 1000) * 1000 : q } }).filter((i) => i?.qtd > 0); if (itens.length) faz('estoque.transferir', { de: 'deposito', para: 'loja', itens }, em, 'u-op') }
    repor(.8, T(d, 6, 55))
    const pesoTot = P.reduce((t, p) => t + p[10], 0), cupons = Math.round((atual ? 14 : 34) * f), quer = {}
    for (const p of P) quer[p[0]] = p[10] * f * (.8 + rnd() * .4) * (atual ? .4 : 1)
    for (let k = 0; k < cupons; k++) {
      const itens = []; if (k === Math.floor(cupons / 2)) repor(.8, T(d, 7, Math.round((k / cupons) * (atual ? 150 : 720)) - 1))
      for (const [plu, , , un, precoCent] of P) if (rnd() < .3 && quer[plu] > 0) {
        const tem = Math.max(0, e.saldos['p-' + plu]?.locais.loja ?? 0), ja = (quer[plu] / cupons / .3) * (.5 + rnd())
        let q = un === 'kg' ? Math.round(ja / 2) * 2 : Math.max(1, Math.round(ja / 1000)) * 1000; q = Math.min(q, un === 'kg' ? tem : Math.floor(tem / 1000) * 1000)
        if (q > 0) itens.push({ produtoId: 'p-' + plu, qtd: q, precoCent, origemPeso: un === 'kg' ? 'balanca' : 'digitado' })
      }
      if (!itens.length) continue
      const tot = itens.reduce((t, i) => t + totalItem(i.qtd, i.precoCent), 0), r = rnd(), metodo = r < .34 ? 'dinheiro' : r < .7 ? 'pix' : r < .88 ? 'debito' : 'credito'
      const v = faz('venda.registrar', { sessaoId: ses, numero: '01' + String(++num).padStart(6, '0'), itens, pagamentos: [{ metodo, valorCent: metodo === 'dinheiro' ? Math.ceil(tot / 500) * 500 : tot }] }, T(d, 7, Math.round((k / cupons) * (atual ? 150 : 720))), 'u-op')
      const vid = cmds.at(-1).id; if (!atual || k < cupons - 3) faz('fiscal.registrar', { vendaId: vid, status: 'autorizado', simulado: true }, T(d, 7, Math.round((k / cupons) * (atual ? 150 : 720)) + 1))
    }
    if (!atual) {
      const pend = Object.keys(e.saldos).filter((id) => e.saldos[id].locais.loja > 0)
      for (const id of pend) { const p = P.find((x) => 'p-' + x[0] === id), folha = p[2] === 'Folhas' || p[7] / p[10] > 3; if (rnd() < (folha ? .55 : .22)) { const q = Math.min(e.saldos[id].locais.loja, p[3] === 'kg' ? Math.round((p[10] * (.03 + rnd() * .06)) / 10) * 10 : 1000 * Math.ceil(rnd() * (folha ? 3 : 1))); if (q > 0 && (p[3] === 'kg' || e.saldos[id].qtd % 1000 === 0)) faz('estoque.perda', { local: 'loja', produtoId: id, qtd: q, motivo: MOTIVOS_PERDA[Math.floor(rnd() * 3)] }, T(d, 19, 30), 'u-op') } }
      faz('caixa.movimentar', { sessaoId: ses, tipo: 'sangria', valorCent: 20000, motivo: 'Segurança' }, T(d, 16), 'u-op')
      const x = esperado(e, ses).porMetodo, dif = d === somaDias(hoje, -1) ? -250 : 0
      faz('caixa.fechar', { sessaoId: ses, contado: { ...x, dinheiro: x.dinheiro + dif } }, T(d, 20), 'u-op')
    } else { // hoje: caixa segue aberto e há um pedido confirmado para amanhã
      const l = consultar(e, 'sugestao', { hoje }).linhas.filter((x) => ['p-3', 'p-14'].includes(x.produtoId))
      faz('pedido.criar', { fornecedorId: 'f-1', confirmado: true, entrega: somaDias(hoje, 1), itens: l.map((x) => ({ produtoId: x.produtoId, embalagem: x.embalagem, embalagens: 1, qtdPorEmb: x.qtdPorEmb, custoEmbCent: x.custoEmbCent })) }, T(d, 9, 45))
    }
  }
  return { cmds, estado: e }
}
