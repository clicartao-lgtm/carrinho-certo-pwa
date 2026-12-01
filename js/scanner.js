// js/scanner.js - Câmera HD (mira larga sem salvar fotos), pré-processamento 2x por zona, filtro anti-ruído e resumo essencial

const SHELF_ABBREVIATIONS = {
  'qj': 'Queijo',
  'queij': 'Queijo',
  'queijo': 'Queijo',
  'muss': 'Mussarela',
  'muc': 'Mussarela',
  'mussar': 'Mussarela',
  'mussarela': 'Mussarela',
  'fat': 'Fatiado',
  'fatiad': 'Fatiado',
  'ral': 'Ralado',
  'ralad': 'Ralado',
  'int': 'Integral',
  'integ': 'Integral',
  'desn': 'Desnatado',
  'desnat': 'Desnatado',
  'semi': 'Semidesnatado',
  'semidesn': 'Semidesnatado',
  'arr': 'Arroz',
  'arz': 'Arroz',
  'feij': 'Feijão',
  'feijao': 'Feijão',
  'req': 'Requeijão',
  'requeij': 'Requeijão',
  'requeijao': 'Requeijão',
  'pres': 'Presunto',
  'presunt': 'Presunto',
  'marg': 'Margarina',
  'mant': 'Manteiga',
  'det': 'Detergente',
  'deterg': 'Detergente',
  'liq': 'Líquido',
  'liquido': 'Líquido',
  'sab': 'Sabão',
  'sabao': 'Sabão',
  'sabon': 'Sabonete',
  'cond': 'Condensado',
  'condens': 'Condensado',
  'molh': 'Molho',
  'ext': 'Extrato',
  'extr': 'Extrato',
  'refr': 'Refrigerante',
  'refrig': 'Refrigerante',
  'cer': 'Cerveja',
  'cerv': 'Cerveja',
  'choc': 'Chocolate',
  'bisc': 'Biscoito',
  'bol': 'Bolacha',
  'mac': 'Macarrão',
  'marr': 'Macarrão',
  'macarrao': 'Macarrão',
  'far': 'Farinha',
  'acuc': 'Açúcar',
  'acucar': 'Açúcar',
  'caf': 'Café',
  'cafe': 'Café',
  'iog': 'Iogurte',
  'cen': 'Cenoura',
  'bat': 'Batata',
  'tom': 'Tomate',
  'ceb': 'Cebola',
  'alf': 'Alface',
  'ban': 'Banana',
  'maca': 'Maçã',
  'carn': 'Carne',
  'frang': 'Frango',
  'peit': 'Peito',
  'lav': 'Lavar',
  'amaci': 'Amaciante',
  'amac': 'Amaciante',
  'desinf': 'Desinfetante',
  'pap': 'Papel',
  'hig': 'Higiênico',
  'higienico': 'Higiênico',
  'crem': 'Creme',
  'trad': 'Tradicional',
  'tradic': 'Tradicional',
  'acai': 'Açaí',
  'morang': 'Morango',
  'baun': 'Baunilha',
  'nat': 'Natural',
  'esp': 'Especial',
  'conc': 'Concentrado',
  'neut': 'Neutro',
  'alc': 'Álcool',
  'alcool': 'Álcool',
  'agua': 'Água',
  'oleo': 'Óleo',
  'pao': 'Pão',
  'limao': 'Limão',
  'mamao': 'Mamão',
  'maracuja': 'Maracujá',
  'guarana': 'Guaraná',
  'pessego': 'Pêssego',
  'po': 'Pó',
  'leite': 'Leite'
};

// Termos de sistema, atacarejo, embalagem genérica e promoções descartados do nome essencial
const SHELF_NOISE_WORDS = new Set([
  'supermercado', 'mercado', 'hiper', 'hipermercado', 'atacado', 'atac', 'atacarejo',
  'varejo', 'oferta', 'promo', 'promocao', 'promocional', 'clube', 'desconto', 'desc',
  'leve', 'pague', 'gratis', 'economize', 'imperdivel', 'especialidade',
  'preco', 'valor', 'val', 'validade', 'venc', 'vencimento', 'fab', 'fabricacao',
  'lote', 'cod', 'codigo', 'sku', 'ean', 'plu', 'ncm', 'barra', 'barras', 'ref',
  'un', 'und', 'unid', 'unidade', 'unidades', 'pc', 'pct', 'pcte', 'pacote',
  'cx', 'caixa', 'fd', 'fardo', 'dp', 'display', 'tp', 'pet', 'vd', 'vidro',
  'lt', 'lata', 'env', 'envelope', 'pot', 'pote', 'bd', 'bandeja', 'sc', 'saco',
  'emb', 'embalagem', 'total', 'subtotal', 'por', 'para', 'nac', 'imp', 'ind',
  'ltda', 'sa', 'uht', 'produto', 'item', 'sabor', 'tipo', 'marca', 'div', 'varios',
  'quilo', 'litro', 'litros', 'gramas'
]);

