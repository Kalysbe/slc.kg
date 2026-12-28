import { applicationSchema, missingApplicationForm } from '@/lib/applications';

export const runtime = 'nodejs';

/** Asked by the form's script after a successful submission; without an answer the "thank you" message stays hidden. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return applicationSchema((await params).id) ? Response.json([]) : missingApplicationForm();
}
