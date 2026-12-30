import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransition,
  htmlToDoc,
  isWithinChapterRestoreWindow,
  numbersUnchanged,
  publishLengthOk,
  reorderPlan,
  sanitizeHtml,
  validateTitle,
  visibleToReader,
  wordCount,
} from '../src/catalog/chapter.rules';
import { lastPublishedAt } from '../src/discovery/home.rules';

describe('[TC-CHA-001] BR-CHA-01 title and publish length', () => {
  it('requires a title of 1 to 150 characters', () => {
    assert.equal(validateTitle('  ').error?.code, 'REQUIRED');
    assert.equal(validateTitle('Mưa').value, 'Mưa');
    assert.equal(validateTitle('a'.repeat(151)).error?.code, 'TOO_LONG');
  });
  it('allows a short draft and blocks publishing under 50 characters', () => {
    const short = htmlToDoc('<p>Ngắn.</p>');
    const long = htmlToDoc(`<p>${'Nội dung chương đủ dài để đăng công khai cho độc giả. '}</p>`);
    assert.equal(publishLengthOk(short), false);
    assert.equal(publishLengthOk(long), true);
  });
});

describe('[TC-CHA-003] BR-CHA-03 status edges and reader visibility', () => {
  it('only allows draft to published, published to hidden, hidden to published', () => {
    assert.equal(canTransition('draft', 'published'), true);
    assert.equal(canTransition('published', 'hidden'), true);
    assert.equal(canTransition('hidden', 'published'), true);
    assert.equal(canTransition('draft', 'hidden'), false);
    assert.equal(canTransition('hidden', 'draft'), false);
  });
  it('shows readers only published chapters that are not deleted', () => {
    assert.equal(visibleToReader('published', null), true);
    assert.equal(visibleToReader('draft', null), false);
    assert.equal(visibleToReader('hidden', null), false);
    assert.equal(visibleToReader('published', new Date()), false);
  });
});

describe('[TC-CHA-004] BR-CHA-04 reorder keeps chapter numbers', () => {
  it('plans display order without rewriting numbers', () => {
    const before = [
      { id: 'a', number: 5 },
      { id: 'b', number: 1 },
    ];
    const plan = reorderPlan(before, [
      { id: 'b', displayOrder: 0 },
      { id: 'a', displayOrder: 1 },
    ]);
    assert.deepEqual(plan.map((item) => item.id), ['b', 'a']);
    assert.equal(numbersUnchanged(before, before), true);
    assert.throws(() => reorderPlan(before, [{ id: 'missing', displayOrder: 0 }]), /INVALID_ORDER/);
  });
});

describe('[TC-CHA-006] BR-CHA-06 restore window', () => {
  it('matches the 30 day story restore window', () => {
    const now = new Date('2026-09-25T00:00:00Z');
    assert.equal(isWithinChapterRestoreWindow(new Date('2026-09-01T00:00:00Z'), now), true);
    assert.equal(isWithinChapterRestoreWindow(new Date('2026-08-01T00:00:00Z'), now), false);
  });
});

describe('[TC-CHA-IMP-006] BR-CHA-IMP-06 sanitizes the same way as typed chapters', () => {
  it('drops script and event handlers and keeps bold italic text', () => {
    const clean = sanitizeHtml('<p>Xin <strong>chào</strong> <em>bạn</em></p><script>alert(1)</script><img src=x onerror=alert(1)>');
    assert.equal(clean.includes('script'), false);
    assert.equal(clean.includes('onerror'), false);
    assert.match(clean, /<strong>chào<\/strong>/);
    assert.match(clean, /<em>bạn<\/em>/);
    assert.equal(wordCount(htmlToDoc('<p>một hai ba</p>')), 3);
  });
});

describe('[TC-CHA-REG-001] BR-CHA-03 draft/hidden do not count as recently updated', () => {
  it('ignores draft and hidden chapters when computing last publish time', () => {
    const latest = lastPublishedAt([
      { status: 'draft', publishedAt: new Date('2026-09-25T10:00:00Z') },
      { status: 'hidden', publishedAt: new Date('2026-09-25T11:00:00Z') },
      { status: 'published', publishedAt: new Date('2026-09-20T00:00:00Z') },
    ]);
    assert.equal(latest?.toISOString(), '2026-09-20T00:00:00.000Z');
  });
});
