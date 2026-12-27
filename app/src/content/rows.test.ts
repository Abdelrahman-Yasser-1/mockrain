import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { neighbourOf, rescueFocus } from './rows';

it('W6: when a row goes, the next one takes the focus, and at the end the one before it', () => {
  expect(neighbourOf(['a', 'b', 'c'], 'b')).toBe('c');
  expect(neighbourOf(['a', 'b', 'c'], 'c')).toBe('b');
  expect(neighbourOf(['a'], 'a')).toBeNull();
  expect(neighbourOf(['a'], 'x')).toBeNull();
});

const button = () => document.querySelector('button') as HTMLButtonElement;

describe('W6: the focus after what held it went away', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<h2 id="title" tabindex="-1">Types</h2><button>Delete type</button><input>';
    button().focus();
  });
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

  it('W6: goes to the title, also when the page needs some frames to take the button away', () => {
    rescueFocus('title');
    vi.advanceTimersByTime(100);
    expect(button()).toHaveFocus();
    button().remove();
    vi.advanceTimersByTime(50);
    expect(document.getElementById('title')).toHaveFocus();
  });

  it('W6: stays where a person put it, and nothing takes it later', () => {
    rescueFocus('title');
    (document.querySelector('input') as HTMLInputElement).focus();
    vi.advanceTimersByTime(2_000);
    expect(document.querySelector('input')).toHaveFocus();
    (document.querySelector('input') as HTMLInputElement).blur();
    vi.advanceTimersByTime(2_000);
    expect(document.body).toHaveFocus();
  });
});
