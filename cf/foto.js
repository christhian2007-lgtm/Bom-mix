// Fotos dos cartazes: busca em acervo livre (Wikimedia Commons, só CC0 e domínio público) e IA de imagem da Cloudflare (cota grátis do dia).
// Só gerente ou administrador com sessão aberta usa. Nenhuma chave: a IA é um recurso da própria publicação.
const MODELO = '@cf/black-forest-labs/flux-2-klein-4b', LIVRE = /^(cc0|public domain|pd\b|cc-zero|no restrictions)/i
const erro = (m, s = 400) => Response.json({ erro: m }, { status: s, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
const limpa = (s, n = 80) => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ,()-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const UA = { 'user-agent': 'MegaHortifruti/1.0 (cartazes da loja; https://bom-mix.christhian-2007.workers.dev)' }

/** quem responde se a pessoa pode é o servidor: operador não consulta a configuração */
async function podeUsar(req, env) {
  const s = req.headers.get('authorization'), a = req.headers.get('x-aparelho'); if (!s) return false
  const r = await fetch(`${env.SERVIDOR}/functions/v1/api/consultar`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-sessao': s, 'x-ip': req.headers.get('cf-connecting-ip') ?? '', ...(a && { 'x-aparelho': a }) }, body: '{"nome":"configuracao"}', signal: AbortSignal.timeout(12000) }); await r.body?.cancel(); return r.ok
}
async function buscar(q) {
  const u = new URL('https://commons.wikimedia.org/w/api.php'); for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrnamespace: '6', gsrlimit: '24', gsrsearch: `${q} filetype:bitmap haswbstatement:P275=Q6938433|P6216=Q19652 -painting -drawing -NYPL -stamp -plate`, prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '330', iiextmetadatafilter: 'LicenseShortName' })) u.searchParams.set(k, v)
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) }), j = await r.json(); if (j.error) return erro('A busca de fotos está ocupada. Tente de novo em instantes.', 503)
  const l = (j.query?.pages ?? []).sort((a, b) => a.index - b.index).map((p) => ({ p, i: p.imageinfo?.[0] })).filter(({ i }) => i && /^image\/(jpeg|png|webp)$/.test(i.mime) && LIVRE.test(i.extmetadata?.LicenseShortName?.value ?? '')).slice(0, 12)
  return Response.json({ fotos: l.map(({ p, i }) => ({ t: p.title.replace(/^File:|\.\w+$/g, '').slice(0, 80), p: i.thumburl.split('?')[0], g: (i.responsiveUrls?.['2'] ?? i.thumburl).split('?')[0] })) }, { headers: { 'cache-control': 'no-store' } })
}
/** só entrega imagem do acervo: não serve para abrir outro endereço */
async function baixar(u) {
  if (!/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/[^\s?#\\]+$/.test(u) || u.includes('..')) return erro('Endereço não permitido.', 403)
  const r = await fetch(u, { headers: UA, redirect: 'error', signal: AbortSignal.timeout(15000) }), t = r.headers.get('content-type') ?? ''
  if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(t) || Number(r.headers.get('content-length') ?? 0) > 8e6) { await r.body?.cancel(); return erro('Não consegui abrir esta foto.', 502) }
  return new Response(r.body, { headers: { 'content-type': t, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
}
const ESTUDIO = 'Commercial grocery flyer product photography, photorealistic, natural true-to-life colors, sharp focus, soft even studio light. The product is complete, centered, fills most of the frame, isolated on a plain solid pure white background (#FFFFFF), no shadow, no reflection, no table, no text, no logo, no hands, no people.'
async function ia(req, env) {
  if (Number(req.headers.get('content-length') ?? 0) > 1.2e6) return erro('A foto ficou grande demais.', 413)
  const f = await req.formData(), nome = limpa(f.get('produto')), foto = f.get('foto'); if (!nome) return erro('Diga qual é o produto.')
  const n = new FormData()
  if (foto && typeof foto !== 'string') { if (foto.type !== 'image/jpeg' || foto.size > 9e5) return erro('Foto inválida.'); n.set('input_image_0', foto, 'foto.jpg'); n.set('prompt', `Keep exactly the same product (${nome}) from image 0: same variety, shape, color, ripeness and quantity. Do not add, remove or beautify items beyond cleaning the photo. Remove everything else around it. ${ESTUDIO}`) }
  else n.set('prompt', `Fresh ${nome}, as sold in a Brazilian greengrocer. ${ESTUDIO}`)
  n.set('width', '1024'); n.set('height', '1024'); const q = new Response(n)
  let r; try { r = await env.AI.run(MODELO, { multipart: { body: q.body, contentType: q.headers.get('content-type') } }) } catch (e) { const m = String(e?.message ?? e); console.error('foto ia', m.slice(0, 160)); return /neuron|limit|quota|4006|3036/i.test(m) ? erro('A cota grátis da IA acabou por hoje. Ela volta às 21h.', 429) : erro('A IA não respondeu agora. Tente de novo.', 502) }
  if (!r?.image) return erro('A IA não devolveu a foto. Tente de novo.', 502); const b = Uint8Array.from(atob(r.image), (c) => c.charCodeAt(0))
  return new Response(b, { headers: { 'content-type': b[0] === 0x89 ? 'image/png' : b[0] === 0x52 ? 'image/webp' : 'image/jpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
}
export async function foto(req, env, rota) {
  if (req.method !== 'POST') return erro('Método não permitido.', 405); const ip = req.headers.get('cf-connecting-ip') ?? ''
  if (rota === 'baixar') return env.FOTOS && !(await env.FOTOS.limit({ key: ip })).success ? erro('Muitas fotos de uma vez. Aguarde um minuto.', 429) : baixar(String((await req.json().catch(() => ({}))).u ?? ''))
  if (!['buscar', 'ia'].includes(rota)) return erro('Não encontrado.', 404)
  if (rota === 'ia' && !env.AI) return erro('A IA não está ligada.', 503)
  if (env.IAFOTO && !(await env.IAFOTO.limit({ key: rota + ip })).success) return erro('Muitos pedidos. Aguarde um minuto.', 429)
  if (!(await podeUsar(req, env).catch(() => false))) return erro('Entre como gerente ou administrador.', 403)
  try { return rota === 'ia' ? await ia(req, env) : await buscar(limpa((await req.json()).q) || 'fruit') } catch (e) { console.error('foto', rota, String(e).slice(0, 120)); return erro('Não deu certo agora. Tente de novo.', 502) }
}
