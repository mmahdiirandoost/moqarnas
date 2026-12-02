import React from 'react';

export const BRAND_NAME = 'moqarnas';

export default function Brand({ inverse = false, compact = false }) {
  return (
    <span className={`brand${inverse ? ' brand--inverse' : ''}${compact ? ' brand--compact' : ''}`}>
      <span className="brand-mark"><img src="/logo.png" alt="" width="28" height="28" /></span>
      <span>{BRAND_NAME}</span>
    </span>
  );
}
