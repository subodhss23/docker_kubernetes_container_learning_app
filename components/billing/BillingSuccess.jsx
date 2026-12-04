'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/Icon';

export default function BillingSuccess({ sessionId }) {
  const [status, setStatus] = useState('checking');
  const [message, setMessage] = useState('Verifying the Stripe session. No, we do not trust the query string.');

  useEffect(() => {
    if (!sessionId) {
      setStatus('error');
      setMessage('No checkout session was provided. If you came here directly, start from pricing.');
      return;
    }
    fetch(`/api/billing/confirm?session_id=${encodeURIComponent(sessionId)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Verification failed.');
        setStatus('success');
        setMessage(`Your plan is active: ${data.plan === 'team' ? 'Platform Team' : 'Operator'}.`);
      })
      .catch((error) => {
        setStatus('error');
        setMessage(error.message);
      });
  }, [sessionId]);

  return (
    <div className="billing-result">
      <div className="billing-result-card">
        <span className="eyebrow">Billing / Stripe</span>
        {status === 'checking' ? <div className="boot-bar" style={{ marginTop: 22 }}><i /></div> : null}
        <h1>{status === 'success' ? 'You’re in.' : status === 'error' ? 'That didn’t verify.' : 'Checking the receipt…'}</h1>
        <p>{message}</p>
        <div className="row" style={{ marginTop: 20 }}>
          <Link href="/ops" className="btn btn-primary">Open the console <Icon name="arrowRight" size={14} /></Link>
          <Link href="/pricing" className="btn">Back to pricing</Link>
        </div>
      </div>
    </div>
  );
}
