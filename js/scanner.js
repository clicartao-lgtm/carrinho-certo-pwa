// js/scanner.js - Câmera HD "Fotografa e Continua", OCR passada única (<1s) com Worker persistente,
// pré-processamento suave p/ etiquetas coloridas, hierarquia visual (bbox), dupla precificação e balança (TOTAL R$)

const ACRONYMS_UPPER = new Set([
  'TV', 'LG', 'LED', 'OLED', 'QLED', 'HD', 'FHD', 'UHD', '4K', '8K',
  'USB', 'HDMI', 'DVD', '5G', 'GB', 'MB', 'TB', 'PH'
]);

// Abreviações comuns de gôndola normalizadas mantendo clareza no carrinho e no caixa
const ABBREV_NORMALIZE = {
  'bisc': 'Bisc.',
  'qj': 'Queijo',
  'queij': 'Queijo',
  'muss': 'Mussarela',
  'muc': 'Mussarela',
  'mussar': 'Mussarela',
  'fat': 'Fatiado',
  'ral': 'Ralado',
  'desn': 'Desnatado',
  'semi': 'Semidesnatado',
  'arr': 'Arroz',
  'feij': 'Feijão',
  'feijao': 'Feijão',
  'req': 'Requeijão',
  'requeij': 'Requeijão',
  'requeijao': 'Requeijão',
  'pres': 'Presunto',
  'marg': 'Margarina',
  'mant': 'Manteiga',
  'det': 'Detergente',
  'deterg': 'Detergente',
  'liq': 'Líquido',
  'sab': 'Sabão',
  'sabao': 'Sabão',
  'sabon': 'Sabonete',
  'cond': 'Condensado',
  'refrig': 'Refrigerante',
  'choc': 'Chocolate',
  'mac': 'Macarrão',
  'macarrao': 'Macarrão',
  'acuc': 'Açúcar',
  'acucar': 'Açúcar',
  'caf': 'Café',
  'cafe': 'Café',
  'iog': 'Iogurte',
  'amaci': 'Amaciante',
  'desinf': 'Desinfetante',
  'hig': 'Higiênico',
  'trad': 'Tradicional',
  'acai': 'Açaí',
  'alcool': 'Álcool',
  'agua': 'Água',
  'oleo': 'Óleo',
  'pao': 'Pão',
  'limao': 'Limão',
  'maracuja': 'Maracujá',
  'guarana': 'Guaraná',
  'triangulo': 'Triângulo'
};

// Palavras curtas (<= 3 letras) legítimas em português/supermercado
const VALID_SHORT_WORDS = new Set([
  'pao', 'sal', 'cha', 'uva', 'mel', 'ovo', 'aro', 'gel', 'sol', 'luz', 'mar',
  'bom', 'boa', 'mix', 'fit', 'top', 'max', 'pro', 'kit', 'duo', 'rio', 'sul',
  'un', 'kg', 'cm', 'ml', 'lt', 'de', 'da', 'do', 'em', 'com', 'sem', 'e', 'a', 'o'
]);

// Termos de rodapé, varejo, sistema, balança e rótulos de preço descartados do nome do produto
const FOOTER_NOISE_RE = /\b(?:varejo|atacado|atacarejo|credifato|credfato|crediario|validade|val\.|venc\.?|vencimento|embalado|tara|limite|maximo|oferta|promo|promocao|clube|fidelidade|cart[aã]o|normal|cheio|desconto|economize|economia|exclusivo|vip|cliente|impostos?|ibpt|tributos?|unidade\s*r?\$|pre[cç]o\s*\/?\s*kg|r\$\s*\/?\s*kg|pre[cç]o\s*ref|total\s*r?\$|peso\s*\(?kg\)?|cod\.?|c[oó]d\.?|sku|ean|lote|plu|ncm|supermercado|hipermercado|mercado)\b/gi;

// Contextos locais de preço que devem ser IGNORADOS como preço principal (parcelamento, ref unitária, impostos, preço/kg)
const IGNORE_PRICE_LOCAL_RE = /(?:\b\d{1,2}\s*[xX]\b|\b[xX]\s*de\b|parcela|sem\s*juros|c\/\s*juros|juros|impostos?|ibpt|tributos?|aprox\.?|lei\s*12|unidade\s*r?\$|pre[cç]o\s*ref|ref\.?\s*r?\$|pre[cç]o\s*\/?\s*kg|r\$\s*\/?\s*kg|por\s*kg|p\/\s*kg|\/\s*kg|\/\s*quilo|por\s*litro|p\/\s*litro|\/\s*litro|\/\s*lt\b|\/\s*l\b|\/\s*100\s*g|\/\s*100\s*ml|\/\s*g\b|\/\s*ml\b)/i;

// Contextos de etiqueta de balança (peso, preço/kg e total R$)
const SCALE_LABEL_RE = /\b(?:total\s*(?:a\s*pagar\s*)?r?\$|pre[cç]o\s*\/?\s*kg|r\$\s*\/?\s*kg|valor\s*(?:a\s*)?pagar|peso\s*(?:\(?kg\)?|:)|tara|embalado\s*em)\b/i;
const SCALE_TOTAL_LOCAL_RE = /\b(?:total|a\s*pagar|valor\s*pagar)\b/i;
const SCALE_PER_KG_LOCAL_RE = /(?:pre[cç]o\s*\/?\s*kg|r\$\s*\/?\s*kg|por\s*kg|p\/\s*kg|\/\s*kg|\/\s*quilo)/i;

