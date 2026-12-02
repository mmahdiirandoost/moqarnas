import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Sparkles, Copy, Save, RefreshCw,
  ChevronDown, ChevronUp, ArrowRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { aiDesignAPI, projectsAPI } from '../services/api';
import { Button, Input, Textarea, Select, Card, Badge, Spinner, StatusBadge } from '../components/ui';
import FloorPlanWizard from '../components/floorplan/FloorPlanWizard';
import AI3DPanel from '../components/studio3d/AI3DPanel';

// ── Per-type configuration (no JSX in data) ───────────────────────────
const TYPES = {
  interior: {
    label: 'Interior Design',
    emoji: '🏠',
    gradient: 'linear-gradient(135deg,#087786,#178b99)',
    description: 'AI designs your room from scratch — materials, colors, furniture, cost breakdown.',
    rooms: [
      { value: '', label: 'Select room type...' },
      { value: 'bathroom',    label: 'Bathroom' },
      { value: 'kitchen',     label: 'Kitchen' },
      { value: 'bedroom',     label: 'Bedroom' },
      { value: 'living_room', label: 'Living Room' },
      { value: 'dining_room', label: 'Dining Room' },
      { value: 'home_office', label: 'Home Office' },
      { value: 'basement',    label: 'Basement' },
      { value: 'full_home',   label: 'Full Home' },
    ],
  },
  exterior: {
    label: 'Exterior Design',
    emoji: '🌿',
    gradient: 'linear-gradient(135deg,#36626a,#4c7073)',
    description: 'Transform facades, gardens and outdoor living areas with AI landscape design.',
    rooms: [
      { value: '', label: 'Select area type...' },
      { value: 'house_facade',   label: 'House Facade' },
      { value: 'garden',         label: 'Garden / Landscaping' },
      { value: 'driveway',       label: 'Driveway & Entry' },
      { value: 'outdoor_living', label: 'Outdoor Living Area' },
      { value: 'balcony',        label: 'Balcony / Terrace' },
      { value: 'pool_area',      label: 'Pool Area' },
      { value: 'rooftop',        label: 'Rooftop Garden' },
    ],
  },
  floor: {
    label: 'Floor Plan Design',
    emoji: '📐',
    gradient: 'linear-gradient(135deg,#375d6a,#178b99)',
    description: 'Upload your current plan, describe what you want, and OpenAI redraws a new layout with furniture, changes and costs.',
    rooms: [
      { value: '', label: 'Select layout type...' },
      { value: 'open_plan',      label: 'Open Plan Layout' },
      { value: 'bedroom_layout', label: 'Bedroom Floor Plan' },
      { value: 'kitchen_layout', label: 'Kitchen Floor Plan' },
      { value: 'office_layout',  label: 'Office Floor Plan' },
      { value: 'full_floor',     label: 'Full Floor Plan' },
    ],
  },
};

const STYLES = [
  { value: '', label: 'Any style' },
  { value: 'Modern Minimalist',  label: 'Modern Minimalist' },
  { value: 'Scandinavian',       label: 'Scandinavian' },
  { value: 'Industrial',         label: 'Industrial' },
  { value: 'Japandi',            label: 'Japandi' },
  { value: 'Mid-Century Modern', label: 'Mid-Century Modern' },
  { value: 'Bohemian',           label: 'Bohemian' },
  { value: 'Traditional',        label: 'Traditional' },
  { value: 'Mediterranean',      label: 'Mediterranean' },
  { value: 'Farmhouse',          label: 'Farmhouse' },
  { value: 'Art Deco',           label: 'Art Deco' },
  { value: 'Contemporary',       label: 'Contemporary' },
  { value: 'Tropical',           label: 'Tropical' },
];

// ── Collapsible section ───────────────────────────────────────────────
function Section({ title, children, defaultOpen = true, badge }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderBottom: '1px solid var(--color-border)' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', padding: '16px 20px',
          background: 'none', border: 'none', cursor: 'pointer',
          fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)',
          fontFamily: 'inherit',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {title}
          {badge && <Badge variant="violet">{badge}</Badge>}
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && <div style={{ padding: '0 20px 20px' }}>{children}</div>}
    </div>
  );
}

