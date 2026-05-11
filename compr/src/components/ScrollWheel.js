import React from 'react';

export default function ScrollWheel({ value, onChange, min = 70, max = 90, step = 5, label }) {
  const decrease = () => { if (value - step >= min) onChange(value - step); };
  const increase = () => { if (value + step <= max) onChange(value + step); };

  return (
    <div>
      {label && <p className="section-label" style={{ marginBottom: 8 }}>{label}</p>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button className="wheel-btn" onClick={decrease} disabled={value <= min}>−</button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <p style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--gold)', lineHeight: 1 }}>
            {value}%
          </p>
          <p style={{ color: 'var(--grey)', fontSize: '0.75rem', marginTop: 2 }}>
            {min}% — {max}%
          </p>
        </div>
        <button className="wheel-btn" onClick={increase} disabled={value >= max}>+</button>
      </div>
    </div>
  );
}
