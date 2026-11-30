// js/storage.js - Gerenciador de Estado e Armazenamento Offline-First

const STORAGE_KEYS = {
  CURRENT_SHOPPING: 'carrinho_certo_current',
  PENDING_ITEMS: 'carrinho_certo_pending',
  HISTORY: 'carrinho_certo_history',
  CONFIG: 'carrinho_certo_config'
};

export const Storage = {
  // Carrega itens pendentes salvos (ou itens que sobraram da compra anterior)
  getPendingItems() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PENDING_ITEMS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Erro ao ler itens pendentes:', e);
      return [];
    }
  },

  savePendingItems(items) {
    try {
      localStorage.setItem(STORAGE_KEYS.PENDING_ITEMS, JSON.stringify(items));
    } catch (e) {
      console.error('Erro ao salvar itens pendentes:', e);
    }
  },

  // Carrega itens já colocados no carrinho da compra atual
  getCartItems() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_SHOPPING);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Erro ao ler carrinho:', e);
      return [];
    }
  },

  saveCartItems(items) {
    try {
      localStorage.setItem(STORAGE_KEYS.CURRENT_SHOPPING, JSON.stringify(items));
    } catch (e) {
      console.error('Erro ao salvar carrinho:', e);
    }
  },

  // Carrega histórico completo de compras
  getHistory() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.HISTORY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Erro ao ler histórico:', e);
      return [];
    }
  },

  // Salva uma compra encerrada no histórico e atualiza lista de pendentes para o próximo local
  finishShopping({ market = 'Supermercado', cashierTotal = null, shelfTotal = 0, items = [], leftoverPending = [] }) {
    const history = this.getHistory();
    const purchaseRecord = {
      id: 'compra_' + Date.now(),
      date: new Date().toISOString(),
      market,
      shelfTotal,
      paidTotal: cashierTotal !== null ? cashierTotal : shelfTotal,
      difference: cashierTotal !== null ? Number((cashierTotal - shelfTotal).toFixed(2)) : 0,
      items: items.map(it => ({
        name: it.name,
        price: it.price,
        qty: it.qty || 1,
        unit: it.unit || 'un',
        subtotal: it.price * (it.qty || 1)
      }))
    };

    history.unshift(purchaseRecord);
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
      // Limpa carrinho atual
      this.saveCartItems([]);
      // Preserva pendentes que não foram comprados para o próximo mercado/compra
      this.savePendingItems(leftoverPending);
    } catch (e) {
      console.error('Erro ao salvar finalização de compra:', e);
    }

    return purchaseRecord;
  },

  // Calcula o total gasto no mês corrente
  getMonthlySpent() {
    const history = this.getHistory();
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const total = history.reduce((acc, purchase) => {
      const pDate = new Date(purchase.date);
      if (pDate.getFullYear() === currentYear && pDate.getMonth() === currentMonth) {
        return acc + (purchase.paidTotal || purchase.shelfTotal || 0);
      }
      return acc;
    }, 0);

    return Number(total.toFixed(2));
  },

  // Repete itens de uma compra anterior como nova lista de pendentes
  repeatPurchase(purchaseId) {
    const history = this.getHistory();
    const found = history.find(p => p.id === purchaseId);
    if (!found) return false;

    const currentPending = this.getPendingItems();
    const newPending = [...currentPending];

    found.items.forEach(it => {
      // Evita duplicar se já estiver nos pendentes
      const exists = newPending.some(p => p.name.toLowerCase() === it.name.toLowerCase());
      if (!exists) {
        newPending.push({
          id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
          name: it.name,
          qty: it.qty || 1,
          unit: it.unit || 'un',
          lastPrice: it.price || 0 // Preço de referência
        });
      }
    });

    this.savePendingItems(newPending);
    return true;
  },

  // Exclui uma compra do histórico
  deletePurchase(purchaseId) {
    let history = this.getHistory();
    history = history.filter(p => p.id !== purchaseId);
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
    } catch (e) {
      console.error('Erro ao excluir compra:', e);
    }
  }
};
