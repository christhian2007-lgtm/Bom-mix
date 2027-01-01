// Mega Hortifruti · Lista do Ceasa: o que falta comprar, o que já peguei e quanto gastei.
// A lista mora neste aparelho e funciona sem internet. Só ao finalizar (com internet) vira pedido ou entrada no estoque.
import { h, $, $$, pinta, R, Qc, data, hoje, hora, lerDinheiro, lerQtd, paraCampo, janela, campo, escolha, avisar, obriga, ic, pct } from './base.js'
import { guardaSegura, guardaJson, novoId } from './api.js'
import { somaDias, divR, diaDe } from './nucleo/motor.js'
import { arte } from './arte.js'
const K = 'mega.ceasa', SAIU = 'mega.ceasa.saiu', VAZIA = () => ({ base: null, itens: {}, novos: [], cmds: {}, orc: 0 })
const ler = () => ({ ...VAZIA(), ...guardaJson(guardaSegura, K, {}) })
const guardar = (s) => { try { guardaSegura.setItem(K, JSON.stringify(s)) } catch { avisar('Sem espaço neste celular para guardar a lista.', true) } }
/** na tela de entrada, sem internet: dá para abrir a lista se alguém da gerência deixou uma neste aparelho e não saiu da conta */
export const temLista = () => !!ler().base && guardaSegura.getItem(SAIU) !== '1'
export const saiu = () => guardaSegura.setItem(SAIU, '1')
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

