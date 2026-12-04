'use client';

import Link from 'next/link';

export default function GlobalError({ error, reset }) {
  return (
    <div className="not-found">
      <span className="eyebrow">Unhandled error / the dashboard is still standing</span>
      <h1>Something broke outside the simulation.</h1>
      <p className="mono" style={{ fontSize: 11 }}>{error?.message || 'Unknown client error'}</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn btn-primary" onClick={() => reset()}>Try again</button>
        <Link href="/ops" className="btn">Command Center</Link>
      </div>
    </div>
  );
}
