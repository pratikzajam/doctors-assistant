import { z } from 'zod';
import { FindingCategory, FindingSeverity } from '../../entities/enums';

export const consultationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid consultation ID'),
});

export const findingParamsSchema = z.object({
  id: z.string().uuid('Invalid consultation ID'),
  findingId: z.string().uuid('Invalid clinical finding ID'),
});

export const listConsultationsQuerySchema = z.object({
  patientId: z.string().uuid('Invalid patient ID').optional(),
  q: z.string().trim().max(120).optional(),
});

const medicationSchema = z.object({
  name: z.string().trim().min(1, 'Medication name is required').max(200),
  dosage: z.string().trim().max(120).optional(),
  frequency: z.string().trim().max(120).optional(),
  duration: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const clinicalFindingSchema = z.object({
  category: z.nativeEnum(FindingCategory).default(FindingCategory.PHYSICAL_EXAM),
  title: z.string().trim().min(1, 'Finding title is required').max(255),
  description: z.string().trim().min(1, 'Finding description is required').max(2000),
  severity: z.nativeEnum(FindingSeverity).nullable().optional(),
  recordedAt: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
});

export const updateClinicalFindingSchema = clinicalFindingSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one finding field must be provided',
  });

export const createConsultationSchema = z.object({
  patientId: z.string().uuid('Valid patientId is required'),
  consultationDate: z
    .string()
    .min(1, 'Consultation date is required')
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid consultation date'),
  chiefComplaint: z.string().trim().min(2, 'Chief complaint is required').max(2000),
  symptoms: z.array(z.string().trim().min(1).max(200)).max(50).optional().default([]),
  doctorsNotes: z.string().trim().max(5000).optional().or(z.literal('')),
  diagnoses: z.array(z.string().trim().min(1).max(255)).max(30).optional().default([]),
  prescribedMedications: z.array(medicationSchema).max(50).optional().default([]),
  followUpDate: z
    .string()
    .refine((val) => val === '' || !Number.isNaN(Date.parse(val)), 'Invalid follow-up date')
    .nullable()
    .optional(),
  clinicalFindings: z.array(clinicalFindingSchema).max(30).optional().default([]),
});

export const updateConsultationSchema = createConsultationSchema
  .omit({ patientId: true, clinicalFindings: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;
export type UpdateConsultationInput = z.infer<typeof updateConsultationSchema>;
export type ClinicalFindingInput = z.infer<typeof clinicalFindingSchema>;
export type UpdateClinicalFindingInput = z.infer<typeof updateClinicalFindingSchema>;
