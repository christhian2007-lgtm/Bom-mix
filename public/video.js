// Mega Hortifruti · vídeo de ofertas: abertura, um produto atrás do outro e encerramento, com música e a voz de quem grava.
// Tudo é desenhado e gravado no próprio aparelho: nada é enviado e não há custo por vídeo.
import { h, $, pinta, R, janela, avisar, ic } from './base.js'
import { tela } from './fotos.js'
import { temaDe, prepara, ENFEITES, degrade, letreiro, topo, rodape, palco, poeFoto, texto, etiqueta, selo, marca, img, contem, cinza } from './cartaz.js'
import { trilha, apara, MUSICAS } from './som.js'
export { MUSICAS }
export const VIDEOS = { story: { t: 'Story, Reels e Status', px: [720, 1280] }, feed: { t: 'Instagram quadrado', px: [720, 720] }, tv: { t: 'TV da loja', px: [1280, 720] } }
export const ANIMA = { impacto: 'Impacto', giro: 'Giro 3D', desliza: 'Deslize', pulo: 'Pulo', suave: 'Suave' }
export const MAX = 8, vozes = new Map()
const lim = (v) => Math.max(0, Math.min(1, v)), sai = (k) => 1 - (1 - k) ** 3, volta = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2, quica = (k) => { const n = 7.5625, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + .75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + .9375 : n * (k -= 2.625 / d) * k + .984375 }
const UN = { kg: 'o quilo', un: 'a unidade', bandeja: 'a bandeja', caixa: 'a caixa', 'dúzia': 'a dúzia' }
/** o que dizer em cada cena; a pessoa pode trocar as palavras, menos o preço, que vem do caixa */
export function roteiro(is, S) {
  const t = (S.titulo === 'outro' ? S.outro : S.titulo) || is[0]?.titulo || 'Ofertas', d = (x) => x && x.split('-').reverse().slice(0, 2).join('/'), ate = is.map((i) => i.ate).filter(Boolean).sort()[0], f = S.falas ?? {}
  return [{ k: 'abre', tit: t, fala: f.abre || `${t} no Mega Hortifruti!` }, ...is.map((i) => ({ k: 'prod', i, id: i.id, fala: `${f[i.id] || i.nome}${i.deCent ? `, de ${R(i.deCent)}` : ''} por ${R(i.cent)} ${UN[i.un] ?? 'o ' + i.un}!`.replace(/\u00a0/g, ' ') })), { k: 'fim', ate: d(ate), fala: f.fim || `${ate ? `Só até ${d(ate)}. ` : ''}Vem pro Mega Hortifruti!` }].map((c) => ({ ...c, ch: (c.id ?? c.k) + '|' + c.fala }))
}
/** quanto dura cada cena: o tempo da voz, quando tem */
export function tempos(cs) { let t = 0; return cs.map((c) => { const v = vozes.get(c.ch), dur = Math.max(c.k === 'prod' ? 3.1 : 2.7, v ? v.duration + .9 : 0); const r = { ...c, ini: t, dur, voz: v }; t += dur; return r }) }
export const total = (cs) => cs.reduce((a, c) => a + c.dur, 0)

