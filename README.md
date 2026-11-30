# Carrinho Certo (PWA) 🛒✨

> **Aplicativo web progressivo (PWA), offline-first e ultra-leve para acompanhamento de compras de supermercado com uma mão, registro rápido de preços por OCR ao vivo ou teclado numérico (sem salvar fotos) e conferência imediata de divergências no caixa antes do pagamento.**

---

## 💡 Principais Funcionalidades (V1)
- 🛒 **Uso Ágil com Uma Mão:** Interface pensada para a correria dos corredores de mercado.
- 🎙️ **Lista Inteligente:** Adição por texto ou ditado por voz nativo (`Web Speech API`), aceitando listas completas separadas por vírgula ou "e" com quantidades automáticas.
- 📌 **Falta Pegar (Pendentes) Sempre Visível:** Lista organizada para nunca perder de vista o que ainda falta comprar.
- ⚡ **Registro Rápido de Preço:**
  - **Mira OCR ao vivo:** lê a etiqueta de preço na gôndola e descarta o quadro da memória na hora — **nunca salva fotos no celular**.
  - **Teclado numérico ultra-rápido:** digitação sem pontuação em centavos (`1498` ➔ `R$ 14,98`).
  - **Quantidade padrão = 1x:** soma imediatamente sem diálogos extras.
- 🔄 **Substituição Rápida:** Substitua um item pendente em 1 toque ao pegar um produto alternativo.
- 🛡️ **Conferência no Caixa:** Compare o subtotal acumulado com o valor cobrado no visor do caixa e identifique qualquer divergência antes de pagar.
- 📊 **Histórico e Repetição:** Acompanhe o gasto do mês e repita compras passadas com um clique.
- 📴 **100% Offline-First:** Funciona sem sinal de internet dentro do mercado via Service Worker e Web Storage.

---

## 📁 Estrutura de Arquivos
```text
carrinho-certo-pwa/
├── index.html              # Interface mobile-first do PWA
├── manifest.json           # Manifesto PWA para instalação no celular
├── service-worker.js       # Cache offline-first e suporte PWA
├── css/
│   └── styles.css          # Estilos modernos, responsivos e acessíveis
├── js/
│   ├── app.js              # Controlador principal da interface e fluxos
│   ├── storage.js          # Persistência de dados offline e regras de negócio
│   └── scanner.js          # Captura por câmera em memória e teclado numérico
├── assets/
│   └── icons/              # Ícones PWA para telas de início e splash
├── docs/
│   └── ROADMAP.md          # Cronograma detalhado V1 e planos para V2
└── README.md
```

---

## 🚀 Como Executar Localmente
Como se trata de um PWA estático de altíssima performance, não requer NodeJS ou backend:
1. Abra um servidor HTTP local simples na pasta do projeto:
   ```bash
   # Opção com Python:
   python -m http.server 8080
   # Ou com Node npx:
   npx serve .
   ```
2. Acesse no navegador: `http://localhost:8080` (ou o IP local do computador no celular conectado ao mesmo Wi-Fi).

---

## 🌐 Publicação no GitHub Pages / Vercel
- **GitHub Pages:** Ative em *Settings > Pages > Branch: main / root*.
- **Vercel:** Conecte o repositório e faça deploy como Static Site com 1 clique.
