/** A file that cannot be made as asked, with the reason in words. */
export class FileProblem extends Error {
  readonly status: 422 | 503;
  /** The field of the file that it is about. */
  readonly field: 'bytes' | 'rows' | 'text' | 'title' | undefined;
  constructor(status: 422 | 503, message: string, field?: FileProblem['field']) {
    super(message);
    this.name = 'FileProblem';
    this.status = status;
    this.field = field;
  }
}
