import { applicationFeedback } from '@/lib/applications';

export const runtime = 'nodejs';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return applicationFeedback(request, (await params).id);
}
