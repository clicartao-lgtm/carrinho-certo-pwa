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
O projeto já conta com um servidor HTTP nativo do Windows embutido:
1. **Opção 1 (Mais rápida):** Dê um duplo-clique no arquivo `iniciar-app.bat`. Ele iniciará o servidor e abrirá o navegador automaticamente em `http://localhost:8080/`.
2. **Opção 2 (Via PowerShell):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\server.ps1
   ```
3. **Opção 3 (Python ou Node):**
   ```bash
   python -m http.server 8080
   # ou
   npx serve .
   ```

---

## 🌐 Como Conectar e Subir no seu GitHub (Passo a Passo)

### 1. Crie o repositório no GitHub
1. Acesse [github.com/new](https://github.com/new).
2. Dê o nome de `carrinho-certo-pwa`.
3. Deixe o repositório **Público** (ou Privado) e **não** marque "Add a README file" (pois o projeto já tem).
4. Clique em **Create repository**.

### 2. Conecte o repositório local ao seu GitHub
Abra o terminal PowerShell ou Prompt de Comando na pasta `C:\Users\pc\carrinho-certo-pwa` e execute:

```powershell
# Usando o Git configurado no projeto:
git remote add origin https://github.com/SEU_USUARIO/carrinho-certo-pwa.git
git branch -M main
git push -u origin main
```
*(Substitua `SEU_USUARIO` pelo seu nome de usuário no GitHub).*

---

## 🚀 Publicação Online Gratuita

### Opção A: GitHub Pages (Sem custo e nativo do GitHub)
1. No seu repositório no GitHub, clique na aba **Settings** (Configurações).
2. No menu lateral esquerdo, clique em **Pages**.
3. Em **Build and deployment > Source**, selecione **Deploy from a branch**.
4. Em **Branch**, escolha `main` e a pasta `/(root)`, depois clique em **Save**.
5. Em cerca de 1 minuto, o link público do seu PWA estará ativo em:
   `https://SEU_USUARIO.github.io/carrinho-certo-pwa/`
6. Abra esse link no navegador do celular (Chrome ou Safari) e selecione **"Adicionar à Tela Inicial"** ou **"Instalar Aplicativo"**!

### Opção B: Vercel (Deploy contínuo e SSL ultrarrápido)
1. Acesse [vercel.com](https://vercel.com) e faça login com seu GitHub.
2. Clique em **Add New... > Project**.
3. Selecione o repositório `carrinho-certo-pwa`.
4. Mantenha as opções padrões (Static Site / Other) e clique em **Deploy**.
5. Seu PWA estará publicado com domínio HTTPS gratuito (ex: `https://carrinho-certo-pwa.vercel.app`).