let filtro = 'falta', busca = ''
/** x: { api, poe(html, acoes), raiz(), refaz(), fora } · fora = aberta sem entrar, sem internet */
export async function ceasa(x) {
  const { api } = x; let st = ler(), rede = !x.fora; if (!x.fora) guardaSegura.removeItem(SAIU)
  const grava = () => guardar(st), forns = () => [...(st.base?.forn ?? []), ...st.novos.filter((n) => !st.base?.forn.some((f) => f.id === n.id))].sort((a, b) => a.nome.localeCompare(b.nome)), nomeF = (id) => forns().find((f) => f.id === id)?.nome
  /** o item como está agora: o que a pessoa mexeu por cima da sugestão */
  const item = (l) => { const m = st.itens[l.id]; return { ...l, cx: l.sug, preco: null, forn: null, ok: false, ...m } }
  const todos = () => (st.base?.linhas ?? []).map(item), vale = (i) => (i.preco == null ? 0 : Math.round(i.cx * i.preco))
  const muda = (id, m) => { const l = st.base.linhas.find((y) => y.id === id); st.itens[id] = { cx: l.sug, emb: l.emb, qpe: l.qpe, preco: null, forn: null, ok: false, ...st.itens[id], ...m }; grava() }
  const abas = (ls) => [['falta', 'Falta pegar', ls.filter((i) => i.cx > 0 && !i.ok)], ['ok', 'Peguei', ls.filter((i) => i.ok)], ['todos', 'Todos', ls]]
  const sobre = (i) => [i.preco != null ? `${R(i.preco)}/${i.emb}` : i.ult ? `última ${R(i.ult.cent)}` : '', i.forn ? nomeF(i.forn) : '', i.ped ? 'já pedido' : ''].filter(Boolean).join(' · ')
  const linha = (i) => h`<div class="ceas ${i.ok ? 'ok' : ''}"><button class="chk" data-a="pegar" data-id="${i.id}" role="checkbox" aria-checked="${String(i.ok)}" aria-label="Peguei ${i.nome}"><i>${i.ok ? ic('certo') : ''}</i></button><button class="corpo" data-a="item" data-id="${i.id}">${arte(i.nome)}<span class="m"><b>${i.nome}</b><span class="mu">${sobre(i)}</span><span class="mu ${i.tem > 0 ? '' : 'ruim'}">${i.tem > 0 ? 'Sobrou ' + Qc(i.tem, i.un) : 'Acabou'}</span></span><span class="v">${i.cx > 0 ? h`<b>${varios(i.cx, i.emb)}</b><span class="mu">${i.preco == null ? 'pôr preço' : R(vale(i))}</span>` : h`<span class="mais">Pôr</span>`}</span></button></div>`
  const pintaLista = () => {
    const r = x.raiz(), ls = todos(), ab = abas(ls), q = tira(busca.trim()); if (!$('[data-lc]', r)) return
    pinta($('[data-ab]', r), ab.map(([k, t, l]) => h`<button data-a="filtro" data-d="${k}" aria-pressed="${String(!q && filtro === k)}">${t} (${l.length})</button>`))
    const v = (q ? ls.filter((i) => tira(i.nome).includes(q)) : ab.find(([k]) => k === filtro)[2]).sort((a, b) => a.nome.localeCompare(b.nome)), pg = ls.filter((i) => i.ok), tot = pg.reduce((t, i) => t + vale(i), 0)
    pinta($('[data-lc]', r), v.length ? h`<div class="lista">${v.map(linha)}</div>` : h`<div class="vazio">${q ? 'Nenhum produto com esse nome.' : filtro === 'ok' ? 'Toque no quadradinho quando pegar o produto.' : pg.length ? 'Pegou tudo. Toque em Finalizar.' : 'Nada para comprar hoje. Em "Todos" você acrescenta.'}</div>`)
    const falta = st.orc ? st.orc - tot : null
    pinta($('[data-tot]', r), h`<small>${falta == null ? `Gasto · ${pg.length} ${pg.length === 1 ? 'produto' : 'produtos'}` : falta < 0 ? h`<span class="ruim">Passou ${R(-falta)}</span>` : `Gasto · restam ${R(falta)}`}</small><b>${R(tot)}</b>`)
  }
  const desenha = () => {
    if (!st.base.linhas.length) return x.poe(h`<div class="cab"><h1>Lista do Ceasa</h1></div><div class="nada-app">${arte('Cenoura')}<b>Cadastre os produtos primeiro</b><p>A lista se monta sozinha com o que você vende.</p><a class="b" href="#produtos">Cadastrar produtos</a></div>`)
    x.poe(h`<div class="cab"><h1>Lista do Ceasa</h1><button class="b s" data-a="orc">${st.orc ? 'Até ' + R(st.orc) : 'Orçamento'}</button><button class="b s" data-a="zap">Pedir no WhatsApp</button></div>${rede ? '' : h`<p class="nota">Sem internet. Pode anotar: tudo fica guardado neste celular. Estoque visto em ${data(diaDe(st.base.em))} às ${hora(st.base.em)}.</p>`}<input class="in" data-b placeholder="Buscar produto" value="${busca}" autocomplete="off" enterkeyhint="search" aria-label="Buscar produto"><div class="abas" data-ab></div><div data-lc></div><div class="lin f"><button class="b s m" data-a="limpar">Recomeçar a lista</button></div><div class="fixo"><span data-tot></span><button class="b" data-a="fim">Finalizar</button></div>`, ac)
    x.raiz().oninput = (e) => { if (e.target.matches('[data-b]')) { busca = e.target.value; pintaLista() } }; pintaLista()
  }
  const op = { rasc: false } // a própria lista já fica guardada
  /** escolher, deixar para depois ou cadastrar ali mesmo */
  const campoForn = (n, atual, vazio) => h`${escolha('Fornecedor', n, [['', vazio], ...forns().map((f) => [f.id, f.nome]), ['novo', 'Novo fornecedor']], atual ?? '')}<div class="g2" data-novo="${n}" hidden>${campo('Nome', n + 'Nome', '', { max: 60 })}${campo('WhatsApp', n + 'Tel', '', { tipo: 'tel', dica: '21 99999-0000' })}</div>`
  const ligaForn = (d) => { const v = () => { for (const e of $$('[data-novo]', d)) e.hidden = $(`[name="${e.dataset.novo}"]`, d).value !== 'novo' }; d.addEventListener('change', v); d.addEventListener('input', v); v() }
  const lerForn = (f, n) => { if (f[n] !== 'novo') return f[n] || null; const nome = f[n + 'Nome'].trim(); if (!nome) throw new Error('Digite o nome do fornecedor.'); const ja = forns().find((y) => tira(y.nome) === tira(nome)); if (ja) return ja.id; const novo = { id: novoId(), cmd: novoId(), nome, telefone: f[n + 'Tel'].trim(), cnpj: '' }; st.novos.push(novo); grava(); return novo.id }
  const abre = (id, pegando) => {
    const i = item(st.base.linhas.find((l) => l.id === id)), U = i.un === 'kg' ? 'kg' : 'unidade', ops = [...new Set([i.emb, ...i.embs, ...EMB, U])]
    const d = janela(i.nome, h`${campoForn('forn', i.forn, 'Escolher depois')}
      <div class="g2">${escolha('Vem em', 'emb', ops.map((e) => [e, e === 'kg' ? 'por quilo' : e === 'unidade' ? 'por unidade' : e]), i.emb)}<label class="campo" data-cq><span data-rq></span><input name="qpe" inputmode="decimal" value="${String(i.qpe / 1000).replace('.', ',')}" autocomplete="off"></label></div>
      <div class="g2"><label class="campo"><span data-rp></span><input name="preco" inputmode="decimal" value="${i.preco != null ? paraCampo(i.preco) : ''}" placeholder="0,00" autocomplete="off"></label><label class="campo"><span data-rc></span><input name="cx" inputmode="decimal" value="${i.cx ? String(i.cx).replace('.', ',') : ''}" placeholder="0" autocomplete="off"></label></div>
      <div data-ult></div>
      <div class="c conta1" data-res></div><div class="lin f dois"><button type="button" class="b s" data-so>${i.ok ? 'Não peguei' : 'Só guardar'}</button><button class="b">Peguei</button></div>`, { ...op, aoEnviar: (f) => { salva(f, true) } })
    const f = $('form', d), E = () => f.emb.value, nq = () => (avulso(E()) ? 1000 : lerQtd(f.qpe.value, i.un)), nc = () => { const v = f.cx.value.trim(); if (!v) return 0; const q = lerQtd(v, E() === 'kg' ? 'kg' : 'un'); return q == null ? null : q / 1000 }
    /** último preço, na medida que está sendo comprada agora */
    const ultima = () => { const q = nq(); return i.ult && q ? Math.round((i.ult.cent * q) / i.ult.qpe) : null }
    const ve = () => {
      const e = E(), av = avulso(e), p = lerDinheiro(f.preco.value), q = nq(), n = nc(), u = ultima(), Un = i.un === 'kg' ? 'kg' : 'un'
      $('[data-rp]', d).textContent = av ? `Preço ${e === 'kg' ? 'do quilo' : 'da unidade'}` : `Preço de 1 ${e}`; $('[data-rc]', d).textContent = av ? (e === 'kg' ? 'Quantos quilos' : 'Quantas unidades') : `${/o$/.test(e) ? 'Quantos' : 'Quantas'} ${e}s`; $('[data-cq]', d).hidden = av; $('[data-rq]', d).textContent = `${i.un === 'kg' ? 'Quilos' : 'Unidades'} por ${e}`
      pinta($('[data-ult]', d), u ? h`<button type="button" class="ult" data-u="${u}"><span>Última: <b>${R(u)}</b>${i.ult.forn ? ` · ${i.ult.forn}` : ''} · ${data(diaDe(i.ult.em))}</span>${p && p !== u ? h`<b class="${p > u ? 'ruim' : 'verde'}">${p > u ? 'subiu' : 'caiu'} ${pct(Math.abs(Math.round(((p - u) / u) * 100)))}</b>` : p ? '' : h`<b class="verde">Usar</b>`}</button>` : h`<p class="mu pq">Primeira compra deste produto: ainda não há último preço.</p>`)
      const c1 = p && q ? divR(p * 1000, q) : null, mg = c1 && i.venda ? Math.round(((i.venda - c1) / i.venda) * 100) : null
      pinta($('[data-res]', d), h`<div class="kv"><span>Total</span><b>${p && n ? R(Math.round(p * n)) : '—'}</b></div>${av || !n || !q ? '' : h`<div class="kv"><span>Dá no total</span><span>${Qc(n * q, Un)}</span></div>`}<div class="kv"><span>Sai cada ${i.un === 'kg' ? 'quilo' : 'unidade'}</span><span>${c1 ? R(c1) : '—'}</span></div>${mg == null ? '' : h`<div class="kv"><span>Vendendo a ${R(i.venda)}</span><span class="${mg <= 0 ? 'ruim' : ''}">${mg <= 0 ? 'dá prejuízo' : `sobra ${mg}%`}</span></div>`}<div class="kv"><span>Sobrou na loja</span><span>${Qc(i.tem, Un)}</span></div>`)
    }
    const salva = (o, ok) => {
      const cx = obriga(nc(), `Digite a quantidade${E() === 'kg' ? ' em quilos' : ' inteira'}.`), preco = o.preco.trim() ? obriga(lerDinheiro(o.preco), 'Preço inválido.') : null, qpe = obriga(nq() || null, `Digite quanto vem em cada ${E()}.`)
      if (ok && !cx) throw new Error('Digite quanto você pegou.'); if (ok && !preco) throw new Error('Digite o preço.')
      muda(id, { cx, preco, qpe, emb: E(), forn: lerForn(o, 'forn'), ok }); pintaLista()
    }
    ligaForn(d); d.addEventListener('input', ve); d.addEventListener('change', ve); ve()
    d.addEventListener('click', (e) => { const u = e.target.closest('[data-u]'); if (u) { f.preco.value = paraCampo(Number(u.dataset.u)); f.dispatchEvent(new Event('input', { bubbles: true })) } if (e.target.closest('[data-so]')) try { salva(Object.fromEntries(new FormData(f)), false); d.close() } catch (y) { avisar(y.message, true) } })
    if (pegando) setTimeout(() => f.preco.focus(), 60)
  }
  const ac = {
    filtro: ({ d }) => { filtro = d; busca = ''; $('[data-b]', x.raiz()).value = ''; pintaLista() },
    item: ({ id }) => abre(id),
    pegar: ({ id }) => { const i = item(st.base.linhas.find((l) => l.id === id)); if (i.ok) { muda(id, { ok: false }); return pintaLista() } if (!i.cx || !i.preco) return abre(id, true); muda(id, { ok: true }); pintaLista() },
    orc: () => janela('Orçamento da compra', h`${campo('Quanto pode gastar', 'v', st.orc ? paraCampo(st.orc) : '', { num: 1, dica: '800,00', ajuda: 'Vazio = sem limite. A lista avisa quanto ainda resta.' })}<div class="lin f"><button class="b">Salvar</button></div>`, { ...op, aoEnviar: ({ v }) => { st.orc = v.trim() ? obriga(lerDinheiro(v), 'Valor inválido.') : 0; grava(); desenha() } }),
    limpar: () => janela('Recomeçar a lista?', h`<p>Apaga quantidades, preços e marcações deste celular. A lista volta para a sugestão do estoque. Pedidos já enviados e compras finalizadas não mudam.</p><div class="lin f"><button class="b p">Recomeçar</button></div>`, { ...op, aoEnviar: () => { st.itens = {}; st.cmds = {}; filtro = 'falta'; busca = ''; grava(); desenha() } }),
    zap: () => {
      const ls = todos().filter((i) => i.cx > 0 && !i.ok); if (!ls.length) return avisar('Não falta pegar nada. Ponha a quantidade dos produtos primeiro.', true)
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
      const d = janela('Finalizar compra', h`${gs.map((g, n) => h`<div class="c pilha"><div class="lin"><b>${g.k ? nomeF(g.k) : 'Sem fornecedor'}</b><span class="sep"></span><b>${R(tot(g.ls))}</b></div><p class="mu pq">${g.ls.map((i) => `${i.nome} (${varios(i.cx, i.emb)})`).join(', ')}</p>${g.k ? '' : campoForn('f' + n, '', 'Escolha')}${escolha('Como pagou', 'p' + n, FORMAS_FORA, 'pix')}<span data-vence="p${n}" hidden>${campo('Paga até', 'v' + n, somaDias(hoje(), 7), { tipo: 'date' })}</span></div>`)}
        <fieldset class="opc gr dest2"><legend>A mercadoria</legend><label><input type="radio" name="destino" value="loja" checked><span><b>Conferir na loja</b><small>Entra no estoque e no financeiro quando a equipe receber</small></span></label><label><input type="radio" name="destino" value="agora"><span><b>Já conferi</b><small>Entra agora no depósito e no financeiro</small></span></label></fieldset>
        <div class="kv"><b>Total da compra</b><b>${R(tot(ls))}</b></div><div class="lin f"><button class="b">Finalizar</button></div>`, { ...op, aoEnviar: async (f) => {
        const pr = gs.map((g, n) => { const forn = g.k || lerForn(f, 'f' + n); if (!forn) throw new Error('Escolha o fornecedor.'); return { g, k: g.k, ls: g.ls, forn, forma: f['p' + n], vence: f['p' + n] === 'pendente' ? obriga(f['v' + n], 'Escolha até quando paga.') : null } })
        // um envio por fornecedor. Cada um tem número próprio guardado: se a internet cair no meio, tentar de novo não repete
        for (const g of pr) {
          if (g.g.numero) continue
          const nv = st.novos.find((n) => n.id === g.forn); if (nv) { await api.comandar('fornecedor.salvar', { id: nv.id, nome: nv.nome, telefone: nv.telefone, cnpj: '' }, undefined, nv.cmd); st.novos = st.novos.filter((n) => n !== nv); st.base.forn.push({ id: nv.id, nome: nv.nome, telefone: nv.telefone, cnpj: '' }) }
          const ck = f.destino + '|' + JSON.stringify([g.forn, g.forma, g.vence, g.ls.map((i) => [i.id, i.cx, i.qpe, i.preco])]), cmd = (st.cmds[ck] ??= novoId()); grava()
          const its = g.ls.map((i) => (Number.isInteger(i.cx) ? i : { ...i, cx: 1, qpe: Math.round(i.cx * 1000), preco: vale(i) }))
          const r = f.destino === 'agora' ? await api.comandar('compra.receber', { fornecedorId: g.forn, local: 'deposito', itens: its.map((i) => ({ produtoId: i.id, embalagens: i.cx, qtd: i.cx * i.qpe, custoCent: i.cx * i.preco })), pagamento: { forma: g.forma, ...(g.vence && { vence: g.vence }) } }, undefined, cmd)
            : await api.comandar('pedido.criar', { fornecedorId: g.forn, entrega: hoje(), confirmado: true, obs: obsDe(g.forma, g.vence), itens: its.map((i) => ({ produtoId: i.id, embalagem: i.emb, embalagens: i.cx, qtdPorEmb: i.qpe, custoEmbCent: i.preco })) }, undefined, cmd)
          g.g.numero = r.numero; delete st.cmds[ck]; for (const i of g.ls) { delete st.itens[i.id]; st.base.linhas.find((l) => l.id === i.id).sug = 0 } grava()
        }
        filtro = 'falta'; const feitos = gs.map((g) => g.numero); avisar(f.destino === 'agora' ? `Compra nº ${feitos.join(', ')} no estoque.` : `Pedido nº ${feitos.join(', ')} pronto para conferir na loja.`); x.refaz()
      } })
      ligaForn(d); const v = () => { for (const e of $$('[data-vence]', d)) e.hidden = $(`[name="${e.dataset.vence}"]`, d).value !== 'pendente' }; d.addEventListener('change', v); d.addEventListener('input', v); d.addEventListener('close', () => x.raiz()?.isConnected && pintaLista())
    },
  }
  if (x.fora) return desenha()
  if (st.base) desenha()
  try {
    const [s, ps, co, cf] = await x.busca(); const ult = {}
    for (const r of co.recebimentos) for (const i of r.itens) if (!ult[i.produtoId] && i.custoCent && i.qtd) { const n = i.embalagens || 1; ult[i.produtoId] = { cent: Math.round(i.custoCent / n), qpe: i.qtd / n, em: r.em, forn: r.fornecedor } }
    st = ler(); const antes = JSON.stringify([st.base?.linhas, st.base?.forn])
    const linhas = s.linhas.map((l) => { const p = ps.find((y) => y.id === l.produtoId), embs = (p?.embalagens ?? []).map((e) => e.nome); return { id: l.produtoId, nome: l.nome, un: l.unidade, tem: l.vendavel, sug: l.sugerido, emb: l.embalagem, qpe: l.qtdPorEmb, embs, venda: p?.precoCent ?? 0, ult: ult[l.produtoId] ?? null } })
    const forn = co.fornecedores.map(({ id, nome, telefone, cnpj }) => ({ id, nome, telefone, cnpj })), nova = !st.base || !rede; rede = true
    st.base = { em: new Date().toISOString(), loja: cf.config.loja, linhas, forn }; st.novos = st.novos.filter((n) => !forn.some((y) => y.id === n.id)); for (const id of Object.keys(st.itens)) if (!linhas.some((l) => l.id === id)) delete st.itens[id]; grava()
    if (!x.raiz()?.isConnected) return; if (nova) desenha(); else if (JSON.stringify([linhas, forn]) !== antes) pintaLista()
  } catch (e) { if (!e.rede || !st.base) throw e; rede = false; if (x.raiz()?.isConnected) desenha() }
}
/** aberta da tela de entrada, sem internet */
export function ceasaFora(app, voltar) {
  pinta(app, h`<div class="rt so"><main><div class="app-t"><button class="vol" data-v aria-label="Voltar">${ic('volta')}</button><b>Lista do Ceasa</b></div><div class="cp"></div></main></div>`)
  const cp = $('.cp', app); let ac = {}; $('[data-v]', app).onclick = voltar
  cp.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) ac[b.dataset.a]?.(b.dataset) }
  return ceasa({ fora: true, raiz: () => cp, poe: (t, a = {}) => { pinta(cp, t); ac = a } })
}
