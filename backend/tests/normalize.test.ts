import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeIsAbnormal,
  normalizeObservationKey,
  parseNumericIfPossible,
} from '../src/utils/normalize';

test('normalizeObservationKey maps standard lab aliases and custom names', () => {
  assert.equal(normalizeObservationKey('HbA1c'), 'hba1c');
  assert.equal(normalizeObservationKey('Glycated Haemoglobin A1c'), 'hba1c');
  assert.equal(normalizeObservationKey('Fasting Blood Glucose'), 'fasting_blood_glucose');
  assert.equal(normalizeObservationKey('FBS'), 'fasting_blood_glucose');
  assert.equal(normalizeObservationKey('Postprandial Blood Sugar'), 'postprandial_blood_glucose');
  assert.equal(normalizeObservationKey('Random Glucose'), 'blood_glucose');
  assert.equal(normalizeObservationKey('Haemoglobin'), 'haemoglobin');
  assert.equal(normalizeObservationKey('Hgb'), 'haemoglobin');
  assert.equal(normalizeObservationKey('Systolic BP'), 'systolic_bp');
  assert.equal(normalizeObservationKey('Diastolic Blood Pressure'), 'diastolic_bp');
  assert.equal(normalizeObservationKey('Blood Pressure'), 'blood_pressure');
  assert.equal(normalizeObservationKey('Total Cholesterol'), 'cholesterol_total');
  assert.equal(normalizeObservationKey('LDL Cholesterol'), 'ldl_cholesterol');
  assert.equal(normalizeObservationKey('HDL'), 'hdl_cholesterol');
  assert.equal(normalizeObservationKey('Triglycerides'), 'triglycerides');
  assert.equal(normalizeObservationKey('Serum Creatinine'), 'creatinine');
  assert.equal(normalizeObservationKey('TSH'), 'tsh');
  assert.equal(normalizeObservationKey('WBC'), 'wbc_count');
  assert.equal(normalizeObservationKey('Platelets'), 'platelet_count');
  assert.equal(normalizeObservationKey('Vitamin D (25-OH)'), 'vitamin_d_25_oh');
});

test('computeIsAbnormal handles two-sided, one-sided, boundary, and null ranges', () => {
  assert.equal(computeIsAbnormal(7.8, 4.0, 5.6), true);
  assert.equal(computeIsAbnormal(3.9, 4.0, 5.6), true);
  assert.equal(computeIsAbnormal(4.0, 4.0, 5.6), false);
  assert.equal(computeIsAbnormal(5.6, 4.0, 5.6), false);
  assert.equal(computeIsAbnormal(210, null, 200), true);
  assert.equal(computeIsAbnormal(185, null, 200), false);
  assert.equal(computeIsAbnormal(11.5, 12.0, null), true);
  assert.equal(computeIsAbnormal(13.0, 12.0, null), false);
  assert.equal(computeIsAbnormal(120, null, null), null);
  assert.equal(computeIsAbnormal(null, 4.0, 5.6), null);
  assert.equal(computeIsAbnormal(Number.NaN, 4.0, 5.6), null);
});

test('parseNumericIfPossible parses pure numeric text and ignores composite strings', () => {
  assert.equal(parseNumericIfPossible(6.7, '6.7'), 6.7);
  assert.equal(parseNumericIfPossible(null, '  158  '), 158);
  assert.equal(parseNumericIfPossible(null, '-1.5'), -1.5);
  assert.equal(parseNumericIfPossible(null, '138/88'), null);
  assert.equal(parseNumericIfPossible(null, '[ILLEGIBLE]'), null);
  assert.equal(parseNumericIfPossible(undefined, undefined), null);
});
