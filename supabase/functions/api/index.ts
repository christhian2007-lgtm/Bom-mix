// Porta de entrada do Mega Hortifruti online. central.js é gerado por "node ferramentas/juntar-funcao.js".
// @ts-ignore arquivo gerado
import { criarCentral } from './central.js'
const url = Deno.env.get('SUPABASE_URL')!, novas = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'), chave: string = novas.default ?? Object.values(novas)[0] ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const cab: Record<string, string> = { apikey: chave, 'content-type': 'application/json', ...(chave.startsWith('eyJ') ? { authorization: 'Bearer ' + chave } : {}) }
const rpc = async (nome: string, args: unknown) => {
  const r = await fetch(`${url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: cab, body: JSON.stringify(args), signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error(`${nome}: ${r.status} ${(await r.text()).slice(0, 200)}`)
  return r.status === 204 ? null : await r.json()
}
const tratar = criarCentral({ rpc })
const seguro = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
Deno.serve(async (req: Request) => {
  const rota = new URL(req.url).pathname.replace(/^\/(functions\/v1\/)?api\/?/, ''), h = req.headers
  let corpo: unknown = {}
  if (req.method === 'POST') { const t = await req.text(); if (t.length > 6e6) return Response.json({ erro: 'Envio grande demais.' }, { status: 413, headers: seguro }); try { corpo = JSON.parse(t || '{}') } catch { return Response.json({ erro: 'Envio inválido.' }, { status: 400, headers: seguro }) } }
  const r = await tratar({ metodo: req.method, rota, corpo, token: /^Bearer (.+)$/.exec(h.get('x-sessao') ?? '')?.[1], aparelho: h.get('x-aparelho'), vinculo: h.get('x-vinculo'), ip: h.get('x-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() })
  if (r.jpeg) return new Response(r.jpeg, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
  return Response.json(r.corpo, { status: r.status, headers: seguro })
})
