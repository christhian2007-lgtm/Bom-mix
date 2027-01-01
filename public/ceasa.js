// Mega Hortifruti · Lista do Ceasa: o que falta comprar, o que já peguei e quanto gastei.
// A lista mora neste aparelho e funciona sem internet. Só ao finalizar (com internet) vira pedido ou entrada no estoque.
import { h, $, $$, pinta, R, Qc, data, hoje, hora, lerDinheiro, lerQtd, paraCampo, janela, campo, escolha, avisar, obriga, ic, pct } from './base.js'
import { guardaSegura, guardaJson, novoId } from './api.js'
import { somaDias, divR, diaDe } from './nucleo/motor.js'
import { arte } from './arte.js'
import { LISTA } from './nucleo/lista-inicial.js'
// o que se acha no Ceasa além da lista pronta: [nome, categoria, vende por, vem em, quanto vem]. É só ponto de partida: a pessoa corrige na hora
const MAIS = [['Banana da terra', 'Frutas', 'kg', 'caixa', 20000], ['Banana nanica', 'Frutas', 'kg', 'caixa', 20000], ['Tangerina ponkan', 'Frutas', 'kg', 'caixa', 20000], ['Uva', 'Frutas', 'kg', 'caixa', 5000], ['Melão', 'Frutas', 'kg', 'caixa', 13000], ['Abacate', 'Frutas', 'kg', 'caixa', 20000], ['Goiaba', 'Frutas', 'kg', 'caixa', 15000], ['Maracujá', 'Frutas', 'kg', 'caixa', 12000], ['Pera', 'Frutas', 'kg', 'caixa', 18000], ['Kiwi', 'Frutas', 'kg', 'caixa', 10000], ['Coco verde', 'Frutas', 'un', 'caixa', 20000], ['Berinjela', 'Legumes', 'kg', 'caixa', 12000], ['Pepino', 'Legumes', 'kg', 'caixa', 20000], ['Quiabo', 'Legumes', 'kg', 'caixa', 15000], ['Inhame', 'Legumes', 'kg', 'caixa', 20000], ['Jiló', 'Legumes', 'kg', 'caixa', 15000], ['Vagem', 'Legumes', 'kg', 'caixa', 10000], ['Abóbora', 'Legumes', 'kg', 'saco', 20000], ['Milho verde', 'Legumes', 'un', 'saco', 50000], ['Gengibre', 'Legumes', 'kg', 'caixa', 10000], ['Cebola roxa', 'Legumes', 'kg', 'saco', 20000], ['Repolho', 'Verduras', 'un', 'saco', 12000], ['Brócolis', 'Verduras', 'un', 'caixa', 12000], ['Couve-flor', 'Verduras', 'un', 'caixa', 8000], ['Rúcula', 'Verduras', 'un', 'caixa', 12000], ['Agrião', 'Verduras', 'un', 'caixa', 12000], ['Espinafre', 'Verduras', 'un', 'caixa', 12000]]
const K = 'mega.ceasa', SAIU = 'mega.ceasa.saiu', VAZIA = () => ({ base: null, itens: {}, avs: [], novos: [], cmds: {}, orc: 0 })
const ler = () => ({ ...VAZIA(), ...guardaJson(guardaSegura, K, {}) })
const guardar = (s) => { try { guardaSegura.setItem(K, JSON.stringify(s)) } catch { avisar('Sem espaço neste celular para guardar a lista.', true) } }
/** na tela de entrada, sem internet: dá para abrir a lista se alguém da gerência deixou uma neste aparelho e não saiu da conta */
export const temLista = () => !!ler().base && guardaSegura.getItem(SAIU) !== '1'
export const saiu = () => guardaSegura.setItem(SAIU, '1')
const chave = (s) => tira(s).replace(/[^a-z0-9]+/g, ' ').trim()
const tira = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const EMB = ['caixa', 'saco', 'fardo', 'engradado', 'bandeja', 'maço'], avulso = (e) => e === 'kg' || e === 'unidade'
const varios = (n, e) => `${n.toLocaleString('pt-BR')}\u00a0${n > 1 && e !== 'kg' ? e + 's' : e}`
export const FORMAS_FORA = [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['debito', 'Débito'], ['credito', 'Crédito'], ['pendente', 'Fiado, pago depois']]
/** o pagamento combinado no Ceasa vai escrito no pedido e volta preenchido na hora de receber */
const obsDe = (forma, vence) => (forma === 'pendente' ? `Fiado${vence ? ' até ' + vence.split('-').reverse().join('/') : ''}` : `Pago na compra: ${FORMAS_FORA.find(([f]) => f === forma)[1]}`)
export function pagoDe(obs) { const f = FORMAS_FORA.find(([, t]) => obs === 'Pago na compra: ' + t)?.[0]; if (f) return { forma: f }; const m = /^Fiado(?: até (\d{2})\/(\d{2})\/(\d{4}))?$/.exec(obs ?? ''); return m ? { forma: 'pendente', vence: m[1] ? `${m[3]}-${m[2]}-${m[1]}` : null } : null }

