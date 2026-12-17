import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env';
import { DocumentType } from '../entities/enums';
import { ClinicalChatPayload } from '../entities/chat-message.entity';
import { AppError } from '../utils/errors';

let cachedAi: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(
      'Google Gemini API is not configured. Set GEMINI_API_KEY in backend/.env.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return cachedAi;
}

export const extractedObservationSchema = z.object({
  testName: z.string().min(1),
  numericValue: z.number().nullable().optional(),
  valueText: z.string().nullable().optional(),
  unit: z.string().nullable().optional(),
  referenceRangeMin: z.number().nullable().optional(),
  referenceRangeMax: z.number().nullable().optional(),
  referenceRangeText: z.string().nullable().optional(),
  testDate: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).nullable().optional(),
  uncertain: z.boolean().nullable().optional().transform((v) => Boolean(v)),
  uncertaintyReason: z.string().nullable().optional(),
});

export const extractedMedicationSchema = z.object({
  name: z.string().min(1),
  dosage: z.string().nullable().optional(),
  frequency: z.string().nullable().optional(),
  duration: z.string().nullable().optional(),
  uncertain: z.boolean().nullable().optional().transform((v) => Boolean(v)),
  uncertaintyReason: z.string().nullable().optional(),
});

export const uncertaintyFlagSchema = z.object({
  field: z.string().min(1),
  reason: z.string().min(1),
  originalSnippet: z.string().nullable().optional().transform((v) => v ?? undefined),
});

export const documentExtractionSchema = z.object({
  rawText: z.string().nullable().optional().transform((v) => v ?? ''),
  reportDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .catch(null),
  documentSummary: z.string().nullable().optional().transform((v) => v ?? ''),
  observations: z.array(extractedObservationSchema).nullable().optional().transform((v) => v ?? []),
  medications: z.array(extractedMedicationSchema).nullable().optional().transform((v) => v ?? []),
  diagnosesOrImpressions: z.array(z.string()).nullable().optional().transform((v) => v ?? []),
  uncertaintyFlags: z.array(uncertaintyFlagSchema).nullable().optional().transform((v) => v ?? []),
});

export type ExtractedObservationItem = z.infer<typeof extractedObservationSchema>;
export type DocumentExtractionResult = z.infer<typeof documentExtractionSchema>;

const EXTRACTION_SYSTEM_INSTRUCTION = `You are a medical document transcription and structured extraction assistant supporting a licensed physician.

CRITICAL SAFETY AND ACCURACY RULES:
1. NEVER silently guess unreadable, smudged, or ambiguous handwriting, medicine names, numbers, or dosages.
2. If any word, medicine name, dosage, lab value, unit, or date is unclear or partially illegible:
   - Write "[ILLEGIBLE]" or "[UNCERTAIN: best reading?]" in rawText.
   - Set "uncertain": true on that observation or medication.
   - Add an entry to "uncertaintyFlags" explaining what is unclear and include the nearby snippet.
3. Preserve exact units (e.g., mg/dL, %, mmol/L, g/dL, U/L), exact reference ranges, and printed report dates (YYYY-MM-DD when clearly present, otherwise null).
4. Preserve the complete original text from the document in "rawText" before summarizing.
5. Output ONLY valid JSON matching the exact schema requested—no markdown fences or commentary.`;

export function buildDocumentExtractionPrompt(
  fileName: string,
  documentType: DocumentType,
): string {
  const imagingGuidance =
    documentType === DocumentType.IMAGING
      ? `
IMAGING-SPECIFIC INSTRUCTIONS (X-ray / CT / MRI / Ultrasound):
- If this file is a written radiology report, transcribe all text, findings, and impressions verbatim.
- If this file is a raw X-ray or scan image with minimal or no printed report text:
  - Transcribe any visible markers or annotations (e.g., L/R laterality, PA/AP/Lateral view labels, printed study dates) in "rawText" (or note "[NO EMBEDDED REPORT TEXT — RAW IMAGING STUDY]").
  - Describe only the visible study modality/anatomical region neutrally in "documentSummary" (never diagnose pathology from raw radiograph pixels).
  - Always add an entry to "uncertaintyFlags": {"field": "Radiology Interpretation", "reason": "Raw imaging study without a written radiologist report; requires qualified physician or radiologist review"}.
`
      : '';

  return `Analyze this uploaded medical document (file: "${fileName}", category: "${documentType}").
${imagingGuidance}
Return a JSON object with this exact structure:
{
  "rawText": "Full verbatim transcription of all readable text in the document. Mark unclear handwriting as [ILLEGIBLE] or [UNCERTAIN].",
  "reportDate": "YYYY-MM-DD or null if no clear report/test date is printed",
  "documentSummary": "Concise 2-4 sentence factual summary of what this document contains (no clinical diagnosis beyond what is written).",
  "observations": [
    {
      "testName": "Exact lab/vital test name (e.g., HbA1c, Fasting Blood Glucose, Haemoglobin, Blood Pressure)",
      "numericValue": 6.8,
      "valueText": "6.8 or '140/90' if composite/non-numeric",
      "unit": "%",
      "referenceRangeMin": 4.0,
      "referenceRangeMax": 5.6,
      "referenceRangeText": "4.0 - 5.6 %",
      "testDate": "YYYY-MM-DD or null",
      "confidence": 0.95,
      "uncertain": false,
      "uncertaintyReason": null
    }
  ],
  "medications": [
    {
      "name": "Medication name as written",
      "dosage": "e.g., 500 mg or null",
      "frequency": "e.g., twice daily or null",
      "duration": "e.g., 30 days or null",
      "uncertain": false,
      "uncertaintyReason": null
    }
  ],
  "diagnosesOrImpressions": ["Exact impressions or diagnoses stated on the document"],
  "uncertaintyFlags": [
    {
      "field": "Name of unclear field (e.g., Medication #2 dosage)",
      "reason": "Why it is flagged (e.g., Cursive handwriting blurred)",
      "originalSnippet": "Nearby readable text"
    }
  ]
}`;
}

