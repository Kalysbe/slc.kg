import { applicationSchema, missingApplicationForm } from '@/lib/applications';

export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const schema = applicationSchema((await params).id);
  return schema ? Response.json(schema) : missingApplicationForm();
}
