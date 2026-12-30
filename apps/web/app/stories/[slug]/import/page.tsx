'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { apiForm, ensureCsrf, fetchMe } from '@/lib/api';

export default function ImportUploadPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const me = await fetchMe();
    if (!me) {
      window.location.href = '/login';
      return;
    }
    const file = new FormData(event.currentTarget).get('file');
    if (!(file instanceof File) || !file.name) {
      setError('Hãy chọn một file .docx.');
      return;
    }
    setBusy(true);
    try {
      await ensureCsrf();
      const body = new FormData();
      body.set('file', file);
      const job = await apiForm<{ id: string }>(`/stories/${params.slug}/imports`, body);
      router.push(`/stories/${params.slug}/import/${job.id}`);
    } catch (err) {
      const problem = err as { problem?: { detail?: string }; message?: string };
      setError(problem.problem?.detail || problem.message || 'Không tải được file.');
      setBusy(false);
    }
  }

  return (
    <section className="panel" data-testid="import-upload-page">
      <p>
        <Link href={`/stories/${params.slug}/chapters`}>Danh sách chương</Link>
      </p>
      <h1>Nhập từ file</h1>
      <p>Chỉ nhận .docx, tối đa 20MB và 500 chương mỗi lần. File .doc cũ chưa hỗ trợ.</p>
      {error ? <div className="alert alert-error">{error}</div> : null}
      <form onSubmit={(event) => void onSubmit(event)}>
        <label>
          File truyện
          <input name="file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" data-testid="import-file-input" />
        </label>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Đang tải lên…' : 'Tải lên'}
        </button>
      </form>
    </section>
  );
}
