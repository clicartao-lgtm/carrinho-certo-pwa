// js/app.js - Controlador Principal do Carrinho Certo PWA
import { Storage } from './storage.js';
import { Scanner } from './scanner.js';
import { Matcher } from './matcher.js';
import { FamilySync } from './family-sync.js';
import { isFirebaseConfigured } from './firebase-config.js';

class CarrinhoCertoApp {
  constructor() {
    this.pendingItems = [];
    this.cartItems = [];
    this.activeItemForPrice = null; // Item sendo precificado no modal (quando vindo da lista)
    this.selectedPendingMatch = null; // Item da lista vinculado no motor de 3 níveis
    this.isEditingCartItem = false; // Indica se está editando item já no carrinho
    this.priceRawDigits = '';
    this.isRecordingVoice = false;
    this.recognition = null;
    this.selectedHistoryMonth = null;
    this.familySyncUnsubscribe = null;

    this.initElements();
    this.initVoiceRecognition();
    this.initEventListeners();
    this.initFamilySync();
    this.loadState();
    this.registerServiceWorker();
  }

  initElements() {
    // Topo e Subtotais
    this.elLiveSubtotal = document.getElementById('live-subtotal');
    this.elMonthlySpent = document.getElementById('monthly-spent');
    this.elPendingCount = document.getElementById('pending-count');
    this.elCartCount = document.getElementById('cart-count');
    this.elCartSubtotalInline = document.getElementById('cart-subtotal-inline');
    this.elBtnFamilyBadge = document.getElementById('btn-family-badge');
    this.elFamilyBadgeText = document.getElementById('family-badge-text');
    this.elSummaryMonthTitle = document.getElementById('summary-month-title');
    this.elSummaryUserShare = document.getElementById('summary-user-share');

    // Listas
    this.elPendingList = document.getElementById('pending-list');
    this.elCartList = document.getElementById('cart-list');

    // Entrada
    this.elItemInput = document.getElementById('item-input');
    this.elBtnVoice = document.getElementById('btn-voice-input');
    this.elBtnAdd = document.getElementById('btn-add-item');
    this.elBtnQuickRandom = document.getElementById('btn-quick-add-random');
    this.elBtnDemoList = document.getElementById('btn-demo-list');

    // Botão Principal de Câmera Direta no Rodapé
    this.elBtnOpenCameraDirect = document.getElementById('btn-open-camera-direct');

    // Modais
    this.elModalPrice = document.getElementById('modal-price');
    this.elModalPriceClose = document.getElementById('modal-price-close');
    this.elModalItemName = document.getElementById('modal-item-name');
    this.elModalProductNameInput = document.getElementById('modal-product-name-input');
    this.elMatchingStatusContainer = document.getElementById('matching-status-container');
    this.elRawPriceInput = document.getElementById('raw-price-input');
    this.elItemQtyInput = document.getElementById('item-qty-input');
    this.elModalItemTotalPreview = document.getElementById('modal-item-total-preview');
    this.elBtnQtyMinus = document.getElementById('btn-qty-minus');
    this.elBtnQtyPlus = document.getElementById('btn-qty-plus');
    this.elBtnQtyKg = document.getElementById('btn-qty-kg');
    this.elBtnConfirmPrice = document.getElementById('btn-confirm-price');
    this.elBtnConfirmAndScanNext = document.getElementById('btn-confirm-and-scan-next');

    // Abas e Corpo/Rodapé do Modal de Preço
    this.elModalPriceBody = document.getElementById('modal-price-body');
    this.elTabNumpad = document.getElementById('tab-numpad');
    this.elTabCamera = document.getElementById('tab-camera');
    this.elPanelNumpad = document.getElementById('panel-numpad');
    this.elPanelCamera = document.getElementById('panel-camera');
    this.elFooterNumpad = document.getElementById('footer-numpad');
    this.elFooterCamera = document.getElementById('footer-camera');

    // Câmera OCR
    this.elCameraVideo = document.getElementById('camera-video');
    this.elCameraCanvas = document.getElementById('camera-canvas');
    this.elOcrStatus = document.getElementById('ocr-status');
    this.elAimReticle = document.querySelector('.aim-reticle');
    this.elBtnCaptureOcr = document.getElementById('btn-capture-ocr');
    this.elBtnCancelCamera = document.getElementById('btn-cancel-camera');

    // Modal Caixa
    this.elModalCheckout = document.getElementById('modal-checkout');
    this.elModalCheckoutClose = document.getElementById('modal-checkout-close');
    this.elBtnCheckCashier = document.getElementById('btn-check-cashier');
    this.elBtnFinishShopping = document.getElementById('btn-finish-shopping');
    this.elCashierShelfTotal = document.getElementById('cashier-shelf-total');
    this.elCashierInputTotal = document.getElementById('cashier-input-total');
    this.elDivergenceBanner = document.getElementById('divergence-banner');
    this.elDivergenceIcon = document.getElementById('divergence-icon');
    this.elDivergenceText = document.getElementById('divergence-text');
    this.elDivergenceTip = document.getElementById('divergence-tip');
    this.elCashierAuditList = document.getElementById('cashier-audit-list');
    this.elMarketInputName = document.getElementById('market-input-name');
    this.elCheckoutMemberName = document.getElementById('checkout-member-name');
    this.elCheckoutHouseTag = document.getElementById('checkout-house-tag');
    this.elPendingTransferCount = document.getElementById('pending-transfer-count');
    this.elBtnCloseCheckout = document.getElementById('btn-close-checkout-modal');
    this.elBtnConfirmFinish = document.getElementById('btn-confirm-and-finish');

    // Modal Histórico
    this.elModalHistory = document.getElementById('modal-history');
    this.elModalHistoryClose = document.getElementById('modal-history-close');
    this.elBtnHistoryToggle = document.getElementById('btn-history-toggle');
    this.elHistoryContainer = document.getElementById('history-items-container');
    this.elHistoryHouseSubtitle = document.getElementById('history-house-subtitle');
    this.elHistoryMonthSelect = document.getElementById('history-month-select');
    this.elHistoryMonthTotal = document.getElementById('history-month-total');
    this.elHistoryMonthCount = document.getElementById('history-month-count');
    this.elHistorySyncIndicator = document.getElementById('history-sync-indicator');
    this.elFamilyBreakdownList = document.getElementById('family-breakdown-list');

    // Modal Modo Família
    this.elModalFamily = document.getElementById('modal-family');
    this.elModalFamilyClose = document.getElementById('modal-family-close');
    this.elProfileMemberName = document.getElementById('profile-member-name');
    this.elProfileHouseCode = document.getElementById('profile-house-code');
    this.elBtnGenerateHouseCode = document.getElementById('btn-generate-house-code');
    this.elBtnCopyHouseCode = document.getElementById('btn-copy-house-code');
    this.elBtnSaveFamilyProfile = document.getElementById('btn-save-family-profile');
    this.elCloudStatusBadge = document.getElementById('cloud-status-badge');
    this.elCloudStatusText = document.getElementById('cloud-status-text');

    // Toast de Notificação
    this.elToast = document.getElementById('toast');

    // Scanner
    Scanner.init({
      video: this.elCameraVideo,
      canvas: this.elCameraCanvas,
      status: this.elOcrStatus
    });
  }

  initVoiceRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.lang = 'pt-BR';
      this.recognition.continuous = false;
      this.recognition.interimResults = false;

      this.recognition.onstart = () => {
        this.isRecordingVoice = true;
        this.elBtnVoice.classList.add('recording');
      };

      this.recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          this.parseAndAddItems(transcript);
        }
      };

      this.recognition.onerror = (e) => {
        console.warn('Erro reconhecimento de voz:', e);
        this.stopVoiceRecognition();
      };

      this.recognition.onend = () => {
        this.stopVoiceRecognition();
      };
    } else {
      this.elBtnVoice.title = 'Ditado por voz não suportado neste navegador';
      this.elBtnVoice.style.opacity = '0.5';
    }
  }

  toggleVoiceRecognition() {
    if (!this.recognition) {
      alert('Ditado por voz não disponível neste navegador. Digite no campo de texto.');
      return;
    }
    if (this.isRecordingVoice) {
      this.recognition.stop();
    } else {
      try {
        this.recognition.start();
      } catch (err) {
        console.warn(err);
      }
    }
  }

  stopVoiceRecognition() {
    this.isRecordingVoice = false;
    this.elBtnVoice.classList.remove('recording');
  }

  initEventListeners() {
    // Adicionar Itens
    this.elBtnAdd.addEventListener('click', () => {
      const val = this.elItemInput.value.trim();
      if (val) {
        this.parseAndAddItems(val);
        this.elItemInput.value = '';
      }
    });

    this.elItemInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = this.elItemInput.value.trim();
        if (val) {
          this.parseAndAddItems(val);
          this.elItemInput.value = '';
        }
      }
    });

    this.elBtnVoice.addEventListener('click', () => this.toggleVoiceRecognition());
    this.elBtnQuickRandom.addEventListener('click', () => this.addRandomItem());
    if (this.elBtnDemoList) {
      this.elBtnDemoList.addEventListener('click', () => {
        this.parseAndAddItems('2 leite condensado, tomate, alface, salame');
      });
    }

    // Numpad Virtual
    document.querySelectorAll('.num-key').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.val;
        this.handleNumpadInput(val);
      });
    });

    // Campo de Preço digitado diretamente
    this.elRawPriceInput.addEventListener('input', (e) => {
      this.priceRawDigits = e.target.value.replace(/\D/g, '');
      this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
      this.updateItemTotalPreview();
    });

    this.elRawPriceInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.confirmItemPrice();
      } else if (e.key === 'Escape') {
        this.closePriceModal();
      }
    });

    this.elItemQtyInput.addEventListener('input', () => {
      this.updateItemTotalPreview();
    });

    // Quantidade no Modal
    this.elBtnQtyMinus.addEventListener('click', () => {
      let q = parseFloat(this.elItemQtyInput.value) || 1;
      if (q > 1) {
        this.elItemQtyInput.value = Math.max(1, q - 1);
      } else if (q > 0.1) {
        this.elItemQtyInput.value = Math.max(0.1, (q - 0.1).toFixed(2));
      }
      this.updateItemTotalPreview();
    });

    this.elBtnQtyPlus.addEventListener('click', () => {
      let q = parseFloat(this.elItemQtyInput.value) || 1;
      this.elItemQtyInput.value = q + 1;
      this.updateItemTotalPreview();
    });

    this.elBtnQtyKg.addEventListener('click', () => {
      const peso = prompt('Informe o peso em kg (ex: 0.750):', '0.500');
      if (peso) {
        const parsed = parseFloat(peso.replace(',', '.'));
        if (!isNaN(parsed) && parsed > 0) {
          this.elItemQtyInput.value = parsed;
          this.updateItemTotalPreview();
        }
      }
    });

    // Botão Principal de Câmera Direta no Rodapé
    if (this.elBtnOpenCameraDirect) {
      this.elBtnOpenCameraDirect.addEventListener('click', () => this.openDirectCamera());
    }

    // Ações do Modal de Preço
    this.elBtnConfirmPrice.addEventListener('click', () => this.confirmItemPrice());
    if (this.elBtnConfirmAndScanNext) {
      this.elBtnConfirmAndScanNext.addEventListener('click', () => this.confirmAndScanNext());
    }
    this.elModalPriceClose.addEventListener('click', () => this.closePriceModal());

    // Troca de Abas no Modal de Preço
    this.elTabNumpad.addEventListener('click', () => this.switchPriceTab('numpad'));
    this.elTabCamera.addEventListener('click', () => this.switchPriceTab('camera'));

    // Controles da Câmera OCR
    this.elBtnCaptureOcr.addEventListener('click', () => this.handleCaptureOcr());
    this.elBtnCancelCamera.addEventListener('click', () => this.switchPriceTab('numpad'));

    // Modal Caixa
    this.elBtnCheckCashier.addEventListener('click', () => this.openCashierModal());
    this.elModalCheckoutClose.addEventListener('click', () => this.closeCashierModal());
    this.elBtnCloseCheckout.addEventListener('click', () => this.closeCashierModal());
    this.elBtnConfirmFinish.addEventListener('click', () => this.finishShoppingAndClose());
    this.elBtnFinishShopping.addEventListener('click', () => this.openCashierModal());

    this.elCashierInputTotal.addEventListener('input', (e) => {
      const digits = e.target.value.replace(/\D/g, '');
      e.target.value = Scanner.formatCentsToBRL(digits);
      this.evaluateCashierDivergence();
    });

    // Histórico
    this.elBtnHistoryToggle.addEventListener('click', () => this.openHistoryModal());
    this.elModalHistoryClose.addEventListener('click', () => this.closeHistoryModal());
    if (this.elHistoryMonthSelect) {
      this.elHistoryMonthSelect.addEventListener('change', (e) => {
        this.selectedHistoryMonth = e.target.value;
        this.renderHistoryModal();
      });
    }

    // Modo Família & Perfil
    if (this.elBtnFamilyBadge) {
      this.elBtnFamilyBadge.addEventListener('click', () => this.openFamilyModal());
    }
    if (this.elModalFamilyClose) {
      this.elModalFamilyClose.addEventListener('click', () => this.closeFamilyModal());
    }
    if (this.elBtnGenerateHouseCode) {
      this.elBtnGenerateHouseCode.addEventListener('click', () => this.generateHouseCode());
    }
    if (this.elBtnCopyHouseCode) {
      this.elBtnCopyHouseCode.addEventListener('click', () => this.copyHouseCode());
    }
    if (this.elBtnSaveFamilyProfile) {
      this.elBtnSaveFamilyProfile.addEventListener('click', () => this.saveFamilyProfile());
    }
  }

  // Inicializa a sincronização em tempo real do Modo Família
  async initFamilySync() {
    const profile = Storage.getProfile();
    if (this.familySyncUnsubscribe) {
      this.familySyncUnsubscribe();
      this.familySyncUnsubscribe = null;
    }

    this.familySyncUnsubscribe = await FamilySync.listenToHouse(profile.houseCode, (cloudPurchases) => {
      Storage.mergeCloudHistory(cloudPurchases);
      this.render();
      if (this.elModalHistory && !this.elModalHistory.classList.contains('hidden')) {
        this.renderHistoryModal();
      }
    });
  }

  // Interpretação de texto/voz: listas separadas por vírgula / 'e', com quantidades
  parseAndAddItems(text) {
    if (!text) return;
    // Divide por vírgula ou pela palavra " e " (ex: "2 leite condensado e banana, alface")
    const segments = text.split(/,|\se\s/i).map(s => s.trim()).filter(Boolean);

    segments.forEach(seg => {
      let qty = 1;
      let name = seg;

      // Detecta formato "2x item" ou "2 item" ou "0.5kg item"
      const match = seg.match(/^(\d+(?:[.,]\d+)?)\s*(?:x\s*|kg\s*|g\s*|un\s*)?(.*)$/i);
      if (match && match[2].trim()) {
        const parsedQty = parseFloat(match[1].replace(',', '.'));
        if (!isNaN(parsedQty) && parsedQty > 0) {
          qty = parsedQty;
          name = match[2].trim();
        }
      }

      this.pendingItems.push({
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        name: name.charAt(0).toUpperCase() + name.slice(1),
        qty: qty,
        unit: seg.toLowerCase().includes('kg') ? 'kg' : 'un',
        lastPrice: null
      });
    });

    this.saveAndRender();
  }

  addRandomItem() {
    const name = prompt('Nome do item avulso:');
    if (name && name.trim()) {
      const newItem = {
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        name: name.trim(),
        qty: 1,
        unit: 'un',
        lastPrice: null
      };
      this.pendingItems.push(newItem);
      this.saveAndRender();
      // Abre direto o registro de preço para agilizar
      this.openPriceModal(newItem);
    }
  }

  handleNumpadInput(val) {
    if (val === 'C') {
      this.priceRawDigits = '';
    } else if (val === 'DEL') {
      this.priceRawDigits = this.priceRawDigits.slice(0, -1);
    } else {
      if (this.priceRawDigits.length < 7) {
        this.priceRawDigits += val;
      }
    }
    this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
    this.updateItemTotalPreview();
  }

  updateItemTotalPreview() {
    if (!this.elModalItemTotalPreview) return;
    const price = Scanner.parseBRLToFloat(this.elRawPriceInput.value);
    const qty = parseFloat(this.elItemQtyInput.value) || 1;
    const total = price * qty;
    const unitLabel = this.activeItemForPrice?.unit || 'un';
    this.elModalItemTotalPreview.innerHTML = `${qty} ${unitLabel} × R$ ${price.toFixed(2).replace('.', ',')} = <strong>R$ ${total.toFixed(2).replace('.', ',')}</strong>`;
  }

  openPriceModal(item, isCartEdit = false) {
    this.activeItemForPrice = item;
    this.isEditingCartItem = isCartEdit;
    this.selectedPendingMatch = isCartEdit ? null : item; // item da lista = já vinculado
    this.priceRawDigits = isCartEdit && item.price ? Math.round(item.price * 100).toString() : '';
    this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
    this.elItemQtyInput.value = item.qty || 1;
    this.elModalItemName.textContent = item.name;
    // Preenche o campo de nome editável com o nome do item da lista
    if (this.elModalProductNameInput) {
      this.elModalProductNameInput.placeholder = 'Ex: Queijo Mussarela Fatiado 200g...';
      this.elModalProductNameInput.value = item.name;
    }
    // Oculta o container de matching (não aplicável quando vindo da lista)
    if (this.elMatchingStatusContainer) this.elMatchingStatusContainer.classList.add('hidden');
    this.elBtnConfirmPrice.textContent = isCartEdit ? 'Atualizar Item' : '✓ Adicionar ao Carrinho';

    // Se tiver preço de referência anterior, mostra como dica
    if (isCartEdit) {
      document.getElementById('modal-item-subtitle').textContent = 'Editando item no carrinho';
    } else if (item.lastPrice) {
      document.getElementById('modal-item-subtitle').textContent = `Qtd padrão: 1x (Último preço: R$ ${item.lastPrice.toFixed(2).replace('.', ',')})`;
    } else {
      document.getElementById('modal-item-subtitle').textContent = 'Qtd padrão: 1x • Digite o preço da etiqueta';
    }

    this.updateItemTotalPreview();
    this.elModalPrice.classList.remove('hidden');
    this.switchPriceTab('numpad');

    // Foca no campo numérico em desktop para digitação imediata sem precisar clicar
    setTimeout(() => {
      if (window.innerWidth >= 768) {
        this.elRawPriceInput.focus();
      }
    }, 100);
  }

  closePriceModal() {
    Scanner.stopCamera();
    this.elModalPrice.classList.add('hidden');
    this.activeItemForPrice = null;
    this.isEditingCartItem = false;
  }

  switchPriceTab(tab) {
    if (tab === 'numpad') {
      this.elTabNumpad.classList.add('active');
      this.elTabCamera.classList.remove('active');
      this.elPanelNumpad.classList.add('active');
      this.elPanelCamera.classList.remove('active');
      if (this.elFooterNumpad) this.elFooterNumpad.classList.remove('hidden');
      if (this.elFooterCamera) this.elFooterCamera.classList.add('hidden');
      Scanner.stopCamera();
    } else {
      this.elTabCamera.classList.add('active');
      this.elTabNumpad.classList.remove('active');
      this.elPanelCamera.classList.add('active');
      this.elPanelNumpad.classList.remove('active');
      if (this.elFooterCamera) this.elFooterCamera.classList.remove('hidden');
      if (this.elFooterNumpad) this.elFooterNumpad.classList.add('hidden');
      Scanner.startCamera();
    }
    if (this.elModalPriceBody) {
      this.elModalPriceBody.scrollTop = 0;
    }
  }

  async handleCaptureOcr() {
    this.elOcrStatus.textContent = 'Lendo etiqueta em memória (2x)...';
    const canvas = Scanner.captureReticleFrame();
    if (canvas) {
      // Leitura simultânea em duas zonas (topo = descrição essencial, centro/base = preço principal)
      const extracted = await Scanner.extractLabelAndPriceFromCanvas(canvas);
      const { name, price, lowConfidenceName } = extracted || {};

      if (price && price > 0) {
        if (this.elAimReticle) this.elAimReticle.classList.add('detected');
        this.priceRawDigits = Math.round(price * 100).toString();
        this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
        this.updateItemTotalPreview();
      }

      if (name) {
        // Preenche o campo editável com a descrição condensada e roda o motor em 3 níveis
        if (this.elModalProductNameInput) {
          this.elModalProductNameInput.placeholder = 'Ex: Queijo Mussarela Fatiado 200g...';
          this.elModalProductNameInput.value = name;
        }
        this.runMatchingEngine(name);
        this.elOcrStatus.textContent = price && price > 0
          ? `Lido: "${name}" • R$ ${this.elRawPriceInput.value}`
          : `Produto lido: "${name}" • Digite o preço`;
      } else {
        // Se a descrição veio suja ou com baixa confiança, mantém limpo com placeholder (se não veio de item da lista)
        if (!this.activeItemForPrice && this.elModalProductNameInput) {
          this.elModalProductNameInput.value = '';
          this.elModalProductNameInput.placeholder = lowConfidenceName
            ? 'Leitura imprecisa — digite ou edite aqui...'
            : 'Digite o nome do produto...';
        }
        if (this.elMatchingStatusContainer && !this.activeItemForPrice) {
          this.elMatchingStatusContainer.classList.add('hidden');
          this.selectedPendingMatch = null;
        }
        if (price && price > 0) {
          this.elOcrStatus.textContent = `Preço lido: R$ ${this.elRawPriceInput.value}`;
        } else {
          this.elOcrStatus.textContent = 'Não foi possível ler nitidamente. Edite no teclado.';
          setTimeout(() => this.switchPriceTab('numpad'), 950);
          return;
        }
      }

      setTimeout(() => {
        if (this.elAimReticle) this.elAimReticle.classList.remove('detected');
        this.switchPriceTab('numpad');
      }, 450);
      return;
    }
    this.elOcrStatus.textContent = 'Não foi possível capturar. Digite no teclado.';
    setTimeout(() => {
      this.switchPriceTab('numpad');
    }, 950);
  }

  confirmItemPrice() {
    const price = Scanner.parseBRLToFloat(this.elRawPriceInput.value);
    if (price <= 0) {
      alert('Por favor, informe o preço do item.');
      return false;
    }

    const qty = parseFloat(this.elItemQtyInput.value) || 1;

    // Nome do produto: campo OCR/manual tem prioridade, depois o item ativo
    const productName = (this.elModalProductNameInput && this.elModalProductNameInput.value.trim())
      || (this.activeItemForPrice && this.activeItemForPrice.name)
      || 'Item Avulso';

    if (this.isEditingCartItem && this.activeItemForPrice) {
      // Atualiza item já no carrinho
      const idx = this.cartItems.findIndex(it => it.id === this.activeItemForPrice.id);
      if (idx !== -1) {
        this.cartItems[idx].price = price;
        this.cartItems[idx].qty = qty;
        this.cartItems[idx].name = productName;
      }
    } else {
      // Define qual item pendente remover: motor 3 níveis (Nível 1/2) ou item ativo da lista
      const matchedPending = this.selectedPendingMatch || this.activeItemForPrice;
      if (matchedPending) {
        this.pendingItems = this.pendingItems.filter(it => it.id !== matchedPending.id);
      }
      // ID e unidade do item vinculado (ou novo ID para item espontâneo)
      const newId = matchedPending
        ? matchedPending.id
        : ('item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4));
      const unit = matchedPending ? (matchedPending.unit || 'un') : 'un';

      this.cartItems.unshift({ id: newId, name: productName, price, qty, unit });
    }

    this.selectedPendingMatch = null;
    this.closePriceModal();
    this.saveAndRender();
    return true;
  }

  // Confirma o item atual e reabre a câmera imediatamente para o próximo escaneamento
  confirmAndScanNext() {
    if (this.confirmItemPrice()) {
      setTimeout(() => this.openDirectCamera(), 150);
    }
  }

  // Abre o modal direto na visão da Câmera com vídeo ativo (sem abrir no Teclado Rápido)
  openDirectCamera() {
    this.activeItemForPrice = null;
    this.selectedPendingMatch = null;
    this.isEditingCartItem = false;
    this.priceRawDigits = '';
    this.elRawPriceInput.value = '';
    this.elItemQtyInput.value = 1;
    if (this.elModalProductNameInput) {
      this.elModalProductNameInput.placeholder = 'Ex: Queijo Mussarela Fatiado 200g...';
      this.elModalProductNameInput.value = '';
    }
    if (this.elMatchingStatusContainer) this.elMatchingStatusContainer.classList.add('hidden');
    this.elModalItemName.textContent = 'Bipar Gôndola';
    document.getElementById('modal-item-subtitle').textContent = 'Enquadre a etiqueta na mira larga';
    if (this.elBtnConfirmPrice) this.elBtnConfirmPrice.textContent = '✓ Adicionar ao Carrinho';
    this.updateItemTotalPreview();
    this.elModalPrice.classList.remove('hidden');
    this.switchPriceTab('camera');
  }

  // Motor de Vinculação em 3 Níveis: busca correspondência do texto da etiqueta com os pendentes
  runMatchingEngine(labelName) {
    if (!this.elMatchingStatusContainer) return;
    const result = Matcher.match(labelName, this.pendingItems);
    this.elMatchingStatusContainer.innerHTML = '';

    if (result.level === 1) {
      // Nível 1: vinculação automática clara — mostra badge verde com opção de ignorar
      this.selectedPendingMatch = result.bestMatch;
      this.elMatchingStatusContainer.classList.remove('hidden');
      this.elMatchingStatusContainer.innerHTML = `
        <div class="match-auto-badge">
          ✅ Na lista: <strong>${result.bestMatch.name}</strong>
          <button class="match-ignore-btn" type="button">Ignorar</button>
        </div>`;
      this.elMatchingStatusContainer.querySelector('.match-ignore-btn').addEventListener('click', () => {
        this.selectedPendingMatch = null;
        this.elMatchingStatusContainer.classList.add('hidden');
      });

    } else if (result.level === 2) {
      // Nível 2: dúvida — mostra chips de candidatos para o usuário escolher
      this.selectedPendingMatch = null;
      this.elMatchingStatusContainer.classList.remove('hidden');
      const chips = result.candidates.map(c =>
        `<button class="match-candidate-chip" data-id="${c.id}" type="button">${c.name}</button>`
      ).join('');
      this.elMatchingStatusContainer.innerHTML = `
        <div class="match-candidates-row">
          <span class="match-label">Da lista?</span>
          ${chips}
          <button class="match-candidate-chip match-none-chip" type="button">Nenhum (avulso)</button>
        </div>`;
      this.elMatchingStatusContainer.querySelectorAll('.match-candidate-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.id;
          this.selectedPendingMatch = id
            ? (this.pendingItems.find(p => p.id === id) || null)
            : null;
          this.elMatchingStatusContainer.querySelectorAll('.match-candidate-chip')
            .forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });

    } else {
      // Nível 3: sem correspondência — item espontâneo, sem perguntar
      this.selectedPendingMatch = null;
      this.elMatchingStatusContainer.classList.add('hidden');
    }
  }

  // Mover item do carrinho de volta para os pendentes
  moveBackToPending(itemId) {
    const item = this.cartItems.find(it => it.id === itemId);
    if (!item) return;

    this.cartItems = this.cartItems.filter(it => it.id !== itemId);
    this.pendingItems.unshift({
      id: item.id,
      name: item.name,
      qty: item.qty || 1,
      unit: item.unit || 'un',
      lastPrice: item.price
    });

    this.saveAndRender();
  }

  deletePendingItem(itemId) {
    this.pendingItems = this.pendingItems.filter(it => it.id !== itemId);
    this.saveAndRender();
  }

  // Subtotal ao vivo
  getShelfSubtotal() {
    return this.cartItems.reduce((acc, it) => acc + (it.price * (it.qty || 1)), 0);
  }

  showToast(message, duration = 3000) {
    if (!this.elToast) return;
    this.elToast.textContent = message;
    this.elToast.classList.remove('hidden');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.elToast.classList.add('hidden');
    }, duration);
  }

  // Modal Conferir no Caixa
  openCashierModal() {
    if (this.cartItems.length === 0) {
      this.showToast('O carrinho está vazio. Adicione itens antes de conferir.');
      return;
    }

    const shelfTotal = this.getShelfSubtotal();
    this.elCashierShelfTotal.textContent = `R$ ${shelfTotal.toFixed(2).replace('.', ',')}`;
    
    // Se ainda não foi digitado um total de caixa específico, sugere o valor da prateleira
    if (!this.elCashierInputTotal.value || this.elCashierInputTotal.value === '0,00') {
      this.elCashierInputTotal.value = shelfTotal.toFixed(2).replace('.', ',');
    }

    const profile = Storage.getProfile();
    if (this.elCheckoutMemberName) {
      this.elCheckoutMemberName.value = profile.memberName || 'Eu';
    }
    if (this.elCheckoutHouseTag) {
      this.elCheckoutHouseTag.textContent = `🏠 ${profile.houseCode}`;
    }

    if (this.elPendingTransferCount) {
      this.elPendingTransferCount.textContent = this.pendingItems.length;
    }

    this.evaluateCashierDivergence();
    this.renderCashierAuditList();
    this.elModalCheckout.classList.remove('hidden');
  }

  closeCashierModal() {
    this.elModalCheckout.classList.add('hidden');
  }

  evaluateCashierDivergence() {
    const shelfTotal = this.getShelfSubtotal();
    const cashierVal = Scanner.parseBRLToFloat(this.elCashierInputTotal.value);
    const diff = Number((cashierVal - shelfTotal).toFixed(2));

    this.elDivergenceBanner.className = 'divergence-banner';

    if (Math.abs(diff) < 0.01) {
      this.elDivergenceBanner.classList.add('match');
      this.elDivergenceIcon.textContent = '✅';
      this.elDivergenceText.textContent = 'Valores conferem perfeitamente com a gôndola!';
      if (this.elDivergenceTip) this.elDivergenceTip.classList.add('hidden');
    } else if (diff > 0) {
      this.elDivergenceBanner.classList.add('above');
      this.elDivergenceIcon.textContent = '⚠️';
      const pct = shelfTotal > 0 ? ((diff / shelfTotal) * 100).toFixed(1) : '0';
      this.elDivergenceText.innerHTML = `Cobrança <strong>+R$ ${diff.toFixed(2).replace('.', ',')} (${pct}%)</strong> acima da gôndola!`;
      if (this.elDivergenceTip) this.elDivergenceTip.classList.remove('hidden');
    } else {
      this.elDivergenceBanner.classList.add('below');
      this.elDivergenceIcon.textContent = '🎉';
      this.elDivergenceText.textContent = `Cobrança -R$ ${Math.abs(diff).toFixed(2).replace('.', ',')} abaixo da gôndola (desconto/promoção).`;
      if (this.elDivergenceTip) this.elDivergenceTip.classList.add('hidden');
    }
  }

  renderCashierAuditList() {
    this.elCashierAuditList.innerHTML = '';
    this.cartItems.forEach(item => {
      const shelfItemTotal = (item.price * (item.qty || 1));
      const cashierItemPrice = item.cashierPrice !== undefined ? item.cashierPrice : item.price;
      const cashierItemTotal = (cashierItemPrice * (item.qty || 1));
      const itemDiff = Number((cashierItemTotal - shelfItemTotal).toFixed(2));
      const isDivergent = itemDiff > 0.01;

      const row = document.createElement('div');
      row.className = `audit-item ${isDivergent ? 'divergent' : ''}`;
      row.innerHTML = `
        <div class="audit-info">
          <span class="audit-title">${item.name} (${item.qty} ${item.unit})</span>
          <div class="audit-comparison">
            Gôndola: <span class="shelf-val">R$ ${shelfItemTotal.toFixed(2).replace('.', ',')}</span> 
            • Caixa: <span class="cashier-val-pill">R$ ${cashierItemTotal.toFixed(2).replace('.', ',')}</span>
          </div>
        </div>
        <div class="audit-status">
          ${isDivergent ? `<span class="badge-audit-divergence">+R$ ${itemDiff.toFixed(2).replace('.', ',')}</span>` : `<span class="badge-audit-ok">OK</span>`}
          <button class="btn-audit-remove" title="Devolver item para pendentes" type="button">Devolver ↩</button>
        </div>
      `;

      // Ao clicar na linha, permite auditar o valor que o caixa cobrou
      row.querySelector('.audit-info').addEventListener('click', () => {
        const inputPrompt = prompt(
          `Preço da Gôndola: R$ ${item.price.toFixed(2).replace('.', ',')}\n\nQuanto o leitor do caixa cobrou por "${item.name}"?`,
          cashierItemPrice.toFixed(2).replace('.', ',')
        );
        if (inputPrompt !== null) {
          const parsed = Scanner.parseBRLToFloat(inputPrompt);
          if (parsed > 0) {
            item.cashierPrice = parsed;
            // Recalcula a soma total do caixa caso haja itens auditados
            this.recalcCashierTotalFromAudit();
            this.renderCashierAuditList();
            this.evaluateCashierDivergence();
          }
        }
      });

      // Botão Devolver
      row.querySelector('.btn-audit-remove').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Devolver "${item.name}" para a lista de pendentes?`)) {
          this.moveBackToPending(item.id);
          this.openCashierModal();
          this.showToast(`"${item.name}" foi devolvido para os pendentes.`);
        }
      });

      this.elCashierAuditList.appendChild(row);
    });
  }

  // Atualiza o Total Cobrado no Caixa se itens forem alterados individualmente na auditoria
  recalcCashierTotalFromAudit() {
    let auditedTotal = 0;
    this.cartItems.forEach(it => {
      const p = it.cashierPrice !== undefined ? it.cashierPrice : it.price;
      auditedTotal += p * (it.qty || 1);
    });
    this.elCashierInputTotal.value = auditedTotal.toFixed(2).replace('.', ',');
  }

  finishShoppingAndClose() {
    const shelfTotal = this.getShelfSubtotal();
    const cashierVal = Scanner.parseBRLToFloat(this.elCashierInputTotal.value);
    const marketName = (this.elMarketInputName && this.elMarketInputName.value.trim()) || 'Supermercado';
    const profile = Storage.getProfile();
    const memberName = (this.elCheckoutMemberName && this.elCheckoutMemberName.value.trim()) || profile.memberName || 'Eu';
    const houseCode = profile.houseCode;

    const countLeftover = this.pendingItems.length;

    Storage.finishShopping({
      market: marketName,
      cashierTotal: cashierVal,
      shelfTotal: shelfTotal,
      items: this.cartItems,
      leftoverPending: this.pendingItems,
      memberName: memberName,
      houseCode: houseCode
    });

    if (this.elMarketInputName) this.elMarketInputName.value = '';
    this.elCashierInputTotal.value = '0,00';

    this.closeCashierModal();
    this.loadState();

    if (countLeftover > 0) {
      this.showToast(`Compra salva para a ${houseCode}! ${countLeftover} itens pendentes guardados para a próxima.`);
    } else {
      this.showToast(`Compra de ${memberName} finalizada e somada à ${houseCode}!`);
    }
  }

  // Modal Histórico da Casa
  openHistoryModal() {
    this.renderHistoryModal();
    this.elModalHistory.classList.remove('hidden');
  }

  renderHistoryModal() {
    const profile = Storage.getProfile();
    const availableMonths = Storage.getAvailableMonths();

    // Atualiza opções do select de meses
    if (this.elHistoryMonthSelect) {
      const currentVal = this.selectedHistoryMonth || availableMonths[0];
      this.elHistoryMonthSelect.innerHTML = availableMonths.map(m => {
        return `<option value="${m}" ${m === currentVal ? 'selected' : ''}>${Storage.formatMonthLabel(m)}</option>`;
      }).join('');
      this.selectedHistoryMonth = this.elHistoryMonthSelect.value || availableMonths[0];
    }

    const stats = Storage.getMonthlyHouseStats(this.selectedHistoryMonth);

    // Atualiza cabeçalho e destaques
    if (this.elHistoryHouseSubtitle) {
      this.elHistoryHouseSubtitle.textContent = `Casa: ${profile.houseCode} • ${stats.members.length} participante(s)`;
    }
    if (this.elHistoryMonthTotal) {
      this.elHistoryMonthTotal.textContent = `R$ ${stats.totalHouse.toFixed(2).replace('.', ',')}`;
    }
    if (this.elHistoryMonthCount) {
      this.elHistoryMonthCount.textContent = `${stats.purchasesCount} compra${stats.purchasesCount === 1 ? '' : 's'}`;
    }
    if (this.elHistorySyncIndicator) {
      if (isFirebaseConfigured() && navigator.onLine) {
        this.elHistorySyncIndicator.textContent = '🟢 Nuvem Ativa';
        this.elHistorySyncIndicator.className = 'sync-status-pill online';
      } else {
        const pending = FamilySync.getPendingCount();
        this.elHistorySyncIndicator.textContent = pending > 0 ? `🟡 ${pending} pendente(s)` : '🟡 Offline Seguro';
        this.elHistorySyncIndicator.className = 'sync-status-pill offline';
      }
    }

    // Renderiza divisão por membro
    if (this.elFamilyBreakdownList) {
      this.elFamilyBreakdownList.innerHTML = '';
      if (stats.members.length === 0) {
        this.elFamilyBreakdownList.innerHTML = '<div class="empty-state-sm">Nenhum gasto registrado neste mês ainda.</div>';
      } else {
        stats.members.forEach(m => {
          const isUser = m.name.toLowerCase() === profile.memberName.toLowerCase();
          const card = document.createElement('div');
          card.className = `family-member-card ${isUser ? 'current-user' : ''}`;
          card.innerHTML = `
            <div class="fmc-top">
              <div class="fmc-identity">
                <span class="fmc-avatar">👤</span>
                <strong>${m.name}</strong>
                ${isUser ? '<span class="you-tag">(Você)</span>' : ''}
              </div>
              <div class="fmc-val-group">
                <span class="fmc-amount">R$ ${m.total.toFixed(2).replace('.', ',')}</span>
                <span class="fmc-pct">${m.percentage}%</span>
              </div>
            </div>
            <div class="fmc-bar-track">
              <div class="fmc-bar-fill" style="width: ${Math.min(100, Math.max(4, m.percentage))}%;"></div>
            </div>
            <div class="fmc-footer">
              <span>${m.count} compra${m.count === 1 ? '' : 's'} no mês</span>
            </div>
          `;
          this.elFamilyBreakdownList.appendChild(card);
        });
      }
    }

    // Renderiza Linha do Tempo Unificada
    this.elHistoryContainer.innerHTML = '';
    if (!stats.purchases || stats.purchases.length === 0) {
      this.elHistoryContainer.innerHTML = '<div class="empty-state">Nenhuma compra registrada para este mês.</div>';
    } else {
      stats.purchases.forEach(p => {
        const dateObj = new Date(p.dataISO || p.date);
        const dateStr = !isNaN(dateObj) ? dateObj.toLocaleDateString('pt-BR', {
          day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        }) : 'Data recente';
        const marketLabel = p.market || 'Supermercado';
        const memberName = p.membroNome || 'Familiar';
        const isMe = memberName.toLowerCase() === profile.memberName.toLowerCase();
        const card = document.createElement('div');
        card.className = 'history-card';

        const itemsList = p.itens || p.items || [];
        const itemsHtml = itemsList.map(it => `
          <div class="history-item-row">
            <span>${it.name} <small>(${it.qty} ${it.unit || 'un'})</small></span>
            <span>R$ ${(it.subtotal || (it.price * it.qty)).toFixed(2).replace('.', ',')}</span>
          </div>
        `).join('');

        const paid = p.paidTotal !== undefined ? p.paidTotal : (p.totalCaixa !== undefined ? p.totalCaixa : p.shelfTotal || 0);
        const diff = p.difference !== undefined ? p.difference : 0;

        card.innerHTML = `
          <div class="history-card-header">
            <div>
              <div class="history-badge-row">
                <span class="history-member-badge ${isMe ? 'is-me' : ''}">👤 ${memberName}</span>
                <span class="history-market-badge">${marketLabel}</span>
              </div>
              <span class="history-date">📅 ${dateStr}</span>
            </div>
            <div class="history-card-right">
              <span class="history-total">R$ ${paid.toFixed(2).replace('.', ',')}</span>
              <button class="btn-history-del" title="Excluir este registro" data-id="${p.id}">&times;</button>
            </div>
          </div>
          <div class="history-details">
            <details class="history-accordion">
              <summary>${itemsList.length} itens registrados (toque para ver)</summary>
              <div class="history-items-breakdown">
                ${itemsHtml}
              </div>
            </details>
            ${diff > 0 ? `<div class="history-diff-alert">⚠️ Pagou +R$ ${diff.toFixed(2).replace('.', ',')} acima da gôndola</div>` : ''}
            ${diff < 0 ? `<div class="history-diff-bonus">🎉 Economizou R$ ${Math.abs(diff).toFixed(2).replace('.', ',')} em promoções</div>` : ''}
          </div>
          <button class="btn-repeat-shopping" data-id="${p.id}">
            🔄 Repetir Itens Desta Compra (${itemsList.length} itens)
          </button>
        `;

        // Botão Repetir Compra
        card.querySelector('.btn-repeat-shopping').addEventListener('click', () => {
          if (confirm(`Deseja carregar os ${itemsList.length} itens desta compra como pendentes para uma nova visita?`)) {
            Storage.repeatPurchase(p.id);
            this.loadState();
            this.closeHistoryModal();
            this.showToast(`${itemsList.length} itens carregados na lista de pendentes!`);
          }
        });

        // Botão Excluir Compra
        card.querySelector('.btn-history-del').addEventListener('click', (e) => {
          e.stopPropagation();
          if (confirm('Deseja realmente excluir este registro do histórico local?')) {
            Storage.deletePurchase(p.id);
            this.renderHistoryModal();
            this.loadState();
            this.showToast('Registro de compra excluído.');
          }
        });

        this.elHistoryContainer.appendChild(card);
      });
    }
  }

  closeHistoryModal() {
    this.elModalHistory.classList.add('hidden');
  }

  // --- MÉTODOS DO MODAL MODO FAMÍLIA ---
  openFamilyModal() {
    const profile = Storage.getProfile();
    if (this.elProfileMemberName) this.elProfileMemberName.value = profile.memberName;
    if (this.elProfileHouseCode) this.elProfileHouseCode.value = profile.houseCode;

    if (this.elCloudStatusBadge && this.elCloudStatusText) {
      if (isFirebaseConfigured()) {
        this.elCloudStatusBadge.textContent = '🟢 Nuvem Firebase Ativa';
        this.elCloudStatusBadge.className = 'cloud-status-badge online';
        this.elCloudStatusText.textContent = 'Sincronização em tempo real habilitada entre os celulares da família.';
      } else {
        const pending = FamilySync.getPendingCount();
        this.elCloudStatusBadge.textContent = '🟡 Modo Local Seguro (Offline)';
        this.elCloudStatusBadge.className = 'cloud-status-badge offline';
        this.elCloudStatusText.textContent = pending > 0 
          ? `${pending} compra(s) salvas localmente prontas para envio assim que o Firebase for configurado.`
          : 'Compras salvas localmente. Para somar em tempo real entre celulares, insira as chaves gratuitas em js/firebase-config.js.';
      }
    }

    if (this.elModalFamily) this.elModalFamily.classList.remove('hidden');
  }

  closeFamilyModal() {
    if (this.elModalFamily) this.elModalFamily.classList.add('hidden');
  }

  generateHouseCode() {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const newCode = `CASA-${rand}`;
    if (this.elProfileHouseCode) this.elProfileHouseCode.value = newCode;
    this.showToast(`Novo código gerado: ${newCode}`);
  }

  async copyHouseCode() {
    const code = this.elProfileHouseCode ? this.elProfileHouseCode.value.trim() : '';
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      this.showToast(`Código ${code} copiado! Envie no WhatsApp da família.`);
    } catch (e) {
      prompt('Copie o código da casa:', code);
    }
  }

  saveFamilyProfile() {
    const name = this.elProfileMemberName ? this.elProfileMemberName.value.trim() : '';
    const code = this.elProfileHouseCode ? this.elProfileHouseCode.value.trim() : '';

    if (!name) {
      alert('Por favor, informe seu nome ou como você é conhecido na casa.');
      return;
    }
    if (!code) {
      alert('Por favor, informe ou gere um código para a casa.');
      return;
    }

    const saved = Storage.saveProfile({ memberName: name, houseCode: code });
    this.closeFamilyModal();
    this.initFamilySync();
    this.render();
    this.showToast(`Perfil atualizado: ${saved.memberName} na ${saved.houseCode}`);
  }

  saveAndRender() {
    Storage.savePendingItems(this.pendingItems);
    Storage.saveCartItems(this.cartItems);
    this.render();
  }

  loadState() {
    this.pendingItems = Storage.getPendingItems();
    this.cartItems = Storage.getCartItems();
    this.render();
  }

  render() {
    // Perfil e Modo Família
    const profile = Storage.getProfile();
    if (this.elFamilyBadgeText) {
      this.elFamilyBadgeText.textContent = `${profile.houseCode} (${profile.memberName})`;
    }

    // Subtotais da compra atual
    const shelfSubtotal = this.getShelfSubtotal();
    const formattedSub = `R$ ${shelfSubtotal.toFixed(2).replace('.', ',')}`;
    this.elLiveSubtotal.textContent = formattedSub;
    this.elCartSubtotalInline.textContent = formattedSub;

    // Resumo mensal consolidado da casa
    const stats = Storage.getMonthlyHouseStats();
    if (this.elMonthlySpent) {
      this.elMonthlySpent.textContent = `R$ ${stats.totalHouse.toFixed(2).replace('.', ',')}`;
    }
    if (this.elSummaryUserShare) {
      this.elSummaryUserShare.textContent = `Você: R$ ${stats.totalUser.toFixed(2).replace('.', ',')}`;
    }
    if (this.elSummaryMonthTitle) {
      this.elSummaryMonthTitle.textContent = `Gasto da Casa (${stats.mesLabel})`;
    }

    this.elPendingCount.textContent = this.pendingItems.length;
    this.elCartCount.textContent = this.cartItems.length;

    // Renderizar Pendentes
    this.elPendingList.innerHTML = '';
    if (this.pendingItems.length === 0) {
      this.elPendingList.innerHTML = '<div class="empty-state">Tudo pego! Nenhum item pendente.</div>';
    } else {
      this.pendingItems.forEach(item => {
        const el = document.createElement('div');
        el.className = 'item-card';
        el.innerHTML = `
          <div class="item-left">
            <div class="item-check-circle" title="Registrar Preço e Pegar"></div>
            <div class="item-details">
              <span class="item-name">${item.name}</span>
              <span class="item-meta">${item.qty} ${item.unit || 'un'}${item.lastPrice ? ` • Ref: R$ ${item.lastPrice.toFixed(2).replace('.', ',')}` : ''}</span>
            </div>
          </div>
          <div class="item-right">
            <button class="btn-item-action btn-del" title="Excluir da lista">✕</button>
          </div>
        `;

        // Tocar no círculo ou card abre registro de preço
        el.querySelector('.item-left').addEventListener('click', () => {
          this.openPriceModal(item);
        });

        el.querySelector('.btn-del').addEventListener('click', (e) => {
          e.stopPropagation();
          this.deletePendingItem(item.id);
        });

        this.elPendingList.appendChild(el);
      });
    }

    // Renderizar No Carrinho
    this.elCartList.innerHTML = '';
    if (this.cartItems.length === 0) {
      this.elCartList.innerHTML = '<div class="empty-state">Carrinho vazio. Toque nos itens pendentes para registrar o preço.</div>';
    } else {
      this.cartItems.forEach(item => {
        const itemSubtotal = (item.price * (item.qty || 1)).toFixed(2).replace('.', ',');
        const el = document.createElement('div');
        el.className = 'item-card done';
        el.innerHTML = `
          <div class="item-left">
            <div class="item-check-circle" title="Devolver para pendentes">✓</div>
            <div class="item-details">
              <span class="item-name">${item.name}</span>
              <span class="item-meta">${item.qty} ${item.unit || 'un'} × R$ ${item.price.toFixed(2).replace('.', ',')}</span>
            </div>
          </div>
          <div class="item-right">
            <span class="item-price-tag">R$ ${itemSubtotal}</span>
            <button class="btn-item-action btn-return" title="Voltar para pendentes">↩</button>
          </div>
        `;

        el.querySelector('.item-check-circle').addEventListener('click', (e) => {
          e.stopPropagation();
          this.moveBackToPending(item.id);
        });

        el.querySelector('.item-details').addEventListener('click', () => {
          this.openPriceModal(item, true);
        });

        el.querySelector('.item-price-tag').addEventListener('click', () => {
          this.openPriceModal(item, true);
        });

        el.querySelector('.btn-return').addEventListener('click', (e) => {
          e.stopPropagation();
          this.moveBackToPending(item.id);
        });

        this.elCartList.appendChild(el);
      });
    }
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js')
          .then(reg => console.log('Service Worker registrado:', reg.scope))
          .catch(err => console.log('Falha ao registrar Service Worker:', err));
      });
    }
  }
}

// Inicializa a aplicação
document.addEventListener('DOMContentLoaded', () => {
  window.app = new CarrinhoCertoApp();
});
