import React from 'react';
import { Link } from 'react-router-dom';
import { Sofa, Building2 } from 'lucide-react';

/** Interior | Exterior switch shown at the top of both 3D designers */
export default function DesignModeSwitch({ active }) {
  const item = (id, to, label, Icon) => {
    const on = active === id;
    return (
      <Link
        key={id}
        to={to}
        aria-current={on ? 'page' : undefined}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, fontSize: 13,
          fontWeight: on ? 600 : 400, textDecoration: 'none', transition: 'all 0.15s',
          color: on ? '#fff' : 'var(--color-text-secondary)',
          background: on ? 'var(--gradient-primary)' : 'transparent',
          boxShadow: on ? '0 2px 8px rgba(124,58,237,0.3)' : 'none',
        }}
      >
        <Icon size={14} /> {label}
      </Link>
    );
  };
  return (
    <div role="tablist" aria-label="3D design mode" style={{ display: 'flex', gap: 2, padding: 3, borderRadius: 10, background: 'var(--color-surface-2)', border: '1px solid var(--color-border)' }}>
      {item('interior', '/room-designer', 'Interior', Sofa)}
      {item('exterior', '/exterior-designer', 'Exterior', Building2)}
    </div>
  );
}
