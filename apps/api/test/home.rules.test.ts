import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  pickNewStories,
  pickRecentlyUpdated,
  pickTrending,
  lastPublishedAt,
  HOME_SECTION_LIMIT,
} from '../src/discovery/home.rules';

const t = (iso: string) => new Date(iso);

function story(partial: {
  id: string;
  publishedAt?: string | null;
  status?: string;
  visibility?: string;
  deletedAt?: string | null;
  lastChapterPublishedAt?: string | null;
}) {
  return {
    id: partial.id,
    publishedAt: partial.publishedAt ? t(partial.publishedAt) : null,
    status: partial.status || 'ongoing',
    visibility: partial.visibility || 'public',
    deletedAt: partial.deletedAt ? t(partial.deletedAt) : null,
    lastChapterPublishedAt: partial.lastChapterPublishedAt ? t(partial.lastChapterPublishedAt) : null,
  };
}

describe('BR-DIS-HOME rules', () => {
  const rows = [
    story({ id: 'newest', publishedAt: '2026-09-25T06:00:00Z', lastChapterPublishedAt: '2026-09-25T08:00:00Z' }),
    story({ id: 'new-public', publishedAt: '2026-09-24T00:00:00Z', lastChapterPublishedAt: '2026-09-25T07:00:00Z' }),
    story({ id: 'older', publishedAt: '2026-09-01T00:00:00Z', lastChapterPublishedAt: '2026-09-05T00:00:00Z' }),
    story({ id: 'done', publishedAt: '2026-09-20T00:00:00Z', status: 'completed', lastChapterPublishedAt: '2026-09-25T09:00:00Z' }),
    story({ id: 'paused', publishedAt: '2026-09-18T00:00:00Z', status: 'hiatus', lastChapterPublishedAt: '2026-09-25T08:30:00Z' }),
    story({ id: 'draft', publishedAt: '2026-09-25T09:00:00Z', status: 'draft' }),
    story({ id: 'private', publishedAt: '2026-09-25T09:00:00Z', visibility: 'private' }),
    story({ id: 'deleted', publishedAt: '2026-09-25T09:00:00Z', deletedAt: '2026-09-25T01:00:00Z' }),
    story({ id: 'unpublished', publishedAt: null, lastChapterPublishedAt: '2026-09-25T09:00:00Z' }),
  ];

  it('[TC-DIS-HOME-003] new stories follow publishedAt and skip drafts, private, deleted', () => {
    const ids = pickNewStories(rows).map((row) => row.id);
    assert.deepEqual(ids, ['newest', 'new-public', 'done', 'paused', 'older']);
  });

  it('[TC-DIS-HOME-004] recently updated is ongoing only, ordered by last chapter publish', () => {
    const ids = pickRecentlyUpdated(rows).map((row) => row.id);
    assert.deepEqual(ids, ['newest', 'new-public', 'older']);
    assert.equal(ids.includes('done'), false);
    assert.equal(ids.includes('paused'), false);
  });

  it('[TC-DIS-HOME-002] trending ignores stories with no reads in the window', () => {
    const counts = new Map<string, number>([
      ['newest', 8],
      ['new-public', 3],
      ['deleted', 20],
      ['private', 15],
    ]);
    assert.deepEqual(
      pickTrending(rows, counts).map((row) => row.id),
      ['newest', 'new-public'],
    );
  });

  it('[TC-DIS-HOME-001] each block caps at the home limit', () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      story({ id: `s${index}`, publishedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString() }),
    );
    assert.equal(pickNewStories(many).length, HOME_SECTION_LIMIT);
  });

  it('last published chapter ignores drafts', () => {
    const latest = lastPublishedAt([
      { status: 'draft', publishedAt: t('2026-09-25T10:00:00Z') },
      { status: 'published', publishedAt: t('2026-09-25T01:00:00Z') },
    ]);
    assert.equal(latest?.toISOString(), t('2026-09-25T01:00:00Z').toISOString());
  });
});
