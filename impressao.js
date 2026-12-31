// Mega Hortifruti · fila de impressão. Cada trabalho tem um id único e uma situação: pendente, enviada ou descartada.
// "enviada" = entregue ao sistema de impressão do Windows. Ele não garante que o papel saiu.
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const AQUI = path.dirname(fileURLToPath(import.meta.url)), PS = path.join(AQUI, 'windows', 'impressora.ps1')
const ps = (args, ms = 20000) => new Promise((ok, nao) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', PS, ...args], { timeout: ms, windowsHide: true }, (e, out, err) => (e ? nao(new Error((err || e.message).trim().split('\n')[0].slice(0, 200))) : ok(out))))
export const ARQUIVO = 'Arquivo de teste (sem papel)'
const windows = {
  nome: 'windows',
  async listar() { const j = JSON.parse((await ps(['-Listar'])) || '[]'); return (Array.isArray(j) ? j : [j]).map((x) => ({ nome: x.Name, situacao: x.Situacao })) },
  async enviar(impressora, dados) { const f = path.join(os.tmpdir(), `bommix-${process.pid}-${Date.now()}.bin`); fs.writeFileSync(f, dados); try { await ps(['-Impressora', impressora, '-Arquivo', f]) } finally { fs.rmSync(f, { force: true }) } },
}
const nenhum = { nome: 'nenhum', async listar() { return [] }, async enviar() { throw new Error('A impressão direta só funciona no Windows.') } }

export function criarImpressao(db, agente) {
  agente ??= process.platform === 'win32' ? windows : nenhum
  db.exec(`CREATE TABLE IF NOT EXISTS impressoes (id TEXT PRIMARY KEY, terminal TEXT NOT NULL, tipo TEXT NOT NULL, ref TEXT NOT NULL, impressora TEXT NOT NULL, dados BLOB NOT NULL, situacao TEXT NOT NULL DEFAULT 'pendente', tentativas INTEGER NOT NULL DEFAULT 0, erro TEXT, em TEXT NOT NULL, enviada_em TEXT) STRICT; CREATE INDEX IF NOT EXISTS imp_sit ON impressoes (situacao);`)
  const q = { por: db.prepare('INSERT OR IGNORE INTO impressoes (id,terminal,tipo,ref,impressora,dados,em) VALUES (?,?,?,?,?,?,?)'), prox: db.prepare("SELECT * FROM impressoes WHERE situacao='pendente' AND tentativas<? ORDER BY em LIMIT 1"), ok: db.prepare("UPDATE impressoes SET situacao='enviada', enviada_em=?, erro=NULL, tentativas=tentativas+1 WHERE id=?"), erro: db.prepare('UPDATE impressoes SET erro=?, tentativas=tentativas+1 WHERE id=?'), pend: db.prepare("SELECT id,tipo,ref,erro,em,tentativas FROM impressoes WHERE terminal=? AND situacao='pendente' ORDER BY em"), n: db.prepare('SELECT count(*) n FROM impressoes WHERE id=? OR id LIKE ?'), zera: db.prepare("UPDATE impressoes SET tentativas=0 WHERE id=? AND terminal=? AND situacao='pendente'"), des: db.prepare("UPDATE impressoes SET situacao='descartada' WHERE id=? AND terminal=? AND situacao='pendente'"), velha: db.prepare("DELETE FROM impressoes WHERE em<? AND situacao<>'pendente'") }
  let rodando = null, vivo = true
  const rodar = () => (rodando ??= (async () => { for (let j; vivo && (j = q.prox.get(3)); ) { let e = null; try { await enviar(j.impressora, Buffer.from(j.dados)) } catch (x) { e = x.message } if (!vivo) return; if (e) q.erro.run(e, j.id); else q.ok.run(new Date().toISOString(), j.id) } })().finally(() => { rodando = null }))
  async function enviar(nome, dados) { if (nome === ARQUIVO) { const d = path.join(process.env.BOMMIX_DADOS ?? path.join(AQUI, 'dados'), 'impressos'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `${Date.now()}.bin`), dados) } else await agente.enviar(nome, dados) }
  q.velha.run(new Date(Date.now() - 30 * 864e5).toISOString())
  return {
    nome: agente.nome, rodar, parar() { vivo = false }, async listar() { let l = []; try { l = await agente.listar() } catch (x) { console.error('Impressoras:', x.message) } return [...l, { nome: ARQUIVO, situacao: '' }] },
    por(t) { q.por.run(t.id, t.terminal, t.tipo, t.ref, t.impressora, t.dados, new Date().toISOString()); setImmediate(rodar) },
    quantas: (id) => q.n.get(id, id.replace(/[%_]/g, '') + ':r%').n, pendentes: (t) => q.pend.all(t).map((x) => ({ ...x })), tentar(id, t) { q.zera.run(id, t); setImmediate(rodar) }, desistir: (id, t) => q.des.run(id, t),
  }
}
