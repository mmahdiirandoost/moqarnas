import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Box, Users, CreditCard, Layout, Trees, Home as HomeIcon,
  ArrowRight, Check, UploadCloud, Hammer, Brush, FileText, Wand2,
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import { Button } from '../components/ui';
import FloorPlanView from '../components/floorplan/FloorPlanView';
import {
  SAMPLE_OLD_PLAN, SAMPLE_NEW_PLAN, SAMPLE_NEW_FURNITURE,
} from '../components/floorplan/sampleData';

// ── Content ───────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: HomeIcon, grad: 'linear-gradient(135deg,#7c3aed,#a855f7)',
    title: 'AI Interior Design',
    text: 'Describe a room and get a full package: design concept, colour palette, materials, shopping list and a brief for your contractor.',
  },
  {
    icon: Trees, grad: 'linear-gradient(135deg,#d946ef,#ec4899)',
    title: 'AI Exterior Design',
    text: 'Redesign facades, gardens, driveways and outdoor living areas with landscaping and materials guidance.',
  },
  {
    icon: Layout, grad: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
    title: 'AI Floor Plan Design',
    text: 'Upload your current plan, describe your goals, and Claude redraws a new layout with furniture and a list of changes.',
  },
  {
    icon: Box, grad: 'linear-gradient(135deg,#8b5cf6,#d946ef)',
    title: '3D Room Designer',
    text: 'Place furniture from a catalogue into a live 3D room, then generate a photorealistic render prompt of your layout.',
  },
  {
    icon: Users, grad: 'linear-gradient(135deg,#7c3aed,#6366f1)',
    title: 'Vetted contractors & bids',
    text: 'Share your project, compare contractor bids side by side and choose the team you trust.',
  },
  {
    icon: CreditCard, grad: 'linear-gradient(135deg,#a855f7,#ec4899)',
    title: 'Milestone payments',
    text: 'Pay in stages. Each payment is released only after you approve the finished milestone.',
  },
];

const FLOOR_STEPS = [
  { icon: UploadCloud, title: '1. Upload your plan', text: 'Drop in a picture of your current floor plan. Claude reads every room, door, window and dimension.' },
  { icon: FileText, title: '2. Describe what you want', text: 'Open up the kitchen, add a study, enlarge the bedroom — in plain words, with style, must-haves and budget.' },
  { icon: Wand2, title: '3. Get your new plan', text: 'See before and after, furniture, what changed and why, a rough cost — and download it as SVG or PNG.' },
];

const HOW_IT_WORKS = [
  { title: 'Create your account', text: 'Join as a homeowner, designer or contractor.' },
  { title: 'Design with AI', text: 'Generate interior, exterior and floor plan ideas in minutes.' },
  { title: 'Get contractor bids', text: 'Share your project and compare offers.' },
  { title: 'Build & pay by milestone', text: 'Track progress and release payments as work is approved.' },
];

const ROLES = [
  {
    icon: HomeIcon, title: 'Homeowners',
    points: ['Explore designs with AI before you spend', 'Compare contractor bids', 'Approve the work, then pay'],
  },
  {
    icon: Brush, title: 'Designers',
    points: ['Create design packages for clients', 'Run design compatibility checks', 'Collaborate on approvals'],
  },
  {
    icon: Hammer, title: 'Contractors',
    points: ['Browse open projects', 'Submit detailed bids', 'Get paid per milestone'],
  },
];

// ── Small pieces ──────────────────────────────────────────────────────