/** prepara as camadas de cada cena uma vez só; depois cada quadro é só juntar */
async function camadas(cs, S, W, H) {
  await prepara(); const T = temaDe(S), tv = W > H, q = W === H, u = Math.min(W, H * (tv ? 1 : .72)) / 100, tH = H * (tv ? .24 : q ? .2 : .17), pH = H * (tv ? .12 : q ? .1 : .075)
  const faz = async (w, a, f) => { const cv = tela(w, a); await f(cv.getContext('2d'), cv.width, cv.height); return cv }, g = T.g ?? ['#ffffff', '#e9e9e9']
  const cheio = await faz(W, H, async (c) => { c.fillStyle = degrade(c, 0, 0, W * .4, H, g); c.fillRect(0, 0, W, H); if (S.topo) { const i = S.topo, e = Math.max(W / i.width, H / i.height); c.drawImage(i, (W - i.width * e) / 2, (H - i.height * e) / 2, i.width * e, i.height * e); c.fillStyle = g[1] + 'a8'; c.fillRect(0, 0, W, H) } else if (T.f) await ENFEITES[T.f]?.(c, W, H, T, u) })
  const lisa = await faz(W, H, (c) => palco(c, W, H, T, tv ? W * .26 : W / 2, H * .42))
  const cab = await faz(W, tH + u * 9, (c) => topo(c, W, tH, T, cs[0].tit, u, S)), pe = await faz(W, pH, (c) => rodape(c, W, pH, pH, T, u, cs.find((y) => y.i?.valida)?.i.valida ?? ''))
  const tw = W * .92, ta = H * (tv ? .5 : q ? .42 : .3), tit = await faz(tw, ta, (c) => T.cinza ? texto(c, cs[0].tit.toUpperCase(), 0, 0, tw, ta, { max: 2, cor: '#000' }) : letreiro(c, cs[0].tit, tw * .05, ta * .1, tw * .9, ta * .78, T))
  const logoA = u * (tv ? 15 : 13), lw = await (async () => { const c = tela(W, logoA).getContext('2d'); return marca(c, 0, 0, logoA, '#fff') })(), lp = logoA * .16, logo = await faz(lw + 2 * lp, logoA + 2 * lp, (c) => { if (!T.cinza) { c.shadowColor = '#00000099'; c.shadowBlur = lp * .8; c.shadowOffsetY = lp * .2 } return marca(c, lp, lp, logoA, T.cinza ? '#000' : '#ffffff', T.cinza) }), mas = await img('/icones/mascote.webp')
  const prods = []
  for (const s of cs) if (s.k === 'prod') {
    const i = s.i, f = i.foto, y0 = tH + u * 3, y1 = H - pH - u * 3, aU = y1 - y0, M = W * (tv ? .04 : .05), m = u * 5, A = {}
    const Z = tv ? { f: [M, y0, W * .42, aU], n: [f ? W * .49 : M, y0 + u, f ? W * .47 : W - 2 * M, aU * .36], p: [f ? W * .49 : W * .2, y0 + aU * .42, f ? W * .47 : W * .6, aU * .55] } : { f: [M, y0, W - 2 * M, aU * .5], n: [M, f ? y0 + aU * .52 : y0 + aU * .04, W - 2 * M, aU * (f ? .15 : .36)], p: [M, f ? y0 + aU * .69 : y0 + aU * .46, W - 2 * M, aU * (f ? .31 : .46)] }
    if (f) A.f = { z: Z.f, m, cv: await faz(Z.f[2] + 2 * m, Z.f[3] + 2 * m, (c) => poeFoto(c, f, T, m, m, Z.f[2], Z.f[3], u)) }
    A.n = { z: Z.n, m: 0, cv: await faz(Z.n[2], Z.n[3], (c, w, a) => { const fr = i.frase ? a * .27 : 0; texto(c, i.nome.toUpperCase(), 0, 0, w, a - fr, { max: f && !tv ? 2 : 3, cor: T.nomeP }); if (fr) texto(c, i.frase, 0, a - fr, w, fr, { max: 1, cor: T.nomeP, fonte: 'Inter', peso: '600' }) }) }
    A.p = { z: Z.p, m, cv: await faz(Z.p[2] + 2 * m, Z.p[3] + 2 * m, (c) => etiqueta(c, i, T, m, m, Z.p[2], Z.p[3], u)) }
    if (i.deCent && Math.round((1 - i.cent / i.deCent) * 100) >= 1) { const r = u * (tv ? 11 : 12.5), x = tv ? (f ? W * .42 : W * .84) : W - M - r, y = f ? (tv ? y0 + r : y0 + Z.f[3] - r * .9) : Z.p[1]; A.s = { z: [x - r, y - r, 2 * r, 2 * r], m: r * .3, cv: await faz(r * 2.6, r * 2.6, (c) => selo(c, i, T, r * 1.3, r * 1.3, r)) } } prods.push(A)
  }
  const ate = cs.at(-1).ate, aviso = await faz(W * .84, u * 13, (c, w, a) => { if (!ate) return texto(c, 'ESPERAMOS VOCÊ', 0, 0, w, a, { cor: T.cinza ? '#000' : '#fff' }); c.fillStyle = T.cinza ? '#000' : degrade(c, 0, 0, 0, a, T.p); c.beginPath(); c.roundRect(0, 0, w, a, a * .3); c.fill(); texto(c, `SÓ ATÉ ${ate}`, w * .05, a * .1, w * .9, a * .8, { cor: T.cinza ? '#fff' : T.pt }) })
  return { T, W, H, u, tv, q, tH, cheio, lisa, cab, pe, tit, logo, mas: mas && T.cinza ? cinza(mas) : mas, prods, aviso, cs }
}
/** desenha um elemento com deslocamento, tamanho, giro e "virada" em 3D */
function poe(c, e, { dx = 0, dy = 0, s = 1, g = 0, vira = 0, al = 1 } = {}) { if (al <= 0 || s <= 0) return; const [x, y, w, a] = e.z, m = e.m; c.save(); c.globalAlpha = Math.min(1, al); c.translate(x + w / 2 + dx, y + a / 2 + dy); c.rotate(g); const k = Math.cos(vira); c.transform(Math.abs(k) < .02 ? .02 : k, Math.sin(vira) * .12, 0, 1, 0, 0); c.scale(s, s); c.drawImage(e.cv, -w / 2 - m, -a / 2 - m); c.restore() }
const ENTRA = {
  impacto: (k, e, L, q) => ({ s: 1 + (1 - sai(k)) * (q === 'p' ? 1.9 : 1.1), al: k * 3, g: (1 - sai(k)) * (q === 'p' ? -.1 : 0) }),
  giro: (k) => ({ vira: (1 - volta(k)) * 1.9, s: .55 + .45 * sai(k), al: k * 4 }),
  desliza: (k, e, L, q) => ({ dx: q === 'p' ? 0 : (q === 'n' ? 1 : -1) * L.W * (1 - volta(k)), dy: q === 'p' ? L.H * .6 * (1 - volta(k)) : 0, al: k * 5 }),
  pulo: (k, e, L) => ({ dy: -L.H * .7 * (1 - quica(k)), al: k * 6 }),
  suave: (k, e, L) => ({ dy: L.u * 9 * (1 - sai(k)), al: sai(k), s: .94 + .06 * sai(k) }),
}
const PRECO = .95
function quadro(c, L, t, an) {
  const { W, H, u, T, cs } = L, n = Math.max(0, cs.findLastIndex((s) => t >= s.ini)), s = cs[n], tt = t - s.ini, E = ENTRA[an] ?? ENTRA.impacto
  const raios = (x, y, al) => { if (T.cinza) return; c.save(); c.globalAlpha = al; c.fillStyle = '#fff'; c.translate(x, y); c.rotate(t * .22); const r = Math.hypot(W, H); for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + .2) * r, Math.sin(a + .2) * r); c.fill() } c.restore() }
  const papel = (em, x, y, q = 34) => { if (T.cinza) return; const k = tt - em; if (k < 0 || k > 1.7) return; c.save(); for (let j = 0; j < q; j++) { const a = (j * 2.399) % 6.283, v = (.45 + ((j * 37) % 19) / 19) * L.u * 75, px = x + Math.cos(a) * v * sai(lim(k / 1.1)), py = y + Math.sin(a) * v * .8 * sai(lim(k / 1.1)) + k * k * L.u * 34; c.globalAlpha = lim(1.7 - k); c.fillStyle = [T.fio, T.p[0], '#ffffff', '#ffd60a'][j % 4]; c.save(); c.translate(px, py); c.rotate(a + k * 7); const z = u * (.9 + (j % 4) * .3); c.fillRect(-z, -z * .4 * Math.cos(k * 9 + j), z * 2, z * .8); c.restore() } c.restore() }
  if (s.k !== 'prod') {
    c.drawImage(L.cheio, 0, 0); raios(W / 2, H * .45, .1); const fim = s.k === 'fim'
    if (!fim) { const k = lim(tt / .6), cv = L.tit, pul = 1 + Math.sin(Math.max(0, tt - .7) * 3.2) * .018, al = L.tv || L.q ? .42 : .43; poe(c, { z: [(W - cv.width) / 2, H * al - cv.height / 2, cv.width, cv.height], m: 0, cv }, { ...E(k, null, L, 'p'), ...(k >= 1 && { s: pul, dx: 0, dy: 0, vira: 0, g: 0, al: 1 }) }); papel(.35, W / 2, H * al) }
    else if (L.mas && !L.tv) { const k = lim((tt - .1) / .6), a = H * (L.q ? .34 : .3), w = a * L.mas.width / L.mas.height; c.save(); c.translate(W / 2, H * (L.q ? .3 : .33) + Math.sin(tt * 3) * u * .8); c.scale(volta(k), volta(k)); if (k > 0) c.drawImage(L.mas, -w / 2, -a / 2, w, a); c.restore() }
    const g = L.logo, k = lim((tt - (fim ? .35 : .6)) / .5), e = Math.min(W * .74 / g.width, fim ? 1.6 : 1.05), y = fim ? H * (L.tv ? .36 : L.q ? .6 : .57) : H * (L.tv ? .84 : L.q ? .8 : .7); c.save(); c.globalAlpha = k; c.translate(W / 2, y + (1 - sai(k)) * u * 10); c.drawImage(g, -g.width * e / 2, -g.height * e / 2, g.width * e, g.height * e); c.restore()
    if (fim) { const a = L.aviso, q = lim((tt - .7) / .5), yy = H * (L.tv ? .7 : L.q ? .82 : .72); poe(c, { z: [(W - a.width) / 2, yy - a.height / 2, a.width, a.height], m: 0, cv: a }, { s: q > 0 ? volta(q) * (1 + Math.sin(tt * 4) * .012) : 0 }); papel(.8, W / 2, yy) }
  } else {
    const A = L.prods[n - 1]; c.drawImage(L.lisa, 0, 0); raios(L.tv ? W * .26 : W / 2, H * .42, .22)
    const ent = (q, em, d) => E(lim((tt - em) / d), null, L, q), treme = an === 'impacto' && tt > PRECO && tt < PRECO + .28 ? Math.sin(tt * 90) * u * 1.1 * (1 - (tt - PRECO) / .28) : 0; c.save(); c.translate(treme, treme * .6)
    if (A.f && tt > .12) { const k = ent('f', .12, .6), viv = Math.max(0, tt - .75); poe(c, A.f, { ...k, s: (k.s ?? 1) * (1 + viv * .014), dy: (k.dy ?? 0) + Math.sin(viv * 2.2) * u * .7, g: (k.g ?? 0) + Math.sin(viv * 1.6) * .012 }) }
    if (tt > .38) poe(c, A.n, ent('n', .38, .5))
    if (tt > PRECO - .4) { const k = ent('p', PRECO - .4, .45), bat = tt > PRECO + .5 ? 1 + Math.max(0, Math.sin((tt - PRECO - .5) * 5)) * .022 : 1; poe(c, A.p, { ...k, s: (k.s ?? 1) * bat }); const b = (tt - PRECO - .2) / .55; if (b > 0 && b < 1 && !T.cinza) { const [x, y, w, a] = A.p.z; c.save(); c.beginPath(); c.roundRect(x, y, w, a * .95, a * .15); c.clip(); const cx = x - w * .2 + w * 1.4 * b; c.fillStyle = degrade(c, cx - w * .1, 0, cx + w * .1, 0, ['#ffffff00', '#ffffff8c', '#ffffff00']); c.transform(1, 0, -.3, 1, (y + a / 2) * .3, 0); c.fillRect(cx - w * .1, y, w * .2, a); c.restore() } papel(PRECO, A.p.z[0] + A.p.z[2] / 2, A.p.z[1] + A.p.z[3] / 2, 26) }
    if (A.s && tt > PRECO + .25) { const k = lim((tt - PRECO - .25) / .45); poe(c, A.s, { s: volta(k), g: (1 - sai(k)) * 1.6 + Math.sin(tt * 3) * .04 }) } c.restore()
    c.drawImage(L.cab, 0, 0); c.drawImage(L.pe, 0, H - L.pe.height)
  }
  // faixas que varrem a tela na troca de cena
  for (const x of cs.slice(1)) { const k = (t - x.ini + .3) / .6; if (k <= 0 || k >= 1) continue; const cs3 = T.cinza ? ['#000', '#fff', '#000'] : [T.fio, T.g[0], T.g[1]]; cs3.forEach((cor, j) => { const q = lim(k * 1.35 - j * .12), x0 = -W * 1.9 + q * W * 3.6, w = W * 1.5; c.fillStyle = cor; c.beginPath(); c.moveTo(x0 + H * .18, 0); c.lineTo(x0 + w + H * .18, 0); c.lineTo(x0 + w, H); c.lineTo(x0, H); c.fill() }) }
}
let somCtx = null; const ctxSom = () => { somCtx ??= new (window.AudioContext ?? window.webkitAudioContext)(); if (somCtx.state !== 'running') somCtx.resume(); return somCtx }
const comVoz = (cs) => cs.filter((s) => s.voz).map((s) => ({ som: s.voz, em: s.ini + (s.k === 'prod' ? .35 : .3) }))
const som = (cs, S) => trilha({ dur: total(cs), tipo: S.vmusica, cortes: cs.slice(1).map((s) => s.ini), batidas: cs.filter((s) => s.k === 'prod').map((s) => s.ini + PRECO), vozes: comVoz(cs) })
const TIPOS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
export const podeGravar = () => typeof MediaRecorder === 'function' && !!HTMLCanvasElement.prototype.captureStream

