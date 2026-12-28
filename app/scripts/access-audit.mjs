// The accessibility audit (spec T17.K3): own checks that run inside the page, because the repository has no audit
// package. `design-shots.mjs --audit` opens every screen once and calls `auditScreen`, which looks at it in both themes,
// at 1280 and 800 px, at 200% zoom and in forced colours.
//
// It finds what can be measured. If a name makes sense, or if a message comes at the right time, only a person can say.

/** WCAG 2.2 AA on the screen as it is now. Gives back one line for each problem. */
export function accessProblems() {
  const problems = new Set();
  const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  /** Any CSS colour as [r, g, b, alpha]. */
  const rgba = (colour) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = ([r, g, b, a], under) => [r, g, b].map((value, index) => value * a + under[index] * (1 - a));
  const light = (colour) => {
    const [r, g, b] = colour.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (one, two) => {
    const [high, low] = [light(one), light(two)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  };
  /** What is behind an element, or null when that is a picture. */
  const behind = (element) => {
    const layers = [];
    for (let node = element; node !== null; node = node.parentElement) {
      const style = getComputedStyle(node);
      // The arrow of a select is a picture too, and it is not behind the text.
      if (style.backgroundImage !== 'none' && !node.matches('select')) return null;
      const colour = rgba(style.backgroundColor);
      if (colour[3] > 0) layers.unshift(colour);
      if (colour[3] === 1) break;
    }
    return layers.reduce((under, layer) => over(layer, under), [255, 255, 255]);
  };
  const shown = (element) => {
    const box = element.getBoundingClientRect();
    return box.width > 1 && box.height > 1 && element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  };
  const nameOf = (element) => {
    const by = element.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    const label = [...(element.labels ?? [])].map((item) => item.textContent).join(' ');
    const picture = [...element.querySelectorAll('img[alt], svg[aria-label]')].map((item) => item.getAttribute('alt') ?? item.getAttribute('aria-label')).join(' ');
    return [by, element.getAttribute('aria-label'), label, element.matches('input, select, textarea') ? '' : element.textContent, picture, element.title].find((text) => (text ?? '').trim() !== '')?.replace(/\s+/g, ' ').trim() ?? '';
  };
  const where = (element) => {
    const classes = [...element.classList].slice(0, 2).join('.');
    return `${element.tagName.toLowerCase()}${classes === '' ? '' : `.${classes}`} "${nameOf(element).slice(0, 40)}"`;
  };
  /** False for what a dialog or a scrolled part covers: nobody can press it there. */
  const reachable = (element) => {
    const box = element.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return top !== null && (element.contains(top) || top.contains(element) || top.parentElement === element.parentElement || [...(element.labels ?? [])].some((label) => label.contains(top)));
  };
  const off = (element) => element.closest(':disabled, [aria-disabled="true"], [inert]') !== null;

  // 1.4.3: text on what is behind it.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement;
    if (walker.currentNode.textContent.trim() === '' || seen.has(element) || element.matches('script, style, option')) continue;
    seen.add(element);
    if (!shown(element) || off(element)) continue;
    const back = behind(element);
    if (back === null) continue;
    const style = getComputedStyle(element);
    let faded = 1;
    for (let node = element; node !== null; node = node.parentElement) faded *= Number(getComputedStyle(node).opacity);
    const [r, g, b, a] = rgba(style.color);
    const size = Number.parseFloat(style.fontSize);
    const least = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    const found = ratio(over([r, g, b, a * faded], back), back);
    if (found < least) problems.add(`contrast ${found.toFixed(2)} of ${String(least)}: ${where(element)}`);
  }
  for (const field of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
    if (!shown(field) || off(field) || field.value !== '') continue;
    const back = behind(field);
    if (back === null) continue;
    const found = ratio(over(rgba(getComputedStyle(field, '::placeholder').color), back), back);
    if (found < 4.5) problems.add(`contrast ${found.toFixed(2)} of 4.5: the placeholder of ${where(field)}`);
  }

  // 1.4.11: the edge or the fill of a field.
  for (const field of document.querySelectorAll('input:not([type="radio"], [type="checkbox"], [type="file"], [type="hidden"]), select, textarea')) {
    if (!shown(field) || off(field) || field.readOnly === true || field.closest('.monaco-editor') !== null) continue;
    // A search field and an address have their edge on a box around them.
    const edges = [field, field.parentElement, field.parentElement?.parentElement].filter((element) => element?.parentElement != null).flatMap((element) => {
      const style = getComputedStyle(element);
      const back = behind(element.parentElement);
      if (back === null) return [];
      return [Number.parseFloat(style.borderBottomWidth) > 0 ? ratio(over(rgba(style.borderBottomColor), back), back) : 1, ratio(behind(element) ?? back, back)];
    });
    if (edges.length === 0) continue;
    const best = Math.max(...edges);
    if (best < 3) problems.add(`edge ${best.toFixed(2)} of 3: ${where(field)}`);
  }

  // 4.1.2: names, and ids that point to nothing.
  const CONTROLS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"], [role="treeitem"], [role="switch"], [role="option"], [role="dialog"], [role="tabpanel"], [role="radiogroup"], [role="tablist"], [role="tree"], [role="menu"]';
  for (const control of document.querySelectorAll(CONTROLS)) if (shown(control) && control.closest('[aria-hidden="true"]') === null && nameOf(control) === '') problems.add(`no name: ${control.outerHTML.slice(0, 120)}`);
  for (const attribute of ['aria-labelledby', 'aria-describedby', 'aria-activedescendant'])
    for (const element of document.querySelectorAll(`[${attribute}]`))
      for (const id of element.getAttribute(attribute).split(/\s+/)) if (id !== '' && document.getElementById(id) === null) problems.add(`${attribute} points to nothing: ${where(element)}`);
  for (const picture of document.querySelectorAll('img:not([alt])')) if (shown(picture)) problems.add(`no alt: ${picture.outerHTML.slice(0, 120)}`);
  const PARENTS = { tab: 'tablist', menuitem: 'menu', treeitem: 'tree', option: 'listbox' };
  for (const [child, parent] of Object.entries(PARENTS))
    for (const element of document.querySelectorAll(`[role="${child}"]`)) if (element.closest(`[role="${parent}"]`) === null && document.querySelector(`[role="${parent}"][aria-owns~="${CSS.escape(element.id)}"]`) === null) problems.add(`a ${child} outside a ${parent}: ${where(element)}`);
  for (const element of document.querySelectorAll('[aria-hidden="true"] :is(button, a[href], input, select, textarea, [tabindex="0"])')) if (shown(element) && element.tabIndex >= 0 && !off(element)) problems.add(`Tab reaches a hidden control: ${where(element)}`);

  // 2.5.8: 24 by 24 px, or enough room around it. A link in a line of text needs neither.
  const targets = [...document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, summary, [role="tab"], [role="menuitem"], [role="treeitem"], [role="switch"]')]
    .filter((element) => shown(element) && !off(element) && element.closest('.monaco-editor') === null && reachable(element))
    // The label of a checkbox or a radio can be pressed too.
    .map((element) => ({ element, boxes: [element, ...(element.labels ?? [])].map((item) => item.getBoundingClientRect()) }));
  const small = (box) => box.width < 23.5 || box.height < 23.5;
  for (const { element, boxes } of targets) {
    // The hour of Traffic has 60 bars in one row, so they cannot be wider. The arrow keys go through them, and each shows
    // the calls of its minute, which the table below has as well.
    if (element.matches('.traffic-bar')) continue;
    if (!boxes.every(small) || (element.matches('a') && getComputedStyle(element).display === 'inline')) continue;
    const [box] = boxes;
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const near = targets.find((other) => other.element !== element && !other.element.contains(element) && !element.contains(other.element) && other.boxes.some((two) => {
      const [dx, dy] = [Math.max(two.left - x, 0, x - two.right), Math.max(two.top - y, 0, y - two.bottom)];
      return Math.hypot(dx, dy) < 12;
    }));
    if (near !== undefined) problems.add(`target ${String(Math.round(box.width))} × ${String(Math.round(box.height))} px, close to ${where(near.element)}: ${where(element)}`);
  }

  // 1.3.1 and 2.4.6: one main heading, no level left out, and landmarks that can be told apart.
  const dialog = [...document.querySelectorAll('[role="dialog"], dialog[open]')].findLast(shown);
  const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((heading) => heading.checkVisibility() && heading.closest('[role="dialog"], dialog') === null);
  const mains = headings.filter((heading) => heading.tagName === 'H1');
  if (mains.length !== 1 && dialog === undefined) problems.add(`${String(mains.length)} main headings: ${mains.map((heading) => heading.textContent).join(', ')}`);
  headings.reduce((before, heading) => {
    const level = Number(heading.tagName[1]);
    if (before > 0 && level > before + 1) problems.add(`heading h${String(level)} after h${String(before)}: "${heading.textContent.slice(0, 40)}"`);
    return level;
  }, 0);
  if (document.querySelectorAll('main').length !== 1) problems.add('not one main landmark');
  const navs = [...document.querySelectorAll('nav')].filter(shown).map((nav) => nav.getAttribute('aria-label') ?? '');
  if (navs.includes('') || new Set(navs).size !== navs.length) problems.add(`navigation landmarks without a name of their own: ${navs.join(', ')}`);
  if (document.documentElement.lang === '') problems.add('the page has no language');
  if (document.title === '') problems.add('the page has no title');
  return [...problems];
}

/** 2.4.7: gives each stop of Tab the focus and looks for a mark. Forced colours take every shadow away. */
export function focusProblems() {
  const problems = new Set();
  const before = document.activeElement;
  const style = (element, part) => {
    const { outlineStyle, outlineWidth, outlineColor, boxShadow, borderColor, backgroundColor } = getComputedStyle(element, part);
    return [outlineStyle === 'none' || outlineWidth === '0px' ? '' : `${outlineStyle} ${outlineWidth} ${outlineColor}`, boxShadow, borderColor, backgroundColor].join('|');
  };
  const looks = (element) => [style(element), style(element, '::after'), ...[element.parentElement, element.nextElementSibling, element.parentElement?.parentElement].filter((node) => node != null).map((node) => style(node))].join('\n');
  for (const element of document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex="0"]')) {
    if (element.tabIndex < 0 || element.matches(':disabled') || !element.checkVisibility({ visibilityProperty: true }) || element.closest('.monaco-editor, [inert]') !== null) continue;
    document.activeElement?.blur();
    const plain = looks(element);
    element.focus({ focusVisible: true, preventScroll: true });
    if (document.activeElement !== element) continue;
    if (looks(element) === plain) problems.add(`no focus mark: ${element.tagName.toLowerCase()}.${[...element.classList].slice(0, 2).join('.')} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40)}"`);
  }
  document.activeElement?.blur();
  before?.focus?.({ preventScroll: true });
  return [...problems];
}

/** With reduced motion nothing may move by itself or slide. A change of colour is no motion. */
export function motionProblems() {
  const problems = new Set();
  const seconds = (list) => Math.max(...list.split(',').map((time) => (time.trim().endsWith('ms') ? Number.parseFloat(time) / 1000 : Number.parseFloat(time))));
  const MOVES = /\b(all|transform|translate|scale|rotate|width|height|top|left|right|bottom|margin|padding|inset|flex|grid)/;
  for (const element of document.querySelectorAll('*')) {
    if (!element.checkVisibility() || element.closest('.monaco-editor') !== null) continue;
    for (const part of [null, '::before', '::after']) {
      const style = getComputedStyle(element, part);
      const where = `${element.tagName.toLowerCase()}.${[...element.classList].slice(0, 2).join('.')}${part ?? ''}`;
      if (style.animationName !== 'none' && seconds(style.animationDuration) > 0.01) problems.add(`moves with reduced motion: ${where} (${style.animationName})`);
      if (MOVES.test(style.transitionProperty) && seconds(style.transitionDuration) > 0.01) problems.add(`slides with reduced motion: ${where} (${style.transitionProperty})`);
    }
  }
  return [...problems];
}

/** 1.4.4: at 200% a window of 1280 × 800 is 640 × 400. The page may not scroll sideways, and no text may be lost. */
export function zoomProblems() {
  const problems = new Set();
  const wide = document.documentElement.scrollWidth;
  if (wide > window.innerWidth + 2) problems.add(`the window scrolls sideways (${String(wide)} of ${String(window.innerWidth)} px)`);
  /** The nearest box that cuts its content, and if a person can scroll it. */
  for (const element of document.querySelectorAll('button, input, select, h1, h2, [role="tab"]')) {
    if (!element.checkVisibility({ visibilityProperty: true }) || element.closest('.monaco-editor') !== null) continue;
    const box = element.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    for (let node = element.parentElement; node !== null; node = node.parentElement) {
      const style = getComputedStyle(node);
      const cut = node.getBoundingClientRect();
      const lost = (style.overflowX === 'hidden' || style.overflowX === 'clip') && (box.left >= cut.right - 1 || box.right <= cut.left + 1);
      const below = (style.overflowY === 'hidden' || style.overflowY === 'clip') && (box.top >= cut.bottom - 1 || box.bottom <= cut.top + 1);
      if (/auto|scroll/.test(style.overflowY)) break;
      if (lost || below) {
        problems.add(`cannot be reached: ${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40)}"`);
        break;
      }
    }
  }
  return [...problems];
}

const LOOKS = [
  { id: '1280-dark', width: 1280, height: 800, colorScheme: 'dark', check: accessProblems },
  { id: '1280-light', width: 1280, height: 800, colorScheme: 'light', check: accessProblems },
  { id: '800-light', width: 800, height: 600, colorScheme: 'light', check: accessProblems },
  { id: '800-dark', width: 800, height: 600, colorScheme: 'dark', check: accessProblems },
  { id: 'zoom-200', width: 640, height: 400, colorScheme: 'dark', check: zoomProblems },
  { id: 'focus', width: 1280, height: 800, colorScheme: 'dark', check: focusProblems },
  { id: 'focus-forced-colors', width: 1280, height: 800, colorScheme: 'dark', forcedColors: 'active', check: focusProblems },
  { id: 'reduced-motion', width: 1280, height: 800, colorScheme: 'dark', reducedMotion: 'reduce', check: motionProblems },
];

/** Looks at the open screen in every way. Gives back `{ look, problem }` for each finding, and puts the page back. */
export async function auditScreen(page) {
  const found = [];
  for (const { id, width, height, colorScheme, forcedColors = 'none', reducedMotion = 'no-preference', check } of LOOKS) {
    await page.emulateMedia({ colorScheme, forcedColors, reducedMotion });
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    for (const problem of await page.evaluate(check)) found.push({ look: id, problem });
  }
  await page.emulateMedia({ colorScheme: 'dark', forcedColors: 'none', reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1280, height: 800 });
  return found;
}
