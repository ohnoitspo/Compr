// ── Google Cloud Vision ──────────────────────────────────────────────
export const identifyCardFromImage = async (base64Image) => {
  const apiKey = process.env.REACT_APP_VISION_API_KEY;
  if (!apiKey) throw new Error('Vision API key not configured');

  const body = {
    requests: [{
      image:    { content: base64Image },
      features: [
        { type: 'TEXT_DETECTION',  maxResults: 1 },
        { type: 'LOGO_DETECTION',  maxResults: 3 },
        { type: 'LABEL_DETECTION', maxResults: 5 },
      ],
    }],
  };

  const res  = await fetch(
    `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Vision API error');

  return parseVisionResponse(data.responses[0]);
};

const parseVisionResponse = (response) => {
  const fullText = response.fullTextAnnotation?.text || '';
  const lines    = fullText.split('\n').map(l => l.trim()).filter(Boolean);

  // Extract card name (usually first or second line, largest text)
  const name = lines[0] || '';

  // Look for card number pattern (e.g. 006/198, 212/172, 080/073)
  const cardNumMatch = fullText.match(/\b(\d{2,3})\/(\d{2,3})\b/);
  const cardNumber   = cardNumMatch ? cardNumMatch[0] : '';

  // Look for PSA/BGS/CGC/TAG cert number
  const certMatch = fullText.match(/\b(\d{7,10})\b/);
  const certNumber = certMatch ? certMatch[1] : '';

  // Look for grade (PSA 10, BGS 9.5, etc.)
  const gradeMatch = fullText.match(/(PSA|BGS|CGC|TAG)\s+(10|[0-9]\.?[05]?)/i);
  const grade = gradeMatch ? `${gradeMatch[1].toUpperCase()} ${gradeMatch[2]}` : '';

  // Look for HP (indicates raw card)
  const hpMatch  = fullText.match(/(\d{2,3})\s*HP/i);
  const hp       = hpMatch ? hpMatch[1] : '';

  // Detect item type
  let itemType = 'single';
  if (grade)      itemType = 'slab';
  else if (!hp && !cardNumber) itemType = 'sealed';

  // Set name — for slabs grab card name before the grade
  const setName = extractSetName(lines);

  return {
    raw:        fullText,
    name:       cleanCardName(name, lines),
    setName,
    cardNumber,
    certNumber,
    grade,
    hp,
    itemType,
    confidence: fullText.length > 20 ? 'high' : fullText.length > 5 ? 'medium' : 'low',
  };
};

const cleanCardName = (name, lines) => {
  // Remove common noise words
  const noise = ['HP', 'GX', 'EX', 'V', 'VMAX', 'VSTAR', 'ex'];
  let clean = name.replace(/^\s+|\s+$/g, '');
  // If first line looks like a number or short noise, try second line
  if (clean.length < 3 || /^\d+$/.test(clean)) {
    clean = lines[1] || clean;
  }
  return clean;
};

const extractSetName = (lines) => {
  // Common set identifiers
  const setKeywords = ['Scarlet', 'Violet', 'Silver', 'Tempest', 'Obsidian',
    'Paradox', 'Paldea', 'Base Set', '151', 'Evolutions', 'Celebrations',
    'Darkness', 'Champion', 'Vivid', 'Battle', 'Chilling', 'Fusion', 'Lost',
    'Brilliant', 'Astral', 'Evolving', 'Crown', 'Temporal', 'Twilight',
    'Surging', 'Prismatic', 'Journey', 'Destined'];
  for (const line of lines) {
    for (const kw of setKeywords) {
      if (line.includes(kw)) return line;
    }
  }
  return '';
};

// ── PSA Cert Lookup ───────────────────────────────────────────────────
export const lookupPSACert = async (certNumber) => {
  if (!certNumber) throw new Error('No cert number');
  try {
    // PSA public lookup — no API key needed
    const res  = await fetch(
      `https://api.psacard.com/publicapi/cert/GetByCertNumber/${certNumber}`,
      { headers: { 'Accept': 'application/json' } }
    );
    if (!res.ok) throw new Error('PSA lookup failed');
    const data = await res.json();
    return {
      name:     data.PSACert?.Subject || '',
      grade:    `PSA ${data.PSACert?.CardGrade || ''}`,
      certNumber,
      set:      data.PSACert?.SetName || '',
      year:     data.PSACert?.Year || '',
    };
  } catch {
    return null;
  }
};

// ── eBay AU Browse API ────────────────────────────────────────────────
let ebayToken = null;
let tokenExpiry = 0;

