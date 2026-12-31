// Junta tudo num único HTML que roda sem servidor (demonstração). Uso: node ferramentas/montar-demonstracao.js saida.html [--celular]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), le = (f) => fs.readFileSync(path.join(R, f), 'utf8')
const CEL = process.argv.includes('--celular'), ordem = ['public/nucleo/logo.js', 'public/nucleo/balanca.js', 'public/nucleo/motor.js', 'public/nucleo/consultas.js', 'public/nucleo/nfe.js', 'public/nucleo/documentos.js', 'public/api.js', CEL ? 'public/api-nuvem.js' : 'public/api-local.js', 'public/nucleo/lista-inicial.js', 'public/rascunhos.js', 'public/versao.js', 'public/icones.js', 'public/base.js', 'public/atualizar.js', 'public/arte.js', 'public/gestor-balanca.js', 'public/pdv.js', 'public/gestao.js', 'public/retaguarda.js', ...(CEL ? [] : ['ferramentas/semente.js']), 'public/app.js']
let js = ''
for (const f of ordem) {
  const nomes = []
  let s = le(f).replace(/^import \{([^}]+)\} from '([^']+)'/gm, (_, a, b) => `const {${a}} = M['${path.posix.join(path.posix.dirname(f), b)}']`)
  s = s.replace(/^export \{([^}]+)\}$/gm, (_, a) => { nomes.push(...a.split(',').map((x) => x.trim())); return '' }).replace(/^export (async function|function|class|const) ([\w$]+)/gm, (_, t, n) => { nomes.push(n); return `${t} ${n}` })
  if (/^(import|export) /m.test(s)) throw new Error('import/export não tratado em ' + f)
  if (f.endsWith('app.js') && CEL) js += `globalThis.BOMMIX_API = new M['public/api-nuvem.js'].ApiNuvem()\n`
  if (f.endsWith('app.js') && !CEL) js += `globalThis.BOMMIX_API = new M['public/api-local.js'].ApiLocal(M['ferramentas/semente.js'].semear().estado)\n`
  js += `M['${f}'] = await (async () => {\n${s}\nreturn {${nomes}} })()\n`
}
const icone = 'data:image/svg+xml;base64,' + Buffer.from(le('public/icone.svg')).toString('base64')
js = `(async () => { globalThis.BOMMIX_MEMORIA = ${!CEL}; const M = {}\n${js}})()`.replaceAll('icone.svg', icone).replaceAll('/icones/mascote.webp', 'data:image/webp;base64,' + fs.readFileSync(path.join(R, 'public/icones/mascote.webp')).toString('base64')).replace(/<\/script/gi, '<\\/script')
const html = le('public/index.html').replace(/<link rel="icon"[^>]*><link rel="apple[^>]*>.*?<link rel="manifest"[^>]*><link rel="stylesheet"[^>]*>/, () => `<link rel="icon" href="${icone}"><style>${le('public/estilo.css').replace('icones/produtos.webp', 'data:image/webp;base64,' + fs.readFileSync(path.join(R, 'public/icones/produtos.webp')).toString('base64')).replace(/fontes\/inter-(\d+)\.woff/g, (_, n) => 'data:font/woff;base64,' + fs.readFileSync(path.join(R, `public/fontes/inter-${n}.woff`)).toString('base64'))}</style>`).replace('<script type="module" src="app.js"></script>', () => `<script>${js}</script>`).replace('<title>Mega Hortifruti', '<title>Mega Hortifruti (demonstração)').replace('</title>', '</title><meta name="claude:search" content="Demonstração de um sistema de caixa (PDV) e retaguarda para hortifruti, com dados fictícios. Permite vender por quilo com balança simulada, receber compras, registrar perdas, ver faturamento por produto e a compra sugerida. Visual claro em verde e amarelo.">')
fs.writeFileSync(process.argv[2] ?? 'demonstracao.html', CEL ? html.replace(' (demonstração)', '').replace(/content="Demonstração[^"]*"/, 'content="Caixa (PDV) e retaguarda de hortifruti para celular e computador: vende por quilo e unidade, recebe compras, controla banca e depósito, perdas, fechamento e compra sugerida. Começa vazio e guarda os lançamentos. Visual branco, preto e verde-escuro."') : html); console.log(html.length)
