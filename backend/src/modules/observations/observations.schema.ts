import { z } from 'zod';
import { ObservationVerificationStatus } from '../../entities/enums';

export const observationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid observation ID'),
});

export const patientTrendsParamsSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
});

export const listObservationsQuerySchema = z.object({
  patientId: z.string().uuid('Invalid patient ID').optional(),
  testKey: z.string().trim().max(120).optional(),
  abnormalOnly: z.enum(['true', 'false']).optional(),
  status: z.nativeEnum(ObservationVerificationStatus).optional(),
});

export const trendsQuerySchema = z.object({
  testKey: z.string().trim().max(120).optional(),
});

export const createObservationSchema = z.object({
  patientId: z.string().uuid('Valid patientId is required'),
  consultationId: z.string().uuid('Invalid consultationId').nullable().optional(),
  documentId: z.string().uuid('Invalid documentId').nullable().optional(),
  testName: z.string().trim().min(1, 'Test name is required').max(255),
  numericValue: z.number().finite().nullable().optional(),
  valueText: z.string().trim().max(255).nullable().optional(),
  unit: z.string().trim().max(60).nullable().optional(),
  referenceRangeMin: z.number().finite().nullable().optional(),
  referenceRangeMax: z.number().finite().nullable().optional(),
  referenceRangeText: z.string().trim().max(120).nullable().optional(),
  testDate: z
    .string()
    .min(1, 'Test date is required')
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid test date'),
  uncertaintyReason: z.string().trim().max(1000).nullable().optional(),
  verificationStatus: z
    .nativeEnum(ObservationVerificationStatus)
    .optional()
    .default(ObservationVerificationStatus.VERIFIED),
});

export const updateObservationSchema = z
  .object({
    testName: z.string().trim().min(1).max(255).optional(),
    numericValue: z.number().finite().nullable().optional(),
    valueText: z.string().trim().max(255).nullable().optional(),
    unit: z.string().trim().max(60).nullable().optional(),
    referenceRangeMin: z.number().finite().nullable().optional(),
    referenceRangeMax: z.number().finite().nullable().optional(),
    referenceRangeText: z.string().trim().max(120).nullable().optional(),
    testDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid test date')
      .optional(),
    uncertaintyReason: z.string().trim().max(1000).nullable().optional(),
    verificationStatus: z.nativeEnum(ObservationVerificationStatus).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type CreateObservationInput = z.infer<typeof createObservationSchema>;
export type UpdateObservationInput = z.infer<typeof updateObservationSchema>;
