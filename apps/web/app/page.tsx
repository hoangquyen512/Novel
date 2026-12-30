import { HomeView } from '@/features/home/HomeView';
import { fetchHome } from '@/features/home/home-data';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let home = null;
  try {
    home = await fetchHome();
  } catch {
    home = null;
  }
  return <HomeView home={home} />;
}
