// ── Storage keys ────────────────────────────────────────────────────
const KEYS = {
  SESSION:      'compr_session',
  INVENTORY:    'compr_inventory',
  TRANSACTIONS: 'compr_transactions',
  SETTINGS:     'compr_settings',
};

// ── Generic helpers ──────────────────────────────────────────────────
const get = (key, fallback = null) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
};

const set = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
};

const remove = (key) => { try { localStorage.removeItem(key); } catch {} };

// ── Session ──────────────────────────────────────────────────────────
export const getSession = () => get(KEYS.SESSION, null);

export const startSession = (startingFloat) => {
  const session = {
    id:           Date.now().toString(),
    startedAt:    new Date().toISOString(),
    startingFloat: parseFloat(startingFloat) || 0,
    cashIn:        0,
    cashOut:       0,
    active:        true,
  };
  set(KEYS.SESSION, session);
  return session;
};

export const updateSessionCash = (cashIn = 0, cashOut = 0) => {
  const session = getSession();
  if (!session) return null;
  session.cashIn  += cashIn;
  session.cashOut += cashOut;
  set(KEYS.SESSION, session);
  return session;
};

export const endSession = () => {
  const session = getSession();
  if (!session) return null;
  session.active    = false;
  session.endedAt   = new Date().toISOString();
  set(KEYS.SESSION, session);
  return session;
};

export const clearSession = () => {
  remove(KEYS.SESSION);
  remove(KEYS.INVENTORY);
  remove(KEYS.TRANSACTIONS);
};

export const getCurrentFloat = () => {
  const s = getSession();
  if (!s) return 0;
  return s.startingFloat + s.cashIn - s.cashOut;
};

// ── Inventory ────────────────────────────────────────────────────────
export const getInventory = () => get(KEYS.INVENTORY, []);

export const addInventoryItem = (item) => {
  const inv = getInventory();
  const newItem = {
    ...item,
    id:          item.id || `inv_${Date.now()}_${Math.random().toString(36).substr(2,5)}`,
    addedAt:     new Date().toISOString(),
    status:      item.status || 'available',  // available | sold | traded
    source:      item.source || 'acquired',   // imported | acquired
  };
  inv.push(newItem);
  set(KEYS.INVENTORY, inv);
  return newItem;
};

export const updateInventoryItem = (id, updates) => {
  const inv = getInventory().map(i => i.id === id ? { ...i, ...updates } : i);
  set(KEYS.INVENTORY, inv);
};

export const markItemSold = (id, transactionId, salePrice) => {
  updateInventoryItem(id, {
    status:        'sold',
    soldAt:        new Date().toISOString(),
    transactionId,
    salePrice,
  });
};

export const markItemTraded = (id, transactionId) => {
  updateInventoryItem(id, {
    status:        'traded',
    tradedAt:      new Date().toISOString(),
    transactionId,
  });
};

export const getAvailableInventory = () =>
  getInventory().filter(i => i.status === 'available');

export const importInventoryFromCSV = (items) => {
  const inv = getInventory().filter(i => i.source !== 'imported');
  const imported = items.map(item => ({
    ...item,
    id:      `imp_${Date.now()}_${Math.random().toString(36).substr(2,5)}`,
    addedAt: new Date().toISOString(),
    status:  'available',
    source:  'imported',
  }));
  set(KEYS.INVENTORY, [...inv, ...imported]);
  return imported.length;
};

// ── Transactions ─────────────────────────────────────────────────────
export const getTransactions = () => get(KEYS.TRANSACTIONS, []);

export const addTransaction = (tx) => {
  const txns = getTransactions();
  const newTx = {
    ...tx,
    id:        tx.id || `tx_${Date.now()}_${Math.random().toString(36).substr(2,5)}`,
    createdAt: new Date().toISOString(),
  };
  txns.push(newTx);
  set(KEYS.TRANSACTIONS, txns);
  return newTx;
};

// ── Settings ─────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  cashPct:  80,
  tradePct: 85,
  lastCondition: 'Near Mint',
  lastCategory:  'Single',
};

