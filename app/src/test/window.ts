import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MORE } from '../yard/places';

/** The bar of places. */
export const bar = () => screen.getByRole('navigation', { name: 'Places' });
/** One button of the bar. The status bar has a Help of its own, so a test looks inside the bar. */
export const barButton = (name: string) => within(bar()).getByRole('button', { name });

/** Opens a place from the bar, or a page from More, as a person does. */
export async function openPlace(name: string): Promise<void> {
  if (!MORE.some((item) => item.label === name)) {
    await userEvent.click(barButton(name));
    return;
  }
  await userEvent.click(barButton('More'));
  await userEvent.click(within(screen.getByRole('menu', { name: 'More' })).getByRole('menuitem', { name }));
}