// ── Color swatch ──────────────────────────────────────────────────────
function Swatch({ color, label }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{
        width: 52, height: 52, borderRadius: 12, background: color,
        border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)',
      }} />
      <span style={{ fontSize: 11, color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>{label}</span>
      <span style={{ fontSize: 10, color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>{color}</span>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────
export default function AIDesignStudio() {
  const location = useLocation();
  const urlType  = new URLSearchParams(location.search).get('type');

  const [activeTab,  setActiveTab]  = useState((urlType && TYPES[urlType]) ? urlType : 'interior');
  const [generating, setGenerating] = useState(false);
  const [result,     setResult]     = useState(null);
  const [history,    setHistory]    = useState([]);
  const [projects,   setProjects]   = useState([]);
  const [form, setForm] = useState({
    room_type: '', user_idea: '', style: '',
    color_palette: '', budget_range: '', room_dimensions: '',
    special_requirements: '', project: '',
  });

  // Sync tab when URL changes
  useEffect(() => {
    if (urlType && TYPES[urlType]) setActiveTab(urlType);
  }, [urlType]);

  // Reload history when tab changes
  useEffect(() => {
    aiDesignAPI.history({ design_type: activeTab })
      .then(({ data }) => setHistory(data.results || data || []))
      .catch(() => {});
    projectsAPI.list()
      .then(({ data }) => setProjects(data.results || data || []))
      .catch(() => {});
    setResult(null);
    setForm(f => ({ ...f, room_type: '', user_idea: '' }));
  }, [activeTab]);

  const cfg = TYPES[activeTab];

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!form.room_type || !form.user_idea.trim()) {
      toast.error('Please select a type and describe your idea.');
      return;
    }
    setGenerating(true);
    setResult(null);
    try {
      const { data } = await aiDesignAPI.generate({ ...form, design_type: activeTab });
      setResult(data);
      setHistory(prev => [data, ...prev]);
      toast.success('Design generated!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Generation failed. Check your OpenAI configuration.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!result) return;
    try {
      await aiDesignAPI.save(result.id, {
        title: activeTab + ' – ' + form.room_type,
        project: form.project || undefined,
      });
      toast.success('Design saved!');
    } catch {
      toast.error('Could not save.');
    }
  };

  const copyPrompt = () => {
    if (result && result.image_prompt) {
      navigator.clipboard.writeText(result.image_prompt);
      toast.success('Prompt copied!');
    }
  };

  const areaLabel = activeTab === 'floor' ? 'space' : activeTab === 'exterior' ? 'outdoor area' : 'room';

  return (
    <div style={{ padding: '32px 0', minHeight: '100vh' }}>
      <div className="container">

        {/* ── Page header ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 28 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 14, fontSize: 24,
            background: 'var(--gradient-primary)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(8,119,134,0.3)',
          }}>
            ✨
          </div>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32 }}>AI Design Studio</h1>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>
              Describe your space — OpenAI generates a full professional design package.
            </p>
          </div>
        </div>

        {/* ── Design type tabs ── */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
          {Object.entries(TYPES).map(([key, typeCfg]) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 18px', borderRadius: 12, fontFamily: 'inherit',
                  border: '2px solid ' + (isActive ? 'var(--color-accent)' : 'var(--color-border)'),
                  background: isActive ? 'var(--color-accent-light)' : '#fff',
                  cursor: 'pointer', transition: 'all 0.2s',
                  boxShadow: isActive ? '0 0 0 3px rgba(8,119,134,0.12)' : 'none',
                }}
              >
                <div style={{
                  width: 28, height: 28, borderRadius: 8, fontSize: 15,
                  background: isActive ? typeCfg.gradient : 'var(--color-surface-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'background 0.2s',
                }}>
                  {typeCfg.emoji}
                </div>
                <span style={{
                  fontSize: 14,
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)',
                }}>
                  {typeCfg.label}
                </span>
                {(key === 'exterior' || key === 'floor') && (
                  <Badge variant="magenta" style={{ fontSize: 10 }}>New</Badge>
                )}
              </button>
            );
          })}
        </div>

        {/* Type description pill */}
        <div style={{
          padding: '12px 18px', background: 'var(--gradient-soft)', borderRadius: 10,
          marginBottom: 28, fontSize: 14, color: 'var(--color-text-secondary)',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{ fontSize: 20 }}>{cfg.emoji}</span>
          <span>
            <strong style={{ color: 'var(--color-accent-dark)' }}>{cfg.label}:</strong>{' '}
            {cfg.description}
          </span>
        </div>

        {(activeTab === 'interior' || activeTab === 'exterior') && <AI3DPanel kind={activeTab} form={form} concept={result} />}

        {/* ── Two-column layout ── */}
        {activeTab === 'floor' ? (
          <FloorPlanWizard />
        ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 24, alignItems: 'start' }} className="responsive-grid">

          {/* ── Left: form ── */}
          <div style={{ position: 'sticky', top: 80 }}>
            <Card>
              <div style={{ padding: '18px 20px 16px', borderBottom: '1px solid var(--color-border)' }}>
                <h2 style={{ fontSize: 15, fontWeight: 600 }}>
                  Describe your {areaLabel}
                </h2>
              </div>

              <form onSubmit={handleGenerate} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Select
                  label={cfg.label + ' type *'}
                  options={cfg.rooms}
                  value={form.room_type}
                  onChange={e => setForm({ ...form, room_type: e.target.value })}
                />

                <Textarea
                  label="Your vision *"
                  rows={5}
                  placeholder={
                    activeTab === 'exterior'
                      ? 'e.g. Mediterranean garden with terracotta pots, water feature, olive trees...'
                      : activeTab === 'floor'
                      ? 'e.g. Open plan for a family of 4, separate zones for living, dining, play...'
                      : 'e.g. Calm spa-like bathroom with natural stone, freestanding tub, greenery...'
                  }
                  value={form.user_idea}
                  onChange={e => setForm({ ...form, user_idea: e.target.value })}
                />

                <Select
                  label="Style preference"
                  options={STYLES}
                  value={form.style}
                  onChange={e => setForm({ ...form, style: e.target.value })}
                />

                <Input
                  label="Colors / finishes (optional)"
                  placeholder={activeTab === 'exterior' ? 'e.g. Warm grey, dark timber, brass' : 'e.g. Sage green, warm white, walnut'}
                  value={form.color_palette}
                  onChange={e => setForm({ ...form, color_palette: e.target.value })}
                />

                <Input
                  label={activeTab === 'exterior' ? 'Area dimensions (optional)' : 'Room dimensions (optional)'}
                  placeholder={activeTab === 'exterior' ? 'e.g. 8m × 12m garden' : 'e.g. 10ft × 14ft, 9ft ceiling'}
                  value={form.room_dimensions}
                  onChange={e => setForm({ ...form, room_dimensions: e.target.value })}
                />

                <Input
                  label="Budget range (optional)"
                  placeholder="e.g. $15,000 – $30,000"
                  value={form.budget_range}
                  onChange={e => setForm({ ...form, budget_range: e.target.value })}
                />

                <Textarea
                  label="Special requirements (optional)"
                  rows={2}
                  placeholder={activeTab === 'exterior' ? 'e.g. Privacy screening needed, no lawn...' : 'e.g. Wheelchair access, keep existing fireplace...'}
                  value={form.special_requirements}
                  onChange={e => setForm({ ...form, special_requirements: e.target.value })}
                />

                {projects.length > 0 && (
                  <Select
                    label="Link to project (optional)"
                    options={[{ value: '', label: 'No project' }, ...projects.map(p => ({ value: p.id, label: p.title }))]}
                    value={form.project}
                    onChange={e => setForm({ ...form, project: e.target.value })}
                  />
                )}

                <Button
                  type="submit"
                  loading={generating}
                  size="lg"
                  style={{ marginTop: 4, background: cfg.gradient }}
                >
                  <Sparkles size={15} />
                  {generating ? 'Generating...' : 'Generate ' + cfg.label}
                </Button>

                {generating && (
                  <p style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'center' }}>
                    OpenAI is working on your design — usually 15–30 seconds.
                  </p>
                )}
              </form>
            </Card>

            {/* Recent history */}
            {history.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, color: 'var(--color-text-secondary)' }}>
                  Recent {cfg.label}s
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {history.slice(0, 5).map(h => (
                    <button
                      key={h.id}
                      onClick={() => setResult(h)}
                      style={{
                        width: '100%', textAlign: 'left', padding: '10px 14px',
                        background: result && result.id === h.id ? 'var(--color-accent-light)' : 'white',
                        border: '1px solid ' + (result && result.id === h.id ? 'var(--color-accent)' : 'var(--color-border)'),
                        borderRadius: 8, cursor: 'pointer', fontSize: 13,
                        fontFamily: 'inherit',
                      }}
                    >
                      <div style={{ fontWeight: 500, textTransform: 'capitalize', marginBottom: 2 }}>
                        {(h.room_type || '').replace(/_/g, ' ')}
                        {h.generated_description ? ' — ' + h.generated_description : ''}
                      </div>
                      <div style={{ color: 'var(--color-text-muted)', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {h.user_idea}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Right: result panel ── */}
          <div>
            {/* Empty state */}
            {!result && !generating && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400, textAlign: 'center' }}>
                <div style={{ width: 80, height: 80, borderRadius: 24, background: 'var(--gradient-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16, fontSize: 36 }}>
                  ✨
                </div>
                <h3 style={{ fontSize: 20, fontFamily: 'var(--font-display)', marginBottom: 8 }}>
                  Your design will appear here
                </h3>
                <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', maxWidth: 360 }}>
                  Fill in the form and click generate. OpenAI will produce a complete {cfg.label.toLowerCase()} package.
                </p>
              </div>
            )}

            {/* Generating state */}
            {generating && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400, gap: 20 }}>
                <div style={{
                  width: 64, height: 64, borderRadius: 20, background: cfg.gradient, fontSize: 28,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: 'var(--shadow-glow)',
                }}>
                  {cfg.emoji}
                </div>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontWeight: 600, fontSize: 16, marginBottom: 8 }}>Generating {cfg.label}…</p>
                  <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    OpenAI is analysing your idea and crafting a professional design package.
                  </p>
                </div>
                <Spinner size="md" />
              </div>
            )}

            {/* Result */}
            {result && !generating && (
              <Card style={{ overflow: 'hidden' }}>

                {/* Result header */}
                <div style={{
                  padding: '20px 20px 16px', background: 'var(--gradient-soft)',
                  display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
                  gap: 12, borderBottom: '1px solid var(--color-border)',
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span style={{ fontSize: 20 }}>{cfg.emoji}</span>
                      <StatusBadge status={result.status} />
                      {result.generated_description && (
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-accent-dark)' }}>
                          {result.generated_description}
                        </span>
                      )}
                    </div>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, textTransform: 'capitalize' }}>
                      {(result.room_type || '').replace(/_/g, ' ')} {cfg.label}
                    </h2>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    <Button variant="secondary" size="sm" onClick={handleSave}>
                      <Save size={13} /> Save
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setResult(null)}>
                      <RefreshCw size={13} /> New
                    </Button>
                  </div>
                </div>

                {/* Design concept */}
                <Section title="Design Concept">
                  <p style={{ fontSize: 14, lineHeight: 1.9, color: 'var(--color-text-secondary)', whiteSpace: 'pre-line' }}>
                    {result.design_concept}
                  </p>
                  {result.key_features && result.key_features.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                      {result.key_features.map((f, i) => (
                        <Badge key={i} variant="accent">{f}</Badge>
                      ))}
                    </div>
                  )}
                </Section>

                {/* Color palette */}
                {result.color_scheme && Object.keys(result.color_scheme).length > 0 && (
                  <Section title="Color Palette">
                    <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 12 }}>
                      {['primary', 'secondary', 'accent', 'neutral'].map(k =>
                        result.color_scheme[k]
                          ? <Swatch key={k} color={result.color_scheme[k]} label={k} />
                          : null
                      )}
                    </div>
                    {result.color_scheme.description && (
                      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                        {result.color_scheme.description}
                      </p>
                    )}
                  </Section>
                )}

                {/* Floor plan zones (floor type only) */}
                {result.floor_plan_zones && result.floor_plan_zones.length > 0 && (
                  <Section title={'Floor Plan Zones (' + result.floor_plan_zones.length + ')'}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {result.floor_plan_zones.map((z, i) => (
                        <div key={i} style={{ padding: '14px 16px', background: 'var(--color-surface-2)', borderRadius: 10, borderLeft: '3px solid var(--color-accent)' }}>
                          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{z.zone}</div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 6 }}>
                            {z.area_sqft} sq ft · {z.position}
                          </div>
                          {z.furniture && z.furniture.length > 0 && (
                            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                              {z.furniture.join(', ')}
                            </div>
                          )}
                          {z.notes && (
                            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 4, fontStyle: 'italic' }}>
                              {z.notes}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {result.traffic_flow && (
                      <div style={{ marginTop: 12, padding: '12px 14px', background: 'var(--color-accent-light)', borderRadius: 8, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                        <strong>Traffic flow:</strong> {result.traffic_flow}
                      </div>
                    )}
                  </Section>
                )}

                {/* Materials */}
                {result.materials_suggestions && result.materials_suggestions.length > 0 && (
                  <Section
                    title={'Materials & Finishes (' + result.materials_suggestions.length + ')'}
                    badge={result.materials_suggestions.length + ' items'}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {result.materials_suggestions.map((m, i) => (
                        <div key={i} style={{ padding: '12px 16px', background: 'var(--color-surface-2)', borderRadius: 10, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                              <Badge variant="violet">{m.category}</Badge>
                              <span style={{ fontSize: 14, fontWeight: 600 }}>{m.item}</span>
                            </div>
                            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 4 }}>{m.description}</p>
                            {m.where_to_buy && (
                              <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>📍 {m.where_to_buy}</p>
                            )}
                            {m.alternatives && m.alternatives.length > 0 && (
                              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                                Alt: {m.alternatives.join(', ')}
                              </p>
                            )}
                          </div>
                          {m.total_estimate && (
                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-accent-dark)' }}>
                                ${Number(m.total_estimate).toLocaleString()}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                                {m.quantity_estimate} {m.unit} × ${m.estimated_cost_per_unit}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </Section>
                )}

                {/* Cost breakdown */}
                {result.estimated_cost_breakdown && Object.keys(result.estimated_cost_breakdown).length > 0 && (
                  <Section title="Cost Estimate" defaultOpen={false}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {Object.entries(result.estimated_cost_breakdown).map(([k, v]) => {
                        if (typeof v === 'object') return null;
                        const big = k.includes('total') || k.includes('grand');
                        return (
                          <div key={k} style={{
                            padding: '12px 14px',
                            background: big ? 'var(--color-accent-light)' : 'var(--color-surface-2)',
                            borderRadius: 10,
                            border: big ? '1.5px solid var(--color-border-strong)' : 'none',
                          }}>
                            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 4, textTransform: 'capitalize' }}>
                              {k.replace(/_/g, ' ')}
                            </div>
                            <div style={{ fontSize: 20, fontWeight: 700, color: big ? 'var(--color-accent-dark)' : 'var(--color-text-primary)' }}>
                              ${typeof v === 'number' ? v.toLocaleString() : v}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Section>
                )}

                {/* Shopping list */}
                {result.shopping_list && result.shopping_list.length > 0 && (
                  <Section title={'Shopping List (' + result.shopping_list.length + ' items)'} defaultOpen={false}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {result.shopping_list.map((item, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--color-surface-2)', borderRadius: 8 }}>
                          <div>
                            <span style={{ fontSize: 14, fontWeight: 500 }}>{item.item}</span>
                            <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginLeft: 8 }}>{item.category}</span>
                            {item.notes && (
                              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 2 }}>{item.notes}</div>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Badge variant={item.priority === 'essential' ? 'danger' : item.priority === 'recommended' ? 'warning' : 'default'}>
                              {item.priority}
                            </Badge>
                            <span style={{ fontSize: 14, fontWeight: 600 }}>
                              ${item.estimated_price ? Number(item.estimated_price).toLocaleString() : '—'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Section>
                )}

                {/* Contractor brief */}
                {result.contractor_brief && (
                  <Section title="Contractor Brief" defaultOpen={false}>
                    <div style={{ padding: '14px 16px', background: 'var(--color-surface-2)', borderRadius: 10, fontSize: 14, lineHeight: 1.9, color: 'var(--color-text-secondary)', whiteSpace: 'pre-line' }}>
                      {result.contractor_brief}
                    </div>
                  </Section>
                )}

                {/* Image generation prompt */}
                {result.image_prompt && (
                  <Section title="AI Image Generation Prompt" defaultOpen={false}>
                    <div style={{ padding: '14px 16px', background: '#172b30', borderRadius: 10, fontSize: 13, lineHeight: 1.8, color: '#c8e8e8', fontFamily: 'monospace', marginBottom: 12 }}>
                      {result.image_prompt}
                    </div>
                    <Button variant="outline" size="sm" onClick={copyPrompt}>
                      <Copy size={13} /> Copy for DALL-E / Midjourney
                    </Button>
                    <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>
                      Paste into DALL-E 3, Midjourney or Stable Diffusion to render a visualisation.
                    </p>
                  </Section>
                )}

                {/* Notes */}
                {result.compatibility_notes && (
                  <Section title="Constraints & Notes" defaultOpen={false}>
                    <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.9 }}>
                      {result.compatibility_notes}
                    </p>
                  </Section>
                )}

                {/* Footer */}
                <div style={{ padding: '14px 20px', background: 'var(--color-surface-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--color-text-muted)' }}>
                  <span>Tokens used: {result.tokens_used ? Number(result.tokens_used).toLocaleString() : '—'}</span>
                  <span>{result.created_at ? new Date(result.created_at).toLocaleDateString() : ''}</span>
                </div>

              </Card>
            )}
          </div>

        </div>
        )}
      </div>
    </div>
  );
}
