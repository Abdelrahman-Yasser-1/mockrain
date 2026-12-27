import type { ImagePlan } from './image-plan.ts';
import type { Written } from './made-file.ts';
import { CIRCLE, patternOf } from './pattern.ts';
import { layoutText } from './text-layout.ts';
import { CAPITAL } from './letters.ts';

/** Text for XML: characters that XML has no place for are dropped, and the ones with a meaning are escaped. */
export const xmlText = (text: string): string =>
  text
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const number = (value: number): string => String(Math.round(value * 100) / 100);

function shapes(plan: ImagePlan): string {
  const { side, columns, tiles } = patternOf(plan.width, plan.height, plan.seed);
  const path = tiles.map(({ shape, right, bottom }, index) => {
    const x = (index % columns) * side;
    const y = Math.floor(index / columns) * side;
    const [cx, cy] = [x + (right ? side : 0), y + (bottom ? side : 0)];
    const [dx, dy] = [right ? -side : side, bottom ? -side : side];
    const r = CIRCLE * side;
    if (shape === 'quarter') return `M${number(cx)} ${number(cy)}h${number(dx)}A${number(side)} ${number(side)} 0 0 ${right === bottom ? '1' : '0'} ${number(cx)} ${number(cy + dy)}z`;
    if (shape === 'triangle') return `M${number(cx)} ${number(cy)}h${number(dx)}L${number(cx)} ${number(cy + dy)}z`;
    if (shape === 'circle') return `M${number(x + side / 2 - r)} ${number(y + side / 2)}a${number(r)} ${number(r)} 0 1 0 ${number(2 * r)} 0a${number(r)} ${number(r)} 0 1 0 ${number(-2 * r)} 0z`;
    return '';
  });
  return `<path fill="${plan.colors[1]}" d="${path.join('')}"/>`;
}

export function writeSvg(plan: ImagePlan): Written {
  const { width, height, colors, text } = plan;
  const size = `width="${String(width)}" height="${String(height)}"`;
  const fill = plan.fill === 'gradient' ? 'url(#g)' : colors[0];
  const gradient = plan.fill === 'gradient' ? `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${number((2 * width * height * height) / (width * width + height * height))}" y2="${number((2 * width * width * height) / (width * width + height * height))}"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient>` : '';
  const layout = layoutText(text, width, height, plan.share);
  let words = '';
  if (layout !== undefined) {
    const { unit, lines } = layout;
    // A capital of the usual fonts is about 0.71 of the font size.
    const fontSize = (CAPITAL * unit) / 0.71;
    words = `<g fill="${plan.textColor}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif" font-size="${number(fontSize)}" font-weight="600" text-anchor="middle">${lines
      .map((line) => `<text x="${number(width / 2)}" y="${number(line.y + CAPITAL * unit)}">${xmlText(line.letters.join(''))}</text>`)
      .join('')}</g>`;
    if (plan.fill === 'pattern') words = plate(plan, layout.unit, lines) + words;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 ${String(width)} ${String(height)}">${gradient}<rect ${size} fill="${fill}"/>${plan.fill === 'pattern' ? shapes(plan) : ''}${words}</svg>\n`;
  // White space may follow the end of an XML document, so it makes the file longer and changes nothing.
  const blank = Buffer.from(`${' '.repeat(1023)}\n`);
  return { before: Buffer.from(svg), after: Buffer.alloc(0), padMin: 1, pad: (total) => [{ block: blank, times: Math.floor(total / blank.length) }, blank.subarray(blank.length - (total % blank.length))] };
}

function plate(plan: ImagePlan, unit: number, lines: readonly { x: number; y: number; width: number }[]): string {
  const { left, top, right, bottom } = plateOf(unit, lines);
  return `<rect x="${number(left)}" y="${number(top)}" width="${number(right - left)}" height="${number(bottom - top)}" fill="${plan.colors[0]}"/>`;
}

/** The plain area behind words on a pattern, so they can be read. */
export function plateOf(unit: number, lines: readonly { x: number; y: number; width: number }[]): { left: number; top: number; right: number; bottom: number } {
  const [first, last] = [lines[0], lines.at(-1)];
  const air = 4 * unit;
  return {
    left: Math.min(...lines.map((line) => line.x)) - air,
    right: Math.max(...lines.map((line) => line.x + line.width)) + air,
    top: (first?.y ?? 0) - air,
    bottom: (last?.y ?? 0) + CAPITAL * unit + air,
  };
}
