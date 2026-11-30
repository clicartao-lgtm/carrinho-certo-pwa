// js/scanner.js - Câmera ao vivo (mira OCR sem salvar fotos), leitura simultânea de nome/preço e teclado numérico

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
      if (this.statusEl) this.statusEl.textContent = 'Enquadre a etiqueta (nome e preço) na mira';
      return true;
    } catch (err) {
      console.warn('Câmera indisponível ou permissão negada:', err);
      if (this.statusEl) {
        this.statusEl.textContent = 'Câmera não permitida. Digite no teclado.';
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

    // Região central correspondente à mira ampliada (engloba Nome do Produto no topo e Preço na base)
    const cropWidth = Math.floor(vWidth * 0.86);
    const cropHeight = Math.floor(vHeight * 0.44);
    const cropX = Math.floor((vWidth - cropWidth) / 2);
    const cropY = Math.floor((vHeight - cropHeight) / 2);

    canvas.width = cropWidth;
    canvas.height = cropHeight;

    // Desenha na memória apenas o recorte da etiqueta de gôndola
    ctx.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);

    // Contraste otimizado em memória para facilitar leitura de letras e números
    const imgData = ctx.getImageData(0, 0, cropWidth, cropHeight);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const avg = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
      // Limiar suave de contraste sem perder traços de letras finas
      const val = avg > 115 ? 255 : 20;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
    ctx.putImageData(imgData, 0, 0);

    return canvas;
  },

  // Interpreta texto bruto e extrai simultaneamente Nome do Produto e Preço Unitário
  parseLabelAndPrice(rawText) {
    if (!rawText) return { name: '', price: null, rawText: '' };

    const cleanRaw = rawText.replace(/\r/g, '').trim();
    const lines = cleanRaw.split('\n').map(l => l.trim()).filter(Boolean);

    let detectedPrice = null;
    const nameCandidates = [];

    // Expressões para detectar preços
    const priceWithCurrencyRegex = /R\$\s*(\d{1,4}[.,]\d{2})/i;
    const priceDecimalRegex = /\b(\d{1,4}[.,]\d{2})\b/;
    const priceSpacedRegex = /\b(\d{1,3})\s+(\d{2})\b/;

    // Termos de ruído de gôndola que não são o nome do produto
    const noiseWordsRegex = /^(supermercado|mercado|atacado|hiper|oferta|promocao|preco|valor|val|validade|venc|fab|fabricacao|lote|cod|codigo|barra|barras|unidade|emb|embalagem|total|subtotal)$/i;
    const barcodeRegex = /^\d{7,14}$/;
    const dateRegex = /^\d{2}[/.-]\d{2}(?:[/.-]\d{2,4})?$/;

    for (const line of lines) {
      // 1. Tenta extrair preço da linha
      if (!detectedPrice) {
        const curMatch = line.match(priceWithCurrencyRegex);
        if (curMatch) {
          const val = parseFloat(curMatch[1].replace(',', '.'));
          if (!isNaN(val) && val > 0 && val < 5000) detectedPrice = val;
        } else {
          const decMatch = line.match(priceDecimalRegex);
          if (decMatch && !line.toLowerCase().includes('/kg') && !line.toLowerCase().includes('por')) {
            const val = parseFloat(decMatch[1].replace(',', '.'));
            if (!isNaN(val) && val > 0 && val < 5000) detectedPrice = val;
          } else {
            const spMatch = line.match(priceSpacedRegex);
            if (spMatch && !line.match(/\d{4}/)) { // evita confundir anos como 2026
              const val = parseFloat(`${spMatch[1]}.${spMatch[2]}`);
              if (!isNaN(val) && val > 0 && val < 500) detectedPrice = val;
            }
          }
        }
      }

      // 2. Extrai linhas que contêm letras significativas para compor o nome/tipo
      const lettersCount = (line.match(/[a-zA-ZáéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ]/g) || []).length;
      if (lettersCount >= 3) {
        // Remove trechos de preço ou códigos da linha de nome
        const cleanLine = line
          .replace(/R\$\s*\d+[.,]?\d*/gi, '')
          .replace(/\b\d{8,14}\b/g, '')
          .replace(/\b\d+[/.-]\d+[/.-]?\d*\b/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        if (cleanLine.length >= 3 && !noiseWordsRegex.test(cleanLine) && !barcodeRegex.test(cleanLine) && !dateRegex.test(cleanLine)) {
          nameCandidates.push(cleanLine);
        }
      }
    }

    // Formata o nome final encontrado
    let finalName = '';
    if (nameCandidates.length > 0) {
      // Pega a linha mais descritiva (geralmente a primeira ou a mais longa)
      const bestLine = nameCandidates.reduce((a, b) => (b.length > a.length && b.length <= 40 ? b : a), nameCandidates[0]);
      finalName = this.formatTitleCase(bestLine);
    }

    return {
      name: finalName,
      price: detectedPrice,
      rawText: cleanRaw
    };
  },

  formatTitleCase(text) {
    if (!text) return '';
    return text
      .toLowerCase()
      .split(' ')
      .map(w => w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w)
      .join(' ');
  },

  // Carrega Tesseract.js sob demanda com suporte a texto completo (letras e números)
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
        const worker = await window.Tesseract.createWorker('por');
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

  // Extração simultânea de Nome/Tipo + Preço da etiqueta (sem salvar nenhuma foto)
  async extractLabelAndPriceFromCanvas(canvas) {
    try {
      let combinedText = '';

      // 1. Tenta Shape Detection API nativa do navegador (instantânea, offline, zero rede)
      if ('TextDetector' in window) {
        try {
          const detector = new window.TextDetector();
          const texts = await detector.detect(canvas);
          if (texts && texts.length > 0) {
            combinedText = texts.map(t => t.rawValue).join('\n');
          }
        } catch (detectorErr) {
          console.warn('TextDetector nativo falhou, tentando fallback:', detectorErr);
        }
      }

      // 2. Fallback: Tesseract.js (se TextDetector não retornou nada ou não existir)
      if (!combinedText) {
        const worker = await this.ensureTesseractWorker();
        if (worker) {
          const { data: { text } } = await worker.recognize(canvas);
          combinedText = text;
        }
      }

      const result = this.parseLabelAndPrice(combinedText);
      return result;
    } catch (err) {
      console.warn('Erro ao processar leitura da etiqueta:', err);
      return { name: '', price: null, rawText: '' };
    } finally {
      // Descarta imediatamente o quadro de memória do canvas
      this.clearCanvasMemory();
    }
  },

  // Mantido para retrocompatibilidade
  async extractPriceFromCanvas(canvas) {
    const res = await this.extractLabelAndPriceFromCanvas(canvas);
    return res.price;
  },

  // Auxiliar para formatar centavos em moeda brasileira (1498 -> 14,98)
  formatCentsToBRL(rawDigits) {
    const cleanDigits = (rawDigits || '').toString().replace(/\D/g, '');
    if (!cleanDigits) return '0,00';
    const num = parseInt(cleanDigits, 10) / 100;
    return num.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  parseBRLToFloat(brlString) {
    if (!brlString) return 0;
    const clean = brlString.toString().replace(/\./g, '').replace(',', '.');
    return parseFloat(clean) || 0;
  }
};
