import React, { useState } from 'react';
import { getEODSummary, exportToCSV, downloadCSV, endSession, clearSession } from '../utils/storage';

export default function EndOfDay() {
  const [summary]    = useState(() => getEODSummary());
  const [exporting,  setExporting]  = useState(false);
  const [showConfirm,setShowConfirm]= useState(false);

  const fmt     = (n) => `A$${Math.abs(n||0).toFixed(2)}`;
  const fmtSign = (n) => `${n >= 0 ? '+' : '-'}A$${Math.abs(n||0).toFixed(2)}`;

  const handleExport = () => {
    setExporting(true);
    try {
      const { transactions, collectrUpdate } = exportToCSV();
      const date = new Date().toLocaleDateString('en-AU').replace(/\//g,'-');
      downloadCSV(transactions,    `compr_transactions_${date}.csv`);
      setTimeout(() => downloadCSV(collectrUpdate, `compr_collectr_update_${date}.csv`), 500);
    } catch (e) {
      console.error(e);
    }
    setExporting(false);
  };

  const handleEndShow = () => {
    endSession();
    clearSession();
    window.location.reload();
  };

  const { session, soldItems, acquiredToday, totalRevenue, totalCashIn,
          totalCashOut, currentFloat, grossProfit, transactionCount } = summary;

  return (
    <div className="page">
      <div className="page-header">
        <h2>End of Day</h2>
        <span className="badge badge-gold">{transactionCount} transactions</span>
      </div>

      <div className="page-body">

        {/* Float reconciliation */}
        <p className="section-label">Float Reconciliation</p>
        <div className="card" style={{ marginBottom: 16 }}>
          {[
            ['Starting Float',   fmt(session?.startingFloat || 0), 'var(--white)'],
            ['Cash Received',   `+${fmt(totalCashIn)}`,            'var(--emerald)'],
            ['Cash Paid Out',   `-${fmt(totalCashOut)}`,           'var(--rose)'],
            ['Expected Float',   fmt(currentFloat),                 'var(--gold)'],
          ].map(([label, value, color]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between',
                                     padding: '8px 0', borderBottom: '1px solid var(--navy-light)' }}>
              <p style={{ color: 'var(--grey)', fontSize: '0.9rem' }}>{label}</p>
              <p style={{ color, fontWeight: 700 }}>{value}</p>
            </div>
          ))}
        </div>

        {/* P&L summary */}
        <p className="section-label">Profit & Loss</p>
        <div className="card" style={{ marginBottom: 16 }}>
          {[
            ['Total Revenue',  fmt(totalRevenue),         'var(--white)'],
            ['Gross Profit',   fmtSign(grossProfit),      grossProfit >= 0 ? 'var(--emerald)' : 'var(--rose)'],
          ].map(([label, value, color]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between',
                                     padding: '8px 0', borderBottom: '1px solid var(--navy-light)' }}>
              <p style={{ color: 'var(--grey)', fontSize: '0.9rem' }}>{label}</p>
              <p style={{ color, fontWeight: 700 }}>{value}</p>
            </div>
          ))}
          <div style={{ padding: '12px 0 4px', textAlign: 'center' }}>
            <p style={{ color: 'var(--grey)', fontSize: '0.72rem', marginBottom: 4 }}>GROSS PROFIT</p>
            <p style={{ fontSize: '2.5rem', fontWeight: 700,
                        color: grossProfit >= 0 ? 'var(--gold)' : 'var(--rose)' }}>
              {fmtSign(grossProfit)}
            </p>
          </div>
        </div>

        {/* Acquired today (unsold) */}
        {acquiredToday.length > 0 && (
          <>
            <p className="section-label">Cards Acquired Today (Unsold — {acquiredToday.length})</p>
            <div className="card" style={{ marginBottom: 16 }}>
              {acquiredToday.map(item => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between',
                                           padding: '8px 0', borderBottom: '1px solid var(--navy-light)' }}>
                  <div>
                    <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>{item.name}</p>
                    <p style={{ color: 'var(--grey)', fontSize: '0.75rem' }}>
                      {item.grade || item.condition}
                    </p>
                  </div>
                  <p style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.9rem' }}>
                    {fmt(item.costBasis)}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Collectr update guide */}
        <p className="section-label">Collectr Update Checklist</p>
        <div className="card" style={{ marginBottom: 20 }}>
          {soldItems.filter(i => i.source === 'imported').length > 0 && (
            <>
              <p style={{ color: 'var(--rose)', fontWeight: 700, fontSize: '0.82rem', marginBottom: 6 }}>
                🔴 Remove from Collectr ({soldItems.filter(i => i.source === 'imported').length} items)
              </p>
              {soldItems.filter(i => i.source === 'imported').map(i => (
                <p key={i.id} style={{ color: 'var(--grey)', fontSize: '0.8rem',
                                      paddingLeft: 12, marginBottom: 4 }}>
                  • {i.name} {i.grade || i.condition} — sold {fmt(i.salePrice)}
                </p>
              ))}
              <div className="divider" />
            </>
          )}

          {acquiredToday.length > 0 && (
            <>
              <p style={{ color: 'var(--emerald)', fontWeight: 700, fontSize: '0.82rem', marginBottom: 6 }}>
                🟢 Add to Collectr ({acquiredToday.length} items)
              </p>
              {acquiredToday.map(i => (
                <p key={i.id} style={{ color: 'var(--grey)', fontSize: '0.8rem',
                                      paddingLeft: 12, marginBottom: 4 }}>
                  • {i.name} — cost {fmt(i.costBasis)}
                </p>
              ))}
              <div className="divider" />
            </>
          )}

          <p style={{ color: 'var(--grey)', fontSize: '0.8rem', fontStyle: 'italic' }}>
            Full highlighted checklist included in CSV export
          </p>
        </div>

        {/* Export button */}
        <button className="btn btn-primary btn-full"
          onClick={handleExport} disabled={exporting}
          style={{ minHeight: 56, marginBottom: 12 }}>
          {exporting ? '⏳ Exporting...' : '📥 Export CSV Files'}
        </button>
        <p style={{ color: 'var(--grey)', fontSize: '0.78rem', textAlign: 'center', marginBottom: 20 }}>
          Downloads two files: transactions + Collectr update checklist
        </p>

        {/* End show */}
        {!showConfirm ? (
          <button className="btn btn-danger btn-full"
            onClick={() => setShowConfirm(true)} style={{ minHeight: 52 }}>
            🏁 End Show & Clear Data
          </button>
        ) : (
          <div className="card" style={{ border: '1px solid var(--rose)', textAlign: 'center' }}>
            <p style={{ fontWeight: 700, marginBottom: 8 }}>⚠️ End the show?</p>
            <p style={{ color: 'var(--grey)', fontSize: '0.82rem', marginBottom: 16 }}>
              This clears all show data. Make sure you've exported your CSV first.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button className="btn btn-ghost" onClick={() => setShowConfirm(false)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleEndShow}>Yes, End Show</button>
            </div>
          </div>
        )}

        <div style={{ height: 20 }} />
      </div>
    </div>
  );
}
