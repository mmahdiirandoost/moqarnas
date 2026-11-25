import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Printer } from 'lucide-react';
import { proposalAPI } from '../services/api';
import { Button, Spinner } from '../components/ui';
import ProposalDocument, { PRINT_CSS } from '../components/studio3d/ProposalDocument';
import {
  normalizeBoard, interiorLines, exteriorLines, boardLines, applySelections, computeTotals, designPalette,
} from '../components/studio3d/estimating';
import { sanitizeRoom } from '../components/interior3d/rooms';
import { withLinks } from '../components/interior3d/plan';
import { buildParams as exteriorParams, buildMaterials as exteriorMaterials } from '../components/exterior3d/catalog';
import { buildPackages } from '../components/exterior3d/packages';

/**
 * Public client proposal — opened from the secret link the designer sends; no account needed.
 * The client reviews the priced selections and approves or declines with their name as signature.
 */

/** priced lines + totals for whatever the proposal endpoint returned */
export function proposalModel(data) {
  const board = normalizeBoard(data.board);
  let base;
  let groups = {};
  if (data.kind === 'exterior') {
    base = exteriorLines(exteriorParams(data.params || {}), exteriorMaterials(data.materials || {}), board.prices);
  } else {
    const rooms = (data.rooms || []).map(sanitizeRoom);
    groups = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
    base = interiorLines(withLinks(rooms, data.connections || []), data.price_overrides || {});
  }
  const lines = applySelections([...base, ...boardLines(board, groups)], board.selections);
  let options = [];
  if (data.kind === 'exterior') {
    const params = exteriorParams(data.params || {});
    options = buildPackages(exteriorMaterials(data.materials || {}), board.prices, (mats) => computeTotals(
      applySelections([...exteriorLines(params, mats, board.prices), ...boardLines(board, {})], board.selections), board.estimate,
    ).total, params);
  }
  return { board, lines, totals: computeTotals(lines, board.estimate), options };
}

export default function ProposalPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    proposalAPI.get(token)
      .then(({ data: d }) => { setData(d); setName(((d.board || {}).estimate || {}).client ? d.board.estimate.client.name || '' : ''); })
      .catch((err) => setError((err.response && err.response.data && err.response.data.error) || 'This proposal could not be opened.'));
  }, [token]);

  const model = useMemo(() => (data ? proposalModel(data) : null), [data]);

  const respond = async (decision) => {
    if (!name.trim()) { setFormError('Please type your full name to sign.'); return; }
    setSending(true); setFormError('');
    try {
      const { data: res } = await proposalAPI.respond(token, { decision, name: name.trim(), comment: comment.trim(), total: model.totals.total });
      setData((d) => ({ ...d, approval: res.approval })); setChanging(false);
    } catch (err) {
      setFormError((err.response && err.response.data && err.response.data.error) || 'Could not send your answer. Please try again.');
    } finally { setSending(false); }
  };

  if (error) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--gradient-soft)' }}>
        <div style={{ textAlign: 'center', maxWidth: 420 }}>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26 }}>Proposal not available</h1>
          <p style={{ color: 'var(--color-text-secondary)' }}>{error} Ask your designer for a new link.</p>
        </div>
      </div>
    );
  }
  if (!data || !model) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner size="lg" /></div>;

  const { board, lines, totals, options } = model;
  const approval = data.approval || {};
  const answered = approval.status === 'approved' || approval.status === 'declined';
  const palette = board.moodboard.palette.length ? board.moodboard.palette : designPalette(lines, (data.brief || {}).palette || []);

  return (
    <div style={{ minHeight: '100vh', background: '#f6f4fa', padding: '24px 16px 60px' }}>
      <style>{PRINT_CSS}</style>
      <div className="proposal-no-print" style={{ maxWidth: 860, margin: '0 auto 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--gradient-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>R</div>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>Renovate</span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => window.print()}><Printer size={14} /> Print / PDF</Button>
      </div>

      <ProposalDocument
        kind={data.kind} title={data.name} designer={data.designer || {}} client={board.estimate.client}
        date={new Date(data.updated_at || Date.now())} validDays={board.estimate.valid_days} thumbnail={data.thumbnail}
        brief={data.brief || {}} palette={palette} images={board.moodboard.images} lines={lines} totals={totals}
        settings={board.estimate} terms={board.estimate.terms} approval={approval} options={options}
      />

      <div className="proposal-no-print" style={{ maxWidth: 860, margin: '18px auto 0', background: '#fff', borderRadius: 14, padding: '22px 26px', boxShadow: '0 4px 24px rgba(30,20,51,0.08)' }} data-testid="proposal-response">
        {answered && !changing ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {approval.status === 'approved' ? <CheckCircle2 color="#067647" /> : <XCircle color="#b42318" />}
            <div style={{ flex: 1 }}>
              <strong>Thank you{approval.name ? `, ${approval.name}` : ''}.</strong>{' '}
              {approval.status === 'approved' ? 'Your approval has been sent to your designer.' : 'Your designer has been told you declined this proposal.'}
            </div>
            <Button variant="secondary" size="sm" onClick={() => setChanging(true)}>Change my answer</Button>
          </div>
        ) : (
          <>
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 4px' }}>Your answer</h2>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 14px' }}>Typing your name below counts as your signature for the total of {'$' + totals.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)', gap: 10 }}>
              <input aria-label="Your full name" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120}
                style={{ padding: '9px 12px', borderRadius: 9, border: '1px solid var(--color-border)', fontSize: 14, fontFamily: 'inherit' }} />
              <input aria-label="Comment for your designer" placeholder="Comment for your designer (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000}
                style={{ padding: '9px 12px', borderRadius: 9, border: '1px solid var(--color-border)', fontSize: 14, fontFamily: 'inherit' }} />
            </div>
            {formError && <p style={{ color: '#b42318', fontSize: 13, margin: '8px 0 0' }}>{formError}</p>}
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <Button onClick={() => respond('approve')} loading={sending}><CheckCircle2 size={15} /> Approve proposal</Button>
              <Button variant="secondary" onClick={() => respond('decline')} disabled={sending}><XCircle size={15} /> Decline</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
