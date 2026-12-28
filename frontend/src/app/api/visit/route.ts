// Receives visits from src/components/site/VisitTracker.tsx. The visitor never sees an error of the statistics.
import { boundedText, parseBeacon, sameOrigin, saveVisit, visitOf, withinLimit } from '@/lib/visits';

export const runtime = 'nodejs';

const done = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
let reported = 0;

export async function POST(request: Request) {
  if (!sameOrigin(request.headers)) return done(204);
  const text = await boundedText(request).catch(() => null);
  const beacon = text === null ? null : parseBeacon(text);
  if (!beacon) return done(400);
  const now = new Date();
  try {
    const visit = visitOf(beacon, request.headers, now);
    if (!visit || !process.env.DATABASE_URL || !withinLimit(visit.visitor, now.getTime())) return done(204);
    const { getPayload } = await import('payload');
    const { default: config } = await import('@payload-config');
    await saveVisit(await getPayload({ config }), visit, now);
  } catch (error) {
    if (now.getTime() - reported > 60_000) {
      reported = now.getTime();
      console.error('Visit not counted:', error);
    }
  }
  return done(204);
}
