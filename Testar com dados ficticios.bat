@echo off
title Bom Mix Hortifruti
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js LTS em https://nodejs.org e abra este arquivo de novo. & pause & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" || (echo Atualize o Node.js: e preciso a versao 22.13 ou mais nova. & pause & exit /b 1)
start "" http://localhost:3737
node servidor.js --demonstracao
pause
