import { ulid } from 'ulid';

/** Bút danh: 3–30 ký tự, chữ/số/_/-, không ký tự đặc biệt khác */
export function isValidDisplayName(name: string): boolean {
  return /^[A-Za-z0-9_\-]{3,30}$/.test(name);
}

export function newId(): string {
  return ulid();
}
