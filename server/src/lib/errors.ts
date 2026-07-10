export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static badRequest(msg = 'Bad request') { return new ApiError(400, msg, 'BAD_REQUEST'); }
  static unauthorized(msg = 'Unauthorized') { return new ApiError(401, msg, 'UNAUTHORIZED'); }
  static forbidden(msg = 'Forbidden') { return new ApiError(403, msg, 'FORBIDDEN'); }
  static notFound(msg = 'Not found') { return new ApiError(404, msg, 'NOT_FOUND'); }
  static conflict(msg = 'Conflict') { return new ApiError(409, msg, 'CONFLICT'); }
}
