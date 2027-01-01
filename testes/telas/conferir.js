// Abre TODAS as telas e janelas, em vários tamanhos, e acusa qualquer coisa fora do padrão.
//   node testes/telas/conferir.js            → confere e, se tudo passar, libera a publicação (testes/telas/aprovado.json)
//   node testes/telas/conferir.js --fotos X  → também guarda as imagens na pasta X
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { criarServidor } from '../../servidor.js'
import { semear } from '../../ferramentas/semente.js'
import { diaDe, somaDias } from '../../public/nucleo/motor.js'
import { conferir } from './regras.js'
import { impressao, carimbar } from '../../ferramentas/trava.js'
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT ?? process.cwd(), 'x.js'))('playwright')
const arg = (a) => { const i = process.argv.indexOf(a); return i > 0 ? process.argv[i + 1] : null }, FOTOS = arg('--fotos'), SO = arg('--so'); if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true })
carimbar(); const antes = impressao(), achados = new Map(); let vistas = 0

function loja(cheia, comeco) {
  const s = criarServidor({ arquivo: ':memory:', demonstracao: true }), t = new Date().toISOString(); let n = 0
  const faz = (tipo, dados) => s.processar({ id: 'conferencia-' + String(++n).padStart(4, '0'), tipo, em: t, por: 'u-adm', dados })
  if (cheia) {
    for (const c of semear().cmds) s.processar(c)
    // nomes compridos e valores grandes: é onde as telas costumam quebrar
    faz('produto.salvar', { id: 'longo', nome: 'Cheiro-verde orgânico selecionado da serra (maço grande)', categoria: 'Temperos e ervas', unidade: 'un', precoCent: 129990, embalagens: [{ nome: 'engradado', qtd: 12000 }] })
    faz('produto.salvar', { id: 'abobora', nome: 'Abóbora japonesa', categoria: 'Legumes', unidade: 'kg', precoCent: 499 })
    faz('produto.salvar', { id: 'cortada', nome: 'Abóbora japonesa cortada em cubos (bandeja)', categoria: 'Processados', unidade: 'kg', precoCent: 1590, validadeDias: 3 })
    faz('fornecedor.salvar', { id: 'fl', nome: 'Distribuidora de Hortifrutigranjeiros Exemplo do Rio de Janeiro', cnpj: '11222333000181', telefone: '21999990000' })
    faz('compra.receber', { fornecedorId: 'fl', local: 'deposito', itens: [{ produtoId: 'abobora', qtd: 90000, custoCent: 21000 }] })
    faz('ficha.salvar', { produtoId: 'cortada', insumos: [{ produtoId: 'abobora', qtd: 1000 }], rende: 750, extraCent: 50 })
    faz('producao.registrar', { produtoId: 'cortada', de: 'deposito', para: 'loja', qtd: 7500, insumos: [{ produtoId: 'abobora', qtd: 10000 }], extraCent: 500 })
    faz('config.salvar', { empresa: { razao: 'Mega Comércio de Hortifrutigranjeiros Exemplo Ltda', cnpj: '11222333000181', endereco: 'Estrada Exemplo, 1000, Paciência, Rio de Janeiro, RJ, 23000-000' } })
    faz('usuario.salvar', { id: 'u-longo', codigo: '004', nome: 'Maria Aparecida dos Santos Nascimento', papel: 'operador', terminais: ['Caixa 1', 'Caixa 2', 'Caixa 3'] })
    const dia = (n) => somaDias(diaDe(t), n)
    faz('config.salvar', { taxas: { pix: { taxa: 0, dias: 0 }, debito: { taxa: 137, dias: 1 }, credito: { taxa: 315, dias: 30 } }, metaDiaCent: 250000 })
    faz('conta.salvar', { id: 'cta1', tipo: 'pagar', descricao: 'Aluguel da loja da Estrada Santa Eugênia e do depósito dos fundos', categoria: 'Aluguel', valorCent: 1250000, vence: dia(0), como: 'repete', vezes: 6 })
    faz('conta.salvar', { id: 'cta2', tipo: 'pagar', descricao: 'Energia', categoria: 'Energia', valorCent: 87345, vence: dia(-3), fornecedorId: 'fl' })
    faz('conta.salvar', { id: 'cta3', tipo: 'pagar', descricao: 'Freezer vertical', categoria: 'Equipamento e obra', valorCent: 489900, vence: dia(5), como: 'parcela', vezes: 10 })
    faz('conta.salvar', { id: 'cta4', tipo: 'receber', descricao: 'Trailer da praça, compra da semana', valorCent: 32000, vence: dia(2) })
    faz('conta.salvar', { id: 'cta5', tipo: 'pagar', descricao: 'Internet', categoria: 'Internet e telefone', valorCent: 11990, vence: dia(-5) }); faz('conta.baixar', { contaId: 'cta5', forma: 'pix' })
    for (const [l, v] of [['Super Compras da Estrada Santa Eugênia', 459], ['Feira de domingo', 549]]) faz('concorrente.anotar', { produtoId: 'abobora', loja: l, precoCent: v })
    faz('promocao.criar', { id: 'prm1', nome: 'Festival do cheiro-verde e das folhas da serra', de: dia(0), ate: dia(6), itens: [{ produtoId: 'longo', precoCent: 99990 }, { produtoId: 'abobora', precoCent: 399 }] })
    faz('promocao.criar', { id: 'prm2', nome: '', de: dia(3), ate: dia(40), semana: [1, 3, 5], itens: [{ produtoId: 'cortada', precoCent: 1290 }] }); faz('promocao.criar', { id: 'prm3', nome: 'Encerrada', de: dia(0), ate: dia(0), itens: [{ produtoId: 'abobora', precoCent: 449 }] }); faz('promocao.encerrar', { promocaoId: 'prm3' })
    faz('concorrente.anotar', { produtoId: 'longo', loja: 'Super Compras da Estrada Santa Eugênia', precoCent: 139990 })
    faz('calendario.salvar', { dia: '2030-01-20', nome: 'São Sebastião, padroeiro da cidade', tipo: 'feriado', fatorPct: 60 })
  } else faz('usuario.salvar', { id: 'u-adm', codigo: '001', nome: 'Administração', papel: 'admin' })
  if (comeco) { faz('produto.salvar', { id: 'p1', nome: 'Abacaxi Massa Amarela', categoria: 'Frutas', unidade: 'un', precoCent: 1498, embalagens: [{ nome: 'un', qtd: 12000 }] }); faz('fornecedor.salvar', { id: 'f1', nome: 'Fornecedor exemplo' }) } // loja começando: aparecem todos os botões de ajuda
  for (const u of Object.keys(s.estado().usuarios)) s.gravarPin(u, '123456')
  return s
}
const agora = new Date().toISOString(), SEG = { online: true, https: true, mfa: true, aparelhos: [{ id: 'a', nome: 'Caixa 10', situacao: 'autorizado', visto: agora, este: true }, { id: 'b', nome: 'Caixa 11', situacao: 'bloqueado', visto: agora }], acessos: [{ id: 'u', nome: 'Maria Aparecida dos Santos Nascimento', n: 2 }], trilha: ['entrou', 'codigo_computador', 'segunda_etapa_errada'].map((tipo) => ({ em: agora, tipo, usuario: 'Maria Aparecida dos Santos Nascimento', aparelho: 'Computador da loja', detalhe: 'venda.registrar para Maria Aparecida: desconto acima do limite' })), computadores: [{ id: 'c', nome: 'Computador da loja', ativo: true, visto: agora, faltam: 0 }, { id: 'd', nome: 'Computador da loja', ativo: false, visto: agora }] }
const VINC = { endereco: 'https://exemplo.invalid', ultima: agora, pendentes: 3, recusados: 1, desligado: false, erro: 'Sem internet' }
const FALSO = { online: { 'seguranca': SEG, 'computador': { codigo: '12345678', minutos: 15 } }, vinculado: { 'sincronia': VINC }, normal: {} }

