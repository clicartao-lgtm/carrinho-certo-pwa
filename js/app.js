// js/app.js - Controlador Principal Unificado do Carrinho Certo PWA
import { Storage } from './storage.js';
import { Scanner } from './scanner.js';
import { Matcher } from './matcher.js';
import { FamilySync } from './family-sync.js';
import { isFirebaseConfigured } from './firebase-config.js';

class CarrinhoCertoApp {
  constructor() {
    this.pendingItems = [];
    this.cartItems = [];
    this.activeItemForPrice = null;
    this.selectedPendingMatch = null;
    this.isEditingCartItem = false;

    // Controle dos campos de preço no modal (Cheio e Clube)
    this.activePriceField = 'full'; // 'full' | 'club'
    this.priceRawDigits = '';
    this.clubPriceRawDigits = '';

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

    // Inicia câmera no visor principal se a tela estiver ativa
    if (document.visibilityState === 'visible') {
      Scanner.startCamera();
    }
  }

  initElements() {
    // Topo, Família e Totais
    this.elLiveSubtotal = document.getElementById('live-subtotal');
    this.elLiveClubSubtotal = document.getElementById('live-club-subtotal');
    this.elMonthlySpent = document.getElementById('monthly-spent');
    this.elPendingCount = document.getElementById('pending-count');
    this.elCartCount = document.getElementById('cart-count');
    this.elCartSubtotalInline = document.getElementById('cart-subtotal-inline');
    this.elCartClubInline = document.getElementById('cart-club-inline');
    this.elBtnFamilyBadge = document.getElementById('btn-family-badge');
    this.elFamilyBadgeText = document.getElementById('family-badge-text');
    this.elSummaryMonthTitle = document.getElementById('summary-month-title');
    this.elSummaryUserShare = document.getElementById('summary-user-share');

    // Quadro da Câmera no Topo (Fotografa e Continua)
    this.elCameraVideo = document.getElementById('camera-video');
    this.elCameraCanvas = document.getElementById('camera-canvas');
    this.elOcrStatus = document.getElementById('ocr-status');
    this.elAimReticle = document.querySelector('.aim-reticle');
    this.elCameraStatePill = document.getElementById('camera-state-pill');
    this.elCameraPausedOverlay = document.getElementById('camera-paused-overlay');
    this.elBtnActivateCamera = document.getElementById('btn-activate-camera');
    this.elBtnCaptureOcr = document.getElementById('btn-capture-ocr');
    this.elBtnPauseCamera = document.getElementById('btn-pause-camera');
    this.elBtnManualEntry = document.getElementById('btn-manual-entry');

    // Lista e Entrada Rápida (+ no canto)
    this.elPendingList = document.getElementById('pending-list');
    this.elCartList = document.getElementById('cart-list');
    this.elBtnToggleQuickAdd = document.getElementById('btn-toggle-quick-add');
    this.elQuickAddBar = document.getElementById('quick-add-bar');
    this.elItemInput = document.getElementById('item-input');
    this.elBtnVoice = document.getElementById('btn-voice-input');
    this.elBtnAdd = document.getElementById('btn-add-item');

    // Modal 1: Confirmação / Edição / Entrada Manual
    this.elModalPrice = document.getElementById('modal-price');
    this.elModalPriceClose = document.getElementById('modal-price-close');
    this.elModalPriceBody = document.getElementById('modal-price-body');
    this.elModalItemName = document.getElementById('modal-item-name');
    this.elModalItemSubtitle = document.getElementById('modal-item-subtitle');
    this.elModalProductNameInput = document.getElementById('modal-product-name-input');
    this.elMatchingStatusContainer = document.getElementById('matching-status-container');
    this.elScaleInfoBar = document.getElementById('scale-info-bar');
    this.elScaleInfoText = document.getElementById('scale-info-text');
    this.elBtnToggleScaleMode = document.getElementById('btn-toggle-scale-mode');
    this.scaleContext = null;
    this.elBoxFullPrice = document.getElementById('box-full-price');
    this.elBoxClubPrice = document.getElementById('box-club-price');
    this.elRawPriceInput = document.getElementById('raw-price-input');
    this.elClubPriceInput = document.getElementById('club-price-input');
    this.elItemQtyInput = document.getElementById('item-qty-input');
    this.elModalItemTotalPreview = document.getElementById('modal-item-total-preview');
    this.elBtnQtyMinus = document.getElementById('btn-qty-minus');
    this.elBtnQtyPlus = document.getElementById('btn-qty-plus');
    this.elBtnQtyKg = document.getElementById('btn-qty-kg');
    this.elBtnConfirmPrice = document.getElementById('btn-confirm-price');
    this.elBtnConfirmAndScanNext = document.getElementById('btn-confirm-and-scan-next');

    // Modal 2: Conferência no Caixa
    this.elModalCheckout = document.getElementById('modal-checkout');
    this.elModalCheckoutClose = document.getElementById('modal-checkout-close');
    this.elBtnCheckCashier = document.getElementById('btn-check-cashier');
    this.elBtnFinishShopping = document.getElementById('btn-finish-shopping');
    this.elCashierShelfTotal = document.getElementById('cashier-shelf-total');
    this.elCashierClubTotal = document.getElementById('cashier-club-total');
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

    // Modal 3: Histórico Mensal da Casa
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

    // Modal 4: Perfil e Modo Família
    this.elModalFamily = document.getElementById('modal-family');
    this.elModalFamilyClose = document.getElementById('modal-family-close');
    this.elProfileMemberName = document.getElementById('profile-member-name');
    this.elProfileHouseCode = document.getElementById('profile-house-code');
    this.elBtnGenerateHouseCode = document.getElementById('btn-generate-house-code');
    this.elBtnCopyHouseCode = document.getElementById('btn-copy-house-code');
    this.elBtnSaveFamilyProfile = document.getElementById('btn-save-family-profile');
    this.elCloudStatusBadge = document.getElementById('cloud-status-badge');
    this.elCloudStatusText = document.getElementById('cloud-status-text');

    this.elToast = document.getElementById('toast');

    Scanner.init({
      video: this.elCameraVideo,
      canvas: this.elCameraCanvas,
      status: this.elOcrStatus,
      onStateChange: (active) => this.updateCameraUI(active)
    });
  }