const getEbayToken = async () => {
  if (ebayToken && Date.now() < tokenExpiry) return ebayToken;

  const appId  = process.env.REACT_APP_EBAY_APP_ID;
  const certId = process.env.REACT_APP_EBAY_CERT_ID;
  if (!appId || !certId) throw new Error('eBay credentials not configured');

  const credentials = btoa(`${appId}:${certId}`);
  const res = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials&scope=https://api.ebay.com/oauth/api_scope',
  });

  if (!res.ok) throw new Error('eBay auth failed');
  const data  = await res.json();
  ebayToken   = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return ebayToken;
};

export const searchEbayAU = async (query, category = '') => {
  const token = await getEbayToken();
  const params = new URLSearchParams({
    q:              `${query} ${category} pokemon tcg`.trim(),
    marketplace_ids:'EBAY_AU',
    limit:          '10',
    filter:         'conditionIds:{1000|1500|2000|2500|3000}',
  });

  const res  = await fetch(`https://api.ebay.com/buy/browse/v1/item_summary/search?${params}`, {
    headers: {
      'Authorization':       `Bearer ${token}`,
      'X-EBAY-C-MARKETPLACE-ID': 'EBAY_AU',
      'Content-Type':        'application/json',
    },
  });

  if (!res.ok) throw new Error('eBay search failed');
  const data = await res.json();

  return (data.itemSummaries || []).map(item => ({
    id:        item.itemId,
    title:     item.title,
    price:     parseFloat(item.price?.value || 0),
    currency:  item.price?.currency || 'AUD',
    condition: item.condition,
    imageUrl:  item.image?.imageUrl || '',
    url:       item.itemWebUrl,
  }));
};

export const getEbayPriceReference = async (name, set = '', grade = '') => {
  try {
    const query   = [name, set, grade].filter(Boolean).join(' ');
    const results = await searchEbayAU(query);
    if (!results.length) return null;

    const prices  = results.map(r => r.price).filter(p => p > 0).sort((a,b) => a-b);
    if (!prices.length) return null;

    const median = prices[Math.floor(prices.length / 2)];
    const lowest = prices[0];
    const avg    = prices.reduce((s,p) => s+p, 0) / prices.length;

    return { median, lowest, avg, count: prices.length, results };
  } catch {
    return null;
  }
};

// ── CSV parser for Collectr export ───────────────────────────────────
export const parseCollectrCSV = (csvText) => {
  const lines   = csvText.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCSVLine(lines[0]);

  const idx = {
    portfolio: headers.indexOf('Portfolio Name'),
    category:  headers.indexOf('Category'),
    set:       headers.indexOf('Set'),
    name:      headers.indexOf('Product Name'),
    cardNum:   headers.indexOf('Card Number'),
    rarity:    headers.indexOf('Rarity'),
    variance:  headers.indexOf('Variance'),
    grade:     headers.indexOf('Grade'),
    condition: headers.indexOf('Card Condition'),
    cost:      headers.indexOf('Average Cost Paid'),
    qty:       headers.indexOf('Quantity'),
    market:    headers.indexOf('Market Price (As of 2'),
    date:      headers.indexOf('Date Added'),
  };

  // Try fallback for market price column (partial match)
  if (idx.market === -1) {
    idx.market = headers.findIndex(h => h.startsWith('Market Price'));
  }

  return lines.slice(1).map(line => {
    const cols     = parseCSVLine(line);
    const gradeRaw = cols[idx.grade] || '';
    const cardNum  = cols[idx.cardNum] || '';
    const costRaw  = parseFloat(cols[idx.cost]) || 0;
    const mktRaw   = parseFloat(cols[idx.market]) || 0;

    // Determine item type
    let itemType = 'single';
    if (gradeRaw && gradeRaw !== 'Ungraded' && gradeRaw !== '') {
      itemType = 'slab';
    } else if (!cardNum) {
      itemType = 'sealed';
    }

    // Format grade for display e.g. "PSA 10.0 GEM-MT" → "PSA 10"
    let grade = '';
    if (itemType === 'slab') {
      const gradeMatch = gradeRaw.match(/(PSA|BGS|CGC|TAG)\s+(\d+\.?\d*)/i);
      grade = gradeMatch
        ? `${gradeMatch[1].toUpperCase()} ${parseFloat(gradeMatch[2])}`
        : gradeRaw;
    }

    return {
      portfolio:  cols[idx.portfolio] || '',
      category:   cols[idx.category]  || '',
      set:        cols[idx.set]        || '',
      name:       cols[idx.name]       || '',
      cardNumber: cardNum,
      rarity:     cols[idx.rarity]     || '',
      grade,
      condition:  cols[idx.condition]  || 'Near Mint',
      costBasis:  costRaw,
      quantity:   parseInt(cols[idx.qty]) || 1,
      marketPrice: mktRaw,
      dateAdded:  cols[idx.date]       || '',
      itemType,
      uncosted:   costRaw === 0,
    };
  }).filter(i => i.name);
};

const parseCSVLine = (line) => {
  const result = [];
  let current  = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i+1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim()); current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
};
