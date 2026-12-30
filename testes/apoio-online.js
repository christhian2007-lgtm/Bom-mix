// Sobe o servidor online contra um Postgres de teste (PGHOST, PGPORT, PGUSER) e uma porta que imita a Cloudflare.
import { spawn, execFileSync } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import { criarCentral } from '../online/central.js'
export const temBanco = () => { if (!process.env.PGHOST) return false; try { execFileSync('psql', ['-Atc', 'select 1'], { stdio: 'ignore' }); return true } catch { return false } }
export function banco(nome) {
  const sql = (c, db = nome) => execFileSync('psql', ['-d', db, '-v', 'ON_ERROR_STOP=1', '-Atq', '-c', c]).toString().trim()
  sql(`drop database if exists ${nome}`, 'postgres'); sql(`create database ${nome}`, 'postgres'); execFileSync('psql', ['-d', nome, '-v', 'ON_ERROR_STOP=1', '-q', '-1', '-f', 'supabase/migrations/20261230120000_base.sql'])
  const conexao = () => {
    const p = spawn('psql', ['-d', nome, '-Atq'], { stdio: ['pipe', 'pipe', 'pipe'] }), fila = []; let buf = '', err = ''; p.stderr.on('data', (d) => (err += d))
    p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('<<FIM>>\n')) >= 0) { const r = buf.slice(0, i).trim(); buf = buf.slice(i + 8); const f = fila.shift(); setImmediate(() => { if (/ERROR:/.test(err)) { const e = err; err = ''; f.no(new Error(e.split('\n')[0])) } else f.ok(r ? JSON.parse(r) : null) }) } })
    p.stdin.write('set role service_role;\n')
    const q = (v) => `$j${fila.length}q$${typeof v === 'object' ? JSON.stringify(v) : v}$j${fila.length}q$`
    return { rpc: (f, a) => new Promise((ok, no) => { const c = Object.entries(a).map(([k, v]) => `${k} => ${v === null ? 'null' : typeof v === 'number' ? v : q(v) + (typeof v === 'object' ? '::jsonb' : '')}`).join(', '); fila.push({ ok, no }); p.stdin.write(`select ${f}(${c});\n\\echo <<FIM>>\n`) }), fim: () => p.stdin.end() }
  }
  return { sql, conexao }
}
/** imita Cloudflare + função: telas de public/, /api e /imagem */
export async function porta(bd, { instancias = 2 } = {}) {
  const cs = Array.from({ length: instancias }, () => bd.conexao()), ts = cs.map((c) => criarCentral({ rpc: c.rpc })); let n = 0, fora = false, perdeResposta = 0
  const s = http.createServer(async (req, res) => {
    if (fora) return req.socket.destroy()
    const u = new URL(req.url, 'http://x'), ps = []; for await (const p of req) ps.push(p)
    if (!/^\/(api|imagem)\//.test(u.pathname)) { const f = 'public' + (u.pathname === '/' ? '/index.html' : u.pathname); if (!fs.existsSync(f)) return res.writeHead(404).end(); res.setHeader('content-type', { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' }[f.split('.').pop()] ?? 'application/octet-stream'); return res.end(fs.readFileSync(f)) }
    let corpo = {}; try { corpo = JSON.parse(Buffer.concat(ps).toString() || '{}') } catch { corpo = null }
    const r = await ts[n++ % ts.length]({ metodo: req.method, rota: u.pathname.replace(/^\/(api\/)?/, ''), corpo, token: /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1], aparelho: req.headers['x-aparelho'], vinculo: req.headers['x-vinculo'], ip: req.headers['x-ip'] ?? '203.0.113.5' })
    if (perdeResposta && u.pathname === '/api/sincronizar') { perdeResposta--; return req.socket.destroy() }
    if (r.jpeg) { res.setHeader('content-type', 'image/jpeg'); return res.end(r.jpeg) } res.writeHead(r.status, { 'content-type': 'application/json' }); res.end(JSON.stringify(r.corpo))
  })
  await new Promise((r) => s.listen(0, '127.0.0.1', r))
  return { url: `http://localhost:${s.address().port}`, cair: (x) => { fora = x; s.closeAllConnections() }, perderResposta: (k) => { perdeResposta = k }, fim: () => new Promise((r) => { s.closeAllConnections(); s.close(r); cs.forEach((c) => c.fim()) }) }
}
