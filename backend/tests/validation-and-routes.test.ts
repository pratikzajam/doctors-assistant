import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../src/config/data-source';
import { env } from '../src/config/env';
import { UserRole } from '../src/entities/enums';
import { createApp } from '../src/app';

test('Authenticated HTTP routes validate payloads and enforce doctor-patient isolation', async () => {
  const originalGetRepo = AppDataSource.getRepository.bind(AppDataSource);
  const doctorId = '11111111-1111-4111-8111-111111111111';
  const otherDoctorId = '22222222-2222-4222-8222-222222222222';
  const patientId = '33333333-3333-4333-8333-333333333333';

  AppDataSource.getRepository = ((entity: { name?: string }) => {
    if (entity?.name === 'User') {
      return {
        findOne: async () => ({
          id: doctorId,
          email: 'doc@clinic.demo',
          fullName: 'Dr. Mock',
          role: UserRole.DOCTOR,
          specialization: 'Internal Medicine',
          licenseNumber: null,
        }),
      };
    }
    if (entity?.name === 'Patient') {
      return {
        findOne: async () => ({
          id: patientId,
          patientCode: 'PAT-9999',
          doctorId: otherDoctorId,
          fullName: 'Other Doctor Patient',
        }),
      };
    }
    return { findOne: async () => null };
  }) as never;

  const token = jwt.sign(
    { sub: doctorId, email: 'doc@clinic.demo', role: UserRole.DOCTOR },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );

  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    // 1. Cross-doctor patient access & delete must return 403 Forbidden
    const crossDoctorRes = await fetch(`${baseUrl}/api/patients/${patientId}`, { headers });
    assert.equal(crossDoctorRes.status, 403);

    const crossDoctorDeleteRes = await fetch(`${baseUrl}/api/patients/${patientId}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(crossDoctorDeleteRes.status, 403);

    // 2. Non-UUID patient param must return 400
    const badIdRes = await fetch(`${baseUrl}/api/patients/not-a-uuid`, { headers });
    assert.equal(badIdRes.status, 400);

    const badDeleteIdRes = await fetch(`${baseUrl}/api/patients/not-a-uuid`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(badDeleteIdRes.status, 400);

    // 2b. Authorized doctor can delete their own patient
    const ownPatientId = '44444444-4444-4444-8444-444444444444';
    let removedPatientId: string | null = null;
    AppDataSource.getRepository = ((entity: { name?: string }) => {
      if (entity?.name === 'User') {
        return {
          findOne: async () => ({
            id: doctorId,
            email: 'doc@clinic.demo',
            fullName: 'Dr. Mock',
            role: UserRole.DOCTOR,
            specialization: 'Internal Medicine',
            licenseNumber: null,
          }),
        };
      }
      if (entity?.name === 'Patient') {
        return {
          findOne: async () => ({
            id: ownPatientId,
            patientCode: 'PAT-1001',
            doctorId,
            fullName: 'Own Patient',
          }),
          remove: async (p: { id: string }) => {
            removedPatientId = p.id;
            return p;
          },
        };
      }
      if (entity?.name === 'MedicalDocument') {
        return {
          find: async () => [],
        };
      }
      return { findOne: async () => null };
    }) as never;

    const deleteOkRes = await fetch(`${baseUrl}/api/patients/${ownPatientId}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(deleteOkRes.status, 200);
    assert.equal(removedPatientId, ownPatientId);

    // 3. Invalid create-patient payload must return 400
    const badPatientRes = await fetch(`${baseUrl}/api/patients`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ fullName: 'A', dateOfBirth: '1990/01/01' }),
    });
    assert.equal(badPatientRes.status, 400);

    // 4. Invalid consultation payload must return 400
    const badConsultRes = await fetch(`${baseUrl}/api/consultations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ patientId: 'bad', chiefComplaint: '' }),
    });
    assert.equal(badConsultRes.status, 400);

    // 5. Empty AI search query must return 400
    const badSearchRes = await fetch(`${baseUrl}/api/ai/search`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ patientId, query: '' }),
    });
    assert.equal(badSearchRes.status, 400);

    // 6. Empty chat message must return 400
    const badMsgRes = await fetch(`${baseUrl}/api/ai/conversations/${patientId}/messages`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ content: '   ' }),
    });
    assert.equal(badMsgRes.status, 400);

    // 7. Unknown route returns 404
    const notFoundRes = await fetch(`${baseUrl}/api/non-existent-endpoint`, { headers });
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    AppDataSource.getRepository = originalGetRepo;
  }
});
