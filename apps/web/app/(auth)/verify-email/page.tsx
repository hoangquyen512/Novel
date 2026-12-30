'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, ensureCsrf } from '@/lib/api';

function VerifyInner() {
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [msg, setMsg] = useState('Đang xác minh…');
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!token) {
      setMsg('Thiếu token xác minh.');
      return;
    }
    (async () => {
      try {
        await ensureCsrf();
        await api('/auth/email/verify', { method: 'POST', json: { token } });
        setOk(true);
        setMsg('Email đã được xác minh.');
      } catch (err) {
        const e2 = err as { problem?: { detail?: string }; message?: string };
        setMsg(e2.problem?.detail || e2.message || 'Xác minh thất bại.');
      }
    })();
  }, [token]);

  return (
    <div className="auth-card" data-testid="verify-page">
      <h1>Xác minh email</h1>
      <div className={`alert ${ok ? 'alert-success' : 'alert-info'}`} data-testid="verify-message">
        {msg}
      </div>
      {ok && (
        <Link className="btn btn-primary" href="/profile">
          Về hồ sơ
        </Link>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="auth-card">Đang tải…</div>}>
      <VerifyInner />
    </Suspense>
  );
}
