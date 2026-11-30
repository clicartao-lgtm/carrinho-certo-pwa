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
- [ ] Adição ágil por texto e ditado por voz via `Web Speech API`.
- [ ] Interpretação de múltiplos itens e quantidades automáticas (ex: *"2 leite condensado, tomate, alface"*).
- [ ] Separação visual clara:
  - **Falta Pegar (Pendentes)** sempre em destaque no topo.
  - **No Carrinho (Concluídos)** logo abaixo.
- [ ] Quantidade padrão assumida como `1x` sem atrito.
- [ ] Adição de itens avulsos a qualquer momento.
- [ ] Substituição rápida em 1 toque (ex: pegar peito de peru no lugar de salame da lista).
- [ ] Preservação de itens não comprados para a próxima compra.

### ⚡ Etapa 3: Registro Rápido no Corredor (Zero Fotos Salvas)
- [ ] Modal/barra de ação rápida ao tocar no item ou adicionar avulso.
- [ ] **Teclado numérico direto:** digitação em centavos sem pontuação (`1498` ➔ `R$ 14,98`).
- [ ] **Leitura ao vivo pela câmera (OCR local):**
  - Mira fina retangular focalizada na etiqueta de preço da gôndola.
  - Processamento em memória e descarte imediato do frame (`video -> canvas -> OCR`).
  - **Zero fotos** baixadas ou salvas na galeria do celular.
- [ ] Ajuste opcional e rápido de quantidade (`-` / `+` ou peso em kg).
- [ ] **Subtotal da Prateleira ao vivo** fixo e sempre visível.

### 🛡️ Etapa 4: Modo "Conferir no Caixa" & Divergência
- [ ] Tela/modo de conferência acessível em 1 toque antes do pagamento.
- [ ] Comparação instantânea: **Subtotal da Prateleira** vs. **Total Cobrado no Caixa**.
- [ ] Alerta visual destacado de divergência em R$ e % (ex: `+R$ 1,01 acima da gôndola`).
- [ ] Lista de conferência rápida: toque no item que passou mais caro, digite o valor do visor do caixa e descubra a origem do erro para contestar antes de pagar.
- [ ] Encerramento da compra com transferência automática dos itens não comprados para a lista de pendentes da próxima visita.

### 📊 Etapa 5: Histórico Local, Gastos e Repetição
- [ ] Armazenamento local persistente (`localStorage` / `IndexedDB`).
- [ ] Resumo do **Gasto Acumulado no Mês**.
- [ ] Histórico detalhado de compras com divergências identificadas.
- [ ] Botão **"Repetir Compra"** em 1 toque (carrega itens como pendentes mantendo o último preço como referência).
- [ ] Orientações de deploy contínuo no GitHub Pages / Vercel.

---

## 🔮 Futuro (V2 - Fora do Escopo Atual)
- Comparador de custo-benefício de gramatura (ex: papel higiênico 20m vs 30m, sabão em pó 800g vs 1.6kg).
- Sincronização entre múltiplos dispositivos familiares (WebRTC / Nuvem opcional).
- Exportação de relatórios em PDF / Excel / CSV.
- Gráficos históricos de inflação pessoal por categoria de produto.
- Leitura de QR Code de Nota Fiscal Eletrônica (NFC-e).
