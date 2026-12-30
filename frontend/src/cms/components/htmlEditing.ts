/**
 * HTML of a page text ⇄ the editable element of HtmlField.tsx.
 *
 * The visual editor works on the text's own markup: the classes and containers of the theme stay where
 * they are, and what the browser adds while typing or pasting is removed again. The server checks the
 * result once more (validatePageHtml in pagesMapping.ts), with the same idea of what is layout.
 */

/** Containers of the page's layout: may be neither added, removed nor moved. As in pagesMapping.ts. */
const LAYOUT = 'div,section,article,aside,main,nav,header,footer,table,thead,tbody,tfoot,tr,td,th,colgroup,col';
const BLOCK = `${LAYOUT},p,ul,ol,blockquote,h1,h2,h3,h4,h5,h6,pre,figure`;
const LAYOUT_ATTR = /^(?:id|class|style|data-.+|width|height|colspan|rowspan)$/i;
const ACTIVE = 'script,style,iframe,object,embed,form,link,meta,base,template,noscript,svg,math';

const parse = (html: string) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
const tagOf = (el: Element) => el.tagName.toLowerCase();
const attrsOf = (el: Element) => [...el.attributes].filter((a) => LAYOUT_ATTR.test(a.name));
const signature = (el: Element) => JSON.stringify([tagOf(el), attrsOf(el).map((a) => [a.name, a.value]).sort()]);

/** Whether a value has markup at all; the others are edited as plain text. */
export const hasMarkup = (value: string) => /<[a-z!/]|&(?:[a-z]+|#\w+);/i.test(value);

/** Whether the text consists of blocks (Enter starts a paragraph) or is a single line of prose (Enter breaks it). */
export const hasBlocks = (root: ParentNode) => root.querySelector(BLOCK) !== null;

/** Only markup that does nothing by itself may be shown: assigning innerHTML would already run an onerror. */
export function isPassive(html: string): boolean {
  const body = parse(html);
  if (body.querySelector(ACTIVE) || /<!--/.test(html)) return false;
  return [...body.querySelectorAll('*')].every((el) => [...el.attributes].every((a) => !/^on/i.test(a.name) && !/^\s*(?:javascript|data|vbscript):/i.test(a.value.replace(/[\u0000-\u0020]/g, ''))));
}

const layoutOf = (root: ParentNode) => [...root.querySelectorAll(LAYOUT)].map(signature).join();

/** Whether the containers are all still there, in their order. */
export const layoutIntact = (root: ParentNode, original: string) => layoutOf(root) === layoutOf(parse(original));

const unwrap = (el: Element) => el.replaceWith(...el.childNodes);

/** Non-breaking spaces the browser put between two words; those of the original text are kept. */
function plainSpaces(root: Node, original: Node) {
  const before = original.textContent ?? '';
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      const text = n.nodeValue ?? '';
      const next = text.replace(/(?<=(\S{1,12}))\u00a0(?=(\S{1,12}))/g, (space, a: string, b: string) => (before.includes(a + space + b) ? space : ' '));
      if (next !== text) n.nodeValue = next;
    } else n.childNodes.forEach(walk);
  };
  walk(root);
}

/** The HTML to save. `original` is the page's own version of the text: its classes and styles are allowed, new ones are not. */
export function editedHtml(root: Element, original: string): string {
  const out = root.cloneNode(true) as Element;
  const was = parse(original);
  const known = new Set([...was.querySelectorAll('*')].map(signature));
  const ids = new Set<string>();
  for (const el of [...out.querySelectorAll('*')]) {
    if (el.id && ids.has(el.id)) el.removeAttribute('id'); // a paragraph split in two
    if (el.id) ids.add(el.id);
    if (!known.has(signature(el))) for (const a of attrsOf(el)) el.removeAttribute(a.name);
    if ((el.matches('span,font') && !el.attributes.length) || (el.matches('b,strong,i,em,u,a') && !el.childNodes.length && !el.attributes.length)) unwrap(el);
  }
  plainSpaces(out, was);
  // An empty paragraph the way WordPress keeps it; a <br> the browser needs at the end of a line is none.
  for (const p of out.querySelectorAll('p')) if (p.innerHTML === '<br>') p.innerHTML = '&nbsp;';
  if (!hasBlocks(out) && !/<br\s*\/?>\s*$/i.test(original) && out.lastChild && (out.lastChild as Element).tagName === 'BR') out.lastChild.remove();
  return out.innerHTML.replace(/<br>/g, '<br />');
}

export const LINK = /^(?:https?:\/\/[^\s"<>]+|\/(?!\/)[^\s"<>]*|#[^\s"<>]*|(?:mailto|tel):[^"<>]+)$/i;

const KEEP = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a']);
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Pasted text without the formatting of Word or another site: paragraphs, lists, bold, italic, underline and links. */
export function pastedHtml(html: string, text: string, blocks: boolean): string {
  const plain = (s: string) => {
    const lines = (t: string) => escapeHtml(t).replace(/\n/g, '<br>');
    const paragraphs = s.replace(/\r\n?/g, '\n').trim().split(/\n{2,}/);
    if (!blocks) return paragraphs.map(lines).join('<br>');
    return paragraphs.length > 1 ? paragraphs.map((p) => `<p>${lines(p)}</p>`).join('') : lines(paragraphs[0]);
  };
  if (!html) return plain(text);
  const body = parse(html);
  body.querySelectorAll(`${ACTIVE},title,head`).forEach((el) => el.remove());
  // Blocks of another page become paragraphs, inner ones first; containers around them disappear.
  for (const el of [...body.querySelectorAll('*')].reverse()) {
    let tag = tagOf(el);
    if (!KEEP.has(tag) && el.matches('h1,h2,h3,h4,h5,h6,div,blockquote,pre,tr') && !el.querySelector('p,ul,ol')) {
      const p = body.ownerDocument.createElement('p');
      p.append(...el.childNodes);
      if (/^h\d$/.test(tag)) p.innerHTML = `<strong>${p.innerHTML}</strong>`;
      el.replaceWith(p);
      continue;
    }
    if (tag === 'a' && !LINK.test(el.getAttribute('href') ?? '')) tag = '';
    // Google Docs wraps everything it copies in <b style="font-weight:normal">.
    if (tag === 'b' && /font-weight:\s*(?:normal|400)/i.test(el.getAttribute('style') ?? '')) tag = '';
    if (!KEEP.has(tag)) {
      if (tag === 'td' || tag === 'th') el.append(' ');
      unwrap(el);
      continue;
    }
    for (const a of [...el.attributes]) if (!(tag === 'a' && a.name === 'href')) el.removeAttribute(a.name);
  }
  body.querySelectorAll('li > p').forEach(unwrap);
  body.querySelectorAll('p').forEach((p) => !p.textContent?.trim() && p.remove());
  if (!body.textContent?.trim()) return plain(text);
  if (!blocks) {
    const items = [...body.querySelectorAll('p,li')];
    items.slice(0, -1).forEach((el) => el.append(body.ownerDocument.createElement('br')));
    [...body.querySelectorAll('p,li,ul,ol')].reverse().forEach(unwrap);
  } else if (body.children.length === 1 && body.firstElementChild!.matches('p')) unwrap(body.firstElementChild!);
  return body.innerHTML.replace(/\s*\n\s*/g, ' ').trim();
}
