import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Plus, Trash2, ExternalLink, Search, Link2, Copy, Printer, FileText, Upload, X, RotateCcw, CheckCircle2, XCircle,
} from 'lucide-react';
import { Button } from '../ui';
import { Swatch, money } from './ui';
import ProposalDocument, { PRINT_CSS } from './ProposalDocument';
import {
  STATUSES, statusInfo, groupLines, unitLabel, CUSTOM_UNITS, LABOUR_UNITS, designPalette, budgetStatus,
} from './estimating';
import { compressPhoto } from '../interior3d/photo';

/**
 * Houzz Pro–style project views shown in place of the 3D canvas:
 *   SelectionsView  – every finish, piece of furniture, custom item and labour line with price, status and include
 *   MoodBoardView   – palette, inspiration images, materials and furniture in use, room photos, notes
 *   ProposalView    – estimate settings + live client proposal, share link, print / PDF, CSV
 */

const $ = (n) => money(n, 1);
const newKey = (p) => `${p}${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;

const field = {
  padding: '6px 8px', borderRadius: 7, border: '1px solid var(--color-border)', fontSize: 12, fontFamily: 'inherit',
  outline: 'none', background: '#fff', boxSizing: 'border-box',
};
const chip = (on) => ({
  padding: '4px 10px', borderRadius: 14, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit',
  border: '1px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'),
  background: on ? 'var(--color-accent-light)' : '#fff', color: on ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)', fontWeight: on ? 600 : 400,
});
const smallBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', fontSize: 12, borderRadius: 8, cursor: 'pointer',
  fontFamily: 'inherit', border: '1px solid var(--color-border)', background: '#fff', color: 'var(--color-text-secondary)',
};
const page = { position: 'absolute', inset: 0, overflowY: 'auto', background: '#faf9f7' };

function LineSwatch({ line }) {
  const s = line.swatch;
  if (s && s.def) return <Swatch def={s.def} tint={s.tint} size={30} radius={6} />;
  const color = s && s.color;
  const letter = line.category === 'Labour' ? '🛠' : line.customId ? '★' : '';
  return (
    <span style={{ width: 30, height: 30, borderRadius: 6, flexShrink: 0, background: color || 'var(--color-surface-2)', border: '1px solid rgba(0,0,0,0.08)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13 }}>
      {letter}
    </span>
  );
}

function PriceInput({ line, onPrice }) {
  const [draft, setDraft] = useState(null);
  return (
    <input
      type="number" min={0} step={line.unit === 'pc' ? 10 : 1} aria-label={`Unit price of ${line.name}`}
      value={draft === null ? line.unitPrice : draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null && draft !== '' && Number.isFinite(parseFloat(draft))) onPrice(line, Math.max(0, parseFloat(draft)));
        setDraft(null);
      }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      style={{ ...field, width: 86, textAlign: 'right' }}
    />
  );
}

// ── custom item form ──────────────────────────────────────────────────

function CustomItemForm({ groups, onAdd, onCancel }) {
  const [f, setF] = useState({ room: groups[0] ? groups[0].id : '', name: '', category: '', vendor: '', url: '', qty: 1, unit: 'pc', unit_price: '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    if (!f.name.trim()) { toast.error('Give the item a name.'); return; }
    if (f.url && !/^https?:\/\//.test(f.url)) { toast.error('The product link must start with http:// or https://'); return; }
    onAdd({ ...f, id: newKey('c'), name: f.name.trim(), qty: Math.max(0, parseFloat(f.qty) || 0), unit_price: Math.max(0, parseFloat(f.unit_price) || 0) });
  };
  return (
    <form onSubmit={submit} data-testid="custom-item-form" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 8, padding: 14, background: '#fff', border: '1px solid var(--color-border)', borderRadius: 12, marginBottom: 16 }}>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Area
        <select aria-label="Custom item area" value={f.room} onChange={set('room')} style={{ ...field, width: '100%', marginTop: 3 }}>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          <option value="">General</option>
        </select>
      </label>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)', gridColumn: 'span 2' }}>Item
        <input aria-label="Custom item name" value={f.name} onChange={set('name')} placeholder="e.g. Bespoke oak shelving" style={{ ...field, width: '100%', marginTop: 3 }} />
      </label>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Category
        <input aria-label="Custom item category" value={f.category} onChange={set('category')} placeholder="Joinery, Lighting…" style={{ ...field, width: '100%', marginTop: 3 }} />
      </label>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Vendor
        <input aria-label="Custom item vendor" value={f.vendor} onChange={set('vendor')} style={{ ...field, width: '100%', marginTop: 3 }} />
      </label>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)', gridColumn: 'span 2' }}>Product link
        <input aria-label="Custom item link" value={f.url} onChange={set('url')} placeholder="https://…" style={{ ...field, width: '100%', marginTop: 3 }} />
      </label>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Quantity
        <input aria-label="Custom item quantity" type="number" min={0} value={f.qty} onChange={set('qty')} style={{ ...field, width: '100%', marginTop: 3 }} />
      </label>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Unit
        <select aria-label="Custom item unit" value={f.unit} onChange={set('unit')} style={{ ...field, width: '100%', marginTop: 3 }}>
          {CUSTOM_UNITS.map((u) => <option key={u} value={u}>{unitLabel(u)}</option>)}
        </select>
      </label>
      <label style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Unit price ($)
        <input aria-label="Custom item price" type="number" min={0} value={f.unit_price} onChange={set('unit_price')} style={{ ...field, width: '100%', marginTop: 3 }} />
      </label>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
        <Button size="sm" type="submit">Add to selections</Button>
        <Button size="sm" variant="secondary" type="button" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

// ── selections ────────────────────────────────────────────────────────

/** budget target: type the client's budget, see how much of it the design uses */
export function BudgetBar({ total, budget, onBudget }) {
  const st = budgetStatus(total, budget);
  const pct = st ? Math.min(100, Math.round(st.used * 100)) : 0;
  return (
    <div data-testid="budget-bar" style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: 12, padding: '10px 14px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
      <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
        Client budget $
        <input type="number" min={0} step={500} aria-label="Client budget" value={budget || ''} placeholder="not set"
          onChange={(e) => onBudget(e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0))}
          style={{ ...field, width: 110 }} />
      </label>
      {st ? (
        <>
          <div style={{ flex: 1, minWidth: 160, height: 10, borderRadius: 6, background: 'var(--color-surface-2)', overflow: 'hidden' }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Budget used">
            <div style={{ width: `${pct}%`, height: '100%', background: st.over ? '#d92d20' : st.used > 0.9 ? '#f79009' : '#12b76a' }} />
          </div>
          <span data-testid="budget-status" style={{ fontSize: 13, fontWeight: 600, color: st.over ? '#b42318' : '#067647' }}>
            {st.over ? `${$(-st.left)} over budget` : `${$(st.left)} left · ${Math.round(st.used * 100)}% used`}
          </span>
        </>
      ) : <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Set the client’s budget to see if the design fits it.</span>}
    </div>
  );
}

export function SelectionsView({ lines, totals, roomGroups = [], onSelection, onPrice, onAddCustom, onRemoveCustom, onOpenProposal, budget = 0, onBudget }) {
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const q = query.trim().toLowerCase();
  const visible = lines.filter((l) => (status === 'all' || l.status === status) && (!q || `${l.name} ${l.detail} ${l.group}`.toLowerCase().includes(q)));
  const groups = groupLines(visible);
  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s.id, lines.filter((l) => l.status === s.id).length])), [lines]);

  return (
    <div style={page} data-testid="selections-view">
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '20px 24px 120px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Selections</h2>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>
              Everything in this design with its price. Untick a line to leave it out of the estimate, set its status as the client decides, and change any price to your supplier’s.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Estimated design price</div>
            <div data-testid="selections-total" style={{ fontSize: 28, fontWeight: 700, color: 'var(--color-accent-dark)' }}>{$(totals.total)}</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{totals.count} included · {totals.excluded} left out · approved {$(totals.approved)}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          <button type="button" style={chip(status === 'all')} onClick={() => setStatus('all')}>All ({lines.length})</button>
          {STATUSES.map((s) => <button key={s.id} type="button" style={chip(status === s.id)} onClick={() => setStatus(s.id)}>{s.label} ({counts[s.id] || 0})</button>)}
          <div style={{ position: 'relative', marginLeft: 'auto' }}>
            <Search size={13} style={{ position: 'absolute', left: 8, top: 8, color: 'var(--color-text-muted)' }} />
            <input aria-label="Search selections" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...field, paddingLeft: 26, width: 180 }} />
          </div>
          <Button size="sm" onClick={() => setAdding((a) => !a)}><Plus size={14} /> Custom item</Button>
        </div>

        {onBudget && <BudgetBar total={totals.total} budget={budget} onBudget={onBudget} />}

        {adding && <CustomItemForm groups={roomGroups} onAdd={(item) => { onAddCustom(item); setAdding(false); }} onCancel={() => setAdding(false)} />}

        {groups.length === 0 && <p style={{ color: 'var(--color-text-muted)', fontSize: 14, padding: 20, textAlign: 'center' }}>Nothing matches.</p>}
        {groups.map((g) => {
          const groupTotal = g.lines.filter((l) => l.include).reduce((s, l) => s + l.cost, 0);
          return (
            <section key={g.id} style={{ background: '#fff', border: '1px solid var(--color-border)', borderRadius: 12, marginBottom: 14, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: '1px solid var(--color-border)', background: 'var(--color-surface-2)' }}>
                <strong style={{ fontSize: 14 }}>{g.name}</strong>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{g.lines.length} lines</span>
                <select
                  aria-label={`Set status for all of ${g.name}`} value="" style={{ ...field, marginLeft: 'auto' }}
                  onChange={(e) => { const v = e.target.value; if (v) g.lines.forEach((l) => onSelection(l.key, { status: v })); }}
                >
                  <option value="">Set all to…</option>
                  {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
                <strong style={{ fontSize: 14, minWidth: 90, textAlign: 'right' }}>{$(groupTotal)}</strong>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ color: 'var(--color-text-muted)', textAlign: 'left' }}>
                    <th style={{ width: 34, padding: '6px 0 6px 14px', fontWeight: 500 }}>Use</th>
                    <th style={{ fontWeight: 500 }}>Item</th>
                    <th style={{ fontWeight: 500, textAlign: 'right' }}>Qty</th>
                    <th style={{ fontWeight: 500, textAlign: 'right' }}>Unit price</th>
                    <th style={{ fontWeight: 500, textAlign: 'right' }}>Total</th>
                    <th style={{ fontWeight: 500, paddingLeft: 12 }}>Status</th>
                    <th style={{ fontWeight: 500 }}>Note</th>
                    <th style={{ width: 30 }} />
                  </tr>
                </thead>
                <tbody>
                  {g.lines.map((l) => {
                    const st = statusInfo(l.status);
                    return (
                      <tr key={l.key} data-testid={`line-${l.key}`} style={{ borderTop: '1px solid var(--color-border)', opacity: l.include ? 1 : 0.5 }}>
                        <td style={{ padding: '8px 0 8px 14px' }}>
                          <input type="checkbox" aria-label={`Include ${l.name}`} checked={l.include} disabled={l.status === 'declined'}
                            onChange={(e) => onSelection(l.key, { include: e.target.checked })} style={{ accentColor: '#7c3aed' }} />
                        </td>
                        <td style={{ padding: '6px 8px 6px 0' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <LineSwatch line={l} />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                {l.name}
                                {l.url && <a href={l.url} target="_blank" rel="noopener noreferrer" aria-label={`Open product page for ${l.name}`} style={{ marginLeft: 6, color: 'var(--color-accent)' }}><ExternalLink size={11} /></a>}
                              </div>
                              <div style={{ color: 'var(--color-text-muted)' }}>{[l.category, l.detail].filter(Boolean).join(' · ')}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{l.unit === 'pc' ? l.qty : (+l.qty).toFixed(1)} {unitLabel(l.unit)}</td>
                        <td style={{ textAlign: 'right', paddingLeft: 8 }}><PriceInput line={l} onPrice={onPrice} /></td>
                        <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap', paddingLeft: 8 }}>{$(l.cost)}</td>
                        <td style={{ paddingLeft: 12 }}>
                          <select aria-label={`Status of ${l.name}`} value={l.status} onChange={(e) => onSelection(l.key, { status: e.target.value })}
                            style={{ ...field, color: st.color, background: st.bg, borderColor: 'transparent', fontWeight: 600 }}>
                            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                          </select>
                        </td>
                        <td style={{ paddingRight: 6 }}>
                          <input aria-label={`Note for ${l.name}`} defaultValue={l.note} maxLength={500} placeholder="Note…"
                            onBlur={(e) => { if (e.target.value !== l.note) onSelection(l.key, { note: e.target.value }); }} style={{ ...field, width: '100%', minWidth: 110 }} />
                        </td>
                        <td>
                          {l.customId && <button type="button" aria-label={`Remove ${l.name}`} onClick={() => onRemoveCustom(l.customId)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}><Trash2 size={13} /></button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          );
        })}
        <p style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
          Changing the price of a catalogue finish or furniture item updates it everywhere it is used in this design. Declined lines are always left out.
        </p>
      </div>
      <div style={{ position: 'sticky', bottom: 0, background: 'rgba(255,255,255,0.96)', borderTop: '1px solid var(--color-border)', padding: '10px 24px', display: 'flex', alignItems: 'center', gap: 18, justifyContent: 'flex-end', fontSize: 13, backdropFilter: 'blur(4px)' }}>
        <span>Subtotal <strong>{$(totals.subtotal)}</strong></span>
        {totals.markup > 0 && <span>Markup <strong>{$(totals.markup)}</strong></span>}
        {totals.contingency > 0 && <span>Contingency <strong>{$(totals.contingency)}</strong></span>}
        {totals.tax > 0 && <span>Tax <strong>{$(totals.tax)}</strong></span>}
        <span style={{ fontSize: 15 }}>Total <strong style={{ color: 'var(--color-accent-dark)' }}>{$(totals.total)}</strong></span>
        <Button size="sm" onClick={onOpenProposal}><FileText size={14} /> Estimate & proposal</Button>
      </div>
    </div>
  );
}

// ── mood board ────────────────────────────────────────────────────────

export function MoodBoardView({ lines, board, brief = {}, photos = [], onMoodboard }) {
  const mood = board.moodboard;
  const palette = mood.palette.length ? mood.palette : designPalette(lines, brief.palette || []);
  const [newColour, setNewColour] = useState('#9cb39b');
  const materials = [];
  const seenMat = new Set();
  lines.filter((l) => l.swatch && l.swatch.def).forEach((l) => {
    const k = `${l.catalogId}|${l.swatch.tint}`;
    if (seenMat.has(k)) return; seenMat.add(k);
    materials.push({ ...l, uses: lines.filter((x) => x.catalogId === l.catalogId && x.swatch && x.swatch.def).map((x) => `${x.group !== 'Exterior' ? `${x.group} ` : ''}${x.name.toLowerCase()}`) });
  });
  const furniture = [];
  const seenF = new Set();
  lines.filter((l) => l.category === 'Furniture').forEach((l) => { if (!seenF.has(l.catalogId)) { seenF.add(l.catalogId); furniture.push(l); } });

  const addImages = async (files) => {
    const room = 8 - mood.images.length;
    if (room <= 0) { toast.error('A mood board holds up to 8 images.'); return; }
    const added = [];
    for (const file of Array.from(files).slice(0, room)) {
      try { added.push(await compressPhoto(file)); } catch (err) { toast.error(err.message || 'Could not use that image.'); }
    }
    if (added.length) onMoodboard({ images: [...mood.images, ...added] });
  };

  const tile = { background: '#fff', border: '1px solid var(--color-border)', borderRadius: 12, padding: 14 };
  return (
    <div style={page} data-testid="moodboard-view">
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '20px 24px 60px' }}>
        <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Mood board</h2>
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '4px 0 16px' }}>
          The look of this design in one place — share it with the client together with the proposal.
        </p>

        {brief.summary && <div style={{ ...tile, marginBottom: 14, fontSize: 14, lineHeight: 1.7 }}>{brief.style && <strong style={{ color: 'var(--color-accent-dark)' }}>{brief.style} — </strong>}{brief.summary}</div>}

        <div style={{ ...tile, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <strong style={{ fontSize: 14 }}>Colour palette</strong>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="color" aria-label="New palette colour" value={newColour} onChange={(e) => setNewColour(e.target.value)} style={{ width: 28, height: 28, border: 'none', padding: 0, background: 'none' }} />
              <button type="button" style={smallBtn} onClick={() => onMoodboard({ palette: [...palette.filter((c) => c !== newColour.toLowerCase()), newColour.toLowerCase()].slice(0, 12) })}><Plus size={12} /> Add colour</button>
              {mood.palette.length > 0 && <button type="button" style={smallBtn} onClick={() => onMoodboard({ palette: [] })}><RotateCcw size={12} /> From design</button>}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {palette.map((c) => (
              <div key={c} style={{ width: 92, textAlign: 'center' }}>
                <div style={{ height: 70, borderRadius: 10, background: c, border: '1px solid rgba(0,0,0,0.08)', position: 'relative' }}>
                  <button type="button" aria-label={`Remove colour ${c}`} onClick={() => onMoodboard({ palette: palette.filter((x) => x !== c) })} style={{ position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.85)', cursor: 'pointer', fontSize: 10, lineHeight: '18px', padding: 0 }}>×</button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 4 }}>{c}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ ...tile, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <strong style={{ fontSize: 14 }}>Inspiration images <span style={{ fontWeight: 400, color: 'var(--color-text-muted)' }}>({mood.images.length}/8)</span></strong>
            <label style={{ ...smallBtn, cursor: mood.images.length >= 8 ? 'not-allowed' : 'pointer' }}>
              <Upload size={12} /> Add images
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="Add inspiration images" disabled={mood.images.length >= 8} style={{ display: 'none' }}
                onChange={(e) => { const f = e.target.files; e.target.value = ''; if (f && f.length) addImages(f); }} />
            </label>
          </div>
          {mood.images.length === 0 && photos.length === 0
            ? <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>Add pictures that capture the feeling you are after — products, textures, rooms you love.</p>
            : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: 10 }}>
                {mood.images.map((src, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={src} alt={`Inspiration ${i + 1}`} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10, display: 'block' }} />
                    <button type="button" aria-label={`Remove image ${i + 1}`} onClick={() => onMoodboard({ images: mood.images.filter((_, k) => k !== i) })} style={{ position: 'absolute', top: 6, right: 6, border: 'none', borderRadius: '50%', width: 22, height: 22, background: 'rgba(255,255,255,0.9)', cursor: 'pointer', padding: 0 }}><X size={12} /></button>
                  </div>
                ))}
                {photos.map((p) => (
                  <figure key={p.id} style={{ margin: 0 }}>
                    <img src={p.photo} alt={`${p.name} today`} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10, display: 'block' }} />
                    <figcaption style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 3 }}>{p.name} — today</figcaption>
                  </figure>
                ))}
              </div>
            )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 14, marginBottom: 14 }} className="responsive-grid">
          <div style={tile}>
            <strong style={{ fontSize: 14 }}>Materials & finishes</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(130px,1fr))', gap: 12, marginTop: 10 }}>
              {materials.map((m) => (
                <div key={`${m.catalogId}${m.swatch.tint}`}>
                  <Swatch def={m.swatch.def} tint={m.swatch.tint} size={130} radius={10} />
                  <div style={{ fontSize: 12, fontWeight: 600, marginTop: 5 }}>{m.detail}</div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-muted)', lineHeight: 1.4 }}>{[...new Set(m.uses)].slice(0, 3).join(', ')}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={tile}>
            <strong style={{ fontSize: 14 }}>Furniture</strong>
            {furniture.length === 0 && <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>No furniture in this design.</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              {furniture.map((f) => (
                <div key={f.catalogId} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
                  <span style={{ width: 26, height: 26, borderRadius: 7, background: f.swatch.color, border: '1px solid rgba(0,0,0,0.08)', flexShrink: 0 }} />
                  <span style={{ flex: 1 }}>{f.name}</span>
                  <strong>{$(f.unitPrice)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={tile}>
          <strong style={{ fontSize: 14 }}>Notes for the client</strong>
          <textarea aria-label="Mood board notes" defaultValue={mood.notes} maxLength={2000} rows={4} placeholder="The story behind the design, what to look and feel for…"
            onBlur={(e) => { if (e.target.value !== mood.notes) onMoodboard({ notes: e.target.value }); }}
            style={{ ...field, width: '100%', marginTop: 8, fontSize: 13, resize: 'vertical' }} />
        </div>
      </div>
    </div>
  );
}

// ── estimate & proposal ───────────────────────────────────────────────

function NumberField({ label, value, onChange, suffix, step = 1, max }) {
  return (
    <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
      {label}
      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <input type="number" aria-label={label} min={0} max={max} step={step} value={value}
          onChange={(e) => onChange(e.target.value === '' ? 0 : Math.max(0, Math.min(max || Infinity, parseFloat(e.target.value) || 0)))}
          style={{ ...field, width: '100%' }} />
        {suffix && <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{suffix}</span>}
      </span>
    </label>
  );
}

export function ProposalView({
  kind, title, lines, totals, board, brief = {}, thumbnail, designer, approval = {}, shareToken, sharing, dirty, options = [],
  onEstimate, onShare, onUnshare, onResetApproval, onDownloadCsv,
}) {
  const est = board.estimate;
  const setClient = (k, v) => onEstimate({ client: { ...est.client, [k]: v } });
  const setLabour = (id, patch) => onEstimate({ labour: est.labour.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const shareUrl = shareToken ? `${window.location.origin}/proposal/${shareToken}` : '';
  const palette = board.moodboard.palette.length ? board.moodboard.palette : designPalette(lines, brief.palette || []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareUrl); toast.success('Link copied — send it to your client.'); } catch { toast.error('Copy the link from the box.'); }
  };
  const answered = approval.status === 'approved' || approval.status === 'declined';

  return (
    <div style={{ ...page, display: 'flex' }} data-testid="proposal-view">
      <style>{PRINT_CSS}</style>
      <aside className="proposal-no-print" style={{ width: 340, flexShrink: 0, background: '#fff', borderRight: '1px solid var(--color-border)', overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Estimate & proposal</h2>
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>Set your terms, preview what the client sees, then send the link.</p>
        </div>

        {answered && (
          <div style={{ padding: 12, borderRadius: 10, background: approval.status === 'approved' ? '#ecfdf3' : '#fef3f2', fontSize: 12, lineHeight: 1.6 }} data-testid="approval-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: approval.status === 'approved' ? '#067647' : '#b42318' }}>
              {approval.status === 'approved' ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
              {approval.status === 'approved' ? 'Approved' : 'Declined'} by {approval.name}
            </div>
            {approval.total > 0 && Math.abs(approval.total - totals.total) > 0.5 && (
              <div style={{ color: '#b54708' }}>Total changed since then ({$(approval.total)} → {$(totals.total)}). Ask the client to review again.</div>
            )}
            {approval.comment && <div>“{approval.comment}”</div>}
            <button type="button" style={{ ...smallBtn, marginTop: 6 }} onClick={onResetApproval}><RotateCcw size={12} /> Ask for a new approval</button>
          </div>
        )}

        <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--color-border-strong)', background: 'var(--gradient-soft)' }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}><Link2 size={14} /> Client link</div>
          {shareToken ? (
            <>
              <input readOnly aria-label="Proposal link" value={shareUrl} onFocus={(e) => e.target.select()} style={{ ...field, width: '100%' }} />
              <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                <button type="button" style={smallBtn} onClick={copy}><Copy size={12} /> Copy link</button>
                <a href={shareUrl} target="_blank" rel="noopener noreferrer" style={{ ...smallBtn, textDecoration: 'none' }}><ExternalLink size={12} /> Open</a>
                <button type="button" style={{ ...smallBtn, color: '#b42318' }} onClick={onUnshare}>Turn off</button>
              </div>
              {dirty && <div style={{ fontSize: 11, color: '#b54708', marginTop: 6 }}>Save the design so the client sees your latest changes.</div>}
            </>
          ) : (
            <>
              <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: '0 0 8px' }}>The client opens the proposal without an account and can approve or decline it online.</p>
              <Button size="sm" onClick={onShare} loading={sharing}><Link2 size={13} /> Create client link</Button>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" style={smallBtn} onClick={() => window.print()}><Printer size={12} /> Print / PDF</button>
          <button type="button" style={smallBtn} onClick={onDownloadCsv}><FileText size={12} /> CSV</button>
        </div>

        <div style={{ height: 1, background: 'var(--color-border)' }} />
        <div style={{ fontSize: 13, fontWeight: 600 }}>Client</div>
        {[['name', 'Client name'], ['email', 'Client email'], ['phone', 'Client phone'], ['address', 'Project address']].map(([k, label]) => (
          <input key={k} aria-label={label} placeholder={label} defaultValue={est.client[k]} maxLength={k === 'address' ? 300 : 200}
            onBlur={(e) => { if (e.target.value !== est.client[k]) setClient(k, e.target.value); }} style={{ ...field, width: '100%' }} />
        ))}

        <div style={{ height: 1, background: 'var(--color-border)' }} />
        <div style={{ fontSize: 13, fontWeight: 600 }}>Pricing</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <NumberField label="Markup" suffix="%" value={est.markup_pct} max={300} onChange={(v) => onEstimate({ markup_pct: v })} />
          <NumberField label="Contingency" suffix="%" value={est.contingency_pct} max={100} onChange={(v) => onEstimate({ contingency_pct: v })} />
          <NumberField label="Tax" suffix="%" value={est.tax_pct} max={100} step={0.5} onChange={(v) => onEstimate({ tax_pct: v })} />
          <NumberField label="Discount" suffix="$" value={est.discount} step={50} onChange={(v) => onEstimate({ discount: v })} />
          <NumberField label="Valid for" suffix="days" value={est.valid_days} max={365} onChange={(v) => onEstimate({ valid_days: Math.max(1, Math.round(v)) })} />
        </div>

        <div style={{ height: 1, background: 'var(--color-border)' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Labour & installation</span>
          <button type="button" style={smallBtn} onClick={() => onEstimate({ labour: [...est.labour, { id: newKey('l'), name: 'Installation', qty: 8, unit: 'hr', rate: 45 }] })}><Plus size={12} /> Add</button>
        </div>
        {est.labour.length === 0 && <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: 0 }}>Finish prices already include fitting. Add trades here for extra work (demolition, electrics, plumbing…).</p>}
        {est.labour.map((l) => (
          <div key={l.id} style={{ display: 'grid', gridTemplateColumns: '1fr 52px 58px 64px 22px', gap: 4, alignItems: 'center' }}>
            <input aria-label="Labour description" defaultValue={l.name} onBlur={(e) => e.target.value.trim() && setLabour(l.id, { name: e.target.value.trim() })} style={field} />
            <input aria-label="Labour quantity" type="number" min={0} value={l.qty} onChange={(e) => setLabour(l.id, { qty: Math.max(0, parseFloat(e.target.value) || 0) })} style={field} />
            <select aria-label="Labour unit" value={l.unit} onChange={(e) => setLabour(l.id, { unit: e.target.value })} style={field}>
              {LABOUR_UNITS.map((u) => <option key={u} value={u}>{unitLabel(u)}</option>)}
            </select>
            <input aria-label="Labour rate" type="number" min={0} value={l.rate} onChange={(e) => setLabour(l.id, { rate: Math.max(0, parseFloat(e.target.value) || 0) })} style={field} />
            <button type="button" aria-label={`Remove ${l.name}`} onClick={() => onEstimate({ labour: est.labour.filter((x) => x.id !== l.id) })} style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 0 }}><Trash2 size={13} /></button>
          </div>
        ))}

        <div style={{ height: 1, background: 'var(--color-border)' }} />
        <label style={{ fontSize: 13, fontWeight: 600 }}>Terms
          <textarea aria-label="Proposal terms" defaultValue={est.terms} rows={5} maxLength={4000}
            onBlur={(e) => { if (e.target.value !== est.terms) onEstimate({ terms: e.target.value }); }}
            style={{ ...field, width: '100%', marginTop: 6, fontWeight: 400, resize: 'vertical' }} />
        </label>
      </aside>

      <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
        <ProposalDocument
          kind={kind} title={title} designer={designer} client={est.client} validDays={est.valid_days} thumbnail={thumbnail}
          brief={brief} palette={palette} images={board.moodboard.images} lines={lines} totals={totals} settings={est}
          terms={est.terms} approval={approval} options={options}
        />
      </div>
    </div>
  );
}