export const getSettings = () => get(KEYS.SETTINGS, DEFAULT_SETTINGS);

export const updateSettings = (updates) => {
  const settings = { ...getSettings(), ...updates };
  set(KEYS.SETTINGS, settings);
  return settings;
};

// ── EOD Summary helpers ───────────────────────────────────────────────
export const getEODSummary = () => {
  const session      = getSession();
  const inventory    = getInventory();
  const transactions = getTransactions();

  const soldItems     = inventory.filter(i => i.status === 'sold');
  const tradedItems   = inventory.filter(i => i.status === 'traded');
  const acquiredToday = inventory.filter(i => i.source === 'acquired' && i.status === 'available');
  const importedSold  = inventory.filter(i => i.source === 'imported' && i.status !== 'available');

  const totalRevenue  = transactions.reduce((sum, tx) => sum + (tx.revenue || 0), 0);
  const totalCost     = transactions.reduce((sum, tx) => sum + (tx.costOfGoods || 0), 0);
  const totalCashIn   = session?.cashIn  || 0;
  const totalCashOut  = session?.cashOut || 0;
  const currentFloat  = getCurrentFloat();
  const grossProfit   = totalRevenue - totalCost;

  return {
    session,
    transactions,
    soldItems,
    tradedItems,
    acquiredToday,
    importedSold,
    totalRevenue,
    totalCost,
    totalCashIn,
    totalCashOut,
    currentFloat,
    grossProfit,
    transactionCount: transactions.length,
  };
};

// ── CSV export ────────────────────────────────────────────────────────
export const exportToCSV = () => {
  const { transactions, soldItems, tradedItems, acquiredToday, session } = getEODSummary();
  const inventory = getInventory();
  const date = new Date().toLocaleDateString('en-AU');

  // Transactions sheet
  const txHeaders = ['Date','Time','Type','Item Sold','Cost Basis (A$)','Sale Value (A$)',
    'Cash Received (A$)','Cash Paid (A$)','Trade Value In (A$)','Net Cash (A$)','Gross Profit (A$)','Notes'];
  const txRows = transactions.map(tx => [
    date,
    new Date(tx.createdAt).toLocaleTimeString('en-AU', {hour:'2-digit',minute:'2-digit'}),
    tx.type,
    tx.itemName || '',
    tx.costOfGoods || 0,
    tx.revenue || 0,
    tx.cashReceived || 0,
    tx.cashPaid || 0,
    tx.tradeValueIn || 0,
    (tx.cashReceived || 0) - (tx.cashPaid || 0),
    (tx.revenue || 0) - (tx.costOfGoods || 0),
    tx.notes || '',
  ]);

  // Collectr update checklist
  const clHeaders = ['Action','Item','Grade/Condition','Cost (A$)','Sale Value (A$)','Notes'];
  const clRows = [];

  // Red — remove from Collectr (sold/traded)
  soldItems.filter(i => i.source === 'imported').forEach(i => {
    clRows.push(['🔴 REMOVE', i.name, i.grade || i.condition, i.costBasis || 0, i.salePrice || 0, 'Sold']);
  });
  tradedItems.filter(i => i.source === 'imported').forEach(i => {
    clRows.push(['🔴 REMOVE', i.name, i.grade || i.condition, i.costBasis || 0, '', 'Traded away']);
  });

  // Green — add to Collectr (acquired today, unsold)
  acquiredToday.forEach(i => {
    clRows.push(['🟢 ADD', i.name, i.grade || i.condition, i.costBasis || 0, '', 'Acquired at show']);
  });

  // Grey — no change
  inventory.filter(i => i.source === 'imported' && i.status === 'available').forEach(i => {
    clRows.push(['⚪ NO CHANGE', i.name, i.grade || i.condition, i.costBasis || 0, '', '']);
  });

  const toCSV = (headers, rows) =>
    [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');

  return {
    transactions: toCSV(txHeaders, txRows),
    collectrUpdate: toCSV(clHeaders, clRows),
  };
};

export const downloadCSV = (content, filename) => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};
