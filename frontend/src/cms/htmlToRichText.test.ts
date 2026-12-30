import { parseFragment, type DefaultTreeAdapterTypes } from 'parse5';
import { describe, expect, it } from 'vitest';
import { wpautop } from '@/components/bb/engine/formatting';
import type { Post, PostEntry } from '@/content/posts/load';
import { readBundled } from '@/content/store';
import { htmlToRichText } from './htmlToRichText';
import { richTextToHtml } from './richText';

type N = DefaultTreeAdapterTypes.ChildNode;
/** What a reader sees: blocks, line breaks, bold and italic text; not classes, attributes and empty wrappers. */
function looks(html: string): string {
  const show = (n: N, bold = false, italic = false): string => {
    if (n.nodeName === '#text') {
      const text = (n as DefaultTreeAdapterTypes.TextNode).value;
      return [...text].map((c) => (/[ \t\r\n]/.test(c) ? ' ' : `${bold ? '*' : ''}${italic ? '_' : ''}${c}`)).join('');
    }
    if (!('tagName' in n)) return '';
    const tag = n.tagName;
    const style = n.attrs.find((a) => a.name === 'style')?.value ?? '';
    const b = tag === 'strong' || tag === 'b' || (bold && !/font-weight:\s*400/.test(style));
    const inside = n.childNodes.map((c) => show(c, b, italic || tag === 'em')).join('');
    if (tag === 'img') return n.attrs.find((a) => a.name === 'alt')!.value;
    if (tag === 'br') return '<br>';
    if (/^(span|strong|b|em|thead|tbody)$/.test(tag)) return inside;
    return `<${tag}>${inside}</${tag}>`;
  };
  return parseFragment(html).childNodes.map((n) => show(n)).join('').replace(/ +/g, ' ').replace(/ ?(<[^>]+>) ?/g, '$1').trim();
}
const moved = (html: string) => wpautop(richTextToHtml(htmlToRichText(html)));

const articles = ['posts', 'cases'].flatMap((dir) => readBundled<PostEntry[]>(`${dir}/manifest.json`).filter((e) => e.fixture).map((e) => readBundled<Post>(`${dir}/${e.lang}/${e.wpId}.json`)));

describe('texts of WordPress in the visual editor', () => {
  it('there are some', () => expect(articles.length).toBeGreaterThan(130));

  it.each(articles.map((p) => [p.url, p] as const))('%s looks the same', (_, p) => {
    // The editor has no paragraphs inside list items and no lists inside quotes, and lines of <div> become
    // lines of one paragraph.
    const plain = (s: string) => s.replace(/(<li>)<p>/g, '$1').replace(/<\/p>(<\/li>)/g, '$1');
    const words = (s: string) => s.replace(/<[^>]+>|\*?•/g, ' ').replace(/ +/g, ' ').trim();
    const [before, after] = [looks(wpautop(p.content)), looks(moved(p.content))];
    if (/<div|<blockquote>(?:(?!<\/blockquote>)[\s\S])*<ul>/.test(p.content)) expect(words(after)).toBe(words(before));
    else expect(after).toBe(plain(before));
  });

  it('keeps nested lists, quotes and tables', () => {
    for (const html of [
      '<ul><li>a<ul><li>b</li><li><strong>c</strong></li></ul></li><li>d</li></ul>',
      '<blockquote><p>a &lt; "b"</p><p>c</p></blockquote>',
      '<div><table><tbody><tr><th>a</th><th>b</th></tr><tr><td>1<br>2</td><td>—</td></tr></tbody></table></div>',
    ]) expect(looks(moved(html))).toBe(looks(wpautop(html)));
  });

  it('refuses what the editor cannot hold', () => expect(() => htmlToRichText('<p><video></video></p>')).toThrow(/video/));
});