/** tocador da prévia: um por vez */
export function tocador(cv, S, is, aoMudar) {
  let L = null, vivo = true, tocando = null, vez = 0
  const arruma = async () => { const eu = ++vez, cs = tempos(roteiro(is, S)), [W, H] = VIDEOS[S.vformato].px, l = await camadas(cs, S, W, H); if (eu !== vez || !vivo) return null; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H } return (L = l) }
  const parado = () => { if (L) quadro(cv.getContext('2d'), L, L.cs[1] ? L.cs[1].ini + 2.1 : 1.6, S.vanima) }
  const para = () => { if (!tocando) return; const y = tocando; tocando = null; cancelAnimationFrame(y.r); try { y.f.stop() } catch { /* já parou */ } y.fim?.(); aoMudar?.(false); if (vivo) parado() }
  const toca = async (dest) => {
    para(); const a = ctxSom(), l = L ?? await arruma(); if (!l) return; const b = await som(l.cs, S); if (!vivo) return; const f = a.createBufferSource(), dur = total(l.cs), c = cv.getContext('2d'); f.buffer = b; f.connect(dest ?? a.destination); const ini = a.currentTime + .08, y = { f, r: 0 }; f.start(ini); tocando = y; aoMudar?.(true)
    const passo = () => { if (tocando !== y) return; if (!vivo || !cv.isConnected) return para(); const t = a.currentTime - ini; quadro(c, l, Math.max(0, Math.min(dur - .001, t)), S.vanima); y.anda?.(t / dur); if (t >= dur) return para(); y.r = requestAnimationFrame(passo) }; passo(); return y
  }
  return { renova: async () => { para(); L = null; if (await arruma()) parado(); return total(tempos(roteiro(is, S))) }, toca: () => toca(), para, tocando: () => !!tocando, fecha: () => { vivo = false; para() }, quadro: async (t, c2) => { const l = L ?? await arruma(); quadro(c2 ?? cv.getContext('2d'), l, t, S.vanima) },
    /** grava em tempo real: o vídeo e o som saem juntos num arquivo só */
    grava: async (anda) => {
      if (!podeGravar()) throw new Error('Este navegador não grava vídeo. Atualize o sistema do aparelho.'); para(); L = null; const l = await arruma(), a = ctxSom(), d = a.createMediaStreamDestination(), v = cv.captureStream(30), tipo = TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) ?? '', dur = total(l.cs), st = new MediaStream([...v.getVideoTracks(), ...d.stream.getAudioTracks()])
      const g = new MediaRecorder(st, { ...(tipo && { mimeType: tipo }), videoBitsPerSecond: 6e6, audioBitsPerSecond: 128e3 }), ps = []; g.ondataavailable = (e) => e.data.size && ps.push(e.data); let trava = null, saiu = false; try { trava = await navigator.wakeLock?.request('screen') } catch { /* sem trava de tela */ } const foi = () => { if (document.hidden) { saiu = true; para() } }; document.addEventListener('visibilitychange', foi)
      try {
        const pronto = new Promise((ok, nao) => { g.onstop = ok; g.onerror = () => nao(new Error('Não consegui gravar o vídeo.')) }); g.start(1000); const y = await toca(d); if (!y) throw new Error('Não consegui gravar o vídeo.'); y.anda = anda; await new Promise((ok) => { y.fim = ok; if (tocando !== y) ok() }); await new Promise((ok) => setTimeout(ok, 200)); if (g.state !== 'inactive') g.stop(); await pronto
        if (saiu) throw new Error('O vídeo parou porque o app saiu da tela. Fique nele até terminar.'); const mp4 = /mp4/.test(g.mimeType || tipo), b = new Blob(ps, { type: mp4 ? 'video/mp4' : 'video/webm' }); if (b.size < 20000) throw new Error('O vídeo saiu vazio. Tente de novo.'); return { arq: new File([b], `mega-ofertas.${mp4 ? 'mp4' : 'webm'}`, { type: b.type }), mp4, dur }
      } finally { document.removeEventListener('visibilitychange', foi); trava?.release?.().catch(() => {}); for (const t of st.getTracks()) t.stop() }
    } }
}
/** grava a voz frase por frase; cada frase vira o tempo da cena */
export function janelaVoz(is, S, pronto) {
  let n = 0, rec = null, mic = null, toc = null; const cs = () => roteiro(is, S)
  const d = janela('Narração', h`<div data-vz class="pilha"></div>`, { rasc: false, aoFechar: () => { try { rec?.stop() } catch { /* já parou */ } mic?.getTracks().forEach((t) => t.stop()); try { toc?.stop() } catch { /* já parou */ } pronto() } })
  const mostra = () => {
    const l = cs(), c = l[n], v = vozes.get(c.ch), feitas = l.filter((y) => vozes.has(y.ch)).length, gr = rec?.state === 'recording'
    pinta($('[data-vz]', d), h`<div class="dt"><span class="mu">Frase ${n + 1} de ${l.length}</span><span class="mu">${feitas} ${feitas === 1 ? 'gravada' : 'gravadas'}</span></div><div class="fala ${gr ? 'gr' : ''}">${c.fala}</div><label class="campo">${c.k === 'prod' ? 'Como chamar o produto' : 'O que falar'}<input name="fala" value="${S.falas[c.id ?? c.k] ?? ''}" maxlength="90" placeholder="${c.k === 'prod' ? c.i.nome : c.fala}" autocomplete="off" ${gr ? h`disabled` : ''}>${c.k === 'prod' ? h`<small>O preço entra sozinho, igual ao caixa.</small>` : ''}</label>
      <button type="button" class="b g ${gr ? 'gravando' : ''}" data-v="grava">${ic('mic')}${gr ? 'Parar' : v ? 'Gravar de novo' : 'Gravar'}</button><div class="g2"><button type="button" class="b s" data-v="ouve" ${v && !gr ? '' : h`disabled`}>${ic('toca')}Ouvir</button><button type="button" class="b s" data-v="apaga" ${v && !gr ? '' : h`disabled`}>${ic('perda')}Apagar</button></div><div class="g2"><button type="button" class="b s" data-v="ant" ${n && !gr ? '' : h`disabled`}>Anterior</button>${n < l.length - 1 ? h`<button type="button" class="b" data-v="prox" ${gr ? h`disabled` : ''}>Próxima</button>` : h`<button type="button" class="b" data-fecha ${gr ? h`disabled` : ''}>Pronto</button>`}</div>`)
    const f = $('[name=fala]', d); f.onchange = () => { S.falas = { ...S.falas, [c.id ?? c.k]: f.value.trim() }; mostra() }
  }
  const ac = {
    ant: () => { n--; mostra() }, prox: () => { n++; mostra() }, apaga: () => { vozes.delete(cs()[n].ch); mostra() },
    ouve: () => { try { toc?.stop() } catch { /* já parou */ } const a = ctxSom(); toc = a.createBufferSource(); toc.buffer = vozes.get(cs()[n].ch); toc.connect(a.destination); toc.start() },
    grava: async () => {
      if (rec?.state === 'recording') return rec.stop(); const a = ctxSom(), ch = cs()[n].ch
      try { mic ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }) } catch { return avisar('Libere o microfone para gravar. No iPhone: Ajustes > Apps > Safari > Microfone.', true) }
      const ps = []; rec = new MediaRecorder(mic); rec.ondataavailable = (e) => e.data.size && ps.push(e.data); rec.onstop = async () => { clearTimeout(cheio); try { const b = apara(await a.decodeAudioData(await new Blob(ps, { type: rec.mimeType }).arrayBuffer())); if (!b) avisar('Não ouvi nada. Fale mais perto do celular.', true); else vozes.set(ch, b) } catch { avisar('Não consegui guardar esta gravação. Tente de novo.', true) } if (d.isConnected) mostra() }; rec.start(); const cheio = setTimeout(() => rec.state === 'recording' && rec.stop(), 12e3); mostra()
    },
  }
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) ac[b.dataset.v]() }); mostra()
}
/** vídeo pronto: assistir, enviar ou salvar */
export function janelaPronto({ arq, mp4, dur }) {
  const u = URL.createObjectURL(arq), d = janela('Vídeo pronto', h`<video class="vid" src="${u}" controls playsinline></video><p class="mu pq">${Math.round(dur)} segundos · ${(arq.size / 1048576).toFixed(1).replace('.', ',')} MB</p>${mp4 ? '' : h`<p class="mu pq">Este navegador grava em WebM, e o WhatsApp pode não aceitar. No celular ou no Chrome atualizado sai em MP4.</p>`}<div class="lin f"><button type="button" class="b s" data-k="salva">Salvar</button><button type="button" class="b" data-k="envia">${ic('envia')}Enviar</button></div>`, { rasc: false, aoFechar: () => URL.revokeObjectURL(u) })
  const salva = () => { const l = document.createElement('a'); l.href = u; l.download = arq.name; l.click() }
  d.addEventListener('click', async (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k === 'salva') return salva(); if (k !== 'envia') return; if (navigator.canShare?.({ files: [arq] })) try { await navigator.share({ files: [arq] }) } catch (x) { if (x.name !== 'AbortError') salva() } else salva() })
}
