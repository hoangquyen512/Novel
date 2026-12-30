import Link from 'next/link';

export type StoryCardData = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  coverUrl?: string | null;
  status: string;
  visibility?: string;
  authorDisplayName?: string;
  genreName?: string;
  tags?: string[];
  chapterCount?: number;
  deletedAt?: string | null;
};

const statusLabel: Record<string, string> = {
  draft: 'Nháp',
  ongoing: 'Đang ra',
  completed: 'Hoàn thành',
  hiatus: 'Tạm ngưng',
  taken_down: 'Đã gỡ',
};

const visibilityLabel: Record<string, string> = {
  public: 'Công khai',
  private: 'Riêng tư',
  unlisted: 'Chỉ link',
  hidden: 'Đã ẩn',
};

export function statusText(status?: string) {
  return statusLabel[status || ''] || status || '';
}

export function visibilityText(visibility?: string) {
  return visibilityLabel[visibility || ''] || visibility || '';
}

export function StoryCardView({
  story,
  href,
  manage,
}: {
  story: StoryCardData;
  href: string;
  manage?: boolean;
}) {
  return (
    <article className="story-card" data-testid="story-card" data-slug={story.slug}>
      <Link href={href} className="story-card-cover" data-testid="story-card-cover">
        {story.coverUrl ? (
          <img src={story.coverUrl} alt="" width={120} height={180} />
        ) : (
          <span className="story-card-ph" aria-hidden />
        )}
      </Link>
      <div>
        <h3 data-testid="story-card-title">
          <Link href={href}>{story.title}</Link>
        </h3>
        <p className="meta" data-testid="story-card-meta">
          {story.authorDisplayName || ''}
          {story.chapterCount != null ? ` · ${story.chapterCount} chương` : ''}
          {story.status ? ` · ${statusText(story.status)}` : ''}
        </p>
        {story.description ? <p className="excerpt">{story.description}</p> : null}
        <div className="row">
          {story.genreName ? <span className="badge">{story.genreName}</span> : null}
          {story.visibility ? <span className="badge">{visibilityText(story.visibility)}</span> : null}
          {story.deletedAt ? <span className="badge badge-locked">Đã xóa</span> : null}
          {manage ? (
            <Link className="btn btn-secondary" href={`/stories/${story.slug}/edit`} data-testid={`edit-${story.slug}`}>
              Cấu hình
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
