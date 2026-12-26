/**
 * Gives the focus to the view around a button that goes away or has nothing more to do after its click, such as Save.
 * Else the focus falls to the page, and a person with a keyboard starts again from the top.
 */
export function focusView(button: Element): void {
  button.closest<HTMLElement>('[role="tabpanel"]')?.focus({ preventScroll: true });
}
