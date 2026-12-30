// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import type { BbPageFull } from '@/content/pages/load';
import type { PageEntry } from '@/content/pages/served';
import { readBundled } from '@/content/store';
import { wpautop } from '@/components/bb/engine/formatting';
import { pageTexts, validatePageHtml } from '../pagesMapping';
import { editedHtml, hasBlocks, hasMarkup, isPassive, layoutIntact, LINK, pastedHtml } from './htmlEditing';

const box = (html: string) => {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el;
};
/** What is saved when `html` is what the browser made of `original`. */
const save = (html: string, original: string) => editedHtml(box(html), original);

const texts = readBundled<PageEntry[]>('pages/manifest.json').flatMap((e) => {
  const page = readBundled<BbPageFull>(`pages/${e.lang}/${e.name}.json`);
  const rows = pageTexts(page).filter((r) => r.kind !== 'link' && r.kind !== 'image' && hasMarkup(r.value));
  return [...rows.map((r) => ({ at: `${e.lang}/${e.name} ${r.path}`, html: r.value, autop: !r.path.includes('.atts.') })), ...(page.text ? [{ at: `${e.lang}/${e.name}`, html: page.text, autop: true }] : [])];
});

describe('every text of the site with markup', () => {
  it('there are some', () => expect(texts.length).toBeGreaterThan(200));
  it.each(texts)('$at can be edited visually and saved', ({ html }) => {
    expect(isPassive(html)).toBe(true);
    const el = box(html);
    const before = el.textContent;
    const classes = [...el.querySelectorAll('[class],[style]')].length;
    // A word typed at the end of the first piece of text.
    const walker = document.createTreeWalker(el, 4);
    let n = walker.nextNode();
    while (n && !n.nodeValue?.trim()) n = walker.nextNode();
    if (n) n.nodeValue += ' добавлено';
    const saved = editedHtml(el, html);
    expect(layoutIntact(el, html)).toBe(true);
    expect(validatePageHtml(saved, html)).toBe(true);
    const back = box(saved);
    expect([...back.querySelectorAll('[class],[style]')].length).toBe(classes);
    if (n) expect(back.textContent!.replace(/\s/g, '')).toBe(el.textContent!.replace(/\s/g, ''));
    else expect(back.textContent).toBe(before);
  });
});

describe('text blocks, whose line breaks the site turns into paragraphs', () => {
  const looks = (html: string) => box(html).innerHTML.replace(/>\s+</g, '><').trim();
  // One block is a lone <br />: nothing to see on the page either way.
  it.each(texts.filter((t) => t.autop && box(t.html).textContent!.trim()))('$at looks on the site as it did, once saved from the editor', ({ html }) => {
    const saved = editedHtml(box(wpautop(html)), html);
    expect(validatePageHtml(saved, html)).toBe(true);
    expect(looks(wpautop(saved))).toBe(looks(wpautop(html)));
  });
});

describe('what the browser adds', () => {
  it('new styles and bare spans go, the old ones stay', () => {
    const original = '<p>One <span style="color: red">red</span></p><p>Two</p>';
    expect(save('<p>One <span style="color: red">red</span><span style="font-size: 14px;">Two</span></p>', original)).toBe('<p>One <span style="color: red">red</span>Two</p>');
  });
  it('a split paragraph keeps its class, not its id', () => {
    expect(save('<p class="a" id="x">One</p><p class="a" id="x">Two</p>', '<p class="a" id="x">OneTwo</p>')).toBe('<p class="a" id="x">One</p><p>Two</p>');
    expect(save('<p class="a">One</p><p class="a">Two</p>', '<p class="a">OneTwo</p>')).toBe('<p class="a">One</p><p class="a">Two</p>');
  });
  it('line breaks and empty paragraphs are written as WordPress does', () => {
    expect(save('<p>One<br>two</p><p><br></p>', '<p>One</p>')).toBe('<p>One<br />two</p><p>&nbsp;</p>');
    expect(save('<b>One</b> two<br>', '<b>One</b>')).toBe('<b>One</b> two');
  });
  it('non-breaking spaces only where the text had them', () => {
    expect(save('<p>5&nbsp;лет и&nbsp;более</p>', '<p>5&nbsp;лет</p>')).toBe('<p>5&nbsp;лет и более</p>');
  });
});

describe('layout', () => {
  const original = '<div class="card"><p>One</p></div>';
  it('containers can be neither lost nor added', () => {
    expect(layoutIntact(box('<div class="card"><p>New</p><p>Two</p></div>'), original)).toBe(true);
    for (const html of ['<p>One</p>', '', original + original, '<div><p>One</p></div>']) expect(layoutIntact(box(html), original)).toBe(false);
  });
  it('knows blocks from a line of prose', () => {
    expect(hasBlocks(box('<b>Лизинг</b> для страны'))).toBe(false);
    expect(hasBlocks(box(original))).toBe(true);
  });
});

it.each(['<img src="x" onerror="alert(1)">', '<script>1</script>', '<iframe src="/"></iframe>', '<a href="java\nscript:alert(1)">x</a>', '<svg></svg>', '<!-- x -->'])('is not shown visually: %s', (html) => {
  expect(isPassive(html)).toBe(false);
});

describe('pasting', () => {
  it('keeps paragraphs, bold and links of a Word document, drops the rest', () => {
    const word = '<html><head><style>p{color:red}</style></head><body><p class="MsoNormal" style="margin:0"><span lang="RU">Срок <b>5 лет</b></span></p><h2>Ставка</h2><p><a href="https://slc.kg/" onclick="x()">сайт</a> <a href="javascript:x()">нет</a></p><script>x()</script></body></html>';
    expect(pastedHtml(word, '', true)).toBe('<p>Срок <b>5 лет</b></p><p><strong>Ставка</strong></p><p><a href="https://slc.kg/">сайт</a> нет</p>');
  });
  it('becomes one line with breaks where paragraphs do not belong', () => {
    expect(pastedHtml('<p>One</p><p>Two</p>', '', false)).toBe('One<br>Two');
    expect(pastedHtml('', 'a < b\n\nc', false)).toBe('a &lt; b<br>c');
  });
  it('one paragraph is inserted into the text at the cursor', () => expect(pastedHtml('<p>слово</p>', '', true)).toBe('слово'));
  it('plain text', () => expect(pastedHtml('', 'One\ntwo\n\nThree', true)).toBe('<p>One<br>two</p><p>Three</p>'));
});

it('link addresses', () => {
  for (const ok of ['https://slc.kg/', '/ru/faq/', '#top', 'mailto:info@slc.kg', 'tel:0312 43-01-12']) expect(LINK.test(ok), ok).toBe(true);
  for (const bad of ['javascript:x', '//evil.test', 'slc.kg', '']) expect(LINK.test(bad), bad).toBe(false);
});
