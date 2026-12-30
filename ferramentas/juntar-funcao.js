// Prepara supabase/functions/api: nucleo.js (regras) e central.js (acesso). Uso: node ferramentas/juntar-funcao.js (precisa do esbuild)
import { execFileSync } from 'node:child_process'
const junta = (de, ...x) => execFileSync(process.env.ESBUILD ?? 'esbuild', [de, '--bundle', '--minify', '--charset=utf8', '--format=esm', '--platform=node', '--target=es2022', '--outdir=supabase/functions/api', ...x], { stdio: 'inherit' })
junta('online/nucleo.js'); junta('online/central.js', '--external:./nucleo.js')
