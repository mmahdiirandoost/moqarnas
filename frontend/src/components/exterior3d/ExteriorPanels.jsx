import React, { useRef } from 'react';
import { AlertOctagon, AlertTriangle, Lightbulb, CheckCircle2, Camera, Sparkles, Image as ImageIcon, Trash2 } from 'lucide-react';
import { Button, Spinner } from '../ui';
import { money } from '../studio3d/format';
import { unitLabel } from '../studio3d/estimating';
import { getMaterial, SURFACES } from './catalog';

/**
 * Right-hand panels of the exterior designer that came out of the benchmark:
 * TakeoffPanel (order quantities), PackagesPanel (good / better / best), ExteriorReview, HousePhoto.
 */

const $ = (n) => money(n, 1);
const muted = { fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.5, margin: 0 };
const smallBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', fontSize: 12, borderRadius: 8, cursor: 'pointer',
  fontFamily: 'inherit', border: '1px solid var(--color-border)', background: '#fff', color: 'var(--color-text-secondary)',
};
const surfaceLabel = (id) => (SURFACES.find((s) => s.id === id) || {}).label || id;

// ── takeoff ───────────────────────────────────────────────────────────

export function TakeoffPanel({ lines, totals, L }) {
  const finishes = lines.filter((l) => l.category === 'Finishes');
  const accessories = lines.filter((l) => l.category === 'Accessories');
  const row = (l) => (
    <tr key={l.key} style={{ borderTop: '1px solid var(--color-border)', opacity: l.include ? 1 : 0.45 }}>
      <td style={{ padding: '6px 0' }}>
        <div style={{ fontWeight: 600 }}>{l.name}{!l.include && <span style={{ fontWeight: 400, color: 'var(--color-text-muted)' }}> — {l.note || 'not priced'}</span>}</div>
        <div style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>{l.detail}</div>
      </td>
      <td style={{ textAlign: 'right', whiteSpace: 'nowrap', verticalAlign: 'top', paddingTop: 6 }}>{l.unit === 'pc' ? l.qty : (+l.qty).toFixed(1)} {unitLabel(l.unit)}</td>
      <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap', verticalAlign: 'top', paddingTop: 6 }}>{l.include ? $(l.cost) : '—'}</td>
    </tr>
  );
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="takeoff-panel">
      <div style={{ padding: '14px 16px', borderRadius: 12, background: 'var(--gradient-soft)', border: '1px solid var(--color-border-strong)' }}>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Estimated project price</div>
        <div data-testid="estimate-total" style={{ fontSize: 26, fontWeight: 700, color: 'var(--color-accent-dark)' }}>{$(totals.total)}</div>
        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
          {L.W} × {L.D} m · {L.F} floor{L.F > 1 ? 's' : ''} · {L.roof.type} roof · order quantities include waste
        </div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead><tr style={{ textAlign: 'left', color: 'var(--color-text-muted)' }}><th style={{ padding: '4px 0', fontWeight: 500 }}>Finishes</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Order</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Cost</th></tr></thead>
        <tbody>{finishes.map(row)}</tbody>
      </table>
      {accessories.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead><tr style={{ textAlign: 'left', color: 'var(--color-text-muted)' }}><th style={{ padding: '4px 0', fontWeight: 500 }}>Roof & weatherproofing</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Order</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Cost</th></tr></thead>
          <tbody>{accessories.map(row)}</tbody>
        </table>
      )}
      <p style={{ ...muted, fontSize: 11 }}>
        Quantities are measured from the 3D model; waste covers cutting and breakage (more on hip roofs). A square is 100 sq ft.
        Change any price, or leave a line out, in the Selections tab. Structure, framing and permits are not included.
      </p>
    </div>
  );
}

// ── good / better / best ──────────────────────────────────────────────

