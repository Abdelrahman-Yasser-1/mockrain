import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSendCommand, SendCommandContext, useCanSend, useSendCommand } from './sendCommand';

function Page({ send }: { send: (() => void) | null }) {
  useSendCommand(send);
  return <textarea aria-label="Body" onKeyDown={(event) => { event.stopPropagation(); }} />;
}
function Hint({ command }: { command: ReturnType<typeof createSendCommand> }) {
  return <p>{useCanSend(command) ? 'can send' : 'nothing to send'}</p>;
}
function setup(send: (() => void) | null) {
  const command = createSendCommand();
  const ui = (page: (() => void) | null, on = true) => <SendCommandContext value={command}>{on ? <Page send={page} /> : null}<Hint command={command} /></SendCommandContext>;
  const view = render(ui(send));
  return { show: (next: (() => void) | null, on = true) => { view.rerender(ui(next, on)); } };
}
const press = (target: Element, more = {}) => fireEvent.keyDown(target, { key: 'Enter', metaKey: true, ...more });

describe('W3b-AC-2: ⌘ Enter sends from every place on the page', () => {
  beforeEach(() => { document.documentElement.dataset.os = 'macos'; });

  it('sends once, also from an editor that keeps its keys, and takes the key from it', () => {
    const send = vi.fn();
    setup(send);
    expect(press(screen.getByLabelText('Body'))).toBe(false);
    expect(send).toHaveBeenCalledOnce();
    press(document.body);
    expect(send).toHaveBeenCalledTimes(2);
  });
  it('does not send for another key, for a key that is held down, or under a dialog', () => {
    const send = vi.fn();
    setup(send);
    press(document.body, { metaKey: false });
    press(document.body, { repeat: true });
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'alertdialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    press(document.body);
    dialog.remove();
    expect(send).not.toHaveBeenCalled();
  });
  it('says whether there is something to send', () => {
    const { show } = setup(vi.fn());
    expect(screen.getByText('can send')).toBeVisible();
    show(null);
    expect(screen.getByText('nothing to send')).toBeVisible();
    show(vi.fn());
    show(null, false);
    expect(screen.getByText('nothing to send')).toBeVisible();
  });
});
