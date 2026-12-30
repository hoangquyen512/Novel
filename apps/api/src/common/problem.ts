export class ProblemDetailsException extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly title: string,
    public readonly detail: string,
    public readonly errors?: { field: string; code: string; message: string }[],
    public readonly extra?: Record<string, unknown>,
  ) {
    super(detail);
    this.name = 'ProblemDetailsException';
  }
}

export function problem(
  status: number,
  code: string,
  title: string,
  detail: string,
  errors?: { field: string; code: string; message: string }[],
  extra?: Record<string, unknown>,
) {
  return new ProblemDetailsException(status, code, title, detail, errors, extra);
}
