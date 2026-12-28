import fs from 'node:fs';
import { createElement, type ReactElement } from 'react';
import { parseFragment, serialize, type DefaultTreeAdapterMap } from 'parse5';
import { describe, expect, it } from 'vitest';
import { boldBuilderNormalization, normalizeHtml, normalizedHtml, withoutFileField } from '@/test/html';
import { applicationForms } from '@/content/applicationForms';
import { contactForm7, shortcodeBlock } from './plugins';

type Node = DefaultTreeAdapterMap['node'];
const cases = [
  ['1521', 'ru', 'submit-a-request'], ['4480', 'ky', 'тапшыруу'], ['4481', 'en', 'apply-now'],
] as const;

describe('application form markup', () => {
  it.each(cases)('%s matches its WordPress form block without the file field and the list of documents', (id, lang, slug) => {
    const source = fs.readFileSync(`src/test/fixtures/pages/${lang}/${slug}.html`, 'utf8');
    const find = (node: Node): Node | undefined => {
      if ('attrs' in node && node.attrs.some((a) => a.name === 'class' && a.value === 'bt_bb_contact_form_7')) return node;
      if ('childNodes' in node) for (const child of node.childNodes) { const result = find(child); if (result) return result; }
    };
    const block = find(parseFragment(source));
    if (!block) throw new Error('Missing snapshot form block');
    const fragment = parseFragment(''); fragment.childNodes.push(block as DefaultTreeAdapterMap['element']);
    const actual = contactForm7({ tag: 'bt_bb_contact_form_7', atts: { contact_form_id: id, bb_version: '5.4.2' }, children: [] }, {} as never);
    expect(normalizedHtml(actual as ReactElement, boldBuilderNormalization)).toBe(normalizeHtml(withoutFileField(serialize(fragment)), boldBuilderNormalization));
    expect(applicationForms[id]).not.toMatch(/<script|\son\w+=|type="file"|multilinefile|docs-section/i);
  });
  it('renders the contact-form-7 shortcode inside bt_bb_shortcode', () => {
    const rendered = shortcodeBlock({ tag: 'bt_bb_shortcode', atts: { shortcode_content: '[contact-form-7 id="1521"]' }, children: [] }, { lang: 'ru' } as never);
    expect(normalizedHtml(createElement('main', {}, rendered), boldBuilderNormalization)).toBe(
      normalizeHtml(`<main><div class="bt_bb_shortcode">${applicationForms['1521']}</div></main>`, boldBuilderNormalization),
    );
  });
  it('rejects unknown form IDs', () => {
    expect(() => contactForm7({ tag: 'bt_bb_contact_form_7', atts: { contact_form_id: '99' }, children: [] }, {} as never)).toThrow('not supported');
    expect(() => contactForm7({ tag: 'bt_bb_contact_form_7', atts: { contact_form_id: 'constructor' }, children: [] }, {} as never)).toThrow('not supported');
  });
});