const TAM = { celular: [[320, 568], [375, 667], [393, 852], [430, 932]], tablet: [[768, 1024]], computador: [[1024, 768], [1366, 768], [1920, 1080]] }
const nav = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] })
async function aba(url, tipo, modo, papel = '001') {
  const cx = await nav.newContext({ viewport: { width: TAM[tipo][0][0], height: TAM[tipo][0][1] }, hasTouch: tipo !== 'computador', isMobile: tipo !== 'computador', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await cx.newPage(); p.setDefaultTimeout(6000)
  p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.modo = modo; p.tipo = tipo
  await p.route('**/api/**', async (r) => { const n = new URL(r.request().url()).pathname.slice(5); if (p.falso?.[n]) return r.fulfill({ json: p.falso[n] }); if (FALSO[modo][n]) return r.fulfill({ json: FALSO[modo][n] })
    if (n === 'situacao') { const j = await (await r.fetch({ maxRetries: 3 })).json(); return r.fulfill({ json: { ...j, demonstracao: false, ...(modo === 'online' && { online: true }), ...(modo === 'vinculado' && { vinculado: VINC }), ...p.situacao } }) } return r.continue() })
  if (papel) { const j = await (await fetch(url + '/api/entrar', { method: 'POST', headers: { 'x-aparelho': 'T'.repeat(48) }, body: JSON.stringify({ codigo: papel, pin: '123456' }) })).json()
    await p.addInitScript(([t, eu]) => { if (sessionStorage['bommix.saiu']) return; localStorage['bommix.aparelho'] = 'T'.repeat(48); localStorage['bommix.terminal'] = 'Caixa 1'; localStorage['bommix.balanca'] = JSON.stringify({ modelo: 'toledo_prix3fit', baud: 9600, simulador: true }); sessionStorage['bommix.token'] = t; sessionStorage['bommix.eu'] = JSON.stringify(eu) }, [j.token, j.eu]) }
  return p
}
async function olhar(p, nome) {
  await p.waitForTimeout(60)
  for (const [w, h] of TAM[p.tipo]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(25); vistas++
    for (const f of await p.evaluate(conferir)) { const k = f; achados.has(k) || achados.set(k, new Set()); achados.get(k).add(`${nome} @${w}`) }
    if (FOTOS && (w === 393 || w === 768 || w === 1366 || w === 320)) await p.screenshot({ path: path.join(FOTOS, `${nome.replace(/[^\w-]+/g, '_')}-${w}.png`) })
  }
  await p.setViewportSize({ width: TAM[p.tipo][0][0], height: TAM[p.tipo][0][1] })
  for (const e of p.erros.splice(0)) achados.set('erro na tela: ' + e, new Set([nome]))
}
const fecha = (p) => p.evaluate(() => { for (const d of document.querySelectorAll('dialog')) d.close(); for (const a of document.querySelectorAll('.aviso')) a.remove() })
const ir = async (p, url, r) => { await p.goto(`${url}/?${Math.random()}#${r}`); await p.waitForFunction(() => document.querySelector('#app')?.innerText.trim() && !/Carregando|Abrindo/.test(document.querySelector('#app').innerText)); await p.waitForTimeout(80) }

async function gestao(url, tipo, modo, rotulo) {
  const p = await aba(url, tipo, modo); await p.addInitScript(() => localStorage.removeItem('bommix.rascunhos')); await ir(p, url, 'inicio'); const pags = await p.evaluate(() => import('/retaguarda.js').then((m) => m.PAGINAS()))
  for (const pg of [...new Set([...pags, 'produtos', 'fornecedores', 'usuarios', 'calendario'])].filter((x) => x !== 'cadastros' && (!SO || SO === x))) {
    await ir(p, url, pg); const N = `${rotulo} ${tipo} ${pg}`; if (await p.$('dialog[open]')) throw new Error(N + ': janela aberta sem ninguém pedir'); await olhar(p, N)
    const abas = await p.$$eval('.cp [data-aba]', (l) => l.map((b) => b.dataset.aba)), estados = abas.length ? [...new Set(abas)] : ['']
    for (const a of estados) {
      if (a) { await ir(p, url, pg); await p.click(`.cp [data-aba="${a}"]`).catch(() => {}); await p.waitForTimeout(120); await olhar(p, `${N} [${a}]`) }
      const volta = async () => { await ir(p, url, pg); if (a) { await p.click(`.cp [data-aba="${a}"]`).catch(() => {}); await p.waitForTimeout(100) } }
      const acs = [...new Set(await p.$$eval('.cp [data-a]:not(:disabled)', (l) => l.filter((b) => b.checkVisibility()).map((b) => b.dataset.a + (b.dataset.d ? `"][data-d="${b.dataset.d}` : ''))))].filter((x) => !['copia', 'rm', 'semlogo', 'oficial', 'padrao', 'ins', 'det', 'con'].includes(x))
      for (const ac of acs) {
        await p.locator(`.cp [data-a="${ac}"]:not(:disabled)`).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(140)
        if (await p.$('dialog[open]')) { await olhar(p, `${N}${a ? ` [${a}]` : ''} › ${ac.replace(/".*"/, ' ')}`)
          // toca em salvar vazio: a mensagem de erro também precisa caber
          await p.locator('dialog[open] .lin.f .b').last().click({ timeout: 800 }).catch(() => {}); await p.waitForTimeout(90); if (await p.$('dialog[open]')) await olhar(p, `${N} › ${ac.split('"')[0]} › enviar`); await fecha(p) }
        if ((await p.evaluate(() => location.hash.slice(1))) !== pg || !(await p.$('.cp'))) await volta(); else await volta()
      }
    }
  }
  await p.context().close()
}
/** busca geral e TV de preços ficam fora do miolo da página: conferência própria */
async function geral(url, tipo) {
  const N = `geral ${tipo}`, p = await aba(url, tipo, 'online'), ok = (c, m) => { if (!c) throw new Error(`${N}: ${m}`) }; await ir(p, url, 'produtos')
  // tocar rápido em várias telas: a resposta de uma nunca aparece na outra, e a tela já vista volta na hora
  const vai = (r) => p.evaluate((x) => { location.hash = '#' + x }, r), titulo = () => p.innerText('.cp'); await p.route('**/api/consultar', async (r) => { await new Promise((k) => setTimeout(k, 250)); await r.continue().catch(() => {}) })
  await vai('estoque'); await p.waitForFunction(() => /Abacaxi/.test(document.querySelector('.cp').innerText)); await vai('comprar'); await p.waitForTimeout(40); ok(await p.$('.esq'), 'sem tela de carregamento'); await olhar(p, N + ' › carregando'); await vai('promocoes'); await p.waitForTimeout(30); await vai('mais'); await p.waitForTimeout(700); ok(/Abrir o PDV/.test(await titulo()), 'uma tela pintou por cima da outra')
  await vai('estoque'); await p.waitForTimeout(120); ok(/Abacaxi/.test(await titulo()), 'tela já vista não voltou na hora'); await p.waitForTimeout(400); await p.unroute('**/api/consultar')
  // Lista do Ceasa: cadastrar fornecedor ali, marcar, pedir no WhatsApp, finalizar com a resposta perdida (sem duplicar) e abrir sem internet
  if (tipo === 'celular') {
    const some = () => p.waitForFunction(() => !document.querySelector('dialog[open]')), tot = () => p.innerText('[data-tot]'), B = 'Beto do Box 12 do pavilhão de frutas'
    await p.evaluate(() => localStorage.removeItem('mega.ceasa')); await ir(p, url, 'comprar'); await p.waitForSelector('.ceas'); await p.locator('.ceas .chk').first().click(); await p.waitForSelector('dialog [name=forn]'); await p.selectOption('dialog [name=forn]', 'novo'); await p.fill('dialog [name=fornNome]', B); await p.fill('dialog [name=fornTel]', '21 98888-7777'); await p.fill('dialog [name=preco]', '6.500,00'); await p.fill('dialog [name=cx]', '2'); await olhar(p, N + ' › ceasa item'); await p.click('dialog .dois .b:last-child'); await some(); ok(/13\.000,00/.test(await tot()), 'total da lista errado: ' + (await tot()))
    await p.locator('.ceas .corpo').nth(1).click(); await p.selectOption('dialog [name=emb]', 'kg').catch(() => p.selectOption('dialog [name=emb]', 'unidade')); await olhar(p, N + ' › ceasa avulso'); await p.fill('dialog [name=preco]', '2,00'); await p.fill('dialog [name=cx]', '10'); await p.click('dialog .dois .b:last-child'); await some(); ok(/13\.020,00/.test(await tot()), 'total com avulso errado: ' + (await tot())); await p.click('.cp [data-d=ok]'); await olhar(p, N + ' › ceasa peguei')
    await p.click('.cp [data-a=zap]'); const id = await p.$$eval('dialog [name=f] option', (l, b) => l.find((o) => o.textContent === b).value, B); await p.selectOption('dialog [name=f]', id); const zap = decodeURIComponent(await p.getAttribute('dialog [data-zap]', 'href')); ok(zap.startsWith('https://wa.me/5521988887777?text=Olá, Beto') && /\n• \d/.test(zap), 'pedido do WhatsApp errado: ' + zap.slice(0, 90)); await olhar(p, N + ' › ceasa whatsapp'); await p.fill('dialog [name=tel]', '123'); await p.click('dialog [data-zap]'); ok(await p.$('dialog .aviso.er'), 'aceitou telefone errado'); await fecha(p)
    await p.click('.cp [data-a=fim]'); await p.selectOption('dialog [name=f1]', id); await p.selectOption('dialog [name=p1]', 'pendente'); await olhar(p, N + ' › ceasa finalizar'); let cai = true; const ids = []; await p.route('**/api/comandar', async (r) => { const c = JSON.parse(r.request().postData()).cmd; if (c.tipo === 'pedido.criar') { ids.push(c.id); if (cai) { cai = false; await r.fetch(); return r.abort() } } await r.continue() })
    await p.click('dialog .lin.f .b'); await p.waitForSelector('dialog .aviso.er'); p.erros.splice(0); await p.click('dialog .lin.f .b'); await some(); await p.unroute('**/api/comandar'); ok(ids.length === 3 && new Set(ids).size === 2, 'queda no meio repetiu o pedido: ' + ids); await fechaAvisos(p)
    await ir(p, url, 'compras'); ok((await p.locator(`.cp .c:has-text("${B}")`).count()) === 2, 'pedidos do Ceasa errados'); await p.locator(`.cp .c:has-text("Fiado até") [data-a=rped]`).first().click(); await p.waitForSelector('dialog [name=forma]'); ok((await p.inputValue('dialog [name=forma]')) === 'pendente', 'não trouxe o fiado'); await olhar(p, N + ' › receber do ceasa'); await fecha(p)
    await ir(p, url, 'comprar'); await p.evaluate(() => import('/ceasa.js').then((m) => m.ceasaFora(document.querySelector('#app'), () => {}))); await p.waitForSelector('.so .ceas'); await olhar(p, N + ' › ceasa sem internet'); await p.click('.so [data-a=item]'); await olhar(p, N + ' › ceasa sem internet item'); await fecha(p); await ir(p, url, 'promocoes')
  }
  // Cartazes: lista colada, preço sempre do caixa, temas, cor, texto, foto (busca e IA simuladas), encarte, aviso e número certo de folhas
  { await p.evaluate(() => { window.print = () => {} }); await vai('cartazes'); await p.waitForSelector('.ctz-v canvas'); await p.waitForTimeout(500); await olhar(p, N + ' › cartazes')
    await p.click('[data-a=limpa]'); await p.waitForSelector('.ctz-v .vazio'); ok(await p.isDisabled('.fixo [data-a=imprime]'), 'imprime sem cartaz'); await p.click('[data-a=colar]'); await p.fill('dialog [name=l]', 'Banana prata kg 0,01\n- tomate\nAbacaxi R$ 6,99\nDisco voador 3,00'); await olhar(p, N + ' › cartazes colar'); await p.click('dialog .lin.f .b'); await p.waitForSelector('dialog .c'); const cf = await p.innerText('dialog'); ok(/Banana prata: na lista R\$\s0,01, no caixa/.test(cf) && /Disco voador/.test(cf), 'lista colada sem aviso: ' + cf); await olhar(p, N + ' › cartazes confira'); await fecha(p); ok((await p.locator('[data-ls] .pli').count()) === 3, 'lista colada errada')
    for (const t of ['onca', 'festa', 'eco']) await p.evaluate((x) => document.querySelector(`[data-a=tema][data-t=${x}]`).click(), t); await p.evaluate(() => document.querySelector('[name=cor][value="#6a1b9a"]').click()); await p.evaluate(() => document.querySelector('[data-a=tema][data-t=feira]').click())
    await p.locator('[data-a=edita]').first().click(); await p.fill('dialog [name=nome]', 'Banana da casa'); await p.fill('dialog [name=frase]', 'Madura, ótima para vitamina'); await olhar(p, N + ' › cartazes texto'); await p.click('dialog .lin.f .b'); await p.waitForFunction(() => !document.querySelector('dialog[open]'))
    const jpg = Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 400); g.fillStyle = '#c21'; g.beginPath(); g.arc(200, 200, 120, 0, 7); g.fill(); return c.toDataURL('image/jpeg') })).split(',')[1], 'base64')
    await p.route('**/foto/**', (r) => (r.request().url().endsWith('buscar') ? r.fulfill({ json: { fotos: [1, 2, 3, 4].map((i) => ({ t: 'Foto ' + i, p: 'p', g: 'g' })) } }) : r.fulfill({ body: jpg, contentType: 'image/jpeg' }))); await p.locator('[data-a=foto]').first().click(); await p.click('dialog [data-b=busca]'); await p.waitForSelector('dialog [data-g] img'); await olhar(p, N + ' › cartazes busca foto'); await p.locator('dialog [data-g]').first().click(); await p.click('dialog [data-b=fundo]'); await p.waitForFunction(() => /sem fundo/.test(document.querySelector('dialog [data-s]').textContent)); const cv = await p.$eval('dialog .ft-v canvas', (c) => [c.width, c.getContext('2d').getImageData(1, 1, 1, 1).data[3], c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3]]); ok(cv[0] < 250 && cv[1] === 0 && cv[2] === 255, 'fundo mal tirado: ' + cv); await p.click('dialog [data-b=melhora]'); await p.waitForFunction(() => /Confira/.test(document.querySelector('dialog [data-s]').textContent)); await olhar(p, N + ' › cartazes foto'); await p.click('dialog .lin.f .b'); await p.waitForFunction(() => !document.querySelector('dialog[open]')); await p.unroute('**/foto/**')
    for (const [k, e] of [['a6', 1], ['a3', 6]]) { await p.selectOption('[name=folha]', k); await p.click('.fixo [data-a=imprime]'); await p.waitForFunction((x) => document.querySelectorAll('#cupom .folha').length === x, e, { timeout: 20000 }) } await p.evaluate(() => { document.querySelector('#cupom').replaceChildren() })
    await p.click('[data-a=tipo][data-t=encarte]'); await p.waitForTimeout(300); await olhar(p, N + ' › encarte'); await p.click('[data-a=tipo][data-t=aviso]'); await p.fill('[name=avisoP]', 'Domingo abrimos das 7h às 13h'); await p.waitForTimeout(350); await olhar(p, N + ' › cartaz aviso'); await p.click('[data-a=tipo][data-t=cartaz]') }
  // teclado do celular aberto: a janela cabe acima dele e o botão principal continua à vista
  if (tipo === 'celular') { await vai('promocoes'); await p.locator('.cab [data-a=promo]').click(); await p.waitForSelector('dialog[open] .lin.f .b'); await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(400); await p.evaluate(() => { const r = document.documentElement; r.classList.add('tecla'); r.style.setProperty('--tecla', '380px'); r.style.setProperty('--visivel', '472px') }); await p.waitForTimeout(80); const m = await p.evaluate(() => { const d = document.querySelector('dialog').getBoundingClientRect(), b = document.querySelector('dialog .lin.f .b').getBoundingClientRect(); return [d.top, d.bottom, b.bottom] }); ok(m[0] >= 0 && m[1] <= 473 && m[2] <= 473, 'janela atrás do teclado: ' + m); if (FOTOS) await p.screenshot({ path: path.join(FOTOS, 'teclado.png') }); await p.evaluate(() => { const r = document.documentElement; r.classList.remove('tecla'); r.removeAttribute('style') }); await fecha(p) }
  await p.locator('[data-busca]:visible').first().click(); await p.waitForSelector('dialog .acha [data-k]'); await olhar(p, N + ' › busca'); await p.fill('dialog [name=q]', 'cheiro'); await p.waitForSelector('dialog .acha .arte'); await olhar(p, N + ' › busca produto')
  await p.fill('dialog [name=q]', 'zzzz'); await olhar(p, N + ' › busca vazia'); await p.fill('dialog [name=q]', 'resultado'); await p.keyboard.press('Enter'); await p.waitForFunction(() => location.hash === '#resultado'); ok(!(await p.$('dialog[open]')), 'busca não fechou')
  // conta de ponta a ponta: lançar todo mês, pagar com valor diferente, desfazer e tirar a série
  const nome = 'Contador ' + tipo, tem = () => p.locator(`.lct:has-text("${nome}")`).count(), chega = async (n) => { for (let k = 0; k < 50 && (await tem()) !== n; k++) await p.waitForTimeout(100); return (await tem()) === n }, salva = async () => { await p.locator('dialog[open] .lin.f .b').last().click(); await p.waitForFunction(() => !document.querySelector('dialog[open]')); await p.waitForTimeout(250); await fechaAvisos(p) }
  await ir(p, url, 'contas'); await p.click('.cab [data-a=nova]'); await p.fill('dialog [name=descricao]', nome); await p.fill('dialog [name=valor]', '1.234,56'); await p.selectOption('dialog [name=categoria]', 'Contador'); await p.selectOption('dialog [name=como]', 'repete'); await p.fill('dialog [name=vezes]', '3'); ok(/3 contas de R\$\s1\.234,56/.test(await p.innerText('dialog [data-res]')), 'resumo da série'); await olhar(p, N + ' › conta preenchida'); await salva(); ok(await chega(3), 'não lançou as 3 contas')
  await p.locator(`.lct:has-text("${nome}") [data-a=pagar]`).first().click(); await p.fill('dialog [name=valor]', '1.300,00'); await salva(); ok(await chega(2), 'não pagou'); await p.click('[data-aba="ct:feitas"]'); await p.waitForTimeout(200); ok(/1\.300,00/.test(await p.innerText(`.kv:has-text("${nome}")`)), 'valor pago errado')
  await p.locator(`.kv:has-text("${nome}") [data-a=est]`).click(); await salva(); await p.click('[data-aba="ct:pagar"]'); await p.waitForTimeout(200); ok(await chega(3), 'não desfez'); await p.locator(`.lct:has-text("${nome}") [data-a=edc]`).first().click(); await p.click('dialog [data-tira]'); await p.waitForSelector('dialog [name=todas]'); await olhar(p, N + ' › tirar conta'); await p.check('dialog [name=todas]'); await salva(); ok(await chega(0), 'não tirou a série')
  // despesa já paga: entra no extrato e no resultado; botão Lançar do celular
  const nd = 'Mesa expositora ' + tipo; if (tipo !== 'computador') { ok(!/Vender/.test(await p.innerText('nav.tab')), 'o celular voltou a ter Vender no meio'); await p.click('[data-lancar]'); await p.waitForSelector('.lnc'); await olhar(p, N + ' › lançar'); await p.click('.lnc [data-l=despesa]') } else { await ir(p, url, 'extrato'); await p.click('.cab [data-a=despesa]') }
  await p.waitForSelector('dialog [name=descricao]'); await p.fill('dialog [name=descricao]', nd); await p.fill('dialog [name=valor]', '850,00'); await p.locator('dialog .opc label:has-text("Móveis e equipamentos")').click(); ok(/não pesa no resultado/.test(await p.innerText('dialog [data-res]')), 'aviso de investimento'); await olhar(p, N + ' › despesa'); await p.locator('dialog .opc label:has-text("Mais tipos")').click(); await p.locator('dialog .seg label').last().click(); await olhar(p, N + ' › despesa a pagar'); await p.locator('dialog .opc label:has-text("Móveis e equipamentos")').click(); await p.locator('dialog .seg label').first().click(); await salva()
  await ir(p, url, 'extrato'); ok(/850,00/.test(await p.innerText(`.kv:has-text("${nd}")`)), 'despesa fora do extrato'); await olhar(p, N + ' › extrato')
  // promoção rápida: dois produtos, 20% em tudo, até encerrar
  const np = 'Quarta ' + tipo; await ir(p, url, 'promocoes'); await p.locator('.cab [data-a=promo]').click(); for (const x of ['pimentao', 'melancia']) { await p.fill('dialog [data-q]', x); await p.waitForSelector('dialog [data-add]'); if (x === 'melancia') await olhar(p, N + ' › promoção procura'); await p.keyboard.press('Enter') }
  await p.locator('dialog label:has([name=pct][value="20"])').click(); ok(/por R\$\s6,39/.test(await p.innerText('dialog [data-ls]')), 'desconto de 20% errado: ' + (await p.innerText('dialog [data-ls]'))); await p.locator('dialog label:has([name=quando][value=outro])').click(); await p.fill('dialog [name=nome]', np); await olhar(p, N + ' › promoção preenchida')
  await p.locator('dialog label:has([name=pct][value=outro])').click(); await p.fill('dialog [name=outroPct]', ''); await p.locator('dialog .lin.f .b').click(); ok(await p.$('dialog[open]'), 'aceitou promoção sem desconto'); await fechaAvisos(p); await p.fill('dialog [name=outroPct]', '90'); ok(/abaixo do custo/.test((await p.innerText('dialog [data-ls]')).toLowerCase()), 'não avisou custo'); await olhar(p, N + ' › promoção abaixo do custo'); await p.fill('dialog [name=outroPct]', '25'); await salva()
  ok(/5,99/.test(await p.innerText(`.prms .c:has-text("${np}")`)), 'promoção não apareceu'); await ir(p, url, 'produtos'); ok(/Promoção R\$\s5,99/.test(await p.innerText('.cp')), 'produto sem selo'); await ir(p, url, 'promocoes'); await p.locator(`.prms .c:has-text("${np}") [data-a=fim]`).click(); await salva(); ok(/encerrada antes/.test(await p.innerText(`.prms .c:has-text("${np}")`)), 'não encerrou')
  await ir(p, url, 'precos'); await p.locator('.cab [data-a=anotar]').click(); await p.selectOption('dialog [name=p]', 'abobora'); await p.fill('dialog [name=loja]', 'Mercado ' + tipo); await p.fill('dialog [name=v]', '3,99'); await salva(); ok(new RegExp('Mercado ' + tipo).test(await p.innerText('.cp')), 'preço não anotado')
  await ir(p, url, 'tv'); /* tela cheia de verdade impede trocar o tamanho da janela do teste */ await p.evaluate(() => { Element.prototype.requestFullscreen = async () => {} }); await p.click('[data-a=abrir]'); await p.waitForSelector('.tvt .tvl div'); await p.waitForTimeout(150); await olhar(p, N + ' › TV'); ok(!/custo|margem/i.test(await p.innerText('.tvt')), 'TV mostrou o que não devia')
  await p.click('.tvt'); await p.waitForSelector('.tvt', { state: 'detached' }); ok(await p.isVisible('#app .cp'), 'a TV não devolveu a tela'); await p.context().close()
}
async function caixa(url, tipo) {
  const p = await aba(url, tipo, 'normal', '003'), N = `caixa ${tipo}`, cel = tipo !== 'computador'; await ir(p, url, 'caixa')
  if (await p.$('[name=fundo]')) { await olhar(p, N + ' abrir'); await p.click('.b.g'); await p.waitForTimeout(200); await olhar(p, N + ' PIN'); await p.keyboard.type('123456'); await p.waitForTimeout(500) }
  await p.waitForSelector('#cod'); await olhar(p, N)
  await p.fill('#cod', 'a'); await p.waitForTimeout(150); await olhar(p, N + ' busca'); await p.fill('#cod', '')
  const prod = async (n) => { await p.locator('.rap [data-a=prod]').nth(n).click(); await p.waitForTimeout(200) }
  await prod(0); await olhar(p, N + ' balança'); await p.click('[data-g="1250"]').catch(() => {}); await p.waitForTimeout(700); await fecha(p)
  for (const x of ['Alface', 'Cheiro-verde orgânico', 'Ovos']) { await p.fill('#cod', x); await p.keyboard.press('Enter'); await p.waitForTimeout(250); if (await p.$('dialog[open]')) { await olhar(p, `${N} › produto ${x}`); await p.locator('dialog[open] .b').last().click().catch(() => {}); await p.waitForTimeout(150); await fecha(p) } }
  if (!/R\$\s999,90/.test(await p.innerText('.cx'))) throw new Error(N + ': o caixa não cobrou o preço da promoção')
  await olhar(p, N + ' com itens'); const cesta = async () => { if (cel && !(await p.$('.folha.on'))) { await p.click('.barra'); await p.waitForTimeout(350) } }; await cesta(); await olhar(p, N + ' cesta')
  for (const a of ['desconto', 'preco', 'tirar', 'cancelar', 'vendas', 'caixa', 'fila', 'peso', 'pagar']) {
    await fecha(p); if (['desconto', 'preco', 'tirar', 'cancelar', 'pagar'].includes(a)) await cesta(); else if (cel) { await p.evaluate(() => document.querySelector('.folha')?.classList.remove('on')); await p.waitForTimeout(250) }
    const b = p.locator(`[data-a="${a}"]:visible`).first(); if (!(await b.count())) continue; await b.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(250); if (!(await p.$('dialog[open]'))) continue; await olhar(p, `${N} › ${a}`)
    if (a === 'caixa') for (const x of ['suprimento', 'sangria', 'repor', 'fechar']) { await p.click(`[data-x=${x}]`).catch(() => {}); await p.waitForTimeout(250); await olhar(p, `${N} › ${x}`); await fecha(p); await p.locator('[data-a=caixa]:visible').first().click(); await p.waitForTimeout(150) }
    if (a === 'vendas') { for (const x of ['[data-imp]', '[data-dev]']) if (await p.$('dialog[open] ' + x)) { await p.locator('dialog[open] ' + x).first().click(); await p.waitForTimeout(250); await olhar(p, `${N} › ${x}`); await fecha(p); await p.locator('[data-a=vendas]:visible').first().click(); await p.waitForTimeout(250) } }
  }
  await fecha(p); await cesta(); await p.locator('[data-a=pagar]:visible').first().click(); await p.waitForTimeout(250); await p.locator('dialog[open] .met .b').nth(1).click().catch(() => {}); await p.waitForTimeout(200); await olhar(p, N + ' › pagar Pix')
  await fecha(p); await cesta(); await p.locator('[data-a=rapida]:visible').first().click(); await p.waitForTimeout(700); await olhar(p, N + ' › venda pronta')
  await p.context().close()
}
async function entrada(url, tipo) {
  const N = `entrada ${tipo}`, p = await aba(url, tipo, 'online', null); await ir(p, url, ''); await olhar(p, N)
  p.falso = { entrar: { mfa: 'codigo', desafio: 'x', confiar: true } }; await p.fill('[name=codigo]', '001'); await p.fill('[name=pin]', '123456'); await p.click('.b.g'); await p.waitForSelector('[name=c]'); await olhar(p, N + ' segunda etapa'); await p.context().close()
  const c = await aba(url, tipo, 'online', null); c.situacao = { instalar: true }; c.falso = { instalar: { mfa: 'cadastrar', desafio: 'x', confiar: true, chave: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', link: 'otpauth://x' }, mfa: { token: 'x', eu: { id: 'u-adm', nome: 'Dona', papel: 'admin', codigo: '001' }, reservas: Array(8).fill('ABCDE-23456') } }; await ir(c, url, ''); await olhar(c, N + ' primeiro acesso'); await c.fill('[name=pin]', '482915'); await c.click('.b.g'); await c.waitForSelector('.chave'); await olhar(c, N + ' cadastrar segunda etapa'); await c.context().close()
  const l = await aba(url, tipo, 'normal', null); l.situacao = { instalar: true }; await ir(l, url, ''); await olhar(l, N + ' computador novo'); if (await l.$('[data-ligar]')) { await l.click('[data-ligar]'); await olhar(l, N + ' ligar') } await l.context().close()
  if (tipo !== 'computador') { const t = await aba(url, tipo, 'online', null); await t.addInitScript(() => { localStorage['bommix.ultimo'] = '001'; localStorage['bommix.nome'] = 'Maximiliano Bartolomeu' }); await ir(t, url, ''); await olhar(t, N + ' PIN'); await t.context().close() }
}
/** queda, sessão vencida e atualização: nada do que a pessoa fazia pode se perder */
async function continuar(url, tipo) {
  const p = await aba(url, tipo, 'online'), N = `continuar ${tipo}`, ok = (c, m) => { if (!c) throw new Error(`${N}: ${m}`) }, val = (n) => p.inputValue(`dialog[open] [name=${n}]`), espera = (s) => p.waitForSelector(s), some = async (s) => ok(!(await p.waitForSelector(s, { timeout: 700 }).catch(() => null)), 'não devia aparecer ' + s)
  const nome = 'Quiabo teste ' + tipo; await ir(p, url, 'produtos'); await p.click('.cp .cab [data-a=ed]'); await p.locator('dialog [name=nome]').pressSequentially(nome); await p.locator('dialog [name=preco]').pressSequentially('8,90'); await p.selectOption('dialog [name=unidade]', 'un'); await p.uncheck('dialog [name=ativo]'); await p.waitForTimeout(60)
  await ir(p, url, 'inicio'); await espera('dialog[open]'); await olhar(p, N + ' › pela metade'); await p.click('dialog [data-n="0"]'); await espera('dialog [name=nome]'); await p.waitForTimeout(200); await fechaAvisos(p)
  ok((await val('nome')) === nome && (await val('preco')) === '8,90' && (await val('unidade')) === 'un' && !(await p.isChecked('dialog [name=ativo]')), 'produto não voltou igual'); await p.locator('dialog .lin.f .b').click(); await p.waitForTimeout(400); ok(!(await p.$('dialog[open]')), 'não salvou'); await ir(p, url, 'inicio'); await some('dialog[open]')
  // abrir, não digitar nada e tentar salvar: não vira pendência
  await ir(p, url, 'perdas'); await p.click('[data-a=perda]'); await p.locator('dialog .lin.f .b').click(); await p.waitForTimeout(80); await ir(p, url, 'inicio'); await some('dialog[open]')
  // compra com itens
  await ir(p, url, 'compras'); await p.click('[data-a=receber]'); await p.click('dialog [data-mais]'); await p.selectOption('dialog [data-l="1"] [data-k=produtoId]', 'abobora'); await p.locator('dialog [data-l="1"] [data-k=q]').fill('12,500'); await p.locator('dialog [data-l="1"] [data-k=custo]').fill('45,00'); await p.locator('dialog [name=frete]').fill('7,00'); await p.waitForTimeout(60)
  await ir(p, url, 'inicio'); await p.click('dialog [data-n="0"]'); await espera('dialog [data-l="1"]'); await p.waitForTimeout(200); ok((await p.inputValue('dialog [data-l="1"] [data-k=q]')) === '12,500' && (await p.inputValue('dialog [data-l="1"] [data-k=produtoId]')) === 'abobora' && (await val('frete')) === '7,00' && /52,00/.test(await p.innerText('dialog [data-t]')), 'itens da compra não voltaram')
  // fechou no X: não insiste, mas oferece ao abrir de novo
  await p.click('dialog [data-fecha]'); await ir(p, url, 'inicio'); await some('dialog[open]'); await ir(p, url, 'compras'); await p.click('[data-a=receber]'); await espera('dialog .rasc'); await olhar(p, N + ' › continuar na janela'); await p.click('dialog [data-larga]'); await fecha(p); await p.click('[data-a=receber]'); await p.waitForTimeout(150); ok(!(await p.$('dialog .rasc')), 'descartar não apagou'); await fecha(p)
  // novo processado, com ingrediente
  await ir(p, url, 'producao'); await p.click('[data-a=nova]'); await p.locator('dialog [name=nome]').fill('Mix teste'); await p.selectOption('dialog [data-n="0"] [data-k=produtoId]', 'abobora'); await p.locator('dialog [data-n="0"] [data-k=q]').fill('1,200'); await p.waitForTimeout(60); await ir(p, url, 'inicio'); await p.click('dialog [data-n="0"]'); await espera('dialog [name=nome]'); await p.waitForTimeout(200); ok((await val('nome')) === 'Mix teste' && (await p.inputValue('dialog .ins [data-k=q]')) === '1,200', 'receita não voltou'); await p.click('dialog [data-fecha]')
  // página com formulário; PIN nunca fica guardado
  await ir(p, url, 'regras'); await p.locator('[name=tetoItemPct]').fill('33'); await p.waitForTimeout(60); await ir(p, url, 'regras'); if (await p.$('dialog[open]')) await p.locator('dialog .lin.f .b').last().click(); await espera('.rasc'); await olhar(p, N + ' › página'); await p.locator('.rasc .b').first().click(); ok((await p.inputValue('[name=tetoItemPct]')) === '33', 'regra não voltou')
  await ir(p, url, 'usuarios'); if (await p.$('dialog[open]')) await p.locator('dialog [data-larga]').click(); await p.click('.cp .cab [data-a=ed]'); await p.locator('dialog [name=nome]').fill('Fulana'); await p.locator('dialog [name=pin]').fill('739154'); await p.waitForTimeout(60); ok(!/739154/.test(await p.evaluate(() => JSON.stringify(localStorage))) && /Fulana/.test(await p.evaluate(() => JSON.stringify(localStorage))), 'PIN guardado ou nome perdido'); await fecha(p); await p.evaluate(() => localStorage.removeItem('bommix.rascunhos'))
  // atualização pelo botão
  await ir(p, url, 'inicio'); await some('.novo'); await p.route('**/versao.json*', (r) => r.fulfill({ json: { versao: '9.9.9', conjunto: 'outro' } })); await ir(p, url, 'produtos'); await espera('.novo'); await olhar(p, N + ' › atualização'); await p.click('.novo [data-depois]'); await some('.novo')
  await ir(p, url, 'produtos'); await espera('.novo'); await p.unroute('**/versao.json*'); await p.click('.novo [data-ja]'); await espera('.trocando'); await olhar(p, N + ' › atualizando'); await p.waitForSelector('.aviso:has-text("atualizado")'); await p.context().close()
  // venda aberta
  const c = await aba(url, tipo, 'normal', '003'); await ir(c, url, 'caixa'); if (await c.$('[name=fundo]')) { await c.click('.b.g'); await c.waitForTimeout(200); await c.keyboard.type('123456') } await c.waitForSelector('#cod'); if (await c.$('dialog[open]')) await c.locator('dialog .lin.f .b').last().click()
  if (!(await c.$('.its .it b'))) { await c.fill('#cod', 'Alface'); await c.keyboard.press('Enter'); await c.waitForTimeout(200) } const n = await c.evaluate(() => JSON.parse(localStorage['bommix.rascunho']).itens.length); ok(n > 0, 'sem venda para testar')
  await ir(c, url, 'caixa'); await c.waitForSelector('dialog:has-text("Continuar a venda")'); await olhar(c, N + ' › venda aberta'); await c.locator('dialog .lin.f .b').last().click(); await c.waitForTimeout(150); ok((await c.evaluate(() => JSON.parse(localStorage['bommix.rascunho']).itens.length)) === n, 'venda perdeu item')
  await c.route('**/versao.json*', (r) => r.fulfill({ json: { versao: '9.9.9', conjunto: 'outro' } })); await c.evaluate(() => dispatchEvent(new Event('focus'))); await c.waitForSelector('.novo'); await olhar(c, N + ' › atualização na venda'); await c.unroute('**/versao.json*'); await c.click('.novo [data-ja]'); await c.waitForSelector('.trocando'); await c.waitForSelector('.trocando', { state: 'detached' }); await c.waitForSelector('#cod'); await c.waitForTimeout(400); ok(!(await c.$('dialog[open]')) && (await c.evaluate(() => JSON.parse(localStorage['bommix.rascunho']).itens.length)) === n, 'venda não voltou depois de atualizar')
  if (p.erros.length || c.erros.length) throw new Error([...p.erros, ...c.erros].join()); await c.context().close()
}
const fechaAvisos = (p) => p.evaluate(() => { for (const a of document.querySelectorAll('.aviso')) a.remove() })
const lojas = [loja(true), loja(false), loja(false, true)]; for (const s of lojas) await new Promise((r) => s.servidor.listen(0, '127.0.0.1', r)); const [cheia, vazia, comeco] = lojas.map((s) => 'http://localhost:' + s.servidor.address().port)
const erros = [], tarefa = async (f) => { try { await f() } catch (x) { erros.push(x.message.split('\n').slice(0, 3).join(' ') + (x.stack.match(/conferir\.js:\d+/g)?.slice(0, 3).join(' ') ?? '')) } }
// a parte de ponta a ponta desenha cartazes grandes: roda antes, uma de cada vez, sem disputar o computador com as outras
if (!SO) for (const t of Object.keys(TAM)) await tarefa(() => geral(cheia, t))
await Promise.all(Object.keys(TAM).flatMap((t) => [() => gestao(cheia, t, 'online', 'gestão'), ...(SO ? [] : [() => gestao(vazia, t, 'online', 'vazia'), () => gestao(comeco, t, 'online', 'começo'), () => entrada(cheia, t), ...(t === 'tablet' ? [] : [() => gestao(cheia, t, 'vinculado', 'loja')])])].map(tarefa)))
if (!SO || SO === 'continuar') for (const t of ['celular', 'computador']) await tarefa(() => continuar(cheia, t))
// a conferência da gestão encerra promoções ao testar os botões: o caixa ganha a sua
if (!SO) lojas[0].processar({ id: 'conferencia-promo-caixa', tipo: 'promocao.criar', em: new Date().toISOString(), por: 'u-adm', dados: { de: diaDe(Date.now()), ate: diaDe(Date.now()), itens: [{ produtoId: 'longo', precoCent: 99990 }] } })
if (!SO) for (const t of Object.keys(TAM)) await tarefa(() => caixa(cheia, t)) // o caixa é um só: um de cada vez
await nav.close(); for (const s of lojas) await s.fechar()
const l = [...achados].sort((a, b) => a[0].localeCompare(b[0])); for (const [k, v] of l) console.log(`✗ ${k}\n    ${[...v].slice(0, 3).join(' | ')}${v.size > 3 ? ` | +${v.size - 3}` : ''}`); for (const e of erros) console.log('✗ não terminou:', e)
console.log(`\n${vistas} telas conferidas · ${l.length} defeito(s)${erros.length ? ` · ${erros.length} parte(s) sem conferir` : ''}`)
const bom = !l.length && !erros.length
if (bom && !SO && antes === impressao()) { fs.writeFileSync('testes/telas/aprovado.json', JSON.stringify({ telas: antes, conferidas: vistas, em: new Date().toISOString() }, null, 2) + '\n'); console.log('Publicação liberada.') }
process.exit(bom ? 0 : 1)
