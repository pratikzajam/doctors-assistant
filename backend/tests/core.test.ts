import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeIsAbnormal,
  normalizeObservationKey,
  parseNumericIfPossible,
} from '../src/utils/normalize';
import { chunkText } from '../src/services/chunking.service';
import { formatPgVectorLiteral } from '../src/services/vector.service';
import { validateFileMagicBytes } from '../src/middleware/upload.middleware';
import { createApp } from '../src/app';

test('normalizeObservationKey maps common clinical test aliases consistently', () => {
  assert.equal(normalizeObservationKey('HbA1c'), 'hba1c');
  assert.equal(normalizeObservationKey('Glycated Hemoglobin A1c'), 'hba1c');
  assert.equal(normalizeObservationKey('Fasting Blood Glucose'), 'fasting_blood_glucose');
  assert.equal(normalizeObservationKey('Serum Creatinine'), 'creatinine');
  assert.equal(normalizeObservationKey('Haemoglobin'), 'haemoglobin');
});

test('computeIsAbnormal evaluates values against reference bounds accurately', () => {
  assert.equal(computeIsAbnormal(7.8, 4.0, 5.6), true);
  assert.equal(computeIsAbnormal(5.2, 4.0, 5.6), false);
  assert.equal(computeIsAbnormal(3.8, 4.0, 5.6), true);
  assert.equal(computeIsAbnormal(120, null, null), null);
});

test('parseNumericIfPossible parses pure numeric strings and ignores composite text', () => {
  assert.equal(parseNumericIfPossible(null, '6.7'), 6.7);
  assert.equal(parseNumericIfPossible(null, '138/88'), null);
  assert.equal(parseNumericIfPossible(10.4, '10.4'), 10.4);
});

test('chunkText splits long documents with overlap and preserves metadata', () => {
  const sample = 'HbA1c decreased from 7.8% to 6.7%. '.repeat(40);
  const chunks = chunkText(sample, { documentTitle: 'Blood Panel' }, 300, 50);
  assert.ok(chunks.length >= 4);
  assert.equal(chunks[0].chunkIndex, 0);
  assert.equal(chunks[0].metadata.documentTitle, 'Blood Panel');
});

test('formatPgVectorLiteral formats numeric arrays into pgvector literal strings', () => {
  assert.equal(formatPgVectorLiteral([0.25, -0.5, 1]), '[0.25,-0.5,1]');
  assert.throws(() => formatPgVectorLiteral([0.1, Number.NaN]));
});

test('validateFileMagicBytes verifies PDF, JPEG, and PNG headers', () => {
  assert.equal(validateFileMagicBytes(Buffer.from('%PDF-1.4\n'), 'application/pdf'), true);
  assert.equal(validateFileMagicBytes(Buffer.from('not-a-pdf'), 'application/pdf'), false);
  assert.equal(
    validateFileMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'),
    true,
  );
  assert.equal(
    validateFileMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47]), 'image/png'),
    true,
  );
});

test('Express API enforces authentication on protected routes and validates payloads', async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);

    const protectedEndpoints = [
      '/api/auth/me',
      '/api/patients',
      '/api/consultations',
      '/api/documents',
      '/api/observations',
      '/api/ai/conversations',
      '/api/dashboard/summary',
    ];

    for (const endpoint of protectedEndpoints) {
      const res = await fetch(`${baseUrl}${endpoint}`);
      assert.equal(res.status, 401, `Expected 401 for unauthenticated GET ${endpoint}`);
    }

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });
    assert.equal(badLogin.status, 400);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
