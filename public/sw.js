// Guarda as telas no aparelho: abrem na hora e sem internet. Dados da loja nunca ficam aqui.
// Mudou qualquer tela, suba o número: o aparelho baixa o conjunto novo inteiro e só então troca.
const C = 'bommix-16', A = ['/', '/estilo.css', '/icone.svg', '/app.js', '/base.js', '/icones.js', '/api.js', '/rascunhos.js', '/atualizar.js', '/versao.js', '/pdv.js', '/retaguarda.js', '/gestao.js', '/gestor-balanca.js', '/nucleo/motor.js', '/nucleo/balanca.js', '/nucleo/logo.js', '/nucleo/nfe.js', '/nucleo/lista-inicial.js', '/nucleo/documentos.js', '/arte.js', '/fontes/inter-400.woff', '/fontes/inter-600.woff', '/fontes/inter-700.woff', '/icones/icone-192.png', '/icones/mascote.webp', '/icones/produtos.webp']
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(A.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/versao.json' || u.pathname === '/sw.js') return
  const k = u.pathname === '/index.html' ? '/' : u.pathname
  e.respondWith((async () => { const c = await caches.open(C), g = await c.match(k); if (g) return g; const r = await fetch(e.request); if (r.ok && !r.redirected) c.put(k, r.clone()); return r })()) })