function AuthButtons({ size = 'md', onDark = false }) {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) {
    return (
      <Link to="/dashboard">
        <Button size={size}>Open dashboard <ArrowRight size={15} /></Button>
      </Link>
    );
  }
  return (
    <>
      <Link to="/login">
        <Button
          variant="secondary"
          size={size}
          style={onDark ? { background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1.5px solid rgba(255,255,255,0.3)', boxShadow: 'none' } : undefined}
        >
          Sign in
        </Button>
      </Link>
      <Link to="/register">
        <Button size={size}>Get started <ArrowRight size={15} /></Button>
      </Link>
    </>
  );
}

function SectionTitle({ eyebrow, title, subtitle, center = true }) {
  return (
    <div style={{ textAlign: center ? 'center' : 'left', maxWidth: 680, margin: center ? '0 auto 40px' : '0 0 28px' }}>
      {eyebrow && (
        <div style={{
          display: 'inline-block', padding: '4px 12px', borderRadius: 20, marginBottom: 14, fontSize: 12, fontWeight: 600,
          background: 'var(--color-accent-light)', color: 'var(--color-accent-dark)', letterSpacing: 0.4,
        }}>
          {eyebrow}
        </div>
      )}
      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 3.6vw, 40px)', marginBottom: 12 }}>{title}</h2>
      {subtitle && <p style={{ fontSize: 16, color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>{subtitle}</p>}
    </div>
  );
}

function Header() {
  const links = [
    ['Features', '#features'],
    ['Floor plans', '#floor-plan'],
    ['How it works', '#how-it-works'],
    ['Who it’s for', '#who'],
  ];
  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 50, background: 'rgba(255,255,255,0.88)',
      backdropFilter: 'blur(10px)', borderBottom: '1px solid var(--color-border)',
    }}>
      <div className="container" style={{ display: 'flex', alignItems: 'center', height: 68, gap: 24 }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', flexShrink: 0 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 11, background: 'var(--gradient-primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(124,58,237,0.35)',
          }}>
            <span style={{ color: '#fff', fontWeight: 800, fontSize: 17 }}>R</span>
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--color-text-primary)' }}>Renovate</span>
        </Link>

        <nav className="hide-mobile" style={{ display: 'flex', gap: 4, flex: 1, marginLeft: 12 }}>
          {links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              style={{ padding: '8px 12px', borderRadius: 8, fontSize: 14, color: 'var(--color-text-secondary)', textDecoration: 'none' }}
            >
              {label}
            </a>
          ))}
        </nav>

        <div style={{ display: 'flex', gap: 10, marginLeft: 'auto', alignItems: 'center' }}>
          <AuthButtons size="sm" />
        </div>
      </div>
    </header>
  );
}

const chip = {
  position: 'absolute', padding: '8px 14px', borderRadius: 24, fontSize: 12, fontWeight: 600,
  background: '#fff', color: 'var(--color-accent-dark)', border: '1px solid var(--color-border-strong)',
  boxShadow: '0 8px 24px rgba(124,58,237,0.18)',
};

// ── Page ──────────────────────────────────────────────────────────────

