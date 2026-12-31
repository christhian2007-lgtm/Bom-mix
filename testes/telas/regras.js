// Regras do padrão visual. Roda dentro do navegador e devolve a lista do que está fora.
export function conferir() {
  const F = [], L = innerWidth, cel = matchMedia('(max-width:800px)').matches, tudo = [...document.querySelectorAll('dialog[open]')], raiz = tudo.at(-1) ?? document.body
  const est = new Map(), S = (e) => { let s = est.get(e); if (!s) est.set(e, (s = getComputedStyle(e))); return s }
  const nome = (e) => { const t = (e.getAttribute?.('aria-label') || e.innerText || e.name || '').trim().replace(/\s+/g, ' ').slice(0, 44); return `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''} “${t}”` }
  const ver = (e) => { if (!e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 }
  const diz = (r, e, x = '') => F.push(`${r}: ${nome(e)}${x ? ' · ' + x : ''}`)
  const sobe = (e, f) => { for (let p = e; p && p !== document.documentElement; p = p.parentElement) if (f(p)) return p; return null }
  const livre = (e) => !!e.closest('.papel,.etq,.mesa,.hex,#cupom,.oc,[aria-hidden=true],svg') // prévias de papel seguem o tamanho da impressora
  const solto = (e) => sobe(e, (p) => p !== raiz && ['fixed', 'absolute', 'sticky'].includes(S(p).position))
  const rola = (e) => sobe(e, (p) => ['auto', 'scroll'].includes(S(p).overflowX) && p.scrollWidth > p.clientWidth + 1 && p.matches('.abas,.cats,.rol,.tab'))
  const CLICA = 'button,a,input:not([type=hidden]),select,textarea', els = [...raiz.querySelectorAll('*')].filter((e) => ver(e) && !livre(e)), textos = []
  for (const e of els) {
    const s = S(e), nos = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim())
    if (nos.length) {
      const txt = nos.map((n) => n.data).join(' ').trim()
      if (/undefined|NaN|\[object|\bnull\b|�/.test(txt)) diz('texto quebrado', e)
      if (parseFloat(s.fontSize) < 11) diz('letra pequena', e, s.fontSize)
      const caixa = sobe(e, (p) => p.matches('button,a,.b,.sel,.c,.tvl>div,.campo,.nota,td,th,.kv,.lapp,.aviso,dialog,main,form') || p === raiz), cr = caixa.getBoundingClientRect(), pag = caixa === raiz || caixa.matches('main,dialog,form,.ent'), corta = sobe(e, (p) => ['hidden', 'clip'].includes(S(p).overflowX) && p !== document.body), kr = corta?.getBoundingClientRect(), rl = rola(e)
      for (const n of nos) { const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) { if (r.width < 1) continue; textos.push({ e, r })
        if (r.left < cr.left - 1 || r.right > cr.right + 1 || (!pag && (r.bottom > cr.bottom + 3 || r.top < cr.top - 3))) { diz('texto saiu da caixa', e, `passou ${Math.round(Math.max(cr.left - r.left, r.right - cr.right, pag ? 0 : r.bottom - cr.bottom, pag ? 0 : cr.top - r.top))}px de ${nome(caixa)}`); break }
        if (!rl && (r.left < -1 || r.right > L + 1)) { diz('texto fora da tela', e); break }
        if (kr && !rl && (r.right > kr.right + 1 || r.left < kr.left - 1)) { diz('texto cortado', e); break } } }
      if (s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) diz('texto cortado', e)
      // contraste mínimo de leitura
      let f = null, grad = false; sobe(e, (p) => { const b = S(p); if (b.backgroundImage !== 'none') { grad = true; return true } const c = b.backgroundColor.match(/[\d.]+/g)?.map(Number); if (c && (c[3] ?? 1) > .85) { f = c; return true } return false })
      if (!grad && !e.closest(':disabled')) { f ??= [255, 255, 255]; const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((x) => ((x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b }, c = s.color.match(/[\d.]+/g).map(Number), a = lum(c), b = lum(f), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), gr = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && Number(s.fontWeight) >= 600); if (k < (gr ? 3 : 4.5)) diz('letra apagada', e, 'contraste ' + k.toFixed(1)) }
    }
    if (e.matches(CLICA)) {
      const r = e.getBoundingClientRect(), rot = e.closest('label'), alvo = e.matches('[type=checkbox],[type=radio],[type=range]') && rot ? rot.getBoundingClientRect() : r, linha = s.display === 'inline'
      if (!rola(e) && !e.closest('.pin') && (r.left < -1 || r.right > L + 1)) diz('fora da tela', e)
      if (!e.closest('.pin') || e.matches('button')) if (!linha && (alvo.height < (cel ? 43.5 : 35.5) || alvo.width < (cel ? 35.5 : 30))) diz('difícil de tocar', e, `${Math.round(alvo.width)}×${Math.round(alvo.height)}`)
      if (cel && e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),select,textarea') && !e.closest('.pin') && parseFloat(s.fontSize) < 16) diz('campo faz o iPhone dar zoom', e, s.fontSize)
      if (e.matches('button,a') && !e.innerText.trim() && !e.getAttribute('aria-label')) diz('botão sem nome', e)
      if (e.matches('.b') && e.scrollWidth > e.clientWidth + 1) diz('texto saiu da caixa', e, 'botão estreito')
      if (e.matches('.b') && r.height > (e.matches('.g') ? 96 : 76)) diz('botão alto demais', e, Math.round(r.height) + 'px')
    }
    if (L >= 375 && cel && e.matches('.rol') && e.scrollWidth > e.clientWidth + 2) diz('tabela não cabe no celular', e, `${e.scrollWidth} em ${e.clientWidth}`)
    if (e.matches('main,dialog,.c,.cesta') && e.scrollWidth > e.clientWidth + 2) diz('conteúdo mais largo que a tela', e, `${e.scrollWidth} em ${e.clientWidth}`)
  }
  // a logo é desenho, não texto: confere à parte se ela aparece no fundo em que está
  for (const e of els.filter((e) => e.matches('.marca'))) { let f = [255, 255, 255], grad = false; sobe(e, (p) => { const b = S(p), c = b.backgroundColor.match(/[\d.]+/g).map(Number); if (b.backgroundImage !== 'none') return (grad = true); if ((c[3] ?? 1) > .85) { f = c; return true } return false }); const v = (c) => c.slice(0, 3).reduce((t, x) => t + x, 0) / 3, d = Math.abs(v(S(e).color.match(/[\d.]+/g).map(Number)) - (grad ? 40 : v(f))); if (d < 110) diz('logo apagada no fundo', e, d.toFixed(0)) }
  // a aba escolhida aparece inteira, e em celular comum nenhuma fica escondida
  for (const a of els.filter((e) => e.matches('.abas'))) { const r = a.getBoundingClientRect(), b = a.querySelector('[aria-pressed=true]')?.getBoundingClientRect(); if (b && (b.left < r.left - 2 || b.right > r.right + 2)) diz('aba escolhida escondida', a); if (L >= 375 && a.scrollWidth > a.clientWidth + 2 && a.children.length < 6) diz('abas não cabem', a, `${a.scrollWidth} em ${a.clientWidth}`) }
  // campos lado a lado começam na mesma linha
  for (const g of els.filter((e) => e.matches('.g2'))) { const c = [...g.querySelectorAll(':scope>.campo>input,:scope>.campo>select')].filter(ver).map((e) => [e, e.getBoundingClientRect()]); for (let i = 1; i < c.length; i++) if (c[i][1].left > c[i - 1][1].right - 2 && Math.abs(c[i][1].top - c[i - 1][1].top) > 1.5) diz('campos desalinhados', c[i][0]) }
  // nada pode ficar por cima de outra coisa
  const cl = els.filter((e) => e.matches(CLICA) && !solto(e) && !e.closest('.pin')).map((e) => [e, e.getBoundingClientRect()]), bate = (a, b, m = 2) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > m && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > m
  for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) if (!cl[i][0].contains(cl[j][0]) && !cl[j][0].contains(cl[i][0]) && bate(cl[i][1], cl[j][1])) diz('um por cima do outro', cl[i][0], nome(cl[j][0]))
  const tx = textos.filter((t) => !solto(t.e) && !rola(t.e)); for (let i = 0; i < tx.length; i++) for (let j = i + 1; j < tx.length; j++) if (tx[i].e !== tx[j].e && bate(tx[i].r, tx[j].r, 4)) diz('texto por cima de texto', tx[i].e, nome(tx[j].e))
  // botões lado a lado têm a mesma altura
  const pais = new Set(els.filter((e) => e.matches('.b')).map((e) => e.parentElement)); for (const p of pais) { const bs = [...p.children].filter((e) => e.matches('.b') && ver(e)).map((e) => [e, e.getBoundingClientRect()]); for (let i = 1; i < bs.length; i++) { const [a, x] = bs[i - 1], [b, y] = bs[i]; if (Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 8 && Math.abs(x.height - y.height) > 1.5) diz('alturas diferentes', a, nome(b)) } }
  // o fim da página não pode ficar escondido atrás do menu de baixo
  const m = raiz === document.body && document.querySelector('.rt main'), tab = document.querySelector('.rt nav.tab'); if (m && tab && ver(tab)) { const y = m.scrollTop; m.scrollTop = 1e6; const u = m.querySelector('.cp')?.lastElementChild, topo = tab.getBoundingClientRect().top - 12; if (u && !['sticky', 'fixed'].includes(S(u).position) && u.getBoundingClientRect().bottom > topo) diz('escondido atrás do menu', u); m.scrollTop = y }
  return [...new Set(F)]
}
