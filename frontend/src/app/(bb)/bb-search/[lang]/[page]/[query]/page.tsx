import { SearchContentArea, type SearchParams } from '@/legacy/bbPage';

export default async function Page({ params }: { params: Promise<SearchParams> }) {
  return <SearchContentArea params={await params} />;
}
