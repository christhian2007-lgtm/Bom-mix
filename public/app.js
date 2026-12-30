// Bom Mix · entrada e rotas
import { h, $, pinta, marca, avisar, campo, janela, guardaSegura, pinPad, ligaPin, limpaPin, cel } from './base.js'
import { ApiServidor } from './api.js'
import { abrirPdv, obterFila } from './pdv.js'
import { abrirRetaguarda } from './retaguarda.js'
import { balanca } from './gestor-balanca.js'
const api = globalThis.BOMMIX_API ?? new ApiServidor(), app = $('#app'); let instalar = false, email = '', falhou = '', demo = !!api.demo
if (api.demo) balanca.salvar({ simulador: true })
api.aoPerderSessao = () => rota()
async function rota() {
  for (const d of document.querySelectorAll('dialog')) d.close()
  if (falhou) return void pinta(app, h`<div class="ent"><div class="c pilha">${marca}<h2>Não foi possível abrir</h2><p class="mu">${falhou}</p></div></div>`)
  if (!api.eu) return entrar()
  const r = location.hash.slice(1) || (api.eu.papel === 'operador' ? 'caixa' : 'inicio')
  if (r === 'sair') { await api.sair(); history.replaceState(null, '', '#entrar'); return entrar() }
  const el = pinta(app, h`${demo ? h`<div class="demo">Demonstração com dados fictícios</div>` : ''}<div style="height:${demo ? 'calc(100% - 28px)' : '100%'}"></div>`).lastElementChild
  scrollTo(0, 0)
  try { if (r === 'caixa') await abrirPdv(el, api); else if (api.eu.papel === 'operador' && r !== 'balanca') location.hash = '#caixa'; else await abrirRetaguarda(el, api, r) }
  catch (x) { if (api.eu) pinta(el, h`<div class="ent"><div class="c pilha"><h2>Não foi possível abrir</h2><p class="mu">${x.message}</p><a class="b" href="">Tentar de novo</a></div></div>`) }
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); globalThis.BOMMIX_INSTALAR = e })
const lembrar = (u) => { if (!demo) { guardaSegura.setItem('bommix.ultimo', u.email || u.codigo); guardaSegura.setItem('bommix.nome', u.nome) } }
async function depois(r) { if (r?.mfa) return segunda(r); const u = api.eu; lembrar(u); obterFila(api).processar(); if (/^#?(entrar)?$/.test(location.hash)) history.replaceState(null, '', u.papel === 'operador' ? '#caixa' : '#inicio'); rota() }
/** celular conhecido: só o PIN, como desbloquear o aparelho */
function entrarPin(q) {
  const nome = (guardaSegura.getItem('bommix.nome') || q).split(' ')[0]
  pinta(app, h`<div class="trava"><form>${marca}<div class="quem1"><i>${nome[0]?.toUpperCase()}</i><b>Olá, ${nome}</b><span>Digite seu PIN</span></div>${pinPad('Entrar')}<button type="button" class="lk" data-o>Entrar com outra pessoa</button></form></div>`)
  const f = $('form', app); ligaPin(app); $('[data-o]', f).onclick = () => entrar(true); f.onsubmit = async (e) => { e.preventDefault(); if (f.oc) return; f.oc = 1; try { await depois(await api.entrar(q, f.pin.value)) } catch (x) { avisar(x.message, true); limpaPin(app) } finally { f.oc = 0 } }
}
function entrar(outra) {
  const ult = guardaSegura.getItem('bommix.ultimo'); if (!instalar && !demo && ult && cel() && outra !== true) return entrarPin(ult)
  pinta(app, h`<div class="ent"><form autocomplete="off"><div class="capa">${marca}<p>${instalar ? 'Vamos preparar a sua loja' : 'Gestão e caixa da loja'}</p></div>${instalar ? h`<h2>Primeiro acesso</h2>${api.online ? h`<label class="campo">Código de ativação<input name="ativacao" inputmode="numeric" maxlength="9" autocomplete="off"><small>São os 8 números que você recebeu no chat. Valem uma vez.</small></label>` : podeLigar() ? h`<button type="button" class="b s" data-ligar>Já uso pelo celular: ligar este computador</button>` : ''}<p class="mu">Crie o administrador. O PIN não pode ser recuperado: guarde com cuidado.</p><label class="campo">E-mail<input class="t" name="email" type="email" inputmode="email" value="${email}"></label><label class="campo">Seu nome<input class="t" name="nome"></label>` : h`<h2>Entrar</h2>`}<div class="g2">${instalar ? h`<label class="campo">Código (3 números)<input name="codigo" inputmode="numeric" maxlength="3" value="001"></label>` : h`<label class="campo" style="grid-column:1/-1">E-mail ou código<input class="t" name="codigo" autocapitalize="none" autocomplete="username" value="${guardaSegura.getItem('bommix.ultimo') ?? ''}"></label>`}<label class="campo" style="${instalar ? '' : 'grid-column:1/-1'}">PIN de 6 números<input name="pin" type="password" inputmode="numeric" maxlength="6" placeholder="••••••"></label></div><button class="b g">${instalar ? 'Criar e entrar' : 'Entrar'}</button>${demo ? h`<div class="pilha"><p class="mu pq">Demonstração. Entre como:</p><div class="lin">${[['001', 'Administração'], ['002', 'Gerente'], ['003', 'Operador']].map(([c, n]) => h`<button type="button" class="b s m" data-c="${c}">${n}</button>`)}</div></div>` : ''}</form></div>`)
  const f = $('form', app); (f.ativacao ?? f.nome ?? (f.codigo.value ? f.pin : f.codigo)).focus(); f.codigo.oninput = () => /^\d{3}$/.test(f.codigo.value) && f.pin.focus()
  if ($('[data-ligar]', f)) $('[data-ligar]', f).onclick = ligar
  const vai = async () => { const b = $('.b.g', f); b.disabled = true; let r; try { if (instalar) { r = await api.instalar({ nome: f.nome.value, email: f.email.value, codigo: f.codigo.value, pin: f.pin.value, ativacao: f.ativacao?.value }); instalar = false } else r = await api.entrar(f.codigo.value.trim(), f.pin.value); await depois(r) } catch (x) { avisar(x.message, true); f.pin.value = ''; f.pin.focus() } finally { b.disabled = false } }
  f.onsubmit = (e) => { e.preventDefault(); vai() }; f.onclick = (e) => { const c = e.target.dataset.c; if (c) { f.codigo.value = c; f.pin.value = '123456'; vai() } }
}
const podeLigar = () => !api.online && !demo && !api.nuvem && ['localhost', '127.0.0.1'].includes(location.hostname)
/** computador novo da loja: puxa tudo do online e passa a funcionar também sem internet */
function ligar() {
  pinta(app, h`<div class="ent"><form autocomplete="off">${marca}<h2>Ligar este computador</h2><p class="mu">No celular, abra Mais, Segurança, Computador da loja e toque em Gerar código.</p><label class="campo">Endereço do Bom Mix online<input class="t" name="e" inputmode="url" autocapitalize="none" value="https://bom-mix.christhian-2007.workers.dev"></label><label class="campo">Código de 8 números<input name="c" inputmode="numeric" maxlength="9"></label><button class="b g">Ligar</button><button type="button" class="b s" data-v>Voltar</button></form></div>`)
  const f = $('form', app); f.c.focus(); $('[data-v]', f).onclick = () => entrar()
  f.onsubmit = async (e) => { e.preventDefault(); const b = $('.b.g', f); b.disabled = true; b.textContent = 'Trazendo os dados…'; try { await api.ligar(f.e.value, f.c.value); const s = await api.situacao(); instalar = s.instalar; avisar('Computador ligado. Entre com o seu PIN de sempre.'); entrar() } catch (x) { avisar(x.message, true); b.disabled = false; b.textContent = 'Ligar' } }
}
function segunda(r) {
  const nova = r.mfa === 'cadastrar'
  pinta(app, h`<div class="ent"><form autocomplete="off">${marca}<h2>${nova ? 'Proteja a conta de administrador' : 'Código do aplicativo'}</h2>${nova ? h`<p class="mu">Instale um aplicativo autenticador no celular (Google Authenticator, Microsoft Authenticator ou Senhas da Apple). Adicione uma conta digitando esta chave:</p><div class="chave">${r.chave.match(/.{4}/g).join(' ')}</div><p class="pq"><a href="${r.link}">Se o aplicativo está neste celular, toque aqui</a></p>` : h`<p class="mu">Abra o autenticador no celular. Sem ele, use um código reserva.</p>`}<label class="campo">Código de 6 números<input name="c" inputmode="${nova ? 'numeric' : 'text'}" maxlength="11" autocomplete="one-time-code"></label>${r.confiar ? h`<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="cf" checked style="width:22px;height:22px;flex:none;margin:0"> Este aparelho é meu: pedir só o PIN por 30 dias</label>` : ''}<button class="b g">Confirmar</button><button type="button" class="b s" data-v>Voltar</button></form></div>`)
  const f = $('form', app); f.c.focus(); $('[data-v]', f).onclick = entrar
  f.onsubmit = async (e) => { e.preventDefault(); try { const x = await api.mfa(r.desafio, f.c.value.trim(), !!f.cf?.checked); lembrar(api.eu); history.replaceState(null, '', '#inicio'); await rota(); if (x.reservas) janela('Guarde os códigos reserva', h`<p>Cada um entra uma vez, se você perder o celular. Eles não aparecem de novo: anote em papel e guarde fora da loja.</p><div class="chave">${x.reservas.map((c) => h`<div>${c}</div>`)}</div><div class="lin f"><button class="b">Já anotei</button></div>`, { aoEnviar: () => {} }) } catch (x) { avisar(x.message, true); f.c.select(); if (x.codigo === 'LOGIN') entrar() } }
}
addEventListener('hashchange', rota)
if (api.nuvem) pinta(app, h`<div class="ent"><div class="pilha" style="text-align:center">${marca}<p class="mu">Abrindo…</p></div></div>`)
try { const s = await api.situacao(); instalar = s.instalar; demo = s.demonstracao; email = s.email ?? '' } catch (x) { if (api.nuvem) falhou = x.message /* no sistema instalado, abre do cache */ }
if (!api.demo && !api.nuvem && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {})
rota()
