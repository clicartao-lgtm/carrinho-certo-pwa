// js/storage.js - Gerenciador de Estado, Modo Família e Armazenamento Offline-First
import { FamilySync } from './family-sync.js';

const STORAGE_KEYS = {
  CURRENT_SHOPPING: 'carrinho_certo_current',
  PENDING_ITEMS: 'carrinho_certo_pending',
  HISTORY: 'carrinho_certo_history',
  CONFIG: 'carrinho_certo_config',
  PROFILE: 'carrinho_certo_profile'
};

export const Storage = {
  // --- PERFIL DO MEMBRO E CÓDIGO DA CASA ---
  getProfile() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (data) {
        const parsed = JSON.parse(data);
        return {
          memberName: parsed.memberName?.trim() || 'Eu',
          houseCode: FamilySync.normalizeHouseCode(parsed.houseCode || 'CASA-2026')
        };
      }
    } catch (e) {
      console.error('Erro ao ler perfil:', e);
    }
    return {
      memberName: 'Eu',
      houseCode: 'CASA-2026'
    };
  },

  saveProfile({ memberName, houseCode }) {
    const cleanProfile = {
      memberName: memberName?.trim() || 'Eu',
      houseCode: FamilySync.normalizeHouseCode(houseCode || 'CASA-2026')
    };
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(cleanProfile));
    } catch (e) {
      console.error('Erro ao salvar perfil:', e);
    }
    return cleanProfile;
  },

  // --- ITENS PENDENTES ---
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

  // --- CARRINHO ATUAL ---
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

  // --- HISTÓRICO DE COMPRAS (OFFLINE + NUVEM) ---
  getHistory() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.HISTORY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Erro ao ler histórico:', e);
      return [];
    }
  },

  // Mescla compras recebidas da nuvem do Firestore no armazenamento local (sem duplicar)
  mergeCloudHistory(cloudPurchases = []) {
    if (!Array.isArray(cloudPurchases) || cloudPurchases.length === 0) return this.getHistory();

    const localHistory = this.getHistory();
    const map = new Map();

    // Prioriza registros locais já existentes
    localHistory.forEach(item => {
      if (item && item.id) map.set(item.id, item);
    });

    // Adiciona/atualiza registros vindos da nuvem
    cloudPurchases.forEach(cloudItem => {
      if (!cloudItem || !cloudItem.id) return;
      const existing = map.get(cloudItem.id);
      const normalized = {
        id: cloudItem.id,
        date: cloudItem.dataISO || cloudItem.date || new Date().toISOString(),
        dataISO: cloudItem.dataISO || cloudItem.date || new Date().toISOString(),
        mesAno: cloudItem.mesAno || (cloudItem.dataISO || cloudItem.date || new Date().toISOString()).slice(0, 7),
        market: cloudItem.market || 'Supermercado',
        membroNome: cloudItem.membroNome || 'Familiar',
        shelfTotal: Number((cloudItem.totalCarrinho || cloudItem.shelfTotal || 0).toFixed(2)),
        totalCarrinho: Number((cloudItem.totalCarrinho || cloudItem.shelfTotal || 0).toFixed(2)),
        paidTotal: Number((cloudItem.totalCaixa || cloudItem.paidTotal || 0).toFixed(2)),
        totalCaixa: Number((cloudItem.totalCaixa || cloudItem.paidTotal || 0).toFixed(2)),
        difference: Number((cloudItem.difference || 0).toFixed(2)),
        economiaDivergencias: Number((cloudItem.economiaDivergencias || 0).toFixed(2)),
        items: cloudItem.itens || cloudItem.items || [],
        houseCode: cloudItem.houseCode || 'CASA-2026'
      };
      map.set(cloudItem.id, { ...existing, ...normalized });
    });

    const merged = Array.from(map.values()).sort((a, b) => {
      const da = new Date(a.date || a.dataISO || 0).getTime();
      const db = new Date(b.date || b.dataISO || 0).getTime();
      return db - da; // mais recentes primeiro
    });

    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(merged));
    } catch (e) {
      console.error('Erro ao salvar histórico unificado:', e);
    }

    return merged;
  },

  // Finaliza compra no carrinho, armazena localmente e dispara sincronização com a nuvem da casa
  finishShopping({
    market = 'Supermercado',
    cashierTotal = null,
    shelfTotal = 0,
    items = [],
    leftoverPending = [],
    memberName = null,
    houseCode = null
  }) {
    const profile = this.getProfile();
    const finalMember = (memberName && memberName.trim()) || profile.memberName || 'Eu';
    const finalHouse = FamilySync.normalizeHouseCode(houseCode || profile.houseCode);
    const dateObj = new Date();
    const dateISO = dateObj.toISOString();
    const mesAno = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
    const paid = cashierTotal !== null ? Number(cashierTotal.toFixed(2)) : Number(shelfTotal.toFixed(2));
    const diff = cashierTotal !== null ? Number((cashierTotal - shelfTotal).toFixed(2)) : 0;

    const purchaseRecord = {
      id: 'compra_' + Date.now(),
      date: dateISO,
      dataISO: dateISO,
      mesAno: mesAno,
      market: market.trim() || 'Supermercado',
      membroNome: finalMember,
      houseCode: finalHouse,
      shelfTotal: Number(shelfTotal.toFixed(2)),
      totalCarrinho: Number(shelfTotal.toFixed(2)),
      paidTotal: paid,
      totalCaixa: paid,
      difference: diff,
      economiaDivergencias: diff < 0 ? Math.abs(diff) : 0,
      items: items.map(it => ({
        name: it.name,
        price: it.price,
        qty: it.qty || 1,
        unit: it.unit || 'un',
        subtotal: Number(((it.price || 0) * (it.qty || 1)).toFixed(2))
      }))
    };

    const history = this.getHistory();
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

    // Dispara sincronização em segundo plano para o Firestore da Casa
    FamilySync.syncPurchase(purchaseRecord, finalHouse, finalMember).catch(err => {
      console.warn('Sync em segundo plano falhou (salvo em fila offline):', err);
    });

    return purchaseRecord;
  },

  // Retorna todos os meses disponíveis no formato "YYYY-MM" (ex: ["2026-11", "2026-10"])
  getAvailableMonths() {
    const history = this.getHistory();
    const monthsSet = new Set();
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    monthsSet.add(currentMonthKey);

    history.forEach(item => {
      const d = item.dataISO || item.date;
      if (d) {
        const key = d.slice(0, 7);
        if (/^\d{4}-\d{2}$/.test(key)) monthsSet.add(key);
      }
    });

    return Array.from(monthsSet).sort().reverse();
  },

  // Nome legível do mês (ex: "2026-11" -> "Novembro/2026")
  formatMonthLabel(mesAno) {
    if (!mesAno) return '';
    const [year, month] = mesAno.split('-');
    const months = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const idx = parseInt(month, 10) - 1;
    return `${months[idx] || month} / ${year}`;
  },

  // Retorna consolidado mensal da casa e divisão por membro da família
  getMonthlyHouseStats(targetMesAno = null) {
    const history = this.getHistory();
    const profile = this.getProfile();
    const now = new Date();
    const mesAno = targetMesAno || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const memberMap = new Map();
    let totalHouse = 0;
    let totalUser = 0;

    const filteredPurchases = history.filter(purchase => {
      const d = purchase.dataISO || purchase.date;
      const itemMonth = purchase.mesAno || (d ? d.slice(0, 7) : '');
      return itemMonth === mesAno;
    });

    filteredPurchases.forEach(purchase => {
      const amount = purchase.paidTotal !== undefined ? purchase.paidTotal : (purchase.shelfTotal || 0);
      const member = purchase.membroNome || 'Familiar';

      totalHouse += amount;
      if (member.toLowerCase() === profile.memberName.toLowerCase()) {
        totalUser += amount;
      }

      if (!memberMap.has(member)) {
        memberMap.set(member, { name: member, total: 0, count: 0 });
      }
      const m = memberMap.get(member);
      m.total += amount;
      m.count += 1;
    });

    const members = Array.from(memberMap.values())
      .map(m => ({
        ...m,
        total: Number(m.total.toFixed(2)),
        percentage: totalHouse > 0 ? Number(((m.total / totalHouse) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.total - a.total);

    return {
      mesAno,
      mesLabel: this.formatMonthLabel(mesAno),
      totalHouse: Number(totalHouse.toFixed(2)),
      totalUser: Number(totalUser.toFixed(2)),
      purchasesCount: filteredPurchases.length,
      members,
      purchases: filteredPurchases
    };
  },

  // Total gasto no mês corrente (compatibilidade para topo do app)
  getMonthlySpent() {
    const stats = this.getMonthlyHouseStats();
    return stats.totalHouse;
  },

  // Repete itens de uma compra anterior como nova lista de pendentes
  repeatPurchase(purchaseId) {
    const history = this.getHistory();
    const found = history.find(p => p.id === purchaseId);
    if (!found) return false;

    const currentPending = this.getPendingItems();
    const newPending = [...currentPending];
    const itemsList = found.itens || found.items || [];

    itemsList.forEach(it => {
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

  // Exclui uma compra do histórico local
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
