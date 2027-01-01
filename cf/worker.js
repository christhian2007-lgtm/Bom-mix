import { foto } from './foto.js'
// Endereço fixo do Mega Hortifruti: entrega as telas e repassa /api e /imagem ao servidor. Não guarda chave nenhuma.
const LENTAS = new Set(['/api/entrar', '/api/mfa', '/api/instalar', '/api/vincular', '/api/autorizar'])
const json = (o, status) => Response.json(o, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
export default {
  async fetch(req, env) {
    const u = new URL(req.url), api = u.pathname.startsWith('/api/'), fot = u.pathname.startsWith('/foto/'), img = /^\/imagem\/[a-f0-9]{64}\.jpg$/.test(u.pathname)
    if (!api && !img && !fot) return env.ASSETS.fetch(req)
    if (!['GET', 'POST'].includes(req.method)) return json({ erro: 'Método não permitido.' }, 405)
    if (fot && !req.headers.get('origin')) return json({ erro: 'Origem não permitida.' }, 403)
    const origem = req.headers.get('origin'); if (origem && origem !== u.origin) return json({ erro: 'Origem não permitida.' }, 403)
    if (fot) return foto(req, env, u.pathname.slice(6))
    const ip = req.headers.get('cf-connecting-ip') ?? ''
    if (LENTAS.has(u.pathname) && env.ENTRADA && !(await env.ENTRADA.limit({ key: ip })).success) return json({ erro: 'Muitas tentativas. Aguarde um minuto.', codigo: 'BLOQUEADO' }, 429)
    const h = new Headers({ 'x-ip': ip }); for (const k of ['content-type', 'x-aparelho', 'x-vinculo']) { const v = req.headers.get(k); if (v) h.set(k, v) } const s = req.headers.get('authorization'); if (s) h.set('x-sessao', s)
    try {
      const r = await fetch(`${env.SERVIDOR}/functions/v1/api/${u.pathname.replace(/^\/(api\/)?/, '')}`, { method: req.method, headers: h, body: req.method === 'POST' ? req.body : undefined, signal: AbortSignal.timeout(25000) })
      const n = new Headers({ 'content-type': r.headers.get('content-type') ?? 'application/json', 'cache-control': r.headers.get('cache-control') ?? 'no-store', 'x-content-type-options': 'nosniff' }); return new Response(r.body, { status: r.status, headers: n })
    } catch { return json({ erro: 'O servidor online não respondeu.' }, 502) }
  },
}
