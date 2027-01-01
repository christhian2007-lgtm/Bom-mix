// Mega Hortifruti · avisa quando sai versão nova. Quem decide a hora é a pessoa; o que ela está fazendo fica guardado.
import { h, pinta, marcaGrande, avisar, guardaSegura } from './base.js'
import { VERSAO, CONJUNTO } from './versao.js'
export { VERSAO }
let saiuEm = 0, nova = null, espera = 0, cartao = null, vendo = false, trabalho = () => ''
const FEITO = 'bommix.atualizou', TENTOU = 'bommix.tentou'
async function conferir() {
  if (vendo || document.visibilityState === 'hidden' || !navigator.onLine) return; vendo = true
  try { const r = await fetch('/versao.json?' + Date.now(), { cache: 'no-store' }); if (r.ok) { const v = await r.json(); nova = v.conjunto && v.conjunto !== CONJUNTO ? v : null } } catch { /* sem internet: segue nesta versão */ } finally { vendo = false; if (!sozinho()) mostrar() }
}
/** abriu agora ou voltou do segundo plano, sem nada aberto nem digitado: troca sozinho, sem depender de toque.
    No iPhone, o app que volta do segundo plano às vezes não recebe o toque no aviso. Tenta uma vez por versão; se não trocar, mostra o aviso. */
let chegou = Date.now()
function sozinho() {
  if (!nova || Date.now() - chegou > 12e3 || trabalho() || document.querySelector('dialog[open],.trocando') || document.activeElement?.matches?.('input,textarea,select') || guardaSegura.getItem(TENTOU) === nova.conjunto) return false
  try { guardaSegura.setItem(TENTOU, nova.conjunto) } catch { return false } if (guardaSegura.getItem(TENTOU) !== nova.conjunto) return false
  cartao?.remove(); cartao = null; aplicar(); return true
}
/** o toque vale assim que o dedo sai da tela, sem esperar o clique */
const aoToque = (b, f) => { let foi = false; const v = (e) => { if (foi) return; foi = true; e.preventDefault(); f() }; for (const t of ['pointerup', 'touchend', 'click']) b.addEventListener(t, v) }
function mostrar() {
  if (!nova || Date.now() < espera) { cartao?.remove(); cartao = null; return }
  if (cartao || document.querySelector('dialog[open]')) return // não cobre o que a pessoa está fazendo: aparece quando a janela fechar
  cartao = document.createElement('section'); cartao.className = 'novo'; cartao.setAttribute('role', 'alertdialog'); cartao.setAttribute('aria-label', 'Atualização disponível')
  const t = trabalho(); pinta(cartao, h`<div class="lin"><img src="/icones/icone-192.png" alt="" width="52" height="52"><div class="sep"><b>Atualização disponível</b><div class="mu pq">Mega Hortifruti ${nova.versao}</div></div></div><p class="mu">${t || 'Melhorias e correções. Leva poucos segundos.'}</p><button class="b g" data-ja>Atualizar agora</button><button class="b s" data-depois>Mais tarde</button>`)
  document.body.append(cartao); aoToque(cartao.querySelector('[data-depois]'), () => { espera = Date.now() + 30 * 60e3; mostrar() }); aoToque(cartao.querySelector('[data-ja]'), aplicar)
}
async function baixar() {
  const s = await navigator.serviceWorker?.getRegistration(); if (!s) return false
  await s.update(); const n = s.installing ?? s.waiting; if (n) await new Promise((ok, nao) => { const v = () => n.state === 'activated' ? ok() : n.state === 'redundant' && nao(new Error('não instalou')); n.addEventListener('statechange', v); v() })
  const r = await caches.match('/versao.js'); return !!r && !!nova && (await r.text()).includes(nova.conjunto)
}
async function aplicar() {
  if (document.querySelector('.trocando')) return
  try { guardaSegura.setItem(FEITO, String(Date.now())) } catch { /* sem armazenamento */ }
  cartao?.remove(); const t = document.createElement('div'); t.className = 'trocando'; t.setAttribute('role', 'alert'); pinta(t, h`${marcaGrande}<b>Atualizando…</b><div class="prog"><i></i></div><p>Seu trabalho está guardado. Não feche o app.</p>`); document.body.append(t)
  // espera o conjunto novo ficar inteiro no aparelho; se não der, limpa o antigo e a página vem direto do servidor
  const trocou = await Promise.race([baixar(), new Promise((r) => setTimeout(r, 15e3))]).catch(() => false)
  if (!trocou) try { for (const k of await caches.keys()) await caches.delete(k) } catch { /* sem cache */ }
  setTimeout(() => location.reload(), 900)
}
/** verdadeiro uma vez, logo depois de atualizar */
export function acabouDeAtualizar() { const t = Number(guardaSegura.getItem(FEITO)); guardaSegura.removeItem(FEITO); return Date.now() - t < 5 * 60e3 }
export function vigiar(fazendo) { trabalho = fazendo; conferir(); setInterval(conferir, 60e3); setInterval(() => nova && mostrar(), 1500); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saiuEm = Date.now(); else { if (Date.now() - saiuEm > 20e3) chegou = Date.now(); conferir() } }); for (const e of ['online', 'focus', 'pageshow']) addEventListener(e, conferir) }
export const avisarAtualizado = (algo) => avisar(`Mega Hortifruti atualizado para a versão ${VERSAO}.${algo ? ' ' + algo : ''}`)
