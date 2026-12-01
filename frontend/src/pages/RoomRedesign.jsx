import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Wand2, X, Check, ShoppingBag, Palette, Layers, Sparkles, Box, RefreshCw, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { redesignAPI, aiDesignAPI } from '../services/api';
import { Button, Card, Badge, Textarea } from '../components/ui';
import { compressPhoto } from '../components/interior3d/photo';
import {
  ROOM_TYPES, STYLES, MAX_STYLES, toggleStyle, money, priceRange, svgSrc, errorMessage,
} from '../components/redesign/redesign';

// ── Before / after slider (only when the user gave a photo) ───────────
function BeforeAfter({ before, after }) {
  const [pos, setPos] = useState(50);
  return (
    <div style={{ position: 'relative', aspectRatio: '800 / 560', borderRadius: 14, overflow: 'hidden', background: '#eee', userSelect: 'none' }}>
      <img src={after} alt="Redesign" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <img src={before} alt="Your room" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${pos}%`, width: 3, background: '#fff', boxShadow: '0 0 8px rgba(0,0,0,.4)', transform: 'translateX(-50%)', pointerEvents: 'none' }} />
      <span style={tag('left')}>Before</span>
      <span style={tag('right')}>After</span>
      <input
        type="range" min="0" max="100" value={pos} aria-label="Compare before and after"
        onChange={(e) => setPos(Number(e.target.value))}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'ew-resize', margin: 0 }}
      />
    </div>
  );
}
const tag = (side) => ({
  position: 'absolute', top: 12, [side]: 12, padding: '4px 10px', borderRadius: 999,
  background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: 12, fontWeight: 600, pointerEvents: 'none',
});

function Render({ variation, photo }) {
  const src = svgSrc(variation.svg);
  if (!src) {
    return (
      <div style={{ aspectRatio: '800 / 560', borderRadius: 14, background: 'var(--gradient-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: 14 }}>
        No illustration came back for this design. The details below still apply.
      </div>
    );
  }
  if (photo) return <BeforeAfter before={photo} after={src} />;
  return <img src={src} alt={variation.title} style={{ width: '100%', aspectRatio: '800 / 560', borderRadius: 14, display: 'block', background: '#eee' }} />;
}

function SectionTitle({ icon: Icon, children }) {
  return (
    <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600, margin: '0 0 12px' }}>
      <Icon size={16} color="var(--color-accent)" /> {children}
    </h3>
  );
}

function VariationDetails({ v }) {
  const download = () => {
    const a = document.createElement('a');
    a.href = svgSrc(v.svg);
    a.download = `${v.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'redesign'}.svg`;
    a.click();
  };
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, margin: 0 }}>{v.title}</h2>
          <Badge variant="violet">{v.style}</Badge>
          {v.svg && <Button size="xs" variant="ghost" onClick={download}><Download size={13} /> Save image</Button>}
        </div>
        {v.concept && <p style={{ color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: '8px 0 0' }}>{v.concept}</p>}
      </div>

      {v.changes.length > 0 && (
        <Card hover={false} style={{ padding: 20 }}>
          <SectionTitle icon={Sparkles}>What changes</SectionTitle>
          <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
            {v.changes.map((c, i) => (
              <li key={i} style={{ display: 'flex', gap: 8, fontSize: 14, lineHeight: 1.5 }}>
                <Check size={16} color="var(--color-green)" style={{ flexShrink: 0, marginTop: 2 }} /> {c}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
        {v.palette.length > 0 && (
          <Card hover={false} style={{ padding: 20 }}>
            <SectionTitle icon={Palette}>Colour palette</SectionTitle>
            <div style={{ display: 'flex', borderRadius: 10, overflow: 'hidden', height: 44, marginBottom: 12 }}>
              {v.palette.map((c) => <div key={c.hex + c.name} title={c.hex} style={{ flex: 1, background: c.hex }} />)}
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              {v.palette.map((c) => (
                <div key={c.hex + c.name} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <span style={{ width: 14, height: 14, borderRadius: 4, background: c.hex, border: '1px solid var(--color-border)' }} />
                  <span style={{ fontWeight: 500 }}>{c.name}</span>
                  <span style={{ color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>{c.role}</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'monospace', fontSize: 11, color: 'var(--color-text-muted)' }}>{c.hex}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
        {v.materials.length > 0 && (
          <Card hover={false} style={{ padding: 20 }}>
            <SectionTitle icon={Layers}>Materials &amp; finishes</SectionTitle>
            <div style={{ display: 'grid', gap: 10 }}>
              {v.materials.map((m, i) => (
                <div key={i} style={{ fontSize: 13 }}>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--color-text-muted)' }}>{m.surface}</div>
                  <div style={{ fontWeight: 500 }}>{m.material}{m.finish ? <span style={{ color: 'var(--color-text-secondary)', fontWeight: 400 }}> · {m.finish}</span> : null}</div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {v.shop_the_look.length > 0 && (
        <Card hover={false} style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <SectionTitle icon={ShoppingBag}>Shop the look</SectionTitle>
            <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              Estimated total <strong style={{ color: 'var(--color-text-primary)' }}>{priceRange(v.total_low, v.total_high)}</strong>
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            {v.shop_the_look.map((s, i) => (
              <div key={i} style={{ border: '1px solid var(--color-border)', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
                <div style={{ height: 56, background: s.color || 'var(--gradient-soft)' }} />
                <div style={{ padding: 12 }}>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--color-text-muted)' }}>{s.category}</div>
                  <div style={{ fontWeight: 600, fontSize: 14, margin: '2px 0 4px' }}>{s.name}</div>
                  {s.description && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>{s.description}</div>}
                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 8, color: 'var(--color-accent)' }}>{priceRange(s.price_low, s.price_high)}</div>
                </div>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '12px 0 0' }}>
            Prices are AI estimates for mid-range retail, not quotes.
          </p>
        </Card>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────
export default function RoomRedesign() {
  const fileRef = useRef(null);
  const [photo, setPhoto] = useState('');
  const [roomType, setRoomType] = useState('living_room');
  const [styles, setStyles] = useState(['Japandi']);
  const [idea, setIdea] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);       // {variations, photo}
  const [active, setActive] = useState(0);
  const [history, setHistory] = useState([]);

  const loadHistory = () => aiDesignAPI.history({ design_type: 'interior', redesign: 1 })
    .then(({ data }) => setHistory((data.results || data).slice(0, 6)))
    .catch(() => {});
  useEffect(() => { loadHistory(); }, []);

  const pickPhoto = async (file) => {
    if (!file) return;
    try { setPhoto(await compressPhoto(file)); } catch (e) { toast.error(e.message); }
  };

  const generate = async () => {
    if (!styles.length) { toast.error('Pick at least one style.'); return; }
    setLoading(true);
    try {
      const { data } = await redesignAPI.redesign({ room_type: roomType, styles, idea: idea.trim(), image: photo || '' });
      setResult({ variations: data.variations, photo });
      setActive(0);
      if (data.variations.length < styles.length) toast('Some styles could not be generated. Showing the rest.', { icon: 'ℹ️' });
      loadHistory();
      setTimeout(() => document.getElementById('redesign-results')?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const openSaved = async (id) => {
    try {
      const { data } = await aiDesignAPI.get(id);
      const variations = (data.generated_images || []).filter((v) => v && v.style);
      if (!variations.length) { toast('That design has no redesign images.'); return; }
      setResult({ variations, photo: '' });
      setActive(0);
      setTimeout(() => document.getElementById('redesign-results')?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (e) { toast.error(errorMessage(e)); }
  };

  const v = result?.variations[active];

  return (
    <div className="container" style={{ padding: '32px 24px 64px' }}>
      {/* Hero */}
      <div style={{ marginBottom: 28 }}>
        <Badge variant="violet"><Wand2 size={12} /> AI Redesign</Badge>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 4vw, 40px)', margin: '10px 0 6px' }}>Redesign your room in seconds</h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 15, maxWidth: 640, margin: 0 }}>
          Snap a photo, pick up to {MAX_STYLES} styles, and Claude reimagines your space, with a rendering,
          colour palette, finishes and a shoppable list of everything in the room.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, alignItems: 'start' }}>
        {/* 1. Photo */}
        <Card hover={false} style={{ padding: 20 }}>
          <Step n={1} title="Your room" hint="Optional, but the result follows your layout" />
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden
                 onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          {photo ? (
            <div style={{ position: 'relative' }}>
              <img src={photo} alt="Your room" style={{ width: '100%', borderRadius: 12, display: 'block', aspectRatio: '4 / 3', objectFit: 'cover' }} />
              <button onClick={() => setPhoto('')} aria-label="Remove photo"
                      style={{ position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,.6)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); pickPhoto(e.dataTransfer.files?.[0]); }}
              style={{ width: '100%', aspectRatio: '4 / 3', borderRadius: 12, border: '2px dashed var(--color-border-strong)', background: 'var(--gradient-soft)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--color-text-secondary)', fontFamily: 'inherit' }}>
              <Camera size={32} color="var(--color-accent)" />
              <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>Take or upload a photo</span>
              <span style={{ fontSize: 12 }}>JPG, PNG or WebP · or drop it here</span>
            </button>
          )}

          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Room type</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {ROOM_TYPES.map((r) => (
                <Chip key={r.value} active={roomType === r.value} onClick={() => setRoomType(r.value)}>{r.emoji} {r.label}</Chip>
              ))}
            </div>
          </div>
        </Card>

        {/* 2. Styles + 3. wishes */}
        <Card hover={false} style={{ padding: 20 }}>
          <Step n={2} title="Pick styles" hint={`${styles.length}/${MAX_STYLES} selected · one design per style`} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10 }}>
            {STYLES.map((s) => {
              const on = styles.includes(s.value);
              const full = !on && styles.length >= MAX_STYLES;
              return (
                <button key={s.value} onClick={() => setStyles((cur) => toggleStyle(cur, s.value))} disabled={full} aria-pressed={on}
                        style={{ position: 'relative', textAlign: 'left', padding: 0, borderRadius: 12, overflow: 'hidden', cursor: full ? 'not-allowed' : 'pointer', opacity: full ? 0.45 : 1, fontFamily: 'inherit', background: '#fff', border: on ? '2px solid var(--color-accent)' : '1px solid var(--color-border)', boxShadow: on ? 'var(--shadow-glow)' : 'none' }}>
                  <div style={{ display: 'flex', height: 42 }}>{s.swatch.map((c) => <span key={c} style={{ flex: 1, background: c }} />)}</div>
                  <div style={{ padding: '8px 10px' }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{s.value}</div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{s.blurb}</div>
                  </div>
                  {on && <span style={{ position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: '50%', background: 'var(--color-accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Check size={13} /></span>}
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 18 }}>
            <Step n={3} title="Anything else?" hint="Optional" />
            <Textarea rows={3} maxLength={500} value={idea} onChange={(e) => setIdea(e.target.value)}
                      placeholder="e.g. Keep my grey sofa, add more storage, pet-friendly fabrics, warm lighting" />
          </div>

          <Button size="lg" onClick={generate} loading={loading} disabled={!styles.length} style={{ width: '100%', marginTop: 16 }}>
            <Wand2 size={16} /> {loading ? `Designing ${styles.length} look${styles.length > 1 ? 's' : ''}…` : `Generate ${styles.length || ''} design${styles.length === 1 ? '' : 's'}`}
          </Button>
          {loading && <p style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'center', margin: '8px 0 0' }}>This usually takes 30–90 seconds.</p>}
        </Card>
      </div>

      {/* Results */}
      {result && v && (
        <section id="redesign-results" style={{ marginTop: 40 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {result.variations.map((x, i) => (
                <button key={i} onClick={() => setActive(i)}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 6, paddingRight: 14, borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600, background: i === active ? 'var(--color-accent-light)' : '#fff', border: i === active ? '2px solid var(--color-accent)' : '1px solid var(--color-border)' }}>
                  {x.svg ? <img src={svgSrc(x.svg)} alt="" style={{ width: 56, height: 39, borderRadius: 8, objectFit: 'cover' }} /> : <span style={{ width: 56, height: 39, borderRadius: 8, background: 'var(--gradient-soft)' }} />}
                  {x.style}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="secondary" size="sm" onClick={generate} loading={loading}><RefreshCw size={14} /> Try again</Button>
              <Link to="/room-designer" style={{ textDecoration: 'none' }}>
                <Button variant="outline" size="sm"><Box size={14} /> Plan it in 3D</Button>
              </Link>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24, alignItems: 'start' }}>
            <div style={{ position: 'sticky', top: 84 }}>
              <Render variation={v} photo={result.photo} />
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '8px 0 0' }}>
                {result.photo ? 'Drag across the image to compare. ' : ''}The illustration is drawn by Claude and shows the idea, not an exact photo.
              </p>
            </div>
            <VariationDetails v={v} />
          </div>
        </section>
      )}

      {/* Recent */}
      {history.length > 0 && (
        <section style={{ marginTop: 48 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Your recent designs</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
            {history.map((h) => (
              <button key={h.id} onClick={() => openSaved(h.id)}
                      style={{ textAlign: 'left', padding: 14, borderRadius: 12, border: '1px solid var(--color-border)', background: '#fff', cursor: 'pointer', fontFamily: 'inherit' }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{h.generated_description || 'Design'}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', textTransform: 'capitalize', marginTop: 2 }}>
                  {(h.room_type || '').replace(/_/g, ' ')}{h.style ? ` · ${h.style}` : ''}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Step({ n, title, hint }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <span style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--gradient-primary)', color: '#fff', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{n}</span>
      <div>
        <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
        {hint && <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{hint}</div>}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button onClick={onClick} aria-pressed={active}
            style={{ padding: '7px 12px', borderRadius: 999, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', fontWeight: active ? 600 : 400, background: active ? 'var(--color-accent-light)' : '#fff', color: active ? 'var(--color-accent)' : 'var(--color-text-secondary)', border: active ? '1.5px solid var(--color-accent)' : '1px solid var(--color-border)' }}>
      {children}
    </button>
  );
}
