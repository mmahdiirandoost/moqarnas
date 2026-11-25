import React, { useEffect, useRef, useState, useCallback } from 'react';
import { UploadCloud, Check, Sparkles, RefreshCw, Download, ArrowLeft, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { floorPlanAPI } from '../../services/api';
import { Button, Input, Textarea, Select, Card, Badge, Spinner } from '../ui';
import FloorPlanView, { downloadSvg, downloadPng } from './FloorPlanView';
import OpenIn3DButton from './OpenIn3DButton';

const GRADIENT = 'linear-gradient(135deg,#6366f1,#8b5cf6)';
const MAX_MB = 10;

const STYLE_OPTIONS = [
  { value: '', label: 'Any style' },
  { value: 'Modern Minimalist', label: 'Modern Minimalist' },
  { value: 'Scandinavian', label: 'Scandinavian' },
  { value: 'Industrial', label: 'Industrial' },
  { value: 'Japandi', label: 'Japandi' },
  { value: 'Mid-Century Modern', label: 'Mid-Century Modern' },
  { value: 'Traditional', label: 'Traditional' },
  { value: 'Contemporary', label: 'Contemporary' },
];

const EXAMPLES = [
  'Open-plan living and kitchen, a bigger bedroom and a second bathroom',
  'Add a home office, keep two bedrooms and create more storage',
  'Family layout: 3 bedrooms, a separate laundry and a bright kitchen',
];

const EMPTY_FORM = { description: '', style: '', must_haves: '', budget_range: '', keep_structure: true };

// ── Small shared pieces ───────────────────────────────────────────────

function Stepper({ step }) {
  const items = [
    { n: 1, label: 'Upload & analyze your plan' },
    { n: 2, label: 'Describe & generate new plan' },
  ];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
      {items.map((it, i) => {
        const done = step > it.n;
        const active = step === it.n;
        return (
          <React.Fragment key={it.n}>
            {i > 0 && (
              <div style={{ flex: '0 0 48px', height: 2, background: step >= it.n ? 'var(--color-accent)' : 'var(--color-border)' }} />
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%', fontSize: 14, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: done || active ? GRADIENT : 'var(--color-surface-2)',
                color: done || active ? '#fff' : 'var(--color-text-muted)',
                boxShadow: active ? '0 0 0 4px rgba(124,58,237,0.15)' : 'none',
              }}>
                {done ? <Check size={16} /> : it.n}
              </div>
              <span style={{
                fontSize: 14, fontWeight: active ? 600 : 400,
                color: active || done ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
              }}>
                {it.label}
              </span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function Block({ title, children }) {
  return (
    <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--color-border)' }}>
      <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, fontFamily: 'var(--font-body)' }}>{title}</h3>
      {children}
    </div>
  );
}

function StatBox({ label, value, sub, accent }) {
  return (
    <div style={{
      padding: '12px 14px', borderRadius: 10,
      background: accent ? 'var(--color-accent-light)' : 'var(--color-surface-2)',
      border: accent ? '1.5px solid var(--color-border-strong)' : '1px solid transparent',
    }}>
      <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: accent ? 'var(--color-accent-dark)' : 'var(--color-text-primary)' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function Bullets({ items, color }) {
  if (!items || items.length === 0) return null;
  return (
    <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
      {items.map((t, i) => (
        <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
          <span style={{ color: color || 'var(--color-accent)', fontWeight: 700 }}>•</span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

const asPlan = (analysis) => ({
  width_m: analysis.overall && analysis.overall.width_m,
  length_m: analysis.overall && analysis.overall.length_m,
  rooms: analysis.rooms || [],
  openings: analysis.openings || [],
});

const confidenceVariant = { high: 'success', medium: 'warning', low: 'danger' };

// ── STEP 1: upload ────────────────────────────────────────────────────

function UploadStep({
  file, preview, planName, setPlanName, onFile, onClear, onAnalyze, analyzing, error,
  history, onOpen, onDelete,
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 24, alignItems: 'start' }} className="responsive-grid">
      <div>
        <Card style={{ padding: 24 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4, fontFamily: 'var(--font-body)' }}>
            Step 1 — Upload your current floor plan
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 18 }}>
            Claude will read the image and detect every room, door, window and dimension.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            style={{ display: 'none' }}
            onChange={(e) => { onFile(e.target.files && e.target.files[0]); e.target.value = ''; }}
          />

          {!preview ? (
            <div
              onClick={() => inputRef.current && inputRef.current.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); onFile(e.dataTransfer.files && e.dataTransfer.files[0]); }}
              style={{
                border: '2px dashed ' + (dragOver ? 'var(--color-accent)' : 'var(--color-border-strong)'),
                background: dragOver ? 'var(--color-accent-light)' : 'var(--color-surface-2)',
                borderRadius: 14, padding: '48px 24px', textAlign: 'center', cursor: 'pointer', transition: 'all 0.15s',
              }}
            >
              <div style={{
                width: 56, height: 56, borderRadius: 16, background: GRADIENT, margin: '0 auto 14px',
                display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(124,58,237,0.3)',
              }}>
                <UploadCloud size={26} color="#fff" />
              </div>
              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>Drop your floor plan here</div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                or click to browse · PNG, JPG or WebP · up to {MAX_MB} MB
              </div>
            </div>
          ) : (
            <div>
              <div style={{
                border: '1px solid var(--color-border)', borderRadius: 12, background: '#fff',
                padding: 12, display: 'flex', justifyContent: 'center',
              }}>
                <img src={preview} alt="Your floor plan" style={{ maxWidth: '100%', maxHeight: 380, objectFit: 'contain' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, fontSize: 12, color: 'var(--color-text-muted)' }}>
                <span>{file && file.name} · {file ? (file.size / 1024 / 1024).toFixed(2) : 0} MB</span>
                <button
                  onClick={onClear}
                  disabled={analyzing}
                  style={{ background: 'none', border: 'none', color: 'var(--color-accent)', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}
                >
                  Choose a different image
                </button>
              </div>
            </div>
          )}

          {preview && (
            <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Input
                label="Name this plan (optional)"
                placeholder="e.g. Brooklyn apartment"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                disabled={analyzing}
              />

              {error && (
                <div style={{ padding: '12px 14px', background: 'var(--color-red-light)', color: '#991b1b', borderRadius: 10, fontSize: 13, lineHeight: 1.6 }}>
                  {error}
                </div>
              )}

              {analyzing ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', background: 'var(--gradient-soft)', borderRadius: 12 }}>
                  <Spinner size="md" />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>Claude is reading your floor plan…</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                      Detecting rooms, doors, windows and dimensions. This usually takes 15–40 seconds.
                    </div>
                  </div>
                </div>
              ) : (
                <Button size="lg" onClick={onAnalyze} style={{ background: GRADIENT }}>
                  <Sparkles size={15} /> Upload & analyze plan
                </Button>
              )}
            </div>
          )}
        </Card>

        {history.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, color: 'var(--color-text-secondary)' }}>
              Your previous floor plans
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {history.slice(0, 6).map((h) => (
                <div key={h.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                  background: '#fff', border: '1px solid var(--color-border)', borderRadius: 10,
                }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 8, overflow: 'hidden', flexShrink: 0,
                    background: 'var(--color-surface-2)', border: '1px solid var(--color-border)',
                  }}>
                    {h.image_url && <img src={h.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                  </div>
                  <button
                    onClick={() => onOpen(h)}
                    style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', minWidth: 0 }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {h.name || 'Floor plan'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {h.room_count} rooms · {new Date(h.created_at).toLocaleDateString()}
                    </div>
                  </button>
                  <Badge variant={h.status === 'generated' ? 'success' : 'accent'}>
                    {h.status === 'generated' ? 'New plan ready' : 'Analyzed'}
                  </Badge>
                  <button
                    onClick={() => onDelete(h)}
                    title="Delete"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4, display: 'flex' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* tips */}
      <Card style={{ padding: 20 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, fontFamily: 'var(--font-body)' }}>How it works</h3>
        <ol style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
          <li><strong>Upload</strong> a picture of your current plan.</li>
          <li>Claude <strong>reads it</strong> and redraws it as a clean digital plan.</li>
          <li><strong>Describe</strong> the layout you want.</li>
          <li>Claude <strong>designs a new plan</strong> with furniture, a change list and a cost estimate.</li>
        </ol>
        <h3 style={{ fontSize: 14, fontWeight: 600, margin: '20px 0 10px', fontFamily: 'var(--font-body)' }}>For the best result</h3>
        <Bullets items={[
          'Use a top-down plan, not an angled photo.',
          'Dark lines on a light background work best.',
          'Include written dimensions if the plan has them — Claude uses them for scale.',
          'Crop out titles, tables and large margins.',
        ]} />
      </Card>
    </div>
  );
}

// ── STEP 2 (left): description form ───────────────────────────────────

function DescribeForm({ plan, form, setForm, onGenerate, generating, onBack, hasResult }) {
  const a = plan.analysis || {};
  const overall = a.overall || {};
  return (
    <div style={{ position: 'sticky', top: 80 }}>
      <Card>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 8, overflow: 'hidden', flexShrink: 0,
            border: '1px solid var(--color-border)', background: 'var(--color-surface-2)',
          }}>
            {plan.image_url && <img src={plan.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {plan.name || 'Floor plan'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              {(a.rooms || []).length} rooms · {overall.total_area_m2} m²
            </div>
          </div>
          <button
            onClick={onBack}
            disabled={generating}
            style={{
              display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none',
              color: 'var(--color-accent)', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit',
            }}
          >
            <ArrowLeft size={13} /> Change
          </button>
        </div>

        <form onSubmit={onGenerate} style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, fontFamily: 'var(--font-body)' }}>
            Step 2 — Describe your new plan
          </h2>

          <div>
            <Textarea
              label="What do you want to change? *"
              rows={5}
              placeholder="e.g. Open up the kitchen to the living room, make the master bedroom bigger and add a second bathroom…"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setForm({ ...form, description: ex })}
                  style={{
                    padding: '4px 10px', borderRadius: 20, border: '1px solid var(--color-border)',
                    background: '#fff', color: 'var(--color-text-secondary)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  {ex.length > 44 ? ex.slice(0, 44) + '…' : ex}
                </button>
              ))}
            </div>
          </div>

          <Select
            label="Style"
            options={STYLE_OPTIONS}
            value={form.style}
            onChange={(e) => setForm({ ...form, style: e.target.value })}
          />
          <Textarea
            label="Must-haves (optional)"
            rows={2}
            placeholder="e.g. 3 bedrooms, walk-in wardrobe, natural light in the kitchen"
            value={form.must_haves}
            onChange={(e) => setForm({ ...form, must_haves: e.target.value })}
          />
          <Input
            label="Budget (optional)"
            placeholder="e.g. $20,000 – $35,000"
            value={form.budget_range}
            onChange={(e) => setForm({ ...form, budget_range: e.target.value })}
          />

          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            <input
              type="checkbox"
              checked={form.keep_structure}
              onChange={(e) => setForm({ ...form, keep_structure: e.target.checked })}
              style={{ marginTop: 3, accentColor: '#7c3aed' }}
            />
            <span>
              <strong style={{ color: 'var(--color-text-primary)' }}>Keep the structure</strong> — outer walls and wet areas
              (kitchen / bathroom plumbing) stay in place. Untick to allow bigger changes.
            </span>
          </label>

          <Button type="submit" size="lg" loading={generating} style={{ background: GRADIENT }}>
            <Sparkles size={15} />
            {generating ? 'Designing…' : hasResult ? 'Regenerate new plan' : 'Generate new plan'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

// ── STEP 2 (right): what Claude read ──────────────────────────────────

function AnalysisView({ plan, onReanalyze, analyzing }) {
  const [tab, setTab] = useState('read');
  const a = plan.analysis || {};
  const overall = a.overall || {};
  const rooms = a.rooms || [];

  const tabBtn = (id, label) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      style={{
        padding: '6px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
        border: '1px solid ' + (tab === id ? 'var(--color-accent)' : 'var(--color-border)'),
        background: tab === id ? 'var(--color-accent-light)' : '#fff',
        color: tab === id ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)',
        fontWeight: tab === id ? 600 : 400,
      }}
    >
      {label}
    </button>
  );

  return (
    <Card style={{ overflow: 'hidden' }}>
      <div style={{
        padding: '16px 20px', background: 'var(--gradient-soft)', borderBottom: '1px solid var(--color-border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
            <Check size={16} color="var(--color-green)" />
            <span style={{ fontSize: 15, fontWeight: 600 }}>Step 1 complete — your plan was analyzed</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{a.summary}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <OpenIn3DButton plan={asPlan(a)} name={plan.name || 'My home'} summary={a.summary || ''} />
          <Button variant="secondary" size="sm" loading={analyzing} onClick={onReanalyze}>
            <RefreshCw size={13} /> Re-analyze
          </Button>
        </div>
      </div>

      <div style={{ padding: '14px 20px', display: 'flex', gap: 8 }}>
        {tabBtn('read', 'What Claude read')}
        {tabBtn('original', 'Your upload')}
      </div>

      <div style={{ padding: '0 20px 18px' }}>
        <div style={{ border: '1px solid var(--color-border)', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
          {tab === 'read' ? (
            <FloorPlanView plan={asPlan(a)} showFurniture={false} />
          ) : (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 12 }}>
              {plan.image_url
                ? <img src={plan.image_url} alt="Your uploaded plan" style={{ maxWidth: '100%', maxHeight: 440, objectFit: 'contain' }} />
                : <span style={{ fontSize: 13, color: 'var(--color-text-muted)', padding: 24 }}>Image not available.</span>}
            </div>
          )}
        </div>
        <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>
          Doesn’t match your plan? Press <strong>Re-analyze</strong>, or go back and upload a clearer image.
        </p>
      </div>

      <div style={{ padding: '0 20px 18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 10 }}>
        <StatBox label="Size" value={overall.width_m + ' × ' + overall.length_m + ' m'} />
        <StatBox label="Total area" value={overall.total_area_m2 + ' m²'} />
        <StatBox label="Rooms" value={rooms.length} />
        <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--color-surface-2)' }}>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginBottom: 6 }}>Scale confidence</div>
          <Badge variant={confidenceVariant[overall.scale_confidence] || 'default'}>
            {overall.scale_confidence || 'unknown'}
          </Badge>
        </div>
      </div>

      <Block title={'Detected rooms (' + rooms.length + ')'}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: 8 }}>
          {rooms.map((r) => (
            <div key={r.id} style={{ padding: '8px 12px', background: 'var(--color-surface-2)', borderRadius: 8, fontSize: 13 }}>
              <div style={{ fontWeight: 600 }}>{r.name}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{r.w} × {r.h} m · {r.area_m2} m²</div>
            </div>
          ))}
        </div>
      </Block>

      {a.issues && a.issues.length > 0 && (
        <Block title="Weak points in the current layout">
          <Bullets items={a.issues} color="var(--color-amber)" />
        </Block>
      )}
      {a.fixed_elements && a.fixed_elements.length > 0 && (
        <Block title="Probably fixed (hard to move)">
          <Bullets items={a.fixed_elements} />
        </Block>
      )}
      {a.validation_warnings && a.validation_warnings.length > 0 && (
        <Block title="Reading notes">
          <Bullets items={a.validation_warnings} color="var(--color-amber)" />
        </Block>
      )}

      <div style={{ padding: '14px 20px', fontSize: 13, color: 'var(--color-text-secondary)', background: 'var(--color-surface-2)' }}>
        👈 Now describe the layout you want and press <strong>Generate new plan</strong>.
      </div>
    </Card>
  );
}

// ── STEP 2 (right): generated result ──────────────────────────────────

function ResultView({ plan }) {
  const newRef = useRef(null);
  const [showFurniture, setShowFurniture] = useState(true);
  const result = plan.result || {};
  const newPlan = result.plan || {};
  const oldPlan = asPlan(plan.analysis || {});
  const oldArea = plan.analysis && plan.analysis.overall ? plan.analysis.overall.total_area_m2 : 0;
  const newArea = newPlan.total_area_m2 || 0;
  const diff = Math.round((newArea - oldArea) * 10) / 10;
  const slug = (result.title || 'new-floor-plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const warnings = [
    ...(result.warnings || []),
    ...(result.validation_warnings || []).map((w) => 'Layout check: ' + w),
  ];

  return (
    <Card style={{ overflow: 'hidden' }}>
      <div style={{
        padding: '18px 20px', background: 'var(--gradient-soft)', borderBottom: '1px solid var(--color-border)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      }}>
        <div>
          <Badge variant="success" style={{ marginBottom: 6 }}>New plan ready</Badge>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26 }}>{result.title}</h2>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <OpenIn3DButton plan={newPlan} name={result.title} summary={result.summary || ''} />
          <Button variant="secondary" size="sm" onClick={() => downloadSvg(newRef.current, slug + '.svg')}>
            <Download size={13} /> SVG
          </Button>
          <Button variant="secondary" size="sm" onClick={() => downloadPng(newRef.current, slug + '.png')}>
            <Download size={13} /> PNG
          </Button>
        </div>
      </div>

      {/* before / after */}
      <div style={{ padding: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 16 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Current plan
          </div>
          <div style={{ border: '1px solid var(--color-border)', borderRadius: 12, overflow: 'hidden' }}>
            <FloorPlanView plan={oldPlan} showFurniture={false} />
          </div>
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-accent)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              New plan (AI)
            </span>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showFurniture}
                onChange={(e) => setShowFurniture(e.target.checked)}
                style={{ accentColor: '#7c3aed' }}
              />
              Furniture
            </label>
          </div>
          <div style={{ border: '2px solid var(--color-accent)', borderRadius: 12, overflow: 'hidden', boxShadow: 'var(--shadow-md)' }}>
            <FloorPlanView ref={newRef} plan={newPlan} furniture={result.furniture || []} showFurniture={showFurniture} />
          </div>
        </div>
      </div>

      <div style={{ padding: '0 20px 18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 10 }}>
        <StatBox label="Current area" value={oldArea + ' m²'} />
        <StatBox label="New area" value={newArea + ' m²'} sub={diff === 0 ? 'same footprint' : (diff > 0 ? '+' : '') + diff + ' m²'} />
        <StatBox label="Rooms" value={((plan.analysis && plan.analysis.rooms) || []).length + ' → ' + (newPlan.rooms || []).length} />
        <StatBox label="Rough cost" value={result.estimated_cost_range || '—'} accent />
      </div>

      {result.concept && (
        <Block title="Design concept">
          <p style={{ fontSize: 14, lineHeight: 1.9, color: 'var(--color-text-secondary)', whiteSpace: 'pre-line' }}>{result.concept}</p>
        </Block>
      )}

      {result.changes && result.changes.length > 0 && (
        <Block title={'What changed (' + result.changes.length + ')'}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {result.changes.map((c, i) => (
              <div key={i} style={{ padding: '12px 14px', background: 'var(--color-surface-2)', borderRadius: 10, borderLeft: '3px solid var(--color-accent)' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>{c.title}</div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>{c.detail}</div>
                {c.reason && (
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4, fontStyle: 'italic' }}>Why: {c.reason}</div>
                )}
              </div>
            ))}
          </div>
        </Block>
      )}

      {(newPlan.rooms || []).length > 0 && (
        <Block title="New rooms">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: 8 }}>
            {newPlan.rooms.map((r) => (
              <div key={r.id} style={{ padding: '8px 12px', background: 'var(--color-surface-2)', borderRadius: 8, fontSize: 13 }}>
                <div style={{ fontWeight: 600 }}>{r.name}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{r.w} × {r.h} m · {r.area_m2} m²</div>
              </div>
            ))}
          </div>
        </Block>
      )}

      {result.circulation && (
        <Block title="Circulation & flow">
          <p style={{ fontSize: 14, lineHeight: 1.8, color: 'var(--color-text-secondary)' }}>{result.circulation}</p>
        </Block>
      )}

      {result.structural_notes && result.structural_notes.length > 0 && (
        <Block title="Structural & services notes">
          <Bullets items={result.structural_notes} />
        </Block>
      )}

      {warnings.length > 0 && (
        <Block title="Things to double-check">
          <Bullets items={warnings} color="var(--color-amber)" />
        </Block>
      )}

      <div style={{ padding: '12px 20px', background: 'var(--color-surface-2)', fontSize: 12, color: 'var(--color-text-muted)', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span>AI-generated concept — have an architect or engineer verify structural changes before building.</span>
        <span>Tokens used: {plan.tokens_used ? Number(plan.tokens_used).toLocaleString() : '—'}</span>
      </div>
    </Card>
  );
}

// ── Wizard ────────────────────────────────────────────────────────────

export default function FloorPlanWizard() {
  const [step, setStep] = useState(1);
  const [plan, setPlan] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [planName, setPlanName] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [rightTab, setRightTab] = useState('result');

  const loadHistory = useCallback(() => {
    floorPlanAPI.list()
      .then(({ data }) => setHistory(Array.isArray(data) ? data : (data.results || [])))
      .catch(() => {});
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  // free the object URL of the previous preview
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const errMsg = (err, fallback) =>
    (err.response && err.response.data && err.response.data.error) || fallback;

  const handleFile = (f) => {
    if (!f) return;
    if (!f.type || !f.type.startsWith('image/')) {
      toast.error('Please choose an image file (PNG, JPG or WebP).');
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      toast.error('That image is larger than ' + MAX_MB + ' MB.');
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setError('');
    if (!planName) setPlanName(f.name.replace(/\.[^.]+$/, ''));
  };

  const clearFile = () => { setFile(null); setPreview(null); setError(''); };

  const startOver = () => {
    setPlan(null); setFile(null); setPreview(null); setPlanName('');
    setForm(EMPTY_FORM); setError(''); setStep(1); setRightTab('result');
  };

  // STEP 1 — upload + analyze
  const handleAnalyze = async () => {
    if (!file) return;
    setAnalyzing(true);
    setError('');
    const fd = new FormData();
    fd.append('image', file);
    fd.append('name', planName || 'My floor plan');
    try {
      const { data } = await floorPlanAPI.create(fd);
      setPlan(data);
      setStep(2);
      setRightTab('result');
      loadHistory();
      toast.success('Plan analyzed — now describe what you want.');
    } catch (err) {
      const msg = errMsg(err, 'Could not analyze the plan. Please try again.');
      setError(msg);
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleReanalyze = async () => {
    if (!plan) return;
    setAnalyzing(true);
    try {
      const { data } = await floorPlanAPI.analyze(plan.id);
      setPlan(data);
      toast.success('Plan re-analyzed.');
    } catch (err) {
      toast.error(errMsg(err, 'Re-analysis failed.'));
    } finally {
      setAnalyzing(false);
    }
  };

  // STEP 2 — describe + generate
  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!plan) return;
    if (form.description.trim().length < 10) {
      toast.error('Please describe what you want in at least a sentence.');
      return;
    }
    setGenerating(true);
    try {
      const { data } = await floorPlanAPI.generate(plan.id, form);
      setPlan(data);
      setRightTab('result');
      loadHistory();
      toast.success('New floor plan generated!');
    } catch (err) {
      toast.error(errMsg(err, 'Generation failed. Please try again.'));
    } finally {
      setGenerating(false);
    }
  };

  const openPlan = async (item) => {
    try {
      const { data } = await floorPlanAPI.get(item.id);
      setPlan(data);
      setForm({
        description: data.description || '',
        style: data.style || '',
        must_haves: data.must_haves || '',
        budget_range: data.budget_range || '',
        keep_structure: data.keep_structure !== false,
      });
      setRightTab('result');
      setStep(2);
    } catch {
      toast.error('Could not open that plan.');
    }
  };

  const deletePlan = async (item) => {
    if (!window.confirm('Delete this floor plan?')) return;
    try {
      await floorPlanAPI.delete(item.id);
      if (plan && plan.id === item.id) startOver();
      loadHistory();
    } catch {
      toast.error('Could not delete.');
    }
  };

  const hasResult = !!(plan && plan.status === 'generated' && plan.result && plan.result.plan);

  return (
    <div>
      <Stepper step={step} />

      {step === 1 && (
        <UploadStep
          file={file}
          preview={preview}
          planName={planName}
          setPlanName={setPlanName}
          onFile={handleFile}
          onClear={clearFile}
          onAnalyze={handleAnalyze}
          analyzing={analyzing}
          error={error}
          history={history}
          onOpen={openPlan}
          onDelete={deletePlan}
        />
      )}

      {step === 2 && plan && (
        <div style={{ display: 'grid', gridTemplateColumns: '380px minmax(0,1fr)', gap: 24, alignItems: 'start' }} className="responsive-grid">
          <DescribeForm
            plan={plan}
            form={form}
            setForm={setForm}
            onGenerate={handleGenerate}
            generating={generating}
            onBack={startOver}
            hasResult={hasResult}
          />

          <div>
            {generating ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 420, gap: 18, textAlign: 'center' }}>
                <div style={{
                  width: 64, height: 64, borderRadius: 20, background: GRADIENT, fontSize: 28,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-glow)',
                }}>
                  📐
                </div>
                <div>
                  <p style={{ fontWeight: 600, fontSize: 16, marginBottom: 6 }}>Claude is designing your new floor plan…</p>
                  <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', maxWidth: 380 }}>
                    Re-arranging rooms, placing doors, windows and furniture. This can take up to a minute.
                  </p>
                </div>
                <Spinner size="md" />
              </div>
            ) : hasResult ? (
              <>
                <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                  {[['result', 'New plan'], ['analysis', 'Analysis of your upload']].map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setRightTab(id)}
                      style={{
                        padding: '6px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
                        border: '1px solid ' + (rightTab === id ? 'var(--color-accent)' : 'var(--color-border)'),
                        background: rightTab === id ? 'var(--color-accent-light)' : '#fff',
                        color: rightTab === id ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)',
                        fontWeight: rightTab === id ? 600 : 400,
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {rightTab === 'result'
                  ? <ResultView plan={plan} />
                  : <AnalysisView plan={plan} onReanalyze={handleReanalyze} analyzing={analyzing} />}
              </>
            ) : (
              <AnalysisView plan={plan} onReanalyze={handleReanalyze} analyzing={analyzing} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