// Contextos que identificam Preço com Clube vs Preço Cheio/Normal
const CLUB_PRICE_CONTEXT_RE = /\b(?:clube|cliente\s+clube|fidelidade|meu\s+\w+|app|cart[aã]o|vip|desc(?:onto)?\s+clube|com\s+clube|exclusivo)\b/i;
const FULL_PRICE_CONTEXT_RE = /\b(?:cheio|normal|sem\s+clube|n[aã]o\s+s[oó]cio|de\s+r?\$|varejo|tradicional)\b/i;

export const Scanner = {
  stream: null,
  videoEl: null,
  canvasEl: null,
  statusEl: null,
  isScanning: false,
  tesseractWorker: null,
  workerPromise: null,
  onStateChange: null,

  init({ video, canvas, status, onStateChange = null }) {
    this.videoEl = video;
    this.canvasEl = canvas;
    this.statusEl = status;
    this.onStateChange = onStateChange;
  },

  notifyState(active, statusText = null) {
    this.isScanning = active;
    if (statusText && this.statusEl) {
      this.statusEl.textContent = statusText;
    }
    if (typeof this.onStateChange === 'function') {
      this.onStateChange(active);
    }
  },

  // Pré-aquece uma única instância persistente do Worker Tesseract ('por', PSM 11)
  warmupWorker() {
    if (this.tesseractWorker) return Promise.resolve(this.tesseractWorker);
    if (this.workerPromise) return this.workerPromise;
    if (!navigator.onLine && !window.Tesseract) return Promise.resolve(null);

    this.workerPromise = (async () => {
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
          await worker.setParameters({
            tessedit_pageseg_mode: '11',
            preserve_interword_spaces: '1'
          });
          this.tesseractWorker = worker;
          return worker;
        }
      } catch (err) {
        console.warn('Worker OCR indisponível no momento:', err);
        this.workerPromise = null;
      }
      return null;
    })();

    return this.workerPromise;
  },

  // Inicia câmera HD com foco contínuo e pré-aquece OCR
  async startCamera() {
    try {
      this.stopCameraStreamOnly();
      if (this.statusEl) this.statusEl.textContent = 'Ativando câmera...';

      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          },
          audio: false
        });
      } catch (_) {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
      }

      const track = this.stream.getVideoTracks()[0];
      if (track && typeof track.getCapabilities === 'function') {
        try {
          const caps = track.getCapabilities();
          if (caps && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
            await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
          }
        } catch (_) {
          // Segue com foco padrão caso não suportado
        }
      }

      if (this.videoEl) {
        this.videoEl.srcObject = this.stream;
        await this.videoEl.play();
      }

      this.warmupWorker();
      this.notifyState(true, 'Alinhe o título no topo e o R$ abaixo');
      return true;
    } catch (err) {
      console.warn('Câmera indisponível ou permissão negada:', err);
      this.notifyState(false, 'Câmera pausada ou sem permissão');
      return false;
    }
  },

  stopCameraStreamOnly() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
  },

  // Pausa/libera imediatamente o hardware da câmera e limpa buffers de memória
  stopCamera(statusText = 'Câmera em pausa') {
    this.stopCameraStreamOnly();
    this.clearCanvasMemory();
    this.notifyState(false, statusText);
  },

  clearCanvasMemory() {
    if (!this.canvasEl) return;
    const ctx = this.canvasEl.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    this.canvasEl.width = 0;
    this.canvasEl.height = 0;
  },

  // Mapeia exatamente a mira visível para a resolução do vídeo (object-fit: cover)
  computeReticleSourceCrop(video) {
    const vWidth = video.videoWidth || 1280;
    const vHeight = video.videoHeight || 720;

    const reticleEl = document.querySelector('.aim-reticle');
    const videoRect = video.getBoundingClientRect();

    if (reticleEl && videoRect.width > 0 && videoRect.height > 0) {
      const retRect = reticleEl.getBoundingClientRect();
      const scale = Math.max(videoRect.width / vWidth, videoRect.height / vHeight);
      const renderedW = vWidth * scale;
      const renderedH = vHeight * scale;
      const offsetX = (renderedW - videoRect.width) / 2;
      const offsetY = (renderedH - videoRect.height) / 2;

      const relX = (retRect.left - videoRect.left) + offsetX;
      const relY = (retRect.top - videoRect.top) + offsetY;

      const cropX = Math.max(0, Math.floor(relX / scale));
      const cropY = Math.max(0, Math.floor(relY / scale));
      const cropWidth = Math.min(vWidth - cropX, Math.max(80, Math.floor(retRect.width / scale)));
      const cropHeight = Math.min(vHeight - cropY, Math.max(60, Math.floor(retRect.height / scale)));

      return { cropX, cropY, cropWidth, cropHeight };
    }

    const cropWidth = Math.floor(vWidth * 0.90);
    const cropHeight = Math.floor(vHeight * 0.60);
    return {
      cropX: Math.floor((vWidth - cropWidth) / 2),
      cropY: Math.floor((vHeight - cropHeight) / 2),
      cropWidth,
      cropHeight
    };
  },

  // Captura (máx 900px largura) e aplica escala de cinza + LEVE contraste sem binarização dura (preserva 9 vs 0 e fundos amarelos/laranjas)
  captureAndPreprocessFrame() {
    if (!this.videoEl || !this.canvasEl || !this.stream) return null;

    const video = this.videoEl;
    const canvas = this.canvasEl;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const { cropX, cropY, cropWidth, cropHeight } = this.computeReticleSourceCrop(video);

    // Redimensiona mantendo proporção para no máximo 900px de largura (processamento < 1s)
    const maxW = 900;
    const scale = cropWidth > maxW ? (maxW / cropWidth) : 1;
    const dstW = Math.max(80, Math.round(cropWidth * scale));
    const dstH = Math.max(50, Math.round(cropHeight * scale));

    canvas.width = dstW;
    canvas.height = dstH;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, dstW, dstH);

    // Escala de cinza suave preservando antialiasing dos dígitos (ex: abertura do "9" em 3,29 / 6,99 / 9,69)
    const imgData = ctx.getImageData(0, 0, dstW, dstH);
    const data = imgData.data;
    const totalPixels = dstW * dstH;
    const gray = new Uint8ClampedArray(totalPixels);
    const hist = new Uint32Array(256);
    let sumLum = 0;

    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Luminância ponderada com R/G para manter fundos amarelos e laranjas claros sem estourar nem escurecer texto fino
      const lum = Math.round(0.40 * Math.max(r, g) + 0.42 * g + 0.18 * b);
      gray[p] = lum;
      hist[lum]++;
      sumLum += lum;
    }

    // Normalização suave usando percentis extremos (1% e 98%) — evita "comer" contornos ou fechar o 9 em 0
    const lowTarget = Math.floor(totalPixels * 0.01);
    const highTarget = Math.floor(totalPixels * 0.98);
    let acc = 0;
    let pLow = 0;
    let pHigh = 255;

    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= lowTarget) { pLow = v; break; }
    }
    acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= highTarget) { pHigh = v; break; }
    }

    // Amortece a normalização para preservar tons intermediários de cinza nas bordas dos dígitos
    const softLow = Math.min(48, Math.floor(pLow * 0.7));
    const softHigh = Math.max(210, pHigh);
    const span = Math.max(70, softHigh - softLow);
    const mid = Math.min(165, Math.max(105, Math.round(sumLum / Math.max(1, totalPixels))));

    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      let norm = ((gray[p] - softLow) * 255) / span;
      if (norm < 0) norm = 0;
      else if (norm > 255) norm = 255;

      // Leve aumento de contraste (1.16x) sem binarizar — mantém contornos naturais para o LSTM do Tesseract
      let gentle = mid + (norm - mid) * 1.16;
      if (gentle < 0) gentle = 0;
      else if (gentle > 255) gentle = 255;

      data[i] = gentle;
      data[i + 1] = gentle;
      data[i + 2] = gentle;
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  },

  // Captura frame e LIBERA o stream de vídeo imediatamente (Fluxo Fotografa e Continua)
  async captureAndReadOnce() {
    const canvas = this.captureAndPreprocessFrame();
    this.stopCameraStreamOnly();
    this.notifyState(false, 'Processando etiqueta...');

    if (!canvas) {
      this.notifyState(false, 'Câmera não estava pronta');
      return {
        name: '', precoCheio: null, precoClube: null,
        isScaleLabel: false, pesoKg: null, precoPorKg: null, lowConfidenceName: true
      };
    }

    try {
      const ocrData = await this.recognizeSinglePass(canvas);
      const result = this.parseStructuredLabel(ocrData, canvas.width, canvas.height);
      this.notifyState(false, 'Câmera em pausa');
      return result;
    } catch (err) {
      console.warn('Erro na leitura OCR:', err);
      this.notifyState(false, 'Câmera em pausa');
      return {
        name: '', precoCheio: null, precoClube: null,
        isScaleLabel: false, pesoKg: null, precoPorKg: null, lowConfidenceName: true
      };
    } finally {
      this.clearCanvasMemory();
    }
  },

  // Passada única: executa Tesseract.recognize() UMA única vez extraindo lines e words com bbox
  async recognizeSinglePass(canvas) {
    const worker = await this.warmupWorker();
    if (worker) {
      const { data } = await worker.recognize(canvas);
      const lines = Array.isArray(data?.lines)
        ? data.lines
            .filter(l => l && l.text && l.text.trim())
            .map(l => ({
              text: l.text.trim(),
              confidence: typeof l.confidence === 'number' ? l.confidence : (data.confidence || 70),
              bbox: l.bbox || { x0: 0, y0: 0, x1: canvas.width, y1: 24 },
              words: Array.isArray(l.words) ? l.words : []
            }))
        : [];

      if (lines.length === 0 && data?.text) {
        data.text.split('\n').map(t => t.trim()).filter(Boolean).forEach((text, i) => {
          lines.push({
            text,
            confidence: data.confidence || 70,
            bbox: { x0: 0, y0: i * 28, x1: canvas.width, y1: i * 28 + 24 },
            words: []
          });
        });
      }

      return {
        text: (data?.text || '').trim(),
        confidence: typeof data?.confidence === 'number' ? data.confidence : 70,
        lines
      };
    }

    // Fallback offline caso o Tesseract nunca tenha sido carregado em cache
    if ('TextDetector' in window) {
      const detector = new window.TextDetector();
      const blocks = await detector.detect(canvas);
      const lines = [];
      for (const b of blocks || []) {
        const val = (b.rawValue || '').trim();
        if (!val) continue;
        const box = b.boundingBox || { x: 0, y: 0, width: canvas.width, height: 24 };
        lines.push({
          text: val,
          confidence: 78,
          bbox: { x0: box.x, y0: box.y, x1: box.x + box.width, y1: box.y + box.height },
          words: []
        });
      }
      lines.sort((a, b) => a.bbox.y0 - b.bbox.y0);
      return { text: lines.map(l => l.text).join('\n'), confidence: 78, lines };
    }

    return { text: '', confidence: 0, lines: [] };
  },

  // Interpreta lines/words + bbox: extrai Preço Cheio, Preço Clube, Balança (TOTAL R$) e Descrição Principal
  parseStructuredLabel(ocrData, canvasWidth = 640, canvasHeight = 300) {
    const lines = ocrData?.lines || [];
    const fullRawText = ocrData?.text || '';
    if (lines.length === 0) {
      return {
        name: '', precoCheio: null, precoClube: null,
        isScaleLabel: false, pesoKg: null, precoPorKg: null, lowConfidenceName: true
      };
    }

    const priceResult = this.extractPricesWithScaleAndClub(lines, fullRawText, canvasWidth);
    const { name, lowConfidence } = this.extractHeadlineDescription(lines, canvasWidth, canvasHeight, ocrData.confidence);

    return {
      name,
      precoCheio: priceResult.precoCheio,
      precoClube: priceResult.precoClube,
      isScaleLabel: priceResult.isScaleLabel,
      pesoKg: priceResult.pesoKg,
      precoPorKg: priceResult.precoPorKg,
      lowConfidenceName: lowConfidence
    };
  },

  parseBrazilianPriceString(numStr) {
    if (!numStr) return NaN;
    if (numStr.includes(',')) {
      return parseFloat(numStr.replace(/\./g, '').replace(',', '.'));
    }
    return parseFloat(numStr);
  },

  // Extrai Preço (suportando balança TOTAL R$ vs PRECO/kg, milhar e Cheio vs Clube)
  extractPricesWithScaleAndClub(lines, fullRawText, canvasWidth = 640) {
    const isScaleLabel = SCALE_LABEL_RE.test(fullRawText);

    // Extrai possível peso de balança com 3 casas decimais (ex: "0,350 kg" ou "0,350")
    let pesoKg = null;
    if (isScaleLabel) {
      const weightMatch = fullRawText.match(/\b(\d{1,2}[.,]\d{3})\s*(?:kg)?\b/i);
      if (weightMatch) {
        const w = parseFloat(weightMatch[1].replace(',', '.'));
        if (!isNaN(w) && w >= 0.01 && w < 50) {
          pesoKg = Number(w.toFixed(3));
        }
      }
    }

    const brPriceRe = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})(?!\d)/gi;
    const dotPriceRe = /(?:R\$\s*)?(\d{1,3}\.\d{2})(?!\d)/gi;
    const spacedPriceRe = /\b(\d{1,3})\s+(\d{2})\b/g;

    const candidates = [];
    const perKgCandidates = [];
    const hasClubWordOverall = !isScaleLabel && CLUB_PRICE_CONTEXT_RE.test(fullRawText);

    // Localiza posição X aproximada do cabeçalho "TOTAL" / "PRECO/kg" para etiquetas de balança em tabela
    let totalHeaderX = null;
    let perKgHeaderX = null;
    if (isScaleLabel) {
      for (const lineObj of lines) {
        for (const w of (lineObj.words || [])) {
          const wt = (w.text || '').trim();
          const cx = w.bbox ? (w.bbox.x0 + w.bbox.x1) / 2 : null;
          if (cx !== null && /^total$/i.test(wt)) totalHeaderX = cx;
          if (cx !== null && /(?:pre[cç]o\/kg|r\$\/kg|\/kg)/i.test(wt)) perKgHeaderX = cx;
        }
      }
    }

    const pushCandidate = (val, lineObj, matchIndex, matchLength, hasCurrency, lineIndex) => {
      if (isNaN(val) || val < 0.05 || val >= 50000) return;

      const line = lineObj.text || '';
      const before = line.slice(Math.max(0, matchIndex - 22), matchIndex);
      const after = line.slice(matchIndex + matchLength, matchIndex + matchLength + 18);
      // Avalia contexto imediato ANTES e DEPOIS do valor (sem misturar outro preço na mesma linha)
      const beforeNoPrevNum = before.replace(/.*\d[.,]\d{2}/, '');
      const localCtx = `${beforeNoPrevNum} ${after}`;

      const isExplicitScaleTotal = SCALE_TOTAL_LOCAL_RE.test(beforeNoPrevNum);
      const isPerKgLocal = SCALE_PER_KG_LOCAL_RE.test(localCtx);

      if (isPerKgLocal) {
        perKgCandidates.push(Number(val.toFixed(2)));
        return;
      }

      // Se NÃO for explícito "TOTAL R$", rejeita contextos de parcela, imposto ou preço de referência unitário
      if (!isExplicitScaleTotal && IGNORE_PRICE_LOCAL_RE.test(localCtx)) {
        return;
      }

      // Em linhas curtas sem outro valor, também checa se toda a linha é de imposto/parcela/referência
      const decimalCountInLine = (line.match(/\d+[.,]\d{2}/g) || []).length;
      if (decimalCountInLine === 1 && !isExplicitScaleTotal && IGNORE_PRICE_LOCAL_RE.test(line)) {
        return;
      }

      const lineH = Math.max(8, (lineObj.bbox?.y1 || 20) - (lineObj.bbox?.y0 || 0));
      const box = lineObj.bbox || { x0: 0, x1: canvasWidth };
      // Estima posição X aproximada do match dentro da linha
      const frac = line.length > 0 ? (matchIndex + matchLength / 2) / line.length : 0.5;
      const estX = (box.x0 || 0) + ((box.x1 || canvasWidth) - (box.x0 || 0)) * frac;

      const isClub = !isScaleLabel && (CLUB_PRICE_CONTEXT_RE.test(localCtx) || (decimalCountInLine === 1 && CLUB_PRICE_CONTEXT_RE.test(line)));
      const isFull = !isScaleLabel && (FULL_PRICE_CONTEXT_RE.test(localCtx) || (decimalCountInLine === 1 && FULL_PRICE_CONTEXT_RE.test(line)));

      const alreadySame = candidates.some(c => Math.abs(c.val - val) < 0.001 && c.lineIndex === lineIndex);
      if (alreadySame) return;

      candidates.push({
        val: Number(val.toFixed(2)),
        height: lineH,
        estX,
        hasCurrency,
        isClub,
        isFull,
        isScaleTotal: isExplicitScaleTotal,
        lineIndex,
        score: lineH * 2 + (hasCurrency ? 25 : 0) + (isExplicitScaleTotal ? 120 : 0)
      });
    };

    lines.forEach((lineObj, lineIndex) => {
      const line = lineObj.text || '';
      if (!line) return;

      let m;
      let foundDecimalInLine = false;
      brPriceRe.lastIndex = 0;
      while ((m = brPriceRe.exec(line)) !== null) {
        const val = this.parseBrazilianPriceString(m[1]);
        const hasCur = /R\$/i.test(m[0]);
        pushCandidate(val, lineObj, m.index, m[0].length, hasCur, lineIndex);
        foundDecimalInLine = true;
      }

      if (!foundDecimalInLine) {
        dotPriceRe.lastIndex = 0;
        while ((m = dotPriceRe.exec(line)) !== null) {
          const val = parseFloat(m[1]);
          const hasCur = /R\$/i.test(m[0]);
          pushCandidate(val, lineObj, m.index, m[0].length, hasCur, lineIndex);
          foundDecimalInLine = true;
        }
      }

      if (!foundDecimalInLine && !/\d{4,}/.test(line)) {
        spacedPriceRe.lastIndex = 0;
        while ((m = spacedPriceRe.exec(line)) !== null) {
          const val = parseFloat(`${m[1]}.${m[2]}`);
          pushCandidate(val, lineObj, m.index, m[0].length, false, lineIndex);
        }
      }
    });

    if (candidates.length === 0) {
      return {
        precoCheio: null,
        precoClube: null,
        isScaleLabel,
        pesoKg,
        precoPorKg: perKgCandidates[0] || null
      };
    }

    // Deduplica valores iguais mantendo maior pontuação
    const byValue = new Map();
    for (const c of candidates) {
      const key = c.val.toFixed(2);
      const prev = byValue.get(key);
      if (!prev) {
        byValue.set(key, { ...c });
      } else {
        prev.score = Math.max(prev.score, c.score);
        prev.height = Math.max(prev.height, c.height);
        prev.isClub = prev.isClub || c.isClub;
        prev.isFull = prev.isFull || c.isFull;
        prev.isScaleTotal = prev.isScaleTotal || c.isScaleTotal;
        prev.hasCurrency = prev.hasCurrency || c.hasCurrency;
      }
    }

    const unique = Array.from(byValue.values()).sort((a, b) => b.score - a.score);

    // --- TRATAMENTO ESPECIAL DE ETIQUETA DE BALANÇA / PESO ---
    if (isScaleLabel) {
      // 1. Se algum candidato tem "TOTAL" no contexto imediato, ele vence direto
      const explicitTotal = unique.find(c => c.isScaleTotal);
      if (explicitTotal) {
        let matchedPerKg = perKgCandidates[0] || null;
        if (!matchedPerKg && pesoKg && pesoKg > 0) {
          const other = unique.find(c => c !== explicitTotal && Math.abs(c.val * pesoKg - explicitTotal.val) <= 0.25);
          if (other) matchedPerKg = other.val;
        }
        return {
          precoCheio: explicitTotal.val,
          precoClube: null,
          isScaleLabel: true,
          pesoKg,
          precoPorKg: matchedPerKg
        };
      }

      // 2. Se há peso + 2 valores em tabela (ex: PRECO/kg e TOTAL sem palavra "TOTAL" na linha de baixo), usa consistência matemática W * precoKg ≈ total!
      if (pesoKg && pesoKg > 0 && unique.length >= 2) {
        for (const candTotal of unique) {
          for (const candPerKg of unique) {
            if (candTotal === candPerKg) continue;
            if (Math.abs(candPerKg.val * pesoKg - candTotal.val) <= Math.max(0.15, candTotal.val * 0.03)) {
              return {
                precoCheio: candTotal.val,
                precoClube: null,
                isScaleLabel: true,
                pesoKg,
                precoPorKg: candPerKg.val
              };
            }
          }
        }
      }

      // 3. Se existe coluna/cabeçalho TOTAL alinhado em X ou mais à direita, prioriza o candidato mais próximo da coluna TOTAL
      if (totalHeaderX !== null && unique.length >= 2) {
        const byCol = [...unique].sort((a, b) => Math.abs(a.estX - totalHeaderX) - Math.abs(b.estX - totalHeaderX));
        const pickedTotal = byCol[0];
        let matchedPerKg = perKgCandidates[0] || null;
        if (!matchedPerKg && perKgHeaderX !== null) {
          const other = unique.filter(c => c !== pickedTotal)
            .sort((a, b) => Math.abs(a.estX - perKgHeaderX) - Math.abs(b.estX - perKgHeaderX))[0];
          if (other) matchedPerKg = other.val;
        }
        return {
          precoCheio: pickedTotal.val,
          precoClube: null,
          isScaleLabel: true,
          pesoKg,
          precoPorKg: matchedPerKg
        };
      }

      // 4. Fallback seguro de balança: pega candidato com maior score (sem classificar perKg como Clube)
      const fallbackTotal = unique.find(c => !perKgCandidates.includes(c.val)) || unique[0];
      return {
        precoCheio: fallbackTotal.val,
        precoClube: null,
        isScaleLabel: true,
        pesoKg,
        precoPorKg: perKgCandidates[0] || null
      };
    }

    // --- ETIQUETA PADRÃO (CHEIO vs CLUBE) ---
    if (unique.length === 1) {
      return {
        precoCheio: unique[0].val,
        precoClube: null,
        isScaleLabel: false,
        pesoKg: null,
        precoPorKg: null
      };
    }

    const clubLabeled = unique.filter(c => c.isClub).sort((a, b) => a.val - b.val);
    const nonClub = unique.filter(c => !c.isClub).sort((a, b) => b.val - a.val);

    if (clubLabeled.length > 0 && nonClub.length > 0) {
      const clubVal = clubLabeled[0].val;
      const fullCandidate = nonClub.find(c => c.val > clubVal) || nonClub[0];
      if (fullCandidate.val > clubVal) {
        return {
          precoCheio: fullCandidate.val,
          precoClube: clubVal,
          isScaleLabel: false,
          pesoKg: null,
          precoPorKg: null
        };
      }
    }

    const topTwo = unique.slice(0, 2);
    const high = topTwo[0].val >= topTwo[1].val ? topTwo[0] : topTwo[1];
    const low = topTwo[0].val < topTwo[1].val ? topTwo[0] : topTwo[1];

    if (low.val < high.val && (hasClubWordOverall || (low.val >= high.val * 0.45 && low.height >= 12))) {
      return {
        precoCheio: high.val,
        precoClube: low.val,
        isScaleLabel: false,
        pesoKg: null,
        precoPorKg: null
      };
    }

    return {
      precoCheio: unique[0].val,
      precoClube: null,
      isScaleLabel: false,
      pesoKg: null,
      precoPorKg: null
    };
  },

  // Seleciona a linha de título com maior altura de fonte (bbox.y1 - bbox.y0), filtrando palavras de baixa confiança e ruído lateral
  extractHeadlineDescription(lines, canvasWidth = 640, canvasHeight = 300, overallConfidence = 70) {
    if (!lines || lines.length === 0 || overallConfidence < 38) {
      return { name: '', lowConfidence: true };
    }

    const scoredLines = [];

    for (const lineObj of lines) {
      // Filtra palavras individuais de baixa confiança / ruído lateral antes de analisar a linha
      let lineText = (lineObj.text || '').trim();
      let lineConf = lineObj.confidence ?? overallConfidence;

      if (Array.isArray(lineObj.words) && lineObj.words.length > 0) {
        const goodWords = lineObj.words.filter(w => {
          const wt = (w.text || '').trim();
          if (!wt) return false;
          const wc = typeof w.confidence === 'number' ? w.confidence : lineConf;
          // Descarta fragmentos de baixa confiança (< 46) que geram lixo como "Ram Aa Wes"
          if (wc < 46) return false;
          // Descarta fragmentos pequenos colados nas bordas extremas laterais (etiqueta vizinha)
          if (w.bbox && canvasWidth > 0) {
            const wWidth = w.bbox.x1 - w.bbox.x0;
            const clippedLeft = w.bbox.x0 <= 2 && wt.length <= 3 && wWidth < 26;
            const clippedRight = w.bbox.x1 >= canvasWidth - 2 && wt.length <= 3 && wWidth < 26;
            if (clippedLeft || clippedRight) return false;
          }
          return true;
        });

        // Se mais da metade das palavras da linha foi rejeitada como ruído, descarta a linha inteira
        if (goodWords.length === 0 || (lineObj.words.length >= 2 && goodWords.length / lineObj.words.length < 0.5)) {
          continue;
        }
        lineText = goodWords.map(w => w.text.trim()).join(' ');
        const avgConf = goodWords.reduce((s, w) => s + (typeof w.confidence === 'number' ? w.confidence : lineConf), 0) / goodWords.length;
        lineConf = avgConf;
      }

      if (!lineText || lineConf < 48) continue;

      const box = lineObj.bbox || { x0: 0, y0: 0, x1: canvasWidth, y1: 20 };
      const height = Math.max(6, (box.y1 || 20) - (box.y0 || 0));
      const centerY = ((box.y0 || 0) + (box.y1 || 20)) / 2;

      // Descarta linhas que são apenas preço, rótulo de preço (Clube/Normal), parcelamento, balança ou imposto
      if (IGNORE_PRICE_LOCAL_RE.test(lineText) && !/[a-zA-ZÀ-ÿ]{4,}/.test(lineText.replace(IGNORE_PRICE_LOCAL_RE, ''))) {
        continue;
      }
      if (/\d{1,3}(?:\.\d{3})*,\d{2}/.test(lineText) && (CLUB_PRICE_CONTEXT_RE.test(lineText) || FULL_PRICE_CONTEXT_RE.test(lineText) || SCALE_LABEL_RE.test(lineText))) {
        continue;
      }

      const cleaned = this.cleanAndNormalizeHeadline(lineText, lineConf);
      if (!cleaned.text || !cleaned.isReliable) continue;

      // Hierarquia visual: maior altura de fonte na faixa do título/descrição vence
      const upperWeight = centerY <= canvasHeight * 0.65 ? 1.25 : 0.78;
      const wordBonus = cleaned.wordCount >= 2 ? 1.15 : 0.9;
      const score = height * upperWeight * wordBonus;

      scoredLines.push({
        text: cleaned.text,
        height,
        y0: box.y0 || 0,
        y1: box.y1 || 20,
        conf: lineConf,
        score
      });
    }

    if (scoredLines.length === 0) {
      return { name: '', lowConfidence: true };
    }

    scoredLines.sort((a, b) => b.score - a.score);
    const primary = scoredLines[0];

    if (primary.conf < 50) {
      return { name: '', lowConfidence: true };
    }

    // Se houver continuação imediata com altura de fonte equivalente (>= 80% do título principal), combina
    let finalText = primary.text;
    const continuation = scoredLines.find(other => {
      if (other === primary) return false;
      const isRightBelow = other.y0 >= primary.y0 && (other.y0 - primary.y1) <= primary.height * 0.95;
      const sameVisualHierarchy = other.height >= primary.height * 0.80;
      return isRightBelow && sameVisualHierarchy;
    });

    if (continuation && (finalText.length + continuation.text.length + 1) <= 48) {
      finalText = `${finalText} ${continuation.text}`;
    }

    return { name: finalText.trim(), lowConfidence: false };
  },

  // Normaliza abreviações ("BISC" -> "Bisc.", "C/" -> "c/", "UN" -> "un", "ABS.INTIMUS..." -> "Abs. Intimus...") e elimina lixo
  cleanAndNormalizeHeadline(rawLine, lineConfidence = 80) {
    let s = (rawLine || '')
      .replace(/R\$\s*\d{1,3}(?:\.\d{3})*(?:[.,]\d{2})?/gi, ' ')
      .replace(/\b\d{1,3}(?:\.\d{3})*,\d{2}\b/g, ' ')
      .replace(/\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/g, ' ')
      // Remove códigos numéricos longos (EAN/SKU > 6 dígitos) preservando quantidades como 141, 100, 500
      .replace(/\b\d{7,14}\b/g, ' ')
      .replace(/\b(?:cod|c[oó]d|sku|ean|plu|lote|ref|ncm)\s*[:.#-]?\s*[a-z0-9-]+\b/gi, ' ')
      .replace(FOOTER_NOISE_RE, ' ')
      .replace(/\b[A-Z]\+P-?\b/gi, ' ')
      .replace(/\+P-?\b/gi, ' ')
      // Separa abreviações coladas por ponto ("ABS.INTIMUS" -> "ABS. INTIMUS")
      .replace(/([a-zA-ZÀ-ÿ]{2,})\.(?=[a-zA-ZÀ-ÿ]{2,})/g, '$1. ')
      // Normaliza C/16, c/ 16 -> c/16 e C/ isolado -> c/
      .replace(/\bc\/\s*(\d+)/gi, 'c/$1')
      .replace(/\bc\/\b/gi, 'c/')
      // Normaliza medidas e contagens espaçadas ("1 L" -> "1L", "60 G" -> "60g", "9 CM" -> "9cm", "100 UN" -> "100un")
      .replace(/\b(\d+(?:[.,]\d+)?)\s*(kg|gr|g|mg|ml|lt|l|cm|mm|m|un|und|unid)\b/gi, (_, num, u) => {
        const unit = u.toLowerCase();
        const formattedNum = num.replace(',', '.');
        if (unit === 'l' || unit === 'lt') return `${formattedNum}L`;
        if (unit === 'gr') return `${formattedNum}g`;
        if (unit === 'und' || unit === 'unid') return `${formattedNum}un`;
        return `${formattedNum}${unit}`;
      })
      .replace(/[^a-zA-Z0-9áéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ."/%-\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!s) return { text: '', isReliable: false, wordCount: 0 };

    const rawTokens = s.split(' ').filter(Boolean);
    const outTokens = [];
    let droppedNoise = 0;

    for (const tok of rawTokens) {
      const cleanEdge = tok.replace(/^[-.]+|[-]+$/g, '');
      if (!cleanEdge) continue;

      // Mantém c/16 ou c/
      if (/^c\/(?:\d+)?$/i.test(cleanEdge)) {
        outTokens.push(cleanEdge.toLowerCase());
        continue;
      }
      // Polegadas (43")
      if (/^\d{1,3}"$/.test(cleanEdge)) {
        outTokens.push(cleanEdge);
        continue;
      }
      // Medidas/unidades (1L, 60g, 9cm, 100un)
      if (/^\d+(?:\.\d+)?(?:kg|g|mg|ml|L|cm|mm|m|un)$/i.test(cleanEdge)) {
        const normalizedMeasure = cleanEdge.endsWith('l') && !cleanEdge.endsWith('ml')
          ? cleanEdge.slice(0, -1) + 'L'
          : (cleanEdge.endsWith('L') ? cleanEdge : cleanEdge.toLowerCase());
        outTokens.push(normalizedMeasure);
        continue;
      }
      // Números curtos de modelo/variação/quantidade do produto (ex: 141 em Club Social 141)
      if (/^\d{1,4}$/.test(cleanEdge)) {
        outTokens.push(cleanEdge);
        continue;
      }
      // Números >= 5 dígitos sem unidade viram ruído/código
      if (/^\d{5,}$/.test(cleanEdge)) {
        droppedNoise++;
        continue;
      }

      if (/(.)\1{2,}/.test(cleanEdge.toLowerCase())) {
        droppedNoise++;
        continue;
      }

      const normNoDots = cleanEdge.replace(/\.+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const lower = normNoDots.toLowerCase();

      // Rejeita letras isoladas de 1 caractere que não sejam conectores
      if (lower.length === 1 && !['e', 'a', 'o'].includes(lower)) {
        droppedNoise++;
        continue;
      }

      // Rejeita tokens sem vogal que não sejam siglas/abreviações reconhecidas
      if (lower.length >= 2 && /[a-z]/.test(lower) && !/[aeiouy]/.test(lower) && !ABBREV_NORMALIZE[lower] && !ACRONYMS_UPPER.has(normNoDots.toUpperCase()) && !cleanEdge.endsWith('.')) {
        droppedNoise++;
        continue;
      }

      if (lower === 'un' || lower === 'und' || lower === 'unid') {
        outTokens.push('un');
        continue;
      }

      const hadDot = cleanEdge.endsWith('.');
      const upper = normNoDots.toUpperCase();

      if (ACRONYMS_UPPER.has(upper)) {
        outTokens.push(upper);
      } else if (!hadDot && ABBREV_NORMALIZE[lower]) {
        outTokens.push(ABBREV_NORMALIZE[lower]);
      } else if (['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'sem'].includes(lower)) {
        outTokens.push(lower);
      } else {
        const base = cleanEdge.replace(/\.+$/, '');
        const titled = base.charAt(0).toUpperCase() + base.slice(1).toLowerCase();
        outTokens.push(hadDot ? `${titled}.` : titled);
      }
    }

    // Remove conectores soltos nas pontas
    while (outTokens.length > 0 && ['de', 'da', 'do', 'com', 'e', 'em', 'a', 'o', 'c/'].includes(outTokens[0].toLowerCase())) {
      outTokens.shift();
    }
    while (outTokens.length > 0 && ['de', 'da', 'do', 'com', 'e', 'em', 'a', 'o', 'c/'].includes(outTokens[outTokens.length - 1].toLowerCase())) {
      outTokens.pop();
    }

    // Bloqueia sequências desconexas só de palavras muito curtas sem vocabulário real (ex: "Ram Aa Wes")
    const alphaTokens = outTokens.filter(t => /[a-zA-ZÀ-ÿ]{2,}/.test(t));
    const hasLongRealWord = alphaTokens.some(t => t.replace(/[^a-zA-ZÀ-ÿ]/g, '').length >= 4);
    const allKnownShort = alphaTokens.length > 0 && alphaTokens.every(t => {
      const k = t.replace(/\.+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      return VALID_SHORT_WORDS.has(k) || ACRONYMS_UPPER.has(k.toUpperCase()) || !!ABBREV_NORMALIZE[k];
    });

    if (alphaTokens.length === 0) {
      return { text: '', isReliable: false, wordCount: 0 };
    }
    // Se não tem nenhuma palavra >= 4 letras E não são abreviações/palavras curtas conhecidas, e confiança não for altíssima -> descarta lixo
    if (!hasLongRealWord && !allKnownShort && lineConfidence < 88) {
      return { text: '', isReliable: false, wordCount: 0 };
    }
    if (droppedNoise > alphaTokens.length && alphaTokens.length < 2) {
      return { text: '', isReliable: false, wordCount: 0 };
    }

    const finalText = outTokens.slice(0, 7).join(' ');
    return {
      text: finalText,
      isReliable: finalText.length >= 3,
      wordCount: alphaTokens.length
    };
  },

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
