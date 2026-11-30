// js/app.js - Controlador Principal do Carrinho Certo PWA
import { Storage } from './storage.js';
import { Scanner } from './scanner.js';

class CarrinhoCertoApp {
  constructor() {
    this.pendingItems = [];
    this.cartItems = [];
    this.activeItemForPrice = null; // Item sendo precificado no modal
    this.isEditingCartItem = false; // Indica se está editando item já no carrinho
    this.priceRawDigits = '';
    this.isRecordingVoice = false;
    this.recognition = null;

    this.initElements();
    this.initVoiceRecognition();
    this.initEventListeners();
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

    // Listas
    this.elPendingList = document.getElementById('pending-list');
    this.elCartList = document.getElementById('cart-list');

    // Entrada
    this.elItemInput = document.getElementById('item-input');
    this.elBtnVoice = document.getElementById('btn-voice-input');
    this.elBtnAdd = document.getElementById('btn-add-item');
    this.elBtnQuickRandom = document.getElementById('btn-quick-add-random');
    this.elBtnDemoList = document.getElementById('btn-demo-list');

    // Modais
    this.elModalPrice = document.getElementById('modal-price');
    this.elModalPriceClose = document.getElementById('modal-price-close');
    this.elModalItemName = document.getElementById('modal-item-name');
    this.elRawPriceInput = document.getElementById('raw-price-input');
    this.elItemQtyInput = document.getElementById('item-qty-input');
    this.elModalItemTotalPreview = document.getElementById('modal-item-total-preview');
    this.elBtnQtyMinus = document.getElementById('btn-qty-minus');
    this.elBtnQtyPlus = document.getElementById('btn-qty-plus');
    this.elBtnQtyKg = document.getElementById('btn-qty-kg');
    this.elBtnConfirmPrice = document.getElementById('btn-confirm-price');
    this.elBtnSubstitute = document.getElementById('btn-substitute-item');

    // Abas de Preço
    this.elTabNumpad = document.getElementById('tab-numpad');
    this.elTabCamera = document.getElementById('tab-camera');
    this.elPanelNumpad = document.getElementById('panel-numpad');
    this.elPanelCamera = document.getElementById('panel-camera');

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
    this.elPendingTransferCount = document.getElementById('pending-transfer-count');
    this.elBtnCloseCheckout = document.getElementById('btn-close-checkout-modal');
    this.elBtnConfirmFinish = document.getElementById('btn-confirm-and-finish');

    // Modal Histórico
    this.elModalHistory = document.getElementById('modal-history');
    this.elModalHistoryClose = document.getElementById('modal-history-close');
    this.elBtnHistoryToggle = document.getElementById('btn-history-toggle');
    this.elHistoryContainer = document.getElementById('history-items-container');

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

    // Ações do Modal de Preço
    this.elBtnConfirmPrice.addEventListener('click', () => this.confirmItemPrice());
    this.elBtnSubstitute.addEventListener('click', () => this.promptSubstituteItem());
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
    this.priceRawDigits = isCartEdit && item.price ? Math.round(item.price * 100).toString() : '';
    this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
    this.elItemQtyInput.value = item.qty || 1;
    this.elModalItemName.textContent = item.name;
    this.elBtnConfirmPrice.textContent = isCartEdit ? 'Atualizar Item' : 'Adicionar ao Carrinho';

    // Se tiver preço de referência anterior, mostra como dica
    if (isCartEdit) {
      document.getElementById('modal-item-subtitle').textContent = 'Editando item no carrinho';
    } else if (item.lastPrice) {
      document.getElementById('modal-item-subtitle').textContent = `Qtd padrão: 1x (Último preço: R$ ${item.lastPrice.toFixed(2).replace('.', ',')})`;
    } else {
      document.getElementById('modal-item-subtitle').textContent = 'Qtd padrão: 1x • Digite o preço da etiqueta';
    }

    this.updateItemTotalPreview();
    this.switchPriceTab('numpad');
    this.elModalPrice.classList.remove('hidden');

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
      Scanner.stopCamera();
    } else {
      this.elTabCamera.classList.add('active');
      this.elTabNumpad.classList.remove('active');
      this.elPanelCamera.classList.add('active');
      this.elPanelNumpad.classList.remove('active');
      Scanner.startCamera();
    }
  }

  async handleCaptureOcr() {
    this.elOcrStatus.textContent = 'Lendo etiqueta em memória...';
    const canvas = Scanner.captureReticleFrame();
    if (canvas) {
      const extracted = await Scanner.extractPriceFromCanvas(canvas);
      if (extracted && extracted > 0) {
        if (this.elAimReticle) this.elAimReticle.classList.add('detected');
        this.priceRawDigits = Math.round(extracted * 100).toString();
        this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
        this.updateItemTotalPreview();
        this.elOcrStatus.textContent = `Preço lido: R$ ${this.elRawPriceInput.value}`;
        setTimeout(() => {
          if (this.elAimReticle) this.elAimReticle.classList.remove('detected');
          this.switchPriceTab('numpad');
        }, 450);
        return;
      }
    }
    this.elOcrStatus.textContent = 'Não foi possível ler nitidamente. Digite no teclado.';
    setTimeout(() => {
      this.switchPriceTab('numpad');
    }, 1000);
  }

  confirmItemPrice() {
    if (!this.activeItemForPrice) return;

    const price = Scanner.parseBRLToFloat(this.elRawPriceInput.value);
    if (price <= 0) {
      alert('Por favor, informe o preço do item.');
      return;
    }

    const qty = parseFloat(this.elItemQtyInput.value) || 1;

    if (this.isEditingCartItem) {
      const idx = this.cartItems.findIndex(it => it.id === this.activeItemForPrice.id);
      if (idx !== -1) {
        this.cartItems[idx].price = price;
        this.cartItems[idx].qty = qty;
        this.cartItems[idx].name = this.activeItemForPrice.name;
      }
    } else {
      // Remove dos pendentes
      this.pendingItems = this.pendingItems.filter(it => it.id !== this.activeItemForPrice.id);

      // Adiciona ao carrinho
      this.cartItems.unshift({
        id: this.activeItemForPrice.id,
        name: this.activeItemForPrice.name,
        price: price,
        qty: qty,
        unit: this.activeItemForPrice.unit || 'un'
      });
    }

    this.closePriceModal();
    this.saveAndRender();
  }

  // Substituição rápida em 1 toque ao pegar outro produto
  promptSubstituteItem() {
    if (!this.activeItemForPrice) return;
    const currentName = this.activeItemForPrice.name;
    const newName = prompt(`Substituir "${currentName}" por qual produto?`);
    if (newName && newName.trim()) {
      this.activeItemForPrice.name = newName.trim();
      this.elModalItemName.textContent = this.activeItemForPrice.name;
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

    const countLeftover = this.pendingItems.length;

    Storage.finishShopping({
      market: marketName,
      cashierTotal: cashierVal,
      shelfTotal: shelfTotal,
      items: this.cartItems,
      leftoverPending: this.pendingItems // Salva itens não comprados como pendentes da próxima vez
    });

    if (this.elMarketInputName) this.elMarketInputName.value = '';
    this.elCashierInputTotal.value = '0,00';

    this.closeCashierModal();
    this.loadState();

    if (countLeftover > 0) {
      this.showToast(`Compra finalizada! ${countLeftover} itens não comprados foram salvos para a próxima.`);
    } else {
      this.showToast('Compra finalizada com sucesso! Todos os itens foram comprados.');
    }
  }

  // Modal Histórico
  openHistoryModal() {
    const history = Storage.getHistory();
    this.elHistoryContainer.innerHTML = '';

    if (history.length === 0) {
      this.elHistoryContainer.innerHTML = '<div class="empty-state">Nenhuma compra anterior registrada. Ao encerrar sua primeira compra, ela aparecerá aqui!</div>';
    } else {
      history.forEach(p => {
        const dateStr = new Date(p.date).toLocaleDateString('pt-BR', {
          day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        const marketLabel = p.market || 'Supermercado';
        const card = document.createElement('div');
        card.className = 'history-card';

        const itemsHtml = p.items.map(it => `
          <div class="history-item-row">
            <span>${it.name} <small>(${it.qty} ${it.unit || 'un'})</small></span>
            <span>R$ ${(it.subtotal || (it.price * it.qty)).toFixed(2).replace('.', ',')}</span>
          </div>
        `).join('');

        card.innerHTML = `
          <div class="history-card-header">
            <div>
              <span class="history-market-badge">${marketLabel}</span>
              <span class="history-date">📅 ${dateStr}</span>
            </div>
            <div class="history-card-right">
              <span class="history-total">R$ ${(p.paidTotal || p.shelfTotal).toFixed(2).replace('.', ',')}</span>
              <button class="btn-history-del" title="Excluir este registro" data-id="${p.id}">&times;</button>
            </div>
          </div>
          <div class="history-details">
            <details class="history-accordion">
              <summary>${p.items.length} itens registrados (toque para ver)</summary>
              <div class="history-items-breakdown">
                ${itemsHtml}
              </div>
            </details>
            ${p.difference > 0 ? `<div class="history-diff-alert">⚠️ Pagou +R$ ${p.difference.toFixed(2).replace('.', ',')} acima da gôndola</div>` : ''}
            ${p.difference < 0 ? `<div class="history-diff-bonus">🎉 Economizou R$ ${Math.abs(p.difference).toFixed(2).replace('.', ',')} em promoções</div>` : ''}
          </div>
          <button class="btn-repeat-shopping" data-id="${p.id}">
            🔄 Repetir Itens Desta Compra (${p.items.length} itens)
          </button>
        `;

        // Botão Repetir Compra
        card.querySelector('.btn-repeat-shopping').addEventListener('click', () => {
          if (confirm(`Deseja carregar os ${p.items.length} itens desta compra como pendentes para uma nova visita?`)) {
            Storage.repeatPurchase(p.id);
            this.loadState();
            this.closeHistoryModal();
            this.showToast(`${p.items.length} itens carregados na lista de pendentes!`);
          }
        });

        // Botão Excluir Compra
        card.querySelector('.btn-history-del').addEventListener('click', (e) => {
          e.stopPropagation();
          if (confirm('Deseja realmente excluir este registro do histórico?')) {
            Storage.deletePurchase(p.id);
            this.openHistoryModal();
            this.loadState();
            this.showToast('Registro de compra excluído.');
          }
        });

        this.elHistoryContainer.appendChild(card);
      });
    }

    this.elModalHistory.classList.remove('hidden');
  }

  closeHistoryModal() {
    this.elModalHistory.classList.add('hidden');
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
    // Subtotais
    const shelfSubtotal = this.getShelfSubtotal();
    const formattedSub = `R$ ${shelfSubtotal.toFixed(2).replace('.', ',')}`;
    this.elLiveSubtotal.textContent = formattedSub;
    this.elCartSubtotalInline.textContent = formattedSub;
    this.elMonthlySpent.textContent = `R$ ${Storage.getMonthlySpent().toFixed(2).replace('.', ',')}`;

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
            <button class="btn-item-action btn-sub" title="Substituir item">⇄</button>
            <button class="btn-item-action btn-del" title="Excluir">✕</button>
          </div>
        `;

        // Tocar no círculo ou card abre registro de preço
        el.querySelector('.item-left').addEventListener('click', () => {
          this.openPriceModal(item);
        });

        // Substituição rápida em 1 toque
        el.querySelector('.btn-sub').addEventListener('click', (e) => {
          e.stopPropagation();
          const novoNome = prompt(`Substituir "${item.name}" por:`, '');
          if (novoNome && novoNome.trim()) {
            item.name = novoNome.trim();
            this.saveAndRender();
          }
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
