// Text written in the visual editor (Lexical) → the HTML the site renders posts from.
import { convertLexicalToHTML, type HTMLConvertersFunction } from '@payloadcms/richtext-lexical/html';
import type { Attachment } from '../components/bb/engine/media.tsx';
import { ARTICLE_BLOCKS, PARAGRAPH_STYLES, TEXT_STYLES } from './articleBlocks.ts';
import { blockMark, isAddress, publicFileUrl, youtubeId, type BlockData, type ChartRow } from './blockMarks.ts';
import { MEDIA_ID_BASE } from './mediaMapping.ts';
import type { HeadContext } from './postHead.ts';

type Fields = Record<string, unknown> & { blockType?: string };
type BlockNode = { fields?: Fields };
type LinkNode = { fields: { url?: string; linkType?: string; doc?: Reference | null } };
type Reference = { relationTo?: string; value?: unknown };
/** The look given to words in the editor (TEXT_STYLES), kept by Lexical under "$". */
type Styled = { $?: { style?: string; color?: string }; children?: Styled[] };
type TableCell = { children: { children: never[] }[]; headerState?: number; colSpan?: number; rowSpan?: number };

export type RichText = { root: { children: unknown[] } & Record<string, unknown> };

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const idOf = (value: unknown) => Number(value && typeof value === 'object' ? (value as { id?: unknown }).id : value);

const photosOf = (node: BlockNode): number[] => (Array.isArray(node.fields?.photos) ? node.fields.photos.map(idOf) : []);

/** An image as WordPress' editor inserts it: at most 1280 px wide, with its size, so the text does not jump. */
function image(a: Attachment, id: number): string {
  const large = a.sizes.large;
  const [file, width, height] = large ? [a.file.replace(/[^/]+$/, large.file), large.width, large.height] : [a.file, a.width, a.height];
  const img = `<img class="alignnone size-large wp-image-${id}" src="/wp-content/uploads/${escapeHtml(file)}" alt="${escapeHtml(a.alt)}" width="${width}" height="${height}" />`;
  return a.excerpt ? `<figure class="wp-caption alignnone">${img}<figcaption class="wp-caption-text">${escapeHtml(a.excerpt)}</figcaption></figure>` : `<p>${img}</p>`;
}

/** What a block shows, or nothing when what it refers to is gone. */
function blockOf(f: Fields, ctx: TextContext): BlockData | null {
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
  const list = (v: unknown) => (Array.isArray(v) ? (v as Fields[]) : []);
  switch (f.blockType) {
    case 'gallery': {
      const photos = photosOf({ fields: f }).map((id) => MEDIA_ID_BASE + id).filter((id) => ctx.attachment?.(id));
      return photos.length ? { kind: 'gallery', photos } : null;
    }
    case 'related': {
      const article = ctx.article?.(idOf(f.article));
      return article === undefined ? null : { kind: 'related', article };
    }
    case 'documents': {
      const files = list(f.files).flatMap((id) => ctx.document?.(idOf(id)) ?? []);
      return files.length ? { kind: 'documents', files } : null;
    }
    case 'button': {
      const page = f.page as Reference | null | undefined;
      const url = page ? ctx.link?.(String(page.relationTo), idOf(page.value)) : publicFileUrl(str(f.url) ?? '');
      return url && isAddress(url) && str(f.label) ? { kind: 'button', label: str(f.label)!, url, outline: f.look === 'outline' } : null;
    }
    case 'video': {
      const id = youtubeId(f.url);
      return id ? { kind: 'video', id, title: str(f.title) ?? 'YouTube' } : null;
    }
    case 'figures': {
      const items = list(f.items).filter((i) => str(i.value)).map((i) => ({ value: str(i.value)!, caption: str(i.caption) ?? '' }));
      return items.length ? { kind: 'figures', items } : null;
    }
    case 'chart': {
      const rows = list(f.rows).filter((r) => typeof r.value === 'number').map((r): ChartRow => ({
        label: str(r.label) ?? '',
        note: str(r.note),
        value: r.value as number,
        text: str(r.text),
        value2: typeof r.value2 === 'number' ? r.value2 : undefined,
      }));
      if (!rows.length) return null;
      return {
        kind: 'chart',
        type: f.type === 'columns' || f.type === 'line' ? f.type : 'bars',
        title: str(f.title) ?? '',
        subtitle: str(f.subtitle),
        source: str(f.source),
        unit: str(f.unit),
        names: str(f.name1) && str(f.name2) ? [str(f.name1)!, str(f.name2)!] : undefined,
        rows,
      };
    }
    default:
      return null;
  }
}

