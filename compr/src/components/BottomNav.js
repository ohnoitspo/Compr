import React from 'react';

const NavIcon = ({ path, active }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke={active ? 'var(--gold)' : 'var(--grey)'}
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
  </svg>
);

export default function BottomNav({ page, setPage }) {
  const items = [
    { id: 'dashboard',   label: 'Home',    icon: 'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z' },
    { id: 'transaction', label: 'Deal',    icon: 'M12 5v14M5 12h14' },
    { id: 'inventory',   label: 'Stock',   icon: 'M3 6h18M3 12h18M3 18h18' },
    { id: 'eod',         label: 'End Day', icon: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  ];

  return (
    <nav className="bottom-nav">
      {items.map(({ id, label, icon }) => (
        <button key={id} className={`nav-btn${page === id ? ' active' : ''}`}
          onClick={() => setPage(id)}>
          <NavIcon path={icon} active={page === id} />
          {label}
        </button>
      ))}
    </nav>
  );
}
