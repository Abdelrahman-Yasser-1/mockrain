import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeAdapter } from '../test/fakeEditor';
import { BodyText } from './BodyText';
import { loadCodeAdapter } from './codeEditorAdapter';
import { ResponsePanel, type ResponsePanelProps } from './ResponsePanel';

vi.mock('./codeEditorAdapter', () => ({ loadCodeAdapter: vi.fn() }));
beforeEach(() => { vi.mocked(loadCodeAdapter).mockClear().mockResolvedValue(fakeAdapter); });

const words = { title: 'Last response', empty: 'Send a request to inspect the result.', busy: 'Sending', cancel: 'Cancel' };
const views: ResponsePanelProps['views'] = { id: 'r', label: 'Response', active: 'body', tabs: [{ id: 'body', title: 'Body' }], onActivate: () => undefined, words: { more: 'More', unsaved: '' }, children: () => <p>the body</p> };

describe('T17.W3b: the last response', () => {
  it('says what to do before the first call', () => {
    render(<ResponsePanel words={words} />);
    expect(screen.getByRole('region', { name: 'Last response' })).toHaveTextContent('Send a request to inspect the result.');
    expect(screen.queryByRole('tab')).toBeNull();
  });
  it('has the status, the facts, where it came from and its views', () => {
    render(<ResponsePanel words={words} status={{ text: '200 OK', tone: 'ok' }} facts={['8 ms', '230 B']} source="Try it · Normal" actions={<button type="button">Open in Traffic</button>} views={views} />);
    const panel = screen.getByRole('region', { name: 'Last response' });
    for (const text of ['200 OK', '8 ms', '230 B', 'Try it · Normal', 'the body']) expect(panel).toHaveTextContent(text);
    expect(screen.getByRole('button', { name: 'Open in Traffic' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('200 OK, 8 ms, 230 B');
  });
  it('can be cancelled while it waits, with the response before it still there', async () => {
    const cancel = vi.fn();
    render(<ResponsePanel words={words} busy onCancel={cancel} status={{ text: '200 OK', tone: 'ok' }} views={views} />);
    expect(screen.getByRole('status')).toHaveTextContent('Sending');
    expect(screen.getByText('the body')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancel).toHaveBeenCalledOnce();
  });
  it('says what happened to a call that failed, and what to do, in the same place', () => {
    render(<ResponsePanel words={words} failure={{ title: 'The backend is stopped', text: 'Start it and send again.', action: <button type="button">Start</button> }} />);
    const panel = screen.getByRole('region', { name: 'Last response' });
    expect(screen.getByRole('status')).toHaveTextContent('The backend is stopped. Start it and send again.');
    expect(panel).toContainElement(screen.getByRole('button', { name: 'Start' }));
    expect(panel).not.toHaveTextContent('Send a request to inspect the result.');
  });
});

describe('T17.W3b: the text of a body', () => {
  const cut = (shown: string, all: string) => `First ${shown} of ${all}`;
  it('opens JSON in the editor, which colours and folds it', async () => {
    render(<BodyText label="Body" text='{"a":1}' language="json" cut={cut} />);
    await waitFor(() => { expect(loadCodeAdapter).toHaveBeenCalledWith('json'); });
    expect(screen.getByRole('textbox', { name: 'Body' })).toHaveAttribute('readonly');
  });
  it('shows other text as it is, and only the start of a large body', () => {
    const view = render(<BodyText label="Body" text="<b>hi</b>" language="plaintext" cut={cut} />);
    expect(screen.getByRole('region', { name: 'Body' })).toHaveTextContent('<b>hi</b>');
    view.rerender(<BodyText label="Body" text={'x'.repeat(1_200_000)} language="json" cut={cut} />);
    expect(loadCodeAdapter).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Body' }).textContent).toHaveLength(100_000);
    expect(screen.getByText('First 100000 of 1200000')).toBeVisible();
  });
});
