// js/family-sync.js - Sincronização em Nuvem para Modo Família (Firebase Firestore)
import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

class FamilySyncService {
  constructor() {
    this.app = null;
    this.db = null;
    this.isInitialized = false;
    this.initError = null;
    this.currentUnsubscribe = null;
    this.currentHouseCode = null;
    this.isSyncingQueue = false;
    this.firebaseModules = null;

    // Monitora retorno da conexão para esvaziar fila de sincronização
    window.addEventListener('online', () => {
      console.log('🌐 Conexão de rede restabelecida. Verificando fila de sincronização...');
      this.flushSyncQueue();
    });
  }

  /**
   * Inicializa o Firebase dinamicamente via CDN modular v10+
   * Garante 100% de tolerância a falhas caso o dispositivo esteja offline ou sem chaves.
   */
  async init() {
    if (this.isInitialized) return true;
    if (!isFirebaseConfigured()) {
      console.info('ℹ️ Modo Família em operação Local Offline (Chaves do Firebase não configuradas em js/firebase-config.js).');
      return false;
    }

    try {
      // Import dinâmico dos módulos do Firebase v10+ via CDN oficial
      const [firebaseApp, firestore] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
      ]);

      this.firebaseModules = { ...firebaseApp, ...firestore };

      // Inicializa app
      this.app = firebaseApp.initializeApp(firebaseConfig);

      // Tenta inicializar com persistência offline multi-aba (IndexedDB local do Firestore)
      try {
        if (firestore.persistentLocalCache && firestore.persistentMultipleTabManager) {
          this.db = firestore.initializeFirestore(this.app, {
            localCache: firestore.persistentLocalCache({
              tabManager: firestore.persistentMultipleTabManager()
            })
          });
        } else {
          this.db = firestore.getFirestore(this.app);
        }
      } catch (cacheErr) {
        console.warn('Persistência padrão utilizada:', cacheErr.message);
        this.db = firestore.getFirestore(this.app);
      }

      this.isInitialized = true;
      this.initError = null;
      console.log('✅ Firebase Firestore conectado com sucesso para o Modo Família!');

