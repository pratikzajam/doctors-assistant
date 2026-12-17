import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../src/config/data-source';
import { env } from '../src/config/env';
import { UserRole } from '../src/entities/enums';
import {
  authenticate,
  AuthenticatedRequest,
  requireRole,
} from '../src/middleware/auth.middleware';
import { verifyPatientAccess } from '../src/utils/ownership';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../src/utils/errors';

test('authenticate middleware rejects missing, malformed, and invalid tokens', async () => {
  const runAuth = (authHeader?: string) =>
    new Promise<unknown>((resolve) => {
      const req = { headers: authHeader ? { authorization: authHeader } : {} } as AuthenticatedRequest;
      authenticate(req, {} as never, (err?: unknown) => resolve(err ?? req.user));
    });

  const missing = await runAuth();
  assert.ok(missing instanceof UnauthorizedError);

  const wrongPrefix = await runAuth('Basic abc');
  assert.ok(wrongPrefix instanceof UnauthorizedError);

  const badToken = await runAuth('Bearer invalid.jwt.token');
  assert.ok(badToken instanceof UnauthorizedError);
});

test('authenticate middleware attaches user when JWT and DB record are valid', async () => {
  const originalGetRepo = AppDataSource.getRepository.bind(AppDataSource);
  const fakeUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'doc@clinic.demo',
    fullName: 'Dr. Test',
    role: UserRole.DOCTOR,
    specialization: 'Cardiology',
    licenseNumber: 'LIC-1',
  };

  AppDataSource.getRepository = (() => ({
    findOne: async () => fakeUser,
  })) as never;

  try {
    const token = jwt.sign(
      { sub: fakeUser.id, email: fakeUser.email, role: fakeUser.role },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );

    const result = await new Promise<unknown>((resolve) => {
      const req = { headers: { authorization: `Bearer ${token}` } } as AuthenticatedRequest;
      authenticate(req, {} as never, (err?: unknown) => resolve(err ?? req.user));
    });

    assert.deepEqual(result, fakeUser);
  } finally {
    AppDataSource.getRepository = originalGetRepo;
  }
});

test('requireRole enforces allowed roles', () => {
  const guard = requireRole(UserRole.ADMIN);

  let captured: unknown = null;
  guard({} as AuthenticatedRequest, {} as never, (err?: unknown) => {
    captured = err ?? 'OK';
  });
  assert.ok(captured instanceof UnauthorizedError);

  captured = null;
  guard(
    { user: { role: UserRole.DOCTOR } } as AuthenticatedRequest,
    {} as never,
    (err?: unknown) => {
      captured = err ?? 'OK';
    },
  );
  assert.ok(captured instanceof ForbiddenError);

  captured = null;
  guard(
    { user: { role: UserRole.ADMIN } } as AuthenticatedRequest,
    {} as never,
    (err?: unknown) => {
      captured = err ?? 'OK';
    },
  );
  assert.equal(captured, 'OK');
});

test('verifyPatientAccess isolates patients by doctorId unless ADMIN', async () => {
  const originalGetRepo = AppDataSource.getRepository.bind(AppDataSource);
  const doctorA = '11111111-1111-4111-8111-111111111111';
  const doctorB = '22222222-2222-4222-8222-222222222222';
  const patientId = '33333333-3333-4333-8333-333333333333';

  let mockPatient: Record<string, unknown> | null = {
    id: patientId,
    doctorId: doctorA,
    fullName: 'Fictional Patient',
  };

  AppDataSource.getRepository = (() => ({
    findOne: async () => mockPatient,
  })) as never;

  try {
    const owned = await verifyPatientAccess(patientId, doctorA, UserRole.DOCTOR);
    assert.equal(owned.id, patientId);

    const adminAccess = await verifyPatientAccess(patientId, doctorB, UserRole.ADMIN);
    assert.equal(adminAccess.id, patientId);

    await assert.rejects(
      () => verifyPatientAccess(patientId, doctorB, UserRole.DOCTOR),
      ForbiddenError,
    );

    mockPatient = null;
    await assert.rejects(
      () => verifyPatientAccess(patientId, doctorA, UserRole.DOCTOR),
      NotFoundError,
    );
  } finally {
    AppDataSource.getRepository = originalGetRepo;
  }
});
