/** Domain rules for story management. Expectations come from BR-STO-*, not from callers. */

export const TITLE_MIN = 3;
export const TITLE_MAX = 100;
export const SUMMARY_MAX = 1000;
export const TAG_MAX = 5;
export const TAG_LEN_MAX = 24;
export const RESTORE_DAYS = 30;
export const COVER_MAX_BYTES = 10 * 1024 * 1024;
export const COVER_RATIO = 2 / 3;
export const COVER_RATIO_TOLERANCE = 0.04;

export const PUBLICATION_STATUSES = ['draft', 'ongoing', 'completed', 'hiatus', 'taken_down'] as const;
export const AUTHOR_STATUSES = ['draft', 'ongoing', 'completed', 'hiatus'] as const;
export const VISIBILITIES = ['public', 'private', 'unlisted', 'hidden'] as const;
export const DOWNLOAD_POLICIES = ['public', 'followers', 'none'] as const;
export const LICENSES = ['all_rights_reserved', 'cc_by', 'cc_by_nc', 'cc_by_sa'] as const;
export const LANGUAGES = ['vi', 'en'] as const;

export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];
export type Visibility = (typeof VISIBILITIES)[number];

export type FieldError = { field: string; code: string; message: string };

export function slugifyTitle(title: string): string {
  const folded = title
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
  const slug = folded
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || 'truyen';
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}

export function validateTitle(raw: unknown): { value?: string; error?: FieldError } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { error: { field: 'title', code: 'REQUIRED', message: 'Tên truyện là bắt buộc.' } };
  }
  const value = raw.trim();
  if (value.length < TITLE_MIN || value.length > TITLE_MAX) {
    return {
      error: {
        field: 'title',
        code: value.length < TITLE_MIN ? 'TOO_SHORT' : 'TOO_LONG',
        message: `Tên truyện phải từ ${TITLE_MIN} đến ${TITLE_MAX} ký tự.`,
      },
    };
  }
  return { value };
}

export function validateSummary(raw: unknown): { value: string; error?: FieldError } {
  if (raw == null || raw === '') return { value: '' };
  if (typeof raw !== 'string') {
    return { value: '', error: { field: 'summary', code: 'INVALID', message: 'Tóm tắt không hợp lệ.' } };
  }
  const value = raw.trim();
  if (value.length > SUMMARY_MAX) {
    return {
      value,
      error: {
        field: 'summary',
        code: 'TOO_LONG',
        message: `Tóm tắt tối đa ${SUMMARY_MAX} ký tự.`,
      },
    };
  }
  return { value };
}

export function validateTags(raw: unknown): { value: string[]; error?: FieldError } {
  if (raw == null) return { value: [] };
  if (!Array.isArray(raw)) {
    return { value: [], error: { field: 'tags', code: 'INVALID', message: 'Tag phải là danh sách.' } };
  }
  const names: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      return { value: [], error: { field: 'tags', code: 'INVALID', message: 'Mỗi tag phải là chữ.' } };
    }
    const name = item.trim().replace(/\s+/g, ' ');
    if (!name) continue;
    if (name.length > TAG_LEN_MAX) {
      return {
        value: [],
        error: { field: 'tags', code: 'TOO_LONG', message: `Mỗi tag tối đa ${TAG_LEN_MAX} ký tự.` },
      };
    }
    if (/https?:|www\.|[@#]/.test(name) || !/^[\p{L}\p{N} \-]+$/u.test(name)) {
      return {
        value: [],
        error: { field: 'tags', code: 'INVALID', message: `Tag "${name}" không được phép.` },
      };
    }
    const key = name.toLocaleLowerCase('vi');
    if (!names.some((n) => n.toLocaleLowerCase('vi') === key)) names.push(name);
  }
  if (names.length > TAG_MAX) {
    return {
      value: [],
      error: { field: 'tags', code: 'INVALID', message: `Chỉ được tối đa ${TAG_MAX} tag.` },
    };
  }
  return { value: names };
}

export function cardSummary(summary: string, max = 160): string {
  const text = summary.trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

export function coverRatioOk(width: number, height: number): boolean {
  if (!width || !height) return false;
  return Math.abs(width / height - COVER_RATIO) <= COVER_RATIO_TOLERANCE;
}

/** True when any stored cover variant exists (card / thumb / header). */
export function storyHasCover(story: {
  coverCardPath?: string | null;
  coverThumbPath?: string | null;
  coverHeaderPath?: string | null;
}): boolean {
  return !!(story.coverCardPath || story.coverThumbPath || story.coverHeaderPath);
}

export function isWithinRestoreWindow(deletedAt: Date, now = new Date()): boolean {
  const ms = RESTORE_DAYS * 24 * 60 * 60 * 1000;
  return now.getTime() - deletedAt.getTime() <= ms;
}

export function publicListable(story: {
  deletedAt: Date | null;
  visibility: string;
  status: string;
}): boolean {
  if (story.deletedAt) return false;
  if (story.visibility !== 'public') return false;
  if (!['ongoing', 'completed', 'hiatus'].includes(story.status)) return false;
  return true;
}

export type PublishGate = {
  visibility: string;
  hasCover: boolean;
  publishedChapters: number;
  status: string;
};

export function publishBlockers(gate: PublishGate): FieldError | null {
  if (gate.visibility !== 'public') return null;
  if (gate.status === 'draft' || gate.status === 'taken_down') {
    return {
      field: 'visibility',
      code: 'INVALID',
      message: 'Truyện nháp hoặc đã gỡ không thể để công khai.',
    };
  }
  if (!gate.hasCover) {
    return {
      field: 'cover',
      code: 'REQUIRED',
      message: 'Cần ảnh bìa trước khi công khai truyện lần đầu.',
    };
  }
  if (gate.publishedChapters < 1) {
    return {
      field: 'visibility',
      code: 'INVALID',
      message:
        'Chương nhập từ file vẫn là nháp (quá ngắn hoặc chưa đăng). Mở danh sách chương và bấm «Đăng tất cả chương nháp», hoặc nhập lại file Word (lần mới sẽ tự đăng).',
    };
  }
  return null;
}
