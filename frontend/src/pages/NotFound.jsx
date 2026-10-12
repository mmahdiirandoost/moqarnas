import React from 'react';
import { Link } from 'react-router-dom';
import { Home, AlertTriangle } from 'lucide-react';
import { Button } from '../components/ui';

export default function NotFound() {
  return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', textAlign: 'center', padding: 32 }}>
      <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--color-amber-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
        <AlertTriangle size={28} color="var(--color-amber)" />
      </div>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 48, marginBottom: 8 }}>404</h1>
      <h2 style={{ fontSize: 20, fontWeight: 500, marginBottom: 12 }}>Page not found</h2>
      <p style={{ color: 'var(--color-text-secondary)', marginBottom: 28, maxWidth: 380 }}>
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link to="/dashboard">
        <Button><Home size={16} /> Back to Dashboard</Button>
      </Link>
    </div>
  );
}
