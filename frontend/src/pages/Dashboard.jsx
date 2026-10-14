import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderOpen, Sparkles, CreditCard, TrendingUp,
  Plus, ArrowRight, Home, Trees, Layout, Box,
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import { projectsAPI, paymentsAPI, aiDesignAPI } from '../services/api';
import { Card, Badge, StatusBadge, Spinner, Button } from '../components/ui';

// ── Stat card ─────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, gradient, to }) {
  const card = (
    <Card style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{
        width: 48, height: 48, borderRadius: 14, flexShrink: 0,
        background: gradient || 'var(--gradient-primary)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 12px rgba(124,58,237,0.25)',
      }}>
        <Icon size={22} color="#fff" />
      </div>
      <div>
        <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1, color: 'var(--color-text-primary)' }}>
          {value}
        </div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
          {label}
        </div>
      </div>
    </Card>
  );
  return to
    ? <Link to={to} style={{ textDecoration: 'none' }}>{card}</Link>
    : card;
}

// ── Design type data ──────────────────────────────────────────────────
const DESIGN_TYPES = [
  {
    type: 'interior',
    emoji: '🏠',
    title: 'Interior Design',
    description: 'Transform rooms with AI — materials, color schemes, furniture layouts and full shopping lists.',
    gradient: 'linear-gradient(135deg,#7c3aed,#a855f7)',
    badge: 'Popular',
  },
  {
    type: 'exterior',
    emoji: '🌿',
    title: 'Exterior Design',
    description: 'Redesign facades, gardens, driveways and outdoor living spaces with professional AI guidance.',
    gradient: 'linear-gradient(135deg,#d946ef,#ec4899)',
    badge: 'New',
  },
  {
    type: 'floor',
    emoji: '📐',
    title: 'Floor Plan Design',
    description: 'Upload your current floor plan, describe your goals, and get a new AI-designed layout in two steps.',
    gradient: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
    badge: 'New',
  },
];