export async function extractMedicalDocumentWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  documentType: DocumentType;
}): Promise<DocumentExtractionResult> {
  const ai = getGeminiClient();

  const prompt = buildDocumentExtractionPrompt(params.fileName, params.documentType);

  const response = await ai.models.generateContent({
    model: env.GEMINI_CHAT_MODEL,
    contents: [
      {
        inlineData: {
          data: params.buffer.toString('base64'),
          mimeType: params.mimeType,
        },
      },
      prompt,
    ],
    config: {
      systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
    },
  });

  const rawJsonText = response.text?.trim();
  if (!rawJsonText) {
    throw new AppError('Gemini returned an empty response during document extraction', 502, 'AI_EXTRACTION_FAILED');
  }

  let parsedJson: unknown;
  try {
    const cleaned = rawJsonText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '');
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new AppError('Gemini returned invalid JSON during document extraction', 502, 'AI_INVALID_JSON');
  }

  const validated = documentExtractionSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AppError(
      'Gemini extraction output did not match expected medical schema',
      502,
      'AI_SCHEMA_MISMATCH',
      validated.error.flatten(),
    );
  }

  return validated.data;
}

export async function generateDocumentEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getGeminiClient();
  const results: number[][] = [];
  // Embed each chunk individually (gemini-embedding-2 treats an array of strings as one multimodal item)
  const CONCURRENCY = 3;

  for (let i = 0; i < texts.length; i += CONCURRENCY) {
    const slice = texts.slice(i, i + CONCURRENCY);
    const batchVectors = await Promise.all(
      slice.map(async (text) => {
        const response = await ai.models.embedContent({
          model: env.GEMINI_EMBEDDING_MODEL,
          contents: text,
          config: {
            taskType: 'RETRIEVAL_DOCUMENT',
            outputDimensionality: env.GEMINI_EMBEDDING_DIMENSIONS,
          },
        });

        const values = response.embeddings?.[0]?.values;
        if (!values || values.length !== env.GEMINI_EMBEDDING_DIMENSIONS) {
          throw new AppError(
            'Gemini returned an embedding with unexpected dimensions',
            502,
            'AI_EMBEDDING_INVALID',
          );
        }
        return values;
      }),
    );
    results.push(...batchVectors);
  }

  return results;
}

export async function generateQueryEmbedding(query: string): Promise<number[]> {
  const ai = getGeminiClient();
  const response = await ai.models.embedContent({
    model: env.GEMINI_EMBEDDING_MODEL,
    contents: query,
    config: {
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: env.GEMINI_EMBEDDING_DIMENSIONS,
    },
  });

  const values = response.embeddings?.[0]?.values;
  if (!values || values.length !== env.GEMINI_EMBEDDING_DIMENSIONS) {
    throw new AppError('Failed to generate query embedding', 502, 'AI_EMBEDDING_FAILED');
  }
  return values;
}

type SourceType = 'DOCUMENT' | 'CONSULTATION' | 'OBSERVATION' | 'PATIENT_PROFILE';
type ObservationCategory =
  | 'ABNORMAL_VALUE'
  | 'TREND'
  | 'RELATIONSHIP'
  | 'INCONSISTENCY'
  | 'SUMMARY';

