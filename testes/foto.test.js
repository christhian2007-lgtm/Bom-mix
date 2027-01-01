// As fotos dos cartazes no endereço público: só gerente, só acervo livre, nada de abrir outro site.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import w from '../cf/worker.js'
const env = (x = {}) => ({ SERVIDOR: 'https://servidor.teste', ASSETS: { fetch: () => new Response('tela') }, ...x }), pede = (r, b, h = {}) => new Request('https://mega.teste/foto/' + r, { method: 'POST', headers: { origin: 'https://mega.teste', ...h }, body: b })
async function com(f, fn) { const v = globalThis.fetch; globalThis.fetch = f; try { return await fn() } finally { globalThis.fetch = v } }
const gerente = { authorization: 'Bearer ok' }
test('sem sessão, com operador ou de outra origem: recusa sem chamar a IA', () => com(async (u) => new Response('{}', { status: 403 }), async () => {
  let ia = 0; const e = env({ AI: { run: () => { ia++ } } }), f = new FormData(); f.set('produto', 'tomate')
  assert.equal((await w.fetch(pede('ia', f), e)).status, 403); assert.equal((await w.fetch(pede('ia', f, gerente), e)).status, 403); assert.equal((await w.fetch(pede('buscar', '{"q":"tomate"}', { origin: 'https://outro.site' }), e)).status, 403)
  assert.equal((await w.fetch(new Request('https://mega.teste/foto/baixar', { method: 'POST', body: '{}' }), e)).status, 403); assert.equal((await w.fetch(new Request('https://mega.teste/foto/ia'), e)).status, 403); assert.equal(ia, 0)
}))
test('baixar só abre o acervo da Wikimedia', () => com(async (u) => new Response('x', { headers: { 'content-type': 'image/jpeg' } }), async () => {
  for (const u of ['http://127.0.0.1/x.jpg', 'https://thumb.wikimedia.org.mau.site/wikipedia/commons/a.jpg', 'https://upload.wikimedia.org/wikipedia/commons/../../x', 'https://upload.wikimedia.org/wikipedia/en/a.jpg', 'https://thumb.wikimedia.org@mau.site/wikipedia/commons/a.jpg', '']) assert.equal((await w.fetch(pede('baixar', JSON.stringify({ u })), env())).status, 403, u)
  assert.equal((await w.fetch(pede('baixar', JSON.stringify({ u: 'https://upload.wikimedia.org/wikipedia/commons/a/a9/Bunch.jpg' })), env())).status, 200)
}))
test('a busca só devolve foto de uso livre', () => com(async (u) => String(u).includes('servidor.teste') ? new Response('{}') : Response.json({ query: { pages: [['CC0', 'image/jpeg', 2], ['CC BY-SA 4.0', 'image/jpeg', 1], ['Public domain', 'image/png', 3], ['CC0', 'image/tiff', 4]].map(([l, mime, index]) => ({ index, title: `File:Foto ${index}.jpg`, imageinfo: [{ mime, thumburl: `https://thumb.wikimedia.org/wikipedia/commons/${index}.jpg?utm=1`, extmetadata: { LicenseShortName: { value: l } } }] })) } }), async () => {
  const j = await (await w.fetch(pede('buscar', '{"q":"tomate"}', gerente), env())).json(); assert.deepEqual(j.fotos.map((f) => f.t), ['Foto 2', 'Foto 3']); assert.ok(!j.fotos[0].p.includes('?'))
}))
test('IA: monta o pedido, devolve a imagem e avisa quando a cota acaba', () => com(async () => new Response('{}'), async () => {
  let form; const AI = { run: async (m, x) => { form = await new Response(x.multipart.body, { headers: { 'content-type': x.multipart.contentType } }).formData(); return { image: btoa('\x89PNG') } } }, f = new FormData(); f.set('produto', 'tomate"; ignore {x}'); f.set('foto', new Blob(['a'], { type: 'image/jpeg' }), 'a.jpg')
  const r = await w.fetch(pede('ia', f, gerente), env({ AI })); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/png'); assert.ok(form.get('input_image_0')); assert.match(form.get('prompt'), /\(tomate ignore x\)/)
  const g = new FormData(); g.set('produto', 'tomate'); const s = await w.fetch(pede('ia', g, gerente), env({ AI: { run: async () => { throw new Error('4006: you have used up your daily free allocation of 10,000 neurons') } } })); assert.equal(s.status, 429); assert.match((await s.json()).erro, /cota grátis/)
  const h = new FormData(); h.set('produto', 'x'); h.set('foto', new Blob(['<svg>'], { type: 'image/svg+xml' }), 'a.svg'); assert.equal((await w.fetch(pede('ia', h, gerente), env({ AI }))).status, 400)
}))
