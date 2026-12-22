// Text written in the visual editor (Lexical) → the HTML the site renders posts from.
import { convertLexicalToHTML, type HTMLConvertersFunction } from '@payloadcms/richtext-lexical/html';
import type { Attachment } from '../components/bb/engine/media.tsx';
import { MEDIA_ID_BASE } from './mediaMapping.ts';

export type RichText = { root: { children: unknown[] } & Record<string, unknown> };

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const idOf = (value: unknown) => Number(value && typeof value === 'object' ? (value as { id?: unknown }).id : value);

/** An image as WordPress' editor inserts it: at most 1280 px wide, with its size, so the text does not jump. */
function image(a: Attachment, id: number): string {
  const large = a.sizes.large;
  const [file, width, height] = large ? [a.file.replace(/[^/]+$/, large.file), large.width, large.height] : [a.file, a.width, a.height];
  const img = `<img class="alignnone size-large wp-image-${id}" src="/wp-content/uploads/${escapeHtml(file)}" alt="${escapeHtml(a.alt)}" width="${width}" height="${height}" />`;
  return a.excerpt ? `<figure class="wp-caption alignnone">${img}<figcaption class="wp-caption-text">${escapeHtml(a.excerpt)}</figcaption></figure>` : `<p>${img}</p>`;
}

export function richTextToHtml(body: RichText, attachment: (id: number) => Attachment | undefined = () => undefined): string {
  const converters: HTMLConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    // An empty line between paragraphs is spacing on the page already.
    paragraph: ({ node, nodesToHTML, providedStyleTag }) => {
      const inside = nodesToHTML({ nodes: node.children }).join('');
      return inside ? `<p${providedStyleTag}>${inside}</p>` : '';
    },
    listitem: ({ node, nodesToHTML }) => `<li>${nodesToHTML({ nodes: node.children }).join('')}</li>`,
    upload: ({ node }) => {
      const id = MEDIA_ID_BASE + idOf((node as { value?: unknown }).value);
      const a = attachment(id);
      return a ? image(a, id) : ''; // deleted from the library
    },
  });
  return (body.root.children as never[])
    .map((node) => convertLexicalToHTML({ converters, data: { root: { ...body.root, children: [node] } } as never, disableContainer: true }))
    .filter(Boolean)
    .join('\n');
}

/** Whether there is anything to read or see in the text. */
export const isEmptyRichText = (body: unknown): boolean => {
  const has = (n: unknown): boolean => {
    const node = n as { type?: string; text?: string; children?: unknown[] };
    return node.type === 'upload' || !!node.text?.trim() || !!node.children?.some(has);
  };
  return !(body as RichText | null)?.root?.children?.some(has);
};

/** CMS ids of the library images in the text. */
export function mediaIdsOf(body: unknown): number[] {
  const ids: number[] = [];
  const walk = (n: unknown): void => {
    const node = n as { type?: string; value?: unknown; children?: unknown[] };
    if (node.type === 'upload') ids.push(idOf(node.value));
    node.children?.forEach(walk);
  };
  (body as RichText | null)?.root?.children?.forEach(walk);
  return ids.filter((id) => id > 0);
}