function normalizeSourceType(raw: unknown): SourceType {
  const s = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (s.includes('DOC') || s.includes('REPORT') || s.includes('RX') || s.includes('IMAGING')) {
    return 'DOCUMENT';
  }
  if (s.includes('CONSULT') || s.includes('VISIT') || s.includes('FINDING') || s.includes('NOTE')) {
    return 'CONSULTATION';
  }
  if (s.includes('OBS') || s.includes('LAB') || s.includes('VITAL') || s.includes('TEST')) {
    return 'OBSERVATION';
  }
  if (s.includes('PATIENT') || s.includes('PROFILE')) {
    return 'PATIENT_PROFILE';
  }
  return 'DOCUMENT';
}

function normalizeObservationCategory(raw: unknown): ObservationCategory {
  const s = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (s.includes('ABNORMAL') || s.includes('OUT_OF_RANGE') || s.includes('HIGH') || s.includes('LOW')) {
    return 'ABNORMAL_VALUE';
  }
  if (s.includes('TREND') || s.includes('CHANGE') || s.includes('PROGRESSION')) {
    return 'TREND';
  }
  if (s.includes('RELAT') || s.includes('CORRELAT') || s.includes('LINK')) {
    return 'RELATIONSHIP';
  }
  if (s.includes('INCONSIST') || s.includes('MISSING') || s.includes('CONFLICT') || s.includes('GAP')) {
    return 'INCONSISTENCY';
  }
  return 'SUMMARY';
}

const DEFAULT_DISCLAIMER =
  'AI clinical support only. This system does not diagnose or prescribe; all clinical decisions remain with the treating physician.';

