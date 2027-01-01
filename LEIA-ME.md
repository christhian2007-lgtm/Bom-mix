# Mega Hortifruti 0.11

## Computador do caixa (Windows 10 ou 11)
1. Clique com o botão direito no arquivo .zip e escolha **Extrair tudo**.
2. Abra **Instalar Mega.bat**. Se o Windows avisar que não conhece o programa, clique em Mais informações > Executar assim mesmo.
3. Responda se quer usar o celular pelo Wi-Fi da loja. Se o firewall perguntar, permita só em redes privadas.
4. Ficam dois ícones: **Mega - Caixa** e **Mega - Gestão**. O servidor liga junto com o Windows.

Precisa de internet só nesta instalação, para baixar o Node.js do site oficial. Não pede senha de administrador.
- Dados: `%LOCALAPPDATA%\BomMix\dados`. Cópias de hora em hora em `dados\copias`.
- Atualizar: rode o instalador novo por cima. Os dados são mantidos.
- Erros: `%LOCALAPPDATA%\BomMix\erros.log`.

## Celular
No computador, rode com a opção de celular. No aparelho, no mesmo Wi-Fi, abra `http://IP-DO-COMPUTADOR:3737` (o endereço está em `servidor.log`). Use a rede da loja, nunca a dos clientes.
- **iPhone (Safari):** Compartilhar > Adicionar à Tela de Início. Abre em janela própria.
- **Android (Chrome):** sem HTTPS vira atalho. Com endereço seguro, aparece Instalar app.

**iPhone e Android, dentro ou fora da loja, grátis e temporário:**
1. Crie o administrador no computador antes.
2. Abra o ícone **Mega - Ligar no celular**. Ele mostra e copia um endereço `https://....trycloudflare.com`.
3. Abra no celular. Android: Chrome > três pontos > Instalar app. iPhone: Safari > Compartilhar > Adicionar à Tela de Início.

Serve para teste. O endereço muda toda vez que a janela é fechada, e o app instalado precisa ser instalado de novo. O computador e a janela precisam ficar ligados. Quem tiver o endereço chega à tela de entrada, então não divulgue.

**Endereço fixo:** use um túnel, como o Cloudflare Tunnel, apontando para `http://localhost:3737`, e defina a variável de ambiente `ENDERECO` com o nome (ex.: `app.seudominio.com.br`). A primeira configuração continua só no computador da loja.

## Online (celular em qualquer lugar) e caixa sem internet
O online é um endereço fixo na Cloudflare, com os dados no Supabase. O computador do caixa guarda uma cópia completa e vende sem internet.
1. **No celular:** abra o endereço, digite o código de ativação e crie o administrador. Safari > Compartilhar > Adicionar à Tela de Início.
2. **No computador do caixa:** instale, escolha **Já uso pelo celular: ligar este computador** e digite o código gerado no celular em Mais > Segurança > Computador da loja.

- Sem internet, o computador abre e fecha caixa, vende, imprime, usa a balança, devolve, lança perda, contagem e produção. Quando ela volta, envia tudo uma vez só.
- Produtos, preços, compras, equipe e regras se mudam no online e chegam ao caixa em até 20 segundos com internet.
- Sem internet, o celular mostra os dados até a última troca, ou não abre a gestão. Pix e maquininha dependem da internet deles.
- O que não puder entrar (por exemplo, tirar do estoque mais do que existe) vira aviso no início e fica guardado.
- Caixas 1 a 9 são computadores da loja; 10 a 99, celulares.
- Só um computador vazio pode ser ligado. Quem já vendeu separado precisa trazer os dados antes.

## Primeiro uso
1. Crie o administrador. Ele entra com PIN e código de um aplicativo autenticador. Anote os 8 códigos reserva em papel.
2. Configurações > Usuários: crie uma conta para cada pessoa.
3. Produtos > Lista pronta. Depois fornecedor, compra e Repor banca.

