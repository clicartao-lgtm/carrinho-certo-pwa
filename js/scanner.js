// js/scanner.js - Câmera ao vivo (mira OCR sem salvar fotos) e teclado numérico

export const Scanner = {
  stream: null,
  videoEl: null,
  canvasEl: null,
  statusEl: null,
  isScanning: false,
  tesseractWorker: null,
  tesseractLoading: false,

  init({ video, canvas, status }) {
    this.videoEl = video;
    this.canvasEl = canvas;
    this.statusEl = status;
  },

  // Inicia a câmera na gôndola com a mira
  async startCamera() {
    try {
      if (this.statusEl) this.statusEl.textContent = 'Iniciando câmera...';
      
      const constraints = {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (this.videoEl) {
        this.videoEl.srcObject = this.stream;
        await this.videoEl.play();
      }
      this.isScanning = true;
      if (this.statusEl) this.statusEl.textContent = 'Alinhe a etiqueta de preço na mira';
      return true;
    } catch (err) {
      console.warn('Câmera indisponível ou permissão negada:', err);
      if (this.statusEl) {
        this.statusEl.textContent = 'Câmera não permitida. Use o teclado numérico.';
      }
      return false;
    }
  },

  // Encerra a câmera e descarta o stream de vídeo e buffer da memória
  stopCamera() {
    this.isScanning = false;
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    this.clearCanvasMemory();
  },

  clearCanvasMemory() {
    if (!this.canvasEl) return;
    const ctx = this.canvasEl.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
    this.canvasEl.width = 0;
    this.canvasEl.height = 0;
  },

  // Captura o quadro apenas dentro da área da mira para leitura rápida em memória e descarta
  captureReticleFrame() {
    if (!this.videoEl || !this.canvasEl || !this.stream) return null;

    const video = this.videoEl;
    const canvas = this.canvasEl;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    // Dimensões do vídeo real
    const vWidth = video.videoWidth || 640;
    const vHeight = video.videoHeight || 480;

    // Região central correspondente à mira (retângulo fino para preço)
    const cropWidth = Math.floor(vWidth * 0.75);
    const cropHeight = Math.floor(vHeight * 0.22);
    const cropX = Math.floor((vWidth - cropWidth) / 2);
    const cropY = Math.floor((vHeight - cropHeight) / 2);

    canvas.width = cropWidth;
    canvas.height = cropHeight;

    // Desenha na memória apenas o recorte da etiqueta
    ctx.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);

    // Binarização e alto contraste em memória para facilitar leitura de números
    const imgData = ctx.getImageData(0, 0, cropWidth, cropHeight);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const avg = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
      // Limiar simples de contraste
      const val = avg > 120 ? 255 : 0;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
    ctx.putImageData(imgData, 0, 0);

    return canvas;
  },

  // Interpreta texto bruto de etiqueta de preço (ex: "R$ 14,98", "14.98", "14 98")
  parsePriceText(rawText) {
    if (!rawText) return null;
    const normalized = rawText.replace(/\s+/g, ' ').trim();
    // Padrão clássico com vírgula ou ponto: 14,98 ou 1.234,56
    const decimalMatch = normalized.match(/(\d{1,4}[.,]\d{2})/);
    if (decimalMatch) {
      const val = parseFloat(decimalMatch[1].replace(',', '.'));
      if (!isNaN(val) && val > 0 && val < 10000) return val;
    }
    // Padrão comum em etiquetas grandes onde reais e centavos ficam separados por espaço: "14 98"
    const spacedMatch = normalized.match(/\b(\d{1,3})\s+(\d{2})\b/);
    if (spacedMatch) {
      const val = parseFloat(`${spacedMatch[1]}.${spacedMatch[2]}`);
      if (!isNaN(val) && val > 0 && val < 1000) return val;
    }
    return null;
  },

  // Carrega Tesseract.js sob demanda apenas se o navegador não tiver TextDetector nativo
  async ensureTesseractWorker() {
    if (this.tesseractWorker) return this.tesseractWorker;
    if (this.tesseractLoading || !navigator.onLine) return null;

    this.tesseractLoading = true;
    try {
      if (!window.Tesseract) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }
      if (window.Tesseract) {
        const worker = await window.Tesseract.createWorker('eng');
        await worker.setParameters({
          tessedit_char_whitelist: '0123456789.,R$ '
        });
        this.tesseractWorker = worker;
        return worker;
      }
    } catch (err) {
      console.warn('OCR local via Tesseract indisponível offline:', err);
    } finally {
      this.tesseractLoading = false;
    }
    return null;
  },

  // Extração rápida de padrão numérico de preço (nunca salva arquivo; descarta frame ao final)
  async extractPriceFromCanvas(canvas) {
    try {
      // 1. Tenta Shape Detection API nativa (zero rede, instantânea)
      if ('TextDetector' in window) {
        const detector = new window.TextDetector();
        const texts = await detector.detect(canvas);
        for (const item of texts) {
          const parsed = this.parsePriceText(item.rawValue);
          if (parsed) return parsed;
        }
      }

      // 2. Fallback: Tesseract.js local no navegador (caso disponível)
      const worker = await this.ensureTesseractWorker();
      if (worker) {
        const { data: { text } } = await worker.recognize(canvas);
        const parsed = this.parsePriceText(text);
        if (parsed) return parsed;
      }

      return null;
    } catch (err) {
      console.warn('Erro ao processar leitura da etiqueta:', err);
      return null;
    } finally {
      // Garante descarte imediato do frame da memória após leitura
      this.clearCanvasMemory();
    }
  },

  // Auxiliar para formatar centavos em moeda brasileira (1498 -> 14,98)
  formatCentsToBRL(rawDigits) {
    const cleanDigits = rawDigits.replace(/\D/g, '');
    if (!cleanDigits) return '0,00';
    const num = parseInt(cleanDigits, 10) / 100;
    return num.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  parseBRLToFloat(brlString) {
    if (!brlString) return 0;
    const clean = brlString.replace(/\./g, '').replace(',', '.');
    return parseFloat(clean) || 0;
  }
};