export function parseClinicalChatResponse(rawText: string): {
  answerSummary: string;
  structuredPayload: ClinicalChatPayload;
} {
  let parsedJson: unknown;
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    parsedJson = JSON.parse(cleaned);
  } catch {
    return {
      answerSummary: rawText.trim(),
      structuredPayload: {
        recordedFacts: [],
        aiObservations: [],
        suggestedInvestigations: [],
        uncertainties: [
          'Response was returned as plain text rather than structured JSON; review carefully.',
        ],
        clinicalDisclaimer: DEFAULT_DISCLAIMER,
      },
    };
  }

  if (!parsedJson || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
    return {
      answerSummary: rawText.trim(),
      structuredPayload: {
        recordedFacts: [],
        aiObservations: [],
        suggestedInvestigations: [],
        uncertainties: [],
        clinicalDisclaimer: DEFAULT_DISCLAIMER,
      },
    };
  }

  const obj = parsedJson as Record<string, unknown>;
  const rawSummary =
    obj.answerSummary ?? obj.summary ?? obj.answer ?? obj.response ?? obj.content;
  const answerSummary =
    typeof rawSummary === 'string' && rawSummary.trim().length > 0
      ? rawSummary.trim()
      : 'Reviewed available patient records.';

  const rawFacts = Array.isArray(obj.recordedFacts)
    ? obj.recordedFacts
    : Array.isArray(obj.facts)
      ? obj.facts
      : [];

  const recordedFacts = rawFacts
    .map((item) => {
      if (typeof item === 'string' && item.trim()) {
        return {
          statement: item.trim(),
          sourceType: 'PATIENT_PROFILE' as SourceType,
          sourceName: 'Patient Record',
        };
      }
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const statement =
        typeof rec.statement === 'string'
          ? rec.statement.trim()
          : typeof rec.fact === 'string'
            ? rec.fact.trim()
            : '';
      if (!statement) return null;
      const sourceName =
        typeof rec.sourceName === 'string' && rec.sourceName.trim()
          ? rec.sourceName.trim()
          : typeof rec.source === 'string' && rec.source.trim()
            ? rec.source.trim()
            : 'Patient Record';
      return {
        statement,
        sourceType: normalizeSourceType(rec.sourceType),
        sourceName,
        ...(typeof rec.sourceDate === 'string' && rec.sourceDate.trim()
          ? { sourceDate: rec.sourceDate.trim() }
          : {}),
        ...(typeof rec.sourceId === 'string' && rec.sourceId.trim()
          ? { sourceId: rec.sourceId.trim() }
          : {}),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const rawObs = Array.isArray(obj.aiObservations)
    ? obj.aiObservations
    : Array.isArray(obj.observations)
      ? obj.observations
      : [];

  const aiObservations = rawObs
    .map((item) => {
      if (typeof item === 'string' && item.trim()) {
        return {
          observation: item.trim(),
          category: 'SUMMARY' as ObservationCategory,
          supportingSources: [] as string[],
        };
      }
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const observation =
        typeof rec.observation === 'string'
          ? rec.observation.trim()
          : typeof rec.text === 'string'
            ? rec.text.trim()
            : '';
      if (!observation) return null;
      const supportingSources = Array.isArray(rec.supportingSources)
        ? rec.supportingSources
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
        : [];
      return {
        observation,
        category: normalizeObservationCategory(rec.category),
        supportingSources,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const toStringList = (val: unknown): string[] =>
    Array.isArray(val)
      ? val
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim())
      : [];

  const suggestedInvestigations = toStringList(obj.suggestedInvestigations);
  const uncertainties = toStringList(obj.uncertainties);
  const clinicalDisclaimer =
    typeof obj.clinicalDisclaimer === 'string' && obj.clinicalDisclaimer.trim()
      ? obj.clinicalDisclaimer.trim()
      : DEFAULT_DISCLAIMER;

  return {
    answerSummary,
    structuredPayload: {
      recordedFacts,
      aiObservations,
      suggestedInvestigations,
      uncertainties,
      clinicalDisclaimer,
    },
  };
}

const CLINICAL_ASSISTANT_SYSTEM_INSTRUCTION = `You are a Clinical Support AI Assistant helping a licensed physician review ONE specific patient's records.

STRICT CLINICAL SAFETY & GOVERNANCE RULES:
1. SCOPE: Use ONLY the provided medical records for this single patient. Never invent values, dates, medications, or diagnoses not present in the context. If information is missing, state explicitly that it is not recorded.
2. NEVER DIAGNOSE OR PRESCRIBE:
   - Never independently confirm or state that the patient has a disease unless quoting a doctor-entered diagnosis or document impression.
   - Never prescribe medication or recommend changing dosages.
3. DISTINGUISH FACTS FROM AI OBSERVATIONS:
   - Put verified/extracted numbers, medications, dates, symptoms, and doctor notes into "recordedFacts" with exact source citations (document title, consultation date, report date).
   - Put trend analyses, abnormal value highlights (based strictly on supplied reference ranges), cross-finding relationships, and missing/inconsistent data notices into "aiObservations".
4. EXPLAIN UNCERTAINTY:
   - Explicitly list any flagged/unverified observations, illegible handwriting flags, missing reference ranges, or conflicting dates in "uncertainties".
5. DEFER TO THE PHYSICIAN:
   - Frame "suggestedInvestigations" neutrally as optional areas the physician may wish to review or investigate further.
6. Output ONLY valid JSON matching the requested schema.`;

export async function generateClinicalAssistantReply(params: {
  patientName: string;
  patientCode: string;
  formattedContext: string;
  conversationHistory: Array<{ role: 'USER' | 'ASSISTANT'; content: string }>;
  question: string;
}): Promise<{ answerSummary: string; structuredPayload: ClinicalChatPayload }> {
  const ai = getGeminiClient();

  const historyBlock =
    params.conversationHistory.length > 0
      ? params.conversationHistory
          .map((m) => `${m.role === 'USER' ? 'Doctor' : 'Assistant'}: ${m.content}`)
          .join('\n')
      : 'No prior messages in this conversation.';

  const prompt = `Patient Context: ${params.patientName} (${params.patientCode})

=== RETRIEVED PATIENT EVIDENCE ===
${params.formattedContext}

=== CONVERSATION HISTORY ===
${historyBlock}

=== CURRENT DOCTOR QUESTION ===
${params.question}

Return ONLY a valid JSON object with this exact structure:
{
  "answerSummary": "Clear, concise response directly answering the doctor's question, citing document names and consultation dates.",
  "recordedFacts": [
    {
      "statement": "Exact recorded fact, numeric lab value with unit, or medication from the records",
      "sourceType": "DOCUMENT | CONSULTATION | OBSERVATION | PATIENT_PROFILE",
      "sourceName": "Exact document title or 'Consultation'",
      "sourceDate": "YYYY-MM-DD if known"
    }
  ],
  "aiObservations": [
    {
      "observation": "Pattern, abnormal value against reference range, longitudinal trend, relationship, or inconsistency noticed by AI",
      "category": "ABNORMAL_VALUE | TREND | RELATIONSHIP | INCONSISTENCY | SUMMARY",
      "supportingSources": ["Document title or Consultation YYYY-MM-DD"]
    }
  ],
  "suggestedInvestigations": [
    "Optional area or follow-up check the physician may wish to consider (never a prescription or diagnosis)"
  ],
  "uncertainties": [
    "Any missing data, unverified/flagged extraction, or ambiguity in the patient's records"
  ],
  "clinicalDisclaimer": "AI clinical support only. All clinical interpretations, diagnoses, and treatment decisions remain with the treating physician."
}`;

  const response = await ai.models.generateContent({
    model: env.GEMINI_CHAT_MODEL,
    contents: prompt,
    config: {
      systemInstruction: CLINICAL_ASSISTANT_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new AppError('Gemini returned an empty response', 502, 'AI_CHAT_FAILED');
  }

  return parseClinicalChatResponse(rawText);
}