## Impressora de cupom (58 ou 80 mm)
Instale o driver no Windows. Em Configurações > Impressão e logo, escolha a impressora e a bobina e toque em Imprimir teste. A régua de números deve ocupar a linha inteira: se sobrar ou quebrar, ajuste Letras por linha. Se sair letra trocada, desligue Imprimir acentos.
"Enviada" quer dizer entregue ao Windows; ele nem sempre avisa que o papel acabou.

## Etiquetas
A impressora precisa aceitar ZPL. Sem ela, as etiquetas saem pela impressão do navegador.

## Códigos
- **Código principal:** o sistema dá 01, 02, 03… sem fim e sem repetir. Não muda depois de criado; é o que se digita no caixa.
- **Código de barras da loja (igual ao do Bella):** marque "Gerar código de barras" no produto, ou use Produtos > Códigos de barras para vários.
- Produto pesado em etiqueta aceita código principal de até 5 números.

## Produção (cortados, bandejas e misturas)
1. Produção > **Novo processado**: diga o que entra, quanto rende e o custo da bandeja.
2. **Produzir**: informe o que ficou pronto. O sistema baixa a matéria-prima, calcula custo e rendimento e cria o lote.
3. Imprima as etiquetas. Vendido por kg: pese cada bandeja em Etiquetas > Bandeja pesada.

Antes da primeira etiqueta, preencha razão social, CNPJ e endereço em Configurações > Loja e dados. A etiqueta não sai incompleta nem de lote vencido. Use 60 × 40 mm no mínimo; 80 × 60 mm fica mais legível.

O modelo segue a RDC Anvisa 727/2022, a Portaria IVISA-Rio 2/2020, a orientação do Inmetro para peso no ponto de venda e a Lei 10.674/2003. Mostre uma etiqueta ao responsável técnico antes de usar. Produto com molho, queijo, castanha ou outro ingrediente adicionado pode exigir também tabela nutricional, que o sistema ainda não faz.

## Balança
Configurações > Balança > modelo > Detectar balança. Confira três pesos conhecidos antes de vender.

| Modelo | Ajuste no aparelho |
|---|---|
| Toledo Prix 3 Fit | Prt3, 9600 |
| Elgin DP30CK | Serial ligada, 9600, PB 05, Demanda |
| Elgin DP15/DP30 | RS-232 ligada, protocolo 1, 2400 |
| Urano POP-S | F, 3, ProtF; desligar e ligar |

## Sem internet e sem servidor
| Situação | O que continua | O que para |
|---|---|---|
| Internet caiu | Tudo no caixa: vender, imprimir, abrir, fechar | Celular de fora da loja, Pix e cartão da maquininha |
| Servidor da loja parou | Venda por até 12 h, guardada no navegador do caixa | Abrir, fechar, desconto, preço, tirar item, sangria e impressão direta |

Cada venda tem um número único. Ao voltar, a fila envia sozinha e o servidor recusa repetição.

## Segurança e recuperação
Abra o Prompt em `%LOCALAPPDATA%\BomMix\app` e antes rode `set BOMMIX_DADOS=%LOCALAPPDATA%\BomMix\dados`. Se `node` não for reconhecido, use `..\node\node.exe`.
- Esqueceu o PIN: `node servidor.js --recuperar 001`
- Testar uma cópia: `node servidor.js --conferir-copia CAMINHO.db`
- Trazer dados do app do celular para um banco vazio: `node servidor.js --importar ARQUIVO.json`
- Restaurar: feche o sistema, guarde os arquivos `bommix.db*` atuais em outra pasta e copie a cópia como `bommix.db`.

## Ainda simulado ou manual
- **NFC-e:** simulada, sem valor fiscal.
- **Pix e cartão:** confirmados pelo operador, olhando a maquininha.
- **Balança, impressoras, etiquetadora e este instalador:** testados por simulação, ainda não em equipamento real.

## Código
`public/nucleo` tem as regras; `servidor.js`, a API e o banco; `impressao.js`, a fila de papel; `npm test` roda os testes. Fontes Inter, Anton e Montserrat, licença SIL OFL 1.1.
