export function isPostgresUrl(url: string | undefined): boolean {
  return /postgres(ql)?:\/\//i.test(url || '');
}

/**
 * Chuẩn hóa chuỗi kết nối PostgreSQL mà người dùng dán từ trang Neon.
 * - Bỏ phần thừa như `psql '...'`.
 * - Dùng địa chỉ nối thẳng thay cho `-pooler`: chỉ có một máy chủ API, và lệnh migrate không chạy được qua pooler.
 * - Bỏ kết nối rảnh sau 60 giây: Neon ngủ sau 5 phút và tự cắt kết nối cũ.
 */
export function postgresUrl(raw: string): string {
  const found = raw.match(/postgres(?:ql)?:\/\/[^\s'"]+/i);
  if (!found) throw new Error('DATABASE_URL chưa phải địa chỉ PostgreSQL (postgresql://...).');
  const url = new URL(found[0]);
  if (url.hostname.endsWith('.neon.tech')) url.hostname = url.hostname.replace('-pooler.', '.');
  const defaults = { connection_limit: '5', connect_timeout: '15', pool_timeout: '20', max_idle_connection_lifetime: '60' };
  for (const [key, value] of Object.entries(defaults)) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.toString();
}
