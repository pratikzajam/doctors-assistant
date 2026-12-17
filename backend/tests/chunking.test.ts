import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDocumentIndexableText,
  chunkText,
} from '../src/services/chunking.service';
import { MedicalDocument } from '../src/entities/medical-document.entity';
import { DocumentProcessingStatus, DocumentType } from '../src/entities/enums';

test('buildDocumentIndexableText formats document metadata, structured fields, and raw text', () => {
  const doc = {
    id: 'doc-1',
    title: 'Q4 Metabolic Panel',
    documentType: DocumentType.BLOOD_TEST,
    reportDate: '2026-11-30',
    rawExtractedText: 'HbA1c: 6.7 %\nFasting Glucose: 118 mg/dL',
    structuredExtraction: {
      documentSummary: 'Improved glycemic control.',
      diagnosesOrImpressions: ['Borderline fasting glucose'],
      medications: [
        { name: 'Metformin', dosage: '500 mg', frequency: 'BID', duration: '90 days' },
      ],
    },
    processingStatus: DocumentProcessingStatus.NEEDS_REVIEW,
  } as unknown as MedicalDocument;

  const text = buildDocumentIndexableText(doc);
  assert.match(text, /Document Title: Q4 Metabolic Panel/);
  assert.match(text, /Document Type: BLOOD_TEST/);
  assert.match(text, /Report Date: 2026-11-30/);
  assert.match(text, /Summary:\nImproved glycemic control\./);
  assert.match(text, /Impressions\/Diagnoses:\nBorderline fasting glucose/);
  assert.match(text, /Metformin 500 mg BID 90 days/);
  assert.match(text, /HbA1c: 6\.7 %/);
});

test('chunkText returns empty array for blank input and single chunk for short input', () => {
  assert.deepEqual(chunkText('   \n\t '), []);

  const short = chunkText('Short lab note.', { documentTitle: 'CBC' }, 500, 100);
  assert.equal(short.length, 1);
  assert.equal(short[0].chunkIndex, 0);
  assert.equal(short[0].content, 'Short lab note.');
  assert.deepEqual(short[0].metadata, { documentTitle: 'CBC' });
});

test('chunkText splits long documents cleanly on boundaries with overlap', () => {
  const paragraph = 'Patient HbA1c improved from 7.8% to 6.7% over 12 weeks. ';
  const longText = `${paragraph.repeat(10)}\n\n${paragraph.repeat(10)}`;

  const chunks = chunkText(longText, { documentTitle: 'Long Report' }, 300, 60);
  assert.ok(chunks.length >= 4);
  for (let i = 0; i < chunks.length; i += 1) {
    assert.equal(chunks[i].chunkIndex, i);
    assert.ok(chunks[i].content.length <= 300);
    assert.equal(chunks[i].metadata.documentTitle, 'Long Report');
  }
});
