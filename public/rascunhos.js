// Mega Hortifruti · guarda o que está sendo digitado, neste aparelho, até salvar. Volta depois de queda, sessão vencida ou atualização.
// Nunca guarda senha, PIN nem arquivo. Some ao salvar, ao descartar ou em 24 horas. Cada pessoa só vê o que é dela.
import { guardaSegura, guardaJson } from './api.js'
const K = 'bommix.rascunhos', DIA = 24 * 3600e3, G = guardaSegura
export const contexto = { dono: null, atual: null, auto: null } // quem está usando, qual botão abriu a janela e qual rascunho volta sem perguntar
const ler = () => guardaJson(G, K, []).filter((r) => Date.now() - r.em < DIA), gravar = (l) => { try { l.length ? G.setItem(K, JSON.stringify(l.slice(-12))) : G.removeItem(K) } catch { /* sem espaço: segue sem rascunho */ } }
export const doDono = () => ler().filter((r) => r.dono === contexto.dono).reverse()
export const achar = (chave) => ler().find((r) => r.chave === chave)
export const apagar = (chave) => gravar(ler().filter((r) => r.chave !== chave))
export const mudar = (chave, m) => gravar(ler().map((r) => (r.chave === chave ? { ...r, ...m } : r)))
export const chaveDe = (titulo, abrir) => [contexto.dono, abrir?.hash, abrir?.a, abrir?.d?.id ?? abrir?.d?.d ?? '', titulo].join('|')
const campos = (f) => [...f.elements].filter((e) => e.name && !['password', 'file', 'submit', 'button', 'hidden'].includes(e.type))
export const copiar = (f) => campos(f).map((e) => (/checkbox|radio/.test(e.type) ? [e.name, e.checked, 1, e.value] : [e.name, e.value]))
export const guardar = (r) => gravar([...ler().filter((x) => x.chave !== r.chave), { ...r, dono: contexto.dono, em: Date.now() }])
export function devolver(f, l) { for (const [n, v, m, op] of l) for (const e of campos(f)) if (e.name === n && !!m === /checkbox|radio/.test(e.type)) { if (m) { if (e.type !== 'radio' || e.value === op) e.checked = v } else if (e.tagName !== 'SELECT' || [...e.options].some((o) => o.value === v)) e.value = v } for (const n of new Set(l.map((x) => x[0]))) [...f.elements].find((e) => e.name === n)?.dispatchEvent(new Event('input', { bubbles: true })) }
export const temCampos = (f) => campos(f).length > 0
