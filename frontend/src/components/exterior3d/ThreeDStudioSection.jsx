import React from 'react';
import { Link } from 'react-router-dom';
import { Sofa, Building2, ArrowRight } from 'lucide-react';
import { Badge } from '../ui';

function StudioCard({ to, icon: Icon, title, text, badge, cta, accent }) {
  return (
    <Link to={to} style={{ textDecoration: 'none', display: 'block' }}>
      <div style={{
        height: '100%', borderRadius: 20, overflow: 'hidden', position: 'relative', padding: '28px 30px',
        background: 'var(--gradient-dark)', boxShadow: '0 8px 32px rgba(30,20,51,0.25)',
      }}>
        <div style={{ position: 'absolute', top: -50, right: -40, width: 200, height: 200, borderRadius: '50%', background: `radial-gradient(circle,${accent},transparent 70%)`, pointerEvents: 'none' }} />
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={21} color="#fff" />
            </div>
            <Badge style={{ background: 'rgba(124,58,237,0.5)', color: '#e9d5ff', border: '1px solid rgba(124,58,237,0.4)' }}>{badge}</Badge>
          </div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 26, color: '#fff', marginBottom: 8 }}>{title}</h3>
          <p style={{ fontSize: 14, lineHeight: 1.65, color: 'rgba(255,255,255,0.65)', marginBottom: 18, minHeight: 70 }}>{text}</p>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 10, fontSize: 14, fontWeight: 500,
            background: 'rgba(255,255,255,0.12)', color: '#fff', border: '1.5px solid rgba(255,255,255,0.25)',
          }}>
            {cta} <ArrowRight size={15} />
          </span>
        </div>
      </div>
    </Link>
  );
}

function RecentDesigns({ title, items, to, emoji }) {
  if (!items.length) return null;
  return (
    <div style={{ marginTop: 22 }}>
      <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-body)' }}>{title}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 12 }}>
        {items.slice(0, 4).map((d) => (
          <Link key={d.id} to={`${to}/${d.id}`} style={{ textDecoration: 'none' }}>
            <div style={{ border: '1px solid var(--color-border)', borderRadius: 12, overflow: 'hidden', background: '#fff', boxShadow: 'var(--shadow-sm)' }}>
              {d.thumbnail
                ? <img src={d.thumbnail} alt="" style={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', display: 'block' }} />
                : <div style={{ aspectRatio: '16 / 10', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, background: 'var(--color-surface-2)' }}>{emoji}</div>}
              <div style={{ padding: '8px 10px' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</div>
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{new Date(d.updated_at).toLocaleDateString()}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Dashboard section: the two 3D designers + the user's recent interior and exterior designs */
export default function ThreeDStudioSection({ interiors = [], exteriors = [] }) {
  return (
    <div style={{ marginBottom: 40 }} data-testid="three-d-studio">
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 4 }}>3D Design Studio</h2>
        <p style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
          Build your rooms and your house in 3D, then pick the materials for every surface.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 18 }}>
        <StudioCard
          to="/room-designer" icon={Sofa} badge="New" accent="rgba(124,58,237,0.35)"
          title="3D Interior Designer"
          text="Plan every room of your home in 3D — floors, walls, tiles and doors from a priced material list, plus furniture with prices. Start from a photo of your room if you like."
          cta="Open interior designer"
        />
        <StudioCard
          to="/exterior-designer" icon={Building2} badge="New" accent="rgba(217,70,239,0.35)"
          title="3D Exterior Designer"
          text="Shape your house in 3D — roof, windows, porch, garage — and assign materials like brick, siding, roofing and glass to every surface."
          cta="Open exterior designer"
        />
      </div>

      <RecentDesigns title="Your recent interior designs" items={interiors} to="/room-designer" emoji="🛋️" />
      <RecentDesigns title="Your recent exterior designs" items={exteriors} to="/exterior-designer" emoji="🏠" />
    </div>
  );
}
