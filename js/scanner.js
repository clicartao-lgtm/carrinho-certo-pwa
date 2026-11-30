// js/scanner.js - Câmera ao vivo (mira OCR sem salvar fotos) e teclado numérico

export const Scanner = {
  stream: null,
  videoEl: null,
  canvasEl: null,
  statusEl: null,
  isScanning: false,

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

  // Encerra a câmera e descarta o stream de vídeo da memória
  stopCamera() {
    this.isScanning = false;
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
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

  // Extração rápida de padrão numérico de preço (R$ ou formato monetário brasileiro)
  extractPriceFromCanvas(canvas) {
    // Se houver TextDetector nativo da Shape Detection API (Chrome/Android moderno)
    if ('TextDetector' in window) {
      const detector = new window.TextDetector();
      return detector.detect(canvas).then(texts => {
        for (const item of texts) {
          const match = item.rawValue.match(/(\d+[.,]\d{2})/);
          if (match) {
            return parseFloat(match[1].replace(',', '.'));
          }
        }
        return null;
      }).catch(() => null);
    }
    // Fallback: retorna nulo para focar no teclado numérico instantâneo
    return Promise.resolve(null);
  },

  // Auxiliar para formatar centavos em moeda brasileira (1498 -> 14,98)
  formatCentsToBRL(rawDigits) {
    const cleanDigits = rawDigits.replace(/\D/g, '');
    if (!cleanDigits) return '0,00';
    const num = (parseInt(cleanDigits, 10) / 100).toFixed(2);
    return num.replace('.', ',');
  },

  parseBRLToFloat(brlString) {
    if (!brlString) return 0;
    const clean = brlString.replace(/\./g, '').replace(',', '.');
    return parseFloat(clean) || 0;
  }
};
