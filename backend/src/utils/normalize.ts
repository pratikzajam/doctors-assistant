const ALIAS_MAP: Array<[RegExp, string]> = [
  [/\bhba1c\b|glycated\s*h(a)?emoglobin|hemoglobin\s*a1c/i, 'hba1c'],
  [/fasting\s*(blood\s*)?(glucose|sugar)|\bfbs\b|\bfpg\b/i, 'fasting_blood_glucose'],
  [/post\s*prandial|ppbs|\bppg\b/i, 'postprandial_blood_glucose'],
  [/blood\s*(glucose|sugar)|random\s*glucose|\brbs\b|\bglucose\b/i, 'blood_glucose'],
  [/\bh(a)?emoglobin\b|\bhgb\b|\bhb\b/i, 'haemoglobin'],
  [/systolic\s*(bp|blood\s*pressure)|\bsbp\b/i, 'systolic_bp'],
  [/diastolic\s*(bp|blood\s*pressure)|\bdbp\b/i, 'diastolic_bp'],
  [/blood\s*pressure|\bbp\b/i, 'blood_pressure'],
  [/\bldl\b/i, 'ldl_cholesterol'],
  [/\bhdl\b/i, 'hdl_cholesterol'],
  [/total\s*cholesterol|cholesterol\s*total|\bcholesterol\b/i, 'cholesterol_total'],
  [/triglycerides|\btg\b/i, 'triglycerides'],
  [/creatinine/i, 'creatinine'],
  [/\btsh\b|thyroid\s*stimulating/i, 'tsh'],
  [/\bwbc\b|white\s*blood\s*cell/i, 'wbc_count'],
  [/platelets?/i, 'platelet_count'],
];

export function normalizeObservationKey(testName: string): string {
  const trimmed = testName.trim();
  for (const [pattern, key] of ALIAS_MAP) {
    if (pattern.test(trimmed)) {
      return key;
    }
  }
  return trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120) || 'other_observation';
}

export function computeIsAbnormal(
  numericValue: number | null | undefined,
  min: number | null | undefined,
  max: number | null | undefined,
): boolean | null {
  if (numericValue === null || numericValue === undefined || Number.isNaN(numericValue)) {
    return null;
  }
  const hasMin = min !== null && min !== undefined && !Number.isNaN(min);
  const hasMax = max !== null && max !== undefined && !Number.isNaN(max);
  if (!hasMin && !hasMax) {
    return null;
  }
  if (hasMin && numericValue < (min as number)) return true;
  if (hasMax && numericValue > (max as number)) return true;
  return false;
}

export function parseNumericIfPossible(
  numericValue: number | null | undefined,
  valueText: string | null | undefined,
): number | null {
  if (numericValue !== null && numericValue !== undefined && !Number.isNaN(numericValue)) {
    return numericValue;
  }
  if (valueText) {
    const cleaned = valueText.trim();
    if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}
