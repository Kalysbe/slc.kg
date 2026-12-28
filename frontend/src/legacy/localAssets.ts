import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import type { LegacyScript } from './types';

/**
 * Libraries WordPress loaded from public CDNs that the site now serves itself (public/vendor/).
 * The imported markup (src/legacy/generated) keeps the original addresses; they are swapped on output.
 */
const LOCAL: [cdn: string, own: string][] = [
  ['https://unpkg.com/leaflet@1.9.4/dist/', '/vendor/leaflet/1.9.4/'], // the Kyrgyzstan map
];

export function localUrl(url: string): string {
  const hit = LOCAL.find(([cdn]) => url.startsWith(cdn));
  return hit ? hit[1] + url.slice(hit[0].length) : url;
}

export const localScripts = (scripts: LegacyScript[]): LegacyScript[] => scripts.map((s) => (s.src ? { ...s, src: localUrl(s.src) } : s));

/** The stylesheets of an imported page (the fragment its HeadAssets returns), in the same order. */
export function localStyles(head: ReactNode): ReactNode {
  if (!isValidElement(head)) return head;
  const { children } = (head as ReactElement<{ children?: ReactNode }>).props;
  return Children.map(children, (el) => {
    if (!isValidElement<{ href?: string }>(el) || !el.props.href) return el;
    const href = localUrl(el.props.href);
    return href === el.props.href ? el : cloneElement(el, { href });
  });
}
