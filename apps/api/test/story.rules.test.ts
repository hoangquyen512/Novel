import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cardSummary,
  coverRatioOk,
  isWithinRestoreWindow,
  publishBlockers,
  publicListable,
  slugifyTitle,
  storyHasCover,
  validateSummary,
  validateTags,
  validateTitle,
} from '../src/catalog/story.rules';

describe('[TC-STO-001] BR-STO-01 title and slug', () => {
  it('rejects empty and short titles', () => {
    assert.equal(validateTitle('').error?.code, 'REQUIRED');
    assert.equal(validateTitle('ab').error?.code, 'TOO_SHORT');
    assert.equal(validateTitle('abc').value, 'abc');
  });
  it('slugifies vietnamese without changing stored slug by itself', () => {
    assert.equal(slugifyTitle('Gió mát biển'), 'gio-mat-bien');
    assert.equal(slugifyTitle('Đêm cuối cùng'), 'dem-cuoi-cung');
  });
});

describe('[TC-STO-002] BR-STO-02 summary length and card excerpt', () => {
  it('rejects summary over 1000 chars', () => {
    assert.equal(validateSummary('a'.repeat(1001)).error?.code, 'TOO_LONG');
    assert.equal(validateSummary('ngắn').value, 'ngắn');
  });
  it('truncates card text', () => {
    const long = 'x'.repeat(200);
    assert.ok(cardSummary(long).length <= 160);
    assert.ok(cardSummary(long).endsWith('…'));
  });
});

describe('[TC-STO-004] BR-STO-04 tag limit and light moderation', () => {
  it('rejects more than 5 tags and urls', () => {
    assert.equal(validateTags(['a', 'b', 'c', 'd', 'e', 'f']).error?.field, 'tags');
    assert.equal(validateTags(['http://spam']).error?.code, 'INVALID');
    assert.deepEqual(validateTags(['Tu tiên', 'tu tiên']).value, ['Tu tiên']);
  });
});

describe('[TC-STO-006] BR-STO-03 BR-STO-06 publish gate and cover ratio', () => {
  it('blocks public without cover or published chapter', () => {
    assert.match(
      publishBlockers({ visibility: 'public', hasCover: false, publishedChapters: 1, status: 'ongoing' })?.message || '',
      /ảnh bìa/i,
    );
    assert.match(
      publishBlockers({ visibility: 'public', hasCover: true, publishedChapters: 0, status: 'ongoing' })?.message || '',
      /Đăng tất cả|nháp|Word/i,
    );
    assert.equal(
      publishBlockers({ visibility: 'private', hasCover: false, publishedChapters: 0, status: 'draft' }),
      null,
    );
  });
  it('accepts 2:3 covers and rejects other ratios', () => {
    assert.equal(coverRatioOk(600, 900), true);
    assert.equal(coverRatioOk(900, 600), false);
  });
  it('treats any cover variant as present', () => {
    assert.equal(storyHasCover({ coverCardPath: null, coverThumbPath: 'covers/x/thumb.webp', coverHeaderPath: null }), true);
    assert.equal(storyHasCover({ coverCardPath: null, coverThumbPath: null, coverHeaderPath: null }), false);
  });
});

describe('[TC-STO-007] BR-STO-07 public listing', () => {
  it('lists public stories only', () => {
    const base = { deletedAt: null, visibility: 'public', status: 'ongoing' };
    assert.equal(publicListable(base), true);
    assert.equal(publicListable({ ...base, visibility: 'unlisted' }), false);
    assert.equal(publicListable({ ...base, status: 'draft' }), false);
    assert.equal(publicListable({ ...base, deletedAt: new Date() }), false);
  });
});

describe('[TC-STO-008] BR-STO-08 restore window', () => {
  it('allows restore within 30 days and blocks after', () => {
    const now = new Date('2026-09-25T00:00:00Z');
    assert.equal(isWithinRestoreWindow(new Date('2026-09-01T00:00:00Z'), now), true);
    assert.equal(isWithinRestoreWindow(new Date('2026-08-01T00:00:00Z'), now), false);
  });
});
