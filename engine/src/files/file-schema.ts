import { z } from 'zod';

import { tokenize } from '../placeholders.ts';

import { missingLetter } from './letters.ts';
import { FILE_BYTES_MAX, IMAGE_PIXELS_MAX, IMAGE_SIDE_MAX, IMAGE_TEXT_MAX } from './limits.ts';

/** The formats of a made image. They come from the definition only, never from a request. */
export const IMAGE_FORMATS = ['png', 'jpeg', 'svg'] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];
export const IMAGE_STYLES = ['plain', 'gradient', 'pattern', 'initials'] as const;
export type ImageStyle = (typeof IMAGE_STYLES)[number];
const RANDOM = ['same', 'each-request'] as const;

/** Statuses whose response has no content, so it cannot carry a file. */
const hasNoContent = (status: number): boolean => status < 200 || status === 204 || status === 205 || status === 304;

/** A number, or one whole placeholder that a request fills. The engine keeps what comes out of it inside the same limits. */
const numberOrPlaceholder = (max: number, description: string) =>
  z
    .union([z.number().int().min(1).max(max), z.string().regex(/^\{\{[^{}]+\}\}$/, 'Use a number, or one placeholder such as "{{query.size}}".')], {
      error: `Use a whole number from 1 to ${max.toLocaleString('en-US')}, or one placeholder such as "{{query.size}}".`,
    })
    .optional()
    .meta({ description });

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'A colour looks like "#336699".');

/** The part of a text that is the same for every request. */
const fixedText = (text: string): string => tokenize(text).filter((piece) => typeof piece === 'string').join('\n');

export const cannotDraw = (format: string, letter: string): string => `A ${format} image cannot draw "${letter}". It has Latin letters, digits and the usual signs. Use the format "svg" for other letters.`;

export const FileSchema = z
  .strictObject({
    format: z.enum(IMAGE_FORMATS).meta({ description: 'What the engine makes: a `png`, `jpeg` or `svg` image.' }),
    width: numberOrPlaceholder(IMAGE_SIDE_MAX, 'Pixels: a number, or one placeholder such as `{{query.w}}`. 800 when left out (256 for initials).'),
    height: numberOrPlaceholder(IMAGE_SIDE_MAX, 'Pixels: a number, or one placeholder. 600 when left out (256 for initials).'),
    style: z.enum(IMAGE_STYLES).optional().meta({ description: '`plain`: one colour. `gradient`: two colours. `pattern`: shapes in two colours. `initials`: the first letters of the name in `text`, for a person. Left out: one of the first three, always the same for the same address.' }),
    colors: z.array(colour).min(1).max(2).optional().meta({ description: 'One or two colours, as `#336699`. Left out: chosen by the address.' }),
    textColor: colour.optional().meta({ description: 'The colour of the words. Left out: white or black, whichever is easier to read.' }),
    text: z.string().max(IMAGE_TEXT_MAX).optional().meta({ description: 'Words drawn in the image, with line breaks and placeholders. Left out: the size of the image. An empty text draws nothing.' }),
    bytes: numberOrPlaceholder(FILE_BYTES_MAX, 'Make the file exactly this long, in bytes. It still opens. For testing downloads and size limits.'),
    random: z.enum(RANDOM).optional().meta({ description: '`same` (the default): the same address and values always give the same file. `each-request`: a new one each time.' }),
    name: z.string().min(1).max(200).optional().meta({ description: 'The name of the file, with placeholders. It always gets the ending of its format.' }),
    download: z.boolean().optional().meta({ description: 'True: a browser saves the file in place of showing it. An SVG is always saved, because it can hold a script.' }),
  })
  .superRefine((file, ctx) => {
    if (typeof file.width === 'number' && typeof file.height === 'number' && file.width * file.height > IMAGE_PIXELS_MAX) {
      ctx.addIssue({ code: 'custom', path: ['width'], message: `An image has at most ${IMAGE_PIXELS_MAX.toLocaleString('en-US')} pixels. Make the width or the height smaller.` });
    }
    const missing = file.format === 'svg' || file.text === undefined ? undefined : missingLetter(fixedText(file.text));
    if (missing !== undefined) ctx.addIssue({ code: 'custom', path: ['text'], message: cannotDraw(file.format, missing) });
  })
  .meta({ title: 'ResponseFile', description: 'A file that the engine makes and sends in place of a JSON body. The success wrapper never wraps it.' });
export type ResponseFile = z.infer<typeof FileSchema>;

/** What a scenario and a fixed route share: a body or a file, and a status that can carry it. */
export function checkResponseFile(response: { body?: unknown; file?: ResponseFile | undefined; status?: number | undefined }, ctx: z.RefinementCtx): void {
  if (response.file === undefined) return;
  if (response.body !== undefined) ctx.addIssue({ code: 'custom', path: ['file'], message: 'A response has a "body" or a "file", not both. Remove one of them.' });
  if (response.status !== undefined && hasNoContent(response.status)) ctx.addIssue({ code: 'custom', path: ['file'], message: `A ${String(response.status)} response has no content, so it cannot have a file. Use another status.` });
}