// ── Main page ─────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user }                      = useAuthStore();
  const [projects,  setProjects]      = useState([]);
  const [payments,  setPayments]      = useState([]);
  const [aiHistory, setAiHistory]     = useState([]);
  const [loading,   setLoading]       = useState(true);

  useEffect(() => {
    Promise.all([
      projectsAPI.list().catch(() => ({ data: { results: [] } })),
      paymentsAPI.list().catch(()  => ({ data: { results: [] } })),
      aiDesignAPI.history().catch(() => ({ data: { results: [] } })),
    ]).then(([p, pay, ai]) => {
      setProjects(p.data.results   || p.data   || []);
      setPayments(pay.data.results || pay.data  || []);
      setAiHistory(ai.data.results || ai.data   || []);
      setLoading(false);
    });
  }, []);

  const active    = projects.filter(p => !['completed', 'cancelled'].includes(p.status));
  const completed = projects.filter(p => p.status === 'completed');

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div style={{ padding: '32px 0', minHeight: '100vh' }}>
      <div className="container">

        {/* ── Header ── */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 38, marginBottom: 6 }}>
              Good day, {user?.first_name} 👋
            </h1>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: 15 }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/ai-design">
              <Button><Sparkles size={15} /> AI Design</Button>
            </Link>
            {user?.role === 'client' && (
              <Link to="/projects/new">
                <Button variant="secondary"><Plus size={15} /> New Project</Button>
              </Link>
            )}
          </div>
        </div>

        {/* ── Stats ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16, marginBottom: 40 }}>
          <StatCard label="Active projects"  value={active.length}    icon={FolderOpen} gradient="linear-gradient(135deg,#7c3aed,#a855f7)" to="/projects" />
          <StatCard label="Completed"        value={completed.length} icon={TrendingUp}  gradient="linear-gradient(135deg,#10b981,#059669)" to="/projects" />
          <StatCard label="AI Designs"       value={aiHistory.length} icon={Sparkles}    gradient="linear-gradient(135deg,#d946ef,#c026d3)" to="/ai-design" />
          <StatCard label="Transactions"     value={payments.length}  icon={CreditCard}  gradient="linear-gradient(135deg,#6366f1,#4f46e5)" to="/payments" />
        </div>

        {/* ── AI Design launcher ── */}
        <div style={{ marginBottom: 40 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <div>
              <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 4 }}>Start an AI Design</h2>
              <p style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
                Choose a design type — Claude generates a complete professional package.
              </p>
            </div>
            <Link to="/ai-design" style={{ fontSize: 13, color: 'var(--color-accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
              View all <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16 }}>
            {DESIGN_TYPES.map(({ type, emoji, title, description, gradient, badge }) => (
              <Link key={type} to={'/ai-design?type=' + type} style={{ textDecoration: 'none' }}>
                <Card style={{ padding: 24, cursor: 'pointer', position: 'relative', overflow: 'hidden' }}>
                  {/* top accent bar */}
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: gradient }} />

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginTop: 8 }}>
                    <div style={{
                      width: 48, height: 48, borderRadius: 14, background: gradient, flexShrink: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 22, boxShadow: '0 4px 14px rgba(124,58,237,0.3)',
                    }}>
                      {emoji}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-primary)' }}>{title}</span>
                        {badge && (
                          <Badge variant={badge === 'New' ? 'magenta' : 'accent'} style={{ fontSize: 10 }}>
                            {badge}
                          </Badge>
                        )}
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                        {description}
                      </p>
                    </div>
                  </div>

                  <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--color-accent)' }}>
                    <Sparkles size={13} /> Generate now <ArrowRight size={13} />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* ── 3D Room Designer banner ── */}
        <div style={{ marginBottom: 40 }}>
          <Link to="/room-designer" style={{ textDecoration: 'none' }}>
            <div style={{
              borderRadius: 20, overflow: 'hidden', position: 'relative',
              background: 'var(--gradient-dark)', padding: '32px 36px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24,
              boxShadow: '0 8px 32px rgba(30,20,51,0.25)',
            }}>
              <div style={{ position: 'absolute', top: -40, right: -40, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle,rgba(124,58,237,0.3),transparent 70%)', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', bottom: -30, left: 200, width: 150, height: 150, borderRadius: '50%', background: 'radial-gradient(circle,rgba(217,70,239,0.2),transparent 70%)', pointerEvents: 'none' }} />

              <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Box size={20} color="#fff" />
                  </div>
                  <Badge style={{ background: 'rgba(124,58,237,0.5)', color: '#e9d5ff', border: '1px solid rgba(124,58,237,0.4)' }}>
                    Interactive
                  </Badge>
                </div>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: '#fff', marginBottom: 8 }}>
                  3D Room Designer
                </h3>
                <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)', maxWidth: 480 }}>
                  Place furniture in your room, adjust dimensions live, then generate a photorealistic AI render prompt.
                </p>
              </div>

              <Button style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', border: '1.5px solid rgba(255,255,255,0.25)', flexShrink: 0 }}>
                Open Designer <ArrowRight size={15} />
              </Button>
            </div>
          </Link>
        </div>

        {/* ── Bottom grid ── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, alignItems: 'start' }} className="responsive-grid">

          {/* Recent projects */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>Recent projects</h2>
              <Link to="/projects" style={{ fontSize: 13, color: 'var(--color-accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
                View all <ArrowRight size={14} />
              </Link>
            </div>

            {projects.length === 0 ? (
              <Card style={{ padding: 32, textAlign: 'center' }}>
                <FolderOpen size={40} color="var(--color-border-strong)" style={{ margin: '0 auto 12px' }} />
                <p style={{ color: 'var(--color-text-secondary)', marginBottom: 16 }}>No projects yet.</p>
                {user?.role === 'client' && (
                  <Link to="/projects/new">
                    <Button size="sm"><Plus size={14} /> Start a project</Button>
                  </Link>
                )}
              </Card>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {projects.slice(0, 5).map(p => (
                  <Link key={p.id} to={'/projects/' + p.id} style={{ textDecoration: 'none' }}>
                    <Card style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--gradient-primary)', flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 500, marginBottom: 3 }}>{p.title}</div>
                        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>
                          {(p.room_type || '').replace(/_/g, ' ')} · {p.city}
                        </div>
                      </div>
                      <StatusBadge status={p.status} />
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Recent AI designs */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>AI Designs</h2>
              <Link to="/ai-design" style={{ fontSize: 13, color: 'var(--color-accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
                View all <ArrowRight size={14} />
              </Link>
            </div>

            {aiHistory.length === 0 ? (
              <Card style={{ padding: 24, textAlign: 'center' }}>
                <Sparkles size={32} color="var(--color-border-strong)" style={{ margin: '0 auto 10px' }} />
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 12 }}>
                  Generate your first AI design package.
                </p>
                <Link to="/ai-design">
                  <Button size="sm"><Sparkles size={13} /> Try AI Design</Button>
                </Link>
              </Card>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {aiHistory.slice(0, 5).map(d => {
                  const grad =
                    d.design_type === 'exterior' ? 'linear-gradient(135deg,#d946ef,#ec4899)' :
                    d.design_type === 'floor'    ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' :
                    'linear-gradient(135deg,#7c3aed,#a855f7)';
                  return (
                    <Card key={d.id} style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: grad, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Sparkles size={14} color="#fff" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, textTransform: 'capitalize', marginBottom: 2 }}>
                            {(d.design_type || 'interior')} · {(d.room_type || '').replace(/_/g, ' ')}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {d.user_idea}
                          </div>
                        </div>
                        <StatusBadge status={d.status} />
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
