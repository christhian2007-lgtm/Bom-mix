// Mega Hortifruti · avisa quando sai versão nova. Quem decide a hora é a pessoa; o que ela está fazendo fica guardado.
import { h, pinta, marcaGrande, avisar, guardaSegura } from './base.js'
import { VERSAO, CONJUNTO } from './versao.js'
export { VERSAO }
let nova = null, espera = 0, cartao = null, vendo = false, trabalho = () => ''
const FEITO = 'bommix.atualizou'
async function conferir() {
  if (vendo || document.visibilityState === 'hidden' || !navigator.onLine) return; vendo = true
  try { const r = await fetch('/versao.json?' + Date.now(), { cache: 'no-store' }); if (r.ok) { const v = await r.json(); nova = v.conjunto && v.conjunto !== CONJUNTO ? v : null } } catch { /* sem internet: segue nesta versão */ } finally { vendo = false; mostrar() }
}
function mostrar() {
  if (!nova || Date.now() < espera) { cartao?.remove(); cartao = null; return }
  if (cartao || document.querySelector('dialog[open]')) return // não cobre o que a pessoa está fazendo: aparece quando a janela fechar
  cartao = document.createElement('section'); cartao.className = 'novo'; cartao.setAttribute('role', 'alertdialog'); cartao.setAttribute('aria-label', 'Atualização disponível')
  const t = trabalho(); pinta(cartao, h`<div class="lin"><img src="/icones/icone-192.png" alt="" width="52" height="52"><div class="sep"><b>Atualização disponível</b><div class="mu pq">Mega Hortifruti ${nova.versao}</div></div></div><p class="mu">${t || 'Melhorias e correções. Leva poucos segundos.'}</p><button class="b g" data-ja>Atualizar agora</button><button class="b s" data-depois>Mais tarde</button>`)
  document.body.append(cartao); cartao.querySelector('[data-depois]').onclick = () => { espera = Date.now() + 30 * 60e3; mostrar() }; cartao.querySelector('[data-ja]').onclick = aplicar
}
async function baixar() {
  const s = await navigator.serviceWorker?.getRegistration(); if (!s) return false
  await s.update(); const n = s.installing ?? s.waiting; if (n) await new Promise((ok, nao) => { const v = () => n.state === 'activated' ? ok() : n.state === 'redundant' && nao(new Error('não instalou')); n.addEventListener('statechange', v); v() })
  const r = await caches.match('/versao.js'); return !!r && !!nova && (await r.text()).includes(nova.conjunto)
}
async function aplicar() {
  try { guardaSegura.setItem(FEITO, String(Date.now())) } catch { /* sem armazenamento */ }
  cartao?.remove(); const t = document.createElement('div'); t.className = 'trocando'; t.setAttribute('role', 'alert'); pinta(t, h`${marcaGrande}<b>Atualizando…</b><div class="prog"><i></i></div><p>Seu trabalho está guardado. Não feche o app.</p>`); document.body.append(t)
  // espera o conjunto novo ficar inteiro no aparelho; se não der, limpa o antigo e a página vem direto do servidor
  const trocou = await Promise.race([baixar(), new Promise((r) => setTimeout(r, 15e3))]).catch(() => false)
  if (!trocou) try { for (const k of await caches.keys()) await caches.delete(k) } catch { /* sem cache */ }
  setTimeout(() => location.reload(), 900)
}
/** verdadeiro uma vez, logo depois de atualizar */
export function acabouDeAtualizar() { const t = Number(guardaSegura.getItem(FEITO)); guardaSegura.removeItem(FEITO); return Date.now() - t < 5 * 60e3 }
export function vigiar(fazendo) { trabalho = fazendo; conferir(); setInterval(conferir, 60e3); setInterval(() => nova && mostrar(), 1500); document.addEventListener('visibilitychange', conferir); for (const e of ['online', 'focus', 'pageshow']) addEventListener(e, conferir) }
export const avisarAtualizado = (algo) => avisar(`Mega Hortifruti atualizado para a versão ${VERSAO}.${algo ? ' ' + algo : ''}`)
