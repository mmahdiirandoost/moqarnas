import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, FolderOpen } from 'lucide-react';
import toast from 'react-hot-toast';
import { projectsAPI } from '../services/api';
import { Button, Card, Badge, StatusBadge, Input, Spinner, EmptyState } from '../components/ui';
import useAuthStore from '../store/authStore';

export default function Projects() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    projectsAPI.list()
      .then(({ data }) => setProjects(data.results || data || []))
      .catch(() => toast.error('Failed to load projects'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = projects.filter((p) => {
    const matchSearch = p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.city.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter ? p.status === statusFilter : true;
    return matchSearch && matchStatus;
  });

  const STATUS_OPTIONS = [
    { value: '', label: 'All statuses' },
    { value: 'draft', label: 'Draft' },
    { value: 'design_pending', label: 'Design Pending' },
    { value: 'bidding', label: 'Bidding' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
  ];

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner size="lg" /></div>;

  return (
    <div style={{ padding: '32px 0' }}>
      <div className="container">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32 }}>Projects</h1>
          {user?.role === 'client' && (
            <Link to="/projects/new"><Button><Plus size={16} /> New project</Button></Link>
          )}
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
            <input
              placeholder="Search by title or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', padding: '9px 12px 9px 36px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 14, background: 'white', outline: 'none' }}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 14, background: 'white', cursor: 'pointer', outline: 'none' }}
          >
            {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<FolderOpen size={48} />}
            title="No projects found"
            description={user?.role === 'client' ? 'Start your renovation journey by creating your first project.' : 'No projects match your filters.'}
            action={user?.role === 'client' ? <Link to="/projects/new"><Button>Create project</Button></Link> : null}
          />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 18 }}>
            {filtered.map((p) => (
              <Link key={p.id} to={`/projects/${p.id}`} style={{ textDecoration: 'none' }}>
                <Card style={{ padding: 0, overflow: 'hidden', transition: 'all 0.2s' }} className="project-card">
                  {/* Color band by status */}
                  <div style={{ height: 4, background: p.status === 'completed' ? 'var(--color-green)' : p.status === 'in_progress' ? 'var(--color-accent)' : 'var(--color-border)' }} />
                  <div style={{ padding: '18px 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.3 }}>{p.title}</h3>
                      <StatusBadge status={p.status} />
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 14, textTransform: 'capitalize' }}>
                      {p.room_type?.replace('_', ' ')} · {p.city}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ fontSize: 14 }}>
                        <span style={{ fontWeight: 600 }}>${Number(p.budget_min).toLocaleString()}</span>
                        <span style={{ color: 'var(--color-text-muted)' }}> – ${Number(p.budget_max).toLocaleString()}</span>
                      </div>
                      {p.compatibility_score !== null && (
                        <div style={{ fontSize: 13, fontWeight: 500, color: p.compatibility_score >= 70 ? 'var(--color-green)' : p.compatibility_score >= 40 ? 'var(--color-amber)' : 'var(--color-red)' }}>
                          {p.compatibility_score}% compatible
                        </div>
                      )}
                    </div>
                    {p.milestone_count > 0 && (
                      <div style={{ marginTop: 12, background: 'var(--color-surface-2)', borderRadius: 6, overflow: 'hidden', height: 6 }}>
                        <div style={{ height: '100%', background: 'var(--color-green)', width: `${(p.approved_milestones / p.milestone_count) * 100}%`, transition: 'width 0.4s' }} />
                      </div>
                    )}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
