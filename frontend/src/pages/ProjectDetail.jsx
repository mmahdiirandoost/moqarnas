import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, CheckCircle, Clock, AlertCircle, CreditCard, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { projectsAPI, paymentsAPI, designsAPI } from '../services/api';
import { Card, Button, Badge, StatusBadge, Spinner, Modal, Textarea, ScoreRing } from '../components/ui';
import useAuthStore from '../store/authStore';

function MilestoneCard({ milestone, onApprove, onSubmit, userRole }) {
  const [showSubmit, setShowSubmit] = useState(false);
  const [notes, setNotes] = useState('');

  const statusIcon = {
    pending: <Clock size={16} color="var(--color-text-muted)" />,
    in_progress: <Clock size={16} color="var(--color-amber)" />,
    submitted: <AlertCircle size={16} color="var(--color-blue)" />,
    approved: <CheckCircle size={16} color="var(--color-green)" />,
  }[milestone.status] || null;

  return (
    <div style={{ padding: '16px 18px', border: '1px solid var(--color-border)', borderRadius: 10, background: 'white', marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {statusIcon}
          <span style={{ fontWeight: 500, fontSize: 15 }}>{milestone.title}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontWeight: 600, fontSize: 16 }}>${Number(milestone.amount).toLocaleString()}</span>
          <StatusBadge status={milestone.status} />
          {milestone.payment_released && <Badge variant="success">Paid</Badge>}
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 10 }}>{milestone.description}</p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {userRole === 'contractor' && milestone.status === 'in_progress' && (
          <>
            <Button size="sm" onClick={() => setShowSubmit(true)}>Submit for review</Button>
          </>
        )}
        {userRole === 'client' && milestone.status === 'submitted' && (
          <Button size="sm" variant="success" onClick={() => onApprove(milestone.id)}>
            <CheckCircle size={14} /> Approve & release payment
          </Button>
        )}
      </div>

      <Modal isOpen={showSubmit} onClose={() => setShowSubmit(false)} title="Submit milestone for review">
        <Textarea label="Notes for client" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Describe what was completed..." />
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <Button onClick={() => { onSubmit(milestone.id, notes); setShowSubmit(false); }}>Submit</Button>
          <Button variant="secondary" onClick={() => setShowSubmit(false)}>Cancel</Button>
        </div>
      </Modal>
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [project, setProject] = useState(null);
  const [designs, setDesigns] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    Promise.all([
      projectsAPI.get(id),
      designsAPI.list({ project: id }),
    ]).then(([p, d]) => {
      setProject(p.data);
      setDesigns(d.data.results || d.data || []);
      setLoading(false);
    }).catch(() => { toast.error('Failed to load project'); setLoading(false); });
  };

  useEffect(() => { load(); }, [id]);

  const handleApproveMilestone = async (milestoneId) => {
    try {
      await projectsAPI.approveMilestone(milestoneId);
      await paymentsAPI.releasePayment(milestoneId);
      toast.success('Milestone approved and payment released!');
      load();
    } catch { toast.error('Failed to approve milestone.'); }
  };

  const handleSubmitMilestone = async (milestoneId, notes) => {
    try {
      await projectsAPI.submitMilestone(milestoneId, notes);
      toast.success('Milestone submitted for review.');
      load();
    } catch { toast.error('Failed to submit milestone.'); }
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner size="lg" /></div>;
  if (!project) return <div style={{ padding: 40, textAlign: 'center' }}>Project not found.</div>;

  const completedCount = project.milestones?.filter((m) => m.status === 'approved').length || 0;
  const totalCount = project.milestones?.length || 0;
  const progress = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div style={{ padding: '32px 0' }}>
      <div className="container">
        {/* Back */}
        <button onClick={() => navigate('/projects')} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)', fontSize: 14, background: 'none', border: 'none', cursor: 'pointer', marginBottom: 20 }}>
          <ArrowLeft size={16} /> Back to projects
        </button>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, marginBottom: 6 }}>{project.title}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <StatusBadge status={project.status} />
              <span style={{ fontSize: 14, color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>
                {project.room_type?.replace('_', ' ')} · {project.city}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to={`/ai-design?project=${id}`}><Button variant="secondary"><Sparkles size={15} /> AI Design</Button></Link>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24, alignItems: 'start' }} className="responsive-grid">
          {/* Main content */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

            {/* Progress bar */}
            {totalCount > 0 && (
              <Card style={{ padding: '20px 24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontWeight: 500 }}>Project progress</span>
                  <span style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>{completedCount}/{totalCount} milestones</span>
                </div>
                <div style={{ background: 'var(--color-surface-2)', borderRadius: 6, height: 10, overflow: 'hidden' }}>
                  <div style={{ height: '100%', background: 'var(--color-green)', width: `${progress}%`, borderRadius: 6, transition: 'width 0.6s ease' }} />
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 6 }}>{progress}% complete · ${Number(project.total_paid || 0).toLocaleString()} paid</div>
              </Card>
            )}

            {/* Milestones */}
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 500, marginBottom: 14 }}>Milestones</h2>
              {project.milestones?.length === 0 ? (
                <Card style={{ padding: 24, textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: 14 }}>
                  No milestones created yet.
                </Card>
              ) : (
                project.milestones.map((m) => (
                  <MilestoneCard
                    key={m.id} milestone={m}
                    onApprove={handleApproveMilestone}
                    onSubmit={handleSubmitMilestone}
                    userRole={user?.role}
                  />
                ))
              )}
            </div>

            {/* Design packages */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 style={{ fontSize: 18, fontWeight: 500 }}>Design packages</h2>
              </div>
              {designs.length === 0 ? (
                <Card style={{ padding: 24, textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: 14 }}>
                  No designs yet. Use AI Design Studio to generate one.
                </Card>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
                  {designs.map((d) => (
                    <Card key={d.id} style={{ padding: '16px 18px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <span style={{ fontWeight: 500 }}>{d.title}</span>
                        <StatusBadge status={d.status} />
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 10 }}>{d.description?.slice(0, 100)}...</p>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {d.status === 'client_review' && user?.role === 'client' && (
                          <>
                            <Button size="sm" variant="success" onClick={async () => {
                              await designsAPI.approve(d.id, '');
                              toast.success('Design approved!'); load();
                            }}>Approve</Button>
                            <Button size="sm" variant="danger" onClick={async () => {
                              await designsAPI.reject(d.id, '');
                              toast.success('Revision requested.'); load();
                            }}>Request revision</Button>
                          </>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Change orders */}
            {project.change_orders?.length > 0 && (
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 500, marginBottom: 14 }}>Change orders</h2>
                {project.change_orders.map((co) => (
                  <div key={co.id} style={{ padding: '14px 16px', border: '1px solid var(--color-border)', borderRadius: 10, marginBottom: 10, background: 'white' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontWeight: 500 }}>{co.title}</span>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span style={{ fontWeight: 600, color: co.cost_impact > 0 ? 'var(--color-red)' : 'var(--color-green)' }}>
                          {co.cost_impact > 0 ? '+' : ''} ${co.cost_impact}
                        </span>
                        <StatusBadge status={co.status} />
                      </div>
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{co.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Compatibility score */}
            {project.compatibility_score !== null && (
              <Card style={{ padding: '20px', textAlign: 'center' }}>
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 12 }}>Compatibility score</p>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                  <ScoreRing score={project.compatibility_score} size={90} />
                </div>
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  {project.compatibility_score >= 70 ? 'Design is compatible with your space and budget.' :
                    project.compatibility_score >= 40 ? 'Some compatibility issues flagged.' :
                      'Significant compatibility concerns detected.'}
                </p>
              </Card>
            )}

            {/* Project details */}
            <Card style={{ padding: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 500, marginBottom: 14 }}>Project details</h3>
              {[
                ['Budget', `$${Number(project.budget_min).toLocaleString()} – $${Number(project.budget_max).toLocaleString()}`],
                ['Style', project.style_preference || '—'],
                ['Room size', project.room_length_ft ? `${project.room_length_ft} × ${project.room_width_ft} ft` : '—'],
                ['Start date', project.desired_start_date || '—'],
                ['Address', project.address || '—'],
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8, paddingBottom: 8, borderBottom: '1px solid var(--color-border)' }}>
                  <span style={{ color: 'var(--color-text-secondary)' }}>{label}</span>
                  <span style={{ fontWeight: 500, textAlign: 'right', maxWidth: 160, textTransform: 'capitalize' }}>{val}</span>
                </div>
              ))}
            </Card>

            {/* Contractor */}
            {project.selected_contractor && (
              <Card style={{ padding: 20 }}>
                <h3 style={{ fontSize: 15, fontWeight: 500, marginBottom: 10 }}>Contractor</h3>
                <p style={{ fontSize: 14, fontWeight: 500 }}>{project.selected_contractor.full_name}</p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
