import { MedicalDocument } from '../entities/medical-document.entity';

export interface TextChunk {
  chunkIndex: number;
  content: string;
  metadata: Record<string, unknown>;
}

export function buildDocumentIndexableText(document: MedicalDocument): string {
  const parts: string[] = [];

  parts.push(`Document Title: ${document.title}`);
  parts.push(`Document Type: ${document.documentType}`);
  if (document.reportDate) {
    parts.push(`Report Date: ${document.reportDate}`);
  }

  const structured = document.structuredExtraction as
    | {
        documentSummary?: string;
        diagnosesOrImpressions?: string[];
        medications?: Array<{
          name: string;
          dosage?: string | null;
          frequency?: string | null;
          duration?: string | null;
        }>;
      }
    | null
    | undefined;

  if (structured?.documentSummary) {
    parts.push(`Summary:\n${structured.documentSummary}`);
  }
  if (structured?.diagnosesOrImpressions && structured.diagnosesOrImpressions.length > 0) {
    parts.push(`Impressions/Diagnoses:\n${structured.diagnosesOrImpressions.join('; ')}`);
  }
  if (structured?.medications && structured.medications.length > 0) {
    const medsText = structured.medications
      .map((m) => [m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' '))
      .join('\n');
    parts.push(`Medications Listed:\n${medsText}`);
  }

  if (document.rawExtractedText && document.rawExtractedText.trim().length > 0) {
    parts.push(`Extracted Document Text:\n${document.rawExtractedText.trim()}`);
  }

  return parts.join('\n\n').trim();
}

export function chunkText(
  text: string,
  baseMetadata: Record<string, unknown> = {},
  maxChars = 900,
  overlapChars = 150,
): TextChunk[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  if (normalized.length <= maxChars) {
    return [
      {
        chunkIndex: 0,
        content: normalized,
        metadata: baseMetadata,
      },
    ];
  }

  const chunks: TextChunk[] = [];
  let start = 0;
  let chunkIndex = 0;

  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);

    if (end < normalized.length) {
      // Prefer breaking on paragraph, newline, or sentence boundary inside the second half of the window
      const minBreak = start + Math.floor(maxChars * 0.5);
      const paragraphBreak = normalized.lastIndexOf('\n\n', end);
      const lineBreak = normalized.lastIndexOf('\n', end);
      const sentenceBreak = normalized.lastIndexOf('. ', end);

      if (paragraphBreak >= minBreak) {
        end = paragraphBreak + 2;
      } else if (lineBreak >= minBreak) {
        end = lineBreak + 1;
      } else if (sentenceBreak >= minBreak) {
        end = sentenceBreak + 2;
      }
    }

    const slice = normalized.slice(start, end).trim();
    if (slice.length > 0) {
      chunks.push({
        chunkIndex,
        content: slice,
        metadata: {
          ...baseMetadata,
          charStart: start,
          charEnd: end,
        },
      });
      chunkIndex += 1;
    }

    if (end >= normalized.length) break;
    const nextStart = Math.max(end - overlapChars, start + 1);
    start = nextStart;
  }

  return chunks;
}
