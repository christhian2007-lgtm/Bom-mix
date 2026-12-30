// Junta o servidor online num arquivo só: supabase/functions/api/central.js. Uso: node ferramentas/juntar-funcao.js (precisa do esbuild)
import { execFileSync } from 'node:child_process'
execFileSync(process.env.ESBUILD ?? 'esbuild', ['online/central.js', '--bundle', '--minify', '--charset=utf8', '--format=esm', '--platform=node', '--target=es2022', '--outfile=supabase/functions/api/central.js'], { stdio: 'inherit' })