export default function Home() {
  const { isAuthenticated } = useAuthStore();
  return (
    <div style={{ background: 'var(--color-bg)', minHeight: '100vh' }}>
      <Header />

      {/* ── Hero ── */}
      <section style={{
        padding: '72px 0 88px',
        background:
          'radial-gradient(900px 420px at 88% -10%, rgba(217,70,239,0.16), transparent 60%),' +
          'radial-gradient(800px 420px at 0% 0%, rgba(124,58,237,0.14), transparent 60%)',
      }}>
        <div className="container">
          <div
            className="responsive-grid"
            style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1fr)', gap: 56, alignItems: 'center' }}
          >
            <div>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 24, marginBottom: 22,
                background: '#fff', border: '1px solid var(--color-border-strong)', fontSize: 13, fontWeight: 500, color: 'var(--color-accent-dark)',
              }}>
                <Sparkles size={14} /> AI-powered renovation platform
              </div>

              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(38px, 5.2vw, 62px)', lineHeight: 1.08, marginBottom: 20 }}>
                Design, plan and build your renovation{' '}
                <span style={{ background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
                  with AI
                </span>
              </h1>

              <p style={{ fontSize: 18, lineHeight: 1.7, color: 'var(--color-text-secondary)', maxWidth: 540, marginBottom: 30 }}>
                Renovate takes you from first idea to finished room: AI interior, exterior and floor plan design,
                a 3D room designer, vetted contractor bids and milestone-based payments — all in one place.
              </p>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
                <AuthButtons size="lg" />
              </div>

              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                {['Interior, exterior & floor plans', 'Powered by Claude AI', 'For homeowners, designers & contractors'].map((t) => (
                  <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Check size={14} color="var(--color-accent)" /> {t}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ position: 'relative', padding: '14px 10px' }}>
              <div style={{
                borderRadius: 20, overflow: 'hidden', border: '1px solid var(--color-border-strong)', background: '#fff',
                boxShadow: '0 28px 70px rgba(124,58,237,0.25)',
              }}>
                <FloorPlanView plan={SAMPLE_NEW_PLAN} furniture={SAMPLE_NEW_FURNITURE} />
              </div>
              <div style={{ ...chip, top: 0, left: -6 }}>✨ Designed by AI</div>
              <div style={{ ...chip, bottom: 0, right: -4 }}>Doors, windows & furniture included</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── What is Renovate ── */}
      <section style={{ padding: '24px 0 72px' }}>
        <div className="container">
          <div style={{
            maxWidth: 820, margin: '0 auto', textAlign: 'center', padding: '36px 32px', borderRadius: 20,
            background: '#fff', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-md)',
          }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 30, marginBottom: 12 }}>What is Renovate?</h2>
            <p style={{ fontSize: 16, lineHeight: 1.8, color: 'var(--color-text-secondary)' }}>
              Renovate is one workspace for the whole renovation journey. Use AI to explore ideas and redesign your floor plan,
              turn the best one into a project, collect bids from vetted contractors, and pay in stages as each milestone is
              approved — so you always know what you are getting before you pay for it.
            </p>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" style={{ padding: '24px 0 80px', scrollMarginTop: 80 }}>
        <div className="container">
          <SectionTitle
            eyebrow="FEATURES"
            title="Everything you need for a renovation, in one place"
            subtitle="From the first sketch to the final payment."
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(290px,1fr))', gap: 20 }}>
            {FEATURES.map(({ icon: Icon, grad, title, text }) => (
              <div
                key={title}
                style={{
                  padding: 26, borderRadius: 18, background: '#fff', border: '1px solid var(--color-border)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{
                  width: 50, height: 50, borderRadius: 14, background: grad, marginBottom: 18,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 16px rgba(124,58,237,0.28)',
                }}>
                  <Icon size={24} color="#fff" />
                </div>
                <h3 style={{ fontFamily: 'var(--font-body)', fontSize: 17, fontWeight: 600, marginBottom: 8 }}>{title}</h3>
                <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--color-text-secondary)' }}>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Floor plan spotlight ── */}
      <section id="floor-plan" style={{ padding: '80px 0', background: 'var(--gradient-soft)', scrollMarginTop: 80 }}>
        <div className="container">
          <SectionTitle
            eyebrow="FLOOR PLAN DESIGN"
            title="Redesign your floor plan in two steps"
            subtitle="Upload what you have. Describe what you want. Claude draws the new layout."
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 18, marginBottom: 36 }}>
            {FLOOR_STEPS.map(({ icon: Icon, title, text }) => (
              <div key={title} style={{ padding: 22, borderRadius: 16, background: '#fff', border: '1px solid var(--color-border)' }}>
                <div style={{
                  width: 42, height: 42, borderRadius: 12, marginBottom: 14, background: 'var(--color-accent-light)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={20} color="var(--color-accent)" />
                </div>
                <h3 style={{ fontFamily: 'var(--font-body)', fontSize: 16, fontWeight: 600, marginBottom: 6 }}>{title}</h3>
                <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--color-text-secondary)' }}>{text}</p>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 22 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--color-text-muted)', marginBottom: 8 }}>
                BEFORE — YOUR CURRENT PLAN
              </div>
              <div style={{ borderRadius: 16, overflow: 'hidden', border: '1px solid var(--color-border)', background: '#fff', boxShadow: 'var(--shadow-md)' }}>
                <FloorPlanView plan={SAMPLE_OLD_PLAN} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--color-accent)', marginBottom: 8 }}>
                AFTER — AI-DESIGNED LAYOUT
              </div>
              <div style={{ borderRadius: 16, overflow: 'hidden', border: '2px solid var(--color-accent)', background: '#fff', boxShadow: 'var(--shadow-lg)' }}>
                <FloorPlanView plan={SAMPLE_NEW_PLAN} furniture={SAMPLE_NEW_FURNITURE} />
              </div>
            </div>
          </div>
          <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 14 }}>
            Illustrative example. AI-generated layouts are design concepts — always have a professional verify structural changes.
          </p>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how-it-works" style={{ padding: '80px 0', scrollMarginTop: 80 }}>
        <div className="container">
          <SectionTitle eyebrow="HOW IT WORKS" title="From idea to finished room in four steps" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 20 }}>
            {HOW_IT_WORKS.map((s, i) => (
              <div key={s.title} style={{ position: 'relative', padding: '26px 22px', borderRadius: 18, background: '#fff', border: '1px solid var(--color-border)' }}>
                <div style={{
                  width: 40, height: 40, borderRadius: '50%', background: 'var(--gradient-primary)', color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, marginBottom: 14,
                  boxShadow: '0 4px 12px rgba(124,58,237,0.3)',
                }}>
                  {i + 1}
                </div>
                <h3 style={{ fontFamily: 'var(--font-body)', fontSize: 16, fontWeight: 600, marginBottom: 6 }}>{s.title}</h3>
                <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--color-text-secondary)' }}>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Who it's for ── */}
      <section id="who" style={{ padding: '0 0 88px', scrollMarginTop: 80 }}>
        <div className="container">
          <SectionTitle eyebrow="WHO IT’S FOR" title="Built for everyone on the project" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 20 }}>
            {ROLES.map(({ icon: Icon, title, points }) => (
              <div key={title} style={{ padding: 26, borderRadius: 18, background: '#fff', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <div style={{
                    width: 42, height: 42, borderRadius: 12, background: 'var(--color-accent-light)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icon size={20} color="var(--color-accent)" />
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-body)', fontSize: 18, fontWeight: 600 }}>{title}</h3>
                </div>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {points.map((p) => (
                    <li key={p} style={{ display: 'flex', gap: 9, fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                      <Check size={16} color="var(--color-green)" style={{ flexShrink: 0, marginTop: 2 }} /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section style={{ padding: '0 0 80px' }}>
        <div className="container">
          <div style={{
            position: 'relative', overflow: 'hidden', borderRadius: 24, padding: '56px 32px', textAlign: 'center',
            background: 'var(--gradient-dark)', boxShadow: '0 20px 50px rgba(30,20,51,0.3)',
          }}>
            <div style={{ position: 'absolute', top: -80, right: -60, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(124,58,237,0.4),transparent 70%)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', bottom: -90, left: -40, width: 260, height: 260, borderRadius: '50%', background: 'radial-gradient(circle,rgba(217,70,239,0.3),transparent 70%)', pointerEvents: 'none' }} />
            <div style={{ position: 'relative' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 4vw, 42px)', color: '#fff', marginBottom: 12 }}>
                Ready to reimagine your space?
              </h2>
              <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.7)', maxWidth: 520, margin: '0 auto 28px', lineHeight: 1.7 }}>
                Create an account, upload your floor plan and see a new AI-designed layout.
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                <AuthButtons size="lg" onDark />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{ borderTop: '1px solid var(--color-border)', background: '#fff', padding: '28px 0' }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 30, height: 30, borderRadius: 9, background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: '#fff', fontWeight: 800, fontSize: 14 }}>R</span>
            </div>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Renovate</span>
          </div>
          <div style={{ display: 'flex', gap: 20, fontSize: 14 }}>
            {isAuthenticated ? (
              <Link to="/dashboard" style={{ color: 'var(--color-text-secondary)' }}>Dashboard</Link>
            ) : (
              <>
                <Link to="/login" style={{ color: 'var(--color-text-secondary)' }}>Sign in</Link>
                <Link to="/register" style={{ color: 'var(--color-text-secondary)' }}>Create account</Link>
              </>
            )}
          </div>
          <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
            © {new Date().getFullYear()} Renovate · AI design powered by Claude
          </div>
        </div>
      </footer>
    </div>
  );
}
