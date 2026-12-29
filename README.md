# Dona Bela – Doces & Salgados · Loja de encomendas

Loja virtual em HTML + CSS + JavaScript, com **Google Sheets como banco de dados** e **Google Apps Script como API**. O pedido é gravado na planilha e só depois o WhatsApp da loja abre com a mensagem pronta.

```
dona-bela/
├── index.html            Loja (landing page + carrinho + checkout)
├── css/style.css
├── js/config.js          >>> aqui você cola a URL da API <<<
├── js/app.js
├── img/                  Logo e fotos (recortadas dos flyers enviados)
├── admin/                Painel administrativo (index.html, admin.js, admin.css)
└── apps-script/
    ├── Code.gs           Backend completo
    └── appsscript.json   Manifesto (fuso América/São Paulo)
```

## 1. Criar a planilha e o backend

1. Acesse <https://sheets.google.com> e crie uma planilha em branco chamada **Dona Bela – Pedidos**.
2. Menu **Extensões › Apps Script**.
3. Apague o conteúdo de `Code.gs` e cole o arquivo `apps-script/Code.gs`.
4. (Recomendado) Em **Configurações do projeto** ⚙️ marque *"Mostrar o arquivo de manifesto appsscript.json"*, abra-o e substitua pelo conteúdo de `apps-script/appsscript.json`.
5. Selecione a função **`configurarPlanilha`** e clique em **Executar**. Autorize o acesso quando o Google pedir (em "Avançado › Acessar… (não seguro)", pois o script é seu).
6. Abra **Execução › Registros** (ou *Ver › Registros de execução*): a **senha inicial do painel** aparece ali. Guarde-a.

A função cria automaticamente as abas **PEDIDOS**, **ITENS_PEDIDO**, **CONFIGURAÇÕES** e **TAXAS_ENTREGA** com cabeçalhos e valores padrão (WhatsApp, R$ 45 / R$ 55 o cento, taxa de entrega, horários e mensagens). Pode executar de novo sem perder dados.

> Trocar a senha: **Configurações do projeto › Propriedades do script › `ADMIN_PASSWORD`**.

## 2. Publicar o Apps Script como Web App

1. No Apps Script: **Implantar › Nova implantação › ⚙️ App da Web**.
2. *Executar como:* **Eu** · *Quem pode acessar:* **Qualquer pessoa**.
3. Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).
4. Sempre que alterar o `Code.gs`: **Implantar › Gerenciar implantações › ✏️ › Versão: Nova versão › Implantar** (a URL continua a mesma).

Teste: abra `SUA_URL/exec?action=config` no navegador – deve aparecer um JSON com `"ok":true`.

## 3. Configurar a URL da API no site

Edite `js/config.js` e cole a URL:

```js
API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec",
```

O painel `admin/` usa o mesmo arquivo. Sem a URL, o site mostra os preços padrão, mas **não envia pedidos**.

## 4. Publicar a landing page

O site é estático (sem servidor). Opções gratuitas — suba a pasta inteira:

- **Netlify Drop:** arraste a pasta em <https://app.netlify.com/drop>.
- **GitHub Pages:** crie um repositório, envie os arquivos e ative *Settings › Pages*.
- **Cloudflare Pages / Firebase Hosting / Vercel:** também funcionam sem custo.

Depois de publicar: loja em `https://seu-site/` e painel em `https://seu-site/admin/`.

## 5. Painel administrativo (`/admin`)

Entre com a senha do passo 1. Você pode: ver pedidos, buscar por nome/nº, filtrar por status e data (desejada ou de registro), alterar o status (Recebido → Confirmado → Em preparação → Pronto → Entregue), abrir os detalhes (com atalho para falar com o cliente no WhatsApp), alterar preços (padrão e por produto) e gerenciar taxa de entrega, horários, WhatsApp, abertura/fechamento da loja e mensagens.

Os mesmos dados também podem ser editados direto na aba **CONFIGURAÇÕES** da planilha.

## Como funciona e segurança

- O cliente monta o carrinho (guardado no `localStorage`), preenche os dados e confirma o resumo.
- O site envia o pedido ao Apps Script, que **valida tudo e recalcula os preços** com a aba CONFIGURAÇÕES (o cliente não consegue adulterar valores), gera o ID (`DB261217-001`), grava data/hora e registra em PEDIDOS e ITENS_PEDIDO.
- **Sem duplicidade:** cada envio tem uma chave única; repetir o mesmo envio (duplo clique, internet instável) devolve o mesmo pedido.
- Só com o registro confirmado o site abre `wa.me` com a mensagem formatada; o cliente toca em **ENVIAR**.
- Credenciais ficam só nas *Propriedades do script*. O painel recebe um token temporário (6 h) e bloqueia 10 min após 5 senhas erradas. Textos recebidos são protegidos contra injeção de fórmulas na planilha.

## Personalização

- **Fotos:** substitua os arquivos em `img/` mantendo os nomes (`coxinha.jpg`, `queijo-alho.jpg`, `queijo-presunto.jpg`, `pizza.jpg`, `salsicha.jpg`, `kibe.jpg`, `travesseirinho.jpg` (hoje com imagem provisória), `prato.jpg`/`prato.webp`). As atuais foram recortadas dos flyers enviados e têm resolução limitada; fotos originais em ~1200 px ficam melhores.
- **Textos dos produtos:** `js/config.js` (`PRODUTOS`). Se criar produto novo, inclua o mesmo `id` em `PRODUTOS` no topo do `Code.gs`.
- **Quantidades:** de 5 em 5 por sabor, com pedido mínimo de 50 salgados no total — constantes `STEP/MIN/MAX/MIN_PEDIDO` em `app.js` e `QTD_*`/`PEDIDO_MIN` no `Code.gs`.
- **Taxas de entrega:** por bairro, na aba **TAXAS_ENTREGA** ou no painel (Preços e configurações). Taxa vazia = bairro não atendido; 0 = grátis.
- **Fuso horário:** `America/Sao_Paulo` (ajuste também em *Arquivo › Configurações* da planilha, se necessário).

## Instalar como app (PWA)

O site já tem `manifest.json` e `sw.js`. Depois de publicado em **HTTPS** (Netlify, GitHub Pages etc. já são), o cliente pode instalar:

- **Android (Chrome):** aparece o botão "Instalar app no celular" no rodapé (ou menu ⋮ › *Instalar app*).
- **iPhone (Safari):** Compartilhar › *Adicionar à Tela de Início*.

O ícone da Dona Bela fica na tela inicial e abre direto na loja. Não funciona abrindo o arquivo direto do computador; precisa estar publicado.

## Trocar a senha do painel

Dentro do painel: aba **Senha** › informe a senha atual e a nova (mínimo 8 caracteres). Os outros aparelhos conectados são desconectados.

Se esquecer a senha: no Apps Script, ⚙️ **Configurações do projeto › Propriedades do script › `ADMIN_PASSWORD`** › editar › Salvar.