/** telefone como o WhatsApp pede: 55 + DDD + número */
export function foneZap(t) { let n = String(t ?? '').replace(/\D/g, '').replace(/^0+/, ''); if (n.length === 10 || n.length === 11) n = '55' + n; return /^55\d{10,11}$/.test(n) ? n : null }
const linhaZap = (i) => `• ${varios(i.cx, i.emb)} de ${i.nome}${avulso(i.emb) ? '' : ` (${Qc(i.qpe, i.un)} cada)`}`.replace(/\u00a0/g, ' ')
/** Janela do pedido pelo WhatsApp. Abre a conversa com a mensagem pronta; quem envia é a pessoa. */
export function janelaZap({ fornecedores, atual, itens, loja, entrega, aoAbrir, semRede }) {
  const d = janela('Pedido pelo WhatsApp', h`${fornecedores.length > 1 ? escolha('Fornecedor', 'f', [['', 'Escolha'], ...fornecedores.map((f) => [f.id, f.nome])], atual ?? '') : fornecedores.length ? h`<p><b>${fornecedores[0].nome}</b></p>` : h`<p class="mu">Sem fornecedor cadastrado: digite o número e mande assim mesmo.</p>`}${campo('WhatsApp com DDD', 'tel', '', { tipo: 'tel', dica: '21 99999-0000', ajuda: fornecedores.length ? 'Fica guardado no fornecedor.' : '' })}<div class="itz">${itens.map((i, n) => h`<label><input type="checkbox" name="i${n}" ${i.marca ? h`checked` : ''}><span>${i.nome}</span><b>${varios(i.cx, i.emb)}</b></label>`)}</div><div class="lin f"><a class="b" data-zap target="_blank" rel="noopener">Abrir o WhatsApp</a></div>`, { rasc: false })
  const f = $('form', d) ?? d, q = (n) => $(`[name=${n}]`, d), forn = () => (fornecedores.length > 1 ? fornecedores.find((x) => x.id === q('f').value) : fornecedores[0]), a = $('[data-zap]', d)
  const marcados = () => itens.filter((_, n) => q('i' + n).checked)
  const monta = () => { const t = foneZap(q('tel').value), ls = marcados(), fo = forn(); a.href = t && ls.length ? `https://wa.me/${t}?text=${encodeURIComponent(`Olá${fo ? ', ' + fo.nome : ''}! Pedido ${loja ? 'da loja ' + loja : ''}${entrega ? ' para ' + data(entrega) : ''}:\n\n${ls.map(linhaZap).join('\n')}\n\nPode confirmar o preço e se tem tudo?`.replace(/ +/g, ' '))}` : '#' }
  const troca = () => { const fo = forn(); q('tel').value = fo?.telefone ?? ''; if (fo) itens.forEach((i, n) => { if (i.forn !== undefined) q('i' + n).checked = !i.forn || i.forn === fo.id }); monta() }
  f.addEventListener('input', monta); f.addEventListener('change', (e) => (e.target.name === 'f' ? troca() : monta())); f.addEventListener('submit', (e) => e.preventDefault())
  a.addEventListener('click', (e) => { const erro = fornecedores.length > 1 && !forn() ? 'Escolha o fornecedor.' : !foneZap(q('tel').value) ? 'Digite o WhatsApp com DDD.' : !marcados().length ? 'Marque ao menos um produto.' : ''; if (erro) { e.preventDefault(); return avisar(erro, true) } aoAbrir?.(forn(), q('tel').value.trim(), marcados()); if (semRede?.()) avisar('Sem internet: o WhatsApp envia quando o sinal voltar.'); setTimeout(() => d.close(), 300) })
  troca(); return d
}