  updateCameraUI(active) {
    if (this.elCameraPausedOverlay) {
      this.elCameraPausedOverlay.classList.toggle('hidden', active);
    }
    if (this.elBtnCaptureOcr) {
      this.elBtnCaptureOcr.classList.toggle('hidden', !active);
    }
    if (this.elBtnPauseCamera) {
      this.elBtnPauseCamera.classList.toggle('hidden', !active);
    }
    if (this.elCameraStatePill) {
      this.elCameraStatePill.textContent = active ? 'Ativa' : 'Pausada';
      this.elCameraStatePill.className = `camera-state-pill ${active ? 'active' : 'paused'}`;
    }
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
        if (transcript) this.parseAndAddItems(transcript);
      };

      this.recognition.onerror = () => this.stopVoiceRecognition();
      this.recognition.onend = () => this.stopVoiceRecognition();
    } else if (this.elBtnVoice) {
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
    if (this.elBtnVoice) this.elBtnVoice.classList.remove('recording');
  }

  initEventListeners() {
    // Ciclo de vida da página: libera câmera ao trocar de aba ou minimizar
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        Scanner.stopCamera('Câmera pausada em segundo plano');
      }
    });
    window.addEventListener('pagehide', () => Scanner.stopCamera('Câmera em pausa'));

    // Controles do Quadro da Câmera no Topo
    this.elBtnActivateCamera.addEventListener('click', () => {
      if (this.elQuickAddBar) this.elQuickAddBar.classList.add('hidden');
      Scanner.startCamera();
    });
    this.elBtnPauseCamera.addEventListener('click', () => Scanner.stopCamera('Câmera em pausa'));
    this.elBtnCaptureOcr.addEventListener('click', () => this.handleCaptureOcr());
    this.elBtnManualEntry.addEventListener('click', () => this.openManualEntryModal());

    // Lista "Falta Pegar": botão + no canto pausa câmera e abre barra rápida
    this.elBtnToggleQuickAdd.addEventListener('click', () => {
      const willOpen = this.elQuickAddBar.classList.contains('hidden');
      this.elQuickAddBar.classList.toggle('hidden', !willOpen);
      if (willOpen) {
        Scanner.stopCamera('Câmera pausada');
        this.elItemInput.focus();
      }
    });

    const addFromInput = () => {
      const val = this.elItemInput.value.trim();
      if (val) {
        this.parseAndAddItems(val);
        this.elItemInput.value = '';
        this.elQuickAddBar.classList.add('hidden');
      }
    };
    this.elBtnAdd.addEventListener('click', addFromInput);
    this.elItemInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addFromInput();
    });
    this.elBtnVoice.addEventListener('click', () => this.toggleVoiceRecognition());

    // Campos de Preço (Cheio / Clube) e Numpad no Modal 1
    this.elBoxFullPrice.addEventListener('click', () => this.setActivePriceField('full'));
    this.elBoxClubPrice.addEventListener('click', () => this.setActivePriceField('club'));

    this.elRawPriceInput.addEventListener('focus', () => this.setActivePriceField('full'));
    this.elClubPriceInput.addEventListener('focus', () => this.setActivePriceField('club'));

    this.elRawPriceInput.addEventListener('input', (e) => {
      this.priceRawDigits = e.target.value.replace(/\D/g, '').slice(0, 8);
      this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
      this.updateItemTotalPreview();
    });

    this.elClubPriceInput.addEventListener('input', (e) => {
      this.clubPriceRawDigits = e.target.value.replace(/\D/g, '').slice(0, 8);
      this.elClubPriceInput.value = this.clubPriceRawDigits ? Scanner.formatCentsToBRL(this.clubPriceRawDigits) : '';
      this.updateItemTotalPreview();
    });

    [this.elRawPriceInput, this.elClubPriceInput].forEach(input => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.confirmItemPrice();
        } else if (e.key === 'Escape') {
          this.closePriceModal();
        }
      });
    });

    document.querySelectorAll('.num-key').forEach(btn => {
      btn.addEventListener('click', () => this.handleNumpadInput(btn.dataset.val));
    });

    this.elItemQtyInput.addEventListener('input', () => this.updateItemTotalPreview());
    this.elBtnQtyMinus.addEventListener('click', () => {
      const q = parseFloat(this.elItemQtyInput.value) || 1;
      if (q > 1) {
        this.elItemQtyInput.value = Math.max(1, q - 1);
      } else if (q > 0.1) {
        this.elItemQtyInput.value = Math.max(0.1, Number((q - 0.1).toFixed(2)));
      }
      this.updateItemTotalPreview();
    });

    this.elBtnQtyPlus.addEventListener('click', () => {
      const q = parseFloat(this.elItemQtyInput.value) || 1;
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

    this.elBtnConfirmPrice.addEventListener('click', () => this.confirmItemPrice());
    this.elBtnConfirmAndScanNext.addEventListener('click', () => this.confirmAndScanNext());
    this.elModalPriceClose.addEventListener('click', () => this.closePriceModal());
    if (this.elBtnToggleScaleMode) {
      this.elBtnToggleScaleMode.addEventListener('click', () => this.toggleScaleMode());
    }

    // Modal Caixa
    this.elBtnCheckCashier.addEventListener('click', () => this.openCashierModal());
    this.elBtnFinishShopping.addEventListener('click', () => this.openCashierModal());
    this.elModalCheckoutClose.addEventListener('click', () => this.closeCashierModal());
    this.elBtnCloseCheckout.addEventListener('click', () => this.closeCashierModal());
    this.elBtnConfirmFinish.addEventListener('click', () => this.finishShoppingAndClose());

    this.elCashierInputTotal.addEventListener('input', (e) => {
      const digits = e.target.value.replace(/\D/g, '');
      e.target.value = Scanner.formatCentsToBRL(digits);
      this.evaluateCashierDivergence();
    });

    // Histórico
    this.elBtnHistoryToggle.addEventListener('click', () => this.openHistoryModal());
    this.elModalHistoryClose.addEventListener('click', () => this.closeHistoryModal());
    this.elHistoryMonthSelect.addEventListener('change', (e) => {
      this.selectedHistoryMonth = e.target.value;
      this.renderHistoryModal();
    });

    // Modo Família & Perfil
    this.elBtnFamilyBadge.addEventListener('click', () => this.openFamilyModal());
    this.elModalFamilyClose.addEventListener('click', () => this.closeFamilyModal());
    this.elBtnGenerateHouseCode.addEventListener('click', () => this.generateHouseCode());
    this.elBtnCopyHouseCode.addEventListener('click', () => this.copyHouseCode());
    this.elBtnSaveFamilyProfile.addEventListener('click', () => this.saveFamilyProfile());
  }

  // Inicializa sincronização em tempo real do Modo Família (Firebase Firestore)
  async initFamilySync() {
    const profile = Storage.getProfile();
    if (this.familySyncUnsubscribe) {
      this.familySyncUnsubscribe();
      this.familySyncUnsubscribe = null;
    }

    this.familySyncUnsubscribe = await FamilySync.listenToHouse(profile.houseCode, (cloudPurchases) => {
      Storage.mergeCloudHistory(cloudPurchases);
      this.render();
      if (!this.elModalHistory.classList.contains('hidden')) {
        this.renderHistoryModal();
      }
    });
  }

  parseAndAddItems(text) {
    if (!text) return;
    const segments = text.split(/,|\se\s/i).map(s => s.trim()).filter(Boolean);

    segments.forEach(seg => {
      let qty = 1;
      let name = seg;

      const match = seg.match(/^(\d+(?:[.,]\d+)?)\s*(?:x\s*|kg\s*|g\s*|un\s*)?(.*)$/i);
      if (match && match[2].trim()) {
        const parsedQty = parseFloat(match[1].replace(',', '.'));
        if (!isNaN(parsedQty) && parsedQty > 0) {
          qty = parsedQty;
          name = match[2].trim();
        }
      }

      this.pendingItems.push({
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: name.charAt(0).toUpperCase() + name.slice(1),
        qty,
        unit: seg.toLowerCase().includes('kg') ? 'kg' : 'un',
        lastPrice: null
      });
    });

    this.saveAndRender();
  }

  setActivePriceField(field) {
    this.activePriceField = field === 'club' ? 'club' : 'full';
    this.elBoxFullPrice.classList.toggle('active-target', this.activePriceField === 'full');
    this.elBoxClubPrice.classList.toggle('active-target', this.activePriceField === 'club');
  }

  handleNumpadInput(val) {
    const isClub = this.activePriceField === 'club';
    let digits = isClub ? this.clubPriceRawDigits : this.priceRawDigits;

    if (val === 'C') {
      digits = '';
    } else if (val === 'DEL') {
      digits = digits.slice(0, -1);
    } else if (digits.length < 8) {
      digits += val;
    }

    if (isClub) {
      this.clubPriceRawDigits = digits;
      this.elClubPriceInput.value = digits ? Scanner.formatCentsToBRL(digits) : '';
    } else {
      this.priceRawDigits = digits;
      this.elRawPriceInput.value = Scanner.formatCentsToBRL(digits);
    }
    this.updateItemTotalPreview();
  }

  updateItemTotalPreview() {
    if (!this.elModalItemTotalPreview) return;
    const fullPrice = Scanner.parseBRLToFloat(this.elRawPriceInput.value);
    const clubPrice = Scanner.parseBRLToFloat(this.elClubPriceInput.value);
    const qty = parseFloat(this.elItemQtyInput.value) || 1;
    const unitLabel = (this.scaleContext && this.scaleContext.mode === 'kg')
      ? 'kg'
      : (this.activeItemForPrice?.unit || (qty % 1 !== 0 ? 'kg' : 'un'));
    const fullTotal = fullPrice * qty;

    let html = `${qty} ${unitLabel} × ${this.formatBRL(fullPrice)} = <strong>${this.formatBRL(fullTotal)}</strong>`;
    if (clubPrice > 0 && (fullPrice === 0 || clubPrice < fullPrice)) {
      const clubTotal = clubPrice * qty;
      html += ` • <span class="club-preview">Clube: ${this.formatBRL(clubTotal)}</span>`;
    }
    this.elModalItemTotalPreview.innerHTML = html;
  }

  renderScaleInfoBar() {
    if (!this.elScaleInfoBar) return;
    const ctx = this.scaleContext;
    if (!ctx || !ctx.isScaleLabel) {
      this.elScaleInfoBar.classList.add('hidden');
      return;
    }

    const canToggleKg = Boolean(ctx.pesoKg && ctx.precoPorKg);
    if (ctx.mode === 'kg' && canToggleKg) {
      this.elScaleInfoText.textContent = `⚖️ Balança (por kg): ${ctx.pesoKg.toFixed(3).replace('.', ',')} kg × ${this.formatBRL(ctx.precoPorKg)}/kg`;
      this.elBtnToggleScaleMode.textContent = `Usar Total (${this.formatBRL(ctx.totalPrice)})`;
      this.elBtnToggleScaleMode.classList.remove('hidden');
    } else if (canToggleKg) {
      this.elScaleInfoText.textContent = `⚖️ Balança: TOTAL R$ (${ctx.pesoKg.toFixed(3).replace('.', ',')} kg • ${this.formatBRL(ctx.precoPorKg)}/kg)`;
      this.elBtnToggleScaleMode.textContent = 'Ajustar por Peso/kg';
      this.elBtnToggleScaleMode.classList.remove('hidden');
    } else {
      this.elScaleInfoText.textContent = '⚖️ Etiqueta de balança (priorizado TOTAL R$)';
      this.elBtnToggleScaleMode.classList.add('hidden');
    }
    this.elScaleInfoBar.classList.remove('hidden');
  }

  toggleScaleMode() {
    const ctx = this.scaleContext;
    if (!ctx || !ctx.pesoKg || !ctx.precoPorKg) return;

    if (ctx.mode === 'total') {
      ctx.mode = 'kg';
      this.priceRawDigits = Math.round(ctx.precoPorKg * 100).toString();
      this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
      this.elItemQtyInput.value = ctx.pesoKg;
    } else {
      ctx.mode = 'total';
      this.priceRawDigits = ctx.totalPrice ? Math.round(ctx.totalPrice * 100).toString() : '';
      this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
      this.elItemQtyInput.value = 1;
    }
    this.renderScaleInfoBar();
    this.updateItemTotalPreview();
  }

  // Captura na mira do topo -> libera stream imediatamente -> OCR passada única (<1s) -> abre confirmação editável
  async handleCaptureOcr() {
    if (this.elAimReticle) this.elAimReticle.classList.add('detected');

    const { name, precoCheio, precoClube, isScaleLabel, pesoKg, precoPorKg, lowConfidenceName } = await Scanner.captureAndReadOnce();

    if (this.elAimReticle) this.elAimReticle.classList.remove('detected');

    this.activeItemForPrice = null;
    this.selectedPendingMatch = null;
    this.isEditingCartItem = false;
    this.scaleContext = isScaleLabel
      ? { isScaleLabel: true, mode: 'total', totalPrice: precoCheio, pesoKg, precoPorKg }
      : null;

    this.priceRawDigits = precoCheio && precoCheio > 0 ? Math.round(precoCheio * 100).toString() : '';
    this.clubPriceRawDigits = !isScaleLabel && precoClube && precoClube > 0 && precoCheio && precoClube < precoCheio
      ? Math.round(precoClube * 100).toString()
      : '';

    this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
    this.elClubPriceInput.value = this.clubPriceRawDigits ? Scanner.formatCentsToBRL(this.clubPriceRawDigits) : '';
    this.elItemQtyInput.value = 1;
    this.setActivePriceField('full');

    if (name) {
      this.elModalProductNameInput.placeholder = 'Toque para digitar o produto...';
      this.elModalProductNameInput.value = name;
      this.runMatchingEngine(name);
    } else {
      this.elModalProductNameInput.value = '';
      this.elModalProductNameInput.placeholder = 'Toque para digitar o produto...';
      this.elMatchingStatusContainer.classList.add('hidden');
    }

    this.elModalItemName.textContent = name ? 'Etiqueta Lida' : 'Confirmar Etiqueta';
    if (isScaleLabel) {
      this.elModalItemSubtitle.textContent = 'Etiqueta de balança • Valor TOTAL R$ selecionado';
    } else if (precoClube) {
      this.elModalItemSubtitle.textContent = 'Preço Cheio + Clube identificados • Edite em 1 toque';
    } else {
      this.elModalItemSubtitle.textContent = 'Confira nome e valor antes de salvar';
    }
    this.elBtnConfirmPrice.textContent = '✓ Adicionar';

    this.renderScaleInfoBar();
    this.updateItemTotalPreview();
    this.elModalPrice.classList.remove('hidden');
    if (this.elModalPriceBody) this.elModalPriceBody.scrollTop = 0;
  }

  // Entrada manual discreta (pausa câmera imediatamente)
  openManualEntryModal() {
    Scanner.stopCamera('Câmera pausada');
    this.activeItemForPrice = null;
    this.selectedPendingMatch = null;
    this.isEditingCartItem = false;
    this.scaleContext = null;
    this.priceRawDigits = '';
    this.clubPriceRawDigits = '';
    this.elRawPriceInput.value = '0,00';
    this.elClubPriceInput.value = '';
    this.elItemQtyInput.value = 1;
    this.elModalProductNameInput.value = '';
    this.elModalProductNameInput.placeholder = 'Toque para digitar o produto...';
    this.elMatchingStatusContainer.classList.add('hidden');
    this.elModalItemName.textContent = 'Adicionar Item Manual';
    this.elModalItemSubtitle.textContent = 'Informe produto e preço';
    this.elBtnConfirmPrice.textContent = '✓ Adicionar';
    this.setActivePriceField('full');
    this.renderScaleInfoBar();
    this.updateItemTotalPreview();
    this.elModalPrice.classList.remove('hidden');
    if (this.elModalPriceBody) this.elModalPriceBody.scrollTop = 0;
  }

  // Abre confirmação ao tocar em item da lista "Falta Pegar" ou "No Carrinho"
  openPriceModal(item, isCartEdit = false) {
    Scanner.stopCamera('Câmera pausada');
    this.activeItemForPrice = item;
    this.isEditingCartItem = isCartEdit;
    this.selectedPendingMatch = isCartEdit ? null : item;
    this.scaleContext = null;

    const fullVal = isCartEdit ? (item.precoCheio ?? item.price ?? 0) : 0;
    const clubVal = isCartEdit ? (item.precoClube || 0) : 0;

    this.priceRawDigits = fullVal > 0 ? Math.round(fullVal * 100).toString() : '';
    this.clubPriceRawDigits = clubVal > 0 ? Math.round(clubVal * 100).toString() : '';

    this.elRawPriceInput.value = Scanner.formatCentsToBRL(this.priceRawDigits);
    this.elClubPriceInput.value = this.clubPriceRawDigits ? Scanner.formatCentsToBRL(this.clubPriceRawDigits) : '';
    this.elItemQtyInput.value = item.qty || 1;
    this.elModalItemName.textContent = item.name;
    this.elModalProductNameInput.placeholder = 'Toque para digitar o produto...';
    this.elModalProductNameInput.value = item.name;
    this.elMatchingStatusContainer.classList.add('hidden');
    this.elBtnConfirmPrice.textContent = isCartEdit ? 'Atualizar Item' : '✓ Adicionar';

    if (isCartEdit) {
      this.elModalItemSubtitle.textContent = 'Editando item no carrinho';
    } else if (item.lastPrice) {
      this.elModalItemSubtitle.textContent = `Qtd: 1x (Último preço: ${this.formatBRL(item.lastPrice)})`;
    } else {
      this.elModalItemSubtitle.textContent = 'Qtd padrão: 1x • Digite ou ajuste o preço';
    }

    this.setActivePriceField('full');
    this.renderScaleInfoBar();
    this.updateItemTotalPreview();
    this.elModalPrice.classList.remove('hidden');
    if (this.elModalPriceBody) this.elModalPriceBody.scrollTop = 0;
  }

  closePriceModal() {
    this.elModalPrice.classList.add('hidden');
    this.activeItemForPrice = null;
    this.isEditingCartItem = false;
    this.scaleContext = null;
  }

  // Motor de Vinculação Offline em 3 Níveis (Etiqueta x Lista Falta Pegar)
  runMatchingEngine(labelName) {
    if (!this.elMatchingStatusContainer) return;
    const result = Matcher.match(labelName, this.pendingItems);
    this.elMatchingStatusContainer.innerHTML = '';

    if (result.level === 1) {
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
      this.selectedPendingMatch = null;
      this.elMatchingStatusContainer.classList.add('hidden');
    }
  }

  confirmItemPrice() {
    const precoCheio = Scanner.parseBRLToFloat(this.elRawPriceInput.value);
    if (precoCheio <= 0) {
      alert('Por favor, informe o Preço Cheio do item.');
      return false;
    }

    const rawClub = Scanner.parseBRLToFloat(this.elClubPriceInput.value);
    if (rawClub > 0 && rawClub >= precoCheio) {
      alert('O Preço Clube precisa ser menor que o Preço Cheio (ou deixe zerado).');
      return false;
    }

    const precoClube = rawClub > 0 && rawClub < precoCheio ? rawClub : null;
    const qty = parseFloat(this.elItemQtyInput.value) || 1;
    const productName = this.elModalProductNameInput.value.trim()
      || (this.activeItemForPrice && this.activeItemForPrice.name)
      || 'Item Avulso';

    if (this.isEditingCartItem && this.activeItemForPrice) {
      const idx = this.cartItems.findIndex(it => it.id === this.activeItemForPrice.id);
      if (idx !== -1) {
        this.cartItems[idx].name = productName;
        this.cartItems[idx].price = precoCheio;
        this.cartItems[idx].precoCheio = precoCheio;
        this.cartItems[idx].precoClube = precoClube;
        this.cartItems[idx].qty = qty;
      }
    } else {
      const matchedPending = this.selectedPendingMatch || this.activeItemForPrice;
      if (matchedPending) {
        this.pendingItems = this.pendingItems.filter(it => it.id !== matchedPending.id);
      }
      const newId = matchedPending
        ? matchedPending.id
        : ('item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
      const unit = (this.scaleContext && this.scaleContext.mode === 'kg') || (qty % 1 !== 0)
        ? 'kg'
        : (matchedPending ? (matchedPending.unit || 'un') : 'un');

      this.cartItems.unshift({
        id: newId,
        name: productName,
        price: precoCheio, // Referência padrão = Preço Cheio para não subestimar gasto
        precoCheio,
        precoClube,
        qty,
        unit
      });
    }

    this.selectedPendingMatch = null;
    this.closePriceModal();
    this.saveAndRender();
    return true;
  }

  confirmAndScanNext() {
    if (this.confirmItemPrice()) {
      setTimeout(() => Scanner.startCamera(), 120);
    }
  }

  moveBackToPending(itemId) {
    const item = this.cartItems.find(it => it.id === itemId);
    if (!item) return;

    this.cartItems = this.cartItems.filter(it => it.id !== itemId);
    this.pendingItems.unshift({
      id: item.id,
      name: item.name,
      qty: item.qty || 1,
      unit: item.unit || 'un',
      lastPrice: item.precoCheio ?? item.price
    });
    this.saveAndRender();
  }

  deletePendingItem(itemId) {
    this.pendingItems = this.pendingItems.filter(it => it.id !== itemId);
    this.saveAndRender();
  }

  // Totais ao vivo: Preço Cheio (padrão) e Cenário Com Clube
  getShelfSubtotal() {
    return this.cartItems.reduce((acc, it) => acc + ((it.precoCheio ?? it.price ?? 0) * (it.qty || 1)), 0);
  }

  getClubSubtotal() {
    return this.cartItems.reduce((acc, it) => {
      const full = it.precoCheio ?? it.price ?? 0;
      const effective = (it.precoClube && it.precoClube > 0 && it.precoClube < full) ? it.precoClube : full;
      return acc + (effective * (it.qty || 1));
    }, 0);
  }

  formatBRL(value) {
    return (Number(value) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  showToast(message, duration = 3000) {
    if (!this.elToast) return;
    this.elToast.textContent = message;
    this.elToast.classList.remove('hidden');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => this.elToast.classList.add('hidden'), duration);
  }

  // --- MODAL 2: CONFERÊNCIA NO CAIXA ---
  openCashierModal() {
    if (this.cartItems.length === 0) {
      this.showToast('O carrinho está vazio. Adicione itens antes de conferir.');
      return;
    }

    Scanner.stopCamera('Câmera pausada');
    const shelfTotal = this.getShelfSubtotal();
    const clubTotal = this.getClubSubtotal();

    this.elCashierShelfTotal.textContent = this.formatBRL(shelfTotal);
    this.elCashierClubTotal.textContent = this.formatBRL(clubTotal);
    this.recalcCashierTotalFromAudit();

    const profile = Storage.getProfile();
    this.elCheckoutMemberName.value = profile.memberName || 'Eu';
    this.elCheckoutHouseTag.textContent = `🏠 ${profile.houseCode}`;
    this.elPendingTransferCount.textContent = this.pendingItems.length;

    this.evaluateCashierDivergence();
    this.renderCashierAuditList();
    this.elModalCheckout.classList.remove('hidden');
  }

  closeCashierModal() {
    this.elModalCheckout.classList.add('hidden');
  }

  evaluateCashierDivergence() {
    const totalCheio = Number(this.getShelfSubtotal().toFixed(2));
    const totalClube = Number(this.getClubSubtotal().toFixed(2));
    const hasClubSavings = totalClube < totalCheio - 0.01;
    const cashierVal = Number(Scanner.parseBRLToFloat(this.elCashierInputTotal.value).toFixed(2));
    const diffFromFull = Number((cashierVal - totalCheio).toFixed(2));
    const diffFromClub = Number((cashierVal - totalClube).toFixed(2));

    this.elDivergenceBanner.className = 'divergence-banner';

    if (hasClubSavings && Math.abs(diffFromClub) < 0.02) {
      const saved = totalCheio - totalClube;
      this.elDivergenceBanner.classList.add('match');
      this.elDivergenceIcon.textContent = '🎉';
      this.elDivergenceText.textContent = `Caixa aplicou Preço Clube! Economia de ${this.formatBRL(saved)}.`;
      this.elDivergenceTip.classList.add('hidden');
    } else if (hasClubSavings && Math.abs(diffFromFull) < 0.02) {
      const missed = totalCheio - totalClube;
      this.elDivergenceBanner.classList.add('above');
      this.elDivergenceIcon.textContent = '🏷️';
      this.elDivergenceText.innerHTML = `Cobrado no <strong>Preço Cheio</strong> — faltou desconto Clube de <strong>${this.formatBRL(missed)}</strong>!`;
      this.elDivergenceTip.classList.remove('hidden');
    } else if (Math.abs(diffFromFull) < 0.02) {
      this.elDivergenceBanner.classList.add('match');
      this.elDivergenceIcon.textContent = '✅';
      this.elDivergenceText.textContent = 'Valores conferem perfeitamente com a gôndola!';
      this.elDivergenceTip.classList.add('hidden');
    } else if (diffFromFull > 0) {
      const pct = totalCheio > 0 ? ((diffFromFull / totalCheio) * 100).toFixed(1) : '0';
      this.elDivergenceBanner.classList.add('above');
      this.elDivergenceIcon.textContent = '⚠️';
      this.elDivergenceText.innerHTML = `Cobrança <strong>+${this.formatBRL(diffFromFull)} (${pct}%)</strong> acima do Preço Cheio!`;
      this.elDivergenceTip.classList.remove('hidden');
    } else {
      this.elDivergenceBanner.classList.add('below');
      this.elDivergenceIcon.textContent = '🎉';
      this.elDivergenceText.textContent = `Cobrança ${this.formatBRL(Math.abs(diffFromFull))} abaixo do Preço Cheio (desconto).`;
      this.elDivergenceTip.classList.add('hidden');
    }
  }

  renderCashierAuditList() {
    this.elCashierAuditList.innerHTML = '';
    this.cartItems.forEach(item => {
      const fullUnit = item.precoCheio ?? item.price ?? 0;
      const shelfItemTotal = fullUnit * (item.qty || 1);
      const clubItemTotal = item.precoClube ? item.precoClube * (item.qty || 1) : null;
      const cashierItemPrice = item.cashierPrice !== undefined ? item.cashierPrice : fullUnit;
      const cashierItemTotal = cashierItemPrice * (item.qty || 1);
      const itemDiff = Number((cashierItemTotal - shelfItemTotal).toFixed(2));
      const isDivergent = itemDiff > 0.01;

      const row = document.createElement('div');
      row.className = `audit-item ${isDivergent ? 'divergent' : ''}`;
      row.innerHTML = `
        <div class="audit-info">
          <span class="audit-title">${item.name} (${item.qty} ${item.unit})</span>
          <div class="audit-comparison">
            <span>Cheio: <span class="shelf-val">${this.formatBRL(shelfItemTotal)}</span></span>
            ${clubItemTotal !== null ? `<span>• Clube: <span class="club-val">${this.formatBRL(clubItemTotal)}</span></span>` : ''}
            <span>• Caixa: <span class="cashier-val-pill">${this.formatBRL(cashierItemTotal)}</span></span>
          </div>
        </div>
        <div class="audit-status">
          ${isDivergent ? `<span class="badge-audit-divergence">+${this.formatBRL(itemDiff)}</span>` : '<span class="badge-audit-ok">OK</span>'}
          <button class="btn-audit-remove" title="Devolver item para pendentes" type="button">Devolver ↩</button>
        </div>
      `;

      row.querySelector('.audit-info').addEventListener('click', () => {
        const inputPrompt = prompt(
          `Cheio: ${this.formatBRL(fullUnit)}${item.precoClube ? ` | Clube: ${this.formatBRL(item.precoClube)}` : ''}\n\nQuanto o leitor do caixa cobrou por "${item.name}"?`,
          cashierItemPrice.toFixed(2).replace('.', ',')
        );
        if (inputPrompt !== null) {
          const parsed = Scanner.parseBRLToFloat(inputPrompt);
          if (parsed > 0) {
            item.cashierPrice = parsed;
            this.recalcCashierTotalFromAudit();
            this.renderCashierAuditList();
            this.evaluateCashierDivergence();
          }
        }
      });

      row.querySelector('.btn-audit-remove').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Devolver "${item.name}" para a lista de pendentes?`)) {
          this.moveBackToPending(item.id);
          this.openCashierModal();
          this.showToast(`"${item.name}" devolvido para os pendentes.`);
        }
      });

      this.elCashierAuditList.appendChild(row);
    });
  }

  recalcCashierTotalFromAudit() {
    let auditedTotal = 0;
    this.cartItems.forEach(it => {
      const p = it.cashierPrice !== undefined ? it.cashierPrice : (it.precoCheio ?? it.price ?? 0);
      auditedTotal += p * (it.qty || 1);
    });
    this.elCashierInputTotal.value = auditedTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  finishShoppingAndClose() {
    const shelfTotal = this.getShelfSubtotal();
    const cashierVal = Scanner.parseBRLToFloat(this.elCashierInputTotal.value);
    const marketName = this.elMarketInputName.value.trim() || 'Supermercado';
    const profile = Storage.getProfile();
    const memberName = this.elCheckoutMemberName.value.trim() || profile.memberName || 'Eu';
    const houseCode = profile.houseCode;
    const countLeftover = this.pendingItems.length;

    Storage.finishShopping({
      market: marketName,
      cashierTotal: cashierVal,
      shelfTotal,
      items: this.cartItems,
      leftoverPending: this.pendingItems,
      memberName,
      houseCode
    });

    this.elMarketInputName.value = '';
    this.elCashierInputTotal.value = '0,00';
    this.closeCashierModal();
    this.loadState();

    if (countLeftover > 0) {
      this.showToast(`Compra salva na ${houseCode}! ${countLeftover} pendentes mantidos.`);
    } else {
      this.showToast(`Compra de ${memberName} finalizada e somada à ${houseCode}!`);
    }
  }

  // --- MODAL 3: HISTÓRICO MENSAL CONSOLIDADO DA CASA ---
  openHistoryModal() {
    Scanner.stopCamera('Câmera pausada');
    this.renderHistoryModal();
    this.elModalHistory.classList.remove('hidden');
  }

  renderHistoryModal() {
    const profile = Storage.getProfile();
    const availableMonths = Storage.getAvailableMonths();

    const currentVal = this.selectedHistoryMonth || availableMonths[0];
    this.elHistoryMonthSelect.innerHTML = availableMonths.map(m =>
      `<option value="${m}" ${m === currentVal ? 'selected' : ''}>${Storage.formatMonthLabel(m)}</option>`
    ).join('');
    this.selectedHistoryMonth = this.elHistoryMonthSelect.value || availableMonths[0];

    const stats = Storage.getMonthlyHouseStats(this.selectedHistoryMonth);

    this.elHistoryHouseSubtitle.textContent = `Casa: ${profile.houseCode} • ${stats.members.length} participante(s)`;
    this.elHistoryMonthTotal.textContent = this.formatBRL(stats.totalHouse);
    this.elHistoryMonthCount.textContent = `${stats.purchasesCount} compra${stats.purchasesCount === 1 ? '' : 's'}`;

    if (isFirebaseConfigured() && navigator.onLine) {
      this.elHistorySyncIndicator.textContent = '🟢 Nuvem Ativa';
      this.elHistorySyncIndicator.className = 'sync-status-pill online';
    } else {
      const pending = FamilySync.getPendingCount();
      this.elHistorySyncIndicator.textContent = pending > 0 ? `🟡 ${pending} pendente(s)` : '🟡 Offline Seguro';
      this.elHistorySyncIndicator.className = 'sync-status-pill offline';
    }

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
              <span>👤</span>
              <strong>${m.name}</strong>
              ${isUser ? '<span class="you-tag">(Você)</span>' : ''}
            </div>
            <div class="fmc-val-group">
              <span class="fmc-amount">${this.formatBRL(m.total)}</span>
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

    this.elHistoryContainer.innerHTML = '';
    if (!stats.purchases || stats.purchases.length === 0) {
      this.elHistoryContainer.innerHTML = '<div class="empty-state">Nenhuma compra registrada para este mês.</div>';
    } else {
      stats.purchases.forEach(p => {
        const dateObj = new Date(p.dataISO || p.date);
        const dateStr = !isNaN(dateObj)
          ? dateObj.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
          : 'Data recente';
        const marketLabel = p.market || 'Supermercado';
        const memberName = p.membroNome || 'Familiar';
        const isMe = memberName.toLowerCase() === profile.memberName.toLowerCase();
        const itemsList = p.itens || p.items || [];
        const paid = p.paidTotal !== undefined ? p.paidTotal : (p.totalCaixa !== undefined ? p.totalCaixa : p.shelfTotal || 0);
        const diff = p.difference !== undefined ? p.difference : 0;

        const itemsHtml = itemsList.map(it => `
          <div class="history-item-row">
            <span>${it.name} <small>(${it.qty} ${it.unit || 'un'})</small></span>
            <span>${this.formatBRL(it.subtotal || (it.price * it.qty))}</span>
          </div>
        `).join('');

        const card = document.createElement('div');
        card.className = 'history-card';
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
              <span class="history-total">${this.formatBRL(paid)}</span>
              <button class="btn-history-del" title="Excluir este registro" data-id="${p.id}">&times;</button>
            </div>
          </div>
          <div class="history-details">
            <details class="history-accordion">
              <summary>${itemsList.length} itens registrados (toque para ver)</summary>
              <div class="history-items-breakdown">${itemsHtml}</div>
            </details>
            ${diff > 0 ? `<div class="history-diff-alert">⚠️ Pagou +${this.formatBRL(diff)} acima da gôndola</div>` : ''}
            ${diff < 0 ? `<div class="history-diff-bonus">🎉 Economizou ${this.formatBRL(Math.abs(diff))} em promoções/clube</div>` : ''}
          </div>
          <button class="btn-repeat-shopping" data-id="${p.id}">
            🔄 Repetir Itens Desta Compra (${itemsList.length} itens)
          </button>
        `;

        card.querySelector('.btn-repeat-shopping').addEventListener('click', () => {
          if (confirm(`Deseja carregar os ${itemsList.length} itens desta compra como pendentes?`)) {
            Storage.repeatPurchase(p.id);
            this.loadState();
            this.closeHistoryModal();
            this.showToast(`${itemsList.length} itens carregados na lista!`);
          }
        });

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

  // --- MODAL 4: PERFIL E MODO FAMÍLIA ---
  openFamilyModal() {
    Scanner.stopCamera('Câmera pausada');
    const profile = Storage.getProfile();
    this.elProfileMemberName.value = profile.memberName;
    this.elProfileHouseCode.value = profile.houseCode;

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
        : 'Compras salvas localmente. Para somar em tempo real entre celulares, insira as chaves em js/firebase-config.js.';
    }

    this.elModalFamily.classList.remove('hidden');
  }

  closeFamilyModal() {
    this.elModalFamily.classList.add('hidden');
  }

  generateHouseCode() {
    const newCode = `CASA-${Math.floor(1000 + Math.random() * 9000)}`;
    this.elProfileHouseCode.value = newCode;
    this.showToast(`Novo código gerado: ${newCode}`);
  }

  async copyHouseCode() {
    const code = this.elProfileHouseCode.value.trim();
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      this.showToast(`Código ${code} copiado! Envie no WhatsApp da família.`);
    } catch (_) {
      prompt('Copie o código da casa:', code);
    }
  }

  saveFamilyProfile() {
    const name = this.elProfileMemberName.value.trim();
    const code = this.elProfileHouseCode.value.trim();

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
    const profile = Storage.getProfile();
    this.elFamilyBadgeText.textContent = `${profile.houseCode} (${profile.memberName})`;

    const totalCheio = this.getShelfSubtotal();
    const totalClube = this.getClubSubtotal();
    this.elLiveSubtotal.textContent = this.formatBRL(totalCheio);
    this.elLiveClubSubtotal.textContent = this.formatBRL(totalClube);
    this.elCartSubtotalInline.textContent = this.formatBRL(totalCheio);
    this.elCartClubInline.textContent = this.formatBRL(totalClube);

    const stats = Storage.getMonthlyHouseStats();
    this.elMonthlySpent.textContent = this.formatBRL(stats.totalHouse);
    this.elSummaryUserShare.textContent = `Você: ${this.formatBRL(stats.totalUser)}`;
    this.elSummaryMonthTitle.textContent = `Casa (${stats.mesLabel})`;

    this.elPendingCount.textContent = this.pendingItems.length;
    this.elCartCount.textContent = this.cartItems.length;

    // Lista "Falta Pegar" (enxuta: tocar registra preço, × exclui)
    this.elPendingList.innerHTML = '';
    if (this.pendingItems.length === 0) {
      this.elPendingList.innerHTML = '<div class="empty-state">Lista vazia. Use o + no canto se quiser planejar itens.</div>';
    } else {
      this.pendingItems.forEach(item => {
        const el = document.createElement('div');
        el.className = 'item-card';
        el.innerHTML = `
          <div class="item-left">
            <div class="item-check-circle" title="Registrar Preço e Pegar"></div>
            <div class="item-details">
              <span class="item-name">${item.name}</span>
              <span class="item-meta">${item.qty} ${item.unit || 'un'}${item.lastPrice ? ` • Ref: ${this.formatBRL(item.lastPrice)}` : ''}</span>
            </div>
          </div>
          <div class="item-right">
            <button class="btn-item-action btn-del" title="Excluir da lista" type="button">✕</button>
          </div>
        `;
        el.querySelector('.item-left').addEventListener('click', () => this.openPriceModal(item));
        el.querySelector('.btn-del').addEventListener('click', (e) => {
          e.stopPropagation();
          this.deletePendingItem(item.id);
        });
        this.elPendingList.appendChild(el);
      });
    }

    // Lista "No Carrinho" (mostra Preço Cheio e Preço com Clube quando houver)
    this.elCartList.innerHTML = '';
    if (this.cartItems.length === 0) {
      this.elCartList.innerHTML = '<div class="empty-state">Carrinho vazio. Fotografe a etiqueta no topo para começar.</div>';
    } else {
      this.cartItems.forEach(item => {
        const fullUnit = item.precoCheio ?? item.price ?? 0;
        const itemSubtotal = fullUnit * (item.qty || 1);
        const hasClub = item.precoClube && item.precoClube > 0 && item.precoClube < fullUnit;

        const el = document.createElement('div');
        el.className = 'item-card done';
        el.innerHTML = `
          <div class="item-left">
            <div class="item-check-circle" title="Devolver para pendentes">✓</div>
            <div class="item-details">
              <span class="item-name">${item.name}</span>
              ${hasClub
                ? `<div class="item-club-meta">
                     <span class="meta-full">Cheio: ${this.formatBRL(fullUnit)}</span>
                     <span class="meta-club">| Clube: ${this.formatBRL(item.precoClube)}</span>
                     <span class="meta-full">(${item.qty} ${item.unit || 'un'})</span>
                   </div>`
                : `<span class="item-meta">${item.qty} ${item.unit || 'un'} × ${this.formatBRL(fullUnit)}</span>`
              }
            </div>
          </div>
          <div class="item-right">
            <span class="item-price-tag">${this.formatBRL(itemSubtotal)}</span>
            <button class="btn-item-action btn-return" title="Voltar para pendentes" type="button">↩</button>
          </div>
        `;

        el.querySelector('.item-check-circle').addEventListener('click', (e) => {
          e.stopPropagation();
          this.moveBackToPending(item.id);
        });
        el.querySelector('.item-details').addEventListener('click', () => this.openPriceModal(item, true));
        el.querySelector('.item-price-tag').addEventListener('click', () => this.openPriceModal(item, true));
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

document.addEventListener('DOMContentLoaded', () => {
  window.app = new CarrinhoCertoApp();
});
