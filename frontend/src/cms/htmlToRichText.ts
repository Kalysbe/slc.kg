// The HTML WordPress kept for news and projects → text of the visual editor (Lexical), so that it looks the
// same on the site. Used by scripts/cms/news.ts only: parse5 is not in the built site.
import { parseFragment, type DefaultTreeAdapterTypes } from 'parse5';
import { wpautop } from '../components/bb/engine/formatting.ts';
import type { RichText } from './richText.ts';

type Html = DefaultTreeAdapterTypes.ChildNode;
type Element = DefaultTreeAdapterTypes.Element;
type Node = { type: string; children?: Node[] } & Record<string, unknown>;

const BOLD = 1;
const ITALIC = 2;
const STRIKE = 4;
const UNDERLINE = 8;
const MARKS: Record<string, number> = { strong: BOLD, b: BOLD, em: ITALIC, i: ITALIC, u: UNDERLINE, s: STRIKE, del: STRIKE };
const BLOCKS = /^(p|div|h[1-6]|ul|ol|li|blockquote|table|thead|tbody|tfoot|tr|td|th|hr|figure)$/;

const isElement = (n: Html): n is Element => 'tagName' in n;
const attr = (n: Element, name: string) => n.attrs.find((a) => a.name === name)?.value;
const block = (type: string, children: Node[], rest: object = {}): Node => ({ type, version: 1, direction: null, format: '', indent: 0, ...rest, children });
const paragraph = (children: Node[], rest: object = {}) => block('paragraph', children, { textFormat: 0, textStyle: '', ...rest });
const br = (): Node => ({ type: 'linebreak', version: 1 });

