import Link from 'next/link';
import { StoryRow } from '@ds/components/story-row/StoryRow';
import { EmptyState } from '@ds/components/empty-state/EmptyState';
import { GenreChip } from '@ds/components/genre-chip/GenreChip';
import { HomePayload, HomeStory, toStoryCard } from './home-data';
import { ContinueReading } from './ContinueReading';
import { HomeChrome } from './HomeChrome';

function relativeTime(iso: string | null | undefined) {
  if (!iso) return '';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ`;
  return `${Math.round(hours / 24)} ngày`;
}

function StoryBlock({
  testId,
  moreHref,
  moreTestId,
  title,
  items,
  emptyTitle,
  hot,
}: {
  testId: string;
  moreHref: string;
  moreTestId: string;
  title: string;
  items: HomeStory[];
  emptyTitle: string;
  hot?: boolean;
}) {
  return (
    <section className="home-rail" data-testid={testId} aria-label={title}>
      {items.length ? (
        <StoryRow
          title={title}
          items={items.map((story) => ({
            ...toStoryCard(story),
            chapterCount: story.publishedChapterCount,
            genres: hot
              ? ['Hot', ...(story.genre?.name ? [story.genre.name] : [])]
              : story.genre?.name
                ? [story.genre.name]
                : [],
          }))}
          testId={`${testId}-row`}
        />
      ) : (
        <>
          <h2 className="home-block-title">{title}</h2>
          <EmptyState testId={`${testId}-empty`} title={emptyTitle} description="Khối này sẽ có truyện khi đủ dữ liệu." />
        </>
      )}
      <Link className="home-more" href={moreHref} data-testid={moreTestId}>
        Xem thêm
      </Link>
    </section>
  );
}

export function HomeView({ home }: { home: HomePayload | null }) {
  const data = home || {
    newStories: [],
    trendingStories: [],
    recentlyUpdated: [],
    genres: [],
    featuredBanners: [],
  };
  const featured = data.newStories[0] || data.trendingStories[0] || null;

  return (
    <div className="home-page" data-testid="home">
      <HomeChrome />
      <ContinueReading />

      <section className="home-feature" data-testid="home-feature" aria-label="Truyện nổi bật">
        <h2 className="home-block-title">Nổi bật</h2>
        {featured ? (
          <article className="home-feature__card">
            <div className="home-feature__art" aria-hidden>
              <img src="/landing/qincomic-login-mobile.jpg?v=3" alt="" />
            </div>
            <div className="home-feature__body">
              <GenreChip as="span">{featured.genre?.name || 'Truyện'}</GenreChip>
              <h3 data-testid="home-feature-title">{featured.title}</h3>
              <p>{featured.description || 'Bắt đầu đọc từ chương đầu.'}</p>
              <p className="home-feature__author">{featured.authorDisplayName}</p>
              <Link className="btn btn-primary home-feature__cta" href={`/stories/${featured.slug}`} data-testid="home-feature-read">
                Đọc từ đầu
              </Link>
            </div>
          </article>
        ) : (
          <EmptyState testId="home-feature-empty" title="Chưa có truyện nổi bật" description="Khi có truyện công khai, một truyện sẽ được đề cử ở đây." />
        )}
      </section>

      <section data-testid="home-banners" aria-label="Đề cử">
        {data.featuredBanners.length ? (
          data.featuredBanners.map((banner) => (
            <Link key={banner.id} href={banner.href} data-testid="home-banner" className="home-banner">
              <img src={banner.imageUrl} alt={banner.alt} width={1200} height={450} />
              <span>{banner.title}</span>
            </Link>
          ))
        ) : null}
      </section>

      <section data-testid="home-genres" aria-labelledby="home-genres-title">
        <h2 id="home-genres-title" className="home-block-title">
          Thể loại
        </h2>
        {data.genres.length ? (
          <div className="home-genre-list">
            {data.genres.map((genre) => (
              <Link key={genre.slug} href={`/the-loai/${genre.slug}`} className="home-genre-link" data-testid={`home-genre-${genre.slug}`}>
                <GenreChip as="span">{genre.name}</GenreChip>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState testId="home-genres-empty" title="Chưa có thể loại" description="Thể loại xuất hiện khi có truyện công khai." />
        )}
      </section>

      <StoryBlock
        testId="home-new"
        title="Mới đăng"
        items={data.newStories}
        moreHref="/kham-pha/moi"
        moreTestId="home-more-new"
        emptyTitle="Chưa có truyện mới"
      />
      <StoryBlock
        testId="home-trending"
        title="Đang hot"
        items={data.trendingStories}
        moreHref="/kham-pha/hot"
        moreTestId="home-more-hot"
        emptyTitle="Chưa có truyện hot"
        hot
      />

      <section className="home-updates" data-testid="home-updated" aria-labelledby="home-updated-title">
        <div className="home-updates__head">
          <h2 id="home-updated-title" className="home-block-title">
            Mới cập nhật
          </h2>
          <Link className="home-more" href="/kham-pha/cap-nhat" data-testid="home-more-updated">
            Xem thêm
          </Link>
        </div>
        {data.recentlyUpdated.length ? (
          <ul className="home-update-list">
            {data.recentlyUpdated.map((story) => (
              <li key={story.id}>
                <Link className="home-update-row" href={`/stories/${story.slug}`} data-testid={`home-story-${story.slug}`}>
                  <img src={story.coverUrl || '/brand/qincomic-logo.png?v=2'} alt="" width={56} height={84} />
                  <span>
                    <strong data-testid="story-card-title">{story.title}</strong>
                    <em>
                      {story.lastChapterNumber ? `Chương ${story.lastChapterNumber} vừa đăng` : 'Có chương mới'}
                    </em>
                    <small>{relativeTime(story.lastChapterPublishedAt)}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState testId="home-updated-empty" title="Chưa có chương mới" description="Chỉ truyện đang ra và vừa có chương mới mới xuất hiện ở đây." />
        )}
      </section>

      <a className="home-support" href="http://localhost:3456/tools?open=feedback">
        Báo lỗi / góp ý
      </a>

      <nav className="home-tabs" aria-label="Điều hướng chính">
        <Link href="/" aria-current="page">Trang chủ</Link>
        <Link href="/stories">Khám phá</Link>
        <Link href="/profile">Tủ truyện</Link>
        <Link href="/profile">Thông báo</Link>
        <Link href="/profile">Cá nhân</Link>
      </nav>
    </div>
  );
}
