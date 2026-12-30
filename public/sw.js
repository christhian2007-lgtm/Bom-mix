// Mantém as telas abrindo mesmo com o servidor parado. Dados nunca ficam neste cache.
const C = 'bommix-11', A = ['/', '/estilo.css', '/icone.svg', '/app.js', '/base.js', '/api.js', '/pdv.js', '/retaguarda.js', '/gestor-balanca.js', '/nucleo/motor.js', '/nucleo/balanca.js', '/nucleo/logo.js', '/nucleo/nfe.js', '/nucleo/lista-inicial.js', '/nucleo/documentos.js', '/arte.js', '/fontes/inter-400.woff', '/fontes/inter-600.woff', '/fontes/inter-700.woff', '/icones/icone-192.png']
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(A)).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(C).then((x) => x.put(e.request, c)) } return r }).catch(() => caches.match(e.request))) })
