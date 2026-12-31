// Mega Hortifruti · peças de segurança do servidor: verificação em duas etapas (TOTP, RFC 6238) e imagem do caixa
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { Buffer } from 'node:buffer'
const A32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const novaChave = () => [...randomBytes(32)].map((b) => A32[b & 31]).join('')
const base32 = (s) => { let n = 0, v = 0; const r = []; for (const c of s) { v = (v << 5) | A32.indexOf(c); n += 5; if (n >= 8) { n -= 8; r.push((v >> n) & 255) } v &= 0xffff } return Buffer.from(r) }
export function codigoTotp(chave, passo) { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(passo)); const h = createHmac('sha1', base32(chave)).update(b).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0') }
/** devolve o passo aceito (para impedir reuso do mesmo código) ou null */
export function conferirTotp(chave, codigo, ultimo = 0, agora = Date.now()) {
  if (!/^\d{6}$/.test(codigo ?? '')) return null
  const p = Math.floor(agora / 30e3); for (const x of [p, p - 1, p + 1]) if (x > ultimo && timingSafeEqual(Buffer.from(codigoTotp(chave, x)), Buffer.from(codigo))) return x
  return null
}
export const novosReservas = () => Array.from({ length: 8 }, () => { const s = [...randomBytes(10)].map((b) => A32[b & 31]).join(''); return s.slice(0, 5) + '-' + s.slice(5) })
export const sha = (s) => createHash('sha256').update(s).digest('hex')

/** Confere o conteúdo real do JPEG (não a extensão) e devolve uma cópia sem EXIF, GPS, comentários ou dados anexados. */
export function limparJpeg(buf, { maxBytes = 1.5e6, min = 200, max = 2400 } = {}) {
  const ruim = (m) => { throw new Error(m) }
  if (buf.length > maxBytes) ruim('A imagem ficou grande demais.')
  if (buf.length < 100 || buf[0] !== 0xff || buf[1] !== 0xd8) ruim('O arquivo não é uma imagem JPEG de verdade.')
  const partes = [buf.subarray(0, 2)]; let i = 2, dim = null
  for (;;) {
    if (i + 4 > buf.length || buf[i] !== 0xff) ruim('A imagem está corrompida.')
    const m = buf[i + 1]; if (m === 0xff) { i++; continue }
    const n = buf.readUInt16BE(i + 2); if (n < 2 || i + 2 + n > buf.length) ruim('A imagem está corrompida.')
    if ([0xc0, 0xc1, 0xc2].includes(m)) dim = { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }
    const meta = (m >= 0xe1 && m <= 0xef && m !== 0xee) || m === 0xfe
    if (!meta) partes.push(buf.subarray(i, i + 2 + n))
    i += 2 + n
    if (m === 0xda) break
  }
  // dados da imagem: copia só até o marcador de fim real, seguindo as varreduras do JPEG progressivo
  let f = i; for (;;) { f = buf.indexOf(0xff, f); if (f < 0 || f + 1 >= buf.length) ruim('A imagem está incompleta.'); const m = buf[f + 1]; if (m === 0xd9) break; if (m === 0 || (m >= 0xd0 && m <= 0xd7)) f += 2; else if (m === 0xff) f++; else { const n = f + 4 <= buf.length ? buf.readUInt16BE(f + 2) : 0; if (n < 2) ruim('A imagem está corrompida.'); f += 2 + n } }
  partes.push(buf.subarray(i, f + 2))
  if (!dim) ruim('Não foi possível ler o tamanho da imagem.')
  if (Math.min(dim.w, dim.h) < min || Math.max(dim.w, dim.h) > max) ruim(`A imagem deve ter entre ${min} e ${max} pontos de lado.`)
  return { jpeg: Buffer.concat(partes), ...dim }
}
