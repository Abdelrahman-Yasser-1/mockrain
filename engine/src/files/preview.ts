import type { FilePreview } from '../shared/admin-api.ts';

import type { FileBody } from './file-body.ts';
import { FileProblem } from './file-problem.ts';
import type { FileOffer } from './file-reply.ts';
import { contentTypeOf } from './formats.ts';
import { fileMaker, formatOf } from './made-file.ts';

/** A picture this long still fits in a reply of the admin API, where it is a third longer. */
const PICTURE_MAX = 8 * 1024 * 1024;

const bytesOf = async (body: FileBody): Promise<Buffer> => Buffer.concat((await body.open().toArray()) as Buffer[]);

/** Makes the file of an offer and says what it is. What fills an image up to its exact length is not a part of the picture. */
export async function previewOf({ order, name }: FileOffer): Promise<FilePreview> {
  try {
    const body = await fileMaker.file(order, true);
    const facts = { name, contentType: contentTypeOf(formatOf(order)), size: body.size };
    if (!('image' in order)) return { problems: [], file: { ...facts, ...body.length } };
    const picture = order.bytes === undefined ? body : await fileMaker.file({ image: order.image }, true);
    const { width, height } = order.image;
    return { problems: [], file: { ...facts, width, height, ...(picture.size > PICTURE_MAX ? {} : { base64: (await bytesOf(picture)).toString('base64') }) } };
  } catch (error) {
    if (!(error instanceof FileProblem)) throw error;
    return { problems: [{ field: error.field ?? null, message: error.message }] };
  }
}
