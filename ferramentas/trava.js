// Trava da publicação: só deixa subir se estas telas, exatamente como estão, passaram na conferência visual.
// Roda sozinha na Cloudflare (wrangler.jsonc > build) e no envio pelo git (.githooks/pre-push).
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
const RAIZ = path.join(import.meta.dirname, '..')
/** impressão digital de tudo que desenha as telas e das próprias regras */
export function impressao() {
  const h = createHash('sha256'), anda = (d) => fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((x) => (x.isDirectory() ? anda(`${d}/${x.name}`) : [`${d}/${x.name}`]))
  for (const f of [...anda('public').filter((x) => !/^public\/versao\.(js|json)$/.test(x)), 'package.json', 'testes/telas/regras.js', 'testes/telas/conferir.js']) h.update(f + '\0').update(fs.readFileSync(path.join(RAIZ, f)))
  return h.digest('hex')
}
/** carimba a versão que o app usa para saber que saiu atualização */
export function carimbar() { const versao = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).version, conjunto = impressao().slice(0, 16); fs.writeFileSync(path.join(RAIZ, 'public/versao.js'), `// Gerado por npm run telas. Não editar.\nexport const VERSAO = '${versao}', CONJUNTO = '${conjunto}'\n`); fs.writeFileSync(path.join(RAIZ, 'public/versao.json'), JSON.stringify({ versao, conjunto }) + '\n') }
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(import.meta.filename)) {
  let a = null; try { a = JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes/telas/aprovado.json'), 'utf8')) } catch { /* nunca conferido */ }
  const i = impressao(); if (a?.telas !== i || JSON.parse(fs.readFileSync(path.join(RAIZ, 'public/versao.json'), 'utf8')).conjunto !== i.slice(0, 16) || !fs.readFileSync(path.join(RAIZ, 'public/versao.js'), 'utf8').includes(i.slice(0, 16))) { console.error('\n  PUBLICAÇÃO TRAVADA: as telas mudaram e ainda não passaram na conferência visual.\n  Rode: npm run telas\n'); process.exit(1) }
  console.log(`Telas conferidas em ${a.em}. Pode publicar.`)
}
