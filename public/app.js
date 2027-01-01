// Mega Hortifruti · entrada e rotas
import { h, $, pinta, marca, marcaGrande, avisar, quando, campo, janela, guardaSegura, pinPad, ligaPin, limpaPin, cel } from './base.js'
import { ApiServidor } from './api.js'
import { abrirPdv, obterFila, vendaAberta } from './pdv.js'
import { abrirRetaguarda, retomar } from './retaguarda.js'
import * as RA from './rascunhos.js'
import { vigiar, acabouDeAtualizar, avisarAtualizado } from './atualizar.js'
import { balanca } from './gestor-balanca.js'
import { temLista, ceasaFora, saiu } from './ceasa.js'
const api = globalThis.BOMMIX_API ?? new ApiServidor(), app = $('#app'); let casa = null, instalar = false, email = '', falhou = '', demo = !!api.demo
if (api.demo) balanca.salvar({ simulador: true })
api.aoPerderSessao = () => { ofereceu = false; rota() }
let ofereceu = false, atualizou = false
/** depois de entrar: o que ficou pela metade */
function oferecer(r) {
  if (ofereceu || api.demo) return; ofereceu = true; const at = atualizou; atualizou = false
  const venda = r !== 'caixa' && vendaAberta(), l = api.eu.papel === 'operador' ? [] : RA.doDono().filter((x) => !x.fechou && x.abrir?.hash && x.abrir.hash !== 'caixa')
  if (at) avisarAtualizado(r === 'caixa' && vendaAberta() ? 'Sua venda está aqui.' : ''); if (!venda && !l.length) return
  if (at && l.length === 1 && !venda) return retomar(l[0])
  const d = janela('Continuar de onde parou?', h`<p class="mu">Isto ficou pela metade e está guardado neste aparelho.</p><div>${venda ? h`<div class="kv"><span><b>Venda aberta</b><div class="mu pq">${venda.itens.length} ${venda.itens.length === 1 ? 'item' : 'itens'}${venda.em ? ' · ' + quando(venda.em) : ''}</div></span><button type="button" class="b m" data-v>Continuar</button></div>` : ''}${l.map((x, n) => h`<div class="kv"><span><b>${x.titulo}</b><div class="mu pq">${quando(x.em)}</div></span><button type="button" class="b m" data-n="${n}">Continuar</button></div>`)}</div><div class="lin f">${l.length ? h`<button type="button" class="b s" data-larga>Descartar ${venda ? 'cadastros' : 'tudo'}</button>` : ''}<button class="b">Agora não</button></div>`, { rasc: false, aoEnviar: () => {} })
  d.addEventListener('click', (e) => { const n = e.target.dataset.n; if (n != null) { d.close(); retomar(l[n]) } if ('v' in e.target.dataset) { d.close(); RA.contexto.auto = 'venda'; location.hash = '#caixa' } if ('larga' in e.target.dataset) { for (const x of l) RA.apagar(x.chave); d.close(); avisar('Descartado.') } })
}
async function rota() {
  for (const d of document.querySelectorAll('dialog')) d.close()
  if (falhou) return void pinta(app, h`<div class="ent"><div class="c pilha">${marca}<h2>Não foi possível abrir</h2><p class="mu">${falhou}</p></div></div>`)
  if (!api.eu) return entrar()
  const r = location.hash.slice(1) || (api.eu.papel === 'operador' ? 'caixa' : 'inicio')
  if (r === 'sair') { saiu(); await api.sair(); history.replaceState(null, '', '#entrar'); return entrar() }
  const el = r !== 'caixa' && casa?.isConnected && casa.dono === api.eu.id ? casa : pinta(app, h`${demo ? h`<div class="demo">Demonstração com dados fictícios</div>` : ''}<div style="height:${demo ? 'calc(100% - 28px)' : '100%'}"></div>`).lastElementChild
  el.dono = api.eu.id; casa = r === 'caixa' ? null : el
  RA.contexto.dono = api.eu.id
  try { if (r === 'caixa') await abrirPdv(el, api); else if (api.eu.papel === 'operador' && r !== 'balanca') location.hash = '#caixa'; else await abrirRetaguarda(el, api, r); if (api.eu && el.isConnected) oferecer(r) }
  catch (x) { if (api.eu) pinta(el, h`<div class="ent"><div class="c pilha"><h2>Não foi possível abrir</h2><p class="mu">${x.message}</p><a class="b" href="">Tentar de novo</a></div></div>`) }
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); globalThis.BOMMIX_INSTALAR = e })
const lembrar = (u) => { if (!demo) { guardaSegura.setItem('bommix.ultimo', u.email || u.codigo); guardaSegura.setItem('bommix.nome', u.nome) } }
async function depois(r) { ofereceu = false; if (r?.mfa) return segunda(r); const u = api.eu; lembrar(u); obterFila(api).processar(); if (/^#?(entrar)?$/.test(location.hash)) history.replaceState(null, '', u.papel === 'operador' ? '#caixa' : '#inicio'); rota() }
/** sem internet não dá para conferir o PIN; a lista de compras deste aparelho abre assim mesmo (só ela) */
function oferecerLista(f) { if (!api.online || instalar || !temLista() || $('[data-lista]', f)) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'b s'; b.dataset.lista = ''; b.textContent = 'Sem internet: abrir a Lista do Ceasa'; b.onclick = () => ceasaFora(app, () => rota()); const q = $('.quem1', f); q ? q.after(b) : f.append(b) }
/** celular conhecido: só o PIN, como desbloquear o aparelho */
function entrarPin(q) {
  const nome = (guardaSegura.getItem('bommix.nome') || q).split(' ')[0]
  pinta(app, h`<div class="trava"><form>${marcaGrande}<div class="quem1"><i>${nome[0]?.toUpperCase()}</i><b>Olá, ${nome}</b><span>Digite seu PIN</span></div>${pinPad('Entrar')}<button type="button" class="lk" data-o>Entrar com outra pessoa</button></form></div>`)
  const f = $('form', app); if (!navigator.onLine) oferecerLista(f); ligaPin(app); $('[data-o]', f).onclick = () => entrar(true); f.onsubmit = async (e) => { e.preventDefault(); if (f.oc) return; f.oc = 1; try { await depois(await api.entrar(q, f.pin.value)) } catch (x) { avisar(x.message, true); limpaPin(app); if (x.rede) oferecerLista(f) } finally { f.oc = 0 } }
}
function entrar(outra) {
  const ult = guardaSegura.getItem('bommix.ultimo'); if (!instalar && !demo && ult && cel() && outra !== true) return entrarPin(ult)
  pinta(app, h`<div class="ent"><form autocomplete="off"><div class="capa">${marcaGrande}<p>${instalar ? 'Vamos preparar a sua loja' : 'Gestão e caixa da loja'}</p></div>${instalar ? h`<h2>Primeiro acesso</h2>${api.online ? h`<label class="campo">Código de ativação<input name="ativacao" inputmode="numeric" maxlength="9" autocomplete="off"><small>São os 8 números que você recebeu no chat. Valem uma vez.</small></label>` : podeLigar() ? h`<button type="button" class="b s" data-ligar>Já uso pelo celular: ligar este computador</button>` : ''}<p class="mu">Crie o administrador. O PIN não pode ser recuperado: guarde com cuidado.</p><label class="campo">E-mail<input class="t" name="email" type="email" inputmode="email" value="${email}"></label><label class="campo">Seu nome<input class="t" name="nome"></label>` : h`<h2>Entrar</h2>`}<div class="g2">${instalar ? h`<label class="campo">Código (3 números)<input name="codigo" inputmode="numeric" maxlength="3" value="001"></label>` : h`<label class="campo" style="grid-column:1/-1">E-mail ou código<input class="t" name="codigo" autocapitalize="none" autocomplete="username" value="${guardaSegura.getItem('bommix.ultimo') ?? ''}"></label>`}<label class="campo" style="${instalar ? '' : 'grid-column:1/-1'}">PIN de 6 números<input name="pin" type="password" inputmode="numeric" maxlength="6" placeholder="••••••"></label></div><button class="b g">${instalar ? 'Criar e entrar' : 'Entrar'}</button>${demo ? h`<div class="pilha"><p class="mu pq">Demonstração. Entre como:</p><div class="lin">${[['001', 'Administração'], ['002', 'Gerente'], ['003', 'Operador']].map(([c, n]) => h`<button type="button" class="b s m" data-c="${c}">${n}</button>`)}</div></div>` : ''}</form></div>`)
  const f = $('form', app); if (!navigator.onLine) oferecerLista(f); (f.ativacao ?? f.nome ?? (f.codigo.value ? f.pin : f.codigo)).focus(); f.codigo.oninput = () => /^\d{3}$/.test(f.codigo.value) && f.pin.focus()
  if ($('[data-ligar]', f)) $('[data-ligar]', f).onclick = ligar
  const vai = async () => { const b = $('.b.g', f); b.disabled = true; let r; try { if (instalar) { r = await api.instalar({ nome: f.nome.value, email: f.email.value, codigo: f.codigo.value, pin: f.pin.value, ativacao: f.ativacao?.value }); instalar = false } else r = await api.entrar(f.codigo.value.trim(), f.pin.value); await depois(r) } catch (x) { avisar(x.message, true); f.pin.value = ''; f.pin.focus(); if (x.rede) oferecerLista(f) } finally { b.disabled = false } }
  f.onsubmit = (e) => { e.preventDefault(); vai() }; f.onclick = (e) => { const c = e.target.dataset.c; if (c) { f.codigo.value = c; f.pin.value = '123456'; vai() } }
}
const podeLigar = () => !api.online && !demo && !api.nuvem && ['localhost', '127.0.0.1'].includes(location.hostname)
/** computador novo da loja: puxa tudo do online e passa a funcionar também sem internet */
function ligar() {
  pinta(app, h`<div class="ent"><form autocomplete="off">${marca}<h2>Ligar este computador</h2><p class="mu">No celular, abra Mais, Segurança, Computador da loja e toque em Gerar código.</p><label class="campo">Endereço do Mega Hortifruti online<input class="t" name="e" inputmode="url" autocapitalize="none" value="https://bom-mix.christhian-2007.workers.dev"></label><label class="campo">Código de 8 números<input name="c" inputmode="numeric" maxlength="9"></label><button class="b g">Ligar</button><button type="button" class="b s" data-v>Voltar</button></form></div>`)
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
// tudo que aparece na primeira tela (letras, desenhos e mascote) chega junto, com a abertura na frente
const junto = Promise.race([Promise.all([400, 600, 700].map((n) => document.fonts?.load(`${n} 16px Inter`)).concat(['/icones/produtos.webp', '/icones/mascote.webp', '/icones/onca.svg', '/icones/onca-e.svg', '/icones/onca-d.svg'].map((u) => { const i = new Image(); i.src = u; return i.decode() }))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))])
// celular que já entrou alguma vez não espera o servidor para mostrar a tela
if (!api.demo && !api.nuvem && api.online && guardaSegura.getItem('bommix.ultimo')) api.situacao().catch(() => {})
else try { const s = await api.situacao(); instalar = s.instalar; demo = s.demonstracao; email = s.email ?? '' } catch (x) { if (api.nuvem) falhou = x.message /* no sistema instalado, abre do cache */ }
if (!api.demo && !api.nuvem && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {})
if (!api.demo && !api.nuvem) { atualizou = acabouDeAtualizar(); if (atualizou) RA.contexto.auto = 'venda'; vigiar(() => { const v = vendaAberta(), n = RA.doDono().filter((x) => !x.fechou).length; return v ? 'A venda aberta fica guardada e volta sozinha.' : n ? 'O que você digitou fica guardado e volta depois.' : '' }) }
await junto; rota()
