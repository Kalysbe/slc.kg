'use client';

import { useRowLabel } from '@payloadcms/ui';

/** Rows of "Menu and contacts" by what they say, not by number. */
export function SiteRowLabel() {
  const { data, rowNumber } = useRowLabel<{ label?: string; value?: string }>();
  const text = (data?.label ?? data?.value ?? '').trim();
  return <span>{text ? text.slice(0, 90) : `№ ${(rowNumber ?? 0) + 1}`}</span>;
}
