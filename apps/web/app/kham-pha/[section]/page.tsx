import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StoryGrid } from '@ds/components/story-row/StoryRow';
import { EmptyState } from '@ds/components/empty-state/EmptyState';
import { fetchSection, toStoryCard } from '@/features/home/home-data';

export const dynamic = 'force-dynamic';

const SECTIONS = {
  moi: { api: 'new', title: 'Truyện mới' },
  hot: { api: 'trending', title: 'Truyện hot' },
  'cap-nhat': { api: 'recent', title: 'Mới cập nhật' },
} as const;

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const spec = SECTIONS[section as keyof typeof SECTIONS];
  if (!spec) notFound();
  const data = await fetchSection(spec.api);
  const items = data?.items || [];
  return (
    <section className="panel" data-testid="home-section-page">
      <p>
        <Link href="/">← Trang chủ</Link>
      </p>
      <h1>{spec.title}</h1>
      {items.length ? (
        <StoryGrid items={items.map(toStoryCard)} testId="home-section-grid" />
      ) : (
        <EmptyState title={`Chưa có mục trong ${spec.title}`} description="Danh sách được lấy từ cơ sở dữ liệu." />
      )}
    </section>
  );
}
