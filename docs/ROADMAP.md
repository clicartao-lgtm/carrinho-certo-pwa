# Roadmap do Projeto - Carrinho Certo PWA

Aplicativo Web Progressivo (PWA) offline-first para controle rápido de compras em supermercados, uso ágil com uma mão, sem salvar fotos na galeria e com custo zero de APIs na nuvem.

---

## 🎯 Visão do Produto
O **Carrinho Certo** elimina surpresas no caixa do supermercado, permitindo registrar itens pendentes, capturar preços na gôndola via OCR ao vivo ou teclado numérico ultra-rápido, acompanhar o subtotal em tempo real e auditar cobranças divergentes item a item antes de pagar.

---

## 🚀 Escopo da V1 (MVP)

### ✅ Etapa 1: Estrutura Base e PWA Offline-First
- [x] Estrutura modular sem frameworks pesados (Vanilla HTML5 / CSS3 / ES Modules).
- [x] Manifesto PWA (`manifest.json`) configurado para instalação na tela de início de celulares Android/iOS.
- [x] `service-worker.js` com estratégia Cache-First para funcionamento 100% offline.
- [x] Ícones responsivos para PWA.
- [x] Controle de versão Git com `.gitignore` e documentação.

### 📋 Etapa 2: Lista Inteligente e Gestão de Pendências
- [x] Adição ágil por texto e ditado por voz via `Web Speech API`.
- [x] Interpretação de múltiplos itens e quantidades automáticas (ex: *"2 leite condensado, tomate, alface"*).
- [x] Separação visual clara:
  - **Falta Pegar (Pendentes)** sempre em destaque no topo.
  - **No Carrinho (Concluídos)** logo abaixo.
- [x] Quantidade padrão assumida como `1x` sem atrito.
- [x] Adição de itens avulsos a qualquer momento.
- [x] Substituição rápida em 1 toque (ex: pegar peito de peru no lugar de salame da lista).
- [x] Preservação de itens não comprados para a próxima compra.

### ⚡ Etapa 3: Registro Rápido no Corredor (Zero Fotos Salvas)
- [x] Modal/barra de ação rápida ao tocar no item ou adicionar avulso.
- [x] **Teclado numérico direto:** digitação em centavos sem pontuação (`1498` ➔ `R$ 14,98`).
- [x] **Leitura ao vivo pela câmera (OCR local):**
  - Mira fina retangular focalizada na etiqueta de preço da gôndola.
  - Processamento em memória e descarte imediato do frame (`video -> canvas -> OCR`).
  - **Zero fotos** baixadas ou salvas na galeria do celular.
- [x] Ajuste opcional e rápido de quantidade (`-` / `+` ou peso em kg).
- [x] **Subtotal da Prateleira ao vivo** fixo e sempre visível.

### 🛡️ Etapa 4: Modo "Conferir no Caixa" & Divergência
- [x] Tela/modo de conferência acessível em 1 toque antes do pagamento.
- [x] Comparação instantânea: **Subtotal da Prateleira** vs. **Total Cobrado no Caixa**.
- [x] Alerta visual destacado de divergência em R$ e % (ex: `+R$ 1,01 acima da gôndola`).
- [x] Lista de conferência rápida: toque no item que passou mais caro, digite o valor do visor do caixa e descubra a origem do erro para contestar antes de pagar.
- [x] Encerramento da compra com transferência automática dos itens não comprados para a lista de pendentes da próxima visita.

### 📊 Etapa 5: Histórico Local, Gastos e Repetição
- [x] Armazenamento local persistente (`localStorage` / `IndexedDB`).
- [x] Resumo do **Gasto Acumulado no Mês**.
- [x] Histórico detalhado de compras com divergências identificadas e accordion de itens.
- [x] Botão **"Repetir Compra"** em 1 toque (carrega itens como pendentes mantendo o último preço como referência).
- [x] Orientações de deploy contínuo no GitHub Pages / Vercel.

---

## 🔮 Evolução (V2)
- [x] **Modo Família & Contabilidade Compartilhada da Casa:**
  - Identificação sem senhas (Nome do Membro + Código da Casa).
  - Arquitetura híbrida 100% offline-first com fila de sincronização em nuvem via Firebase Firestore.
  - Histórico mensal consolidado da família, resumo de gastos por pessoa e linha do tempo unificada com atualização em tempo real.
- [ ] Comparador de custo-benefício de gramatura (ex: papel higiênico 20m vs 30m, sabão em pó 800g vs 1.6kg).
- [ ] Exportação de relatórios em PDF / Excel / CSV.
- [ ] Gráficos históricos de inflação pessoal por categoria de produto.
- [ ] Leitura de QR Code de Nota Fiscal Eletrônica (NFC-e).
