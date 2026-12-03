// js/scanner.js - Câmera HD "Fotografa e Continua", OCR passada única (<1s) com Worker persistente,
// extração por hierarquia visual (bbox) e dupla precificação (Preço Cheio vs Preço com Clube)

const ACRONYMS_UPPER = new Set(['TV', 'LG', 'LED', 'OLED', 'QLED', 'HD', 'FHD', 'UHD', '4K', '8K', 'USB', 'HDMI', 'DVD', '5G', 'GB', 'MB', 'TB', 'PH']);

const EXPAND_WORDS = {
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
  'bisc': 'Biscoito',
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
  'guarana': 'Guaraná'
};

// Termos de rodapé, varejo, sistema, rótulos de preço e impostos descartados da descrição essencial
const FOOTER_NOISE_RE = /\b(?:varejo|atacado|atacarejo|credifato|credfato|crediario|validade|val\.|venc\.?|vencimento|limite|maximo|oferta|promo|promocao|clube|fidelidade|cart[aã]o|normal|cheio|desconto|economize|economia|exclusivo|vip|cliente|impostos?|ibpt|tributos?|unidade\s*r?\$|pre[cç]o\s*ref|cod\.?|c[oó]d\.?|sku|ean|lote|plu|ncm|supermercado|hipermercado|mercado)\b/gi;

