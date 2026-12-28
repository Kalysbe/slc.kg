'use client';

import { useListQuery } from '@payloadcms/ui';
import Link from 'next/link';
import type { MouseEvent, ReactNode } from 'react';
import { conditionsOf } from '../listConditions.ts';

/**
 * A link to a list with a filter. On that list itself the filter is changed through Payload's own state: after a plain
 * transition to an address without a filter it would put the previous one back.
 */
export function FilterLink({ href, active, children }: { href: string; active?: boolean; children: ReactNode }) {
  const { collectionSlug, refineListData } = useListQuery();
  const onClick = (e: MouseEvent) => {
    const url = new URL(href, window.location.origin);
    if (e.ctrlKey || e.metaKey || e.shiftKey || !refineListData || url.pathname !== `/admin/collections/${collectionSlug}`) return;
    e.preventDefault();
    const conditions = conditionsOf(Object.fromEntries(url.searchParams)) ?? [];
    void refineListData({ where: conditions.length ? { or: [{ and: conditions.map((c) => ({ [c.field]: { [c.op]: c.value } })) }] } : undefined });
  };
  return <Link href={href} prefetch={false} onClick={onClick} aria-current={active ? 'true' : undefined}>{children}</Link>;
}