const CONNECTORS = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'sem', 'ao', 'a', 'o']);
const VOWELLESS_WHITELIST = new Set(['qj', 'kg', 'g', 'mg', 'ml', 'l', 'lt', 'tp', 'cx', 'pct', 'br', '100%']);

// Expressão para identificar preços de referência/atacado que devem ser ignorados
const REFERENCE_PRICE_CONTEXT_RE = /\b(?:por\s*kg|p\/\s*kg|\/\s*kg|\/\s*quilo|quilo|p\/\s*l\b|\/\s*l\b|\/\s*lt|\/\s*litro|por\s*litro|p\/\s*litro|\/\s*100\s*g|100\s*g\b|\/\s*100\s*ml|\/\s*g\b|\/\s*ml\b|atacado|atac\b|a\s*partir|caixa\s*c\/|fardo|levando\s+\d|acima\s+de\s+\d)/i;

export const Scanner = {
  stream: null,
  videoEl: null,
  canvasEl: null,
  statusEl: null,
  isScanning: false,
  tesseractWorker: null,
  tesseractLoading: false,
  lastCaptureRatio: { topSplit: 0.42, bottomStart: 0.35 },

  init({ video, canvas, status }) {
    this.videoEl = video;
    this.canvasEl = canvas;
    this.statusEl = status;
  },

  // Inicia a câmera HD com foco contínuo (sem salvar fotos em galeria)
  async startCamera() {
    try {
      if (this.stream) {
        this.stream.getTracks().forEach(track => track.stop());
        this.stream = null;
      }

      if (this.statusEl) this.statusEl.textContent = 'Iniciando câmera HD...';

      const hdConstraints = {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      };

      try {
        this.stream = await navigator.mediaDevices.getUserMedia(hdConstraints);
      } catch (hdErr) {
        // Fallback seguro caso o aparelho não aceite resolução HD ideal
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
      }

      // Solicita foco contínuo quando suportado pela lente do aparelho
      const videoTrack = this.stream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        try {
          const caps = videoTrack.getCapabilities();
          if (caps && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
            await videoTrack.applyConstraints({
              advanced: [{ focusMode: 'continuous' }]
            });
          }
        } catch (focusErr) {
          // Alguns dispositivos reportam capability mas ignoram applyConstraints; segue normalmente
        }
      }

      if (this.videoEl) {
        this.videoEl.srcObject = this.stream;
        await this.videoEl.play();
      }

      this.isScanning = true;
      if (this.statusEl) this.statusEl.textContent = 'Alinhe Nome no topo e R$ no centro';
      return true;
    } catch (err) {
      console.warn('Câmera indisponível ou permissão negada:', err);
      if (this.statusEl) {
        this.statusEl.textContent = 'Câmera indisponível. Digite no teclado.';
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

  clearCanvasMemory(extraCanvas = null) {
    if (extraCanvas) {
      const eCtx = extraCanvas.getContext('2d');
      if (eCtx) eCtx.clearRect(0, 0, extraCanvas.width, extraCanvas.height);
      extraCanvas.width = 0;
      extraCanvas.height = 0;
    }
    if (!this.canvasEl) return;
    const ctx = this.canvasEl.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
    this.canvasEl.width = 0;
    this.canvasEl.height = 0;
  },

  // Mapeia exatamente a área visível da mira larga sobre a resolução real do vídeo (compensando object-fit: cover)
  computeReticleSourceCrop(video) {
    const vWidth = video.videoWidth || 1280;
    const vHeight = video.videoHeight || 720;

    const reticleEl = document.querySelector('.aim-reticle.label-reticle') || document.querySelector('.aim-reticle');
    const videoRect = video.getBoundingClientRect();

    if (reticleEl && videoRect.width > 0 && videoRect.height > 0) {
      const retRect = reticleEl.getBoundingClientRect();
      // object-fit: cover escala pelo maior fator para preencher o container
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

    // Fallback proporcional à mira larga (90% largura x 56% altura)
    const cropWidth = Math.floor(vWidth * 0.90);
    const cropHeight = Math.floor(vHeight * 0.56);
    const cropX = Math.floor((vWidth - cropWidth) / 2);
    const cropY = Math.floor((vHeight - cropHeight) / 2);
    return { cropX, cropY, cropWidth, cropHeight };
  },

  // Captura o quadro colorido bruto apenas dentro da área da mira larga em memória
  captureReticleFrame() {
    if (!this.videoEl || !this.canvasEl || !this.stream) return null;

    const video = this.videoEl;
    const canvas = this.canvasEl;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const { cropX, cropY, cropWidth, cropHeight } = this.computeReticleSourceCrop(video);
    canvas.width = cropWidth;
    canvas.height = cropHeight;

    ctx.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
    return canvas;
  },

  // Pré-processamento em canvas offscreen por zona: upscale 2x + escala de cinza + contraste adaptativo + nitidez
  preprocessZoneCanvas(sourceCanvas, yStartRatio, yEndRatio) {
    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;
    const sy = Math.max(0, Math.floor(srcH * yStartRatio));
    const ey = Math.min(srcH, Math.ceil(srcH * yEndRatio));
    const sh = Math.max(16, ey - sy);

    // Upscale de 2x para melhorar legibilidade de letras pequenas e reduzir serrilhado
    const scale = 2;
    const dstW = Math.min(srcW * scale, 2400);
    const dstH = Math.min(sh * scale, 1400);

    const offCanvas = document.createElement('canvas');
    offCanvas.width = dstW;
    offCanvas.height = dstH;
    const ctx = offCanvas.getContext('2d', { willReadFrequently: true });

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, sy, srcW, sh, 0, 0, dstW, dstH);

    const imgData = ctx.getImageData(0, 0, dstW, dstH);
    const data = imgData.data;
    const totalPixels = dstW * dstH;
    const gray = new Uint8ClampedArray(totalPixels);
    const histogram = new Uint32Array(256);

    // 1. Escala de cinza (luminância perceptual)
    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      const lum = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
      gray[p] = lum;
      histogram[lum]++;
    }

    // 2. Normalização adaptativa de contraste (percentis 4% e 92% para atenuar reflexos plásticos)
    const lowTarget = Math.floor(totalPixels * 0.04);
    const highTarget = Math.floor(totalPixels * 0.92);
    let acc = 0;
    let pLow = 0;
    let pHigh = 255;

    for (let v = 0; v < 256; v++) {
      acc += histogram[v];
      if (acc >= lowTarget) {
        pLow = v;
        break;
      }
    }
    acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += histogram[v];
      if (acc >= highTarget) {
        pHigh = v;
        break;
      }
    }

    const span = Math.max(30, pHigh - pLow);
    const stretched = new Uint8ClampedArray(totalPixels);
    for (let p = 0; p < totalPixels; p++) {
      // Mapeia [pLow..pHigh] -> [0..255] com leve curva-S para destacar texto escuro em fundo claro
      let norm = ((gray[p] - pLow) * 255) / span;
      if (norm < 0) norm = 0;
      if (norm > 255) norm = 255;
      // Aumenta contraste ao redor do ponto médio (135) sem binarizar de forma destrutiva
      const boosted = 128 + (norm - 128) * 1.35;
      stretched[p] = boosted < 0 ? 0 : boosted > 255 ? 255 : boosted;
    }

    // 3. Filtro de nitidez (Unsharp / Sharpen 3x3 suave)
    const sharpened = new Uint8ClampedArray(stretched);
    for (let y = 1; y < dstH - 1; y++) {
      const row = y * dstW;
      for (let x = 1; x < dstW - 1; x++) {
        const idx = row + x;
        const val =
          stretched[idx] * 2.6 -
          0.4 * (stretched[idx - 1] + stretched[idx + 1] + stretched[idx - dstW] + stretched[idx + dstW]);
        sharpened[idx] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
    }

    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      const v = sharpened[p];
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }

    ctx.putImageData(imgData, 0, 0);
    return offCanvas;
  },

  // Carrega Tesseract.js sob demanda com suporte a português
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

  // Executa OCR em uma zona pré-processada retornando linhas estruturadas com altura/confiança
  async recognizeZone(zoneCanvas) {
    const items = [];
    let confidence = 100;
    let rawText = '';

    // 1. Shape Detection API nativa (instantânea, offline, traz boundingBox)
    if ('TextDetector' in window) {
      try {
        const detector = new window.TextDetector();
        const detected = await detector.detect(zoneCanvas);
        if (detected && detected.length > 0) {
          // Ordena de cima para baixo
          detected.sort((a, b) => (a.boundingBox?.y || 0) - (b.boundingBox?.y || 0));
          for (const block of detected) {
            const val = (block.rawValue || '').trim();
            if (val) {
              val.split('\n').forEach(sub => {
                const lineText = sub.trim();
                if (lineText) {
                  items.push({
                    text: lineText,
                    height: block.boundingBox ? block.boundingBox.height : 20,
                    y: block.boundingBox ? block.boundingBox.y : 0,
                    confidence: 80
                  });
                }
              });
            }
          }
          rawText = items.map(it => it.text).join('\n');
        }
      } catch (detectorErr) {
        console.warn('TextDetector nativo falhou, tentando Tesseract:', detectorErr);
      }
    }

    // 2. Fallback: Tesseract.js (se TextDetector não retornou nada)
    if (items.length === 0) {
      const worker = await this.ensureTesseractWorker();
      if (worker) {
        const { data } = await worker.recognize(zoneCanvas);
        rawText = (data?.text || '').trim();
        confidence = typeof data?.confidence === 'number' ? data.confidence : 70;

        if (Array.isArray(data?.lines) && data.lines.length > 0) {
          for (const line of data.lines) {
            const lineText = (line.text || '').trim();
            if (lineText) {
              const h = line.bbox ? (line.bbox.y1 - line.bbox.y0) : 20;
              const y = line.bbox ? line.bbox.y0 : 0;
              items.push({
                text: lineText,
                height: h,
                y,
                confidence: typeof line.confidence === 'number' ? line.confidence : confidence
              });
            }
          }
        } else if (rawText) {
          rawText.split('\n').forEach((lineText, idx) => {
            const trimmed = lineText.trim();
            if (trimmed) {
              items.push({ text: trimmed, height: 20, y: idx * 24, confidence });
            }
          });
        }
      }
    }

    return { items, rawText, confidence, canvasHeight: zoneCanvas.height };
  },

  // Extrai o preço unitário principal da zona central/inferior (ignorando /kg, /litro e atacado)
  extractMainPriceFromZone(zoneResult) {
    const items = zoneResult?.items || [];
    if (items.length === 0) return null;

    const priceWithCurrencyRe = /R\$\s*(\d{1,4}[.,]\d{2})/gi;
    const priceDecimalRe = /\b(\d{1,4}[.,]\d{2})\b/g;
    const priceSpacedRe = /\b(\d{1,3})\s+(\d{2})\b/g;
    const candidates = [];

    for (const item of items) {
      const line = item.text;
      // Ignora qualquer linha com contexto de preço de referência por peso/volume ou atacado
      if (REFERENCE_PRICE_CONTEXT_RE.test(line)) continue;

      const boxHeight = item.height || 20;
      const itemConf = item.confidence ?? 70;

      // 1. Prioridade máxima: com símbolo R$
      let m;
      priceWithCurrencyRe.lastIndex = 0;
      while ((m = priceWithCurrencyRe.exec(line)) !== null) {
        const val = parseFloat(m[1].replace(',', '.'));
        if (!isNaN(val) && val >= 0.05 && val < 3000) {
          candidates.push({ val, score: boxHeight * 2.2 + 40 + itemConf * 0.2 });
        }
      }

      // 2. Prioridade alta: decimal claro X,XX ou X.XX
      priceDecimalRe.lastIndex = 0;
      while ((m = priceDecimalRe.exec(line)) !== null) {
        // Ignora se vier imediatamente antes de /kg, /l, /g, /ml
        const after = line.slice(m.index + m[0].length, m.index + m[0].length + 8);
        if (/^\s*\/\s*(?:kg|g|gr|l|lt|ml)/i.test(after)) continue;

        const val = parseFloat(m[1].replace(',', '.'));
        if (!isNaN(val) && val >= 0.05 && val < 3000) {
          candidates.push({ val, score: boxHeight * 1.6 + 15 + itemConf * 0.15 });
        }
      }

      // 3. Prioridade secundária: inteiros separados de centavos por espaço em fonte gigante (ex: "14 90")
      if (!/\d{4,}/.test(line)) {
        priceSpacedRe.lastIndex = 0;
        while ((m = priceSpacedRe.exec(line)) !== null) {
          const val = parseFloat(`${m[1]}.${m[2]}`);
          if (!isNaN(val) && val >= 0.10 && val < 500) {
            candidates.push({ val, score: boxHeight * 1.1 + itemConf * 0.1 });
          }
        }
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].val;
  },

  // Limpa ruído de OCR, normaliza abreviações e condensa descrição apenas ao essencial (produto + variação/sabor + medida)
  extractEssentialNameFromZone(zoneResult) {
    const items = zoneResult?.items || [];
    const rawText = (zoneResult?.rawText || '').trim();
    const overallConf = zoneResult?.confidence ?? 70;

    if (!rawText || overallConf < 35) {
      return { name: '', lowConfidence: true };
    }

    // Junta linhas da zona superior preservando ordem de leitura
    const joined = items.length > 0
      ? items.map(it => it.text).join(' ')
      : rawText.replace(/\n+/g, ' ');

    // Passo 1: remove preços, datas, códigos prefixados, EANs/SKUs e símbolos espúrios de reflexo
    let sanitized = joined
      .replace(/R\$\s*\d+[.,]?\d*/gi, ' ')
      .replace(/\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/g, ' ')
      .replace(/\b(?:cod|cód|sku|ean|plu|lote|ref|ncm|nf)\s*[:.#-]?\s*[a-z0-9-]+\b/gi, ' ')
      .replace(/\b\d+\s*(?:un|und|unid|unidade|unidades|pct|pcte|cx|fd|fardo)\b/gi, ' ')
      // Remove números longos (EAN/SKU >= 4 dígitos) que não estejam ligados a medida
      .replace(/\b\d{4,14}(?!\s*(?:kg|g|gr|mg|ml|lt|l)\b)\b/gi, ' ')
      // Padroniza medidas coladas ou espaçadas ("500 ml" -> "500ml", "1 L" -> "1L", "1,5 l" -> "1.5L")
      .replace(/\b(\d+(?:[.,]\d+)?)\s*(kg|gr|g|mg|ml|lt|l)\b/gi, (_, num, unit) => {
        const cleanNum = num.replace(',', '.');
        const u = unit.toLowerCase();
        if (u === 'l' || u === 'lt') return `${cleanNum}L`;
        if (u === 'gr') return `${cleanNum}g`;
        return `${cleanNum}${u}`;
      })
      // Remove caracteres espúrios de OCR
      .replace(/[^a-zA-Z0-9áéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ%.\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!sanitized) return { name: '', lowConfidence: true };

    const rawTokens = sanitized.split(' ').filter(Boolean);
    let droppedNoiseCount = 0;
    const essentialWords = [];
    const seenNormalized = new Set();
    let mainMeasure = '';

    const measureTokenRe = /^\d+(?:\.\d+)?(?:kg|g|mg|ml|L)$/i;

    for (const rawTok of rawTokens) {
      const tok = rawTok.replace(/^[.-]+|[.-]+$/g, '');
      if (!tok) continue;

      // Detecta medida principal (ex: 1L, 500ml, 200g, 1kg)
      if (measureTokenRe.test(tok)) {
        if (!mainMeasure) {
          mainMeasure = tok.endsWith('l') && !tok.endsWith('ml') ? tok.slice(0, -1) + 'L' : tok;
        }
        continue;
      }

      // Remove números puros soltos (códigos curtos, páginas, etc.)
      if (/^\d+(?:[.,]\d+)?$/.test(tok)) {
        droppedNoiseCount++;
        continue;
      }

      const norm = this.stripAccents(tok).toLowerCase();

      // Ignora ruído de gôndola / embalagem / sistema
      if (SHELF_NOISE_WORDS.has(norm)) {
        continue;
      }

      // Ignora letras repetidas (ex: llll, iiii, xxxx) ou símbolos colados
      if (/(.)\1{2,}/.test(norm)) {
        droppedNoiseCount++;
        continue;
      }

      // Ignora tokens que misturam dígitos e letras aleatoriamente (ruído de reflexo, ex: a1b2c)
      if (/\d/.test(norm) && /[a-z]/.test(norm) && !/^(?:\d+%|\d+em\d+|zero|\d+(?:kg|g|mg|ml|l))$/.test(norm)) {
        droppedNoiseCount++;
        continue;
      }

      // Ignora tokens de 1 caractere que não sejam conectores válidos em posição útil
      if (norm.length === 1 && !CONNECTORS.has(norm)) {
        droppedNoiseCount++;
        continue;
      }

      // Ignora palavras de >=2 letras sem nenhuma vogal (a menos que estejam na whitelist ou mapa)
      const hasVowel = /[aeiouy]/.test(norm);
      if (norm.length >= 2 && !hasVowel && !VOWELLESS_WHITELIST.has(norm) && !SHELF_ABBREVIATIONS[norm]) {
        droppedNoiseCount++;
        continue;
      }

      // Expande abreviação conhecida ou restaura acentuação/caixa
      let displayWord = SHELF_ABBREVIATIONS[norm];
      if (!displayWord) {
        if (CONNECTORS.has(norm)) {
          displayWord = norm;
        } else {
          displayWord = tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase();
        }
      }

      const dedupKey = this.stripAccents(displayWord).toLowerCase();
      if (!CONNECTORS.has(dedupKey) && seenNormalized.has(dedupKey)) {
        continue;
      }
      seenNormalized.add(dedupKey);
      essentialWords.push(displayWord);
    }

    // Remove conectores soltos no início ou fim
    while (essentialWords.length > 0 && CONNECTORS.has(essentialWords[0].toLowerCase())) {
      essentialWords.shift();
    }
    while (essentialWords.length > 0 && CONNECTORS.has(essentialWords[essentialWords.length - 1].toLowerCase())) {
      essentialWords.pop();
    }

    // Avalia confiança/qualidade para não preencher lixo no input
    const meaningfulWords = essentialWords.filter(w => !CONNECTORS.has(w.toLowerCase()) && w.length >= 3);
    const totalConsidered = meaningfulWords.length + droppedNoiseCount;
    const noiseRatio = totalConsidered > 0 ? droppedNoiseCount / totalConsidered : 1;

    if (meaningfulWords.length === 0 || (noiseRatio > 0.6 && meaningfulWords.length < 2)) {
      return { name: '', lowConfidence: true };
    }

    // Condensa para o essencial: até 4 palavras principais (+ conectores entre elas) + medida principal
    const condensed = [];
    let nonConnectorCount = 0;
    for (const w of essentialWords) {
      const isConn = CONNECTORS.has(w.toLowerCase());
      if (!isConn) nonConnectorCount++;
      if (nonConnectorCount > 4) break;
      condensed.push(w);
    }
    while (condensed.length > 0 && CONNECTORS.has(condensed[condensed.length - 1].toLowerCase())) {
      condensed.pop();
    }

    let finalName = condensed.join(' ');
    if (mainMeasure) {
      finalName = finalName ? `${finalName} ${mainMeasure}` : '';
    }

    if (finalName.length < 3) {
      return { name: '', lowConfidence: true };
    }

    return { name: finalName, lowConfidence: false };
  },

  stripAccents(text) {
    if (!text) return '';
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  },

  // Pipeline completo em duas zonas com pré-processamento 2x e limpeza imediata de memória
  async extractLabelAndPriceFromCanvas(canvas) {
    let topZoneCanvas = null;
    let bottomZoneCanvas = null;

    try {
      // Zona Superior (0%..44%): dedicada à descrição/nome do produto
      topZoneCanvas = this.preprocessZoneCanvas(canvas, 0.0, 0.44);
      // Zona Central/Inferior (35%..100%): dedicada ao preço unitário principal
      bottomZoneCanvas = this.preprocessZoneCanvas(canvas, 0.35, 1.0);

      const topOcr = await this.recognizeZone(topZoneCanvas);
      const bottomOcr = await this.recognizeZone(bottomZoneCanvas);

      const { name, lowConfidence } = this.extractEssentialNameFromZone(topOcr);
      const price = this.extractMainPriceFromZone(bottomOcr);

      return {
        name,
        price,
        lowConfidenceName: lowConfidence,
        rawText: `${topOcr.rawText}\n---\n${bottomOcr.rawText}`.trim()
      };
    } catch (err) {
      console.warn('Erro ao processar leitura da etiqueta:', err);
      return { name: '', price: null, lowConfidenceName: true, rawText: '' };
    } finally {
      // Descarta imediatamente todos os quadros da memória (zero fotos salvas)
      this.clearCanvasMemory(topZoneCanvas);
      this.clearCanvasMemory(bottomZoneCanvas);
      this.clearCanvasMemory();
    }
  },

  // Interpreta texto bruto direto (mantido como helper utilitário)
  parseLabelAndPrice(rawText) {
    if (!rawText) return { name: '', price: null, rawText: '' };
    const lines = rawText.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
    const items = lines.map((text, idx) => ({ text, height: 24, y: idx * 28, confidence: 80 }));
    const { name } = this.extractEssentialNameFromZone({ items, rawText, confidence: 80 });
    const price = this.extractMainPriceFromZone({ items });
    return { name, price, rawText };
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
