import React, { useContext, useState, useEffect } from 'react';
import { AppContext } from '../App';
import { getCurrentFloat, getTransactions, getInventory, getSession } from '../utils/storage';

export default function Dashboard() {
  const { setPage, isOnline } = useContext(AppContext);
  const [stats, setStats] = useState({ float: 0, txCount: 0, acquired: 0, profit: 0 });

  useEffect(() => {
    const refresh = () => {
      const float    = getCurrentFloat();
      const txns     = getTransactions();
      const inv      = getInventory();
      const acquired = inv.filter(i => i.source === 'acquired').length;
      const profit   = txns.reduce((s, tx) => s + ((tx.revenue||0) - (tx.costOfGoods||0)), 0);
      setStats({ float, txCount: txns.length, acquired, profit });
    };
    refresh();
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, []);

  const session = getSession();
  const showTime = session?.startedAt
    ? new Date(session.startedAt).toLocaleTimeString('en-AU', {hour:'2-digit',minute:'2-digit'})
    : '';

  const fmt = (n) => `A$${Math.abs(n).toFixed(2)}`;

  return (
    <div className="page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 style={{ color: 'var(--gold)' }}>Compr</h1>
          <p style={{ color: 'var(--grey)', fontSize: '0.78rem' }}>
            Show started {showTime} · {isOnline ? '🟢 Online' : '🔴 Offline'}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ color: 'var(--grey)', fontSize: '0.72rem' }}>FLOAT</p>
          <p style={{ color: 'var(--gold)', fontSize: '1.4rem', fontWeight: 700 }}>
            {fmt(stats.float)}
          </p>
        </div>
      </div>

      <div className="page-body">

        {/* Main CTA */}
        <button
          className="btn btn-primary btn-full"
          onClick={() => setPage('transaction')}
          style={{ minHeight: 68, fontSize: '1.1rem', marginBottom: 20 }}
        >
          ➕ New Transaction
        </button>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 }}>
          <StatCard label="Transactions" value={stats.txCount} suffix="" color="var(--teal)" />
          <StatCard label="Cards Acquired" value={stats.acquired} suffix="" color="var(--purple)" />
          <StatCard label="Gross Profit"
            value={fmt(stats.profit)}
            suffix=""
            color={stats.profit >= 0 ? 'var(--emerald)' : 'var(--rose)'}
            large
          />
          <StatCard label="Current Float" value={fmt(stats.float)} suffix="" color="var(--gold)" large />
        </div>

        {/* Quick actions */}
        <p className="section-label">Quick Actions</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[
            { label: '📦 Inventory',  page: 'inventory' },
            { label: '📊 End of Day', page: 'eod' },
          ].map(({ label, page }) => (
            <button key={page} className="btn btn-secondary" onClick={() => setPage(page)}>
              {label}
            </button>
          ))}
        </div>

        {/* Recent transactions */}
        <RecentTransactions />
      </div>
    </div>
  );
}

function StatCard({ label, value, color, large }) {
  return (
    <div className="card card-sm" style={{ textAlign: 'center' }}>
      <p style={{ color: 'var(--grey)', fontSize: '0.7rem', textTransform: 'uppercase',
                  letterSpacing: '0.06em', marginBottom: 4 }}>{label}</p>
      <p style={{ color, fontSize: large ? '1.3rem' : '1.6rem', fontWeight: 700 }}>{value}</p>
    </div>
  );
}

function RecentTransactions() {
  const txns = getTransactions().slice(-5).reverse();
  if (!txns.length) return null;

  const typeIcon = { sale: '💰', trade: '🔄', buy: '📥' };
  const fmt = (n) => `A$${(n||0).toFixed(2)}`;

  return (
    <div style={{ marginTop: 20 }}>
      <p className="section-label">Recent Transactions</p>
      <div className="card">
        {txns.map(tx => {
          const profit = (tx.revenue||0) - (tx.costOfGoods||0);
          return (
            <div key={tx.id} className="list-item">
              <div className="list-item-icon" style={{ background: 'var(--navy-light)' }}>
                {typeIcon[tx.type] || '📋'}
              </div>
              <div className="list-item-content">
                <p className="list-item-title">{tx.itemName || tx.type}</p>
                <p className="list-item-sub">
                  {new Date(tx.createdAt).toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'})}
                  {' · '}{tx.type}
                </p>
              </div>
              <div className="list-item-right">
                <p className={`list-item-amount ${profit >= 0 ? 'positive' : 'negative'}`}>
                  {profit >= 0 ? '+' : '-'}{fmt(Math.abs(profit))}
                </p>
                <p style={{ color: 'var(--grey)', fontSize: '0.75rem' }}>{fmt(tx.revenue||0)}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