export function PackagesPanel({ packages, current, onApply }) {
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="packages-panel">
      <div>
        <h3 style={{ fontSize: 16, fontFamily: 'var(--font-body)', fontWeight: 600, margin: 0 }}>Good · Better · Best</h3>
        <p style={muted}>Three price levels from your design — the client sees all three in the proposal. Apply one to make it the design.</p>
      </div>
      {packages.map((p) => {
        const diff = p.total - current;
        return (
          <div key={p.id} data-testid={`package-${p.id}`} style={{ border: `1.5px solid ${p.id === 'better' ? 'var(--color-accent)' : 'var(--color-border)'}`, borderRadius: 12, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <strong style={{ fontSize: 15 }}>{p.label}</strong>
              <strong style={{ fontSize: 17, color: 'var(--color-accent-dark)' }}>{$(p.total)}</strong>
            </div>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', margin: '2px 0 6px' }}>
              {p.blurb}{p.id !== 'better' && Math.abs(diff) > 0.5 ? ` · ${diff > 0 ? '+' : '−'}${$(Math.abs(diff))}` : ''}
            </div>
            {p.changed.length > 0 && (
              <ul style={{ margin: '0 0 8px', paddingLeft: 16, fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                {p.changed.slice(0, 6).map((s) => <li key={s}>{surfaceLabel(s)}: {getMaterial(p.materials[s].material).name}</li>)}
                {p.changed.length > 6 && <li>…and {p.changed.length - 6} more</li>}
              </ul>
            )}
            {p.id !== 'better' && (p.changed.length
              ? <Button size="sm" variant="secondary" onClick={() => onApply(p)}>Use {p.label}</Button>
              : <p style={muted}>Your design already uses these materials.</p>)}
          </div>
        );
      })}
    </div>
  );
}

// ── review ────────────────────────────────────────────────────────────

const SEV = {
  error: { icon: AlertOctagon, color: '#b42318', bg: '#fef3f2', label: 'must fix' },
  warning: { icon: AlertTriangle, color: '#b54708', bg: '#fffaeb', label: 'check' },
  tip: { icon: Lightbulb, color: '#175cd3', bg: '#eff8ff', label: 'tip' },
};

export function ExteriorReview({ issues, onPick }) {
  const count = (k) => issues.filter((i) => i.severity === k).length;
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="exterior-review">
      <div>
        <h3 style={{ fontSize: 16, fontFamily: 'var(--font-body)', fontWeight: 600, margin: 0 }}>Design review</h3>
        <p style={muted}>Roofing versus roof pitch, weather protection, contrast and other checks a roofer or architect would raise.</p>
      </div>
      <div style={{ display: 'flex', gap: 10, fontSize: 12 }}>
        {Object.entries(SEV).map(([k, v]) => <span key={k} style={{ color: v.color, fontWeight: 600 }}>{count(k)} {v.label}</span>)}
      </div>
      {issues.length === 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 14, borderRadius: 10, background: '#ecfdf3', color: '#067647', fontSize: 13 }}>
          <CheckCircle2 size={16} /> Nothing to fix — the design passes every check.
        </div>
      )}
      {issues.map((i) => {
        const s = SEV[i.severity]; const Icon = s.icon;
        return (
          <button key={i.id} type="button" data-testid={`ext-issue-${i.severity}`} onClick={() => i.surface && onPick(i.surface)}
            style={{ display: 'flex', gap: 10, textAlign: 'left', padding: '10px 12px', borderRadius: 10, border: '1px solid transparent', background: s.bg, cursor: i.surface ? 'pointer' : 'default', fontFamily: 'inherit' }}>
            <Icon size={16} color={s.color} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{i.title}</span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{i.detail}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── photo of the house ────────────────────────────────────────────────

export function HousePhoto({ photo, onUpload, onRemove, onAnalyse, analysing, analysis, onApply, onDismiss, compare, setCompare }) {
  const input = useRef(null);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 600 }}>Photo of your house <span style={{ fontWeight: 400, color: 'var(--color-text-muted)' }}>(optional)</span></div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a house photo" style={{ display: 'none' }}
        onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) onUpload(f); }} />
      {!photo ? (
        <button type="button" onClick={() => input.current && input.current.click()} style={{ ...smallBtn, justifyContent: 'center', padding: '14px 10px', borderStyle: 'dashed', flexDirection: 'column', gap: 4 }}>
          <Camera size={18} />
          <span style={{ fontWeight: 600 }}>Start from a photo of the front</span>
          <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Compare it with the 3D model, or let AI read the roof, floors and materials</span>
        </button>
      ) : (
        <>
          <img src={photo} alt="Your house today" style={{ width: '100%', borderRadius: 10, display: 'block', border: '1px solid var(--color-border)' }} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" style={smallBtn} onClick={onAnalyse} disabled={analysing}>{analysing ? <Spinner size="sm" /> : <Sparkles size={13} />} Read with AI</button>
            <button type="button" style={smallBtn} aria-pressed={compare.on} onClick={() => setCompare((c) => ({ ...c, on: !c.on }))}><ImageIcon size={13} /> {compare.on ? 'Hide' : 'Compare'} in 3D</button>
            <button type="button" style={smallBtn} onClick={() => input.current && input.current.click()}><Camera size={13} /> Replace</button>
            <button type="button" style={smallBtn} onClick={onRemove}><Trash2 size={13} /> Remove</button>
          </div>
          {analysis && (
            <div data-testid="house-analysis" style={{ padding: 12, borderRadius: 10, background: 'var(--gradient-soft)', border: '1px solid var(--color-border-strong)', fontSize: 12, lineHeight: 1.6 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>What the AI sees</div>
              {analysis.summary && <div style={{ color: 'var(--color-text-secondary)' }}>{analysis.summary}</div>}
              <div>{analysis.floors} floor{analysis.floors > 1 ? 's' : ''} · {analysis.roof_type} roof{analysis.roof_type !== 'flat' ? ` ~${analysis.roof_pitch}°` : ''} · about {analysis.width_m} × {analysis.depth_m} m</div>
              <div>{[analysis.garage !== 'none' && `garage on the ${analysis.garage}`, analysis.porch && 'porch', analysis.chimney && 'chimney', `${analysis.windows_per_floor} windows per floor`].filter(Boolean).join(' · ')}</div>
              {(analysis.wall || analysis.roof) && <div>Walls: {analysis.wall || '—'} · Roof: {(analysis.roof || '—').replace('_', ' ')}</div>}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <Button size="sm" onClick={onApply}>Build the house from this</Button>
                <Button size="sm" variant="secondary" onClick={onDismiss}>Dismiss</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
