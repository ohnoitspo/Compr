import React, { useState, useContext } from 'react';
import { AppContext } from '../App';
import { getSettings, updateSettings, addTransaction,
         updateSessionCash, addInventoryItem, getAvailableInventory,
         markItemSold, markItemTraded } from '../utils/storage';
import { getEbayPriceReference } from '../utils/api';
import CameraScanner from './CameraScanner';
import OfferScreen   from './OfferScreen';
import ScrollWheel   from './ScrollWheel';

const TYPES = [
  { id: 'buy',   label: '📥 Buy',   desc: 'Purchase cards from customer' },
  { id: 'sale',  label: '💰 Sale',  desc: 'Sell from your inventory' },
  { id: 'trade', label: '🔄 Trade', desc: 'Swap cards (with optional cash)' },
];
const CONDITIONS = ['Near Mint','Lightly Played','Moderately Played','Heavily Played','Damaged','New/Sealed','Graded'];
const GRADERS    = ['PSA','BGS','CGC','TAG'];
const GRADES     = ['10','9.5','9','8.5','8','7','6','5','4','3','2','1'];

export default function NewTransaction() {
  const { showToast, isOnline, setPage } = useContext(AppContext);
  const settings = getSettings();

  // Flow state
  const [step,       setStep]      = useState('type');   // type | item | payment | tradeins | confirm
  const [showCamera, setShowCamera]= useState(false);
  const [showOffer,  setShowOffer] = useState(false);

  // Transaction data
  const [txType,     setTxType]    = useState('buy');
  const [itemName,   setItemName]  = useState('');
  const [itemSet,    setItemSet]   = useState('');
  const [itemGrade,  setItemGrade] = useState('');
  const [itemCond,   setItemCond]  = useState(settings.lastCondition || 'Near Mint');
  const [itemType,   setItemType]  = useState('single'); // single | slab | sealed
  const [refPrice,   setRefPrice]  = useState('');
  const [costBasis,  setCostBasis] = useState('');
  const [cashPct,    setCashPct]   = useState(settings.cashPct  || 80);
  const [tradePct,   setTradePct]  = useState(settings.tradePct || 85);
  const [salePrice,  setSalePrice] = useState('');
  const [cashIn,     setCashIn]    = useState('');
  const [cashOut,    setCashOut]   = useState('');
  const [tradeValIn, setTradeValIn]= useState('');
  const [notes,      setNotes]     = useState('');
  const [tradeIns,   setTradeIns]  = useState([]);  // cards received
  const [loading,    setLoading]   = useState(false);
  const [ebayData,   setEbayData]  = useState(null);

  // Selected item from inventory (for sales/trades)
  const [selectedInvItem, setSelectedInvItem] = useState(null);
  const [showInvPicker,   setShowInvPicker]   = useState(false);

  const ref   = parseFloat(refPrice)  || 0;
  const cash  = parseFloat(cashIn)    || 0;
  const paid  = parseFloat(cashOut)   || 0;
  const tval  = parseFloat(tradeValIn)|| 0;
  const sale  = parseFloat(salePrice) || 0;
  const cost  = parseFloat(costBasis) || selectedInvItem?.costBasis || 0;

  const netCash   = cash - paid;
  const revenue   = txType === 'buy'   ? 0
                  : txType === 'sale'  ? sale
                  : tval + cash;      // trade: value of items given away
  const profit    = revenue - cost;

  // ── Camera result ──────────────────────────────────────────────────
  const handleScanResult = async (result) => {
    setShowCamera(false);
    if (result.name) setItemName(result.name);
    if (result.setName) setItemSet(result.setName);
    if (result.grade)   { setItemGrade(result.grade); setItemType('slab'); }
    if (result.itemType) setItemType(result.itemType);

    // Auto-search eBay if online
    if (isOnline && result.name) {
      setLoading(true);
      try {
        const data = await getEbayPriceReference(result.name, result.setName, result.grade);
        if (data) {
          setEbayData(data);
          setRefPrice(data.median.toFixed(2));
        }
      } catch {}
      setLoading(false);
    }
  };

  // ── eBay lookup ────────────────────────────────────────────────────
  const lookupEbay = async () => {
    if (!itemName || !isOnline) return;
    setLoading(true);
    try {
      const data = await getEbayPriceReference(itemName, itemSet, itemGrade);
      if (data) {
        setEbayData(data);
        setRefPrice(data.median.toFixed(2));
        showToast(`eBay AU: A$${data.median.toFixed(2)} median (${data.count} listings)`, 'success');
      } else {
        showToast('No eBay AU listings found', 'error');
      }
    } catch { showToast('eBay lookup failed', 'error'); }
    setLoading(false);
  };

  // ── Add trade-in card ──────────────────────────────────────────────
  const addTradeIn = () => {
    setTradeIns(prev => [...prev, {
      id:        `ti_${Date.now()}`,
      name:      '',
      condition: 'Near Mint',
      grade:     '',
      marketValue: '',
      offerValue: '',
    }]);
  };

  const updateTradeIn = (id, field, value) => {
    setTradeIns(prev => prev.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const removeTradeIn = (id) => {
    setTradeIns(prev => prev.filter(t => t.id !== id));
  };

  // ── Complete transaction ───────────────────────────────────────────
  const completeTransaction = () => {
    if (!itemName.trim()) { showToast('Enter item name', 'error'); return; }

    const tx = {
      type:         txType,
      itemName:     itemName.trim(),
      itemSet,
      itemGrade,
      itemType,
      costOfGoods:  cost,
      revenue,
      cashReceived: cash,
      cashPaid:     paid,
      tradeValueIn: tval,
      salePrice:    sale,
      refPrice:     ref,
      cashPct,
      tradePct,
      notes,
      tradeIns,
    };

    const savedTx = addTransaction(tx);

    // Update cash float
    if (cash > 0 || paid > 0) {
      updateSessionCash(cash, paid);
    }

    // Update inventory
    if (txType === 'buy' || (txType === 'trade' && tradeIns.length > 0)) {
      // Add trade-ins to inventory
      tradeIns.forEach(ti => {
        if (ti.name) {
          addInventoryItem({
            name:        ti.name,
            condition:   ti.grade || ti.condition,
            grade:       ti.grade,
            costBasis:   parseFloat(ti.offerValue) || 0,
            marketValue: parseFloat(ti.marketValue) || 0,
            itemType:    ti.grade ? 'slab' : 'single',
          });
        }
      });
      // For pure buy, add the main item
      if (txType === 'buy') {
        addInventoryItem({
          name:      itemName,
          set:       itemSet,
          grade:     itemGrade,
          condition: itemCond,
          costBasis: cost,
          itemType,
        });
      }
    }

    // Mark inventory item as sold/traded
    if (selectedInvItem) {
      if (txType === 'sale')  markItemSold(selectedInvItem.id, savedTx.id, sale);
      if (txType === 'trade') markItemTraded(selectedInvItem.id, savedTx.id);
    }

    // Save % settings for next time
    updateSettings({ cashPct, tradePct, lastCondition: itemCond });

    showToast(`${txType === 'buy' ? 'Purchase' : txType === 'sale' ? 'Sale' : 'Trade'} logged!`, 'success');
    setPage('dashboard');
  };

  // ── Type selection step ────────────────────────────────────────────
  if (step === 'type') return (
    <div className="page">
      <div className="page-header">
        <h2>New Transaction</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => setPage('dashboard')}>Cancel</button>
      </div>
      <div className="page-body">
        <p className="section-label">What type of transaction?</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {TYPES.map(t => (
            <button key={t.id} className="card"
              onClick={() => { setTxType(t.id); setStep('item'); }}
              style={{ textAlign: 'left', border: 'none', cursor: 'pointer',
                       borderLeft: txType === t.id ? '3px solid var(--gold)' : '3px solid transparent' }}>
              <p style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: 4 }}>{t.label}</p>
              <p style={{ color: 'var(--grey)', fontSize: '0.82rem' }}>{t.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  // ── Main form ──────────────────────────────────────────────────────
  return (
    <div className="page">
      {showCamera && <CameraScanner onResult={handleScanResult} onClose={() => setShowCamera(false)} />}
      {showOffer  && (
        <OfferScreen
          itemName={itemName}
          refPrice={ref || null}
          cashPct={cashPct}
          tradePct={tradePct}
          onAcceptCash={() => { setShowOffer(false); showToast('Cash offer accepted', 'success'); }}
          onAcceptTrade={() => { setShowOffer(false); showToast('Trade offer accepted', 'success'); }}
          onDecline={() => setShowOffer(false)}
        />
      )}

      <div className="page-header">
        <div>
          <p style={{ color: 'var(--grey)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
            {txType === 'buy' ? '📥 Buying' : txType === 'sale' ? '💰 Selling' : '🔄 Trading'}
          </p>
          <h2>Transaction Details</h2>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setPage('dashboard')}>Cancel</button>
      </div>

      <div className="page-body">

        {/* Camera + item identification */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <p className="section-label" style={{ margin: 0 }}>Item</p>
            <button className="btn btn-secondary btn-sm"
              onClick={() => setShowCamera(true)}
              style={{ gap: 6, fontSize: '0.82rem' }}>
              📷 Scan
            </button>
          </div>

          {/* Confidence indicator */}
          {ebayData && (
            <div style={{ background: 'rgba(5,150,105,0.1)', border: '1px solid var(--emerald)',
                          borderRadius: 'var(--radius-sm)', padding: '8px 12px', marginBottom: 12,
                          fontSize: '0.8rem', color: '#34D399' }}>
              ✅ eBay AU: A${parseFloat(refPrice).toFixed(2)} median · {ebayData.count} listings
            </div>
          )}

          <div className="field" style={{ marginBottom: 10 }}>
            <label>Item Name</label>
            <input value={itemName} onChange={e => setItemName(e.target.value)} placeholder="e.g. Charizard ex" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Set</label>
              <input value={itemSet} onChange={e => setItemSet(e.target.value)} placeholder="e.g. Scarlet & Violet" />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Type</label>
              <select value={itemType} onChange={e => setItemType(e.target.value)}>
                <option value="single">Single</option>
                <option value="slab">Slab</option>
                <option value="sealed">Sealed</option>
              </select>
            </div>
          </div>

          {itemType === 'slab' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
              <div className="field" style={{ margin: 0 }}>
                <label>Grader</label>
                <select value={itemGrade.split(' ')[0] || ''} onChange={e => setItemGrade(`${e.target.value} ${itemGrade.split(' ')[1]||''}`.trim())}>
                  <option value="">Select</option>
                  {GRADERS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label>Grade</label>
                <select value={itemGrade.split(' ')[1] || ''} onChange={e => setItemGrade(`${itemGrade.split(' ')[0]||''} ${e.target.value}`.trim())}>
                  <option value="">Select</option>
                  {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            </div>
          )}

          {itemType === 'single' && (
            <div className="field" style={{ marginTop: 10, marginBottom: 0 }}>
              <label>Condition</label>
              <select value={itemCond} onChange={e => setItemCond(e.target.value)}>
                {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}

          {/* eBay lookup */}
          {isOnline && (
            <button className="btn btn-secondary btn-full"
              onClick={lookupEbay} disabled={loading || !itemName}
              style={{ marginTop: 12, fontSize: '0.85rem', minHeight: 42 }}>
              {loading ? '🔍 Searching...' : '🔍 Look up eBay AU price'}
            </button>
          )}
        </div>

        {/* Reference price + offer wheel */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="field" style={{ marginBottom: 16 }}>
            <label>Reference Price (A$)</label>
            <input type="number" inputMode="decimal" value={refPrice}
              onChange={e => setRefPrice(e.target.value)}
              placeholder="Enter or auto-fill from eBay"
              style={{ fontSize: '1.2rem', fontWeight: 700, textAlign: 'center' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <ScrollWheel label="Cash %" value={cashPct} onChange={setCashPct} />
            <ScrollWheel label="Trade %" value={tradePct} onChange={setTradePct} />
          </div>

          {/* Calculated offers */}
          {ref > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
              <div style={{ background: 'rgba(245,166,35,0.1)', borderRadius: 'var(--radius-sm)',
                            padding: 12, textAlign: 'center', border: '1px solid rgba(245,166,35,0.3)' }}>
                <p style={{ color: 'var(--grey)', fontSize: '0.7rem', marginBottom: 4 }}>CASH OFFER</p>
                <p style={{ color: 'var(--gold)', fontSize: '1.5rem', fontWeight: 700 }}>
                  A${(ref * cashPct / 100).toFixed(2)}
                </p>
              </div>
              <div style={{ background: 'rgba(0,178,202,0.1)', borderRadius: 'var(--radius-sm)',
                            padding: 12, textAlign: 'center', border: '1px solid rgba(0,178,202,0.3)' }}>
                <p style={{ color: 'var(--grey)', fontSize: '0.7rem', marginBottom: 4 }}>TRADE OFFER</p>
                <p style={{ color: 'var(--teal)', fontSize: '1.5rem', fontWeight: 700 }}>
                  A${(ref * tradePct / 100).toFixed(2)}
                </p>
              </div>
            </div>
          )}

          {/* Show offer to customer */}
          <button className="btn btn-secondary btn-full"
            onClick={() => setShowOffer(true)}
            style={{ marginTop: 12, fontSize: '0.9rem' }}>
            👤 Show Offer to Customer
          </button>
        </div>

        {/* Payment fields */}
        <div className="card" style={{ marginBottom: 16 }}>
          <p className="section-label" style={{ marginBottom: 12 }}>Payment</p>

          {(txType === 'sale' || txType === 'trade') && (
            <div className="field">
              <label>{txType === 'sale' ? 'Sale Price (A$)' : 'Trade Value of Your Cards (A$)'}</label>
              <input type="number" inputMode="decimal" value={salePrice}
                onChange={e => setSalePrice(e.target.value)} placeholder="0.00"
                style={{ fontSize: '1.1rem', textAlign: 'center' }} />
            </div>
          )}

          {txType !== 'sale' && (
            <div className="field">
              <label>Cost / Offer Price (A$)</label>
              <input type="number" inputMode="decimal" value={costBasis}
                onChange={e => setCostBasis(e.target.value)} placeholder="What you're paying / offering"
                style={{ fontSize: '1.1rem', textAlign: 'center' }} />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Cash Received (A$)</label>
              <input type="number" inputMode="decimal" value={cashIn}
                onChange={e => setCashIn(e.target.value)} placeholder="0.00" />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Cash Paid Out (A$)</label>
              <input type="number" inputMode="decimal" value={cashOut}
                onChange={e => setCashOut(e.target.value)} placeholder="0.00" />
            </div>
          </div>

          {txType !== 'sale' && (
            <div className="field" style={{ marginBottom: 0, marginTop: 10 }}>
              <label>Trade-in Cards Total Value (A$)</label>
              <input type="number" inputMode="decimal" value={tradeValIn}
                onChange={e => setTradeValIn(e.target.value)} placeholder="0.00" />
            </div>
          )}
        </div>

        {/* Trade-in cards (individual logging) */}
        {(txType === 'buy' || txType === 'trade') && (
          <div className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <p className="section-label" style={{ margin: 0 }}>Cards Received</p>
              <button className="btn btn-secondary btn-sm" onClick={addTradeIn}>+ Add Card</button>
            </div>

            {tradeIns.length === 0 && (
              <p style={{ color: 'var(--grey)', fontSize: '0.82rem', textAlign: 'center', padding: '12px 0' }}>
                Tap + Add Card for each card received
              </p>
            )}

            {tradeIns.map((ti, idx) => (
              <div key={ti.id} style={{ borderTop: '1px solid var(--navy-light)', paddingTop: 12, marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <p style={{ color: 'var(--grey)', fontSize: '0.8rem' }}>Card {idx + 1}</p>
                  <button onClick={() => removeTradeIn(ti.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--rose)', cursor: 'pointer', fontSize: '0.85rem' }}>
                    Remove
                  </button>
                </div>
                <div className="field" style={{ marginBottom: 8 }}>
                  <label>Card Name</label>
                  <input value={ti.name} onChange={e => updateTradeIn(ti.id, 'name', e.target.value)}
                    placeholder="e.g. Pikachu ex" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div className="field" style={{ margin: 0 }}>
                    <label>Market Value (A$)</label>
                    <input type="number" inputMode="decimal" value={ti.marketValue}
                      onChange={e => updateTradeIn(ti.id, 'marketValue', e.target.value)} placeholder="0.00" />
                  </div>
                  <div className="field" style={{ margin: 0 }}>
                    <label>Your Offer (A$)</label>
                    <input type="number" inputMode="decimal" value={ti.offerValue}
                      onChange={e => updateTradeIn(ti.id, 'offerValue', e.target.value)} placeholder="0.00" />
                  </div>
                </div>
                <div className="field" style={{ marginBottom: 0, marginTop: 8 }}>
                  <label>Condition / Grade</label>
                  <input value={ti.grade || ti.condition}
                    onChange={e => updateTradeIn(ti.id, 'grade', e.target.value)}
                    placeholder="e.g. Near Mint or PSA 10" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Notes */}
        <div className="field" style={{ marginBottom: 16 }}>
          <label>Notes (optional)</label>
          <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any notes about this transaction" />
        </div>

        {/* Summary */}
        <div className="card" style={{ marginBottom: 20 }}>
          <p className="section-label" style={{ marginBottom: 10 }}>Summary</p>
          {[
            ['Revenue',     `A$${revenue.toFixed(2)}`,   'var(--white)'],
            ['Cost/Offered',`A$${cost.toFixed(2)}`,      'var(--white)'],
            ['Net Cash',    `${netCash >= 0 ? '+' : ''}A$${netCash.toFixed(2)}`, netCash >= 0 ? 'var(--emerald)' : 'var(--rose)'],
            ['Est. Profit', `${profit >= 0 ? '+' : ''}A$${profit.toFixed(2)}`,  profit >= 0  ? 'var(--gold)'    : 'var(--rose)'],
          ].map(([label, value, color]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <p style={{ color: 'var(--grey)', fontSize: '0.9rem' }}>{label}</p>
              <p style={{ color, fontWeight: 700, fontSize: '0.9rem' }}>{value}</p>
            </div>
          ))}
        </div>

        {/* Complete button */}
        <button className="btn btn-primary btn-full" onClick={completeTransaction}
          style={{ minHeight: 60, fontSize: '1.1rem', marginBottom: 8 }}>
          ✅ Complete Transaction
        </button>
        <button className="btn btn-ghost btn-full" onClick={() => setPage('dashboard')}>
          Cancel
        </button>

      </div>
    </div>
  );
}
