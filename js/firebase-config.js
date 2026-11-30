// js/firebase-config.js
// Configuração do Firebase Firestore para o Modo Família (Contabilidade Compartilhada da Casa)
//
// COMO CONFIGURAR EM MENOS DE 2 MINUTOS (100% GRATUITO):
// 1. Acesse o console do Firebase: https://console.firebase.google.com/
// 2. Clique em "Adicionar projeto" e dê um nome (ex.: "carrinho-certo-familia").
// 3. No menu lateral, clique em "Criação" > "Firestore Database" > "Criar banco de dados".
// 4. Escolha o modo de teste (ou defina regras de leitura/escrita para a coleção "casas").
// 5. Na página inicial do projeto, clique no ícone da Web (</>) para registrar um app web.
// 6. Copie as chaves do objeto firebaseConfig e substitua abaixo:

export const firebaseConfig = {
  apiKey: "SUA_API_KEY_AQUI",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto-id",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef123456"
};

/**
 * Verifica se as credenciais do Firebase foram preenchidas pelo usuário.
 * Enquanto não forem preenchidas, o aplicativo opera 100% offline em modo local.
 */
export function isFirebaseConfigured() {
  return (
    typeof firebaseConfig === 'object' &&
    Boolean(firebaseConfig.apiKey) &&
    firebaseConfig.apiKey !== "SUA_API_KEY_AQUI" &&
    Boolean(firebaseConfig.projectId) &&
    firebaseConfig.projectId !== "seu-projeto-id"
  );
}
