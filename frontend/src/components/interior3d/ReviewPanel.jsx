import React, { useState } from 'react';
import { AlertOctagon, AlertTriangle, Lightbulb, CheckCircle2 } from 'lucide-react';
import { countBySeverity } from './review';

/** the design review: issues for this room (or the whole home); clicking one selects the piece involved */

const SEV = {
  error: { icon: AlertOctagon, color: '#b42318', bg: '#fef3f2', label: 'Must fix' },
  warning: { icon: AlertTriangle, color: '#b54708', bg: '#fffaeb', label: 'Check' },
  tip: { icon: Lightbulb, color: '#175cd3', bg: '#eff8ff', label: 'Tip' },
};

export default function ReviewPanel({ issues, activeRoomId, onPick }) {
  const [scope, setScope] = useState('room');
  const shown = scope === 'room' ? issues.filter((i) => i.roomId === activeRoomId) : issues;
  const c = countBySeverity(shown);
  const chip = (on) => ({
    flex: 1, padding: '6px 4px', fontSize: 12, borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
    border: '1px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'), background: on ? 'var(--color-accent-light)' : '#fff',
    color: on ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)', fontWeight: on ? 600 : 400,
  });
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="review-panel">
      <div>
        <h3 style={{ fontSize: 16, fontFamily: 'var(--font-body)', fontWeight: 600, margin: 0 }}>Design review</h3>
        <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
          Checked automatically as you design: doors and windows kept clear, walking space, kitchen work triangle, essentials.
        </p>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button type="button" style={chip(scope === 'room')} aria-pressed={scope === 'room'} onClick={() => setScope('room')}>This room</button>
        <button type="button" style={chip(scope === 'home')} aria-pressed={scope === 'home'} onClick={() => setScope('home')}>Whole home</button>
      </div>
      <div style={{ display: 'flex', gap: 10, fontSize: 12 }}>
        {Object.entries(SEV).map(([k, v]) => <span key={k} style={{ color: v.color, fontWeight: 600 }}>{c[k]} {v.label.toLowerCase()}</span>)}
      </div>
      {shown.length === 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 14, borderRadius: 10, background: '#ecfdf3', color: '#067647', fontSize: 13 }}>
          <CheckCircle2 size={16} /> Nothing to fix — this {scope === 'room' ? 'room' : 'home'} passes every check.
        </div>
      )}
      {shown.map((i) => {
        const s = SEV[i.severity]; const Icon = s.icon;
        const clickable = !!(i.uid || i.roomId);
        return (
          <button
            key={i.id} type="button" onClick={() => clickable && onPick(i)} data-testid={`issue-${i.severity}`}
            style={{ display: 'flex', gap: 10, textAlign: 'left', padding: '10px 12px', borderRadius: 10, border: '1px solid transparent', background: s.bg, cursor: clickable ? 'pointer' : 'default', fontFamily: 'inherit' }}
          >
            <Icon size={16} color={s.color} style={{ flexShrink: 0, marginTop: 1 }} />
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{i.title}</span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{scope === 'home' ? `${i.room} · ` : ''}{i.detail}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
