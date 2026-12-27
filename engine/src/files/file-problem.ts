/** A file that cannot be made as asked, with the reason in words. */
export class FileProblem extends Error {
  readonly status: 422 | 503;
  constructor(status: 422 | 503, message: string) {
    super(message);
    this.name = 'FileProblem';
    this.status = status;
  }
}