let filtro = null, busca = ''
/** x: { api, poe(html, acoes), raiz(), refaz(), fora } · fora = aberta sem entrar, sem internet */
export async function ceasa(x) {
  const { api } = x; let st = ler(), rede = !x.fora; if (!x.fora) guardaSegura.removeItem(SAIU)
  const grava = () => guardar(st), forns = () => [...(st.base?.forn ?? []), ...st.novos.filter((n) => !st.base?.forn.some((f) => f.id === n.id))].sort((a, b) => a.nome.localeCompare(b.nome)), nomeF = (id) => forns().find((f) => f.id === id)?.nome
  /** cadastro + o que a pessoa acrescentou + o que se acha no Ceasa e ainda não está no cadastro (entra nele ao finalizar) */
  const linhas = () => {
    const b = st.base?.linhas ?? [], tem = new Set([...b.map((l) => chave(l.nome)), ...(st.base?.fora ?? []), ...st.avs.map((l) => chave(l.nome))]), nv = { tem: 0, sug: 0, embs: [], venda: 0, ult: null, nv: true }
    return [...b, ...st.avs.map((l) => ({ ...nv, ...l, meu: true })), ...[...LISTA, ...MAIS].filter((l) => !tem.has(chave(l[0]))).map(([nome, cat, un, emb, qpe]) => ({ ...nv, id: 'c:' + chave(nome), nome, cat, un, emb, qpe }))]
  }
  const de = (id) => linhas().find((l) => l.id === id)
  /** o item como está agora: o que a pessoa mexeu por cima da sugestão */
  const item = (l) => { const m = st.itens[l.id]; return { ...l, cx: l.sug, preco: null, forn: null, ok: false, ...m } }
  const todos = () => linhas().map(item), vale = (i) => (i.preco == null ? 0 : Math.round(i.cx * i.preco))
  const muda = (id, m) => { const l = de(id); st.itens[id] = { cx: l.sug, emb: l.emb, qpe: l.qpe, preco: null, forn: null, ok: false, ...st.itens[id], ...m }; grava() }
  const abas = (ls) => [['falta', 'Comprar', ls.filter((i) => i.cx > 0 && !i.ok)], ['ok', 'Peguei', ls.filter((i) => i.ok)], ['todos', 'Todos', ls]]
  const sobre = (i) => [i.preco != null ? `${R(i.preco)}/${i.emb}` : i.ult ? `última ${R(i.ult.cent)}` : '', i.forn ? nomeF(i.forn) : '', i.ped ? 'já pedido' : ''].filter(Boolean).join(' · ')
  const linha = (i) => h`<div class="ceas ${i.ok ? 'ok' : ''}">${i.cx > 0 ? h`<button class="chk" data-a="pegar" data-id="${i.id}" role="checkbox" aria-checked="${String(i.ok)}" aria-label="Peguei ${i.nome}"><i>${i.ok ? ic('certo') : ''}</i></button>` : h`<button class="chk por" data-a="por" data-id="${i.id}" aria-label="Pôr ${i.nome} na lista"><i>${ic('soma')}</i></button>`}<button class="corpo" data-a="item" data-id="${i.id}">${arte(i.nome)}<span class="m"><b>${i.nome}</b><span class="mu">${sobre(i)}</span>${i.nv ? '' : h`<span class="mu ${i.tem > 0 || !i.ult ? '' : 'ruim'}">${i.tem > 0 ? 'Sobrou ' + Qc(i.tem, i.un) : i.ult ? 'Acabou' : 'Sem estoque'}</span>`}</span><span class="v">${i.cx > 0 ? h`<b>${varios(i.cx, i.emb)}</b><span class="mu">${i.preco == null ? 'pôr preço' : R(vale(i))}</span>` : ''}</span></button></div>`
  const pintaLista = () => {
    const r = x.raiz(), ls = todos(), ab = abas(ls), q = tira(busca.trim()); if (!$('[data-lc]', r)) return; if (filtro === null) filtro = ls.some((i) => i.cx > 0) ? 'falta' : 'todos'
    pinta($('[data-ab]', r), ab.map(([k, t, l]) => h`<button data-a="filtro" data-d="${k}" aria-pressed="${String(!q && filtro === k)}">${t} (${l.length})</button>`))
    const v = (q ? ls.filter((i) => tira(i.nome).includes(q)) : ab.find(([k]) => k === filtro)[2]).sort((a, b) => a.nome.localeCompare(b.nome)), pg = ls.filter((i) => i.ok), tot = pg.reduce((t, i) => t + vale(i), 0)
    const bloco = (t, l) => (l.length ? h`${t ? h`<h2 class="ceas-t">${t}</h2>` : ''}<div class="lista">${l.map(linha)}</div>` : ''), meus = v.filter((i) => !i.nv || i.cx > 0), fora = v.filter((i) => i.nv && !i.cx), exato = ls.some((i) => chave(i.nome) === chave(busca)) || (st.base.fora ?? []).includes(chave(busca))
    pinta($('[data-lc]', r), h`${v.length ? (filtro === 'todos' || q ? h`${ls.some((i) => i.cx > 0) || q ? '' : h`<p class="mu pq">Toque no + do que vai comprar. Depois, no Ceasa, marque o que pegou e ponha o preço.</p>`}${bloco('', meus)}${bloco(q && !meus.length ? '' : 'Ainda não está no cadastro', fora)}` : bloco('', v)) : q ? '' : h`<div class="vazio">${filtro === 'ok' ? 'Toque no quadradinho quando pegar o produto.' : pg.length ? 'Pegou tudo. Toque em Finalizar.' : h`Sua lista está vazia.<br><button class="b s" data-a="filtro" data-d="todos">Escolher produtos</button>`}</div>`}${q && !exato ? h`<button class="b s larg" data-a="novo">${ic('soma')}Acrescentar “${busca.trim()}”</button>` : ''}`)
    const falta = st.orc ? st.orc - tot : null
    pinta($('[data-tot]', r), h`<small>${falta == null ? `Gasto · ${pg.length} ${pg.length === 1 ? 'produto' : 'produtos'}` : falta < 0 ? h`<span class="ruim">Passou ${R(-falta)}</span>` : `Gasto · restam ${R(falta)}`}</small><b>${R(tot)}</b>`)
  }
  const desenha = () => {
    x.poe(h`<div class="cab"><h1>Lista do Ceasa</h1><button class="b s" data-a="orc">${st.orc ? 'Até ' + R(st.orc) : 'Orçamento'}</button><button class="b s" data-a="zap">Pedir no WhatsApp</button></div>${rede ? '' : h`<p class="nota">Sem internet. Pode anotar: tudo fica guardado neste celular. Estoque visto em ${data(diaDe(st.base.em))} às ${hora(st.base.em)}.</p>`}<input class="in" data-b placeholder="Buscar ou acrescentar produto" value="${busca}" autocomplete="off" enterkeyhint="search" aria-label="Buscar produto"><div class="abas" data-ab></div><div data-lc></div><div class="lin f"><button class="b s m" data-a="limpar">Recomeçar a lista</button></div><div class="fixo"><span data-tot></span><button class="b" data-a="fim">Finalizar</button></div>`, ac)
    x.raiz().oninput = (e) => { if (e.target.matches('[data-b]')) { busca = e.target.value; pintaLista() } }; pintaLista()
  }
  const op = { rasc: false } // a própria lista já fica guardada
  /** escolher, deixar para depois ou cadastrar ali mesmo */
  const campoForn = (n, atual, vazio) => h`${escolha('Fornecedor', n, [['', vazio], ...forns().map((f) => [f.id, f.nome]), ['novo', 'Novo fornecedor']], atual ?? '')}<div class="g2" data-novo="${n}" hidden>${campo('Nome', n + 'Nome', '', { max: 60 })}${campo('WhatsApp', n + 'Tel', '', { tipo: 'tel', dica: '21 99999-0000' })}</div>`
  const ligaForn = (d) => { const v = () => { for (const e of $$('[data-novo]', d)) e.hidden = $(`[name="${e.dataset.novo}"]`, d).value !== 'novo' }; d.addEventListener('change', v); d.addEventListener('input', v); v() }
  const lerForn = (f, n) => { if (f[n] !== 'novo') return f[n] || null; const nome = f[n + 'Nome'].trim(); if (!nome) throw new Error('Digite o nome do fornecedor.'); const ja = forns().find((y) => tira(y.nome) === tira(nome)); if (ja) return ja.id; const novo = { id: novoId(), cmd: novoId(), nome, telefone: f[n + 'Tel'].trim(), cnpj: '' }; st.novos.push(novo); grava(); return novo.id }
  const abre = (id, pegando) => {
    const l0 = de(id), i = item(l0), tinha = i.cx > 0, U = i.un === 'kg' ? 'kg' : 'unidade', ops = [...new Set([i.emb, ...i.embs, ...EMB, U])]
    const d = janela(i.nome, h`${campoForn('forn', i.forn, 'Escolher depois')}
      <div class="g2">${escolha('Vem em', 'emb', ops.map((e) => [e, e === 'kg' ? 'por quilo' : e === 'unidade' ? 'por unidade' : e]), i.emb)}<label class="campo" data-cq><span data-rq></span><input name="qpe" inputmode="decimal" value="${String(i.qpe / 1000).replace('.', ',')}" autocomplete="off"></label></div>
      <div class="g2"><label class="campo"><span data-rp></span><input name="preco" inputmode="decimal" value="${i.preco != null ? paraCampo(i.preco) : ''}" placeholder="0,00" autocomplete="off"></label><label class="campo"><span data-rc></span><input name="cx" inputmode="decimal" value="${String(i.cx || 1).replace('.', ',')}" placeholder="0" autocomplete="off"></label></div>
      <div data-ult></div>${i.nv ? campo(`Vai vender ${i.un === 'kg' ? 'o quilo' : 'a unidade'} a`, 'vd', i.vd ? paraCampo(i.vd) : '', { num: 1, dica: '0,00', ajuda: 'Pode deixar para o final.' }) : ''}
      <div class="c conta1" data-res></div>${tinha || i.meu ? h`<button type="button" class="b s m" data-sai>Tirar da lista</button>` : ''}<div class="lin f dois"><button type="button" class="b s" data-so>${i.ok ? 'Não peguei' : tinha ? 'Salvar' : 'Pôr na lista'}</button><button class="b">Peguei</button></div>`, { ...op, aoEnviar: (f) => { salva(f, true) } })
    const f = $('form', d), E = () => f.emb.value, nq = () => (avulso(E()) ? 1000 : lerQtd(f.qpe.value, i.un)), nc = () => { const v = f.cx.value.trim(); if (!v) return 0; const q = lerQtd(v, E() === 'kg' ? 'kg' : 'un'); return q == null ? null : q / 1000 }
    /** último preço, na medida que está sendo comprada agora */
    const ultima = () => { const q = nq(); return i.ult && q ? Math.round((i.ult.cent * q) / i.ult.qpe) : null }
    const ve = () => {
      const e = E(), av = avulso(e), p = lerDinheiro(f.preco.value), q = nq(), n = nc(), u = ultima(), Un = i.un === 'kg' ? 'kg' : 'un'
      $('[data-rp]', d).textContent = av ? `Preço ${e === 'kg' ? 'do quilo' : 'da unidade'}` : `Preço de 1 ${e}`; $('[data-rc]', d).textContent = av ? (e === 'kg' ? 'Quantos quilos' : 'Quantas unidades') : `${/o$/.test(e) ? 'Quantos' : 'Quantas'} ${e}s`; $('[data-cq]', d).hidden = av; $('[data-rq]', d).textContent = `${i.un === 'kg' ? 'Quilos' : 'Unidades'} por ${e}`
      pinta($('[data-ult]', d), u ? h`<button type="button" class="ult" data-u="${u}"><span>Última: <b>${R(u)}</b>${i.ult.forn ? ` · ${i.ult.forn}` : ''} · ${data(diaDe(i.ult.em))}</span>${p && p !== u ? h`<b class="${p > u ? 'ruim' : 'verde'}">${p > u ? 'subiu' : 'caiu'} ${pct(Math.abs(Math.round(((p - u) / u) * 100)))}</b>` : p ? '' : h`<b class="verde">Usar</b>`}</button>` : h`<p class="mu pq">Primeira compra deste produto: ainda não há último preço.</p>`)
      const c1 = p && q ? divR(p * 1000, q) : null, vd = i.nv ? lerDinheiro(f.vd.value) : i.venda, mg = c1 && vd ? Math.round(((vd - c1) / vd) * 100) : null
      pinta($('[data-res]', d), h`<div class="kv"><span>Total</span><b>${p && n ? R(Math.round(p * n)) : '—'}</b></div>${av || !n || !q ? '' : h`<div class="kv"><span>Dá no total</span><span>${Qc(n * q, Un)}</span></div>`}<div class="kv"><span>Sai cada ${i.un === 'kg' ? 'quilo' : 'unidade'}</span><span>${c1 ? R(c1) : '—'}</span></div>${mg == null ? '' : h`<div class="kv"><span>Vendendo a ${R(vd)}</span><span class="${mg <= 0 ? 'ruim' : ''}">${mg <= 0 ? 'dá prejuízo' : `sobra ${mg}%`}</span></div>`}${i.nv ? '' : h`<div class="kv"><span>Sobrou na loja</span><span>${Qc(i.tem, Un)}</span></div>`}`)
    }
    const salva = (o, ok) => {
      const cx = obriga(nc(), `Digite a quantidade${E() === 'kg' ? ' em quilos' : ' inteira'}.`), preco = o.preco.trim() ? obriga(lerDinheiro(o.preco), 'Preço inválido.') : null, qpe = obriga(nq() || null, `Digite quanto vem em cada ${E()}.`)
      if (!cx) throw new Error(ok ? 'Digite quanto você pegou.' : 'Digite a quantidade, ou toque em Tirar da lista.'); if (ok && !preco) throw new Error('Digite o preço.')
      muda(id, { cx, preco, qpe, emb: E(), forn: lerForn(o, 'forn'), ok, ...(i.nv && { vd: o.vd.trim() ? obriga(lerDinheiro(o.vd), 'Preço de venda inválido.') : null }) }); pintaLista()
    }
    ligaForn(d); d.addEventListener('input', ve); d.addEventListener('change', ve); ve()
    d.addEventListener('click', (e) => { const u = e.target.closest('[data-u]'); if (u) { f.preco.value = paraCampo(Number(u.dataset.u)); f.dispatchEvent(new Event('input', { bubbles: true })) } if (e.target.closest('[data-sai]')) { st.avs = st.avs.filter((y) => y.id !== id); if (de(id)) muda(id, { cx: 0, ok: false, preco: null, ped: false }); else { delete st.itens[id]; grava() } d.close(); return pintaLista() } if (e.target.closest('[data-so]')) try { salva(Object.fromEntries(new FormData(f)), false); d.close() } catch (y) { avisar(y.message, true) } })
    if (pegando) setTimeout(() => f.preco.focus(), 60)
  }
  const ac = {
    filtro: ({ d }) => { filtro = d; busca = ''; $('[data-b]', x.raiz()).value = ''; pintaLista() },
    item: ({ id }) => abre(id),
    pegar: ({ id }) => { const i = item(de(id)); if (i.ok) { muda(id, { ok: false }); return pintaLista() } if (!i.cx || !i.preco) return abre(id, true); muda(id, { ok: true }); pintaLista() },
    por: ({ id }) => { muda(id, { cx: 1, ok: false }); pintaLista() },
    novo: () => janela('Produto novo', h`${campo('Nome', 'nome', busca.trim(), { max: 60 })}${escolha('Na loja, vende por', 'un', [['kg', 'Quilo'], ['un', 'Unidade']], 'kg')}<p class="mu pq">Ele entra no cadastro quando você finalizar a compra.</p><div class="lin f"><button class="b">Continuar</button></div>`, { ...op, aoEnviar: (f) => {
      const nome = f.nome.trim(), ch = chave(nome); if (!ch) throw new Error('Digite o nome do produto.'); if ((st.base.fora ?? []).includes(ch)) throw new Error('Este produto já está no cadastro, mas fora do caixa ou feito na loja.')
      let l = linhas().find((y) => chave(y.nome) === ch); if (!l) { l = { id: 'n:' + novoId(), nome, cat: 'Outros', un: f.un, emb: 'caixa', qpe: f.un === 'kg' ? 20000 : 12000 }; st.avs.push(l); grava() } busca = ''; const b = $('[data-b]', x.raiz()); if (b) b.value = ''; filtro = 'falta'; muda(l.id, { cx: item(l).cx || 1 }); pintaLista(); setTimeout(() => abre(l.id), 30)
    } }),
    orc: () => janela('Orçamento da compra', h`${campo('Quanto pode gastar', 'v', st.orc ? paraCampo(st.orc) : '', { num: 1, dica: '800,00', ajuda: 'Vazio = sem limite. A lista avisa quanto ainda resta.' })}<div class="lin f"><button class="b">Salvar</button></div>`, { ...op, aoEnviar: ({ v }) => { st.orc = v.trim() ? obriga(lerDinheiro(v), 'Valor inválido.') : 0; grava(); desenha() } }),
    limpar: () => janela('Recomeçar a lista?', h`<p>Apaga quantidades, preços e marcações deste celular. A lista volta para a sugestão do estoque. Pedidos já enviados e compras finalizadas não mudam.</p><div class="lin f"><button class="b p">Recomeçar</button></div>`, { ...op, aoEnviar: () => { st.itens = {}; st.avs = []; st.cmds = {}; filtro = null; busca = ''; grava(); desenha() } }),
    zap: () => {
      const ls = todos().filter((i) => i.cx > 0 && !i.ok); if (!ls.length) return avisar('Ponha na lista o que você quer pedir.', true)
      janelaZap({ fornecedores: forns(), itens: ls.map((i) => ({ ...i, marca: true })), loja: st.base.loja, semRede: () => !navigator.onLine, aoAbrir: (fo, tel, m) => {
        for (const i of m) muda(i.id, { ped: true, ...(fo && { forn: fo.id }) }); pintaLista()
        if (!fo || fo.telefone === tel) return; const nv = st.novos.find((n) => n.id === fo.id), bs = st.base.forn.find((n) => n.id === fo.id); if (nv) nv.telefone = tel; if (bs) bs.telefone = tel; grava()
        if (!nv && !x.fora) api.comandar('fornecedor.salvar', { id: fo.id, nome: fo.nome, cnpj: fo.cnpj, telefone: tel }).catch(() => {})
      } })
    },
    fim: () => {
      const ls = todos().filter((i) => i.ok); if (!ls.length) return avisar('Marque o que você já pegou.', true); if (ls.some((i) => !i.preco || !i.cx)) return avisar('Falta o preço de ' + ls.find((i) => !i.preco || !i.cx).nome + '.', true)
      if (x.fora) return avisar('Para finalizar precisa de internet e do seu PIN. A lista continua guardada aqui.', true)
      const gs = [...new Set(ls.map((i) => i.forn ?? ''))].sort((a, b) => !a - !b).map((k) => ({ k, ls: ls.filter((i) => (i.forn ?? '') === k) })), tot = (l) => l.reduce((t, i) => t + vale(i), 0)
      const d = janela('Finalizar compra', h`${gs.map((g, n) => h`<div class="c pilha"><div class="lin"><b>${g.k ? nomeF(g.k) : 'Sem fornecedor'}</b><span class="sep"></span><b>${R(tot(g.ls))}</b></div><p class="mu pq">${g.ls.map((i) => `${i.nome} (${varios(i.cx, i.emb)})`).join(', ')}</p>${g.ls.filter((i) => i.nv).map((i) => h`<label class="kv"><span><b>${i.nome}</b><div class="mu pq">Novo no cadastro · sai a ${R(divR(i.preco * 1000, i.qpe))}/${i.un}</div></span><span>Vender a <input class="qtdb" name="vd_${i.id}" inputmode="decimal" value="${i.vd ? paraCampo(i.vd) : ''}" placeholder="0,00" aria-label="Vender ${i.nome} a"></span></label>`)}${g.k ? '' : campoForn('f' + n, '', 'Escolha')}${escolha('Como pagou', 'p' + n, FORMAS_FORA, 'pix')}<span data-vence="p${n}" hidden>${campo('Paga até', 'v' + n, somaDias(hoje(), 7), { tipo: 'date' })}</span></div>`)}
        <fieldset class="opc gr dest2"><legend>A mercadoria</legend><label><input type="radio" name="destino" value="loja" checked><span><b>Conferir na loja</b><small>Entra no estoque e no financeiro quando a equipe receber</small></span></label><label><input type="radio" name="destino" value="agora"><span><b>Já conferi</b><small>Entra agora no depósito e no financeiro</small></span></label></fieldset>
        <div class="kv"><b>Total da compra</b><b>${R(tot(ls))}</b></div><div class="lin f"><button class="b">Finalizar</button></div>`, { ...op, aoEnviar: async (f) => {
        for (const i of ls) if (i.nv) { i.vd = obriga(lerDinheiro(f['vd_' + i.id] ?? ''), `Por quanto vai vender ${i.nome}?`); muda(i.id, { vd: i.vd }) }
        const pr = gs.map((g, n) => { const forn = g.k || lerForn(f, 'f' + n); if (!forn) throw new Error('Escolha o fornecedor.'); return { g, k: g.k, ls: g.ls, forn, forma: f['p' + n], vence: f['p' + n] === 'pendente' ? obriga(f['v' + n], 'Escolha até quando paga.') : null } })
        // um envio por fornecedor. Cada um tem número próprio guardado: se a internet cair no meio, tentar de novo não repete
        for (const g of pr) {
          if (g.g.numero) continue
          const nv = st.novos.find((n) => n.id === g.forn); if (nv) { await api.comandar('fornecedor.salvar', { id: nv.id, nome: nv.nome, telefone: nv.telefone, cnpj: '' }, undefined, nv.cmd); st.novos = st.novos.filter((n) => n !== nv); st.base.forn.push({ id: nv.id, nome: nv.nome, telefone: nv.telefone, cnpj: '' }) }
          // produto que ainda não existe: entra no cadastro antes, com número próprio guardado para não repetir
          for (const i of g.ls) if (i.nv) {
            const m = st.itens[i.id]; m.nid ??= novoId(); if (m.vd0 !== i.vd) { m.ncmd = novoId(); m.vd0 = i.vd } grava()
            await api.comandar('produto.salvar', { id: m.nid, nome: i.nome, categoria: i.cat, unidade: i.un, precoCent: i.vd, embalagens: avulso(i.emb) ? [] : [{ nome: i.emb, qtd: i.qpe }] }, undefined, m.ncmd)
            const { nid, ncmd, vd0, ...resto } = m, velho = i.id; st.base.linhas.push({ id: nid, nome: i.nome, un: i.un, tem: 0, sug: 0, emb: i.emb, qpe: i.qpe, embs: [], venda: vd0, ult: null }); st.itens[nid] = resto; delete st.itens[velho]; st.avs = st.avs.filter((y) => y.id !== velho); i.id = nid; i.nv = false; grava()
          }
          const ck = f.destino + '|' + JSON.stringify([g.forn, g.forma, g.vence, g.ls.map((i) => [i.id, i.cx, i.qpe, i.preco])]), cmd = (st.cmds[ck] ??= novoId()); grava()
          const its = g.ls.map((i) => (Number.isInteger(i.cx) ? i : { ...i, cx: 1, qpe: Math.round(i.cx * 1000), preco: vale(i) }))
          const r = f.destino === 'agora' ? await api.comandar('compra.receber', { fornecedorId: g.forn, local: 'deposito', itens: its.map((i) => ({ produtoId: i.id, embalagens: i.cx, qtd: i.cx * i.qpe, custoCent: i.cx * i.preco })), pagamento: { forma: g.forma, ...(g.vence && { vence: g.vence }) } }, undefined, cmd)
            : await api.comandar('pedido.criar', { fornecedorId: g.forn, entrega: hoje(), confirmado: true, obs: obsDe(g.forma, g.vence), itens: its.map((i) => ({ produtoId: i.id, embalagem: i.emb, embalagens: i.cx, qtdPorEmb: i.qpe, custoEmbCent: i.preco })) }, undefined, cmd)
          g.g.numero = r.numero; delete st.cmds[ck]; for (const i of g.ls) { delete st.itens[i.id]; st.base.linhas.find((l) => l.id === i.id).sug = 0 } grava()
        }
        filtro = null; const feitos = gs.map((g) => g.numero); avisar(f.destino === 'agora' ? `Compra nº ${feitos.join(', ')} no estoque.` : `Pedido nº ${feitos.join(', ')} pronto para conferir na loja.`); x.refaz()
      } })
      ligaForn(d); const v = () => { for (const e of $$('[data-vence]', d)) e.hidden = $(`[name="${e.dataset.vence}"]`, d).value !== 'pendente' }; d.addEventListener('change', v); d.addEventListener('input', v); d.addEventListener('close', () => x.raiz()?.isConnected && pintaLista())
    },
  }
  if (x.fora) return desenha()
  if (st.base) desenha()
  try {
    const [s, ps, co, cf] = await x.busca(); const ult = {}
    for (const r of co.recebimentos) for (const i of r.itens) if (!ult[i.produtoId] && i.custoCent && i.qtd) { const n = i.embalagens || 1; ult[i.produtoId] = { cent: Math.round(i.custoCent / n), qpe: i.qtd / n, em: r.em, forn: r.fornecedor } }
    st = ler(); const antes = JSON.stringify([st.base?.linhas, st.base?.forn]), nomes = Object.fromEntries(linhas().map((l) => [l.id, chave(l.nome)]))
    const atuais = s.linhas.map((l) => { const p = ps.find((y) => y.id === l.produtoId), embs = (p?.embalagens ?? []).map((e) => e.nome), pr = embs.length ? null : [...LISTA, ...MAIS].find((y) => chave(y[0]) === chave(l.nome) && y[2] === l.unidade); return { id: l.produtoId, nome: l.nome, un: l.unidade, tem: l.vendavel, sug: pr ? Math.ceil((l.sugerido * l.qtdPorEmb) / pr[4]) : l.sugerido, emb: pr ? pr[3] : l.embalagem, qpe: pr ? pr[4] : l.qtdPorEmb, embs, venda: p?.precoCent ?? 0, ult: ult[l.produtoId] ?? null } })
    const forn = co.fornecedores.map(({ id, nome, telefone, cnpj }) => ({ id, nome, telefone, cnpj })), nova = !st.base || !rede; rede = true
    const ids = new Set(atuais.map((l) => l.id)); st.base = { em: new Date().toISOString(), loja: cf.config.loja, linhas: atuais, forn, fora: ps.filter((p) => !ids.has(p.id)).map((p) => chave(p.nome)) }; st.novos = st.novos.filter((n) => !forn.some((y) => y.id === n.id)); 
    // quem foi cadastrado nesse meio tempo herda o que já estava anotado
    for (const [id, m] of Object.entries(st.itens)) { const real = atuais.find((l) => l.id === id || chave(l.nome) === nomes[id]); if (real && real.id !== id) { const { nid, ncmd, vd0, ...r } = m; st.itens[real.id] ??= r; delete st.itens[id] } }
    st.avs = st.avs.filter((l) => !atuais.some((y) => chave(y.nome) === chave(l.nome))); const vivos = new Set(linhas().map((l) => l.id)); for (const id of Object.keys(st.itens)) if (!vivos.has(id)) delete st.itens[id]; grava()
    if (!x.raiz()?.isConnected) return; if (nova) desenha(); else if (JSON.stringify([atuais, forn]) !== antes) pintaLista()
  } catch (e) { if (!e.rede || !st.base) throw e; rede = false; if (x.raiz()?.isConnected) desenha() }
}
/** aberta da tela de entrada, sem internet */
export function ceasaFora(app, voltar) {
  pinta(app, h`<div class="rt so"><main><div class="app-t"><button class="vol" data-v aria-label="Voltar">${ic('volta')}</button><b>Lista do Ceasa</b></div><div class="cp"></div></main></div>`)
  const cp = $('.cp', app); let ac = {}; $('[data-v]', app).onclick = voltar
  cp.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) ac[b.dataset.a]?.(b.dataset) }
  return ceasa({ fora: true, raiz: () => cp, poe: (t, a = {}) => { pinta(cp, t); ac = a } })
}
