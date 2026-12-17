import test from 'node:test';
import assert from 'node:assert/strict';
import { MulterError } from 'multer';
import { ZodError, z } from 'zod';
import {
  MAX_DOCUMENT_SIZE_BYTES,
  normalizeMimeType,
  validateFileMagicBytes,
} from '../src/middleware/upload.middleware';
import { errorHandler, notFoundHandler } from '../src/middleware/error.middleware';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../src/utils/errors';

function createMockResponse() {
  const state: { statusCode: number; body: unknown } = { statusCode: 200, body: null };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      state.body = payload;
      return this;
    },
  };
  return { res: res as never, state };
}

test('normalizeMimeType normalizes image/jpg to image/jpeg', () => {
  assert.equal(normalizeMimeType('image/jpg'), 'image/jpeg');
  assert.equal(normalizeMimeType('image/png'), 'image/png');
  assert.equal(normalizeMimeType('application/pdf'), 'application/pdf');
});

test('validateFileMagicBytes verifies PDF, JPEG, and PNG headers and rejects spoofing', () => {
  assert.equal(validateFileMagicBytes(Buffer.from('%PDF-1.7\n...'), 'application/pdf'), true);
  assert.equal(validateFileMagicBytes(Buffer.from('<html>not pdf</html>'), 'application/pdf'), false);
  assert.equal(
    validateFileMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe1]), 'image/jpg'),
    true,
  );
  assert.equal(
    validateFileMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]), 'image/png'),
    true,
  );
  assert.equal(validateFileMagicBytes(Buffer.from([0x01, 0x02]), 'image/png'), false);
});

test('errorHandler maps ZodError, MulterError, AppError subclasses, and unknown errors', () => {
  const next = () => {};
  const req = {} as never;

  // ZodError -> 400
  const schema = z.object({ email: z.string().email() });
  const parsed = schema.safeParse({ email: 'bad' });
  assert.equal(parsed.success, false);
  const zodMock = createMockResponse();
  errorHandler(parsed.error as ZodError, req, zodMock.res, next);
  assert.equal(zodMock.state.statusCode, 400);
  assert.equal((zodMock.state.body as { error: { code: string } }).error.code, 'VALIDATION_ERROR');

  // Multer LIMIT_FILE_SIZE -> 400
  assert.equal(MAX_DOCUMENT_SIZE_BYTES, 4_500_000);
  const multerMock = createMockResponse();
  errorHandler(new MulterError('LIMIT_FILE_SIZE'), req, multerMock.res, next);
  assert.equal(multerMock.state.statusCode, 400);
  assert.equal((multerMock.state.body as { error: { code: string } }).error.code, 'UPLOAD_ERROR');
  assert.equal(
    (multerMock.state.body as { error: { message: string } }).error.message,
    'Uploaded file exceeds the 4.5 MB maximum limit',
  );

  // AppError subclasses
  const cases = [
    [new BadRequestError('bad'), 400, 'BAD_REQUEST'],
    [new UnauthorizedError('unauth'), 401, 'UNAUTHORIZED'],
    [new ForbiddenError('forbidden'), 403, 'FORBIDDEN'],
    [new NotFoundError('missing'), 404, 'NOT_FOUND'],
    [new ConflictError('dup'), 409, 'CONFLICT'],
  ] as const;

  for (const [err, expectedStatus, expectedCode] of cases) {
    const mock = createMockResponse();
    errorHandler(err, req, mock.res, next);
    assert.equal(mock.state.statusCode, expectedStatus);
    assert.equal((mock.state.body as { error: { code: string } }).error.code, expectedCode);
  }

  // Unknown error -> 500
  const unknownMock = createMockResponse();
  errorHandler(new Error('unexpected failure'), req, unknownMock.res, next);
  assert.equal(unknownMock.state.statusCode, 500);
});

test('notFoundHandler returns 404 ROUTE_NOT_FOUND', () => {
  const mock = createMockResponse();
  notFoundHandler({ method: 'GET', originalUrl: '/api/missing' } as never, mock.res);
  assert.equal(mock.state.statusCode, 404);
  assert.equal((mock.state.body as { error: { code: string } }).error.code, 'ROUTE_NOT_FOUND');
});
