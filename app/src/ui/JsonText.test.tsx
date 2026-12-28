import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { jsonParts, jsonRange, JsonText } from './JsonText';

const coloured = (container: Element) => [...container.querySelectorAll('span')].map((item) => [item.className.replace('md-json-', ''), item.textContent]);

describe('JsonText', () => {
  it('colours names, texts and numbers, and changes nothing in the text', () => {
    const text = '{\n  "id": 1,\n  "name": "Desk \\"XL\\" 20",\n  "sale": false,\n  "price": -9.5e2\n}';
    const { container } = render(<JsonText text={text} />);
    expect(container).toHaveTextContent(text, { normalizeWhitespace: false });
    expect(coloured(container)).toEqual([
      ['key', '"id"'], ['number', '1'], ['key', '"name"'], ['string', '"Desk \\"XL\\" 20"'], ['key', '"sale"'], ['number', 'false'], ['key', '"price"'], ['number', '-9.5e2'],
    ]);
  });
  it('leaves a text that is not JSON as it is', () => {
    const { container } = render(<JsonText text="Order 66 is true" />);
    expect(container.innerHTML).toBe('Order 66 is true');
  });
  it('leaves a very long text plain', () => {
    expect(jsonParts(`[${'1,'.repeat(30_000)}1]`)).toEqual([]);
  });
  it('keeps the colour of a part that a search match cuts', () => {
    const text = '{"title": "Desk lamp"}';
    const parts = jsonParts(text);
    const at = text.indexOf('lamp');
    const { container } = render(<>{jsonRange(text, parts, 0, at)}<mark>{jsonRange(text, parts, at, at + 4)}</mark>{jsonRange(text, parts, at + 4, text.length)}</>);
    expect(container).toHaveTextContent(text);
    expect(container.querySelector('mark')?.innerHTML).toBe('<span class="md-json-string">lamp</span>');
  });
});
