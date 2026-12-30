// Leitura do XML da NF-e do fornecedor. Só extrai dados: não valida assinatura nem consulta a SEFAZ.
const tag = (x, t) => { const m = x?.match(new RegExp(`<(?:\\w+:)?${t}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${t}>`)); return m ? m[1] : '' }
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const txt = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x?[\da-f]+|\w+);/gi, (m, c) => c[0] === '#' ? String.fromCodePoint(c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : +c.slice(1)) : ENT[c] ?? m).trim()
/** decimal do XML ("80.0000") → inteiro na escala pedida, sem passar por ponto flutuante */
export function decimal(s, casas) {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(String(s).trim()); if (!m) return 0
  const f = (m[2] ?? '').padEnd(casas + 1, '0'); return Number(m[1] + f.slice(0, casas)) + (Number(f[casas]) >= 5 ? 1 : 0)
}
export function chaveValida(c) {
  if (!/^\d{44}$/.test(c)) return false
  let s = 0, p = 2; for (let i = 42; i >= 0; i--) { s += c[i] * p; p = p === 9 ? 2 : p + 1 }
  const r = s % 11; return Number(c[43]) === (r < 2 ? 0 : 11 - r)
}
export function lerNFe(xml) {
  if (xml.length > 5e6) throw new Error('Arquivo grande demais para uma nota.')
  const chave = (/Id="NFe(\d{44})"/.exec(xml) ?? [])[1]
  if (!chave || !chaveValida(chave)) throw new Error('Este arquivo não parece ser o XML de uma NF-e válida.')
  const emit = tag(xml, 'emit'), ide = tag(xml, 'ide'), total = tag(tag(xml, 'total'), 'ICMSTot')
  const itens = [...xml.matchAll(/<(?:\w+:)?det\s[^>]*>([\s\S]*?)<\/(?:\w+:)?det>/g)].map((m) => {
    const p = tag(m[1], 'prod'), c = (t) => decimal(tag(p, t) || '0', 2), ean = txt(tag(p, 'cEAN'))
    return { codigo: txt(tag(p, 'cProd')), ean: /^\d+$/.test(ean) ? ean : '', descricao: txt(tag(p, 'xProd')), ncm: txt(tag(p, 'NCM')), unidade: txt(tag(p, 'uCom')).toUpperCase(), qtd: decimal(tag(p, 'qCom'), 3), valorCent: c('vProd') + c('vFrete') + c('vOutro') + c('vSeg') - c('vDesc') }
  })
  if (!itens.length) throw new Error('A nota não tem itens.')
  return { chave, numero: txt(tag(ide, 'nNF')), emissao: txt(tag(ide, 'dhEmi')).slice(0, 10), cnpj: txt(tag(emit, 'CNPJ') || tag(emit, 'CPF')), emitente: txt(tag(emit, 'xNome')), totalCent: decimal(tag(total, 'vNF'), 2), itens }
}
