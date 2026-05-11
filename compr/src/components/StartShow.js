import React, { useState, useContext, useRef } from 'react';
import { AppContext } from '../App';
import { startSession } from '../utils/storage';
import { parseCollectrCSV, importInventoryFromCSV } from '../utils/api';
import { importInventoryFromCSV as storeImport } from '../utils/storage';

// re-export correctly
import { importInventoryFromCSV as storageImport } from '../utils/storage';

export default function StartShow() {
  const { setSession, showToast } = useContext(AppContext);
  const [float,    setFloat]   = useState('');
  const [imported, setImported]= useState(null); // { count, items }
  const [loading,  setLoading] = useState(false);
  const fileRef = useRef(null);

  const handleCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const items = parseCollectrCSV(ev.target.result);
        setImported({ count: items.length, items });
        showToast(`${items.length} items parsed from Collectr`, 'success');
      } catch {
        showToast('Could not parse CSV — check format', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleStart = () => {
    if (!float || isNaN(parseFloat(float))) {
      showToast('Enter your starting float', 'error'); return;
    }
    setLoading(true);

    // Start session
    const session = startSession(parseFloat(float));

    // Import inventory if CSV was loaded
    if (imported?.items?.length) {
      storageImport(imported.items);
    }

    setSession(session);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'var(--navy)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', padding: '24px',
    }}>
      {/* Logo */}
      <div style={{ marginBottom: 32, textAlign: 'center' }}>
        <div style={{
          width: 72, height: 72, borderRadius: 20,
          background: 'var(--gold)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', margin: '0 auto 16px', fontSize: '2rem',
        }}>🃏</div>
        <h1 style={{ fontSize: '2rem', color: 'var(--gold)', marginBottom: 4 }}>Compr</h1>
        <p style={{ color: 'var(--grey)', fontSize: '0.9rem' }}>TCG Vendor Tool</p>
      </div>

      {/* Start form */}
      <div style={{ width: '100%', maxWidth: 380 }}>

        {/* Float input */}
        <div className="field">
          <label>Starting Float (A$)</label>
          <input
            type="number" inputMode="decimal" placeholder="e.g. 2000"
            value={float} onChange={e => setFloat(e.target.value)}
            style={{ fontSize: '1.3rem', textAlign: 'center', fontWeight: 700 }}
          />
        </div>

        {/* Collectr CSV import */}
        <div className="card" style={{ marginBottom: 16 }}>
          <p className="section-label" style={{ marginBottom: 8 }}>Import Collectr Inventory</p>
          <p style={{ color: 'var(--grey)', fontSize: '0.82rem', marginBottom: 12 }}>
            Export your collection from Collectr as CSV and import here to load your inventory for the show.
          </p>

          <input
            ref={fileRef} type="file" accept=".csv"
            onChange={handleCSV} style={{ display: 'none' }}
          />

          {imported ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                flex: 1, background: 'rgba(5,150,105,0.1)', border: '1px solid var(--emerald)',
                borderRadius: 'var(--radius-sm)', padding: '10px 14px',
              }}>
                <p style={{ color: 'var(--emerald)', fontWeight: 700 }}>
                  ✅ {imported.count} items ready
                </p>
                <p style={{ color: 'var(--grey)', fontSize: '0.78rem', marginTop: 2 }}>
                  {imported.items.filter(i => i.itemType === 'slab').length} slabs ·{' '}
                  {imported.items.filter(i => i.itemType === 'single').length} singles ·{' '}
                  {imported.items.filter(i => i.itemType === 'sealed').length} sealed
                </p>
              </div>
              <button className="btn btn-ghost btn-sm"
                onClick={() => { setImported(null); fileRef.current.value = ''; }}>
                ✕
              </button>
            </div>
          ) : (
            <button className="btn btn-secondary btn-full"
              onClick={() => fileRef.current.click()}>
              📂 Select Collectr CSV
            </button>
          )}
        </div>

        {/* Skip import note */}
        {!imported && (
          <p style={{ color: 'var(--grey)', fontSize: '0.78rem', textAlign: 'center', marginBottom: 16 }}>
            You can skip import and start fresh — add inventory manually during the show
          </p>
        )}

        {/* Start button */}
        <button
          className="btn btn-primary btn-full"
          onClick={handleStart}
          disabled={loading}
          style={{ fontSize: '1.1rem', minHeight: 60 }}
        >
          {loading ? 'Starting...' : '🚀 Start Show'}
        </button>
      </div>
    </div>
  );
}
