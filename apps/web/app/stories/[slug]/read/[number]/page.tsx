'use client';

import { useParams } from 'next/navigation';
import { ReaderScreen } from '@/features/reading/ReaderScreen';

export default function ReadChapterPage() {
  const params = useParams<{ slug: string; number: string }>();
  if (!params.slug || !params.number) return null;
  return <ReaderScreen slug={params.slug} number={params.number} />;
}
