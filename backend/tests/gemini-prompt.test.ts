import test from 'node:test';
import assert from 'node:assert/strict';
import { DocumentType } from '../src/entities/enums';
import {
  buildDocumentExtractionPrompt,
  parseClinicalChatResponse,
} from '../src/services/gemini.service';

test('buildDocumentExtractionPrompt includes imaging-specific safety instructions for IMAGING', () => {
  const prompt = buildDocumentExtractionPrompt('chest_xray_pa.png', DocumentType.IMAGING);
  assert.match(prompt, /IMAGING-SPECIFIC INSTRUCTIONS/);
  assert.match(prompt, /Radiology Interpretation/);
  assert.match(prompt, /never diagnose pathology from raw radiograph pixels/i);
});

test('buildDocumentExtractionPrompt omits imaging block for non-imaging documents', () => {
  const prompt = buildDocumentExtractionPrompt('cbc_report.pdf', DocumentType.BLOOD_TEST);
  assert.doesNotMatch(prompt, /IMAGING-SPECIFIC INSTRUCTIONS/);
  assert.match(prompt, /cbc_report\.pdf/);
});

test('parseClinicalChatResponse normalizes null fields, variant enums, and missing arrays', () => {
  const raw = JSON.stringify({
    answerSummary: 'Patient has a documented penicillin allergy.',
    recordedFacts: [
      {
        statement: 'Allergy: Penicillin',
        sourceType: 'PATIENT_PROFILE',
        sourceName: 'Patient Profile',
        sourceDate: null,
        sourceId: null,
      },
      {
        statement: 'HbA1c: 6.7%',
        sourceType: 'LAB_REPORT',
        sourceName: 'Follow-up Report',
      },
    ],
    aiObservations: [
      {
        observation: 'No prior lipid panel found.',
        category: 'MISSING_DATA',
        supportingSources: null,
      },
    ],
    suggestedInvestigations: null,
    uncertainties: null,
    clinicalDisclaimer: null,
  });

  const parsed = parseClinicalChatResponse(raw);
  assert.equal(parsed.answerSummary, 'Patient has a documented penicillin allergy.');
  assert.equal(parsed.structuredPayload.recordedFacts?.length, 2);
  assert.equal(parsed.structuredPayload.recordedFacts?.[0].sourceDate, undefined);
  assert.equal(parsed.structuredPayload.recordedFacts?.[1].sourceType, 'DOCUMENT');
  assert.equal(parsed.structuredPayload.aiObservations?.[0].category, 'INCONSISTENCY');
  assert.deepEqual(parsed.structuredPayload.suggestedInvestigations, []);
  assert.deepEqual(parsed.structuredPayload.uncertainties, []);
  assert.ok(parsed.structuredPayload.clinicalDisclaimer);
});

test('parseClinicalChatResponse falls back gracefully on plain text responses', () => {
  const parsed = parseClinicalChatResponse('Here is a plain text clinical summary.');
  assert.equal(parsed.answerSummary, 'Here is a plain text clinical summary.');
  assert.equal(parsed.structuredPayload.uncertainties?.length, 1);
});
