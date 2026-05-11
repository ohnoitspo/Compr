import React from 'react';

export default function OfferScreen({ itemName, refPrice, cashPct, tradePct, onAcceptCash, onAcceptTrade, onDecline }) {
  const cashOffer  = refPrice ? (refPrice * cashPct  / 100).toFixed(2) : null;
  const tradeOffer = refPrice ? (refPrice * tradePct / 100).toFixed(2) : null;

  const fmt = (n) => n ? `A$${n}` : '—';

  return (
    <div className="offer-screen">
      {/* Card name */}
      <div style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--grey)', fontSize: '0.8rem', textTransform: 'uppercase',
                    letterSpacing: '0.08em', marginBottom: 6 }}>Making offer for</p>
        <h2 style={{ fontSize: '1.4rem', color: 'var(--white)' }}>{itemName || 'Unknown Card'}</h2>
        {refPrice && (
          <p style={{ color: 'var(--grey)', fontSize: '0.85rem', marginTop: 4 }}>
            eBay AU ref: A${refPrice.toFixed(2)}
          </p>
        )}
      </div>

      {/* Offer cards */}
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="offer-card highlight">
          <p className="offer-label">Cash Offer ({cashPct}%)</p>
          <p className="offer-amount">{fmt(cashOffer)}</p>
          {!refPrice && <p style={{ color: 'var(--grey)', fontSize: '0.82rem', marginTop: 8 }}>Enter reference price to calculate</p>}
        </div>

        <div className="offer-card">
          <p className="offer-label">Trade Offer ({tradePct}%)</p>
          <p className="offer-amount" style={{ fontSize: '3rem' }}>{fmt(tradeOffer)}</p>
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button className="btn btn-success" onClick={onAcceptCash} style={{ minHeight: 56 }}>
            ✅ Cash
          </button>
          <button className="btn btn-secondary" onClick={onAcceptTrade}
            style={{ minHeight: 56, borderColor: 'var(--teal)', color: 'var(--teal)' }}>
            🔄 Trade
          </button>
        </div>
        <button className="btn btn-ghost btn-full" onClick={onDecline}>
          ✕ Decline
        </button>
      </div>
    </div>
  );
}
