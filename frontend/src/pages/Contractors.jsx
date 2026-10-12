import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, MapPin, Award } from 'lucide-react';
import { contractorsAPI } from '../services/api';
import { Card, Badge, Spinner, EmptyState, Button } from '../components/ui';

export default function Contractors() {
  const [contractors, setContractors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    contractorsAPI.list()
      .then(({ data }) => setContractors(data.results || data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner size="lg" /></div>;

  return (
    <div style={{ padding: '32px 0' }}>
      <div className="container">
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, marginBottom: 8 }}>Vetted contractors</h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 28 }}>Every contractor is background-checked, licensed, and insured.</p>

        {contractors.length === 0 ? (
          <EmptyState icon={<Award size={48} />} title="No contractors yet" description="Our contractor network is growing. Check back soon." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 18 }}>
            {contractors.map((c) => (
              <Card key={c.id} style={{ padding: '20px 22px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                  <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--color-accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 600, color: 'var(--color-accent-dark)', flexShrink: 0 }}>
                    {c.user?.first_name?.[0] || 'C'}
                  </div>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 15 }}>{c.user?.full_name}</div>
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{c.company_name}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                  {(c.specialties || []).slice(0, 3).map((s) => (
                    <Badge key={s} variant="default" style={{ textTransform: 'capitalize' }}>{s}</Badge>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 14 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Star size={13} color="#c8a96e" fill="#c8a96e" />
                    {Number(c.average_rating).toFixed(1)} ({c.total_reviews})
                  </span>
                  <span>{c.years_experience} yrs exp.</span>
                  <span>{c.completed_projects} projects</span>
                </div>

                {c.service_areas?.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--color-text-muted)' }}>
                    <MapPin size={12} />
                    {c.service_areas.slice(0, 2).join(', ')}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
