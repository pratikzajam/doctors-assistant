import { z } from 'zod';
import { DocumentProcessingStatus, DocumentType } from '../../entities/enums';

export const documentIdParamsSchema = z.object({
  id: z.string().uuid('Invalid document ID'),
});

export const listDocumentsQuerySchema = z.object({
  patientId: z.string().uuid('Invalid patient ID').optional(),
  status: z.nativeEnum(DocumentProcessingStatus).optional(),
  type: z.nativeEnum(DocumentType).optional(),
});

export const uploadDocumentBodySchema = z.object({
  patientId: z.string().uuid('Valid patientId is required'),
  consultationId: z.string().uuid('Invalid consultationId').optional().or(z.literal('')),
  title: z.string().trim().min(1).max(255).optional(),
  documentType: z.nativeEnum(DocumentType).default(DocumentType.OTHER),
  reportDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'reportDate must be YYYY-MM-DD')
    .optional()
    .or(z.literal('')),
  autoProcess: z
    .enum(['true', 'false'])
    .optional()
    .default('true'),
});

export const reviewDocumentSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  documentType: z.nativeEnum(DocumentType).optional(),
  reportDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'reportDate must be YYYY-MM-DD')
    .nullable()
    .optional()
    .or(z.literal('')),
  rawExtractedText: z.string().nullable().optional(),
  structuredExtraction: z.record(z.unknown()).nullable().optional(),
  uncertaintyFlags: z
    .array(
      z.object({
        field: z.string().min(1),
        reason: z.string().min(1),
        originalSnippet: z.string().optional(),
      }),
    )
    .nullable()
    .optional(),
  processingStatus: z
    .enum([DocumentProcessingStatus.VERIFIED, DocumentProcessingStatus.NEEDS_REVIEW])
    .optional()
    .default(DocumentProcessingStatus.VERIFIED),
});

export type UploadDocumentBody = z.infer<typeof uploadDocumentBodySchema>;
export type ReviewDocumentInput = z.infer<typeof reviewDocumentSchema>;
