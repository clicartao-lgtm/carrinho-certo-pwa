# Carrinho Certo (PWA) 🛒✨

> **Aplicativo web progressivo (PWA), offline-first e ultra-leve para acompanhamento de compras de supermercado com uma mão, registro rápido de preços por OCR ao vivo ou teclado numérico (sem salvar fotos), conferência imediata de divergências no caixa e Modo Família com contabilidade compartilhada da casa.**

---

## 💡 Principais Funcionalidades

- 🏠 **Modo Família (Contabilidade Compartilhada da Casa):**
  - **Identificação Zero Burocracia:** Sem senhas ou cadastros longos. Apenas o nome do membro (ex.: *João, Esposa, Filho, Filha*) e o código da casa compartilhado (ex.: `CASA-2026`).
  - **Histórico Mensal Consolidado:** Todas as compras finalizadas pelos celulares da família são somadas automaticamente no mês.
  - **Divisão de Gastos por Pessoa:** Visualização clara de quem gastou quanto no mês com porcentagem e barras comparativas.
  - **Linha do Tempo Unificada:** Histórico cronológico das idas ao mercado de todos os familiares com atualização em tempo real (`onSnapshot`).
  - **Arquitetura 100% Offline-First:** Toda a experiência no corredor do mercado funciona sem internet. Ao reconectar, a fila local sincroniza automaticamente com o Firebase Firestore.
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
├── index.html              # Interface mobile-first do PWA com Modo Família
├── manifest.json           # Manifesto PWA para instalação no celular
├── service-worker.js       # Cache offline-first (v4) e suporte a CDN
├── css/
│   └── styles.css          # Estilos modernos, responsivos, acessíveis e Modo Família
├── js/
│   ├── app.js              # Controlador principal da interface e fluxos
│   ├── storage.js          # Persistência de dados offline e regras de contabilidade
│   ├── scanner.js          # Captura por câmera em memória e teclado numérico
│   ├── family-sync.js      # Sincronização em tempo real Firestore e fila offline
│   └── firebase-config.js  # Credenciais e configuração do Firebase Firestore
├── assets/
│   └── icons/              # Ícones PWA para telas de início e splash
├── docs/
│   └── ROADMAP.md          # Cronograma detalhado V1 e planos para V2
└── README.md
```

---

## 🏠 Como Ativar a Sincronização em Nuvem do Modo Família (Firebase Grátis)

O app funciona perfeitamente **100% offline** de fábrica mesmo sem configurar o Firebase (todas as compras ficam guardadas no celular e são enfileiradas).

Para somar as compras entre os celulares de familiares em tempo real:

1. Acesse o console gratuito do Firebase: [console.firebase.google.com](https://console.firebase.google.com/).
2. Clique em **"Adicionar projeto"** (ex.: `carrinho-certo-familia`).
3. No menu lateral, acesse **Criação > Firestore Database** e clique em **Criar banco de dados** (modo de teste ou com leitura/escrita na coleção `casas`).
4. Na página inicial do projeto no Firebase, clique no ícone **Web (`</>`)** para registrar a aplicação web.
5. Copie o objeto `firebaseConfig` exibido e cole no arquivo `js/firebase-config.js`:
   ```javascript
   export const firebaseConfig = {
     apiKey: "AIzaSy...",
     authDomain: "seu-projeto.firebaseapp.com",
     projectId: "seu-projeto",
     storageBucket: "seu-projeto.appspot.com",
     messagingSenderId: "...",
     appId: "..."
   };
   ```
6. Pronto! Agora qualquer familiar que abrir o app no celular com o mesmo **Código da Casa** (ex.: `CASA-2026`) terá suas compras sincronizadas instantaneamente na nuvem e somadas no painel da casa.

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

### 1. Conecte o repositório local ao seu GitHub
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
