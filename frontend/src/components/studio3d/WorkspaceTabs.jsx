import React from 'react';
import { Box, LayoutTemplate, ListChecks, Palette, FileText } from 'lucide-react';

/** Design | Floor plan | Selections | Mood board | Estimate & proposal — the Houzz Pro–style workspaces of a design */
const ALL = [
  { id: '3d', label: '3D design', icon: Box },
  { id: 'plan', label: 'Floor plan', icon: LayoutTemplate },
  { id: 'selections', label: 'Selections', icon: ListChecks },
  { id: 'mood', label: 'Mood board', icon: Palette },
  { id: 'proposal', label: 'Estimate & proposal', icon: FileText },
];

export default function WorkspaceTabs({ value, onChange, hide = [], badge }) {
  return (
    <div role="tablist" aria-label="Workspace" style={{ display: 'flex', gap: 2, padding: '0 12px', background: '#fff', borderBottom: '1px solid var(--color-border)', overflowX: 'auto', flexShrink: 0 }}>
      {ALL.filter((t) => !hide.includes(t.id)).map(({ id, label, icon: Icon }) => {
        const on = value === id;
        return (
          <button
            key={id} type="button" role="tab" aria-selected={on} onClick={() => onChange(id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '9px 12px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
              background: 'none', border: 'none', borderBottom: '2px solid ' + (on ? 'var(--color-accent)' : 'transparent'),
              color: on ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)', fontWeight: on ? 600 : 400,
            }}
          >
            <Icon size={14} /> {label}
            {badge && badge[id] ? <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 8, background: 'var(--color-accent-light)', color: 'var(--color-accent-dark)' }}>{badge[id]}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