// Contextos locais de preço que devem ser IGNORADOS (parcelamento, ref unitária, impostos)
const IGNORE_PRICE_CONTEXT_RE = /(?:\b\d{1,2}\s*[xX]\b|\b[xX]\s*de\b|parcela|sem\s*juros|c\/\s*juros|juros|impostos?|ibpt|tributos?|aprox\.?|lei\s*12|unidade\s*r?\$|pre[cç]o\s*ref|ref\.?\s*r?\$|por\s*kg|p\/\s*kg|\/\s*kg|\/\s*quilo|\bkg\b|por\s*litro|p\/\s*litro|\/\s*litro|\/\s*lt\b|\/\s*l\b|\/\s*100\s*g|\/\s*100\s*ml|\/\s*g\b|\/\s*ml\b|\blitro\b)/i;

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

      // Pré-aquece o worker em segundo plano sem bloquear a UI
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

  // Captura o quadro na memória (máx 900px de largura), aplica cinza/alto contraste p/ etiquetas brancas, amarelas e laranjas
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

    // Escala de cinza otimizada para fundo branco, amarelo e laranja promocional + alto contraste adaptativo
    const imgData = ctx.getImageData(0, 0, dstW, dstH);
    const data = imgData.data;
    const totalPixels = dstW * dstH;
    const gray = new Uint8ClampedArray(totalPixels);
    const hist = new Uint32Array(256);

    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Pondera max(R, G) para manter fundos amarelos e laranjas claros e preservar letras escuras
      const lum = Math.round(0.45 * Math.max(r, g) + 0.35 * g + 0.20 * b);
      gray[p] = lum;
      hist[lum]++;
    }

    // Percentis 4% e 88% para normalizar brilho e contraste em passada única
    const lowTarget = Math.floor(totalPixels * 0.04);
    const highTarget = Math.floor(totalPixels * 0.88);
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

    const span = Math.max(28, pHigh - pLow);
    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      let norm = ((gray[p] - pLow) * 255) / span;
      if (norm < 0) norm = 0;
      else if (norm > 255) norm = 255;

      // Contraste alto suave ao redor de 132 mantendo traços finos inteiros
      let contrasted = 128 + (norm - 128) * 1.45;
      if (contrasted < 0) contrasted = 0;
      else if (contrasted > 255) contrasted = 255;

      data[i] = contrasted;
      data[i + 1] = contrasted;
      data[i + 2] = contrasted;
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  },

  // Captura frame e LIBERA o stream de vídeo imediatamente (Fluxo Fotografa e Continua)
  async captureAndReadOnce() {
    const canvas = this.captureAndPreprocessFrame();
    // Pausa/libera imediatamente o stream após o clique para economizar bateria
    this.stopCameraStreamOnly();
    this.notifyState(false, 'Processando etiqueta...');

    if (!canvas) {
      this.notifyState(false, 'Câmera não estava pronta');
      return { name: '', precoCheio: null, precoClube: null, lowConfidenceName: true };
    }

    try {
      const ocrData = await this.recognizeSinglePass(canvas);
      const result = this.parseStructuredLabel(ocrData, canvas.height);
      this.notifyState(false, 'Câmera em pausa');
      return result;
    } catch (err) {
      console.warn('Erro na leitura OCR:', err);
      this.notifyState(false, 'Câmera em pausa');
      return { name: '', precoCheio: null, precoClube: null, lowConfidenceName: true };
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

      // Se Tesseract retornou texto sem array lines populado, cria linhas sintéticas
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

  // Interpreta lines/words + bbox: extrai Preço Cheio, Preço Clube e Descrição Essencial
  parseStructuredLabel(ocrData, canvasHeight = 300) {
    const lines = ocrData?.lines || [];
    const fullRawText = ocrData?.text || '';
    if (lines.length === 0) {
      return { name: '', precoCheio: null, precoClube: null, lowConfidenceName: true };
    }

    const { precoCheio, precoClube } = this.extractPricesWithClub(lines, fullRawText);
    const { name, lowConfidence } = this.extractHeadlineDescription(lines, canvasHeight, ocrData.confidence);

    return {
      name,
      precoCheio,
      precoClube,
      lowConfidenceName: lowConfidence
    };
  },

  // Converte string numérica BR ("1.798,00" ou "24,90" ou "24.90") para float
  parseBrazilianPriceString(numStr) {
    if (!numStr) return NaN;
    if (numStr.includes(',')) {
      return parseFloat(numStr.replace(/\./g, '').replace(',', '.'));
    }
    return parseFloat(numStr);
  },

  // Extrai Preço Cheio e Preço com Clube com suporte a milhar (ex: 1.798,00) e exclusão de parcelas/ref/impostos
  extractPricesWithClub(lines, fullRawText) {
    const candidates = [];

    // Padrão principal com milhar + vírgula ("1.798,00", "24,90") e fallback ponto decimal ("24.90")
    const brPriceRe = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})(?!\d)/gi;
    const dotPriceRe = /(?:R\$\s*)?(\d{1,3}\.\d{2})(?!\d)/gi;
    const spacedPriceRe = /\b(\d{1,3})\s+(\d{2})\b/g;

    const hasClubWordOverall = CLUB_PRICE_CONTEXT_RE.test(fullRawText);

    const pushCandidate = (val, lineObj, matchIndex, matchLength, hasCurrency, lineIndex) => {
      if (isNaN(val) || val < 0.05 || val >= 50000) return;

      const line = lineObj.text || '';
      // Janela local ao redor do valor para descartar parcelas ("10x de"), ref ("/kg", "unidade R$") e impostos
      const before = line.slice(Math.max(0, matchIndex - 24), matchIndex);
      const after = line.slice(matchIndex + matchLength, matchIndex + matchLength + 20);
      const localCtx = `${before} ${after}`;

      if (IGNORE_PRICE_CONTEXT_RE.test(localCtx) || IGNORE_PRICE_CONTEXT_RE.test(line)) {
        return;
      }

      const lineH = Math.max(8, (lineObj.bbox?.y1 || 20) - (lineObj.bbox?.y0 || 0));
      const isClub = CLUB_PRICE_CONTEXT_RE.test(localCtx) || CLUB_PRICE_CONTEXT_RE.test(line);
      const isFull = FULL_PRICE_CONTEXT_RE.test(localCtx) || FULL_PRICE_CONTEXT_RE.test(line);

      // Evita duplicar exatamente o mesmo número na mesma linha
      const alreadySame = candidates.some(c => Math.abs(c.val - val) < 0.001 && c.lineIndex === lineIndex);
      if (alreadySame) return;

      candidates.push({
        val: Number(val.toFixed(2)),
        height: lineH,
        hasCurrency,
        isClub,
        isFull,
        lineIndex,
        score: lineH * 2 + (hasCurrency ? 25 : 0)
      });
    };

    lines.forEach((lineObj, lineIndex) => {
      const line = lineObj.text || '';
      if (!line) return;

      // 1. Padrão brasileiro com milhar e vírgula
      let m;
      let foundDecimalInLine = false;
      brPriceRe.lastIndex = 0;
      while ((m = brPriceRe.exec(line)) !== null) {
        const val = this.parseBrazilianPriceString(m[1]);
        const hasCur = /R\$/i.test(m[0]);
        pushCandidate(val, lineObj, m.index, m[0].length, hasCur, lineIndex);
        foundDecimalInLine = true;
      }

      // 2. Fallback caso OCR troque vírgula por ponto ("24.90")
      if (!foundDecimalInLine) {
        dotPriceRe.lastIndex = 0;
        while ((m = dotPriceRe.exec(line)) !== null) {
          const val = parseFloat(m[1]);
          const hasCur = /R\$/i.test(m[0]);
          pushCandidate(val, lineObj, m.index, m[0].length, hasCur, lineIndex);
          foundDecimalInLine = true;
        }
      }

      // 3. Fallback caso centavos estejam separados por espaço em fonte gigante ("24 90")
      if (!foundDecimalInLine && !/\d{4,}/.test(line)) {
        spacedPriceRe.lastIndex = 0;
        while ((m = spacedPriceRe.exec(line)) !== null) {
          const val = parseFloat(`${m[1]}.${m[2]}`);
          pushCandidate(val, lineObj, m.index, m[0].length, false, lineIndex);
        }
      }
    });

    if (candidates.length === 0) {
      return { precoCheio: null, precoClube: null };
    }

    // Deduplica valores iguais mantendo o de maior score / flags combinadas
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
        prev.hasCurrency = prev.hasCurrency || c.hasCurrency;
      }
    }

    const unique = Array.from(byValue.values()).sort((a, b) => b.score - a.score);

    if (unique.length === 1) {
      return { precoCheio: unique[0].val, precoClube: null };
    }

    // Tenta identificar par explícito Cheio vs Clube
    const clubLabeled = unique.filter(c => c.isClub).sort((a, b) => a.val - b.val);
    const nonClub = unique.filter(c => !c.isClub).sort((a, b) => b.val - a.val);

    if (clubLabeled.length > 0 && nonClub.length > 0) {
      const clubVal = clubLabeled[0].val;
      const fullCandidate = nonClub.find(c => c.val > clubVal) || nonClub[0];
      if (fullCandidate.val > clubVal) {
        return { precoCheio: fullCandidate.val, precoClube: clubVal };
      }
    }

    // Se há palavra de Clube no rótulo ou dois preços destacados onde o menor está entre 45% e 99% do maior
    const topTwo = unique.slice(0, 2);
    const high = topTwo[0].val >= topTwo[1].val ? topTwo[0] : topTwo[1];
    const low = topTwo[0].val < topTwo[1].val ? topTwo[0] : topTwo[1];

    if (low.val < high.val && (hasClubWordOverall || (low.val >= high.val * 0.45 && low.height >= 12))) {
      return { precoCheio: high.val, precoClube: low.val };
    }

    return { precoCheio: unique[0].val, precoClube: null };
  },

  // Seleciona a linha de título com maior altura de fonte (bbox.y1 - bbox.y0) e condensa para o essencial
  extractHeadlineDescription(lines, canvasHeight, overallConfidence = 70) {
    if (!lines || lines.length === 0 || overallConfidence < 35) {
      return { name: '', lowConfidence: true };
    }

    const scoredLines = [];

    for (const lineObj of lines) {
      const raw = (lineObj.text || '').trim();
      if (!raw) continue;

      const box = lineObj.bbox || { x0: 0, y0: 0, x1: 100, y1: 20 };
      const height = Math.max(6, (box.y1 || 20) - (box.y0 || 0));
      const centerY = ((box.y0 || 0) + (box.y1 || 20)) / 2;
      const conf = lineObj.confidence ?? overallConfidence;

      // Descarta linhas que são apenas preço, rótulo de preço (Clube/Normal), parcelamento ou imposto/referência
      if (IGNORE_PRICE_CONTEXT_RE.test(raw) && !/[a-zA-ZÀ-ÿ]{4,}/.test(raw.replace(IGNORE_PRICE_CONTEXT_RE, ''))) {
        continue;
      }
      if (/\d{1,3}(?:\.\d{3})*,\d{2}/.test(raw) && (CLUB_PRICE_CONTEXT_RE.test(raw) || FULL_PRICE_CONTEXT_RE.test(raw))) {
        continue;
      }

      const cleaned = this.cleanAndNormalizeHeadline(raw);
      if (!cleaned.text || !cleaned.isReliable) continue;

      // Hierarquia visual: maior altura de fonte na faixa superior/principal vence sobre linhas técnicas menores
      const upperWeight = centerY <= canvasHeight * 0.65 ? 1.25 : 0.78;
      const wordBonus = cleaned.wordCount >= 2 ? 1.15 : 0.9;
      const score = height * upperWeight * wordBonus;

      scoredLines.push({
        text: cleaned.text,
        height,
        y0: box.y0 || 0,
        y1: box.y1 || 20,
        conf,
        score
      });
    }

    if (scoredLines.length === 0) {
      return { name: '', lowConfidence: true };
    }

    scoredLines.sort((a, b) => b.score - a.score);
    const primary = scoredLines[0];

    if (primary.conf < 38) {
      return { name: '', lowConfidence: true };
    }

    // Se houver continuação imediata com altura de fonte equivalente (>= 82% do título principal), combina mantendo concisão
    let finalText = primary.text;
    const continuation = scoredLines.find(other => {
      if (other === primary) return false;
      const isRightBelow = other.y0 >= primary.y0 && (other.y0 - primary.y1) <= primary.height * 0.9;
      const sameVisualHierarchy = other.height >= primary.height * 0.82;
      return isRightBelow && sameVisualHierarchy;
    });

    if (continuation && (finalText.length + continuation.text.length + 1) <= 44) {
      finalText = `${finalText} ${continuation.text}`;
    }

    return { name: finalText.trim(), lowConfidence: false };
  },

  // Normaliza abreviações coladas ("ABS.INTIMUS INT.SUPER C/16 L+P-" -> "Abs. Intimus Int. Super c/16") e limpa ruído
  cleanAndNormalizeHeadline(rawLine) {
    let s = (rawLine || '')
      // Remove preços, datas, códigos > 6 dígitos, termos de rodapé e sufixos de promoção (ex: L+P-)
      .replace(/R\$\s*\d{1,3}(?:\.\d{3})*(?:[.,]\d{2})?/gi, ' ')
      .replace(/\b\d{1,3}(?:\.\d{3})*,\d{2}\b/g, ' ')
      .replace(/\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/g, ' ')
      .replace(/\b\d{7,14}\b/g, ' ')
      .replace(/\b(?:cod|c[oó]d|sku|ean|plu|lote|ref|ncm)\s*[:.#-]?\s*[a-z0-9-]+\b/gi, ' ')
      .replace(FOOTER_NOISE_RE, ' ')
      .replace(/\b[A-Z]\+P-?\b/gi, ' ')
      .replace(/\+P-?\b/gi, ' ')
      // Separa abreviações coladas por ponto ("ABS.INTIMUS" -> "ABS. INTIMUS", "INT.SUPER" -> "INT. SUPER")
      .replace(/([a-zA-ZÀ-ÿ]{2,})\.(?=[a-zA-ZÀ-ÿ]{2,})/g, '$1. ')
      // Normaliza C/16, c/ 16 -> c/16
      .replace(/\bc\/\s*(\d+)/gi, 'c/$1')
      // Normaliza medidas espaçadas ("1 L" -> "1L", "500 ml" -> "500ml")
      .replace(/\b(\d+(?:[.,]\d+)?)\s*(kg|gr|g|mg|ml|lt|l)\b/gi, (_, num, u) => {
        const unit = u.toLowerCase();
        const formattedNum = num.replace(',', '.');
        if (unit === 'l' || unit === 'lt') return `${formattedNum}L`;
        if (unit === 'gr') return `${formattedNum}g`;
        return `${formattedNum}${unit}`;
      })
      // Preserva letras, números, ponto abreviativo, barra em c/16, aspas de polegada (43") e hífen
      .replace(/[^a-zA-Z0-9áéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ."/%-\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!s) return { text: '', isReliable: false, wordCount: 0 };

    const rawTokens = s.split(' ').filter(Boolean);
    const outTokens = [];
    let droppedNoise = 0;

    for (const tok of rawTokens) {
      const cleanEdge = tok.replace(/^[-./]+|[-/]+$/g, '');
      if (!cleanEdge) continue;

      // Mantém formatos como c/16, 43", 1L, 500ml, 200g
      if (/^c\/\d+$/i.test(cleanEdge)) {
        outTokens.push(cleanEdge.toLowerCase());
        continue;
      }
      if (/^\d{1,3}"$/.test(cleanEdge)) {
        outTokens.push(cleanEdge);
        continue;
      }
      if (/^\d+(?:\.\d+)?(?:kg|g|mg|ml|L)$/i.test(cleanEdge)) {
        const normalizedMeasure = cleanEdge.endsWith('l') && !cleanEdge.endsWith('ml')
          ? cleanEdge.slice(0, -1) + 'L'
          : cleanEdge;
        outTokens.push(normalizedMeasure);
        continue;
      }

      // Ignora números soltos aleatórios (> 2 dígitos sem unidade) ou repetição de caracteres de reflexo
      if (/^\d{3,}$/.test(cleanEdge)) {
        droppedNoise++;
        continue;
      }
      if (/(.)\1{2,}/.test(cleanEdge.toLowerCase())) {
        droppedNoise++;
        continue;
      }

      const normNoDots = cleanEdge.replace(/\.+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const lower = normNoDots.toLowerCase();

      // Rejeita tokens soltos de 1 letra (ruído de reflexo), exceto conectores no meio
      if (lower.length === 1 && !['e', 'a', 'o'].includes(lower) && !/^\d$/.test(lower)) {
        droppedNoise++;
        continue;
      }

      // Rejeita sequências sem vogais não reconhecidas (lixo de OCR)
      if (lower.length >= 2 && /[a-z]/.test(lower) && !/[aeiouy]/.test(lower) && !EXPAND_WORDS[lower] && !ACRONYMS_UPPER.has(normNoDots.toUpperCase()) && !cleanEdge.endsWith('.')) {
        droppedNoise++;
        continue;
      }

      // Formatação inteligente preservando ponto abreviativo (Abs., Int.), siglas (TV, LG) e acentos conhecidos
      const hadDot = cleanEdge.endsWith('.');
      const upper = normNoDots.toUpperCase();

      if (ACRONYMS_UPPER.has(upper)) {
        outTokens.push(upper);
      } else if (!hadDot && EXPAND_WORDS[lower]) {
        outTokens.push(EXPAND_WORDS[lower]);
      } else if (['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'sem'].includes(lower)) {
        outTokens.push(lower);
      } else {
        const base = cleanEdge.replace(/\.+$/, '');
        const titled = base.charAt(0).toUpperCase() + base.slice(1).toLowerCase();
        outTokens.push(hadDot ? `${titled}.` : titled);
      }
    }

    // Remove conectores soltos nas pontas
    while (outTokens.length > 0 && ['de', 'da', 'do', 'com', 'e', 'em', 'a', 'o'].includes(outTokens[0].toLowerCase())) {
      outTokens.shift();
    }
    while (outTokens.length > 0 && ['de', 'da', 'do', 'com', 'e', 'em', 'a', 'o'].includes(outTokens[outTokens.length - 1].toLowerCase())) {
      outTokens.pop();
    }

    const realWords = outTokens.filter(t => /[a-zA-ZÀ-ÿ]{2,}/.test(t));
    const isReliable = realWords.length > 0 && !(droppedNoise > realWords.length && realWords.length < 2);

    // Mantém essencialmente até 6 tokens claros para não poluir o card
    const finalText = outTokens.slice(0, 6).join(' ');
    return {
      text: finalText,
      isReliable: isReliable && finalText.length >= 3,
      wordCount: realWords.length
    };
  },

  // Formata centavos inteiros ("179800" -> "1.798,00")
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
