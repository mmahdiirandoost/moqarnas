import React, { useMemo } from 'react';
import { X, Trash2, AlertTriangle } from 'lucide-react';
import { Spinner } from '../ui';
import { swatchDataUrl } from '../exterior3d/textures';

/**
 * Small controls shared by the 3D interior and exterior designers.
 */

export { money, slug, firstError } from './format';

export function Swatch({ def, tint, size = 40, radius = 8 }) {
  const url = useMemo(() => swatchDataUrl(def, tint, size * 2), [def, tint, size]);
  return url
    ? <img src={url} alt="" width={size} height={size} style={{ borderRadius: radius, objectFit: 'cover', display: 'block', flexShrink: 0 }} />
    : <div style={{ width: size, height: size, borderRadius: radius, flexShrink: 0, background: tint || def.base, border: '1px solid var(--color-border)' }} />;
}

export function Slider({ label, value, min, max, step, unit = '', onChange, disabled, format }) {
  return (
    <div style={{ opacity: disabled ? 0.45 : 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
        <span style={{ color: 'var(--color-text-secondary)' }}>{label}</span>
        <strong>{format ? format(value) : value}{unit}</strong>
      </div>
      <input
        type="range" aria-label={label} min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ width: '100%', accentColor: '#7c3aed' }}
      />
    </div>
  );
}

export function Segmented({ label, value, options, onChange }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 5 }}>{label}</div>
      <div style={{ display: 'flex', gap: 4 }}>
        {options.map((o) => (
          <button
            key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
            style={{
              flex: 1, padding: '6px 4px', fontSize: 12, borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
              border: '1px solid ' + (value === o.value ? 'var(--color-accent)' : 'var(--color-border)'),
              background: value === o.value ? 'var(--color-accent-light)' : '#fff',
              color: value === o.value ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)',
              fontWeight: value === o.value ? 600 : 400,
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange, disabled, hint }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} style={{ accentColor: '#7c3aed' }} />
      <span>{label}{hint && <span style={{ color: 'var(--color-text-muted)', fontSize: 11 }}> — {hint}</span>}</span>
    </label>
  );
}

export const tabStyle = (on) => ({
  flex: 1, padding: '10px 4px', fontSize: 12, fontWeight: on ? 600 : 400, cursor: 'pointer', fontFamily: 'inherit',
  background: 'none', border: 'none', borderBottom: '2px solid ' + (on ? 'var(--color-accent)' : 'transparent'),
  color: on ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
});

export const overlayBtn = {
  padding: '5px 11px', fontSize: 12, borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
  border: '1px solid var(--color-border)', background: 'rgba(255,255,255,0.92)', color: 'var(--color-text-secondary)',
  backdropFilter: 'blur(4px)',
};

// ── saved designs dialog ──────────────────────────────────────────────

export function SavedDialog({
  items, loading, onOpen, onDelete, onClose,
  label = 'Saved exterior designs', title = 'Your saved exteriors', emoji = '🏠', meta,
}) {
  return (
    <div role="dialog" aria-label={label} style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(30,20,51,0.5)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 720, maxHeight: '80vh', overflow: 'auto', background: '#fff', borderRadius: 18, padding: 22, boxShadow: '0 24px 64px rgba(124,58,237,0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontFamily: 'var(--font-body)', fontWeight: 600 }}>{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}><X size={20} /></button>
        </div>
        {loading ? <div style={{ display: 'flex', justifyContent: 'center', padding: 30 }}><Spinner /></div> : items.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)', fontSize: 14, padding: '24px 0', textAlign: 'center' }}>Nothing saved yet — press Save to keep this design.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 14 }}>
            {items.map((d) => (
              <div key={d.id} style={{ border: '1px solid var(--color-border)', borderRadius: 12, overflow: 'hidden' }}>
                <button type="button" onClick={() => onOpen(d)} aria-label={`Open ${d.name}`} style={{ display: 'block', width: '100%', padding: 0, border: 'none', cursor: 'pointer', background: 'var(--color-surface-2)' }}>
                  {d.thumbnail
                    ? <img src={d.thumbnail} alt="" style={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', display: 'block' }} />
                    : <div style={{ aspectRatio: '16 / 10', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>{emoji}</div>}
                </button>
                <div style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                      {meta ? `${meta(d)} · ` : ''}{new Date(d.updated_at).toLocaleDateString()}
                    </div>
                  </div>
                  <button type="button" aria-label={`Delete ${d.name}`} onClick={() => onDelete(d)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── 3D view wrapper: catches render failures and missing WebGL ────────

export function NoWebGL({ detail, note = 'You can still change materials and house options here and see the cost estimate.' }) {
  return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--gradient-soft)' }}>
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <AlertTriangle size={36} color="var(--color-amber)" style={{ margin: '0 auto 10px' }} />
        <h3 style={{ fontSize: 18, fontFamily: 'var(--font-body)', fontWeight: 600, marginBottom: 6 }}>The 3D view can’t start</h3>
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
          This browser or device doesn’t provide WebGL. Try another browser, or turn on “hardware acceleration” in its settings.
          {' '}{note}
        </p>
        {detail && <p style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 8 }}>{detail}</p>}
      </div>
    </div>
  );
}

export class ViewBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    return this.state.error
      ? <NoWebGL note={this.props.note} detail={String(this.state.error.message || this.state.error)} />
      : this.props.children;
  }
}
