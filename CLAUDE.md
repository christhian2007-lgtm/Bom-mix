# Regras do projeto (Bom Mix Hortifruti)
- Falar em português simples. Debater mudanças grandes antes de executar.
- Só opções gratuitas. Nunca pedir senha ou chave no chat; nenhuma chave no repositório ou na Cloudflare.
- `public/nucleo/motor.js` é a única fonte das regras: roda no computador da loja, no online e nos testes. Mudança nele precisa continuar lendo todos os eventos antigos com o mesmo resultado.
- Histórico (eventos e trilha) nunca é alterado. Migrations só aditivas.
- Permissão é sempre conferida no servidor: `servidor.js` (loja) e `online/central.js` (online). Mudou um, confira o outro.
- Mudou `online/`, `seguranca.js` ou `public/nucleo/`: rode `node ferramentas/juntar-funcao.js` e publique a função `api` do Supabase ANTES de enviar as telas.
- Telas mudaram: suba o número do cache em `public/sw.js`.
- Testes: `npm test`. Os do online precisam de Postgres (PGHOST, PGPORT, PGUSER). Usar só dados fictícios.
