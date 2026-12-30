'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, ensureCsrf, fetchMe } from '@/lib/api';

type UserRow = {
  id: string;
  email: string;
  displayName?: string;
  status: string;
  lockReason?: string | null;
  roles: string[];
  emailVerified: boolean;
  createdAt: string;
};

export default function AdminUsersPage() {
  const [items, setItems] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load(search = q) {
    setLoading(true);
    setError('');
    try {
      await ensureCsrf();
      const data = await api<{ items: UserRow[]; total: number }>(
        `/admin/users?q=${encodeURIComponent(search)}&page=1&limit=50`,
      );
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      const e2 = err as { problem?: { detail?: string }; status?: number; message?: string };
      setError(e2.problem?.detail || e2.message || 'Không tải được danh sách.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMe().then((u) => {
      if (!u) {
        window.location.href = '/login';
        return;
      }
      if (!u.roles.includes('admin')) {
        setError('Bạn không có quyền truy cập trang quản trị.');
        setLoading(false);
        return;
      }
      load('');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    await load(q);
  }

  async function lock(id: string) {
    const reason = window.prompt('Lý do khóa tài khoản?') || '';
    if (!reason.trim()) return;
    await ensureCsrf();
    await api(`/admin/users/${id}/lock`, { method: 'POST', json: { reason } });
    await load();
  }

  async function unlock(id: string) {
    await ensureCsrf();
    await api(`/admin/users/${id}/unlock`, { method: 'POST', json: {} });
    await load();
  }

  return (
    <div className="panel" data-testid="admin-users-page">
      <h1 style={{ fontFamily: 'var(--font-display)', marginTop: 0 }}>Quản lý người dùng</h1>
      <p style={{ color: 'var(--color-text-secondary)' }}>
        Dữ liệu tải từ CSDL · Tổng: <strong data-testid="admin-users-total">{total}</strong>
      </p>
      {error && (
        <div className="alert alert-error" data-testid="admin-users-error">
          {error}
        </div>
      )}
      <form className="row" onSubmit={onSearch} style={{ marginBottom: '1rem' }}>
        <input
          data-testid="admin-users-search"
          placeholder="Tìm email / bút danh"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ flex: 1, minWidth: 200, padding: '0.6rem 0.75rem', borderRadius: 10, border: '1px solid var(--color-border-default)' }}
        />
        <button className="btn btn-secondary" type="submit">
          Tìm
        </button>
      </form>
      {loading ? (
        <p>Đang tải…</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="table" data-testid="admin-users-table">
            <thead>
              <tr>
                <th>Bút danh</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id} data-testid={`admin-user-row-${u.displayName}`}>
                  <td>{u.displayName}</td>
                  <td>{u.email}</td>
                  <td>
                    {u.roles.map((r) => (
                      <span className="badge" key={r}>
                        {r}
                      </span>
                    ))}
                  </td>
                  <td>
                    <span className={`badge ${u.status === 'locked' ? 'badge-locked' : ''}`}>{u.status}</span>
                    {u.lockReason ? <div style={{ fontSize: 12 }}>{u.lockReason}</div> : null}
                  </td>
                  <td className="row">
                    {u.status === 'locked' ? (
                      <button className="btn btn-secondary" type="button" onClick={() => unlock(u.id)}>
                        Mở khóa
                      </button>
                    ) : (
                      <button className="btn btn-danger" type="button" onClick={() => lock(u.id)}>
                        Khóa
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
