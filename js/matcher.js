// js/matcher.js - Motor de Vinculação Offline em 3 Níveis (Etiqueta x Lista de Pendentes)

// Dicionário de abreviações e termos comuns em etiquetas de gôndola de supermercados brasileiros
const ABBREVIATIONS_MAP = {
  'qj': 'queijo',
  'queij': 'queijo',
  'muss': 'mussarela',
  'muç': 'mussarela',
  'mussar': 'mussarela',
  'fat': 'fatiado',
  'fatiad': 'fatiado',
  'ral': 'ralado',
  'ralad': 'ralado',
  'int': 'integral',
  'integ': 'integral',
  'desn': 'desnatado',
  'desnat': 'desnatado',
  'semi': 'semidesnatado',
  'arr': 'arroz',
  'arz': 'arroz',
  'feij': 'feijao',
  'feijão': 'feijao',
  'req': 'requeijao',
  'requeij': 'requeijao',
  'pres': 'presunto',
  'presunt': 'presunto',
  'marg': 'margarina',
  'mant': 'manteiga',
  'det': 'detergente',
  'sab': 'sabao',
  'cond': 'condensado',
  'leite cond': 'leite condensado',
  'molh': 'molho',
  'ext': 'extrato',
  'refr': 'refrigerante',
  'cer': 'cerveja',
  'choc': 'chocolate',
  'bisc': 'biscoito',
  'bol': 'bolacha',
  'mac': 'macarrao',
  'marr': 'macarrao',
  'far': 'farinha',
  'acuc': 'acucar',
  'ac': 'acucar',
  'caf': 'cafe',
  'iog': 'iogurte',
  'cen': 'cenoura',
  'bat': 'batata',
  'tom': 'tomate',
  'ceb': 'cebola',
  'alf': 'alface',
  'ban': 'banana',
  'maca': 'maca',
  'ov': 'ovo',
  'carn': 'carne',
  'frang': 'frango',
  'peit': 'peito',
  'lav': 'lavar',
  'amaci': 'amaciante',
  'desinf': 'desinfetante',
  'pap': 'papel',
  'hig': 'higienico',
  'crem': 'creme'
};

// Conectores e unidades ignorados na comparação
const STOP_WORDS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'para', 'sem', 'tipo', 'marca',
  'pct', 'pcte', 'cx', 'un', 'und', 'kg', 'g', 'gr', 'ml', 'l', 'lt', 'litro', 'litros',
  'trad', 'tradicional', 'especial', 'premium', 'tp'
]);

export const Matcher = {
  /**
   * Normaliza texto removendo acentos, pontuação, unidades, conectores e expandindo abreviações
   */
  normalize(text) {
    if (!text) return '';
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // remove diacríticos/acentos
      .replace(/[^a-z0-9\s]/g, ' ')   // remove pontuação
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|gr|ml|l|lt|un|und|cm|m)\b/g, ' ') // remove gramaturas (ex: 200g, 1l)
      .replace(/\s+/g, ' ')
      .trim();
  },

  /**
   * Extrai tokens canônicos aplicando expansão de abreviações e singularização simples
   */
  tokenize(text) {
    const clean = this.normalize(text);
    if (!clean) return [];

    const words = clean.split(' ').filter(Boolean);
    const tokens = [];

    for (let word of words) {
      if (STOP_WORDS.has(word)) continue;
      if (/^\d+$/.test(word)) continue; // ignora números puros na tokenização de nome

      // Expande abreviação se existir
      if (ABBREVIATIONS_MAP[word]) {
        word = ABBREVIATIONS_MAP[word];
      }

      // Singularização simples (ex: tomates -> tomate, queijos -> queijo)
      if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) {
        word = word.slice(0, -1);
      }

      tokens.push(word);
    }

    return tokens;
  },

  /**
   * Calcula a similaridade entre os tokens da etiqueta de gôndola e o item da lista
   * Retorna score de 0 a 1
   */
  calculateSimilarity(labelTokens, itemTokens) {
    if (!labelTokens.length || !itemTokens.length) return 0;

    let matches = 0;
    for (const itemToken of itemTokens) {
      // Correspondência exata ou prefixo relevante
      const found = labelTokens.some(labelToken => {
        return (
          labelToken === itemToken ||
          (labelToken.length >= 4 && itemToken.startsWith(labelToken)) ||
          (itemToken.length >= 4 && labelToken.startsWith(itemToken))
        );
      });
      if (found) matches++;
    }

    // O score é fortemente ponderado pelo percentual de palavras da lista atendidas
    const itemCoverage = matches / itemTokens.length;
    return itemCoverage;
  },

  /**
   * Motor de Vinculação em 3 Níveis
   * @param {string} labelText - Nome lido da etiqueta de gôndola
   * @param {Array} pendingItems - Itens pendentes atuais ({ id, name, qty, ... })
   * @returns {Object} { level: 1|2|3, bestMatch: item|null, candidates: [item, ...], confidence: number }
   */
  match(labelText, pendingItems = []) {
    if (!labelText || !pendingItems.length) {
      return { level: 3, bestMatch: null, candidates: [], confidence: 0 };
    }

    const labelTokens = this.tokenize(labelText);
    if (!labelTokens.length) {
      return { level: 3, bestMatch: null, candidates: [], confidence: 0 };
    }

    const scored = [];

    for (const item of pendingItems) {
      const itemTokens = this.tokenize(item.name);
      const similarity = this.calculateSimilarity(labelTokens, itemTokens);

      if (similarity > 0.45) {
        scored.push({ item, score: similarity });
      }
    }

    // Ordena pelo maior score
    scored.sort((a, b) => b.score - a.score);

    // Nível 3: Nenhuma correspondência relevante
    if (scored.length === 0) {
      return { level: 3, bestMatch: null, candidates: [], confidence: 0 };
    }

    const top = scored[0];
    const second = scored[1] || null;

    // Nível 1: Correspondência clara com um único item pendente
    // (ex: score alto >= 0.75 e sem segundo candidato próximo, ou apenas 1 candidato)
    if (top.score >= 0.75 && (!second || (top.score - second.score) >= 0.3)) {
      return {
        level: 1,
        bestMatch: top.item,
        candidates: [top.item],
        confidence: top.score
      };
    }

    // Nível 2: Dúvida ou mais de um candidato semelhante
    // (ex: lista tem "Leite Integral" e "Leite Desnatado")
    const candidates = scored.slice(0, 3).map(s => s.item);
    return {
      level: 2,
      bestMatch: top.item,
      candidates: candidates,
      confidence: top.score
    };
  }
};