/** Text, line breaks and links of inline elements. */
function inline(nodes: Html[], format = 0): Node[] {
  return nodes.flatMap((n): Node[] => {
    if (n.nodeName === '#text') return [{ type: 'text', version: 1, mode: 'normal', style: '', detail: 0, format, text: (n as DefaultTreeAdapterTypes.TextNode).value.replace(/[ \t\r\n]+/g, ' ') }];
    if (!isElement(n)) return [];
    if (n.tagName === 'br') return [br()];
    // Facebook's pictures of emoji, loaded from its server: the emoji itself.
    if (n.tagName === 'img' && /\/emoji\.php\//.test(attr(n, 'src') ?? '')) return inline([{ nodeName: '#text', value: attr(n, 'alt') } as Html], format);
    if (n.tagName === 'a') {
      return [block('link', inline(n.childNodes, format), { version: 3, fields: { linkType: 'custom', url: attr(n, 'href') ?? '', newTab: attr(n, 'target') === '_blank' } })];
    }
    if (n.tagName in MARKS) return inline(n.childNodes, format | MARKS[n.tagName]);
    // WordPress' "font-weight: 400" is the usual weight of the text; inside bold text it is not bold.
    if (n.tagName === 'span') return inline(n.childNodes, /font-weight:\s*400/.test(attr(n, 'style') ?? '') ? format & ~BOLD : format);
    throw new Error(`<${n.tagName}> inside text is not supported`);
  });
}

/** As a browser shows it: no spaces at the edges of lines, neighbours of one format together. */
function tidy(nodes: Node[]): Node[] {
  const out: Node[] = [];
  for (const n of nodes) {
    const last = out.at(-1);
    if (n.type === 'text') {
      let text = n.text as string;
      if (!last || last.type === 'linebreak' || (last.type === 'text' && (last.text as string).endsWith(' '))) text = text.replace(/^ /, '');
      if (!text) continue;
      if (last?.type === 'text' && last.format === n.format) last.text = (last.text as string) + text;
      else out.push({ ...n, text });
    } else {
      if (n.type === 'linebreak') trimEnd(out);
      out.push(n.type === 'link' ? { ...n, children: tidy(n.children!) } : n);
    }
  }
  trimEnd(out);
  while (out.at(-1)?.type === 'linebreak') out.pop();
  return out;
}

function trimEnd(nodes: Node[]) {
  const last = nodes.at(-1);
  if (last?.type !== 'text') return;
  last.text = (last.text as string).replace(/ $/, '');
  if (!last.text) {
    nodes.pop();
    trimEnd(nodes);
  }
}

const hasBlocks = (n: Element) => n.childNodes.some((c) => isElement(c) && BLOCKS.test(c.tagName));

/** Lines of an element that holds only text in the editor: its paragraphs, a blank line apart. */
function lines(n: Element): Node[] {
  const paragraphs: Node[][] = [];
  let run: Html[] = [];
  const flush = () => {
    const text = tidy(inline(run));
    if (text.length) paragraphs.push(text);
    run = [];
  };
  for (const c of n.childNodes) {
    if (isElement(c) && /^(p|div)$/.test(c.tagName)) {
      flush();
      const text = hasBlocks(c) ? lines(c) : tidy(inline(c.childNodes));
      if (text.length) paragraphs.push(text);
    } else if (isElement(c) && /^(ul|ol)$/.test(c.tagName)) {
      // One article is a quote as a whole; a quote holds no lists in the editor.
      flush();
      const items = c.childNodes.filter(isElement).map((li) => tidy([...inline([{ nodeName: '#text', value: '• ' } as Html]), ...inline(li.childNodes)]));
      paragraphs.push(items.flatMap((item, i) => (i ? [br(), ...item] : item)));
    } else run.push(c);
  }
  flush();
  return paragraphs.flatMap((p, i) => (i ? [br(), br(), ...p] : p));
}

function list(n: Element, indent = 0): Node {
  const tag = n.tagName as 'ul' | 'ol';
  const items: Node[] = [];
  const item = (children: Node[], at: number) => items.push(block('listitem', children, { value: items.length + 1, indent: at }));
  for (const li of n.childNodes.filter(isElement)) {
    if (li.tagName !== 'li') throw new Error(`<${li.tagName}> in a list is not supported`);
    const nested = li.childNodes.filter((c) => isElement(c) && /^(ul|ol)$/.test(c.tagName)) as Element[];
    const text = lines({ ...li, childNodes: li.childNodes.filter((c) => !nested.includes(c as Element)) });
    if (text.length || !nested.length) item(text, indent);
    // The editor keeps a nested list in an item of its own, after the text it belongs to.
    for (const inner of nested) item([list(inner, indent + 1)], indent);
  }
  return block('list', items, { listType: tag === 'ol' ? 'number' : 'bullet', start: 1, tag });
}

function table(n: Element): Node {
  const rows: Node[] = [];
  const walk = (e: Element) => {
    for (const c of e.childNodes.filter(isElement)) {
      if (c.tagName !== 'tr') walk(c);
      else {
        const cells = c.childNodes.filter(isElement);
        rows.push(block('tablerow', cells.map((cell, i) => block('tablecell', [paragraph(lines(cell))], {
          backgroundColor: null, colSpan: Number(attr(cell, 'colspan') ?? 1), rowSpan: Number(attr(cell, 'rowspan') ?? 1),
          headerState: cell.tagName !== 'th' ? 0 : i > 0 || cells.every((x) => x.tagName === 'th') ? 1 : 2,
        }))));
      }
    }
  };
  walk(n);
  return block('table', rows);
}

function blocks(nodes: Html[]): Node[] {
  const out: Node[] = [];
  let run: Html[] = [];
  let tight: Node[] | null = null; // the paragraph the last <div> went to
  const flush = () => {
    const text = tidy(inline(run));
    if (text.length) out.push(paragraph(text));
    run = [];
  };
  for (const n of nodes) {
    if (!isElement(n) || !BLOCKS.test(n.tagName)) {
      run.push(n);
      continue;
    }
    flush();
    if (n.tagName === 'div' && !hasBlocks(n)) {
      // Lines of a <div> stand close together, unlike paragraphs.
      const text = tidy(inline(n.childNodes));
      if (!text.length) continue;
      if (tight) tight.push(br(), ...text);
      else out.push(paragraph((tight = text)));
      continue;
    }
    if (n.tagName === 'div') {
      const inside = blocks(n.childNodes);
      const onlyLines = n.childNodes.filter(isElement).every((c) => c.tagName === 'div');
      if (tight && onlyLines && inside.length === 1) tight.push(br(), ...inside[0].children!);
      else {
        out.push(...inside);
        tight = onlyLines && inside.length === 1 ? inside[0].children! : null;
      }
      continue;
    }
    tight = null;
    if (n.tagName === 'p') {
      const text = tidy(inline(n.childNodes));
      const align = /text-align:\s*(center|right|justify)/.exec(attr(n, 'style') ?? '')?.[1];
      if (text.length) out.push(paragraph(text, align ? { format: align } : {}));
    } else if (/^h[1-6]$/.test(n.tagName)) out.push(block('heading', tidy(inline(n.childNodes)), { tag: n.tagName }));
    else if (n.tagName === 'blockquote') out.push(block('quote', lines(n)));
    else if (n.tagName === 'ul' || n.tagName === 'ol') out.push(list(n));
    else if (n.tagName === 'table') out.push(table(n));
    else if (n.tagName === 'hr') out.push({ type: 'horizontalrule', version: 1 });
    else throw new Error(`<${n.tagName}> is not supported`);
  }
  flush();
  return out;
}

export function htmlToRichText(html: string): RichText {
  return { root: block('root', blocks(parseFragment(wpautop(html)).childNodes)) as unknown as RichText['root'] };
}