      // Tenta descarregar compras pendentes da fila
      setTimeout(() => this.flushSyncQueue(), 800);
      return true;
    } catch (err) {
      console.warn('⚠️ Falha ao conectar ao Firebase (modo offline ativado):', err.message);
      this.initError = err;
      return false;
    }
  }

  /**
   * Normaliza o código da casa (ex: "casa 2026" -> "CASA-2026")
   */
  normalizeHouseCode(code) {
    if (!code) return 'CASA-PADRAO';
    return code.toString().trim().toUpperCase().replace(/\s+/g, '-');
  }

  /**
   * Salva uma compra na nuvem na coleção casas/{codigoDaCasa}/compras
   * Se offline ou sem chaves, armazena na fila local para sincronizar depois.
   */
  async syncPurchase(purchaseRecord, houseCode, memberName) {
    const cleanHouse = this.normalizeHouseCode(houseCode);
    const dateObj = purchaseRecord.date ? new Date(purchaseRecord.date) : new Date();
    const dateISO = dateObj.toISOString();
    const mesAno = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;

    const payload = {
      id: purchaseRecord.id || ('compra_' + Date.now()),
      membroNome: memberName || purchaseRecord.membroNome || 'Familiar',
      dataISO: dateISO,
      mesAno: mesAno,
      market: purchaseRecord.market || 'Supermercado',
      totalCarrinho: Number((purchaseRecord.shelfTotal || 0).toFixed(2)),
      totalCaixa: Number((purchaseRecord.paidTotal !== undefined ? purchaseRecord.paidTotal : purchaseRecord.shelfTotal || 0).toFixed(2)),
      shelfTotal: Number((purchaseRecord.shelfTotal || 0).toFixed(2)),
      paidTotal: Number((purchaseRecord.paidTotal !== undefined ? purchaseRecord.paidTotal : purchaseRecord.shelfTotal || 0).toFixed(2)),
      difference: Number((purchaseRecord.difference || 0).toFixed(2)),
      economiaDivergencias: purchaseRecord.difference < 0 ? Math.abs(Number(purchaseRecord.difference.toFixed(2))) : 0,
      itens: (purchaseRecord.items || []).map(it => ({
        name: it.name,
        price: it.price,
        qty: it.qty || 1,
        unit: it.unit || 'un',
        subtotal: Number(((it.price || 0) * (it.qty || 1)).toFixed(2))
      })),
      items: (purchaseRecord.items || []).map(it => ({
        name: it.name,
        price: it.price,
        qty: it.qty || 1,
        unit: it.unit || 'un',
        subtotal: Number(((it.price || 0) * (it.qty || 1)).toFixed(2))
      })),
      houseCode: cleanHouse
    };

    // Tenta envio direto se o Firebase estiver disponível
    let sentToCloud = false;
    if (await this.init()) {
      try {
        const { doc, setDoc } = this.firebaseModules;
        const purchaseDocRef = doc(this.db, 'casas', cleanHouse, 'compras', payload.id);
        await setDoc(purchaseDocRef, payload);
        sentToCloud = true;
        console.log(`☁️ Compra ${payload.id} sincronizada na nuvem para a casa "${cleanHouse}".`);
      } catch (cloudErr) {
        console.warn('Erro ao enviar compra para o Firestore, enfileirando localmente:', cloudErr.message);
      }
    }

    // Se não enviou para a nuvem, salva na fila local para sync futuro
    if (!sentToCloud) {
      this.enqueueForSync({ houseCode: cleanHouse, payload });
    }

    return { payload, sentToCloud };
  }

  /**
   * Adiciona uma compra à fila de sincronização offline
   */
  enqueueForSync(item) {
    try {
      const queue = JSON.parse(localStorage.getItem('carrinho_certo_sync_queue') || '[]');
      // Evita duplicatas na fila
      const existingIdx = queue.findIndex(q => q.payload?.id === item.payload?.id);
      if (existingIdx !== -1) {
        queue[existingIdx] = item;
      } else {
        queue.push(item);
      }
      localStorage.setItem('carrinho_certo_sync_queue', JSON.stringify(queue));
      console.log(`📦 Compra salva na fila offline (${queue.length} pendentes).`);
    } catch (e) {
      console.error('Falha ao salvar na fila de sync:', e);
    }
  }

  /**
   * Descarrega e envia todas as compras pendentes da fila para o Firestore
   */
  async flushSyncQueue() {
    if (this.isSyncingQueue || !navigator.onLine) return;
    if (!(await this.init())) return;

    try {
      this.isSyncingQueue = true;
      const rawQueue = localStorage.getItem('carrinho_certo_sync_queue');
      if (!rawQueue) {
        this.isSyncingQueue = false;
        return;
      }

      const queue = JSON.parse(rawQueue);
      if (!Array.isArray(queue) || queue.length === 0) {
        this.isSyncingQueue = false;
        return;
      }

      console.log(`🔄 Sincronizando ${queue.length} compras pendentes com a nuvem...`);
      const { doc, setDoc } = this.firebaseModules;
      const remaining = [];

      for (const item of queue) {
        try {
          const docRef = doc(this.db, 'casas', item.houseCode, 'compras', item.payload.id);
          await setDoc(docRef, item.payload);
          console.log(`✅ Compra ${item.payload.id} enviada com sucesso da fila.`);
        } catch (syncErr) {
          console.warn(`Falha ao sincronizar item ${item.payload.id}, mantendo na fila:`, syncErr);
          remaining.push(item);
        }
      }

      localStorage.setItem('carrinho_certo_sync_queue', JSON.stringify(remaining));
      if (remaining.length === 0) {
        console.log('🎉 Todas as compras pendentes foram sincronizadas com a nuvem da casa!');
      }
    } catch (err) {
      console.error('Erro ao processar fila de sync:', err);
    } finally {
      this.isSyncingQueue = false;
    }
  }

  /**
   * Escuta em tempo real todas as compras da casa via onSnapshot
   * Se offline ou sem chaves, aciona o callback com o histórico local.
   */
  async listenToHouse(houseCode, onUpdate) {
    // Cancela listener anterior se houver
    if (this.currentUnsubscribe) {
      this.currentUnsubscribe();
      this.currentUnsubscribe = null;
    }

    const cleanHouse = this.normalizeHouseCode(houseCode);
    this.currentHouseCode = cleanHouse;

    const initialized = await this.init();
    if (!initialized || !this.db) {
      return () => {};
    }

    try {
      const { collection, onSnapshot, query, orderBy } = this.firebaseModules;
      const comprasRef = collection(this.db, 'casas', cleanHouse, 'compras');
      const q = query(comprasRef, orderBy('dataISO', 'desc'));

      this.currentUnsubscribe = onSnapshot(q, (snapshot) => {
        const cloudPurchases = [];
        snapshot.forEach(docSnap => {
          cloudPurchases.push({ id: docSnap.id, ...docSnap.data() });
        });
        console.log(`📡 [Modo Família] Recebidas ${cloudPurchases.length} compras da casa "${cleanHouse}" via nuvem.`);
        onUpdate(cloudPurchases, true);
      }, (error) => {
        console.warn('Aviso no listener do Firestore (funcionando offline):', error.message);
      });

      return this.currentUnsubscribe;
    } catch (err) {
      console.warn('Erro ao configurar listener do Firestore:', err.message);
      return () => {};
    }
  }

  /**
   * Retorna contagem de compras pendentes na fila
   */
  getPendingCount() {
    try {
      const queue = JSON.parse(localStorage.getItem('carrinho_certo_sync_queue') || '[]');
      return queue.length;
    } catch (e) {
      return 0;
    }
  }
}

export const FamilySync = new FamilySyncService();
