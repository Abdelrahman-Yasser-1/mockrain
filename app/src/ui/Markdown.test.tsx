import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Markdown } from './Markdown';

describe('Markdown preview', () => {
  it('renders headings, lists, quotes, code and inline styles as elements made from text', () => {
    render(<Markdown label="Preview" source={'# Title\n\nSome *soft* and **hard** `code`.\n\n- one\n- two\n\n1. first\n2. second\n\n> quoted\n\n```\nlet x = 1 < 2;\n```'} />);
    const view = screen.getByRole('region', { name: 'Preview' });
    expect(view.querySelector('.md-h1')?.textContent).toBe('Title');
    expect(view.querySelector('em')?.textContent).toBe('soft');
    expect(view.querySelector('strong')?.textContent).toBe('hard');
    expect(view.querySelector('p code')?.textContent).toBe('code');
    expect([...view.querySelectorAll('ul li')].map((item) => item.textContent)).toEqual(['one', 'two']);
    expect([...view.querySelectorAll('ol li')].map((item) => item.textContent)).toEqual(['first', 'second']);
    expect(view.querySelector('blockquote')?.textContent).toBe('quoted');
    expect(view.querySelector('pre code')?.textContent).toBe('let x = 1 < 2;');
  });

  it.each([
    ['<script>alert(1)</script>', 'script'],
    ['<img src=x onerror=alert(1)>', 'img'],
    ['<iframe src="https://evil.example"></iframe>', 'iframe'],
    ['<b onclick="x()">bold?</b>', 'b'],
    ['[x](https://evil.example)', 'a'],
    ['![x](https://evil.example/p.png)', 'img'],
  ])('never turns %s into a %s element', (source, tag) => {
    render(<Markdown label="Preview" source={source} />);
    const view = screen.getByRole('region', { name: 'Preview' });
    expect(view.querySelector(tag)).toBeNull();
    expect(view.querySelector('[onerror], [onclick], [href], [src]')).toBeNull();
    expect(view.textContent).not.toBe('');
  });

  it('handles empty and odd input without throwing', () => {
    render(<Markdown label="Preview" source={'**\n*\n`\n[](\n```\nunclosed'} />);
    expect(screen.getByRole('region', { name: 'Preview' })).toBeInTheDocument();
  });

  it('W8-AC-1: a list that goes on after a code block or a bullet list keeps its numbers', () => {
    render(<Markdown label="Preview" source={'1. one\n2. two\n\n```\ncode\n```\n\n3. three\n4. four\n\n- a bullet\n\n5. five'} />);
    const lists = [...screen.getByRole('region', { name: 'Preview' }).querySelectorAll('ol')];
    expect(lists.map((list) => [list.start, list.children.length])).toEqual([[1, 2], [3, 2], [5, 1]]);
  });

  it('W8-AC-1: whoever shows the text can draw its links, and says which ones', () => {
    const link = vi.fn((text: string, target: string) => (target.startsWith('./') ? <button type="button">{text}</button> : null));
    render(<Markdown label="Preview" source={'See [Connect](./connect.md) and [x](https://evil.example).'} link={link} />);
    expect(screen.getByRole('button', { name: 'Connect' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Preview' })).toHaveTextContent('See Connect and x (https://evil.example).');
  });
});
