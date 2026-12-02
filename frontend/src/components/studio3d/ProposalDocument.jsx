import React from 'react';
import Brand from '../layout/Brand';
import { groupLines, unitLabel } from './estimating';
import { money } from './format';

/**
 * The client proposal: cover, concept and palette, mood images, priced selections per area, totals,
 * terms and the approval block. Used for the designer's live preview, printing / PDF and the public link.
 */

const $ = (n) => money(n, 1);
const cents = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  .proposal-print, .proposal-print * { visibility: visible !important; }
  .proposal-print { position: absolute !important; left: 0; top: 0; width: 100% !important; box-shadow: none !important; margin: 0 !important; }
  .proposal-no-print { display: none !important; }
  @page { margin: 14mm; }
}`;

function Row({ label, value, strong, muted }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: strong ? 16 : 13, fontWeight: strong ? 700 : 400, color: muted ? '#52676a' : '#172b30' }}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}

export default function ProposalDocument({
  title, kind = 'interior', designer = {}, client = {}, date = new Date(), validDays = 30, thumbnail, brief = {},
  palette = [], images = [], lines, totals, settings = {}, terms = '', approval = {}, options = [],
}) {
  const groups = groupLines(lines.filter((l) => l.include));
  const until = new Date(date.getTime() + validDays * 86400000);
  const fmt = (d) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const answered = approval && (approval.status === 'approved' || approval.status === 'declined');

  return (
    <article className="proposal-print" data-testid="proposal-document" style={{ background: '#fff', color: '#172b30', borderRadius: 14, boxShadow: '0 4px 24px rgba(23,43,48,0.08)', padding: '36px 40px', maxWidth: 860, margin: '0 auto', fontFamily: 'var(--font-body)' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap', borderBottom: '2px solid #e1f1f0', paddingBottom: 18, marginBottom: 22 }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase', color: '#087786', fontWeight: 700 }}>{kind === 'exterior' ? 'Exterior' : 'Interior'} design proposal</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, margin: '6px 0 4px' }}>{title}</h1>
          <div style={{ fontSize: 13, color: '#52676a' }}>{fmt(date)} · valid until {fmt(until)}</div>
        </div>
        <div style={{ fontSize: 13, lineHeight: 1.7, textAlign: 'right' }}>
          <Brand compact />
          {designer.name && <div><span style={{ color: '#52676a' }}>Prepared by</span> <strong>{designer.name}</strong></div>}
          {designer.email && <div style={{ color: '#52676a' }}>{designer.email}</div>}
          {client.name && <div style={{ marginTop: 6 }}><span style={{ color: '#52676a' }}>For</span> <strong>{client.name}</strong></div>}
          {client.address && <div style={{ color: '#52676a' }}>{client.address}</div>}
          {(client.email || client.phone) && <div style={{ color: '#52676a' }}>{[client.email, client.phone].filter(Boolean).join(' · ')}</div>}
        </div>
      </header>

      {(thumbnail || brief.summary || palette.length > 0) && (
        <section style={{ display: 'grid', gridTemplateColumns: thumbnail ? 'minmax(0,1.3fr) minmax(0,1fr)' : '1fr', gap: 22, marginBottom: 24 }}>
          {thumbnail && <img src={thumbnail} alt="3D view of the design" style={{ width: '100%', borderRadius: 10, display: 'block', objectFit: 'cover', aspectRatio: '16 / 10' }} />}
          <div>
            {brief.style && <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: '#087786', fontWeight: 700 }}>{brief.style}</div>}
            {brief.summary && <p style={{ fontSize: 14, lineHeight: 1.7, margin: '6px 0 12px' }}>{brief.summary}</p>}
            {palette.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {palette.map((c) => <span key={c} title={c} style={{ width: 34, height: 34, borderRadius: 8, background: c, border: '1px solid rgba(0,0,0,0.08)' }} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {images.length > 0 && (
        <section style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, images.length)}, 1fr)`, gap: 8, marginBottom: 24 }}>
          {images.slice(0, 4).map((src, i) => <img key={i} src={src} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />)}
        </section>
      )}

      <section>
        {groups.length === 0 && <p style={{ color: '#52676a', fontSize: 14 }}>No items are included in this proposal yet.</p>}
        {groups.map((g) => (
          <div key={g.id} style={{ marginBottom: 20, breakInside: 'avoid' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid #d7dfdd', paddingBottom: 4, marginBottom: 4 }}>
              <h2 style={{ fontSize: 17, fontFamily: 'var(--font-body)', fontWeight: 700, margin: 0 }}>{g.name}</h2>
              <strong style={{ fontSize: 14 }}>{$(g.lines.reduce((s, l) => s + l.cost, 0))}</strong>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ color: '#52676a', textAlign: 'left' }}>
                  <th style={{ fontWeight: 500, padding: '4px 0' }}>Item</th>
                  <th style={{ fontWeight: 500, textAlign: 'right' }}>Qty</th>
                  <th style={{ fontWeight: 500, textAlign: 'right' }}>Unit price</th>
                  <th style={{ fontWeight: 500, textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {g.lines.map((l) => (
                  <tr key={l.key} style={{ borderTop: '1px solid #ecf0ed' }}>
                    <td style={{ padding: '6px 0' }}>
                      <div style={{ fontWeight: 600 }}>{l.name}{l.status === 'approved' && <span style={{ marginLeft: 6, fontSize: 10, color: '#067647' }}>✓ approved</span>}</div>
                      {l.detail && <div style={{ color: '#52676a', fontSize: 12 }}>{l.detail}</div>}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{l.unit === 'pc' ? l.qty : (+l.qty).toFixed(1)} {unitLabel(l.unit)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{cents(l.unitPrice)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 600 }}>{cents(l.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      <section style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
        <div style={{ width: 320, maxWidth: '100%', borderTop: '2px solid #e1f1f0', paddingTop: 8 }} data-testid="proposal-totals">
          <Row label="Subtotal" value={cents(totals.subtotal)} />
          {totals.markup > 0 && <Row label={`Design & management (${settings.markup_pct}%)`} value={cents(totals.markup)} />}
          {totals.contingency > 0 && <Row label={`Contingency (${settings.contingency_pct}%)`} value={cents(totals.contingency)} />}
          {totals.discount > 0 && <Row label="Discount" value={`−${cents(totals.discount)}`} />}
          {totals.tax > 0 && <Row label={`Tax (${settings.tax_pct}%)`} value={cents(totals.tax)} />}
          <div style={{ borderTop: '1px solid #d7dfdd', marginTop: 4, paddingTop: 4 }}>
            <Row label="Total" value={cents(totals.total)} strong />
          </div>
        </div>
      </section>

      {options.length > 1 && (
        <section style={{ marginTop: 24, breakInside: 'avoid' }} data-testid="proposal-options">
          <h3 style={{ fontSize: 15, fontFamily: 'var(--font-body)', fontWeight: 700, marginBottom: 8 }}>Options</h3>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${options.length}, 1fr)`, gap: 10 }}>
            {options.map((o) => (
              <div key={o.id} style={{ border: `1.5px solid ${o.id === 'better' ? '#087786' : '#d7dfdd'}`, borderRadius: 10, padding: '10px 12px' }}>
                <div style={{ fontWeight: 700 }}>{o.label}{o.id === 'better' && <span style={{ fontSize: 11, fontWeight: 500, color: '#087786' }}> · priced above</span>}</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#064d58' }}>{cents(o.total)}</div>
                <div style={{ fontSize: 11, color: '#52676a' }}>{o.blurb}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {terms && (
        <section style={{ marginTop: 24, fontSize: 12, lineHeight: 1.7, color: '#3a4c50', whiteSpace: 'pre-wrap' }}>
          <h3 style={{ fontSize: 13, fontFamily: 'var(--font-body)', fontWeight: 700, marginBottom: 4, color: '#172b30' }}>Terms</h3>
          {terms}
        </section>
      )}

      <section style={{ marginTop: 28, padding: '16px 18px', borderRadius: 10, background: answered ? (approval.status === 'approved' ? '#ecfdf3' : '#fef3f2') : '#faf9fc', border: '1px solid #e1f1f0' }} data-testid="proposal-approval">
        {answered ? (
          <div style={{ fontSize: 14 }}>
            <strong style={{ color: approval.status === 'approved' ? '#067647' : '#b42318' }}>
              {approval.status === 'approved' ? 'Approved' : 'Declined'} by {approval.name}
            </strong>
            {approval.at && <span style={{ color: '#52676a' }}> on {fmt(new Date(approval.at))}</span>}
            {approval.total > 0 && <span style={{ color: '#52676a' }}> · total at signing {cents(approval.total)}</span>}
            {approval.comment && <div style={{ marginTop: 6, color: '#3a4c50' }}>“{approval.comment}”</div>}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30, fontSize: 12, color: '#52676a' }}>
            <div><div style={{ borderBottom: '1px solid #9aafad', height: 34 }} />Client signature</div>
            <div><div style={{ borderBottom: '1px solid #9aafad', height: 34 }} />Date</div>
          </div>
        )}
      </section>
    </article>
  );
}