/** The look of a paragraph: that of any words in it. */
const paragraphStyle = (node: Styled): string | undefined =>
  PARAGRAPH_STYLES.has(node.$?.style ?? '') ? node.$!.style : node.children?.map(paragraphStyle).find(Boolean);

type TextContext = Pick<HeadContext, 'attachment' | 'article' | 'link' | 'document'>;

export function richTextToHtml(body: RichText, ctx: TextContext = {}): string {
  const converters: HTMLConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    // An empty line between paragraphs is spacing on the page already.
    paragraph: ({ node, nodesToHTML, providedStyleTag }) => {
      const inside = nodesToHTML({ nodes: node.children }).join('');
      const style = paragraphStyle(node as Styled);
      return inside ? `<p${style ? ` class="slc-${style}"` : ''}${providedStyleTag}>${inside}</p>` : '';
    },
    // Quotes are left to the site, which makes them typographic.
    text: (args) => {
      const html = (defaultConverters.text as (a: typeof args) => string)(args).replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      const { style, color } = (args.node as Styled).$ ?? {};
      const classes = [style === 'big' && 'slc-big', color && Object.hasOwn(TEXT_STYLES.color, color) && `slc-${color}`].filter(Boolean);
      return classes.length ? `<span class="${classes.join(' ')}">${html}</span>` : html;
    },
    link: (args) => {
      const { fields } = args.node as LinkNode;
      const internal = fields.linkType === 'internal';
      const url = internal ? ctx.link?.(String(fields.doc?.relationTo), idOf(fields.doc?.value)) : publicFileUrl(fields.url ?? '');
      // A link to something not published stays plain text.
      if (internal && !url) return args.nodesToHTML({ nodes: args.node.children }).join('');
      return (defaultConverters.link as (a: typeof args) => string)({ ...args, node: { ...args.node, fields: { ...fields, linkType: 'custom', url } } } as typeof args);
    },
    listitem: ({ node, nodesToHTML }) => `<li>${nodesToHTML({ nodes: node.children }).join('')}</li>`,
    list: ({ node, nodesToHTML }) => {
      const tag = node.tag === 'ol' ? 'ol' : 'ul';
      // The editor keeps a nested list in an item of its own; on the site it belongs to the item before.
      const items = nodesToHTML({ nodes: node.children }).join('').replace(/<\/li><li>(?=<[uo]l>)/g, '');
      return `<${tag}>${items}</${tag}>`;
    },
    table: ({ node, nodesToHTML }) => `<div class="slc-table"><table>${nodesToHTML({ nodes: node.children }).join('')}</table></div>`,
    tablerow: ({ node, nodesToHTML }) => `<tr>${nodesToHTML({ nodes: node.children }).join('')}</tr>`,
    tablecell: ({ node, nodesToHTML }) => {
      const cell = node as unknown as TableCell;
      const tag = cell.headerState ? 'th' : 'td';
      const span = (name: string, n?: number) => (typeof n === 'number' && n > 1 ? ` ${name}="${n}"` : '');
      const text = cell.children.map((c) => (c.children ? nodesToHTML({ nodes: c.children }).join('') : '')).join('<br />');
      // Lexical: 1 = heading of a column, 2 = of a row, 3 = both.
      const scope = cell.headerState ? ` scope="${cell.headerState & 1 ? 'col' : 'row'}"` : '';
      return `<${tag}${scope}${span('colspan', cell.colSpan)}${span('rowspan', cell.rowSpan)}>${text}</${tag}>`;
    },
    upload: ({ node }) => {
      const id = MEDIA_ID_BASE + idOf((node as { value?: unknown }).value);
      const a = ctx.attachment?.(id);
      return a ? image(a, id) : ''; // deleted from the library
    },
    blocks: Object.fromEntries(ARTICLE_BLOCKS.map(({ slug }) => [slug, ({ node }: { node: BlockNode }) => {
      const data = blockOf({ ...node.fields, blockType: slug }, ctx);
      return data ? blockMark(data) : '';
    }])),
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
    return node.type === 'upload' || node.type === 'block' || !!node.text?.trim() || !!node.children?.some(has);
  };
  return !(body as RichText | null)?.root?.children?.some(has);
};

/** CMS ids of the library images in the text. */
export function mediaIdsOf(body: unknown): number[] {
  const ids: number[] = [];
  const walk = (n: unknown): void => {
    const node = n as { type?: string; value?: unknown; children?: unknown[] } & BlockNode;
    if (node.type === 'upload') ids.push(idOf(node.value));
    if (node.type === 'block') ids.push(...photosOf(node));
    node.children?.forEach(walk);
  };
  (body as RichText | null)?.root?.children?.forEach(walk);
  return ids.filter((id) => id > 0);
}
