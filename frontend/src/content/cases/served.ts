// Project pages Next.js serves itself (src/app/(bb)/bb-case). Each is checked against its WordPress
// snapshot by src/components/site/Case.test.tsx.
import { pathIndex, readContent } from '../store';

type Entry = { wpId: number; url: string; date: string; fixture: boolean };

export const servedCases = (): Entry[] => readContent<Entry[]>('cases/manifest.json');

export const servedCaseId = pathIndex(servedCases, (e) => e.wpId);
