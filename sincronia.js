// Mega Hortifruti · liga o computador da loja ao online. Sem internet nada para: o que acontece aqui espera na lista e sobe depois.
//   canonico  = história oficial, na ordem do online (é também uma cópia completa dentro da loja)
//   pendentes = o que este computador fez e o online ainda não confirmou
import { executar, Erro } from './public/nucleo/motor.js'

export function criarSincronia({ db, buscar, credencial, imagem, aoMudar, intervalo = 20e3 }) {
  db.exec(`CREATE TABLE IF NOT EXISTS vinculo (id INTEGER PRIMARY KEY CHECK (id=1), endereco TEXT NOT NULL, token TEXT NOT NULL, em TEXT NOT NULL, marca TEXT NOT NULL DEFAULT '', ultima TEXT, desligado INTEGER NOT NULL DEFAULT 0) STRICT;
    CREATE TABLE IF NOT EXISTS canonico (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, linha TEXT NOT NULL CHECK (json_valid(linha))) STRICT;
    CREATE TABLE IF NOT EXISTS pendentes (ordem INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, linha TEXT NOT NULL CHECK (json_valid(linha))) STRICT;
    CREATE TABLE IF NOT EXISTS recusados (id TEXT PRIMARY KEY, em TEXT NOT NULL, erro TEXT NOT NULL, linha TEXT NOT NULL) STRICT;`)
  const P = {
    vinc: db.prepare('SELECT * FROM vinculo WHERE id=1'), vincNovo: db.prepare('INSERT INTO vinculo (id,endereco,token,em) VALUES (1,?,?,?)'), vincOk: db.prepare('UPDATE vinculo SET ultima=?, marca=?, desligado=0 WHERE id=1'), vincFora: db.prepare('UPDATE vinculo SET desligado=1 WHERE id=1'), vincTira: db.prepare('DELETE FROM vinculo'),
    can: db.prepare('SELECT linha FROM canonico ORDER BY seq'), canNovo: db.prepare('INSERT OR IGNORE INTO canonico VALUES (?,?,?)'), ult: db.prepare('SELECT coalesce(max(seq),0) n FROM canonico'),
    pen: db.prepare('SELECT * FROM pendentes ORDER BY ordem'), penNovo: db.prepare('INSERT INTO pendentes (id,linha) VALUES (?,?)'), penTira: db.prepare('DELETE FROM pendentes WHERE id=?'), penN: db.prepare('SELECT count(*) n FROM pendentes'),
    rec: db.prepare('INSERT OR REPLACE INTO recusados VALUES (?,?,?,?)'), recN: db.prepare('SELECT count(*) n FROM recusados'), temImg: db.prepare('SELECT 1 FROM imagens WHERE id=?'),
  }
  let v = P.vinc.get() ?? null, erro = null, rodando = null, relogio = null, parado = false
  const ligado = () => !!v
  const doOnline = (l) => ({ id: l.id, tipo: l.tipo, em: l.em, recebidoEm: l.recebido_em, por: l.por, autorizadoPor: l.autorizado_por ?? undefined, dados: l.dados, sinc: l.sinc === true })
  /** monta o estado do zero: oficial primeiro, pendentes por cima. Pendente que não cabe mais continua guardado: quem decide é o online. */
  let velho = false // o online já usa algo que este programa não conhece
  const aplica = (estado, l) => { try { executar(estado, l) } catch (e) { velho = true; console.error('Atualize o Mega Hortifruti deste computador:', l.tipo, e.message) } }
  function refazer(estado) {
    velho = false; for (const x of P.can.iterate()) aplica(estado, doOnline(JSON.parse(x.linha)))
    for (const x of P.pen.iterate()) try { executar(estado, { ...JSON.parse(x.linha), sinc: true }) } catch (e) { if (!(e instanceof Erro)) console.error('Pendente:', e.message) }
  }
  const guardar = (c) => P.penNovo.run(c.id, JSON.stringify(c))
  async function pede(rota, corpo) {
    let r; try { r = await buscar(`${v?.endereco ?? corpo.endereco}/api/${rota}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(v && { 'x-vinculo': v.token }) }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(20000) }) } catch { throw Object.assign(new Error('Sem internet ou o online não respondeu.'), { rede: true }) }
    const j = await r.json().catch(() => null); if (!r.ok || !j) throw Object.assign(new Error(j?.erro ?? 'O online não respondeu direito.'), { codigo: j?.codigo, rede: r.status >= 500 || !j }); return j
  }
  /** só para testes e para o endereço que a loja digitou: https, sem caminho */
  const limpaEndereco = (e) => { let u; try { u = new URL(/^https?:/.test(e.trim()) ? e.trim() : 'https://' + e.trim()) } catch { throw new Erro('VALOR_INVALIDO', 'Confira o endereço do Mega Hortifruti online.') } if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Erro('VALOR_INVALIDO', 'O endereço precisa começar com https.'); return u.origin }
  async function ligar(endereco, codigo) {
    if (v) throw new Erro('INSTALADO', 'Este computador já está ligado ao online.')
    const e = limpaEndereco(endereco); let r; try { r = await pede('vincular', { endereco: e, codigo, nome: 'Computador da loja' }) } catch (x) { throw new Erro(x.codigo ?? 'ONLINE', x.message) }
    P.vincNovo.run(e, r.token, new Date().toISOString()); v = P.vinc.get()
    try { await umaVolta(); if (!Object.keys(aoMudar.estado().usuarios).length) throw new Error('O online ainda não tem ninguém cadastrado. Faça o primeiro acesso lá.') } catch (x) { P.vincTira.run(); v = null; db.exec('DELETE FROM canonico'); aoMudar.recarregar(); throw new Erro('ONLINE', x.message) }
    agenda()
  }
  async function umaVolta() {
    for (let volta = 0; volta < 200; volta++) {
      const fila = P.pen.all().slice(0, 200).map((x) => ({ id: x.id, linha: x.linha, c: JSON.parse(x.linha) }))
      const r = await pede('sincronizar', { desde: P.ult.get().n, marca: v.marca, eventos: fila.map(({ c }) => ({ id: c.id, tipo: c.tipo, em: c.em, por: c.por, autorizadoPor: c.autorizadoPor, dados: c.dados })) })
      const antes = P.pen.all().map((x) => x.id), chegou = r.eventos.map((l) => l.id), rec = new Map((r.recusados ?? []).map((x) => [x.id, x.erro])), idsMeus = new Set(antes)
      db.exec('BEGIN IMMEDIATE')
      try {
        for (const l of r.eventos) { P.canNovo.run(l.seq, l.id, JSON.stringify(l)); P.penTira.run(l.id) }
        for (const x of fila) if (rec.has(x.id)) { P.rec.run(x.id, new Date().toISOString(), rec.get(x.id), x.linha); P.penTira.run(x.id) }
        for (const c of r.credenciais ?? []) if (/^[a-f0-9]{32}$/.test(c.sal) && /^[a-f0-9]{64}$/.test(c.hash)) credencial.run(c.u, c.sal, c.hash)
        P.vincOk.run(new Date().toISOString(), r.marca ?? ''); db.exec('COMMIT')
      } catch (x) { db.exec('ROLLBACK'); throw x }
      v = P.vinc.get()
      // se só voltou o que eu já tinha, na mesma ordem, o estado já está certo; se só veio novidade e não havia nada meu, aplica por cima
      const soMeus = !rec.size && chegou.every((id, i) => id === antes[i]), soNovos = !antes.length && !rec.size
      if (soMeus) { /* nada a refazer */ } else if (soNovos) { for (const l of r.eventos) aplica(aoMudar.estado(), doOnline(l)) } else if (rec.size || chegou.some((id) => !idsMeus.has(id)) || !soMeus) aoMudar.recarregar()
      const im = aoMudar.estado().config.aparencia?.imagem; if (im && !P.temImg.get(im)) await trazImagem(im)
      if (!r.mais && !P.penN.get().n) return
      if (!r.mais && fila.length && !chegou.length && !rec.size) return // nada andou: tenta na próxima
    }
  }
  async function trazImagem(id) { try { const r = await buscar(`${v.endereco}/imagem/${id}.jpg`, { signal: AbortSignal.timeout(20000) }); if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); imagem.run(id, 'loja-1', b, 0, 0, new Date().toISOString(), 'online') } } catch { /* fica a arte padrão */ } }
  const rodar = () => { if (!v || parado) return Promise.resolve(); return (rodando ??= umaVolta().then(() => { erro = null }, (x) => { erro = x.message; if (x.codigo === 'VINCULO') { P.vincFora.run(); v = P.vinc.get() } else if (!x.rede && !x.codigo) console.error('Sincronia:', x.message) }).finally(() => { rodando = null })) }
  const agenda = (ms = intervalo) => { clearTimeout(relogio); if (!v || parado) return; relogio = setTimeout(async () => { await rodar(); agenda() }, ms); relogio.unref?.() }
  return {
    ligado, refazer, guardar, ligar, rodar, logo: () => v && agenda(1200), comecar: () => agenda(500), parar: () => { parado = true; clearTimeout(relogio) },
    situacao: () => (v ? { endereco: v.endereco, ultima: v.ultima, pendentes: P.penN.get().n, recusados: P.recN.get().n, desligado: !!v.desligado, atualizar: velho, erro } : null),
  }
}
