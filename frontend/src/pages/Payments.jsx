import React, { useEffect, useState } from 'react';
import { CreditCard, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { paymentsAPI } from '../services/api';
import { Card, Badge, StatusBadge, Spinner, EmptyState } from '../components/ui';
import useAuthStore from '../store/authStore';

export default function Payments() {
  const { user } = useAuthStore();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    paymentsAPI.list()
      .then(({ data }) => setPayments(data.results || data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const total = payments.filter((p) => p.status === 'succeeded' || p.status === 'released')
    .reduce((s, p) => s + Number(p.amount), 0);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner size="lg" /></div>;

  return (
    <div style={{ padding: '32px 0' }}>
      <div className="container">
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, marginBottom: 24 }}>Payments</h1>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 28 }}>
          {[
            { label: 'Total transacted', value: `$${total.toLocaleString()}` },
            { label: 'Transactions', value: payments.length },
            { label: 'Released payments', value: payments.filter((p) => p.status === 'released').length },
          ].map(({ label, value }) => (
            <Card key={label} style={{ padding: '18px 22px' }}>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 6 }}>{label}</div>
              <div style={{ fontSize: 24, fontWeight: 600 }}>{value}</div>
            </Card>
          ))}
        </div>

        {payments.length === 0 ? (
          <EmptyState icon={<CreditCard size={48} />} title="No payments yet" description="Payments will appear here once your project is underway." />
        ) : (
          <Card style={{ overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border)', background: 'var(--color-surface-2)' }}>
                    {['Description', 'Amount', 'Type', 'Status', 'Date'].map((h) => (
                      <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                      <td style={{ padding: '14px 16px', fontSize: 14 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {p.payer === user?.id
                            ? <ArrowUpRight size={14} color="var(--color-red)" />
                            : <ArrowDownLeft size={14} color="var(--color-green)" />}
                          {p.description || `Project payment #${p.id}`}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: 14, fontWeight: 600 }}>${Number(p.amount).toLocaleString()}</td>
                      <td style={{ padding: '14px 16px' }}><Badge variant="default" style={{ textTransform: 'capitalize' }}>{p.payment_type}</Badge></td>
                      <td style={{ padding: '14px 16px' }}><StatusBadge status={p.status} /></td>
                      <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                        {new Date(p.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
